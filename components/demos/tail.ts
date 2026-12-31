/**
 * The days in a row, as his tail. A red panda's tail is striped, a streak is a
 * stripe, and to earn your stripes is to have done the thing: so every day in a
 * row adds one, and the tail gets longer until it has to go round him.
 *
 * The first four stripes are his own; the ones after them are the person's, and
 * they are the gold ones. So the number is on him, it can be counted, and when
 * a run ends he is not short of a tail: he has his own four, as he always did.
 *
 * Every full four weeks are woven into one gold band with a pattern of its own
 * (weave.ts), and the days since then are stripes again. So nobody's tail comes to
 * a hundred lines nobody can count: a year of it is thirteen bands, no two alike,
 * and the people who have stayed the longest have the best one there is.
 *
 * One recipe, and it lies wherever a page wants it (`Shape`): `side`, along the floor
 * and up the edge of the phone; `wound`, round him and on the floor with him; along a
 * strip, and in a sheet (tail-lies.ts). Where a day is along it is one function, `at`.
 */

import { patterned, type Pt } from "./weave";

/** The line it lies along: some points, how far along each is, and how it goes on when a tail is longer than what there is of it. */
interface Way { pts: Pt[]; s: number[]; on?: (w: Way) => void }

/** How long each thing on it is. */
interface Sizes {
  /** one of his own four, and the coat after it */
  own: number;
  /** a day and the coat after it, and the day alone */
  pitch: number;
  stripe: number;
  /** four weeks woven into one, and the coat after that */
  band: number;
  gap: number;
}
export interface Shape extends Sizes {
  way: Way;
  /** before the first stripe, and past the last one */
  root: number;
  tip: number;
  wide: number;
  /** how far up and to the left the lit side lies */
  lift: number;
  /** the day after the last of each four weeks that are woven, the oldest first */
  cuts: readonly number[];
  /** how many of those are behind him, the oldest first, where there is no room for them all. His own four are nearer to him still. */
  behind: number;
  /** only on the day four weeks are full: how it all lay before they were woven into one */
  was?: Sizes & { cuts: readonly number[] };
}

const OWN = 4;
/** a band is four weeks of days somebody spoke */
export const FOUR_WEEKS = 28;
/** past this many days' worth of it he is in the middle of it, and not beside it */
export const COILED = 12;
/** a band against a day and its coat, where both are as long as they come; and the least a band is, and a day */
const BAND = 64 / 44;
const LEAST = 18;
const LEAST_DAY = 3;
/** A day and the coat after it, against how thick the tail is, wherever all of it lies at once and there is room (You, the sheet it opens, a strip): one day is a piece of gold that can be seen from across a room. Up the side of the phone on the day itself it is as it was (`side`): a dozen of them have to reach the top and no further. */
export const DAY = 0.8;
/** a band is this long against how thick the tail is before its pattern is said again, and each saying of it is about this long: one figure, as it is on a band of four weeks anywhere */
const AGAIN = { past: 1.9, each: 0.94 } as const;

const COAT = ["#C94C28", "#EC6438"] as const;
const BUFF = ["#EFB27C", "#FBCFA2"] as const;
const GOLD = ["#E89A00", "#FFC21A"] as const;
const THREAD = ["#A86C00", "#D18F00"] as const;
const DARK = ["var(--demos-dark-lo,#561A10)", "var(--demos-dark,#6E2518)"] as const;
/** The edges a day's stripe has: light where it begins and a dark line at both ends. Gold on his coat is two colours of one warmth, and the edges are what lets seven days be told apart. */
const SHINE = "#FFE38F";
const KEYLINE = "#B03C1B";

/* ------------------------------------------------------ what is on it */

/** Which days are woven, as the day after each four weeks of them. `hollow` are the days nobody spoke that something else covered: they are on it, they count for nothing, and one of them that is inside four weeks is woven in with the rest. */
export function weave(all: number, hollow: readonly number[] = []): number[] {
  const off = new Set(hollow);
  const cuts: number[] = [];
  for (let i = 0, n = 0; i < all; i++) if (!off.has(i) && ++n === FOUR_WEEKS) { cuts.push(i + 1); n = 0; }
  return cuts;
}
/** How long a tail that is, in days as they are when there are only a few: four weeks woven are a day and a half. */
export const worth = (all: number, cuts: readonly number[]) => all - (cuts.at(-1) ?? 0) + cuts.length * BAND;
/** Whether it goes round him. On the day four weeks are full it does, because they are still stripes as that page opens. */
export function coils(all: number, hollow: readonly number[] = []): boolean {
  const cuts = weave(all, hollow);
  return worth(all, cuts) > COILED || cuts.at(-1) === all;
}

/** Where along it the nth day begins, or its share of the four weeks it is woven into; and, for `all` of them, where the last one ends. Below nought are his own. */
export function at(s: Shape, day: number): number {
  let x = s.root + (s.behind ? 0 : OWN * s.own);
  if (day < 0) return s.behind ? s.root : Math.max(s.root, x + day * s.own);
  let from = 0;
  for (const [i, cut] of s.cuts.entries()) {
    const there = i >= s.behind;
    if (day < cut) return there ? x + ((day - from) / (cut - from)) * s.band : s.root;
    if (there) x += s.band + s.gap;
    from = cut;
  }
  return x + (day - from) * s.pitch;
}
/** How long the nth day is by itself. */
export function longOf(s: Shape, day: number): number {
  const i = s.cuts.findIndex((cut) => day < cut);
  return i < 0 ? s.stripe : s.band / (s.cuts[i] - (s.cuts[i - 1] ?? 0));
}

/* ---------------------------------------------------- where it lies */

const push = (w: Way, p: Pt) => {
  const q = w.pts[w.pts.length - 1];
  w.s.push(q ? w.s[w.s.length - 1] + Math.hypot(p[0] - q[0], p[1] - q[1]) : 0);
  w.pts.push(p);
};
function longer(w: Way, length: number): void {
  while (w.on && w.s[w.s.length - 1] < length) w.on(w);
}
/** A smooth way through some points, a sample every few pixels, and straight on from the last of them. */
export function through(at: readonly Pt[]): Way {
  const way: Way = { pts: [], s: [] };
  for (let i = 0; i < at.length - 1; i++) {
    const [p0, p1, p2, p3] = [at[i - 1] ?? at[i], at[i], at[i + 1], at[i + 2] ?? at[i + 1]];
    for (let j = 0; j < 12; j++) {
      const t = j / 12;
      const c = (n: 0 | 1) => 0.5 * (2 * p1[n] + (p2[n] - p0[n]) * t + (2 * p0[n] - 5 * p1[n] + 4 * p2[n] - p3[n]) * t * t + (3 * p1[n] - p0[n] - 3 * p2[n] + p3[n]) * t * t * t);
      push(way, [c(0), c(1)]);
    }
  }
  push(way, at[at.length - 1]);
  way.on = (w) => {
    const [[ax, ay], [bx, by]] = [w.pts[w.pts.length - 2], w.pts[w.pts.length - 1]];
    const m = Math.hypot(bx - ax, by - ay) || 1;
    push(w, [bx + ((bx - ax) / m) * 7, by + ((by - ay) / m) * 7]);
  };
  return way;
}

/** From behind his hip, along the floor, up the right hand edge of the phone, and off the top of it. x is from the right edge, y from his feet, at his size there of 186. */
const SIDE: Pt[] = [[105, -30], [57, -90], [49, -170], [67, -252], [81, -334], [67, -416], [47, -492], [53, -572], [71, -650], [75, -736]];
/** The floor part is hung from him, however far from the edge he stands: how much of the way across, and y. */
const HIP: Pt[] = [[0, -58], [0.29, -38], [0.62, -15]];
/** `k` is his size against 186 and `cx` the middle of him; `sway` bends it, more the further along it is; `cuts` are the four weeks on it (`weave`). `day` is a day and its coat at his own size: 44 on the day itself, where a dozen go up the side of the phone, and `DAY` of the tail's width in the sheet (tail-lies.ts `whole`), which is as small as its tail needs. */
export function side(w: number, feet: number, k: number, cx: number, sway = 0, cuts: readonly number[] = [], day = 44): Shape {
  const edge = w - SIDE[0][0] * k;
  const way = through([...HIP.map(([f, y]): Pt => [cx + f * (edge - cx), feet + y * k]), ...SIDE.map(([x, y]): Pt => [w - x * k, feet + y * k])].map(([x, y], i): Pt => [x + sway * Math.max(0, i - 1) ** 2 * 0.5, y]));
  return { way, own: day * k, pitch: day * k, stripe: day === 44 ? 23 * k : goldOf(day * k), band: 44 * BAND * k, gap: 4 * k, cuts, behind: 0, root: 66 * k, tip: 62 * k, wide: 68 * k, lift: 7 * k };
}

/** How much of a day and its coat is gold: about half as long as they are wide, and nearly all of it once they are hairs. */
export const goldOf = (pitch: number): number => pitch * (0.523 + 0.36 * Math.min(1, Math.max(0, (13 - pitch) / 10.5)));

/**
 * Round him, on the floor he stands on. Out from behind him to the right, up over his head
 * and down the other side: with twelve days on it it is most of the way, and it is never
 * all of it, because its end would be behind his feet. It is as wide as the page and about
 * as tall, and on a short phone it is flatter. The stripes close up as there come to be more
 * of them, until there are four weeks and they are one band; then it is short, and begins
 * again.
 *
 * `floor` is where he stands and `most` how much of a page there is over that.
 */
export function wound(days: number, w: number, floor: number, most: number, hollow: readonly number[] = []): { shape: Shape; cx: number; him: number } {
  const cuts = weave(days, hollow);
  const tall = Math.min(most, w - 8);
  const across = Math.min(w - 16, tall / 0.74);
  const k = Math.min(across / 377, tall / 300, 1.1);
  const wide = 56 * k;
  const root = wide;
  /* a little squarer than an ellipse, so there is some of it flat on the floor */
  const bend = (v: number) => Math.sign(v) * Math.abs(v) ** 0.9;
  const [a, b] = [(across - wide) / 2, (tall - wide) / 2];
  const [cx, cy] = [w / 2, floor - wide / 2 - b];
  const STEP = 1 / 160;
  const way: Way = { pts: [], s: [] };
  let n = -2;
  const lay = (to: number) => { for (; n * STEP <= to; n++) { const turn = n * STEP * 2 * Math.PI; push(way, [cx + a * bend(Math.sin(turn)), cy + b * bend(Math.cos(turn))]); } };
  lay(0.9);
  way.on = () => lay(n * STEP);
  /** how long all of it is allowed to be, with so much on it: most of the way round for twelve days, and a tenth of a turn more for a month */
  const end = (much: number) => way.s[Math.round((0.8 + 0.1 * Math.min(1, Math.max(0, (much - COILED) / 18))) / STEP) + 2];
  const most1 = (end(COILED) - root) / (OWN + COILED);
  const lie = (on: readonly number[]): Sizes & { behind: number } => {
    const loose = days - (on.at(-1) ?? 0);
    let behind = 0;
    for (;;) {
      const bands = on.length - behind;
      const pitch = Math.min(most1, (end(worth(days, on)) - root - bands * 4 * k) / ((behind ? 0 : OWN) + loose + bands * BAND));
      /* more of them than there is room for: the oldest go in behind him */
      if (pitch * BAND < LEAST * k && bands > 1) { behind++; continue; }
      return { own: pitch, pitch, stripe: goldOf(pitch), band: pitch * BAND, gap: 4 * k, behind };
    }
  };
  const was = cuts.at(-1) === days && days ? { ...lie(cuts.slice(0, -1)), cuts: cuts.slice(0, -1) } : undefined;
  return { shape: { way, ...lie(cuts), cuts, was, root, tip: wide * 0.92, wide, lift: wide * 0.1 }, cx, him: 200 * k };
}

/** How long each thing is on a tail that has only so much room: the days close up first, then the bands do, then his own four go in behind him, and then the oldest bands. */
export function fits(days: number, cuts: readonly number[], room: number, day: number, most = 13): Sizes & { behind: number } {
  const loose = days - (cuts.at(-1) ?? 0);
  const band = Math.min(64, day * BAND * 1.6);
  const [least, gap] = [LEAST_DAY * 1.45, 4];
  let behind = Math.max(0, cuts.length - most);
  for (;;) {
    const bands = cuts.length - behind;
    const sizes = (f: number) => ({ pitch: Math.max(least, day * f ** 1.7), band: Math.max(LEAST, band * f ** 0.6) });
    const takes = (f: number, own = behind ? 0 : OWN) => { const s = sizes(f); return (own + loose) * s.pitch + bands * (s.band + gap); };
    /* there is always room for the days since: with nothing woven there is nothing to put behind him, and they are hairs */
    if (!bands) { const pitch = Math.min(day, room / (OWN + loose)); return { own: pitch, pitch, stripe: goldOf(pitch), band, gap, behind }; }
    const own = !behind && takes(0) > room && takes(0, 0) <= room;
    if (takes(0, own ? 0 : undefined) > room && bands > 1) { behind++; continue; }
    let [lo, hi] = [0, 1];
    for (let i = 0; i < 24; i++) { const f = (lo + hi) / 2; if (takes(f, own ? 0 : undefined) > room) hi = f; else lo = f; }
    const s = sizes(hi > 0.9999 ? 1 : lo);
    return { ...s, own: own ? 0 : s.pitch, stripe: goldOf(s.pitch), gap, behind };
  }
}

/* ------------------------------------------------------ drawing it */

/** the first sample at or past a length */
function index(w: Way, s: number): number {
  let lo = 1;
  let hi = w.s.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (w.s[m] < s) lo = m + 1; else hi = m; }
  return lo;
}
const r1 = (v: number) => Math.round(v * 10) / 10;
const xy = ([x, y]: Pt) => `${r1(x)} ${r1(y)}`;
/** Where a length of it is. */
function point(w: Way, s: number): Pt {
  const i = index(w, s);
  const f = (s - w.s[i - 1]) / (w.s[i] - w.s[i - 1] || 1);
  return [w.pts[i - 1][0] + (w.pts[i][0] - w.pts[i - 1][0]) * f, w.pts[i - 1][1] + (w.pts[i][1] - w.pts[i - 1][1]) * f];
}
/** half as wide as a tail is at a length of it: thin where it leaves him, and full by the third stripe, or before it is as long as it is wide */
export const half = (s: Shape, at: number) => { const t = Math.min(1, Math.max(0, at) / Math.max(s.pitch * 2.8, s.wide * 1.1)); return (s.wide / 2) * (0.5 + 0.5 * t * t * (3 - 2 * t)); };
/** A place on it: so far along, and so far across, a one being its edge. */
export function on(s: Shape, along: number, across: number, past = 0): Pt {
  const [x, y] = point(s.way, along);
  const [ax, ay] = point(s.way, Math.max(0, along - 2));
  const [bx, by] = point(s.way, along + 2);
  const m = Math.hypot(bx - ax, by - ay) || 1;
  const h = (half(s, along) * across + past * Math.sign(across)) / m;
  return [x - (by - ay) * h, y + (bx - ax) * h];
}
/** A length of it as a flat shape, cut square, or rounded off at the far end. `past` is how far it sticks out at both sides. */
export function ribbon(s: Shape, from: number, to: number, round = false, past = 0): string {
  if (to <= from + 0.3) return "";
  const w = s.way;
  const at = [from];
  for (let i = index(w, from); i < w.s.length && w.s[i] < to - 2.5; i++) if (w.s[i] > from + 2.5) at.push(w.s[i]);
  at.push(to);
  const h = r1(half(s, to));
  return `M${at.map((q) => xy(on(s, q, -1, past))).join("L")}${round ? `A${h} ${h} 0 0 1 ` : "L"}${at.reverse().map((q) => xy(on(s, q, 1, past))).join("L")}Z`;
}

type Key = "coat" | "buff" | "gold" | "fill" | "thread" | "cover" | "tip";
/** What each piece is painted, and the ones that are a line. */
const PAINT: Record<Key, readonly [string, string]> = { coat: COAT, buff: BUFF, gold: GOLD, fill: THREAD, thread: THREAD, cover: GOLD, tip: DARK };
const KEYS = Object.keys(PAINT) as Key[];
const WOVEN: readonly Key[] = ["fill", "thread", "cover"];
/** how thick the thread of a pattern is, against the tail */
const threadOf = (s: Shape) => r1(Math.max(1.8, s.wide * 0.09));

/** How a tail is while it is on the move: as much of it as is out, and how much of the newest band has its pattern. */
interface Now { out?: number; woven?: number }

/** Every piece of it, as many as there are days, or as far as it is `out`. `hollow` are the days with nothing in them, which have no edge of their own to draw. */
function pieces(s: Shape, days: number, { out = at(s, days), woven = 1 }: Now = {}, hollow: readonly number[] = []): Record<Key | "out" | "shine" | "keyline", string> {
  longer(s.way, Math.max(out, at(s, days)) + s.tip + 6);
  const d = { coat: ribbon(s, 0, out + 1), buff: "", gold: "", fill: "", thread: "", cover: "", tip: "", out: "", shine: "", keyline: "" };
  const cut = (key: "buff" | "gold", from: number, long: number) => { if (from < out) d[key] += ribbon(s, from, Math.min(from + long, out)); };
  if (!s.behind && s.own) for (let i = 0; i < OWN; i++) cut("buff", s.root + i * s.own, goldOf(s.own) * (s.own === s.pitch ? s.stripe / goldOf(s.pitch) : 1));
  let first = 0;
  s.cuts.forEach((to, i) => {
    if (i >= s.behind && first < days) {
      const from = at(s, first);
      cut("gold", from, s.band);
      if (from + s.band <= out + 0.5) {
        /* a band that has all of a long way to itself says its pattern again and again along it, a figure at a time, and is never one figure pulled out of shape */
        const times = s.band > s.wide * AGAIN.past ? Math.max(1, Math.round(s.band / (s.wide * AGAIN.each))) : 1;
        const each = s.band / times;
        for (let n = 0; n < times; n++) {
          const drawn = patterned(i, each, s.wide, (u, v) => on(s, from + n * each + u, v));
          d.fill += drawn.fill;
          d.thread += drawn.thread;
        }
        if (woven < 1 && i === s.cuts.length - 1) d.cover = ribbon(s, from + s.band * woven, from + s.band);
      }
    }
    first = to;
  });
  /* every day that is a stripe of its own: its gold, a light edge where it begins and a dark line at both ends, as far as it is out */
  const off = new Set(hollow);
  const line = Math.max(1, Math.min(1.8, s.stripe * 0.1));
  for (let i = first; i < Math.ceil(days); i++) {
    const a = at(s, i);
    cut("gold", a, s.stripe);
    if (off.has(i) || a >= out) continue;
    const to = Math.min(a + s.stripe, out);
    d.keyline += ribbon(s, a - line / 2, a + line / 2) + ribbon(s, to - line / 2, to + line / 2);
    if (s.stripe >= 9 && to - a > line) d.shine += ribbon(s, a + line / 2, Math.min(to, a + line / 2 + Math.min(3.4, s.stripe * 0.17)));
  }
  /* his own dark end, rounded off as far past the last of it as it is long */
  d.tip = ribbon(s, out, out + s.tip - half(s, out), true);
  d.out = ribbon(s, 0, out + s.tip - half(s, out), true);
  return d;
}

/** The stripes with nothing in them, over all the rest of it: their gold edge, and the ground. */
function hollowed(s: Shape, hollow: readonly number[], days: number, out: number): [string, string] {
  const edge = Math.max(1, Math.min(3, s.stripe * 0.2));
  const loose = hollow.filter((i) => i >= (s.cuts.at(-1) ?? 0) && i < days && at(s, i) + s.stripe <= out + 0.5);
  return [loose.map((i) => stripeOf(s, i)).join(""), loose.map((i) => stripeOf(s, i, edge)).join("")];
}

/** The tail, as a group: all of it in shade, and then the same thing again a little up and to the left in the light, cut to its own outline. Over the lit side, the edges of each day's stripe: one drawing of a day wherever his tail is (You, the sheet, the day itself). */
export function tailMarkup(s: Shape, days: number, uid: string, hollow: readonly number[] = []): string {
  const d = pieces(s, days, {}, hollow);
  const thread = `fill="none" stroke-width="${threadOf(s)}" stroke-linecap="round" stroke-linejoin="round"`;
  const layer = (lit: 0 | 1, of: readonly Key[]) => of.map((k) => `<path data-t="${k}" d="${d[k]}" ${k === "thread" ? `${thread} stroke` : "fill"}="${PAINT[k][lit]}"/>`).join("");
  /* a thread has round ends, so it is cut to the outline in the shade as well */
  const plain = KEYS.filter((k) => !WOVEN.includes(k));
  const [edge, inside] = hollowed(s, hollow, days, at(s, days));
  return `<g class="d-tail"><clipPath id="${uid}tl"><path data-t="out" d="${d.out}"/></clipPath>${layer(0, plain)}<g clip-path="url(#${uid}tl)">${layer(0, WOVEN)}<g transform="translate(${r1(-s.lift)} ${r1(-s.lift)})">${layer(1, KEYS)}<path data-t="shine" d="${d.shine}" fill="${SHINE}"/><path data-t="keyline" d="${d.keyline}" fill="${KEYLINE}"/></g></g>${hollow.length ? `<path data-t="edge" d="${edge}" fill="${GOLD[1]}"/><path data-t="inside" d="${inside}" fill="var(--ground)"/>` : ""}</g>`;
}

/** Move a tail that is on the page: it has bent, or some of it is not out yet, or its last four weeks are being woven. */
export function moveTail(root: ParentNode, s: Shape, days: number, now: Now & { hollow?: readonly number[] } = {}): void {
  const { hollow = [], ...how } = now;
  const [edge, inside] = hollowed(s, hollow, days, how.out ?? at(s, days));
  const all: Record<string, string> = { ...pieces(s, days, how, hollow), edge, inside };
  root.querySelectorAll<SVGPathElement>("[data-t]").forEach((p) => p.setAttribute("d", all[p.dataset.t ?? ""] ?? ""));
}

/** The nth day as a shape by itself, a little inside its own edges where asked. */
export const stripeOf = (s: Shape, day: number, inside = 0): string => ribbon(s, at(s, day) + inside, at(s, day) + longOf(s, day) - inside, false, -inside);

/** How far along it the end of so many days is, before its tip. */
export const lengthOf = at;
/** The very end of it, with so much of it out. */
export const endOf = (s: Shape, out: number): Pt => { const to = out + s.tip / 2; longer(s.way, to + 2); return point(s.way, Math.max(0, to)); };
/** Beside a day, on the inside of the bend there. */
export function beside(s: Shape, day: number, by: number): Pt {
  const [x, y, way] = newest(s, day);
  const a = (way * Math.PI) / 180;
  return [x + Math.sin(a) * (s.wide / 2 + by), y - Math.cos(a) * (s.wide / 2 + by)];
}

/** Where the last of so many days is, or the band it is the end of, and which way the tail is going there (degrees), for what happens round it. */
export function newest(s: Shape, days: number): [x: number, y: number, way: number] {
  const day = Math.max(1, days) - 1;
  const mid = s.cuts.includes(day + 1) ? at(s, day + 1) - s.gap - s.band / 2 : at(s, day) + longOf(s, day) / 2;
  longer(s.way, mid + s.tip);
  const [x, y] = point(s.way, mid);
  const [ax, ay] = point(s.way, mid - 3);
  const [bx, by] = point(s.way, mid + 3);
  return [x, y, (Math.atan2(by - ay, bx - ax) * 180) / Math.PI];
}

/* ------------------------------------------------------- what it does */

/** A new stripe comes out past where it will end, and settles: 0 to 1 and a little over. */
export const STRIPE_MS = 520;
export const comeOut = (p: number) => 1 + 2.6 * (p - 1) ** 3 + 1.6 * (p - 1) ** 2;

/** Four weeks drawing together into one, and the pattern coming through them from his back to the tip. `before` is how long the last stripe is let be. */
export const WEAVES = { before: 200, ms: 700 } as const;
const between = (a: number, b: number, t: number) => a + (b - a) * t;
const eased = (t: number) => { const p = Math.min(1, Math.max(0, t)); return p * p * (3 - 2 * p); };
/** The same tail part of the way there: still stripes and closing up, and then one band with so much of its pattern. */
export function weaving(s: Shape, p: number): { shape: Shape; woven: number } {
  const { was } = s;
  if (!was || p >= 1) return { shape: s, woven: 1 };
  const [together, through_] = [eased(p / 0.62), Math.min(1, Math.max(0, (p - 0.56) / 0.44))];
  if (together >= 1) return { shape: s, woven: through_ };
  const days = (s.cuts.at(-1) ?? 0) - (was.cuts.at(-1) ?? 0);
  const [pitch, own] = [between(was.pitch, (s.band + s.gap) / days, together), between(was.own, s.own, together)];
  return { shape: { ...s, was: undefined, cuts: was.cuts, own, pitch, stripe: between(was.stripe, (s.band / days) * 1.03, together), band: between(was.band, s.band, together), gap: between(was.gap, s.gap, together) }, woven: 0 };
}

/** Pressed: a wave goes through all of it, from his back to the tip. */
export const WAVE_MS = 420;
/** It pushed out of its way in some places, each so far along it and so far into the bend it lies in (or, below nought, out of it): the top of a wave, and where a finger is. */
export function rippled(s: Shape, pushed: readonly (readonly [along: number, by: number])[]): Shape {
  const { pts, s: along } = s.way;
  const reach = s.wide * 0.9;
  return {
    ...s,
    way: {
      s: along,
      pts: pts.map((p, i): Pt => {
        const up = pushed.reduce((sum, [at, by]) => { const z = Math.abs(along[i] - at) / reach; return z < 1 ? sum + by * Math.cos((z * Math.PI) / 2) ** 2 : sum; }, 0);
        if (!up) return p;
        const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]];
        const m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [p[0] + ((b[1] - a[1]) / m) * up, p[1] - ((b[0] - a[0]) / m) * up];
      }),
    },
  };
}
/** How far along it a place on the page is nearest to. */
export const nearest = (s: Shape, x: number, y: number): number => s.way.s[s.way.pts.reduce((best, [a, b], i) => (Math.hypot(a - x, b - y) < Math.hypot(s.way.pts[best][0] - x, s.way.pts[best][1] - y) ? i : best), 0)];
