/**
 * Owed once (the YAY wave, plan.md section 4): a win that is noticed on
 * a later screen, not at the take, sounds and is felt once, on the
 * phone that sees it, and never again for the same rise.
 *
 *  - the account's level, on You (`ethos.level.heard`: the level this
 *    phone last heard). It comes up on a sheet of its own, so it is seen
 *    whatever the phone can sound, and that is enough;
 *  - a badge earned, on You's shelf (`ethos.badges.seen`: the earned
 *    badges this phone has seen);
 *  - a skill's reading risen, on its page (`ethos.trait.heard`: each
 *    one as this phone last heard it).
 *
 * The rules every one keeps:
 *  - An empty store is seeded silently with what is there now: the
 *    first visit after this shipped, cleared storage, a private window
 *    and the iPhone app's first launch (its storage is not Safari's)
 *    hear nothing. Only a rise after the seed plays.
 *  - A rise is marked heard only once it could be delivered: a sound
 *    could play (Sound on and a tap has made the context) or a haptic
 *    could be felt (the app, or a Vibration API the page may use). A
 *    visit before any tap, or with both switches off, leaves it owed.
 *  - What was heard is one account's: signing in to another on this phone
 *    is an empty store, and never a level or a badge reached long ago.
 *  - Every read and write is caught: no storage, no moment, no error.
 *
 * The decisions are pure (`levelOwed`, `badgesOwed`, `traitOwed`) and
 * read a store handed to them, so a test runs them on a Map.
 */

import { takePlaying } from "./audio-session";
import { hapticEnv } from "./haptics";
import { phoneAccount } from "./held";
import { readPrefs } from "./prefs";
import { canSound } from "./sound";
import { phoneStore } from "./store";

export const LEVEL_HEARD = "ethos.level.heard";
export const BADGES_SEEN = "ethos.badges.seen";
export const TRAIT_HEARD = "ethos.trait.heard";

/** Where the heard values live: localStorage in the app, a Map in a test. */
export type HeardStore = { get: (key: string) => string | null; set: (key: string, value: string) => void };

/** This phone's own store, every call caught, with the account each value is of. One from before that was written down is taken for theirs. */
export const deviceStore: HeardStore = {
  get(key) {
    try {
      const raw = phoneStore.getItem(key);
      const kept = JSON.parse(raw ?? "null") as { uid?: unknown; value?: unknown } | null;
      if (typeof kept !== "object" || kept === null || !("uid" in kept)) return raw;
      return kept.uid === phoneAccount() ? JSON.stringify(kept.value) : null;
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      phoneStore.setItem(key, JSON.stringify({ uid: phoneAccount(), value: JSON.parse(value) }));
    } catch {}
  },
};

function read<T>(store: HeardStore, key: string, valid: (v: unknown) => v is T): T | null {
  try {
    const raw = store.get(key);
    if (raw === null) return null;
    const v: unknown = JSON.parse(raw);
    return valid(v) ? v : null;
  } catch {
    return null;
  }
}

function write(store: HeardStore, key: string, value: unknown): void {
  try {
    store.set(key, JSON.stringify(value));
  } catch {}
}

const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isIds = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");
const isReadings = (v: unknown): v is Record<string, number> =>
  typeof v === "object" && v !== null && !Array.isArray(v) && Object.values(v).every(isNumber);

/* ------------------------------------------------------------------ */
/* Whether a moment can be delivered now                               */
/* ------------------------------------------------------------------ */

/**
 * Whether a haptic would be felt now: Haptics on, no take of the
 * person's own playing (lib/haptics.ts drops a win's moment then, as
 * `canSound` already says for the sound), and the app, or a Vibration
 * API the page may already use (Chrome blocks `vibrate` until the page
 * has had a tap, so a cold open is not a delivery).
 */
export function canFeel(): boolean {
  try {
    if (!readPrefs().haptics) return false;
    if (takePlaying()) return false;
    const env = hapticEnv();
    if (env === "native") return true;
    if (env !== "vibrate") return false;
    const ua = (navigator as { userActivation?: { hasBeenActive?: boolean } }).userActivation;
    return ua?.hasBeenActive !== false;
  } catch {
    return false;
  }
}

/** A moment can land: heard, or felt. */
export function canDeliver(): boolean {
  try {
    return canSound() || canFeel();
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* The account's level                                                 */
/* ------------------------------------------------------------------ */

/**
 * The level against the one this phone last heard: "seed" (nothing
 * heard yet: keep it, play nothing), "play" (a rise), "quiet".
 */
export function levelOwed(level: number, heard: number | null): "seed" | "play" | "quiet" {
  if (heard === null) return "seed";
  return level > heard ? "play" : "quiet";
}

/** The level this phone last heard, or null. */
function heardLevel(store: HeardStore = deviceStore): number | null {
  return read(store, LEVEL_HEARD, isNumber);
}

/**
 * Looked at, not claimed: the level this phone last heard when a rise is
 * owed, else null. An empty store is seeded here, silently.
 */
export function owedLevelFrom(level: number, store: HeardStore = deviceStore): number | null {
  if (!(level > 0)) return null;
  const heard = heardLevel(store);
  const owed = levelOwed(level, heard);
  if (owed === "seed") {
    write(store, LEVEL_HEARD, level);
    return null;
  }
  if (owed === "quiet") {
    if (heard !== level) write(store, LEVEL_HEARD, level);
    return null;
  }
  return heard;
}

/** The level's moment, claimed as its sheet comes up: true when it is owed, and then it is marked heard. */
export function claimLevel(level: number, store: HeardStore = deviceStore): boolean {
  if (levelOwed(level, heardLevel(store)) !== "play") return false;
  write(store, LEVEL_HEARD, level);
  return true;
}

/* ------------------------------------------------------------------ */
/* Badges                                                              */
/* ------------------------------------------------------------------ */

/**
 * The badges earned that this phone has not seen, in the shelf's order;
 * `seed` when nothing has been seen yet (keep them all, play nothing).
 */
export function badgesOwed(earned: readonly string[], seen: readonly string[] | null): { seed: boolean; fresh: string[] } {
  if (seen === null) return { seed: true, fresh: [] };
  const had = new Set(seen);
  return { seed: false, fresh: earned.filter((id) => !had.has(id)) };
}

/** The badges this phone has seen, or null when it has seen none (an empty store). */
export function seenBadges(store: HeardStore = deviceStore): string[] | null {
  return read(store, BADGES_SEEN, isIds);
}

/**
 * The first badge owed its moment (one badge a visit gets it), or null.
 * An empty store is seeded here with every badge earned, silently.
 */
export function owedBadge(earned: readonly string[], store: HeardStore = deviceStore): string | null {
  const owed = badgesOwed(earned, read(store, BADGES_SEEN, isIds));
  if (owed.seed) {
    write(store, BADGES_SEEN, [...earned]);
    return null;
  }
  return owed.fresh[0] ?? null;
}

/**
 * A badge's moment, claimed as it lands: every badge earned is marked
 * seen, so one visit gives one moment and the next is quiet. False, and
 * nothing marked, when the badge is no longer owed or cannot land now.
 */
export function claimBadge(id: string, earned: readonly string[], deliverable = canDeliver(), store: HeardStore = deviceStore): boolean {
  const seen = read(store, BADGES_SEEN, isIds);
  if (seen === null || seen.includes(id) || !earned.includes(id) || !deliverable) return false;
  write(store, BADGES_SEEN, [...new Set([...seen, ...earned])]);
  return true;
}

/* ------------------------------------------------------------------ */
/* A skill's reading                                                   */
/* ------------------------------------------------------------------ */

/**
 * A skill's reading going `from` (the recording before) `to` (the
 * latest), against what this phone last heard for it: "seed" (nothing
 * heard for this trait), "play" (a real rise, from a real reading, past
 * what was heard), "quiet" (a drop, a first reading, or heard already).
 */
export function traitOwed(from: number, to: number, heard: number | undefined): "seed" | "play" | "quiet" {
  if (heard === undefined) return "seed";
  return from > 0 && to > from && to > heard ? "play" : "quiet";
}

/**
 * On the page's read: any trait this phone has no reading for is seeded
 * with its current one, silently (all of them on an empty store).
 */
export function seedTraits(readings: Readonly<Record<string, number>>, store: HeardStore = deviceStore): void {
  const heard = read(store, TRAIT_HEARD, isReadings);
  const next: Record<string, number> = { ...(heard ?? {}) };
  let changed = heard === null;
  for (const [id, v] of Object.entries(readings)) {
    if (!isNumber(v) || id in next) continue;
    next[id] = v;
    changed = true;
  }
  if (changed) write(store, TRAIT_HEARD, next);
}

/**
 * A reading's rise, claimed as it is shown: true when it is owed and can
 * land now, and then `to` is what this phone has heard. A drop or a
 * rise already heard keeps `to` as the reading heard, silently; an
 * undeliverable rise stays owed.
 */
export function claimTrait(id: string, from: number, to: number, deliverable = canDeliver(), store: HeardStore = deviceStore): boolean {
  const heard = read(store, TRAIT_HEARD, isReadings);
  const owed = traitOwed(from, to, heard?.[id]);
  if (owed === "play" && !deliverable) return false;
  if (owed !== "quiet" || heard?.[id] !== to) write(store, TRAIT_HEARD, { ...(heard ?? {}), [id]: to });
  return owed === "play";
}
