/**
 * The score arriving, as times. Each star is a quarter of a second with as long
 * a rest after it; then what they add up to, the number, what it is held against
 * once it has stopped, what was counted, and the way on. The sounds are the app's kit laid on the same times
 * (lib/sound-recipes.ts glanceCues), and each is felt as it is heard
 * (lib/haptic-cues.ts). A tap brings all of it at once.
 */

import { hapticsForCues, type HapticCue } from "./haptic-cues";
import { glanceCues, landMs, type Cue, type GlanceClock, type GlanceWin, type SoundId } from "./sound-recipes";

/** he goes through the recording once, first word to last, before anything is said about it */
export const READ_MS = 2200;
/** and looks up, and by then the words he went through have lifted away */
export const LOOK_UP_MS = 420;
export const WORDS_GO_MS = READ_MS + 180;

/** When a star starts, how far apart they are, and how long one takes to get to its seat. */
export const SHOW: GlanceClock = { landAfter: 130, starStep: 460, starMs: 540 };
const STAR_AT = 160;
/** after the last star, or after what three add up to */
const NUMBER_MS = 360;
/** How long the number takes to stop, by how many places it has: the last one starts first (app/globals.css `.reel`). */
export const reelMs = (places: number) => (places ? 70 + (places - 1) * 45 + 260 : 0);
/** after the number, and never less than this after what is said under it */
const FACTS_MS = 580;
const READ_IT_MS = 360;
const KEY_MS = 440;

export interface Show {
  /** ms: each star, what three of them add up to, the number, what it is held against, what was counted, the way on */
  at: { stars: number[]; three: number | null; number: number; under: number; facts: number; key: number };
  /** the same as one row, for useBeats */
  beats: number[];
  cues: Cue[];
  felt: HapticCue[];
}

export function scoreShow(win: GlanceWin, /** how many figures the number has; none where words stand in its place */ places = 3): Show {
  const n = Math.max(0, Math.min(3, Math.round(win.stars)));
  const stars = Array.from({ length: n }, (_, i) => STAR_AT + i * SHOW.starStep);
  const cues = glanceCues(win, SHOW);
  const top = cues.find((c) => c.slot === "top");
  const three = cues.find((c) => c.slot === "three")?.atMs ?? null;
  const settled = three ?? (n ? stars[n - 1] + SHOW.starMs - 100 : STAR_AT);
  /* a win's sound has a beat it lands on, and the number lands with it */
  const number = top ? landMs(top) : settled + (n ? NUMBER_MS : 0);
  if (!top && n) cues.push({ sound: "ding" satisfies SoundId, atMs: number, slot: "number" });
  const under = number + reelMs(places);
  const facts = Math.max(number + FACTS_MS, under + READ_IT_MS);
  const key = facts + KEY_MS;
  return { at: { stars, three, number, under, facts, key }, beats: [...stars, ...(three === null ? [] : [three]), number, under, facts, key], cues, felt: hapticsForCues(cues) };
}

/**
 * What is still to be heard. A best is only known once the recording is stored,
 * and that can be after the show has started: its sound then lands with the
 * number if there is time, and as soon as it is known if there is not. A tap that
 * brings everything leaves one sound, on the number.
 */
export function lateCues(show: Show, win: GlanceWin, hurried: boolean): Cue[] {
  const fresh = scoreShow(win);
  const top = fresh.cues.find((c) => c.slot === "top");
  const last: Cue | null = top ? { ...top, atMs: hurried ? 0 : Math.max(0, show.at.number - (landMs(top) - top.atMs)) } : win.stars ? { sound: "ding", atMs: hurried ? 0 : show.at.number, slot: "number" } : null;
  return [...(hurried ? [] : show.cues.filter((c) => c.slot !== "top" && c.slot !== "number")), ...(last ? [last] : [])];
}
