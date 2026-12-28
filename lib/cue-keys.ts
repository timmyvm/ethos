/**
 * This phone's keys for the carried cue (#477), and how a cue is emptied of
 * what somebody said, apart from lib/cue-store.ts so that signing out
 * (lib/clear-phone.ts) and the ways to delete, on the phone and on the server
 * (lib/clear-account.ts), need none of the cue's engine.
 */

import { phoneStore } from "./store";

/** This phone's copy: `{ uid, state }`. */
export const CUE_KEY = "ethos.cue";
/** The day the warm-up was skipped on this phone: it stays away until tomorrow. */
export const WARMUP_SKIPPED_KEY = "ethos.cue.skipped";

/**
 * A stored cue once something they said has been deleted. One recording went: the
 * cue stays with its number, without the sentence the recorder has them say again
 * and, where it is about a word they repeated, without the cue, since that word is
 * theirs too. Nothing says which recording it came out of, and it does not need to:
 * the fixed sentence stands in, and the next recording sets another. All of them
 * went: there is no last time to speak of, so nothing is carried.
 *
 * It is written and never cleared, and a moment later than what it replaces:
 * another phone still holding the sentence would put it back on an account that had
 * none (lib/cue-store.ts `accountBehind`). Only a moment, because its date is also
 * how a "last time" is known to be the last (lib/carried-cue.ts `saidLastTime`).
 * Null where there is nothing to change.
 */
export function cueAfterDelete(raw: unknown, all: boolean): unknown {
  const was = raw as { v?: unknown; cue?: { kind?: unknown; line?: unknown } | null; aside?: unknown; at?: unknown } | null;
  if (!was || typeof was !== "object") return null;
  if (!all && !was.cue?.line && was.cue?.kind !== "repeat") return null;
  const at = momentLater(was.at);
  if (all) return { v: 1, cue: null, aside: [], at };
  return { ...was, cue: was.cue!.kind === "repeat" ? null : { ...was.cue, line: null }, at };
}

/** Just after a stored date, which is enough to be the newer of two copies; now, where there is none to read. */
export function momentLater(at: unknown): string {
  const was = typeof at === "string" ? Date.parse(at) : NaN;
  return new Date(Number.isFinite(was) ? was + 1 : Date.now()).toISOString();
}

/** The same, for this phone's copy: before the request goes, because a page that is being left never runs what comes after it. */
export function dropCueWords(all: boolean): void {
  try {
    const kept = JSON.parse(phoneStore.getItem(CUE_KEY) ?? "null") as { state?: unknown } | null;
    const state = kept && cueAfterDelete(kept.state, all);
    if (state) phoneStore.setItem(CUE_KEY, JSON.stringify({ ...kept, state }));
  } catch {}
}
