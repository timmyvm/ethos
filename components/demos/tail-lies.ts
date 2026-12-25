/**
 * The two places all of his tail lies at once: along a strip on You, and in the sheet that
 * opens when it is pressed (components/demos/TailSheet.tsx). It is the same tail drawn by
 * the same hand (tail.ts); what is here is only where it goes, how big he is beside it, and
 * which stripe is under a finger.
 *
 *   strip   the floor and up the right hand end. The stripes are as wide as they are
 *           anywhere until the strip is full, and then they close up, so all of it is
 *           always there. The closer they are the more of it is gold: a year of it is a
 *           gold tail, as a full record is a gold record.
 *   sheet   the same as on the day itself (components/StreakMoment.tsx): along the floor and
 *           up the side, as tall as it has got; past twelve it goes round him.
 */

import { COILED, MIDDLE, ROUND, side, tailMarkup } from "./tail";

type Pt = readonly [number, number];
type Shape = Parameters<typeof tailMarkup>[0];
/** his own, before the first gold one */
const OWN = 4;
/** him standing: how much of his drawing is him, and where the middle of him and his feet are in it, of 420 by 450 */
const HIM = { wide: 420, tall: 450, middle: 208, feet: 430, left: 50 } as const;
/** past this many the stripes are drawn as one dashed line and not each by itself: nobody can tell, and a phone has nothing to do */
const MANY = 60;

export interface Lies {
  shape: Shape;
  /** what it is drawn in */
  w: number;
  h: number;
  /** him over its root: his width, and where his drawing begins */
  him: { size: number; x: number; y: number };
}

/** A smooth way through some points, a sample every few pixels, and straight on from the last of them. */
function through(at: readonly Pt[]): Shape["way"] {
  const pts: Pt[] = [];
  const s: number[] = [];
  const push = (p: Pt) => {
    const q = pts[pts.length - 1];
    s.push(q ? s[s.length - 1] + Math.hypot(p[0] - q[0], p[1] - q[1]) : 0);
    pts.push(p);
  };
  for (let i = 0; i < at.length - 1; i++) {
    const [p0, p1, p2, p3] = [at[i - 1] ?? at[i], at[i], at[i + 1], at[i + 2] ?? at[i + 1]];
    for (let j = 0; j < 12; j++) {
      const t = j / 12;
      const c = (n: 0 | 1) => 0.5 * (2 * p1[n] + (p2[n] - p0[n]) * t + (2 * p0[n] - 5 * p1[n] + 4 * p2[n] - p3[n]) * t * t + (3 * p1[n] - p0[n] - 3 * p2[n] + p3[n]) * t * t * t);
      push([c(0), c(1)]);
    }
  }
  push(at[at.length - 1]);
  return { pts, s, on: (w) => { const n = w.pts.length; const [[ax, ay], [bx, by]] = [w.pts[n - 2], w.pts[n - 1]]; const m = Math.hypot(bx - ax, by - ay) || 1; w.s.push(w.s[n - 1] + 6); w.pts.push([bx + ((bx - ax) / m) * 6, by + ((by - ay) / m) * 6]); } };
}

/** All of a tail along a strip `w` by `h`, with him `tall` at its root. */
export function strip(days: number, w: number, h: number, tall: number): Lies {
  const size = (tall / HIM.feet) * HIM.wide;
  const k = size / 186;
  const floor = h - 2;
  /* his cheek is on the page's own left edge, and not the empty corner of his drawing */
  const x = -(HIM.left / HIM.wide) * size;
  const cx = x + (HIM.middle / HIM.wide) * size;
  const half = 34 * k;
  /* down from his hip, along the floor with a little life in it, and up */
  const [from, to] = [cx + 104 * k, w - 112 * k];
  const way = through([[cx + 2, floor - 66 * k], [cx + 44 * k, floor - 47 * k], [from, floor - half], [from + (to - from) * 0.5, floor - half - 7 * k], [to, floor - half - 2 * k], [w - 52 * k, floor - 68 * k], [w - half, floor - 128 * k], [w - half - 5 * k, floor - 178 * k], [w - half - 13 * k, 34 * k]]);
  const root = 66 * k;
  const tip = 62 * k;
  const room = way.s[way.s.length - 1] + half * 0.9 - root - tip;
  const pitch = Math.min(44 * k, room / (OWN + days));
  /* about half of it as wide as they come, and nearly all of it once they are hairs */
  const gold = 0.523 + 0.36 * Math.min(1, Math.max(0, (13 - pitch) / 10.5));
  return { shape: { way, pitch, stripe: pitch * gold, root, tip, wide: 68 * k, lift: 7 * k }, w, h, him: { size, x, y: floor - (HIM.feet / HIM.wide) * size } };
}

/** Where the far end of it is, and everything the tail takes up on the way there. */
function takes(s: Shape, days: number) {
  const to = s.root + (OWN + days) * s.pitch + s.tip;
  let guard = 0;
  while (s.way.on && s.way.s[s.way.s.length - 1] < to && guard++ < 9000) s.way.on(s.way);
  const box = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity };
  for (let i = 0; i < s.way.s.length && s.way.s[i] <= to; i++) {
    const [x, y] = s.way.pts[i];
    box.l = Math.min(box.l, x); box.r = Math.max(box.r, x); box.t = Math.min(box.t, y); box.b = Math.max(box.b, y);
  }
  const h = s.wide / 2;
  return { l: box.l - h, t: box.t - h, r: box.r + h, b: box.b + h };
}

/** All of it in a sheet `w` wide and no taller than `most`. */
export function whole(days: number, w: number, most: number): Lies {
  if (days <= COILED) {
    /* as big as on the day itself where there is room, and smaller where the end of it would not be on the sheet */
    for (let k = 0.74; ; k -= 0.02) {
      const size = 186 * k;
      const x = -(HIM.left / HIM.wide) * size;
      const lie = (feet: number) => side(w, feet, k, x + (HIM.middle / HIM.wide) * size);
      const up = Math.max(-takes(lie(0), days).t, (HIM.feet / HIM.wide) * size + 13 * k);
      if (up + 22 * k > most && k > 0.4) continue;
      const floor = Math.ceil(up + 21 * k);
      return { shape: lie(floor - 13 * k), w, h: floor + 2, him: { size, x, y: floor - (HIM.feet / HIM.wide) * size } };
    }
  }
  /* he is in the middle of it, in the rig's own space, and the whole of that is made to fit */
  const box = takes(ROUND, days);
  const [l, t, r, b] = [Math.min(box.l, 28), Math.min(box.t, 2), Math.max(box.r, 372), Math.max(box.b, 432)];
  const k = Math.min(w / (r - l), most / (b - t));
  const [ox, oy] = [(w - (r - l) * k) / 2 - l * k, -t * k];
  const way = { pts: ROUND.way.pts.map(([x, y]): Pt => [x * k + ox, y * k + oy]), s: ROUND.way.s.map((v) => v * k) };
  return { shape: { way, pitch: ROUND.pitch * k, stripe: ROUND.stripe * k, root: ROUND.root * k, tip: ROUND.tip * k, wide: ROUND.wide * k, lift: ROUND.lift * k }, w, h: Math.ceil((b - t) * k), him: { size: HIM.wide * k, x: -8 * k + ox, y: oy } };
}

/* ------------------------------------------------------------------ drawing it */

const GOLD = ["#E89A00", "#FFC21A"] as const;
const COAT = ["#C94C28", "#EC6438"] as const;
const BUFF = ["#EFB27C", "#FBCFA2"] as const;
const DARK = ["var(--demos-dark-lo,#561A10)", "var(--demos-dark,#6E2518)"] as const;
const r1 = (v: number) => Math.round(v * 10) / 10;

/** Where a length of it is: the point, and which way it is going there. */
function there({ pts, s }: Shape["way"], at: number): { x: number; y: number; ux: number; uy: number } {
  let lo = 1;
  let hi = s.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (s[m] < at) lo = m + 1; else hi = m; }
  const [[ax, ay], [bx, by]] = [pts[lo - 1], pts[lo]];
  const f = (at - s[lo - 1]) / (s[lo] - s[lo - 1] || 1);
  const m = Math.hypot(bx - ax, by - ay) || 1;
  return { x: ax + (bx - ax) * f, y: ay + (by - ay) * f, ux: (bx - ax) / m, uy: (by - ay) / m };
}
/** half as wide as it is at a length of it (tail.ts) */
const half = (s: Shape, at: number) => { const t = Math.min(1, at / (s.pitch * 2.8)); return (s.wide / 2) * (0.5 + 0.5 * t * t * (3 - 2 * t)); };

/** The stripe of the nth day, as a shape by itself, a little inside its own edges where asked. */
export function stripeOf(s: Shape, day: number, inside = 0): string {
  const from = s.root + (OWN + day) * s.pitch + inside;
  const to = from + s.stripe - inside * 2;
  const near: string[] = [];
  const far: string[] = [];
  for (let i = 0; i <= 3; i++) {
    const at = from + ((to - from) * i) / 3;
    const { x, y, ux, uy } = there(s.way, at);
    const h = half(s, at) - inside;
    near.push(`${r1(x + uy * h)} ${r1(y - ux * h)}`);
    far.unshift(`${r1(x - uy * h)} ${r1(y + ux * h)}`);
  }
  return `M${near.join("L")}L${far.join("L")}Z`;
}

/** The day a finger is nearest to, or null when it is nowhere near the gold of it. */
export function dayAt(s: Shape, days: number, x: number, y: number): number | null {
  let best: number | null = null;
  let how = Math.max(30, s.wide);
  for (let i = 0; i < days; i++) {
    const p = there(s.way, s.root + (OWN + i) * s.pitch + s.stripe / 2);
    const far = Math.hypot(p.x - x, p.y - y);
    if (far < how) { how = far; best = i; }
  }
  return best;
}

/** The dashes of one colour: nothing for `skip`, then a stripe and a gap `n` times over. */
const dashes = (skip: number, stripe: number, gap: number, n: number) => `0 ${r1(skip)}${` ${stripe.toFixed(2)} ${gap.toFixed(2)}`.repeat(n - 1)} ${stripe.toFixed(2)} 99999`;

/** The same tail when there are too many stripes to draw each: one line, laid down once and dashed in each colour, in shade and again in the light. */
function dashed(s: Shape, days: number, uid: string): string {
  const to = s.root + (OWN + days) * s.pitch;
  const end = to + s.tip - s.wide / 2;
  const gap = s.pitch - s.stripe;
  /* its round end reaches back as far as it is wide, so the dark begins a little before that */
  const dark = Math.min(to, end - s.wide / 2 - 1);
  const n = s.way.s.findIndex((v) => v > end + 1);
  const line = `M${(n < 0 ? s.way.pts : s.way.pts.slice(0, n + 1)).map(([x, y]) => `${r1(x)} ${r1(y)}`).join("L")}`;
  const e = there(s.way, end);
  const tip = (fill: string) => `<circle cx="${r1(e.x)}" cy="${r1(e.y)}" r="${r1(s.wide / 2)}" fill="${fill}"/>`;
  const one = (paint: string, dash: string) => `<use href="#${uid}l" stroke="${paint}" stroke-dasharray="${dash}"/>`;
  const layer = (lit: 0 | 1) =>
    `<g fill="none" stroke-width="${r1(s.wide)}">${one(COAT[lit], dashes(0, to + 1, 0, 1))}${one(BUFF[lit], dashes(s.root, s.stripe, gap, OWN))}${one(GOLD[lit], dashes(s.root + OWN * s.pitch, s.stripe, gap, days))}${one(DARK[lit], dashes(dark, end - dark, 0, 1))}</g>${tip(DARK[lit])}`;
  /* What is lit is cut to the outline of it, which is the same line again: a mask, for a picture that is painted once and never moves. */
  return `<g class="d-tail"><defs><path id="${uid}l" d="${line}"/><mask id="${uid}m" maskUnits="userSpaceOnUse" x="-20" y="-20" width="2000" height="2000"><g fill="none" stroke-width="${r1(s.wide)}">${one("#fff", dashes(0, end, 0, 1))}</g>${tip("#fff")}</mask></defs>${layer(0)}<g mask="url(#${uid}m)"><g transform="translate(${r1(-s.lift)} ${r1(-s.lift)})">${layer(1)}</g></g></g>`;
}

/**
 * The whole tail, every day of it. `hollow` are the stripes that are only their gold edge:
 * a day nobody spoke that something else covered, and today for as long as nobody has.
 */
export function drawn({ shape: s }: Lies, days: number, hollow: readonly number[], uid: string): string {
  const edge = Math.max(1, Math.min(3, s.stripe * 0.2));
  return (days <= MANY ? tailMarkup(s, days, uid) : dashed(s, days, uid)) +
    hollow.map((i) => `<path d="${stripeOf(s, i)}" fill="${GOLD[1]}"/><path d="${stripeOf(s, i, edge)}" fill="var(--ground)"/>`).join("");
}
