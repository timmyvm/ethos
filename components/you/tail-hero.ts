/**
 * His tail as the one big thing in a booth: on You (components/you/Tail.tsx), on the day's own
 * page after a recording (components/StreakMoment.tsx), and on the picture of it somebody sends
 * (components/result/send-it.ts). It is the same tail drawn by the same hand
 * (components/demos/tail.ts): a day on it is the day it is in the sheet it opens. What is here is
 * only where it lies.
 *
 * It comes in at the booth's left edge as thick as it gets, or out from behind him where he
 * stands there, lies along the foot, goes up round a bend that breaks the booth's right edge, and
 * comes back over the top. So the days in a row are set inside it, and the longer somebody stays
 * the further round them it goes. It is as long as its days until the way is full, and then it
 * closes up, as it does everywhere: the days first, then the bands. Once four weeks are woven
 * it never lies shorter than the way again: the bands have all of it that the days leave.
 */

import { DAY, at, fits, half, through, weave, type Shape } from "@/components/demos/tail";
import type { Pt } from "@/components/demos/weave";

export interface Hero {
  shape: Shape;
  /** what it is drawn in */
  w: number;
  h: number;
  /** how far down the top of the band is, where the count stands on it */
  floor: number;
  /** how far down the highest of it is, dark tip and all: while it has not gone up the bend, what is said on it steps up */
  top: number;
  /** how far from the left edge the nearest of it is once it has come back over the top, dark tip and all, and no end to it until it has: the count has all the room there is over it for as long as the tail is not there */
  back: number;
}

/** how far apart the places it goes through are: as far as they are in the bend */
const STEP = 0.9;
/** down from behind his hip to the foot of the booth: how far across from the middle of him, and how far over where it lies there, against how thick it is */
const HIP: readonly Pt[] = [[0, 0.56], [1, 0.17]];
/** and up the edge it is bowed out by so much of that, so it is a tail and not a pipe */
const BOW = 0.08;
/** his own four, before the days */
const OWN = 4;

/** Where it lies in one booth and not another. */
export interface Lie {
  /** how far beyond the booth's right edge its bend goes: on a phone that edge is 16 from the phone's own, which cuts it; where there is no edge to cut it, it is whole */
  past?: number;
  /** how much of the booth there is under it and over it */
  inset?: number;
  /** All of it stays along the foot, closed up if it has to be: a tail with no day on it is his own four and a place for the first, and does not go up the bend into what is said over it. */
  flat?: boolean;
  /** no bend of it is wider than this. In a booth that is taller than two of them it goes up the edge from the one to the other. */
  bend?: number;
  /** he stands at its root, with the middle of him so far across, and it comes out from behind his hip */
  him?: number;
  /** how far from the left edge it ends, over the top, once it has gone all the way */
  end?: number;
}

/** In the booth of the day itself, which is as tall as the phone leaves it (components/StreakMoment.tsx): how thick it is there, 74 on any phone and more on what is taller than one, and how it lies. */
export const dayBand = (h: number): number => Math.round(Math.max(46, Math.min(h * 0.125, Math.max(74, h * 0.1))));
export const dayLie = (band: number): Lie => ({ past: 21, inset: 8, bend: band * 1.75, end: band * 0.72 });

/** All of a tail in a block `w` by `h`, `band` thick. `hollow` are the days nobody spoke (`weave`). */
export function heroLies(days: number, w: number, h: number, band: number, hollow: readonly number[] = [], { past = 38, inset = 8, flat = false, bend = Infinity, him, end: ends }: Lie = {}): Hero {
  /* the middle of it along the foot and over the top, and how tight its bends are */
  const foot = h - inset - band / 2;
  const over = inset + band / 2;
  const r = Math.min(bend, (foot - over) / 2);
  const edge = w + past - band / 2;
  const cx = edge - r;
  /* it is as thick as it gets by the time it is seen (tail.ts `half`) */
  const from = him === undefined ? -band * 1.9 : him + band * 1.95;
  const end = ends ?? Math.max(band * 1.4, Math.min(w * 0.3, cx - band * 2.4));
  const rise = band * 0.05;
  const along = (a: number, b: number, at: (v: number, t: number) => Pt): Pt[] => {
    const n = Math.max(1, Math.round(Math.abs(b - a) / (band * STEP)));
    return Array.from({ length: n }, (_, i): Pt => { const t = i / n; return at(a + (b - a) * t, t); });
  };
  /** so many twelfths of a turn round a bend whose middle is that far down */
  const round = (y: number, ...twelfths: number[]) => twelfths.map((i): Pt => { const a = (i * Math.PI) / 6; return [cx + r * Math.sin(a), y + r * Math.cos(a)]; });
  const way = through([
    ...(him === undefined ? [] : HIP.map(([x, y]): Pt => [him + band * x * Math.min(1, (cx - him) / (from - him)), foot - band * y])),
    /* along the foot, with a little life in it where it is seen. Where he stands there is less of that, and on a phone none: two places nearer than half of how thick it is would fold it over itself */
    ...(cx - from > band * 0.5 ? along(from, cx, (x) => [x, foot - (x > 0 ? rise * Math.sin((Math.PI * x) / cx) : 0)]) : []),
    /* up round the bend, and up the edge as far as the next where they are two */
    ...round(foot - r, 0, 1, 2),
    ...(foot - over > 2 * r + 1 ? along(foot - r, over + r, (y, t) => [edge + BOW * band * Math.sin(Math.PI * t), y]) : []),
    ...round(over + r, 3, 4, 5),
    /* and back over the top, its end turned in a little */
    ...along(cx, end, (x, t) => [x, over + band * 0.12 * t * t]),
    [end, over + band * 0.12],
  ]);
  /* the first of his own stripes is the first thing seen of it */
  const root = him === undefined ? band * 1.9 + 6 : band * 0.95;
  const tip = band * 0.9;
  const cuts = weave(days, hollow);
  const room = (flat ? Math.min(way.s[way.s.length - 1], Math.min(cx, w) - from) : way.s[way.s.length - 1]) - root - tip * 0.95;
  /* Four weeks woven are a day and a half long anywhere else, and here that left the tail at its shortest on its best day. A tail that has gone round stays round: the bands share whatever of the way the days since do not take, and each says its pattern as often as it has room for (tail.ts `pieces`). */
  const lie = (on: readonly number[]) => {
    const sizes = fits(days, on, room, band * DAY);
    const seen = on.length - sizes.behind;
    const taken = (sizes.behind ? 0 : OWN) * sizes.own + (days - (on.at(-1) ?? 0)) * sizes.pitch + seen * (sizes.band + sizes.gap);
    if (seen > 0 && taken < room) sizes.band += (room - taken) / seen;
    return sizes;
  };
  /* and the day four weeks are full, how it lay before they were woven (BigTail.tsx draws them together) */
  const before = days > 0 && cuts.at(-1) === days ? cuts.slice(0, -1) : null;
  const shape: Shape = { way, ...lie(cuts), cuts, ...(before ? { was: { ...lie(before), cuts: before } } : null), root, tip, wide: band, lift: band * 0.1 };
  /* the highest it gets, and the furthest back over the top, as far as the end of its tip */
  const to = at(shape, days) + tip;
  let [top, back] = [h, Infinity];
  for (let i = 0; i < way.s.length && way.s[i] <= to; i++) {
    const [x, y] = way.pts[i];
    top = Math.min(top, y - half(shape, way.s[i]));
    if (y < foot - r && x < cx) back = Math.min(back, x);
  }
  return { shape, w, h, floor: foot - band / 2 - rise * Math.sin((Math.PI * Math.min(cx, 48)) / cx), top, back };
}
