/**
 * The floor. "You have the floor" is how English says it is your turn to speak,
 * and this is what you stand on when you do: every recording lays one layer,
 * and Demos stands on all of them. It is how Ethos shows progress (docs/duo/plan.md).
 *
 * This file is the geometry, with nothing drawn: what one recording's layer
 * looks like, and where every layer lies when there are this many.
 *
 * A layer says only what is stored for a recording (`reps`): its colour is the
 * skill it was for (lesson_id), its top edge is high where they spoke and dips
 * where they paused (pauses), and a pebble lies at the second of each um
 * (fillers). Demos is named for Demosthenes, who learned to speak clearly with
 * pebbles in his mouth. A gold seam is a weekly boss. So everybody's floor can
 * be laid from the recordings they already have.
 */
export const PTS = 60;

export interface Spoken {
  seconds: number;
  pauses: readonly { t: number; len: number }[];
  /** the second of each um */
  ums: readonly number[];
  /** which skill, as its place in the set of five */
  skill: number;
  /** 0 to 8: how far through that skill, the deep end of its colour to the light */
  shade: number;
  /** a weekly boss runs a gold seam along the top */
  seam?: boolean;
}
export interface Layer extends Spoken { edge: number[] }

/** Seeded and steady, so a person's floor is the same floor every time it is drawn. */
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

/** The top edge, first word to last, 0 to 1. The pauses are theirs; the small unevenness between them is only so it reads as talk. */
export function layerOf(take: Spoken, seed: number): Layer {
  const r = seeded(seed);
  const a = [r() * 6.28, r() * 6.28, r() * 6.28];
  const edge = Array.from({ length: PTS + 1 }, (_, p) => {
    const s = (p / PTS) * take.seconds;
    const talk = 0.74 + 0.15 * Math.sin(p * 0.42 + a[0]) + 0.08 * Math.sin(p * 1.1 + a[1]) + 0.05 * Math.sin(p * 2.3 + a[2]);
    const quiet = take.pauses.reduce((m, q) => m * (1 - Math.min(1, 0.35 + q.len * 0.45) * Math.exp(-(((s - q.t - q.len / 2) / (0.9 + q.len * 0.7)) ** 2))), 1);
    return Math.max(0, talk * quiet);
  });
  return { ...take, edge };
}

export interface Lie {
  /** the top of each layer, before its edge, oldest first */
  y: number[];
  /** how tall its edge stands */
  amp: number[];
  thick: number[];
}

/**
 * Where each layer lies in a room `h` tall. The newest is thick, and under it
 * they settle and thin as sediment does, so one more always shows: the second
 * and the three hundredth are the same event. The whole of it never takes more
 * than about two thirds of the room, because he needs somewhere to stand.
 */
export function lie(count: number, h: number, small = false): Lie {
  const grown = 1 - Math.exp(-count / 24);
  const want = h * (small ? 0.2 + 0.36 * grown : 0.2 + 0.5 * grown);
  const fresh = (small ? 16 : 24) + (small ? 26 : 44) * Math.exp(-(count - 1) / 2.4);
  const thin = Math.max(0, Math.min(small ? 9 : 14, (want - fresh * 1.6) / Math.max(1, count)));
  const y: number[] = [];
  const amp: number[] = [];
  const thick: number[] = [];
  let at = h;
  for (let k = 0; k < count; k++) {
    const age = count - 1 - k;
    const t = thin + (fresh - thin) * Math.exp(-age / 1.7);
    at -= t;
    y.push(at);
    thick.push(t);
    amp.push(3.5 + Math.min(8, thin * 0.6) + (small ? 9 : 14) * Math.exp(-age / 1.3));
  }
  return { y, amp, thick };
}

/** Which layers are worth a line of their own: every one while they can be told apart, and one a point once they cannot. */
export function drawn(l: Lie, h: number): number[] {
  const out: number[] = [];
  let last = h + 1;
  for (let k = 0; k < l.y.length; k++) if (k === l.y.length - 1 || last - l.y[k] >= 0.9) { out.push(k); last = l.y[k]; }
  return out;
}

/**
 * What is still to come, as bands above the floor: the tops of each, from the
 * floor (`top`) up to `roof`, sharing the space by how many practices each has
 * left. So the whole of it is on the screen from the first day, and what is
 * laid pushes up into what is waiting.
 */
export function waiting(left: readonly number[], top: number, roof: number): number[] {
  const all = left.reduce((a, b) => a + b, 0);
  let at = 0;
  return left.map((n) => { at += n; return all ? top - ((top - roof) * at) / all : top; });
}

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The height of a layer's edge at x, 0 to 1 across. */
export function edgeAt(l: Pick<Layer, "edge">, x: number): number {
  const p = Math.min(PTS, Math.max(0, x * PTS));
  const a = Math.floor(p);
  return l.edge[a] * (1 - (p - a)) + (l.edge[Math.min(PTS, a + 1)] ?? 0) * (p - a);
}

/** How far a new layer has come up at x when the voice has got to `at`: it rolls in from the first word, with a crest at its front. */
export function swell(at: number, x: number): { up: number; crest: number } {
  const p = Math.min(1, Math.max(0, (at - x) / 0.3));
  return { up: 1 - (1 - p) ** 3, crest: Math.sin(Math.PI * p) };
}
