/**
 * The days in a row, as his tail. A red panda's tail is striped, a streak is a
 * stripe, and to earn your stripes is to have done the thing: so every day in a
 * row adds one, and the tail gets longer until it has to go round him.
 *
 * The first four stripes are his own; the ones after them are the person's, and
 * they are the gold ones. So the number is on him, it can be counted, and when
 * a run ends he is not short of a tail: he has his own four, as he always did.
 *
 * One recipe, two ways for it to lie: `ROUND`, in the rig's own space, behind
 * him wherever he stands; and `side`, big, along the floor and up the edge of
 * the phone, on the screen that is about it (components/demos/BigTail.tsx).
 */

type Pt = readonly [number, number];
interface Way { pts: Pt[]; s: number[]; /** lay some more of it, when a tail is longer than what there is */ on?: (w: Way) => void }

interface Shape {
  way: Way;
  /** a stripe and the coat after it, and the stripe alone */
  pitch: number;
  stripe: number;
  /** before the first stripe, and past the last one */
  root: number;
  tip: number;
  wide: number;
  /** how far up and to the left the lit side lies */
  lift: number;
}

const OWN = 4;
/** past this many it goes round him instead of beside him */
export const COILED = 12;

const COAT = ["#C94C28", "#EC6438"] as const;
const BUFF = ["#EFB27C", "#FBCFA2"] as const;
const GOLD = ["#E89A00", "#FFC21A"] as const;
const DARK = ["var(--demos-dark-lo,#561A10)", "var(--demos-dark,#6E2518)"] as const;

/* ---------------------------------------------------- where it lies */

const push = (w: Way, p: Pt) => {
  const q = w.pts[w.pts.length - 1];
  w.s.push(q ? w.s[w.s.length - 1] + Math.hypot(p[0] - q[0], p[1] - q[1]) : 0);
  w.pts.push(p);
};
function longer(w: Way, length: number): void {
  while (w.on && w.s[w.s.length - 1] < length) w.on(w);
}

/** the middle of the coil, in the rig's space */
export const MIDDLE: Pt = [200, 226];
/** Out from behind his hip, up past his shoulder, over his head, and round again one tail's width further out. */
const round = (a: number): Pt => {
  const near = Math.min(1, a / 62);
  const r = 172 + 92 * (near * near * (3 - 2 * near)) + Math.max(0, (a - 62) / 360) * 84;
  const t = ((78 - a) * Math.PI) / 180;
  return [MIDDLE[0] + r * Math.cos(t), MIDDLE[1] + r * Math.sin(t)];
};
let turned = 0;
export const ROUND: Shape = {
  way: {
    pts: [round(0)],
    s: [0],
    on: (w) => {
      const [x, y] = w.pts[w.pts.length - 1];
      /* about seven units a step, whatever turn it is on */
      turned += 7 / ((Math.hypot(x - MIDDLE[0], y - MIDDLE[1]) * Math.PI) / 180);
      push(w, round(turned));
    },
  },
  pitch: 40, stripe: 21, root: 34, tip: 46, wide: 66, lift: 7,
};

/** From behind his hip, along the floor, up the right hand edge of the phone, and off the top of it. x is from the right edge, y from his feet, at his size there of 186. */
const SIDE: Pt[] = [[105, -30], [57, -90], [49, -170], [67, -252], [81, -334], [67, -416], [47, -492], [53, -572], [71, -650], [75, -736]];
/** The floor part is hung from him, however far from the edge he stands: how much of the way across, and y. */
const HIP: Pt[] = [[0, -58], [0.29, -38], [0.62, -15]];
/** `k` is his size against 186 and `cx` the middle of him; `sway` bends it, more the further along it is. */
export function side(w: number, feet: number, k: number, cx: number, sway = 0): Shape {
  const edge = w - SIDE[0][0] * k;
  const at = [...HIP.map(([f, y]): Pt => [cx + f * (edge - cx), feet + y * k]), ...SIDE.map(([x, y]): Pt => [w - x * k, feet + y * k])].map(([x, y], i): Pt => [x + sway * Math.max(0, i - 1) ** 2 * 0.5, y]);
  const way: Way = { pts: [], s: [] };
  for (let i = 0; i < at.length - 1; i++) {
    const [p0, p1, p2, p3] = [at[i - 1] ?? at[i], at[i], at[i + 1], at[i + 2] ?? at[i + 1]];
    for (let j = 0; j < 12; j++) {
      const t = j / 12;
      const c = (n: 0 | 1) => 0.5 * (2 * p1[n] + (p2[n] - p0[n]) * t + (2 * p0[n] - 5 * p1[n] + 4 * p2[n] - p3[n]) * t * t + (3 * p1[n] - p0[n] - 3 * p2[n] + p3[n]) * t * t * t);
      push(way, [c(0), c(1)]);
    }
  }
  way.on = (s) => { const [x, y] = s.pts[s.pts.length - 1]; push(s, [x, y - 8]); };
  return { way, pitch: 44 * k, stripe: 23 * k, root: 66 * k, tip: 62 * k, wide: 68 * k, lift: 7 * k };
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
function point(w: Way, s: number): Pt {
  const i = index(w, s);
  const f = (s - w.s[i - 1]) / (w.s[i] - w.s[i - 1] || 1);
  return [w.pts[i - 1][0] + (w.pts[i][0] - w.pts[i - 1][0]) * f, w.pts[i - 1][1] + (w.pts[i][1] - w.pts[i - 1][1]) * f];
}
/** half as wide as a tail is at a length of it: thin where it leaves him, and full by the third stripe */
const half = (s: Shape, at: number) => { const t = Math.min(1, at / (s.pitch * 2.8)); return (s.wide / 2) * (0.5 + 0.5 * t * t * (3 - 2 * t)); };
/** A length of it as a flat shape, cut square, or rounded off at the far end. */
function ribbon(s: Shape, from: number, to: number, round = false): string {
  const w = s.way;
  const at = [from];
  for (let i = index(w, from); i < w.s.length && w.s[i] < to - 2.5; i++) if (w.s[i] > from + 2.5) at.push(w.s[i]);
  at.push(to);
  const near: string[] = [];
  const far: string[] = [];
  for (const q of at) {
    const [x, y] = point(w, q);
    const [ax, ay] = point(w, Math.max(0, q - 2));
    const [bx, by] = point(w, q + 2);
    const m = Math.hypot(bx - ax, by - ay) || 1;
    const h = half(s, q) / m;
    near.push(`${r1(x + (by - ay) * h)} ${r1(y - (bx - ax) * h)}`);
    far.push(`${r1(x - (by - ay) * h)} ${r1(y + (bx - ax) * h)}`);
  }
  far.reverse();
  const h = r1(half(s, to));
  return `M${near.join("L")}${round ? `A${h} ${h} 0 0 1 ` : "L"}${far.join("L")}Z`;
}

type Piece = [key: string, d: string, paint: readonly [string, string]];
/** Every piece of a tail `days` long, which may be part of the way to `whole`, or a little past it. Keyed, so one already on the page can be moved. */
function pieces(s: Shape, days: number, whole: number, end = false): { all: Piece[]; outline: string } {
  const at = (i: number) => s.root + i * s.pitch;
  const to = at(OWN + days);
  longer(s.way, Math.max(to, at(OWN + whole)) + s.tip + 4);
  const cut = (a: number, b: number) => (b > a + 0.5 ? ribbon(s, a, b) : "");
  const last = OWN + Math.max(1, whole) - 1;
  const tip = to + s.tip - half(s, to);
  const still: Piece[] = end ? [] : [["root", cut(0, Math.min(at(last) + 1, to + 1)), COAT], ...Array.from({ length: last }, (_, i): Piece => [`s${i}`, cut(at(i), Math.min(at(i) + s.stripe, to)), i < OWN ? BUFF : GOLD])];
  return {
    all: [...still, ["coat", cut(at(last) - 1, to + 1), COAT], ["new", cut(at(last), Math.min(at(last) + s.stripe, to)), GOLD], ["tip", ribbon(s, to, tip, true), DARK]],
    outline: ribbon(s, 0, tip, true),
  };
}

/** The tail, as a group: all of it in shade, and then the same thing again a little up and to the left in the light, cut to its own outline. */
export function tailMarkup(s: Shape, days: number, uid: string): string {
  const { all, outline } = pieces(s, days, Math.ceil(days));
  const layer = (lit: 0 | 1) => all.map(([k, d, paint]) => `<path data-t="${k}" d="${d}" fill="${paint[lit]}"/>`).join("");
  return `<g class="d-tail${days > COILED ? " d-coil" : ""}"><clipPath id="${uid}tl"><path data-t="out" d="${outline}"/></clipPath>${layer(0)}<g clip-path="url(#${uid}tl)"><g transform="translate(${r1(-s.lift)} ${r1(-s.lift)})">${layer(1)}</g></g></g>`;
}

/** With none of it out: only its tip, at the root of it. */
export const NONE_OUT = -OWN;

/** Move a tail that is on the page: only its newest stripe and its tip, or, when all of it has bent or it is still coming out of him, all of it. */
export function moveTail(root: ParentNode, s: Shape, days: number, whole: number, everything = false): void {
  const { all, outline } = pieces(s, days, whole, !everything);
  for (const [k, d] of [...all, ["out", outline]] as [string, string][]) root.querySelectorAll(`[data-t="${k}"]`).forEach((p) => p.setAttribute("d", d));
}

/** Where the newest stripe is, and which way the tail is going there (degrees), for what happens round it. */
export function newest(s: Shape, days: number): [x: number, y: number, way: number] {
  const at = s.root + (OWN + Math.max(1, days) - 1) * s.pitch + s.stripe / 2;
  longer(s.way, at + s.tip);
  const [x, y] = point(s.way, at);
  const [ax, ay] = point(s.way, at - 3);
  const [bx, by] = point(s.way, at + 3);
  return [x, y, (Math.atan2(by - ay, bx - ax) * 180) / Math.PI];
}

/** How far from the middle of him it reaches when it goes round him, so a screen can step back far enough to show all of it. */
export function reach(days: number): number {
  const s = ROUND;
  const to = s.root + (OWN + days) * s.pitch + s.tip;
  longer(s.way, to);
  let far = 0;
  for (let i = 0; i < s.way.s.length && s.way.s[i] <= to; i++) far = Math.max(far, Math.hypot(s.way.pts[i][0] - MIDDLE[0], s.way.pts[i][1] - MIDDLE[1]));
  return far + s.wide / 2 + 6;
}

/** A new stripe comes out past where it will end, and settles: 0 to 1 and a little over. */
export const STRIPE_MS = 520;
export const comeOut = (p: number) => 1 + 2.6 * (p - 1) ** 3 + 1.6 * (p - 1) ** 2;
