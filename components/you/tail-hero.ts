/**
 * His tail as the one big thing on You (components/you/Tail.tsx). It is the same tail drawn
 * by the same hand (components/demos/tail.ts); what is here is only where it lies, and the
 * edge every day's stripe has on this page.
 *
 * It comes in from the left edge of the phone as thick as it gets, lies along the foot of
 * its block, goes up round a bend that the right edge of the phone cuts, and comes back
 * over the top. So the days in a row are set inside it, and the longer somebody stays the
 * further round them it goes. It is as long as its days until the way is full, and then it
 * closes up, as it does everywhere: the days first, then the bands.
 */

import { at, fits, longOf, ribbon, tailMarkup, through, weave, type Shape } from "@/components/demos/tail";
import type { Pt } from "@/components/demos/weave";

export interface Hero {
  shape: Shape;
  /** what it is drawn in */
  w: number;
  h: number;
  /** how far down the top of the band is, where the count stands on it */
  floor: number;
}

/** how far apart the places it goes through are: as far as they are in the bend */
const STEP = 0.9;
/** a day and the coat after it, against how thick the tail is, while there is room: wider than anywhere else he has one, so one day is a piece of gold that can be seen from across a room */
const PITCH = 0.8;
/** the light edge and the dark one every day's stripe has here, so seven of them can be counted */
const LIGHT = "#FFE38F";
const DARK = "#B03C1B";

/**
 * All of a tail in a block `w` by `h`, `band` thick. `hollow` are the days nobody spoke
 * (`weave`). `lead` is how far to the left of the block there is something for it to come out
 * from under (on a computer the rail; on a phone its own edge, and nothing), and its stripes
 * begin there. `past` is how far beyond the right edge its bend goes: on a phone the edge
 * cuts it, and where there is no edge it is whole.
 */
export function heroLies(days: number, w: number, h: number, band: number, hollow: readonly number[] = [], { lead = 0, past = 22 }: { lead?: number; past?: number } = {}): Hero {
  /* the middle of it along the foot, how tight the bend is, and the middle of it over the top */
  const foot = h - 2 - band / 2;
  const r = (h - 4 - band) / 2;
  const cx = w + past - band / 2 - r;
  /* it is as thick as it gets by the time it is seen (tail.ts `half`) */
  const from = -lead - band * 1.9;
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
  const room = way.s[way.s.length - 1] - root - tip * 0.95;
  return { shape: { way, ...fits(days, cuts, room, band * PITCH), cuts, root, tip, wide: band, lift: band * 0.1 }, w, h, floor: foot - band / 2 - rise * Math.sin((Math.PI * Math.min(cx, 48)) / cx) };
}

const r1 = (v: number) => Math.round(v * 10) / 10;

/**
 * The whole of it, every day of it, and over each day that is a stripe of its own an edge of
 * light where it begins and a dark one at both ends. Gold on his coat is two colours of one
 * warmth; the edges are what lets seven of them be told apart. Four weeks that are woven have
 * a pattern of their own and need none.
 */
export function heroMarkup({ shape: s }: Hero, days: number, uid: string, hollow: readonly number[] = []): string {
  const tail = tailMarkup(s, days, uid, hollow);
  const off = new Set(hollow);
  const line = Math.max(1, Math.min(1.8, s.stripe * 0.1));
  let dark = "", light = "";
  for (let i = s.cuts.at(-1) ?? 0; i < days; i++) {
    if (off.has(i)) continue;
    const [a, long] = [at(s, i), longOf(s, i)];
    dark += ribbon(s, a - line / 2, a + line / 2) + ribbon(s, a + long - line / 2, a + long + line / 2);
    if (long >= 9) light += ribbon(s, a + line / 2, a + line / 2 + Math.min(3.4, long * 0.17));
  }
  /* over the lit side of it, and cut to its outline as that is (tail.ts `tailMarkup`) */
  return tail + `<g clip-path="url(#${uid}tl)"><g transform="translate(${r1(-s.lift)} ${r1(-s.lift)})"><path data-t="shine" d="${light}" fill="${LIGHT}"/><path data-t="keyline" d="${dark}" fill="${DARK}"/></g></g>`;
}
