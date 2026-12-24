/**
 * Him going through the week's boss, as times (components/result/Points.tsx). He
 * goes along the recording from their first word to their last, and as he gets to
 * where a point was said it stands up: one at a time, in the order they said them,
 * each with a star's own sound and its haptic. Then the ones they missed are named,
 * and then what it comes to. A tap brings all of it at once, as on the score.
 */

import type { Fight } from "./boss-fight";
import { READ_MS } from "./score-show";
import type { Cue, SoundId } from "./sound-recipes";

/** when he sets off, and when the first can stand: he and the line have come to rest */
const OFF_MS = 320;
const FIRST_MS = 760;
/** one stands up and there is time to see whose words are beside it */
const STEP_MS = 680;
/** he stays where it was said for a moment before he goes on */
const REST_MS = 220;
const RUN_OUT_MS = 420;
const NAMED_MS = 120;
/** between two that are named, and how long after the last of them it is said what it comes to */
const NAME_MS = 110;
const HEAD_MS = 320;
const KEY_MS = 440;

export interface FightShow {
  /** the points that stand up, in the order they do: as they were said, and any whose second is not known after those */
  order: number[];
  /** ms: each of those, him at the end of the recording, the first missed one, what it comes to, the way on */
  at: { points: number[]; end: number; missed: number | null; head: number; key: number };
  /** the same as one row, for useShow */
  beats: number[];
  /** how far along the recording he is, 0 to 1, and when */
  path: { ms: number; to: number }[];
  cues: Cue[];
}

export function fightShow(fight: Pick<Fight, "points" | "covered" | "of">, seconds: number): FightShow {
  const up = fight.points.flatMap((p, i) => (p.covered ? [{ i, at: p.at }] : []));
  const order = [...up.filter((x) => x.at).sort((a, b) => a.at!.from - b.at!.from), ...up.filter((x) => !x.at)];
  const points = order.map((_, k) => FIRST_MS + k * STEP_MS);
  const end = points.length ? points[points.length - 1] + REST_MS + RUN_OUT_MS : OFF_MS + READ_MS;
  const missing = fight.of - fight.covered;
  const missed = missing ? end + NAMED_MS : null;
  const head = missed === null ? end + NAMED_MS : missed + (missing - 1) * NAME_MS + HEAD_MS;
  const key = head + KEY_MS;

  const path = [{ ms: OFF_MS, to: 0 }];
  order.forEach(({ at }, k) => {
    if (!at) return;
    /* never back the way he came: two points can be in the same few words */
    const to = Math.max(path[path.length - 1].to, Math.min(1, at.until / Math.max(1, seconds)));
    path.push({ ms: points[k], to }, { ms: points[k] + REST_MS, to });
  });
  path.push({ ms: end, to: 1 });

  const all = missing === 0;
  const star = (k: number): SoundId => (all && k === order.length - 1 ? "star-3" : k ? "star-2" : "star-1");
  const cues: Cue[] = points.map((atMs, k) => ({ sound: star(k), atMs, slot: `point-${k}` }));
  if (all) cues.push({ sound: "round", atMs: head, slot: "head" });
  return { order: order.map((x) => x.i), at: { points, end, missed, head, key }, beats: [...points, end, ...(missed === null ? [] : [missed]), head, key], path, cues };
}

/** What is heard of it: all of it in its own time, or one sound for what it came to when a tap brought the rest. Nothing where no point was covered. */
export function fightCues(show: FightShow, hurried: boolean): Cue[] {
  if (!hurried || !show.order.length) return show.cues;
  return [{ sound: show.at.missed === null ? "round" : "ding", atMs: 0, slot: "head" }];
}
