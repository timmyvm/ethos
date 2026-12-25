/**
 * The days in a row, as his tail. A red panda's tail is striped, a streak is a
 * stripe, and to earn your stripes is to have done the thing: so every day in a
 * row adds one, and the tail gets longer until it has to go round him.
 *
 * The first four stripes are his own; the ones after them are the person's, and
 * they are the gold ones. So the number is on him, it can be counted, and when
 * a run ends he is not short of a tail: he has his own four, as he always did.
 *
 * One recipe, and three ways for it to lie. On the screen that is about it
 * (components/demos/BigTail.tsx) it is `side`, along the floor and up the edge of the
 * phone, and then `wound`, round him and on the floor with him. `ROUND` is in the rig's
 * own space, behind him wherever he stands.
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
/** past this many the gold is one dashed line and not a shape a stripe: nobody can tell, and a phone has nothing to do */
const MANY = 60;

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

/** Up to this many it goes round him once, with its end nearer his heel every day. After that it is thinner and goes round twice. */
const ONCE = 30;
/**
 * Round him, on the floor he stands on. Out from behind him to the right, up over his head
 * and down the other side, and the second time round further out by its own width. It is as
 * wide as the page and about as tall, and on a short phone it is flatter. The stripes close up
 * as there come to be more of them, and are more and more of it, so all of it is always there:
 * a year of it is a gold tail, as a full record is a gold record.
 *
 * `floor` is where he stands and `most` how much of a page there is over that. `turns` are the
 * places, along it, where it has been all the way round.
 */
export function wound(days: number, w: number, floor: number, most: number): { shape: Shape; cx: number; him: number; turns: number[] } {
  const once = days <= ONCE;
  const tall = Math.min(most, w - 8);
  const across = Math.min(w - 16, tall / 0.74);
  const k = Math.min(across / 377, tall / 300, 1.1);
  const wide = (once ? 56 : 42) * k;
  const out = once ? 0 : wide + 3 * k;
  const tip = wide * 0.92;
  /* where the end of it is, in turns. Never just behind his feet: that is where the newest of them would be. */
  const ends = once ? 0.8 + (0.1 * (days - COILED)) / (ONCE - COILED) : days < 100 ? 1.3 + (0.6 * (days - ONCE)) / (100 - ONCE) : 2.1;
  /* a little squarer than an ellipse, so there is some of it flat on the floor */
  const bend = (v: number) => Math.sign(v) * Math.abs(v) ** 0.9;
  let [a, b] = [across / 2, tall / 2];
  const at = (turn: number): Pt => [(a + out * turn) * bend(Math.sin(turn * 2 * Math.PI)), (b + out * turn) * bend(Math.cos(turn * 2 * Math.PI))];
  const STEP = 1 / 160;
  /* it goes out by `out` a turn, so each side of it is somewhere else: drawn once to see where, and then as big as fills the room */
  const box = { l: 0, r: 0, t: 0, b: 0 };
  for (let go = 0; go < 3; go++) {
    Object.assign(box, { l: 0, r: 0, t: 0, b: 0 });
    for (let turn = 0; turn <= ends + 0.02; turn += STEP) { const [x, y] = at(turn); box.l = Math.min(box.l, x); box.r = Math.max(box.r, x); box.t = Math.min(box.t, y); box.b = Math.max(box.b, y); }
    if (go < 2) { a += (across - wide - box.r + box.l) / 2; b += (tall - wide - box.b + box.t) / 2; }
  }
  const [cx, cy] = [(w - across) / 2 + wide / 2 - box.l, floor - wide / 2 - box.b];
  const way: Way = { pts: [], s: [] };
  let n = -2;
  const lay = (to: number) => { for (; n * STEP <= to; n++) { const [x, y] = at(n * STEP); push(way, [cx + x, cy + y]); } };
  lay(ends);
  const end = way.s[way.s.length - 1];
  const turns = [1, 2].filter((x) => x <= ends).map((x) => way.s[2 + x / STEP]);
  way.on = () => lay(n * STEP);
  const root = wide;
  const pitch = (end - root) / (OWN + days);
  const gold = 0.523 + 0.36 * Math.min(1, Math.max(0, (13 - pitch) / 10.5));
  return { shape: { way, pitch, stripe: pitch * gold, root, tip, wide, lift: wide * 0.1 }, cx, him: 200 * k, turns };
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

/** The middle of a length of it, as a line. */
function middle(w: Way, from: number, to: number): string {
  if (to <= from + 0.5) return "";
  const at: Pt[] = [point(w, from)];
  for (let i = index(w, from); i < w.s.length && w.s[i] < to; i++) if (w.s[i] > from) at.push(w.pts[i]);
  at.push(point(w, to));
  return `M${at.map(([x, y]) => `${r1(x)} ${r1(y)}`).join("L")}`;
}

/** A shape, or, where there is a `dash`, a line as wide as the tail. */
type Piece = [key: string, d: string, paint: readonly [string, string], dash?: string];
/** Every piece of a tail `days` long, which may be part of the way to `whole`, or a little past it. Keyed, so one already on the page can be moved. */
function pieces(s: Shape, days: number, whole: number, end = false): { all: Piece[]; outline: string } {
  const at = (i: number) => s.root + i * s.pitch;
  const to = at(OWN + days);
  longer(s.way, Math.max(to, at(OWN + whole)) + s.tip + 4);
  const cut = (a: number, b: number) => (b > a + 0.5 ? ribbon(s, a, b) : "");
  const last = OWN + Math.max(1, whole) - 1;
  const tip = to + s.tip - half(s, to);
  const many = whole > MANY;
  const still: Piece[] = end ? [] : [
    ["root", cut(0, Math.min(at(last) + 1, to + 1)), COAT],
    ...Array.from({ length: many ? OWN : last }, (_, i): Piece => [`s${i}`, cut(at(i), Math.min(at(i) + s.stripe, to)), i < OWN ? BUFF : GOLD]),
    ...(many ? [["gold", middle(s.way, at(OWN), Math.min(at(last) - (s.pitch - s.stripe) / 2, to)), GOLD, `${s.stripe.toFixed(3)} ${(s.pitch - s.stripe).toFixed(3)}`] as Piece] : []),
  ];
  return {
    all: [...still, ["coat", cut(at(last) - 1, to + 1), COAT], ["new", cut(at(last), Math.min(at(last) + s.stripe, to)), GOLD], ["tip", ribbon(s, to, tip, true), DARK]],
    outline: ribbon(s, 0, tip, true),
  };
}

/** The tail, as a group: all of it in shade, and then the same thing again a little up and to the left in the light, cut to its own outline. */
export function tailMarkup(s: Shape, days: number, uid: string): string {
  const { all, outline } = pieces(s, days, Math.ceil(days));
  const layer = (lit: 0 | 1) => all.map(([k, d, paint, dash]) => `<path data-t="${k}" d="${d}" ${dash ? `fill="none" stroke="${paint[lit]}" stroke-width="${r1(s.wide)}" stroke-dasharray="${dash}"` : `fill="${paint[lit]}"`}/>`).join("");
  return `<g class="d-tail${days > COILED ? " d-coil" : ""}"><clipPath id="${uid}tl"><path data-t="out" d="${outline}"/></clipPath>${layer(0)}<g clip-path="url(#${uid}tl)"><g transform="translate(${r1(-s.lift)} ${r1(-s.lift)})">${layer(1)}</g></g></g>`;
}

/** With none of it out: only its tip, at the root of it. */
export const NONE_OUT = -OWN;

/** Move a tail that is on the page: only its newest stripe and its tip, or, when all of it has bent or it is still coming out of him, all of it. */
export function moveTail(root: ParentNode, s: Shape, days: number, whole: number, everything = false): void {
  const { all, outline } = pieces(s, days, whole, !everything);
  for (const [k, d] of [...all, ["out", outline]] as [string, string][]) root.querySelectorAll(`[data-t="${k}"]`).forEach((p) => p.setAttribute("d", d));
}

/**
 * A tail that is on the page, on its way out of him: only as much of it as is out, with its
 * tip at the end of that. A stripe is there once all of it is, so only a few shapes are cut
 * again each time, however many of them there are.
 */
export function runTail(root: ParentNode, s: Shape, days: number, whole: number): void {
  const to = s.root + (OWN + days) * s.pitch;
  moveTail(root, s, days, whole);
  for (const p of root.querySelectorAll<SVGPathElement>("[data-t]")) {
    const key = p.dataset.t ?? "";
    if (key === "root") p.setAttribute("d", to > 0.5 ? ribbon(s, 0, Math.min(to + 1, s.root + (OWN + whole - 1) * s.pitch + 1)) : "");
    else if (key === "gold") p.setAttribute("d", middle(s.way, s.root + OWN * s.pitch, Math.min(to, s.root + (OWN + whole - 1) * s.pitch - (s.pitch - s.stripe) / 2)));
    else if (/^s\d/.test(key)) { const out = s.root + Number(key.slice(1)) * s.pitch + s.stripe <= to; if ((p.style.display !== "none") !== out) p.style.display = out ? "" : "none"; }
  }
}
/** How far along it the end of so many days is, before its tip. */
export const lengthOf = (s: Shape, days: number): number => s.root + (OWN + days) * s.pitch;
/** The very end of it, and where the nth stripe is, with which way is the inside of the bend there. */
export const endOf = (s: Shape, days: number): Pt => { const to = lengthOf(s, days) + s.tip / 2; longer(s.way, to + 2); return point(s.way, Math.max(0, to)); };
export function beside(s: Shape, day: number, by: number): Pt {
  const [x, y, way] = newest(s, day);
  const a = (way * Math.PI) / 180;
  return [x + Math.sin(a) * (s.wide / 2 + by), y - Math.cos(a) * (s.wide / 2 + by)];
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

/** A new stripe comes out past where it will end, and settles: 0 to 1 and a little over. */
export const STRIPE_MS = 520;
export const comeOut = (p: number) => 1 + 2.6 * (p - 1) ** 3 + 1.6 * (p - 1) ** 2;
