/**
 * Two places all of his tail lies at once with him at its root: along a strip, and in the
 * sheet that opens when the tail on You or Today is pressed (components/demos/TailSheet.tsx).
 * It is the same tail drawn by the same hand (tail.ts), and a day on it is as wide against
 * the tail as it is on You (`DAY`); what is here is only where it goes, how big he is beside
 * it, and which day is under a finger. Where it lies on You is components/you/tail-hero.ts.
 *
 *   strip   the floor and up the right hand end. It is as wide as it is anywhere until the
 *           strip is full, and then it closes up: the days first, then the bands. There are
 *           thirteen of those on it at the most, a year of them, and the older ones have gone
 *           in behind him.
 *   sheet   in a booth, as on the day itself: out from behind him, along the foot, up the side
 *           and back over the top, in a booth that is taller by the day until it is full.
 */

import { heroLies } from "@/components/you/tail-hero";
import { DAY, at, fits, half, longOf, on, tailMarkup, through, weave, type Shape } from "./tail";

/** him standing: how much of his drawing is him, and where the middle of him and his feet are in it, of 420 by 450 */
const HIM = { wide: 420, tall: 450, middle: 208, feet: 430, left: 50 } as const;

export interface Lies {
  shape: Shape;
  /** what it is drawn in */
  w: number;
  h: number;
  /** him over its root: his width, and where his drawing begins */
  him: { size: number; x: number; y: number };
}

/** All of a tail along a strip `w` by `h`, with him `tall` at its root. `hollow` are the days nobody spoke (`weave`). */
export function strip(days: number, w: number, h: number, tall: number, hollow: readonly number[] = []): Lies {
  const size = (tall / HIM.feet) * HIM.wide;
  const k = size / 186;
  const floor = h - 2;
  /* his cheek is on the page's own left edge, and not the empty corner of his drawing */
  const x = -(HIM.left / HIM.wide) * size;
  const cx = x + (HIM.middle / HIM.wide) * size;
  const up = 34 * k;
  /* down from his hip, along the floor with a little life in it, and up */
  const [from, to] = [cx + 104 * k, w - 112 * k];
  /* On a computer there is a long way between the two bends. The places it goes through are as far apart there as they are in a bend, or the bend is pulled out of shape. */
  const n = Math.max(1, Math.round((to - from) / (120 * k)) - 1);
  const straight = Array.from({ length: n }, (_, i): [number, number] => { const t = (i + 1) / (n + 1); return [from + (to - from) * t, floor - up - 2 * k * t - 6 * k * Math.sin(Math.PI * t)]; });
  const way = through([[cx + 2, floor - 66 * k], [cx + 44 * k, floor - 47 * k], [from, floor - up], ...straight, [to, floor - up - 2 * k], [w - 52 * k, floor - 68 * k], [w - up, floor - 128 * k], [w - up - 5 * k, floor - 178 * k], [w - up - 13 * k, 34 * k]]);
  const root = 66 * k;
  const tip = 62 * k;
  const cuts = weave(days, hollow);
  const room = way.s[way.s.length - 1] + up * 0.9 - root - tip;
  return { shape: { way, ...fits(days, cuts, room, 68 * k * DAY), cuts, root, tip, wide: 68 * k, lift: 7 * k }, w, h, him: { size, x, y: floor - (HIM.feet / HIM.wide) * size } };
}

/** what the sheet's booth keeps round what is in it */
const INSET = 10;
/** All of it in the booth of the sheet, `w` wide and no taller than `most`: as it lies on the day itself (components/you/tail-hero.ts), with him at the root of it, and none of it past the booth's edge, because a finger goes along all of it. The booth is as tall as the days ask for: no shorter than he is, taller by the day until they have the way they need at their own size, and clear of his ears once it has come back over them. */
export function whole(days: number, w: number, most: number, hollow: readonly number[] = []): Lies {
  const tallest = Math.min(most, Math.round(w * 1.12)), band = Math.round(Math.min(60, tallest * 0.155));
  const size = Math.round(Math.min(w * 0.5, tallest * 0.47)), x = 2, tall = (HIM.feet / HIM.wide) * size;
  const lie = (h: number) => heroLies(days, w, h, band, hollow, { past: -INSET, inset: INSET, bend: band * 1.7, end: band * 0.9, him: x + (HIM.middle / HIM.wide) * size });
  /* once there is a band on it it goes all the way, and the booth is as tall as it gets: it never lies shorter than it did */
  let h = weave(days, hollow).length ? tallest : Math.ceil(tall + 2 * INSET + 12), lies = lie(h);
  while (h < tallest && (lies.shape.pitch < band * DAY - 0.01 || (lies.back < x + size + band * 0.4 && h < 2 * INSET + band + 14 + tall))) lies = lie(h = Math.min(tallest, h + 4));
  return { shape: lies.shape, w, h, him: { size, x, y: h - INSET - tall } };
}

/** The day a finger is nearest to, or null when it is nowhere near the gold of it. Four weeks that are woven are gone through a day at a time, like any others. */
export function dayAt(s: Shape, days: number, x: number, y: number): number | null {
  let best: number | null = null;
  let how = Math.max(30, s.wide);
  for (let i = 0; i < days; i++) {
    const [a, b] = on(s, at(s, i) + longOf(s, i) / 2, 0);
    const far = Math.hypot(a - x, b - y);
    if (far < how) { how = far; best = i; }
  }
  return best;
}

/** How far a day that is chosen stands out of the tail at either side of it, and the least it is by itself: one of four weeks is a hair. */
const OUT = 6;
const SEEN = 8;
/**
 * The day that is chosen, come up out of the tail: its gold, longer than the tail is wide,
 * and the white in the middle of it. A day nobody spoke has only its edge.
 */
export function lifted(s: Shape, day: number): { gold: string; white: string } {
  const long = Math.max(SEEN, longOf(s, day));
  const from = at(s, day) + longOf(s, day) / 2 - long / 2;
  const inset = Math.min(2.6, long * 0.24);
  const cut = (by: number) => {
    const [a, b] = [from + by, from + long - by];
    const past = OUT - by;
    /* rounded a little at its four corners, as nothing here is cut with a knife */
    const c = Math.min(2.6, (b - a) / 3);
    const h = (q: number) => (half(s, q) + past - c) / half(s, q);
    const p = (q: number, side: 1 | -1, corner: boolean) => { const [x, y] = on(s, q, corner ? side : side * h(q), corner ? past : 0); return `${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`; };
    return `M${p(a, -1, false)}Q${p(a, -1, true)} ${p(a + c, -1, true)}L${p(b - c, -1, true)}Q${p(b, -1, true)} ${p(b, -1, false)}L${p(b, 1, false)}Q${p(b, 1, true)} ${p(b - c, 1, true)}L${p(a + c, 1, true)}Q${p(a, 1, true)} ${p(a, 1, false)}Z`;
  };
  return { gold: cut(0), white: cut(inset) };
}

/** The whole tail, every day of it. `hollow` are the stripes that are only their gold edge: a day nobody spoke that something else covered, and today for as long as nobody has. */
export const drawn = ({ shape }: Lies, days: number, hollow: readonly number[], uid: string): string => tailMarkup(shape, days, uid, hollow);
