/**
 * Where everything on the first run's stage goes (components/press/Walk.tsx), worked
 * out from the phone and from how far down his words come. Every length is from the top
 * left of the stage, and nothing is drawn here (lib/walk-stage.test.ts).
 */

export interface Room {
  w: number;
  h: number;
  /** the middle of the key's top edge, which he stands on */
  key: readonly [x: number, y: number];
  /** the foot of the phone */
  foot: number;
}
/** on the key he says a line of his own. In the corner he asks: he is laid out leaning on what there is to press, which is where that begins, and on a phone he is not drawn there (app/look/front.css, app/look/lessons.css) */
export type Place = "corner" | "key";

/** Standing on the key, at most. He is laid out at this size and only ever drawn smaller: a phone moves a picture of him, and one made bigger is a blurred one. */
export const BIG = 220;
/** leaning on an answer, seen to the chest */
const LEAN = 96;
/** how far down him his feet are, in parts of his width (components/demos/rig.ts) */
export const FEET = 430 / 420;
/** and his ears stand up out of the box he is drawn in by this much of it */
const EARS = 0.06;
/** however low he leans, this much of him is over the edge: all of his face, and his chin */
const FACE = 0.65;
/** the least of him that is still him: with less room than this he leaves it to the words */
const LEAST = 76;

/** `said` is how far down the longest thing he may say on this page comes, so what he leans on stands where it stands from the first frame, whatever he says. `over` is how far down the grey line over his head comes: on a small phone he leans a little lower, so that it is over his ears and not through them. */
export function stageOf({ w, key, foot }: Room, place: Place, said: number, over = 0) {
  const lean = w < 350 ? 80 : LEAN;
  /* where his words begin. It is one height on every page, and where the phone is tall it is where a title stands on every page that has an arrow over it (app/globals.css, the door) */
  const words = foot > 680 ? 10 : foot > 598 ? 7 : 3;
  const bust = Math.round(lean * 0.74) + 8;
  /* as high as he goes: at his own words, or with his ears under the grey line */
  const top = over ? over + 3 + lean * EARS : words;
  /* the top edge of what he leans on: he is as tall over it as three lines of his, and it goes down with a fourth */
  const edge = Math.max(words + bust, said + 10, Math.ceil(top + lean * FACE));
  const size = place === "corner" ? lean : Math.min(BIG, 0.84 * w, (key[1] - said - 24) / FEET);
  const x = place === "corner" ? w - lean - 16 : key[0] - size / 2;
  const y = place === "corner" ? Math.max(edge - bust, top) : key[1] - size * FEET;
  return { lean, words, edge, him: { size, x, y, shown: size >= LEAST } };
}
