/**
 * What a guest recorded, given to the account they have just signed in to (app/api/bring).
 *
 * Everybody records before they are asked for an account, so somebody who already has one
 * signs in to it with a recording on this phone that is nobody's. A sign-in writes over the
 * guest's session, nobody can open that again, and the recording went with it.
 *
 * Which things come, and how, is `brought` in lib/what-is-kept.ts, and this goes down it:
 *
 *  - nothing is copied. A row names one owner and then the other, so a recording, its XP and
 *    its phrase are never there twice, and a day is never paid twice either: what an account
 *    can have only one of, and has, is not brought;
 *  - the audio is found by its row, so it comes with it;
 *  - the guest's login goes last, down the same path as Delete my account, and with it
 *    whatever was not brought;
 *  - anything that fails puts back all that was done before it. If the server itself goes in
 *    the middle, nothing is lost: what has not come is still the guest's, whose session the
 *    phone keeps until it hears that it is done (lib/bring.ts), and asking again brings the rest.
 *
 * The route lets one of these run at a time for one guest: one putting back what another
 * had brought, as that one deletes the login, would lose it.
 */

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { deleteAccountEverything } from "./account-delete";
import { bringAvatar } from "./avatar-server";
import { missingCueColumn, newerCue, parseCueState } from "./carried-cue";
import { swapMeterState } from "./db";
import { DAILY_GRANT, type MeterState } from "./metering";
import { carryTester } from "./tester-carry";
import { ON_ACCOUNT, type Brought } from "./what-is-kept";

/** What came, called as the page called it before they signed in (lib/auth-words.ts `Made`). */
interface Came {
  recordings: number;
  /** the score on their first one */
  score: number | null;
}
type Row = Record<string, unknown>;
type Undo = () => PromiseLike<unknown>;

/** PostgREST answers at most this many rows, and a filter that names more than this many has an address too long to send. */
const PAGE = 1000;
const NAMED = 100;

const must = <T>(at: string, { data, error }: { data: T | null; error: { message: string } | null }): T | null => {
  if (error) throw new Error(`${at}: ${error.message}`);
  return data;
};
async function inParts<T, R>(all: readonly T[], run: (some: T[]) => Promise<R[]>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < all.length; i += NAMED) out.push(...(await run(all.slice(i, i + NAMED))));
  return out;
}

/**
 * Everything `from` has, made `to`'s. What came, or null where something failed and it is all
 * as it was. `emptied`: the guest's login has gone too; where it has not, asking again finishes it.
 */
export async function bringGuest(db: SupabaseClient, from: string, to: string): Promise<(Came & { emptied: boolean }) | null> {
  const undo: Undo[] = [];
  /* What the account has already, and what was made from it. These stay behind, and go with the login. */
  const behind = new Set<unknown>();
  const came = new Map<unknown, Row>();
  try {
    const reps = ON_ACCOUNT.find((k) => k.at === "reps")!;
    const recordings = async () => {
      const rows = await give(db, "reps", reps.brought, { from, to, behind, undo, also: ["created_at", "ethos_index", "scorable"] });
      for (const r of rows) came.set(r.id, r);
      return rows.length;
    };
    await recordings();
    await joinProfiles(db, from, to, undo);
    const photo = await bringAvatar(db, from, to);
    if (photo && "failed" in photo) throw new Error(`photo: ${photo.failed}`);
    if (photo) undo.push(photo.back);
    /* What was made from them, and again where one lands that was still being scored as all this began. */
    do {
      for (const kept of ON_ACCOUNT) if (kept !== reps && typeof kept.brought === "object") await give(db, kept.at, kept.brought, { from, to, behind, undo });
    } while (await recordings());
    await carryTester(db, from, to, { remember: false });
  } catch (e) {
    console.error("bring: failed, and put back", e instanceof Error ? e.message : e);
    for (const back of undo.reverse()) await Promise.resolve(back()).catch((err) => console.error("bring: not put back", err instanceof Error ? err.message : err));
    return null;
  }
  /* All of it has come, so nothing after this is undone. */
  const emptied = await testingHasCome(db, from).then(async (has) => has && (await deleteAccountEverything(db, from)).ok).catch(() => false);
  if (!emptied) console.error("bring: the guest's login is left");
  const first = [...came.values()].filter((r) => r.scorable !== false).sort((a, b) => (String(a.created_at) < String(b.created_at) ? -1 : 1))[0];
  return { recordings: came.size, score: typeof first?.ethos_index === "number" ? first.ethos_index : null, emptied };
}

/** One table's rows, given their new owner. The ones the account has already are left, and what is left is noted for what was made from it. */
async function give(db: SupabaseClient, table: string, how: Brought, { from, to, behind, undo, also = [] }: { from: string; to: string; behind: Set<unknown>; undo: Undo[]; also?: string[] }): Promise<Row[]> {
  if (typeof how !== "object") return [];
  const { row, once, of } = how;
  const columns = [...new Set([row, ...(once ?? []), ...(of ? [of] : []), ...also])].join(", ");
  const theirs: Row[] = [];
  for (let at = 0; ; at += PAGE) {
    const page = must(table, await db.from(table).select(columns).eq("user_id", from).order(row, { ascending: true }).range(at, at + PAGE - 1)) as Row[] | null;
    theirs.push(...(page ?? []));
    if ((page?.length ?? 0) < PAGE) break;
  }
  /* a swap's name has what it is about in it, after its two letters (0036) */
  const about = (r: Row) => (of === "swap" ? String(r.swap).slice(2) : of ? r[of] : null);
  let coming = theirs.filter((r) => !behind.has(about(r)));
  if (once && coming.length) {
    const one = (r: Row) => JSON.stringify(once.map((c) => r[c]));
    const whole = coming.filter((r) => once.every((c) => r[c] !== null));
    const has = new Set((await inParts([...new Set(whole.map((r) => r[once[0]]))], async (some) => (must(table, await db.from(table).select(once.join(", ")).eq("user_id", to).in(once[0], some)) as Row[] | null) ?? [])).map(one));
    coming = coming.filter((r) => !whole.includes(r) || !has.has(one(r)));
  }
  const names = new Set(coming.map((r) => r[row]));
  for (const r of theirs) if (!names.has(r[row])) behind.add(r[row]);
  /* put back by name: the account's own are never touched. Before the first is sent, because one that gets no answer may have been done. */
  if (names.size) undo.push(() => inParts([...names], async (some) => (must(table, await db.from(table).update({ user_id: from }).eq("user_id", to).in(row, some)), [])));
  await inParts([...names], async (some) => (must(table, await db.from(table).update({ user_id: to }).eq("user_id", from).in(row, some)), []));
  return coming;
}

/** A tester's answers, and what their phone sent, go by one statement each that only says when it did not (lib/tester-carry.ts). Deleting the login would take what it left. */
async function testingHasCome(db: SupabaseClient, from: string): Promise<boolean> {
  const left = await Promise.all(["tester_feedback", "tester_events"].map((t) => db.from(t).select("user_id", { count: "exact", head: true }).eq("user_id", from)));
  return left.every((l) => !l.error && l.count === 0);
}

/**
 * The two profiles made one. The account's own stands wherever it has one. Of the guest's:
 *  - the picture they wear, where it wears none;
 *  - what the recorder opens on tomorrow, whichever of the two was written last;
 *  - Premium from an invite code, which a guest may redeem, where it has none of any kind;
 *  - the scored recordings they have used today, so that a day has three of them however many
 *    sessions it was spoken in, and the count on the recorder is the one the server keeps.
 * The name is the phone's to settle, with the rest of what they told the introduction.
 */
async function joinProfiles(db: SupabaseClient, from: string, to: string, undo: Undo[]): Promise<void> {
  const read = async (id: string): Promise<Row | null> => {
    const columns = "user_id, equipped_pose, premium, premium_until, premium_source, judged_rollover, judged_accrued_on, judged_analysis_used_at";
    const whole = await db.from("profiles").select(`${columns}, carried_cue`).eq("user_id", id).maybeSingle();
    if (whole.error && missingCueColumn(whole.error)) return must("profiles", await db.from("profiles").select(columns).eq("user_id", id).maybeSingle()) as Row | null;
    return must("profiles", whole) as Row | null;
  };
  const [theirs, mine] = await Promise.all([read(from), read(to)]);
  if (!theirs) return;

  await joinMeters(db, { id: from, row: theirs }, { id: to, row: mine }, undo);
  const next: Row = {};
  if (theirs.equipped_pose && !mine?.equipped_pose) next.equipped_pose = theirs.equipped_pose;
  const cue = parseCueState(theirs.carried_cue);
  if (cue && newerCue(cue, parseCueState(mine?.carried_cue)) === cue) next.carried_cue = theirs.carried_cue;
  if (theirs.premium && theirs.premium_source === "code" && !mine?.premium) Object.assign(next, { premium: true, premium_until: theirs.premium_until, premium_source: "code" });
  if (Object.keys(next).length === 0) return;
  /* what there was, or, on an account with no profile yet, nothing of any of it */
  const was = Object.fromEntries(Object.keys(next).map((k) => [k, mine?.[k] ?? (k === "premium" ? false : null)]));
  undo.push(() => db.from("profiles").update(was).eq("user_id", to));
  must("profiles", await db.from("profiles").upsert({ user_id: to, ...next }, { onConflict: "user_id" }));
}

/** What a guest had used of the day's scored recordings, used on the account's day as well (lib/metering.ts). A day that is over, on either, takes nothing off the other. */
async function joinMeters(db: SupabaseClient, guest: { id: string; row: Row }, account: { id: string; row: Row | null }, undo: Undo[]): Promise<void> {
  const meter = (p: Row | null): MeterState => ({ balance: (p?.judged_rollover as number | null | undefined) ?? DAILY_GRANT, accruedOn: (p?.judged_accrued_on as string | null | undefined) ?? null, usedAt: (p?.judged_analysis_used_at as string | null | undefined) ?? null });
  const [a, g] = [meter(account.row), meter(guest.row)];
  const spent = DAILY_GRANT - g.balance;
  if (!g.accruedOn || spent <= 0 || (a.accruedOn !== null && a.accruedOn > g.accruedOn)) return;
  const joined: MeterState = { balance: Math.max(0, (a.accruedOn === g.accruedOn ? a.balance : DAILY_GRANT) - spent), accruedOn: g.accruedOn, usedAt: g.usedAt };
  /* Off the guest's first, so that asking twice never counts them twice. A count that would not move is a scored recording too many, and no reason to leave a recording behind. */
  const none: MeterState = { balance: DAILY_GRANT, accruedOn: g.accruedOn, usedAt: g.usedAt };
  if ((await swapMeterState(guest.id, g, none, db)) !== "swapped") return;
  undo.push(() => swapMeterState(guest.id, none, g, db));
  if ((await swapMeterState(account.id, a, joined, db)) === "swapped") undo.push(() => swapMeterState(account.id, joined, a, db));
}
