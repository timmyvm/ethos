/**
 * What the week's boss came to, in the words that stand over his row of points
 * (components/games/BossRow.tsx): on the result, and on his own page once he is taken.
 *
 * Whether he is beaten is lib/boss-fight.ts's to say, and which points were covered is the
 * fact check's. Nobody is told how far under anything they were: what it takes is said
 * instead.
 */

import type { Checked, Fight, Span } from "./boss-fight";
import type { Cue, SoundId } from "./sound-recipes";

/** where he is in his row of points: behind them, in front of them, or at the one with this number */
export type BossAt = "behind" | "front" | number;

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** The verdict. Where the check of the points did not come back it says that first, and what stands is the line under it. */
export const bossVerdict = ({ beaten, checked = true }: { beaten: boolean; /** the points came back */ checked?: boolean }): string =>
  checked ? (beaten ? "You beat him" : "He’s still standing") : "I couldn’t check your points this time";

/** Under it: how many, and what beat him, or what would. */
export function bossLine(p: { covered: number | null; of: number; index: number | null; /** the last boss's number: null on a first */ last: number | null | undefined; beaten: boolean }): string {
  const { covered, of, index, last, beaten } = p;
  if (covered === null) return index === null ? "What you said is kept." : beaten ? `Your ${index} counts, and it beats him.` : `Your ${index} counts.`;
  const points = covered === of ? `all ${of} points` : covered ? `${covered} of ${of} points` : `none of the ${of} points`;
  if (beaten) return covered === of ? `${cap(points)}.` : `${cap(points)}, and ${index} is more than last time’s ${last}.`;
  return `${cap(points)}. All ${of} beats him${typeof last === "number" ? `, and so does more than ${last}` : ""}.`;
}

/* ------------------------------------------------------------ point by point */

/** Something they said that the topic says otherwise. */
export interface WrongPoint { quote: string; why: string; hedged: boolean }
export interface ListedPoint { truth: string; covered: boolean; said: string | null; at: Span | null; wrong: WrongPoint[] }

/** After something wrong that they had not said for certain. What that is worth is in the score; here it is only said that he heard it. */
export const NOT_SURE = "You did say you weren’t sure.";

/** His points as a list, each with what was wrong about it under it. What was wrong and is about none of them comes after (one from before a claim said which it was about). */
export function listedPoints(fight: Pick<Fight, "points">, claims: Checked["claims"]): { points: ListedPoint[]; other: WrongPoint[] } {
  const wrong = claims.filter((c) => c.verdict === "contradicted").map(({ quote, why, hedged, point }) => ({ point, it: { quote, why, hedged } }));
  const of = (i: number) => wrong.filter((w) => w.point === i).map((w) => w.it);
  return { points: fight.points.map((p, i) => ({ ...p, wrong: of(i) })), other: wrong.filter((w) => typeof w.point !== "number" || !fight.points[w.point]).map((w) => w.it) };
}

/* --------------------------------------------------------------- when it happens */

/** he and the line have come to rest, and it can be seen how many there are */
const FIRST_MS = 760;
/** one stands up, he lands on another, and there is time to see whose words are under it */
const STEP_MS = 680;
/** he has got to where he ends up, and then it is said what it came to */
const REST_MS = 560;
const LINE_MS = 220;
const KEY_MS = 460;

export interface BossShow {
  /** the points that stand up, in the order they were said; any whose second is not known come after those */
  order: number[];
  /** where he is before any of them has, and after each */
  on: BossAt[];
  /** ms: each of them, the verdict, the line under it, the way on */
  at: { points: number[]; verdict: number; line: number; key: number };
  beats: number[];
  cues: Cue[];
}

/**
 * Him losing his footing, as times. He stands on the next one they covered, and it goes up from under
 * him: so he is always put off by what they said. Where one is left that they did not, he ends on that:
 * sat down on it if their number beat him all the same, with his arms folded if nothing did. Where none
 * is, he comes down on the floor.
 */
export function bossShow(fight: Pick<Fight, "points">, beaten: boolean): BossShow {
  const up = fight.points.flatMap((p, i) => (p.covered ? [{ i, at: p.at?.from ?? Infinity }] : []));
  const order = up.sort((a, b) => a.at - b.at || a.i - b.i).map((x) => x.i);
  const down = fight.points.flatMap((p, i) => (p.covered ? [] : [i]));
  const rest: BossAt = down.length ? down[down.length - 1] : "front";
  const on: BossAt[] = [...order, rest];
  const points = order.map((_, k) => FIRST_MS + k * STEP_MS);
  const verdict = (points[points.length - 1] ?? FIRST_MS - REST_MS + 200) + REST_MS;
  const line = verdict + LINE_MS, key = line + KEY_MS;
  const star = (k: number): SoundId => (!down.length && k === order.length - 1 ? "star-3" : k ? "star-2" : "star-1");
  const cues: Cue[] = points.map((atMs, k) => ({ sound: star(k), atMs, slot: `point-${k}` }));
  if (beaten) cues.push({ sound: "boss", atMs: verdict, slot: "head" });
  return { order, on, at: { points, verdict, line, key }, beats: [...points, verdict, line, key], cues };
}
/** What is still to be heard: all of it in its own time, or, when a tap brought the rest at once, the one sound for what it came to. */
export const bossCues = (show: BossShow, hurried: boolean): Cue[] => (hurried ? show.cues.filter((c) => c.slot === "head").map((c) => ({ ...c, atMs: 0 })) : show.cues);
