/**
 * The record: every recording is one groove on it, and the whole of it is the
 * key you press to make the next (components/record/Disc.tsx, docs/duo/plan.md 1a).
 *
 * This file is the geometry, with nothing drawn. Everything is on a grid 400
 * across, so the disc, the needle and the ring a recording makes are one
 * drawing at any size. It is a true circle: flattened, on a lip, it was the
 * button from somebody else's app.
 *
 * A groove says only what is stored for a recording (`reps`): it breaks where
 * they paused (pauses), it is nicked white where they said um (fillers), and
 * its colour is the skill its nine were for. So a record is laid from the
 * recordings people already have, and no two are alike.
 */

export const R = { vinyl: 188, first: 182.5, label: 60 } as const;
/** The same record close up, with a label big enough to write on (components/auth/Made.tsx). */
export const CLOSE = { vinyl: 199, label: 104 } as const;
export const BAND = 9;
export const PER_RECORD = 45;
const PITCH = 2;
const GAP = 2.4;
/** how many bars go once round: two for every slot of the line (components/press/Line.tsx) */
export const BARS = 96;
/** A pause is one the score counts as a pause (HELD_MIN_S, lib/metrics.ts). Shorter than this is only how people talk. */
export const PAUSE_S = 0.8;

export interface Spoken {
  seconds: number;
  pauses: readonly { t: number; len: number }[];
  /** the second of each um */
  ums: readonly number[];
  /** how loud each slot was, 0 to 1, where that was kept; otherwise it is made up from the pauses */
  loud?: readonly number[];
}
/** the colour a groove is cut in: the skill that recording was for, and never where it happens to lie. Cream is for no skill: a topic, a game, the boss, anything from before there were lessons. Gold is a boss they beat (lib/boss-fight.ts). */
export type Hue = "pink" | "blue" | "amber" | "teal" | "violet" | "cream" | "gold";
export interface Groove extends Spoken { bars: number[]; nicks: number[]; hue: Hue }

/** Seeded and steady, so a person's record is the same record every time it is drawn. */
export function seeded(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One recording, once round. Every pause is a gap, however short a slice of it that is; an um is its own bar, never two in one place. So both can be counted. */
export function grooveOf(take: Spoken, seed: number, hue: Hue): Groove {
  const r = seeded(seed);
  const rough = Array.from({ length: BARS }, () => r());
  const { seconds, ums, loud } = take;
  const pauses = take.pauses.filter((p) => p.len >= PAUSE_S);
  /* a bar of a long recording is longer than a short pause: the one its middle falls in is always quiet */
  const middles = new Set(pauses.map((p) => Math.min(BARS - 1, Math.floor(((p.t + p.len / 2) / seconds) * BARS))));
  const edges = [0, ...pauses.flatMap((p) => [p.t, p.t + p.len]), seconds].sort((a, b) => a - b);
  const bars = rough.map((v, i) => {
    const s = ((i + 0.5) / BARS) * seconds;
    if (middles.has(i) || pauses.some((p) => s > p.t && s < p.t + p.len)) return 0;
    if (loud?.length) return Math.max(0.12, loud[Math.min(loud.length - 1, Math.floor(((i + 0.5) / BARS) * loud.length))] * (0.86 + 0.14 * v));
    const from = Math.max(...edges.filter((e) => e <= s));
    const to = Math.min(...edges.filter((e) => e > s));
    return Math.max(0.14, Math.sin(Math.PI * Math.min(1, Math.max(0, (s - from) / (to - from || 1)))) ** 0.6 * (0.26 + 0.74 * v ** 1.3));
  });
  const nicks: number[] = [];
  for (const u of ums) {
    let i = Math.min(BARS - 1, Math.max(0, Math.floor((u / seconds) * BARS)));
    /* the next free place after it, or before it at the very end */
    while (nicks.includes(i) && i < BARS - 1) i++;
    while (nicks.includes(i) && i > 0) i--;
    nicks.push(i);
    bars[i] = 0.6;
  }
  return { ...take, bars, nicks, hue };
}

/** an old one, settled to a thread */
export const LINE = PITCH * 0.72;
interface Place { r: number; wide: number }

/**
 * Where every groove of a record with `n` on it lies, the oldest outermost.
 * The newest is wide enough to read, the one before it half as wide, and so on
 * back to a thread. So the first week is a ring for every recording, and one
 * more is seen to be one more whichever one it is. The first few have the whole
 * record to themselves and are wider still. `next` is where the one after goes.
 */
export function lay(n: number): { at: Place[]; next: number } {
  const extra = 7 + 8 * (1 - (n - 1) / (PER_RECORD - 1)) + 9 * Math.exp(-(n - 1) / 3);
  const at: Place[] = [];
  let out: number = R.first;
  for (let i = 0; i < n; i++) {
    if (i && i % BAND === 0) out -= GAP;
    const h = PITCH + extra * 0.5 ** (n - 1 - i);
    at.push({ r: out - h / 2, wide: h - PITCH + LINE });
    out -= h;
  }
  return { at, next: n ? Math.max(R.label + 4.2, out - 6) : R.first - 13 };
}

/** The next one, waiting, in the recorder's own dots: how many there is room for on a ring of radius `r`. */
export const ringDots = (r: number): number => Math.round(r / 2.6);

/** Which record is on, how much of it is cut, and how many went gold before it. A full record stays on until they next speak. */
export function onRecord(recordings: number): { gold: number; cut: number } {
  const gold = Math.max(0, Math.ceil(recordings / PER_RECORD) - 1);
  return { gold, cut: recordings - gold * PER_RECORD };
}

type Pt = readonly [number, number];
/** a point on the disc */
export const polar = (r: number, deg: number): Pt => [200 + r * Math.cos((deg * Math.PI) / 180), 200 + r * Math.sin((deg * Math.PI) / 180)];

/* The arm turns in his paw, and the needle is at the end of it. */
export const PIVOT: Pt = [354, 30];
export const REACH = 199;
/** The turn that puts the needle on the groove of radius `r`, and how far round the disc the needle is then. */
const swung = new Map<number, { turn: number; at: number }>();
export function swing(radius: number): { turn: number; at: number } {
  const r = Math.round(radius * 2) / 2;
  const known = swung.get(r);
  if (known) return known;
  let turn = 90;
  let at = 0;
  let miss = Infinity;
  for (let a = -40; a <= 70; a += 0.2) {
    const [x, y] = polar(r, a);
    const d = Math.abs(Math.hypot(x - PIVOT[0], y - PIVOT[1]) - REACH);
    if (d < miss) { miss = d; at = a; turn = (Math.atan2(y - PIVOT[1], x - PIVOT[0]) * 180) / Math.PI; }
  }
  /* rounded: a server and a phone do not agree on the last digit of a sine, and both draw this */
  turn = Math.round(turn * 100) / 100;
  at = Math.round(at * 10) / 10;
  swung.set(r, { turn, at });
  return { turn, at };
}

export const n1 = (v: number) => Math.round(v * 10) / 10;
/** Round the middle of the record from one place to another, never more than a third of the way at once: over half way round, a rounding of a twentieth moves the middle of an arc by whole grooves. */
function round(r: number, a: number, b: number): string {
  const thirds = Math.ceil((b - a) / 120);
  const at = (k: number) => polar(r, a + ((b - a) * k) / thirds).map(n1).join(" ");
  return `M${at(0)}${Array.from({ length: thirds }, (_, k) => `A${n1(r)} ${n1(r)} 0 0 1 ${at(k + 1)}`).join("")}`;
}
/** A settled groove: a line that breaks where they went quiet. It starts where the needle was, and where they never went quiet it is a whole ring. */
export function line(g: Groove, r: number, from: number): string {
  if (g.bars.every(Boolean)) return `${round(r, from, from + 360)}Z`;
  let d = "";
  const at = (i: number) => from + (i / BARS) * 360;
  for (let i = 0; i < BARS; i++) {
    if (!g.bars[i]) continue;
    let j = i;
    while (j < BARS && g.bars[j]) j++;
    /* it closes on itself: there is no seam where it began, unless they began with a silence */
    d += round(r, at(i) + (i ? 0.4 : -0.3), at(j) - (j < BARS ? 0.4 : -0.3));
    i = j;
  }
  return d;
}
/** The white marks on it: a nick across the groove for every um, `tall` from one side to the other. */
export const marks = (g: Groove, r: number, from: number, tall = 3.6): string => g.nicks.map((i) => { const a = from + ((i + 0.5) / BARS) * 360; const [x0, y0] = polar(r - tall / 2, a); const [x1, y1] = polar(r + tall / 2, a); return `M${n1(x0)} ${n1(y0)}L${n1(x1)} ${n1(y1)}`; }).join("");

/** The line as the score draws it: how long, how tall, how far above the record it starts, and how fat a dot is. All of it on the record's own grid. */
export interface Flat { long: number; tall: number; lift: number; dot: number }
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/**
 * The newest one, as bars, on its way from the line on the score (`p` 0) to a
 * ring on the record (1). It comes down as it curls, both ends at once, and
 * closes at the foot. Flat, it is one bar a slot, as everywhere else in the
 * app; a ring is three times as long, so on the way round each bar opens in two.
 *
 * Its first word ends up at `from`, where the needle is. Until the record has
 * brought it round, turn it by `90 - from` and the seam is at the foot.
 */
export function bars(g: Groove, r: number, wide: number, from: number, p = 1, flat: Flat = { long: 380, tall: 60, lift: 0, dot: 5 }): { talk: string; ums: string; quiet: string; fat: number; dot: number } {
  const out = { talk: "", ums: "", quiet: "" };
  const bend = clamp((p - 0.12) / 0.88);
  const open = clamp((p - 0.3) / 0.6);
  /* it lengthens late, so that half way round it is no wider than the phone */
  const long = mix(flat.long, 2 * Math.PI * r, bend ** 1.6);
  const top = -r - flat.lift * (1 - clamp(p / 0.7)) ** 2;
  const spin = ((from - 90) * Math.PI) / 180;
  const put = (x: number, y: number): string => `${n1(200 + x * Math.cos(spin) - y * Math.sin(spin))} ${n1(200 + x * Math.sin(spin) + y * Math.cos(spin))}`;
  for (let i = 0; i < BARS; i++) {
    const slot = i - (i % 2);
    const u = mix((slot + 1) / BARS, (i + 0.5) / BARS, open) - 0.5;
    const h = mix(Math.max(g.bars[slot], g.bars[slot + 1]) * flat.tall, g.bars[i] * wide, open) / 2;
    const turn = bend * 2 * Math.PI * u;
    const bow = bend ? long / (2 * Math.PI * bend) : 0;
    const x = bend ? Math.sin(turn) * bow : u * long;
    const y = top + (bend ? (1 - Math.cos(turn)) * bow : 0);
    /* which way is out, and so which way a bar stands */
    const [ox, oy] = [Math.sin(turn), -Math.cos(turn)];
    const key = g.nicks.includes(i) ? "ums" : g.bars[i] ? "talk" : "quiet";
    out[key] += key === "quiet" ? `M${put(x, y)}h.01` : `M${put(x - ox * h, y - oy * h)}L${put(x + ox * h, y + oy * h)}`;
  }
  /* near the label there is less room for a bar, so it is thinner */
  const room = (2 * Math.PI * r) / BARS;
  return { ...out, fat: mix(flat.dot, Math.min(4.8, room * 0.56), open), dot: mix(flat.dot, Math.min(3.4, room * 0.44), open) };
}

/** how much of a turn a bar takes to stand up once it is out from under the needle, and how long it is still bright from being cut */
const STANDS = 0.05, BRIGHT = 0.16;
/** up past itself, and home */
const spring = (v: number) => { const x = clamp(v) - 1; return 1 + 2.7 * x ** 3 + 1.7 * x ** 2; };

/**
 * The newest one as the needle cuts it: the record goes once round under it, and what has been
 * under it is groove. `gone` is how much of the turn there has been, nought to one, and the record
 * lies at `-360 * (1 - gone)`, so it ends the way up it stays.
 *
 * Ahead of the needle are the recorder's dots, one a slot, because nobody has said that part yet
 * as far as the record knows. Behind it each bar stands up where its dot was, bright for a moment,
 * and then it is the ring that `bars` draws.
 */
export function cutBy(g: Groove, r: number, wide: number, from: number, gone: number): { talk: string; bright: string; ums: string; quiet: string; waits: string; fat: number; dot: number } {
  const out = { talk: "", bright: "", ums: "", quiet: "", waits: "" };
  const room = (2 * Math.PI * r) / BARS;
  for (let i = 0; i < BARS; i++) {
    /* the last of it is the first to go under: that is the way a record turns */
    const age = gone - (1 - (i + 0.5) / BARS), deg = from + ((i + 0.5) / BARS) * 360;
    if (age < 0) {
      if (i % 2 === 0) { const [x, y] = polar(r, deg + 180 / BARS); out.waits += `M${n1(x)} ${n1(y)}h.01`; }
      continue;
    }
    const um = g.nicks.includes(i);
    if (!um && !g.bars[i]) { const [x, y] = polar(r, deg); out.quiet += `M${n1(x)} ${n1(y)}h.01`; continue; }
    const h = (g.bars[i] * wide * (gone >= 1 ? 1 : spring(age / STANDS))) / 2;
    const [x0, y0] = polar(r - h, deg), [x1, y1] = polar(r + h, deg);
    out[um ? "ums" : age < BRIGHT && gone < 1 ? "bright" : "talk"] += `M${n1(x0)} ${n1(y0)}L${n1(x1)} ${n1(y1)}`;
  }
  return { ...out, fat: Math.min(4.8, room * 0.56), dot: Math.min(3.4, room * 0.44) };
}
