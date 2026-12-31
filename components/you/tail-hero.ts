/**
 * His tail as the one big thing on You (components/you/Tail.tsx). It is the same tail drawn
 * by the same hand (components/demos/tail.ts): a day on it is the day it is in the sheet it
 * opens. What is here is only where it lies.
 *
 * It lies in the page's booth. It comes in at the booth's left edge as thick as it gets, lies
 * along the foot, goes up round a bend that breaks the booth's right edge, and comes back
 * over the top. So the days in a row are set inside it, and the longer somebody stays the
 * further round them it goes. It is as long as its days until the way is full, and then it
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
/** his own four, before the days */
const OWN = 4;

/**
 * All of a tail in a block `w` by `h`, `band` thick. `hollow` are the days nobody spoke
 * (`weave`). `inset` is how much of the booth there is under it and over it. `past` is how
 * far beyond the block's right edge its bend goes: on a phone the booth's edge is 16 from the
 * phone's own, which cuts it; where there is no edge to cut it, it is whole. `flat` keeps
 * all of it along the foot, closed up if it has to be: a tail with no day on it is his own
 * four and a place for the first, and does not go up the bend into what is said over it.
 */
export function heroLies(days: number, w: number, h: number, band: number, hollow: readonly number[] = [], { past = 38, inset = 8, flat = false }: { past?: number; inset?: number; flat?: boolean } = {}): Hero {
  /* the middle of it along the foot, how tight the bend is, and the middle of it over the top */
  const foot = h - inset - band / 2;
  const r = (h - 2 * inset - band) / 2;
  const cx = w + past - band / 2 - r;
  /* it is as thick as it gets by the time it is seen (tail.ts `half`) */
  const from = -band * 1.9;
  const end = Math.max(band * 1.4, Math.min(w * 0.3, cx - band * 2.4));
  const rise = band * 0.05;
  const along = (a: number, b: number, y: (t: number) => number): Pt[] => {
    const n = Math.max(1, Math.round(Math.abs(b - a) / (band * STEP)));
    return Array.from({ length: n }, (_, i): Pt => { const t = i / n; return [a + (b - a) * t, y(t)]; });
  };
  const way = through([
    /* along the foot, with a little life in it where it is seen */
    ...along(from, cx, (t) => { const x = from + (cx - from) * t; return foot - (x > 0 ? rise * Math.sin((Math.PI * x) / cx) : 0); }),
    /* up round the bend */
    ...Array.from({ length: 6 }, (_, i): Pt => { const a = (i * Math.PI) / 6; return [cx + r * Math.sin(a), foot - r + r * Math.cos(a)]; }),
    /* and back over the top, its end turned in a little */
    ...along(cx, end, (t) => foot - 2 * r + band * 0.12 * t * t),
    [end, foot - 2 * r + band * 0.12],
  ]);
  /* the first of his own stripes is the first thing seen of it */
  const root = band * 1.9 + 6;
  const tip = band * 0.9;
  const cuts = weave(days, hollow);
  const room = (flat ? Math.min(way.s[way.s.length - 1], Math.min(cx, w) - from) : way.s[way.s.length - 1]) - root - tip * 0.95;
  const sizes = fits(days, cuts, room, band * DAY);
  /* Four weeks woven are a day and a half long anywhere else, and here that left the tail at its shortest on its best day. A tail that has gone round stays round: the bands share whatever of the way the days since do not take, and each says its pattern as often as it has room for (tail.ts `pieces`). */
  const seen = cuts.length - sizes.behind;
  const taken = (sizes.behind ? 0 : OWN) * sizes.own + (days - (cuts.at(-1) ?? 0)) * sizes.pitch + seen * (sizes.band + sizes.gap);
  if (seen > 0 && taken < room) sizes.band += (room - taken) / seen;
  const shape: Shape = { way, ...sizes, cuts, root, tip, wide: band, lift: band * 0.1 };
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
