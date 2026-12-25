/**
 * The three rooms a game is played in, measured (components/rep/sets): where each thing stands
 * in however much room there is, and how far the sand and the hand of the clock are at any
 * second. Pure, and in the phone's own points, so that what is drawn, what moves and what a
 * test holds are one sum.
 *
 * `w` is how wide the page is and `h` how tall the room: from under the words to the ledge.
 */

import { levelCapS, gameById, type LevelN } from "./games";
import { INTERVIEW_WINDOW } from "./round";

/** What is left free over the furniture. */
const OVER = 12;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Their own picture on the ledge at the left, while the camera is on (the recorder's): how wide it is and how tall, and how big the figures are that go over it. */
const THEIRS = { w: 84, h: 112 } as const;
const SEEN_SIZE = 40;
/** Where the figures go then, from the ledge up and from the edge of the page: over it, or beside it where the room is too short for that. */
export const pastThem = (h: number) => (h >= THEIRS.h + SEEN_SIZE + 6 ? { bottom: THEIRS.h + 10, left: 16, size: SEEN_SIZE } : { bottom: 18, left: 16 + THEIRS.w + 8, size: 28 });

/* ------------------------------------------------------------ Interrupted: the door */

/** how thick its frame is, and how far that is from the edge of the phone */
export const FRAME = 12;
const FROM_EDGE = 23;
/** the light under it when it is shut */
export const UNDER = 7;
/** Below this there is no room for the furniture as it is drawn, and each room says what gives way. */
const SHORT = 150;

export interface DoorAt {
  /** the opening: its left side, its width and its height, from the ledge up */
  x: number;
  w: number;
  h: number;
  /** a third open: how far round it has swung, in degrees; how much of the opening is seen past its edge; and how far that edge is off the ground there, because it is further from us */
  ajar: number;
  gap: number;
  rise: number;
  /** how far from us all of it is */
  far: number;
  /** how wide he is when he has come out of it, and when he looks round it */
  out: number;
  behind: number;
  /** how big the clock on the wall is */
  clock: number;
}
/** out of the door, from his feet to his higher ear, in parts of how wide he is (`bargesin`, components/demos/rig.ts) */
export const OUT_TALL = 1.115;
/** where our eyes are, from the top of the door (`.door-hangs`, app/globals.css, has the same) */
const EYES = 0.45;
/** `free` is how much empty wall there is over the room while he is out, under his own words. */
export function doorIn(w: number, h: number, free = 40): DoorAt {
  const tall = Math.max(56, h - OVER - FRAME);
  const wide = Math.round(clamp(tall * 0.66, 52, 140));
  const x = Math.round(w - FROM_EDGE - FRAME - wide);
  const far = wide * 6.4, eye = w / 2 - x, gap = wide * 0.46;
  /* it hangs on our right and swings away from us: so far round that its edge is seen where he looks past it */
  const edge = (deg: number) => { const a = (deg * Math.PI) / 180; return eye + ((wide - eye - wide * Math.cos(a)) * far) / (far + wide * Math.sin(a)); };
  let [lo, hi] = [0, 89];
  for (let i = 0; i < 20; i++) { const mid = (lo + hi) / 2; if (edge(mid) < gap) lo = mid; else hi = mid; }
  return {
    x,
    w: wide,
    h: Math.round(tall),
    ajar: r1(lo),
    gap: r1(gap),
    rise: r1(tall * (1 - EYES) * (1 - far / (far + wide * Math.sin((lo * Math.PI) / 180)))),
    far: Math.round(far),
    /* he is taller than the door, and may stand up into the empty place under his own words, but never into them */
    out: Math.round(clamp(Math.min(h * (h < SHORT + 20 ? 1.24 : 1.06), (h + free - 6) / OUT_TALL), 96, 270)),
    /* what is seen of him in the gap is an ear, an eye and his nose */
    behind: Math.round(gap / 0.41),
    clock: h < SHORT || w < 340 ? 48 : 72,
  };
}

/* ------------------------------------------------------------ Speed rush: the glass */

/** All the sand there is, in seconds: level 1's. A shorter round begins with some of it down already. */
export const SAND_S = levelCapS(gameById("rush")!, 1);
/** How much of the sand has come down, 0 to 1, so many seconds in. */
export const fallen = (cap: number, seconds: number): number => clamp(1 - (cap - clamp(seconds, 0, cap)) / SAND_S, 0, 1);

export interface GlassAt {
  /** its middle, and half of the widest it is */
  cx: number;
  r: number;
  /** how thick its two plates are, and how wide */
  plate: number;
  wide: number;
  /** the height of each bulb; `up` is nought where there is only room for the one he is in */
  up: number;
  low: number;
  /** how wide he is, and how big the number beside it is, and the words under that */
  him: number;
  num: number;
  unit: number;
}
/** half of the neck */
const NECK = 6;
export function glassIn(w: number, h: number): GlassAt {
  const tall = h - OVER;
  const cut = tall < 188;
  const plate = cut ? 13 : 15;
  const bulbs = tall - plate * (cut ? 1 : 2);
  const r = Math.round(cut ? Math.min(92, w * 0.24, bulbs * 0.78) : Math.min(86, w * 0.225));
  /* He has to stand up in the lower one, so it has a little more of the height. Nobody sees it, and he is a size bigger for it. */
  const low = Math.round(cut ? bulbs : bulbs * 0.56);
  const wide = Math.round(r * 2 + 24);
  const cx = Math.round(w - 27 - wide / 2);
  /* his ears are under the shoulder of the glass, which is where it is as wide as they are */
  const him = Math.round(Math.min(low * (cut ? 0.84 : 0.8), r * 1.3));
  const beside = cx - wide / 2 - 14 - 10;
  return { cx, r, plate, wide, up: cut ? 0 : Math.round(bulbs - low), low, him, num: Math.round(clamp(beside / 1.36, 44, 92)), unit: r1(clamp(beside / 6.1, 14, 17)) };
}

/** Its side, from the neck to the plate, in parts of its half and its height: out of the neck, round the shoulder, and down. */
const SIDE = [[0, 0], [0, 0.2], [1, 0.12], [1, 0.72]] as const;
const bez = (s: number, k: 0 | 1) => 3 * (1 - s) ** 2 * s * SIDE[1][k] + 3 * (1 - s) * s * s * SIDE[2][k] + s ** 3 * SIDE[3][k];
/**
 * Half of how wide a bulb is, `t` of the way from its neck to its plate, 0 to 1. What is drawn
 * is this, and what is in it is measured by it.
 */
export function halfAt(t: number, r: number): number {
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (bez(mid, 1) < t) lo = mid; else hi = mid; }
  /* and it is round where it meets the plate */
  const foot = t > ROUND.from ? 1 - Math.sqrt(Math.max(0, 1 - ((t - ROUND.from) / (1 - ROUND.from)) ** 2)) : 0;
  return NECK + (r - NECK) * bez(lo, 0) - foot * r * ROUND.by;
}
/** from where down it goes round to the plate, and how much of its half that takes */
const ROUND = { from: 0.88, by: 0.12 } as const;
/** The same bulb as a path, `high` tall: its neck at `y` and its plate below it (`down` 1) or over it (-1). */
export function bulbPath(cx: number, y: number, high: number, r: number, down: 1 | -1): string {
  const at = (x: number, t: number) => `${r1(cx + x)} ${r1(y + down * high * t)}`;
  const side = (s: 1 | -1) => SIDE.map(([k, t]) => at(s * (NECK + (r - NECK) * k), t));
  const [a, b] = [side(-1), side(1)], plate = r * (1 - ROUND.by), round = `${r1(r * ROUND.by)} ${r1(high * (1 - ROUND.from))}`;
  return `M${a[0]}C${a[1]} ${a[2]} ${a[3]}L${at(-r, ROUND.from)}A${round} 0 0 ${down > 0 ? 0 : 1} ${at(-plate, 1)}L${at(plate, 1)}A${round} 0 0 ${down > 0 ? 0 : 1} ${at(r, ROUND.from)}L${b[3]}C${b[2]} ${b[1]} ${b[0]}Z`;
}

/** how much of a bulb is under `t` of its height, by volume */
const PARTS = 120;
const VOLUME = (() => {
  const all = [0];
  for (let i = 0; i < PARTS; i++) all.push(all[i] + halfAt((i + 0.5) / PARTS, 84) ** 2);
  return all.map((v) => v / all[PARTS]);
})();
/** How full the top one is when nothing has come down: to a little under its plate. */
const FULL = 0.88;
/** The height the sand in the top one stands at, 0 at the neck to 1 at the plate, when so much of it is left, 0 to 1. It sinks slowly, and then fast at the neck. */
export function levelOf(left: number): number {
  const want = clamp(left, 0, 1) * VOLUME[Math.round(FULL * PARTS)];
  let i = VOLUME.findIndex((v) => v >= want);
  if (i <= 0) i = 1;
  const [a, b] = [VOLUME[i - 1], VOLUME[i]];
  return clamp((i - 1 + (b > a ? (want - a) / (b - a) : 0)) / PARTS, 0, 1);
}

/**
 * How far up him the heap is, in parts of him from his feet to the tips of his ears, when so
 * much of the sand is down: over his feet at a fifth, his belly at two fifths and his chin at
 * two thirds. It is under his eyes until the last five seconds, because in those he opens
 * them; and all that is out of it at the end is his ears.
 */
const HEAP: readonly (readonly [number, number])[] = [[0, -0.2], [0.2, 0.075], [0.4, 0.23], [2 / 3, 0.385], [40 / 45, 0.5], [43 / 45, 0.6], [1, 0.93]];
export function heapAt(down: number): number {
  const f = clamp(down, 0, 1);
  const i = Math.max(1, HEAP.findIndex(([x]) => x >= f));
  const d = HEAP.slice(1).map(([x, y], k) => (y - HEAP[k][1]) / (x - HEAP[k][0]));
  /* a curve that never goes down between two of them (Fritsch and Carlson) */
  const m = HEAP.map((_, k) => (k === 0 ? d[0] : k === d.length ? d[k - 1] : (2 * d[k - 1] * d[k]) / (d[k - 1] + d[k])));
  const [[x0, y0], [x1, y1]] = [HEAP[i - 1], HEAP[i]];
  const s = x1 - x0;
  const u = (f - x0) / s;
  return y0 * (1 + 2 * u) * (1 - u) ** 2 + s * m[i - 1] * u * (1 - u) ** 2 + y1 * u * u * (3 - 2 * u) + s * m[i] * u * u * (u - 1);
}

/** The last of the time there is, when his eyes are open and the number is another colour. */
export const LAST_S = 5;

/* ------------------------------------------------------------ Interview: the panel */

export interface PanelAt {
  /** the clock on the wall: its middle and half of it */
  clock: { x: number; y: number; r: number };
  /** the window, or nought wide where there is no room for one */
  pane: { x: number; y: number; w: number; h: number };
  /** the two people, or not */
  people: boolean;
  /** how big they are drawn, and how far apart: 1 on a phone of 393 */
  size: number;
  him: number;
  /** his middle */
  cx: number;
}
/** how far the head under the clock is over the table */
const HEAD = 160;
/** Out of the way as there is less room: first the two people, then the window. The clock and he are the last to go. `seen`: their own picture is where the one at the left sits. */
export function panelIn(w: number, h: number, seen = false): PanelAt {
  const people = h >= 170 && w >= 340;
  const size = clamp(Math.min((h - 4) / 256, w / 393), 0.62, 1.16);
  const r = Math.round(people ? clamp((h - 2 - HEAD * size - 8) / 2, 28, 46) : clamp(h * 0.24, 26, 44));
  const cx = Math.round(w * (people ? 0.505 : seen ? 0.53 : 0.42));
  const him = Math.round(people ? 176 * size : clamp((h - 10) * 1.16, 96, seen ? 128 : 186));
  const pane = h >= 132 ? { x: 16, y: Math.round(people ? h - 244 * size : 8), w: Math.round(people ? 262 * size : w * 0.62), h: Math.round(people ? 176 * size : h * 0.7) } : { x: 0, y: 0, w: 0, h: 0 };
  return { clock: { x: Math.round(w - 18 - r), y: Math.floor(people ? h - HEAD * size - 8 - r : 12 + r), r }, pane, people, size, him, cx };
}
/** What a whole turn of its hand is, and from where its face is green: what a round of it is won by (lib/round.ts). */
export const TURN_S = levelCapS(gameById("interview")!, 1);
export const GREEN_S = INTERVIEW_WINDOW[0];
/** and when the one in glasses looks at it too */
export const NEARLY_S = TURN_S - 10;
/** How far round the hand is, in degrees. */
export const handAt = (seconds: number): number => r1((clamp(seconds, 0, TURN_S) / TURN_S) * 360);

/** What a level is before it begins: whether the question is still face down on the table. */
export const faceDown = (game: string, level: LevelN): boolean => gameById(game)?.levels[level - 1].reveal === "record";
