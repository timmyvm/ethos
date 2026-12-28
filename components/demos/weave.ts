/**
 * What four weeks in a row are woven into (components/demos/tail.ts): one gold band with a
 * pattern across it, as on a knitted jumper. There are thirteen, one for each four weeks of
 * a year, and then they begin again, a little darker thread on gold and never another colour.
 *
 * Each is written once, on a piece of tail that is one across from its middle to its edge
 * and `l` along from its middle to its end, so it is the same pattern on a strip 43 tall and
 * on a page 60 tall, and it bends with the tail it is on. A short band has its one figure; a
 * longer one has it twice, or something on either side of it.
 */

export type Pt = readonly [number, number];
/** along, across */
type Shape = readonly Pt[];
interface Drawn { lines?: readonly Shape[]; shapes?: readonly Shape[]; dots?: readonly (readonly [x: number, y: number, r: number])[]; rings?: readonly (readonly [x: number, y: number, r: number])[] }

const flip = (s: Shape): Shape => s.map(([x, y]) => [-x, y]);
const box = (x: number, y: number, a: number, b: number): Shape => [[x - a, y - b], [x + a, y - b], [x + a, y + b], [x - a, y + b]];
const diamond = (a: number, b: number, x = 0, y = 0): Shape => [[x - a, y], [x, y - b], [x + a, y], [x, y + b]];
/** the same figure at the middle, or a little to each side of it where there is room for two */
const twice = (l: number, one: (x: number) => Shape): Shape[] => (l > 1.05 ? [one(-l * 0.4), one(l * 0.4)] : [one(0)]);
/** how far along a figure may go to either side, where a short band is not to cut it off */
const wideOf = (l: number, most: number, of = 0.62) => Math.min(most, l * of);
/** a leaf from its stalk to its point */
const leaf = (x: number, y: number, a: number, b: number): Shape => {
  const n: Pt = [-b * 0.32, a * 0.32];
  return [[x, y], [x + a * 0.42 + n[0], y + b * 0.42 + n[1]], [x + a, y + b], [x + a * 0.42 - n[0], y + b * 0.42 - n[1]]];
};
/** the star off a Norwegian mitten: eight petals */
const star = (r: number, x: number, sx: number): Shape[] => Array.from({ length: 8 }, (_, i) => {
  const a = ((i + 0.5) * Math.PI) / 4;
  const p = (far: number, by: number): Pt => [x + Math.cos(a + by) * far * r * sx, Math.sin(a + by) * far * r];
  return [p(0.14, 0), p(0.62, -0.3), p(1, 0), p(0.62, 0.3)];
});

const PATTERNS: readonly ((l: number) => Drawn)[] = [
  /* a zigzag */
  (l) => { const a = wideOf(l, 0.3, 0.42); return { lines: twice(l, (x) => Array.from({ length: 7 }, (_, i): Pt => [x + (i % 2 ? a : -a), -1.02 + i * 0.34])) }; },
  /* three dots */
  (l) => ({ dots: [[0, -0.6, 0.23], [0, 0, 0.23], [0, 0.6, 0.23], ...(l > 0.8 ? ([[-l * 0.64, -0.3, 0.13], [-l * 0.64, 0.3, 0.13], [l * 0.64, -0.3, 0.13], [l * 0.64, 0.3, 0.13]] as const) : [])] }),
  /* a diamond */
  (l) => { const a = wideOf(l, 0.62, 0.78); return { shapes: [diamond(a, 0.8), [...diamond(a * 0.44, 0.35)].reverse(), ...(l > 1.05 ? [diamond(0.13, 0.17, -l * 0.76), diamond(0.13, 0.17, l * 0.76)] : [])] }; },
  /* two bars */
  (l) => { const x = wideOf(l, 0.34, 0.42); return { shapes: [box(-x, 0, 0.11, 1.05), box(x, 0, 0.11, 1.05)], ...(l > 1.05 ? { dots: [[0, -0.5, 0.1], [0, 0, 0.1], [0, 0.5, 0.1]] as const } : {}) }; },
  /* a cross */
  (l) => {
    const [xs, a] = l > 1.05 ? [[-l * 0.44, l * 0.44], l * 0.32] : [[0], wideOf(l, 0.5, 0.6)];
    /* thicker than a thread: by itself it is only two lines */
    const arm = (x: number, way: 1 | -1): Shape => [[x - a - 0.11, -0.66 * way], [x - a + 0.11, -0.66 * way], [x + a + 0.11, 0.66 * way], [x + a - 0.11, 0.66 * way]];
    return { shapes: xs.flatMap((x) => [arm(x, 1), [...arm(x, -1)].reverse()]) };
  },
  /* a wave */
  (l) => { const a = wideOf(l, 0.26, 0.34); return { lines: twice(l, (x) => Array.from({ length: 17 }, (_, i): Pt => [x + a * Math.sin((i / 16) * Math.PI * 3), -1.02 + (i / 16) * 2.04])) }; },
  /* three blocks */
  (l) => { const a = wideOf(l, 0.3, 0.5); const at = l > 1.05 ? [-l * 0.42, l * 0.42] : [0]; return { shapes: at.flatMap((x) => [-0.6, 0, 0.6].map((y) => box(x, y, Math.min(a, l * 0.3 + (at.length > 1 ? 0 : 1)), 0.17))) }; },
  /* a chevron, and another after it */
  (l) => { const a = wideOf(l, 0.34, 0.3); return { lines: [-l * 0.34, l * 0.34].map((x): Shape => [[x - a, -0.88], [x + a, 0], [x - a, 0.88]]) }; },
  /* a ladder */
  (l) => { const x = wideOf(l, 0.46, 0.55); return { lines: [[[-x, -1.02], [-x, 1.02]], [[x, -1.02], [x, 1.02]], ...[-0.66, -0.22, 0.22, 0.66].map((y): Shape => [[-x, y], [x, y]])] }; },
  /* rings */
  (l) => ({ rings: (l > 1.05 ? [-l * 0.42, l * 0.42] : [0]).flatMap((x) => [[x, -0.5, 0.29], [x, 0.5, 0.29]] as const) }),
  /* steps */
  (l) => { const a = wideOf(l, 0.5, 0.6); return { lines: twice(l, (x) => { const s = l > 1.05 ? a * 0.62 : a; return [[-1, -1.02], [-1, -0.6], [-0.5, -0.6], [-0.5, -0.2], [0, -0.2], [0, 0.2], [0.5, 0.2], [0.5, 0.6], [1, 0.6], [1, 1.02]].map(([u, v]): Pt => [x + u * s, v]); }) }; },
  /* leaves */
  (l) => { const a = wideOf(l, 0.52, 0.72); return { lines: [[[0, -1.02], [0, 1.02]]], shapes: [-0.72, -0.12, 0.48].flatMap((y) => { const one = leaf(0.02, y + 0.3, a, -0.36); return [one, flip(one)]; }) }; },
  /* stars */
  (l) => ({ shapes: l > 1.35 ? [...star(0.62, -l * 0.46, Math.min(1, l * 0.7)), ...star(0.62, l * 0.46, Math.min(1, l * 0.7))] : star(0.8, 0, Math.min(1, (l * 0.92) / 0.8)) }),
];
export const PATTERN_COUNT = PATTERNS.length;

const r1 = (v: number) => Math.round(v * 10) / 10;

/** The pattern of the nth four weeks, on a band so long on a tail so wide: what is filled of it, and what is a line. `on` is where a place on the band is on the page: so far along it, and so far across, a one being its edge. */
export function patterned(n: number, long: number, wide: number, on: (along: number, across: number) => Pt): { fill: string; thread: string } {
  const h = wide / 2;
  const l = long / wide;
  const { lines = [], shapes = [], dots = [], rings = [] } = PATTERNS[n % PATTERNS.length](l);
  const put = ([x, y]: Pt) => { const [a, b] = on(Math.min(long, Math.max(0, long / 2 + x * h)), y); return `${r1(a)} ${r1(b)}`; };
  const round = (x: number, y: number, r: number) => { const R = r1(r * h); const [a, b] = on(long / 2 + x * h, y); return `M${r1(a - R)} ${r1(b)}a${R} ${R} 0 1 0 ${r1(R * 2)} 0a${R} ${R} 0 1 0 ${r1(-R * 2)} 0`; };
  return {
    fill: shapes.map((s) => `M${s.map(put).join("L")}Z`).join("") + dots.map((d) => `${round(...d)}Z`).join(""),
    thread: lines.map((s) => `M${s.map(put).join("L")}`).join("") + rings.map((d) => round(...d)).join(""),
  };
}
