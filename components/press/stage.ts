/**
 * Where everything on a walk's stage goes (components/press/Walk.tsx), worked
 * out from the phone and from how far down his words come. Every length is from
 * the top left of the stage, and nothing is drawn here (lib/walk-stage.test.ts).
 */

export interface Room {
  w: number;
  h: number;
  /** the middle of the key's top edge, which he stands on */
  key: readonly [x: number, y: number];
  /** the foot of the phone */
  foot: number;
  /** where the stage itself is on the phone, for a place that is given from the phone's own corner */
  at?: readonly [x: number, y: number];
}
/** in the corner he leans on what there is to press; on the floor he waits; on the key he says a line of his own; and on the line he is where the recorder has him */
export type Place = "corner" | "floor" | "key" | "line";

/** Standing on the key, at most. He is laid out at this size and only ever drawn smaller: a phone moves a picture of him, and one made bigger is a blurred one. */
export const BIG = 320;
/** on the line, over what is on its way */
const WAITS = 184;
/** leaning on an answer, seen to the chest */
const LEAN = 134;
/** how far down him his feet are, in parts of his width (components/demos/rig.ts) */
export const FEET = 430 / 420;
/** the least of him that is still him: with less room than this he leaves it to the words */
const LEAST = 76;

export function stageOf({ w, h, key, foot, at = [0, 0] }: Room, place: Place, /** where his words end */ said: number, /** he stands whole beside what there is to look at, and does not lean on it */ whole = false, /** on the line, where that is on the phone */ stands: { left: number; top: number; width: number } | null = null) {
  const lean = w < 350 ? 108 : LEAN;
  /* air under the bar where the phone has it to give, and as much on every screen: his words start at one height */
  const lead = foot > 680 ? 18 : foot > 598 ? 10 : 4;
  const bust = Math.round(lean * 0.74) + 8;
  /* What he leans on, by its top edge. Three lines of his are as tall as he is over it; a fourth makes room for itself, and he goes down with it. */
  const edge = whole ? lead + bust : Math.max(lead + bust, said + 10);
  const size = place === "corner" ? lean : place === "floor" ? WAITS : Math.min(BIG, 0.84 * w, (key[1] - said - 24) / FEET);
  if (place === "line" && stands) return { lean, words: lead + 2, edge, him: { size: stands.width, x: stands.left - at[0], y: stands.top - at[1], shown: true }, feet: stands.top - at[1] + stands.width * FEET };
  const x = place === "corner" ? w - lean - 16 : place === "floor" ? (w - WAITS) / 2 : key[0] - size / 2;
  const y = place === "corner" ? edge - bust : place === "floor" ? Math.max(4, Math.round(0.42 * h) - 214) : key[1] - size * FEET;
  return { lean, words: lead + 2, edge, him: { size, x, y, shown: size >= LEAST }, feet: y + size * FEET };
}
