/**
 * What he has on, on this phone. Two facts, and both are in `prefs.worn`: what the coin
 * ledger last proved was theirs, first bought first, and what they put on or took off in
 * the Shop, for each place on him. A place nobody has chosen for has the last thing bought
 * for it, so what is bought is on.
 *
 * It is read straight off the phone, so he has it on in the first frame of a page; and it
 * has a mark on it of whose it is, so somebody else who signs in here has nothing on him
 * until their own ledger is read. A server and a guest have none of it. It is a picture and
 * no more, so it stays on this phone and nothing is sent.
 */

import { useEffect, useSyncExternalStore } from "react";
import { phoneUser, phoneAccount, sessionKey } from "@/lib/phone-session";
import { PREFS_CHANGED, readPrefs, writePrefs, type WornHere } from "@/lib/prefs";
import { phoneStore } from "@/lib/store";
import { PLACES, WEAR, isWear, type Place, type WearId } from "./things";

const NONE: readonly WearId[] = [];

/**
 * Whose it is, as a mark and never as the account itself: the settings stay on a phone when
 * somebody signs out, and what stays may know them again and may not say who they were.
 */
export function markOf(account: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < account.length; i++) h = Math.imul(h ^ account.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}
/** The mark of whoever is signed in here. */
const mine = (): string | null => { const id = phoneAccount(); return id && markOf(id); };

/** What is on, of what is kept: for each place what they chose, if it is still theirs, else the last one bought for it. */
export function wornFrom(kept: WornHere | null | undefined, account: string | null): readonly WearId[] {
  if (!kept || !account || kept.of !== markOf(account)) return NONE;
  const has = kept.has.filter(isWear);
  const on = PLACES.flatMap((place): WearId[] => {
    const put = kept.put[place];
    if (put === null) return [];
    const theirs = has.filter((id) => WEAR[id].place === place);
    const one = theirs.find((id) => id === put) ?? theirs.at(-1);
    return one ? [one] : [];
  });
  return on.length ? on : NONE;
}

/* The two keys it is made of, as they were when it was last worked out: every Demos on a page asks, on every draw, and the answer has to be the same object until something changes. */
let was: { prefs: string | null; who: string | null; on: readonly WearId[] } | null = null;
let who: string | null | undefined;

/** What he has on this moment. */
export function wornNow(): readonly WearId[] {
  who ??= sessionKey();
  const prefs = phoneStore.getItem("ethos.prefs");
  const session = who ? phoneStore.getItem(who) : null;
  if (was && was.prefs === prefs && was.who === session) return was.on;
  const next = phoneUser()?.is_anonymous ? NONE : wornFrom(readPrefs().worn, phoneAccount());
  const on = was && was.on.join() === next.join() ? was.on : next;
  was = { prefs, who: session, on };
  return on;
}

/**
 * What their records are pressed in, put on the page itself: every disc there is reads two
 * colours off it (lib/groove.ts `pressedFor`), so a record needs to know nothing about the
 * Shop. As soon as this code is there, which is before a record of theirs is drawn.
 */
function pressRecords(): void {
  const [disc, ghost] = wornNow().map((id) => WEAR[id].vinyl).find(Boolean) ?? [];
  const { style } = document.documentElement;
  for (const [name, colour] of [["--vinyl", disc], ["--ghost", ghost]] as const) if (colour) style.setProperty(name, colour); else style.removeProperty(name);
}
if (typeof window !== "undefined") { pressRecords(); hear(pressRecords); }

function hear(changed: () => void): () => void {
  window.addEventListener(PREFS_CHANGED, changed);
  window.addEventListener("storage", changed);
  return () => { window.removeEventListener(PREFS_CHANGED, changed); window.removeEventListener("storage", changed); };
}

/** What he has on: the same list for as long as nothing changes. Nothing on a server, for a guest, or before there is an account. */
export function useWorn(): readonly WearId[] {
  const on = useSyncExternalStore(hear, wornNow, () => NONE);
  /* he has it on: a page that was waiting for that may show him (boot.ts) */
  useEffect(() => document.documentElement.removeAttribute("data-dressing"), []);
  return on;
}

/** What the ledger proves is theirs, first bought first: written down only when it is news, and what it does not prove comes off him. */
export function proved(ids: readonly string[]): void {
  const of = mine();
  if (!of) return;
  const has = ids.filter(isWear);
  const { worn } = readPrefs();
  if (worn?.of === of ? worn.has.join() === has.join() : !has.length) return;
  writePrefs({ worn: { of, has, put: worn?.of === of ? worn.put : {} } });
}

/** Put a thing on him, or, with null, take off what is in a place. */
export function putOn(place: Place, id: WearId | null): void {
  const of = mine();
  if (!of) return;
  const { worn } = readPrefs();
  const kept = worn?.of === of ? worn : { of, has: [], put: {} };
  writePrefs({ worn: { ...kept, has: id && !kept.has.includes(id) ? [...kept.has, id] : kept.has, put: { ...kept.put, [place]: id } } });
}
