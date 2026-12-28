/**
 * What somebody recorded as a guest follows them to the account they sign in to.
 *
 * The guest's session was kept aside as the account's was written over it (lib/left-guest.ts).
 * With both, the server moves everything the guest has (app/api/bring, lib/bring-guest.ts),
 * and this phone gives what it holds itself to the same account: a recording that has not
 * been sent, one left part way, and what they had deleted that is still owed. So all of it
 * comes, sent or not.
 *
 * It is asked for as they sign in, before the page they land on is drawn (`cameWithin`), and
 * then every time Ethos opens until the server has said that it is done
 * (components/BringGuest.tsx). A guest's things go to the account that was signed in to over
 * them and to nobody else, whoever is on this phone when it is asked again.
 */

import { ONLY_IF_GUEST } from "./age-gate";
import type { Made } from "./auth-words";
import { giveGoing } from "./going";
import { forgetRecordings } from "./held";
import { dropKept, giveKept, keptTakes } from "./kept-take";
import { forgetLeft, keepLeft, leftBehind, type Left } from "./left-guest";
import { withTimeout } from "./load";
import { LANDED_EVENT, isInFlight, outboxAll, outboxDelete, outboxPut } from "./rep-outbox";
import { currentSession } from "./supabase-browser";

/** What came of asking about one: `came` is what it brought, `gone` that there is no more of them on the server, `theirs` that they turned out to have an account of their own. Null is not now, and the phone asks again. */
type Asked = { came: Made | null; gone: boolean; theirs?: true } | null;

const DEAD_MS = 30_000;
async function ask(l: Left, token: string, renewed = false): Promise<Asked> {
  /* it goes on where the page they signed in on has gone, and is asked again by the next one. A connection that has died never says so. */
  const res = await withTimeout(fetch("/api/bring", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ guest: l.access }), keepalive: true }), DEAD_MS).catch(() => null);
  if (res?.ok) {
    const said = (await res.json().catch(() => null)) as { recordings?: unknown; score?: unknown; emptied?: unknown } | null;
    const recordings = typeof said?.recordings === "number" ? said.recordings : 0;
    return { came: recordings > 0 ? { recordings, score: typeof said?.score === "number" ? said.score : null } : null, gone: said?.emptied === true };
  }
  if (res?.status === 409) return { came: null, gone: true, theirs: true };
  if (res?.status !== 410 || renewed) return null;
  const next = await renew(l);
  return next === "over" ? { came: null, gone: true } : next && ask(next, token, true);
}

/** Their session for another hour: one lasts no longer, and the phone may have been put away since. "over" is the auth server having no such session. */
export async function renew(l: Left): Promise<Left | "over" | null> {
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "" },
    body: JSON.stringify({ refresh_token: l.refresh }),
  }).catch(() => null);
  const said = (await res?.json().catch(() => null)) as { access_token?: unknown; refresh_token?: unknown; code?: unknown; error_code?: unknown; error?: unknown } | null | undefined;
  if (!res || !said) return null;
  if (!res.ok) return /refresh_token|session_|user_not_found|invalid_grant/.test(`${String(said.error_code)} ${String(said.code)} ${String(said.error)}`) ? "over" : null;
  if (typeof said.access_token !== "string" || typeof said.refresh_token !== "string") return null;
  /* kept as it comes: the one before it is spent */
  const next = { ...l, access: said.access_token, refresh: said.refresh_token };
  keepLeft(next);
  return next;
}

/** What this phone holds of a guest's, under the account from now on. */
async function giveHere(from: string, to: string): Promise<void> {
  for (const r of await outboxAll()) if (r.owner === from) await outboxPut({ ...r, owner: to });
  await giveKept(from, to);
  giveGoing(from, to);
}

let going: Promise<Made | null> | null = null;
/** Everything left for whoever is signed in now. What came of it, or null for nothing, or nothing yet. One at a time. */
export const bring = (): Promise<Made | null> => (going ??= run().finally(() => { going = null; }));

async function run(): Promise<Made | null> {
  const me = await currentSession();
  if (!me) return null;
  const mine = leftBehind().filter((l) => l.to === me.userId && l.sure);
  let came: Made | null = null;
  for (const l of mine) {
    /* One that is on its way to the server this minute lands as theirs, and would land on a login that had gone. It is asked again when Ethos next opens. */
    if ((await outboxAll()).some((r) => r.owner === l.id && isInFlight(r.id))) continue;
    const said = await ask(l, me.token);
    if (!said) continue;
    if (!said.theirs) await giveHere(l.id, me.userId);
    if (said.gone) forgetLeft(l.id);
    if (said.came) came = came ? { recordings: came.recordings + said.came.recordings, score: null } : said.came;
  }
  /* No page opens on the record from before them. */
  if (came) forgetRecordings();
  return came;
}

/** Longer than it takes, on a phone with a signal. */
const CAP_MS = 6000;
/** What has come by the time the page they land on is drawn. What has not is asked for again there. */
export const cameWithin = (ms = CAP_MS): Promise<Made | null> => Promise.race([bring().catch(() => null), new Promise<null>((late) => setTimeout(() => late(null), ms))]);

/** For a page that is up already: what has come is said on it, and is on it. */
export async function bringNow(): Promise<boolean> {
  const came = await bring();
  if (!came) return false;
  const [{ sayItCame }, { flushOutbox }] = await Promise.all([import("./auth-landing"), import("./outbox-flush")]);
  sayItCame(came);
  window.dispatchEvent(new CustomEvent(LANDED_EVENT));
  void flushOutbox().catch(() => {});
  return true;
}

/** There is nobody left who could open it: it goes, from the server and from here. False where that did not go through. One who has made an account of their own since keeps it, and all of theirs. */
export async function letGo(l: Left): Promise<boolean> {
  const gone = async (now: Left, renewed = false): Promise<"gone" | "theirs" | null> => {
    const res = await withTimeout(fetch("/api/account", { method: "DELETE", headers: { Authorization: `Bearer ${now.access}`, [ONLY_IF_GUEST]: "1" } }), DEAD_MS).catch(() => null);
    if (res?.ok) return "gone";
    if (res?.status === 409) return "theirs";
    if (res?.status !== 401 || renewed) return null;
    const next = await renew(now);
    return next === "over" ? "gone" : next && gone(next, true);
  };
  const went = await gone(l);
  if (!went) return false;
  if (went === "gone") {
    for (const r of await outboxAll()) if (r.owner === l.id) await outboxDelete(r.id);
    for (const t of await keptTakes()) if (t.rep.owner === l.id) await dropKept(t.id);
  }
  forgetLeft(l.id);
  return true;
}

/**
 * An account has been deleted, and `empty` takes what this phone has of it. Whatever had not
 * followed them to it yet goes as well, by its own session. What waits for somebody else's
 * account stays through all of it: this phone is the only place that can still open it.
 */
export async function endWith(account: string, empty: () => void): Promise<void> {
  for (const l of leftBehind()) if (l.to === account) await letGo(l).catch(() => false);
  const others = leftBehind().filter((l) => l.to !== account);
  empty();
  others.forEach(keepLeft);
}
