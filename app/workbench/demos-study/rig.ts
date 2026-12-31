/**
 * Demos, grown up: a study for /workbench/demos-study, and nothing the app draws.
 *
 * Three drawings of him to put beside the one in components/demos/rig.ts, which is as it was.
 * What is copied from that rig is how a limb, a tail and a shade are made, and his head as it
 * is today, because A keeps his face.
 *
 *   A   the build the mascot rules ask for (docs/brand/demos-room/duo/demos-mascot-rules.md), with today's face parts
 *   B   the same build with a graphic face: ink eyes under a lid, no belly, his coat down to the elbow, dark rings
 *   C   the tallest and the slimmest, in the dusk colours of the room (components/room/art), a paw on his hip
 *
 * One set of units for all three: his head is 200 tall, its crown at y 0, his middle at x 0.
 * Flat fills only. A form is its base, one shade and, on his head, one light, each a shape
 * with a hard edge. The only lines are the ones his face has today (A's mouth and lashes).
 */

export type Option = "A" | "B" | "C";
/** standing at ease, or the weekly boss: brows down, arms folded */
export type Stance = "calm" | "boss";
export interface Asked {
  crop?: "full" | "head";
  ink?: boolean;
  /** for a ruler and nobody else: his shape in one flat black, with no ears, arms or tail. His head alone, his body alone, the two together, or those and his legs. */
  bare?: "head" | "body" | "mass" | "stands";
}
export interface Drawn {
  /** the inside of an <svg> */
  svg: string;
  /** its viewBox: x, y, wide, tall. The floor is its bottom edge. */
  box: readonly [number, number, number, number];
}

type Pt = readonly [number, number];
type Tone = "coat" | "dark" | "cream" | "tear" | "buff";
type Tones = Record<Tone, string>;
interface Look { base: Tones; shade: Tones; light: Tones; ink: string; mouth: string }

/** how tall his head is, crown to chin, in every drawing here */
export const HEAD_TALL = 200;

/* ---------------------------------------------------------------- colours */

/*
 * A: today's colours but for the coat, which leaves the key's orange (#f5600a) for a rust.
 * B: three tones a colour (the marks under his eyes are his coat's own shade), and the cream only on his face.
 * C: the room's dusk: rust, a deep brown, the shirt's cream, and one shade that leans to the wall's violet, which
 *    is also the marks under his eyes; the brown and the cream have their own echo of it.
 * On the booth's ink the darkest tone is lifted, as the app lifts it (--demos-dark), to sit half way between the ground and the coat.
 */
const LOOKS: Record<Option, (ink: boolean) => Look> = {
  A: (ink) => ({
    base: { coat: "#C8502A", dark: ink ? "#86372A" : "#6E2518", cream: "#FFF3E3", tear: "#A8421F", buff: "#FBCFA2" },
    shade: { coat: "#A93F1E", dark: ink ? "#6A2A1E" : "#561A10", cream: "#F6DCC2", tear: "#8E3417", buff: "#EFB27C" },
    light: { coat: "#DC6B43", dark: ink ? "#86372A" : "#6E2518", cream: "#FFFFFF", tear: "#A8421F", buff: "#FBCFA2" },
    ink: "#2A1310", mouth: "#5E1711",
  }),
  B: (ink) => ({
    base: { coat: "#BF4C2A", dark: ink ? "#7E3327" : "#6A2418", cream: "#FFF3E3", tear: "#9E3B1F", buff: "#FFF3E3" },
    shade: { coat: "#9E3B1F", dark: ink ? "#62261C" : "#4F190F", cream: "#EDD6BC", tear: "#9E3B1F", buff: "#EDD6BC" },
    light: { coat: "#D5653F", dark: ink ? "#9A4433" : "#873323", cream: "#FFF3E3", tear: "#9E3B1F", buff: "#FFF3E3" },
    ink: "#201E1D", mouth: "#4A1712",
  }),
  C: (ink) => ({
    base: { coat: "#B5482A", dark: ink ? "#743024" : "#43201D", cream: "#F6EDDF", tear: "#8C3331", buff: "#F6EDDF" },
    shade: { coat: "#8C3331", dark: ink ? "#57222A" : "#2E151B", cream: "#E6D5CC", tear: "#8C3331", buff: "#E6D5CC" },
    light: { coat: "#C95B39", dark: ink ? "#8E4030" : "#5E2E26", cream: "#F6EDDF", tear: "#8C3331", buff: "#F6EDDF" },
    ink: "#24171A", mouth: "#3F1418",
  }),
};
/** the coat of each, for the page to say */
export const COAT: Record<Option, string> = { A: LOOKS.A(false).base.coat, B: LOOKS.B(false).base.coat, C: LOOKS.C(false).base.coat };

/* --------------------------------------- geometry (from components/demos/rig.ts) */

const r1 = (n: number) => Math.round(n * 10) / 10;
const xy = (p: Pt) => `${r1(p[0])} ${r1(p[1])}`;
const quad = (a: Pt, b: Pt, c: Pt, t: number): Pt => {
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]];
};
interface Tail { a: Pt; b: Pt; c: Pt; d: Pt }
const cubic = ({ a, b, c, d }: Tail, t: number): Pt => {
  const u = 1 - t;
  const at = (i: 0 | 1) => u ** 3 * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t ** 3 * d[i];
  return [at(0), at(1)];
};
/** The two edges of a stroke whose width changes along its length. */
function ribbon(at: (t: number) => Pt, width: (t: number) => number, n: number) {
  const L: Pt[] = [];
  const R: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = at(t);
    const q = at(Math.min(1, t + 0.002));
    const o = at(Math.max(0, t - 0.002));
    const dx = q[0] - o[0];
    const dy = q[1] - o[1];
    const m = Math.hypot(dx, dy) || 1;
    const w = width(t) / 2;
    L.push([p[0] - (dy / m) * w, p[1] + (dx / m) * w]);
    R.push([p[0] + (dy / m) * w, p[1] - (dx / m) * w]);
  }
  return { L, R };
}
/** A smooth curve through points, without its opening move when it continues a path. */
function curve(pts: Pt[], open = true): string {
  let d = open ? `M${xy(pts[0])}` : "";
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    d += `C${xy([p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6])} ${xy([p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6])} ${xy(p2)}`;
  }
  return d;
}
/** A limb: from a shoulder round an elbow to a paw, thick at one end and less at the other. */
function limb(s: Pt, e: Pt, p: Pt, w0: number, w1: number): string {
  const { L, R } = ribbon((t) => quad(s, e, p, t), (t) => w0 + (w1 - w0) * t, 10);
  const back = [...R].reverse();
  return `${curve(L)}A${w1 / 2} ${w1 / 2} 0 0 0 ${xy(back[0])}${curve(back, false)}A${w0 / 2} ${w0 / 2} 0 0 0 ${xy(L[0])}Z`;
}

/** A limb with a real bend in it, as one shape: straight to near the elbow, round it, and straight on. `r` is how far from the elbow the turn begins. */
function bent(s: Pt, e: Pt, p: Pt, w0: number, w1: number, r: number): string {
  const toward = (from: Pt, to: Pt, far: number): Pt => { const d = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1; const k = Math.min(1, far / d); return [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k]; };
  const [a, b] = [toward(e, s, r), toward(e, p, r)];
  const far = (m: Pt, n: Pt) => Math.hypot(n[0] - m[0], n[1] - m[1]);
  const [l1, lq, l2] = [far(s, a), (far(a, e) + far(e, b)) * 0.9, far(b, p)];
  const at = (t: number): Pt => {
    const x = t * (l1 + lq + l2);
    if (x <= l1) return toward(s, a, x);
    if (x <= l1 + lq) return quad(a, e, b, (x - l1) / lq);
    return toward(b, p, x - l1 - lq);
  };
  const { L, R } = ribbon(at, (t) => w0 + (w1 - w0) * t, 30);
  const back = [...R].reverse();
  return `${curve(L)}A${w1 / 2} ${w1 / 2} 0 0 0 ${xy(back[0])}${curve(back, false)}A${w0 / 2} ${w0 / 2} 0 0 0 ${xy(L[0])}Z`;
}
/** all of the page on the far side of an elbow: what a glove covers, from the crease of it on */
function beyond(s: Pt, e: Pt, p: Pt): string {
  const unit = (from: Pt, to: Pt): Pt => { const d = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1; return [(to[0] - from[0]) / d, (to[1] - from[1]) / d]; };
  const [u, v] = [unit(e, p), unit(e, s)];
  const m = Math.hypot(u[0] - v[0], u[1] - v[1]) || 1;
  const n: Pt = [(u[0] - v[0]) / m, (u[1] - v[1]) / m];
  const c = (along: number, out: number): Pt => [e[0] - n[1] * along + n[0] * out, e[1] + n[0] * along + n[1] * out];
  return `M${xy(c(-1500, 0))}L${xy(c(1500, 0))}L${xy(c(1500, 1500))}L${xy(c(-1500, 1500))}Z`;
}

/** everywhere, for what is cut out of it */
const ALL = "M-900-900H1500V1600H-900Z";
const ring = (cx: number, cy: number, rx: number, ry = rx) => `M${r1(cx - rx)} ${r1(cy)}a${r1(rx)} ${r1(ry)} 0 1 0 ${r1(rx * 2)} 0a${r1(rx)} ${r1(ry)} 0 1 0 ${r1(-rx * 2)} 0z`;
const mark = (d: string, fill: string, extra = "") => `<path d="${d}" fill="${fill}"${extra}/>`;
const oval = (cx: number, cy: number, rx: number, ry: number, fill: string, extra = "") => `<ellipse cx="${r1(cx)}" cy="${r1(cy)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="${fill}"${extra}/>`;
/** a shape with the same thing on the other side of him */
const both = (draw: (side: 1 | -1) => string) => draw(-1) + draw(1);

/* -------------------------------------------------- where a shade or a light falls */

/** all of a shape that it does not reach when it is moved: its far edge, a crescent */
const past = (d: string, by: Pt) => `<path d="${ALL}${d}" clip-rule="evenodd" transform="translate(${by[0]} ${by[1]})"/>`;
/** inside one big oval set down beside him, away from the light: an edge that bows into him and out again */
const lens = (cx: number, cy: number, rx: number, ry: number) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`;
/** everywhere but an oval: what is left of his head round the lit side of it */
const outside = (cx: number, cy: number, rx: number, ry: number) => `<path d="${ALL}${ring(cx, cy, rx, ry)}" clip-rule="evenodd"/>`;

/** The pen for one drawing: every clip it makes has a name of its own, so there may be any number of him on a page. */
function pen(uid: string, look: Look) {
  let n = 0;
  const id = () => `${uid}${(n++).toString(36)}`;
  const clip = (inner: string, at = "") => { const k = id(); return { k, def: `<clipPath id="${k}"${at ? ` transform="${at}"` : ""}>${inner}</clipPath>` }; };
  const within = (k: string, inner: string) => (inner ? `<g clip-path="url(#${k})">${inner}</g>` : "");

  /**
   * One form: its base, its marks, and the same again in shade wherever every one of `far` reaches
   * and in light wherever every one of `near` does. `at` puts all of it where it goes (his head, which tilts).
   */
  function form(d: string, tone: Tone, o: { far?: string | string[]; near?: string[]; marks?: (p: Tones) => string; at?: string } = {}): string {
    const { far = [], near = [], marks, at = "" } = o;
    const own = clip(`<path d="${d}"/>`, at);
    const shades = (typeof far === "string" ? [far] : far).map((inner) => clip(inner, at));
    const lights = near.map((inner) => clip(inner, at));
    const placed = (inner: string) => (at ? `<g transform="${at}">${inner}</g>` : inner);
    const inAll = (clips: { k: string }[], inner: string) => clips.reduceRight((drawn, c) => within(c.k, drawn), inner);
    const turned = (draw: (p: Tones) => string) => (shades.length ? inAll(shades, placed(draw(look.shade))) : "") + (lights.length ? inAll(lights, placed(draw(look.light))) : "");
    return (
      own.def + shades.map((c) => c.def).join("") + lights.map((l) => l.def).join("") +
      placed(mark(d, look.base[tone])) +
      within(own.k, turned((p) => mark(ALL, p[tone])) + (marks ? placed(marks(look.base)) + turned(marks) : ""))
    );
  }
  return { id, form };
}
type Pen = ReturnType<typeof pen>;

/* ------------------------------------------------------------- his face today (A) */

/*
 * His head as components/demos/rig.ts draws it, in that rig's own units (its middle at x 200,
 * its crown at y 46, its chin at y 272). Here it is set down a little narrower than it is there:
 * the rules ask for shoulders nearly as wide as his cheeks, and today's head is 1.4 wide to 1 tall.
 */
const NOW = {
  head: "M200 46 C278 46 332 92 339 158 C340 170 346 178 358 183 C351 193 343 197 335 198 C337 207 333 215 324 219 C304 252 256 272 200 272 C144 272 96 252 76 219 C67 215 63 207 65 198 C57 197 49 193 42 183 C54 178 60 170 61 158 C68 92 122 46 200 46Z",
  skull: "M200 46 C278 46 330 92 338 158 C346 236 262 290 200 290 C138 290 54 236 62 158 C70 92 122 46 200 46Z",
  ear: ["M80 122 C54 76 50 30 72 16 C94 4 142 28 164 64Z", "M320 122 C346 76 350 30 328 16 C306 4 258 28 236 64Z"],
  inside: ["M94 108 C80 76 76 48 88 41 C102 35 128 54 142 78Z", "M306 108 C320 76 324 48 312 41 C298 35 272 54 258 78Z"],
  tears: ["M122 170 C112 196 118 226 146 248 L172 250 C140 230 134 200 146 176Z", "M278 170 C288 196 282 226 254 248 L228 250 C260 230 266 200 254 176Z"],
  cheeks: ["M92 172 C70 184 66 222 90 242 C112 258 138 262 146 254 C122 232 114 200 122 176 C114 166 100 166 92 172Z", "M308 172 C330 184 334 222 310 242 C288 258 262 262 254 254 C278 232 286 200 278 176 C286 166 300 166 308 172Z"],
  muzzle: "M200 176 C234 176 262 198 262 228 C262 256 234 270 200 270 C166 270 138 256 138 228 C138 198 166 176 200 176Z",
  nose: "M176 196 Q200 187 224 196 Q227 211 207 222 Q200 226 193 222 Q173 211 176 196Z",
  /** the light never reaches the tuft on his far cheek: everywhere but there */
  near: "M-600-600H1000V120H300V300H1000V1200H-600Z",
};
const KY = HEAD_TALL / 226;
const KX = KY * 0.93;
/** from that rig's units to these */
const FROM_NOW = `scale(${r1(KX * 1000) / 1000} ${r1(KY * 1000) / 1000}) translate(-200 -46)`;
/** One of its paths in these units. Only M, L, C and Q, which is all his head is made of. */
const fromNow = (d: string) => d.replace(/([MLCQ])([^MLCQZ]*)/g, (_, c: string, nums: string) => c + (nums.match(/-?\d*\.?\d+/g) ?? []).map((v, i) => r1(i % 2 ? (Number(v) - 46) * KY : (Number(v) - 200) * KX)).join(" "));

interface Mien {
  /** each lid, ours left then right: how far down it is, 0 to 1 */
  lid: readonly [number, number];
  /** and how much lower its inner end is than its outer one */
  lean: readonly [number, number];
  /** each brow: how far up it is, and how far its inner end is turned down, in degrees */
  brow: readonly [readonly [number, number], readonly [number, number]];
  look: Pt;
  mouth: "even" | "wry";
  /** his head, in degrees */
  tilt: number;
}

interface Head {
  /** its outline, and how that is put on him */
  d: string;
  at: string;
  /** its shade and its light, in its own units: each is where all of these meet */
  far: string[];
  near: string[];
  /** behind it: his ears */
  ears: (p: Pen, look: Look) => string;
  marks: (p: Tones) => string;
  /** eyes, brows, nose and mouth, which no shade turns */
  face: (p: Pen, look: Look) => string;
}

/** A's head: every part of it as it is today, with the app's own numbers for a face that is at ease and one that means it (`neutral` and `focused` there). */
function headNow(stance: Stance, tilt: number): Head {
  const m = stance === "boss" ? { lid: 0.27, lidTilt: 5, browTilt: 8, brow: -5, look: [4, 4] as Pt, mouth: "M185 241 Q205 250 222 233" } : { lid: 0, lidTilt: 0, browTilt: 0, brow: 0, look: [4, 1] as Pt, mouth: "M179 236 Q190 249 200 238 Q210 249 221 236" };
  const EYES = 163;
  const eye = (pn: Pen, look: Look, x: number, side: 1 | -1) => {
    const [rx, ry] = [28, 32];
    const top = EYES - ry + ry * 2 * m.lid;
    const lean = m.lidTilt * side;
    const under = m.lid ? `M${x - 34} ${top - lean} Q${x} ${top + 7} ${x + 34} ${top + lean}V${EYES + 38}H${x - 34}Z` : `M${x - 34} ${EYES - 38}h68v76h-68Z`;
    const c = Math.min(0.98, Math.max(0, 1 - 2 * m.lid));
    const half = rx * Math.sqrt(1 - c * c);
    const [px, py] = [x + m.look[0], EYES + m.look[1]];
    const [u, e] = [pn.id(), pn.id()];
    return (
      `<clipPath id="${u}"><path d="${under}"/></clipPath><clipPath id="${e}"><ellipse cx="${x}" cy="${EYES}" rx="${rx}" ry="${ry}"/></clipPath>` +
      `<g clip-path="url(#${u})">${oval(x, EYES, rx, ry, "#fff")}<g clip-path="url(#${e})">${oval(px, py, rx * 0.72, ry * 0.77, look.ink)}<circle cx="${px - 7}" cy="${py - 10}" r="7.6" fill="#fff"/><circle cx="${px + 8}" cy="${py + 11}" r="3.4" fill="#958987"/></g></g>` +
      (m.lid ? `<path d="M${r1(x - half - 3)} ${r1(top - lean * 0.9)} Q${x} ${r1(top + 6)} ${r1(x + half + 3)} ${r1(top + lean * 0.9)}" fill="none" stroke="${look.ink}" stroke-width="7" stroke-linecap="round"/>` : "")
    );
  };
  return {
    d: NOW.head,
    at: `rotate(${tilt} 0 170) ${FROM_NOW}`,
    far: [past(NOW.skull, [-15, 0])],
    near: [past(NOW.skull, [7, 11]), `<path d="${NOW.near}"/>`],
    ears: (pn, look) => NOW.ear.map((d, i) => pn.form(d, "buff", { far: past(d, [-9, -4]) }) + mark(NOW.inside[i], look.base.dark)).join(""),
    marks: (p) => NOW.tears.map((d) => mark(d, p.tear)).join("") + NOW.cheeks.map((d) => mark(d, p.cream)).join("") + mark(NOW.muzzle, p.cream),
    face: (pn, look) =>
      `<g transform="translate(0 ${-m.brow})">${oval(137, 108, 25, 12, look.base.cream, ` transform="rotate(${15 + m.browTilt} 137 108)"`)}${oval(263, 108, 25, 12, look.base.cream, ` transform="rotate(${-15 - m.browTilt} 263 108)"`)}</g>` +
      eye(pn, look, 146, 1) + eye(pn, look, 254, -1) +
      mark(NOW.nose, look.ink) + oval(191, 201, 8, 3.6, "#9F9593") +
      `<path d="${m.mouth}" fill="none" stroke="${look.ink}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`,
  };
}

/* ----------------------------------------------------- a graphic face (B and C) */

interface Features {
  /** where an eye is, and half its width and height */
  eye: readonly [x: number, y: number, rx: number, ry: number];
  /** where a brow is, and half its width and height */
  brow: readonly [x: number, y: number, rx: number, ry: number];
  nose: string;
  /** how far down his mouth is, half its width, and how thick it is */
  mouth: readonly [y: number, half: number, thick: number];
}

/** Ink eyes with nothing round them, each under a lid of his own coat; cream brows that turn; a mouth that is a shape. */
function features(f: Features, m: Mien, look: Look, pn: Pen): string {
  const [ex, ey, rx, ry] = f.eye;
  const eye = (side: 1 | -1) => {
    const i = side < 0 ? 0 : 1;
    const x = ex * side + m.look[0];
    const y = ey + m.look[1];
    const cut = y - ry + ry * 2 * m.lid[i];
    /* our left eye's inner end is its right one */
    const lean = m.lean[i] * -side;
    const k = pn.id();
    const open = `M${r1(x - rx - 3)} ${r1(cut - lean)}Q${r1(x)} ${r1(cut - 2.5)} ${r1(x + rx + 3)} ${r1(cut + lean)}V${r1(y + ry + 3)}H${r1(x - rx - 3)}Z`;
    /* one catchlight, up and to the left of the middle, and under the lid wherever that is */
    const cy = Math.max(y - ry * 0.34, cut + rx * 0.4);
    return `<clipPath id="${k}"><path d="${open}"/></clipPath><g clip-path="url(#${k})">${oval(x, y, rx, ry, look.ink)}<circle cx="${r1(x - rx * 0.3)}" cy="${r1(cy)}" r="${r1(rx * 0.34)}" fill="#fff"/></g>`;
  };
  const [bx, by, bw, bh] = f.brow;
  const brow = (side: 1 | -1) => {
    const [up, turn] = m.brow[side < 0 ? 0 : 1];
    const [x, y] = [bx * side, by - up];
    return oval(x, y, bw, bh, look.base.cream, ` transform="rotate(${r1(turn * -side)} ${r1(x)} ${r1(y)})"`);
  };
  const [my, half, thick] = f.mouth;
  /* closed, and a shape: level with a lift at each end, or with one end up */
  const mouth = m.mouth === "wry"
    ? `M${r1(-half * 0.8)} ${my + 1}Q${r1(half * 0.25)} ${my + 6} ${half} ${my - 8}Q${r1(half * 0.45)} ${r1(my + 6 + thick * 1.7)} ${r1(-half * 0.8)} ${my + 1}Z`
    : `M${-half} ${my - 3}Q0 ${my + 7} ${half} ${my - 3}Q0 ${r1(my + 7 + thick * 2)} ${-half} ${my - 3}Z`;
  return both(brow) + both(eye) + mark(f.nose, look.ink) + mark(mouth, look.mouth);
}

/** B's head: today's outline, ears and cream, set down in these units, with the new face on it. */
const HEAD_B = fromNow(NOW.head);
const B_FACE: Features = { eye: [47, 104, 18, 21.5], brow: [52, 57, 22, 10.5], nose: fromNow(NOW.nose), mouth: [173, 24, 5.5] };
function headB(m: Mien): Head {
  return {
    d: HEAD_B,
    at: `rotate(${m.tilt} 0 170)`,
    far: [past(fromNow(NOW.skull), [-13, -1])],
    near: [outside(10, 118, 121, 108)],
    ears: (pn, look) => NOW.ear.map(fromNow).map((d, i) => {
      const [x, y] = [i ? 68 : -68, 36];
      const inner = (k: number, fill: string) => `<path d="${d}" fill="${fill}" transform="translate(${x} ${y}) scale(${k}) translate(${-x} ${-y})"/>`;
      return pn.form(d, "coat", { far: past(d, [-7, -4]) }) + inner(0.8, look.base.cream) + inner(0.57, look.base.dark);
    }).join(""),
    marks: (p) => NOW.tears.map((d) => mark(fromNow(d), p.tear)).join("") + NOW.cheeks.map((d) => mark(fromNow(d), p.cream)).join("") + mark(fromNow(NOW.muzzle), p.cream),
    face: (pn, look) => features(B_FACE, m, look, pn),
  };
}

/** C's head: narrower at the brow than at the cheek, one soft point on each side, and a chin that is the muzzle's own edge. */
const HEAD_C = "M0 0C50 0 92 22 104 66C108 84 108 100 110 112C112 120 120 126 130 128C126 138 116 146 106 149C94 172 66 192 38 199C24 202 12 203 0 203C-12 203 -24 202 -38 199C-66 192 -94 172 -106 149C-116 146 -126 138 -130 128C-120 126 -112 120 -110 112C-108 100 -108 84 -104 66C-92 22 -50 0 0 0Z";
const C_FACE: Features = { eye: [52, 100, 17, 20], brow: [57, 56, 21, 10], nose: "M-17 131Q0 125 17 131Q18 143 5 152Q0 155 -5 152Q-18 143 -17 131Z", mouth: [174, 22, 5] };
function headC(m: Mien): Head {
  const cheek = (s: 1 | -1) => `M${58 * s} 123C${68 * s} 113 ${86 * s} 112 ${96 * s} 121C${104 * s} 129 ${101 * s} 145 ${91 * s} 155C${82 * s} 165 ${68 * s} 175 ${55 * s} 181C${60 * s} 163 ${62 * s} 142 ${58 * s} 123Z`;
  const tear = (s: 1 | -1) => `M${41 * s} 118C${48 * s} 114 ${56 * s} 116 ${58 * s} 124C${63 * s} 146 ${60 * s} 168 ${49 * s} 184L${36 * s} 192C${48 * s} 172 ${50 * s} 148 ${41 * s} 118Z`;
  /* an ear stood up at nothing, then leant out and put on the side of his head: his coat behind, a cream rim, and dark to the root */
  const ear = (pn: Pen, look: Look, s: 1 | -1) => {
    const back = "M-47 24C-47 -30 -30 -70 0 -70C30 -70 47 -30 47 24Z";
    return `<g transform="translate(${73 * s} 38) rotate(${24 * s})">${pn.form(back, "coat", { far: past(back, [-6, -3]) })}${mark("M-37 24C-37 -26 -23 -60 0 -60C23 -60 37 -26 37 24Z", look.base.cream)}${mark("M-25 24C-25 -16 -16 -46 0 -46C16 -46 25 -16 25 24Z", look.base.dark)}</g>`;
  };
  return {
    d: HEAD_C,
    at: `rotate(${m.tilt} 0 172)`,
    /* down the side of his head as far as the point of his cheek, and never round under his jaw */
    far: [past(HEAD_C, [-13, -1]), `<path d="M-400-400H400V146H-400Z"/>`],
    near: [outside(10, 120, 122, 110)],
    ears: (pn, look) => ear(pn, look, -1) + ear(pn, look, 1),
    marks: (p) => both((s) => mark(tear(s), p.tear)) + both((s) => mark(cheek(s), p.cream)) + mark("M-48 166C-48 140 -30 122 0 122C30 122 48 140 48 166C48 188 30 200 0 200C-30 200 -48 188 -48 166Z", p.cream),
    face: (pn, look) => features(C_FACE, m, look, pn),
  };
}

/* ------------------------------------------------------------------ his body */

interface Arm { s: Pt; e: Pt; p: Pt; /** its paw is on something (his hip): flatter, and a little bigger */ rests?: boolean }
interface Leg { x: number; top: number; wide: number; toe: number; lean?: number }
interface Build {
  floor: number;
  torso: string;
  /** the oval his body's shade is cut from: its middle, and half its width and height */
  shade: readonly [number, number, number, number];
  legs: readonly [Leg, Leg];
  /** an arm: how thick at the shoulder and the wrist, and how big a paw */
  arm: readonly [number, number, number];
  /** at ease: ours left, then right */
  calm: readonly [Arm, Arm];
  /** folded: each one's shoulder, its elbow and its paw on the far side of him */
  boss: readonly [Arm, Arm];
  /** `club`: thicker towards its end, as it is today. Without it, thickest in the middle of its length. */
  tail: { t: Tail; wide: number; rings: readonly (readonly [number, number])[]; tip: number; ringed: Tone; knob: number; club?: boolean };
  belly: (p: Tones) => string;
  /** his limbs have a light on them too */
  lit: boolean;
  /** his coat goes down each arm to the elbow, and the dark begins there, like a glove */
  gloved: boolean;
}

/** A leg and its foot: a column down from under him and a round foot that points a little out. `toe` is how far past the leg it goes, and which way. */
function boot({ x, top, wide, toe, lean = 0 }: Leg, floor: number): string {
  const h = wide / 2;
  const a = h * 0.86;
  const tall = wide * 0.62;
  const out = Math.sign(toe);
  const tip = x + out * a + toe;
  /* down the outside to the instep, out along the top of the foot, round the toe, back along the sole to the heel, and up the inside */
  return (
    `M${r1(x - lean - out * h)} ${top}L${r1(x - lean + out * h)} ${top}` +
    `C${r1(x - lean + out * h)} ${r1(top + (floor - top) * 0.6)} ${r1(x + out * a)} ${r1(floor - tall - 30)} ${r1(x + out * a)} ${r1(floor - tall - 6)}` +
    `Q${r1(x + out * a)} ${r1(floor - tall)} ${r1(x + out * (a + 9))} ${r1(floor - tall)}` +
    `L${r1(tip - out * tall * 0.5)} ${r1(floor - tall)}A${r1(tall / 2)} ${r1(tall / 2)} 0 0 ${out > 0 ? 1 : 0} ${r1(tip - out * tall * 0.5)} ${floor}` +
    `L${r1(x - out * a + out * 12)} ${floor}Q${r1(x - out * a)} ${floor} ${r1(x - out * a)} ${floor - 12}` +
    `C${r1(x - out * a)} ${r1(floor - tall - 30)} ${r1(x - lean - out * h)} ${r1(top + (floor - top) * 0.6)} ${r1(x - lean - out * h)} ${top}Z`
  );
}

/** A tail: a round end, rings square to it, and that end dark. */
function tail(pn: Pen, { t, wide, rings, tip, ringed, knob, club }: Build["tail"]): string {
  const N = 60;
  const width = club
    ? (u: number) => wide * (0.55 + 0.456 * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.55) - (u > 0.86 ? (u - 0.86) * 0.8 : 0))
    : (u: number) => wide * (u < 0.6 ? 0.56 + 0.44 * Math.sin((u / 0.6) * Math.PI * 0.5) : 1 - 0.34 * ((u - 0.6) / 0.4) ** 2);
  const { L, R } = ribbon((u) => cubic(t, u), width, N);
  const back = [...R].reverse();
  const half = width(1) / 2;
  const outline = `${curve(L)}A${r1(half)} ${r1(half)} 0 0 0 ${xy(back[0])}${curve(back, false)}Z`;
  const band = (u0: number, u1: number, fill: string) => {
    const [i0, i1] = [Math.round(u0 * N), Math.round(u1 * N)];
    return `<path d="M${[...L.slice(i0, i1 + 1), ...R.slice(i0, i1 + 1).reverse()].map(xy).join("L")}Z" fill="${fill}"/>`;
  };
  const marks = (p: Tones) => rings.map(([u0, u1]) => band(u0, u1, p[ringed])).join("") + band(tip, 1, p.dark) + oval(t.d[0], t.d[1], half + knob, half + knob, p.dark);
  /* its shade is the under side of it: what it does not reach of itself moved up and to the left */
  return pn.form(outline, "coat", { far: past(outline, [-wide * 0.1, -wide * 0.13]), marks });
}

const BUILD_AB = (o: "A" | "B"): Build => ({
  floor: 480,
  torso: "M-70 116C-98 118 -112 132 -112 154C-112 230 -106 290 -98 322C-93 344 -76 358 -52 358C-34 358 -16 356 0 346C16 356 34 358 52 358C76 358 93 344 98 322C106 290 112 230 112 154C112 132 98 118 70 116Z",
  shade: [262, 250, 198, 180],
  legs: [{ x: -44, top: 332, wide: 54, toe: -28 }, { x: 52, top: 332, wide: 54, toe: 30, lean: 8 }],
  arm: [38, 27, 20],
  calm: [{ s: [-94, 170], e: [-116, 258], p: [-108, 338] }, { s: [94, 170], e: [128, 254], p: [94, 322] }],
  boss: [{ s: [-94, 170], e: [-114, 280], p: [64, 272] }, { s: [94, 170], e: [114, 278], p: [-76, 252] }],
  tail: o === "A"
    ? { t: { a: [50, 330], b: [110, 480], c: [296, 456], d: [250, 300] }, wide: 90, rings: [[0.19, 0.28], [0.355, 0.445], [0.52, 0.61], [0.685, 0.775]], tip: 0.855, ringed: "buff", knob: 4, club: true }
    : { t: { a: [50, 330], b: [112, 480], c: [304, 450], d: [262, 316] }, wide: 104, rings: [[0.2, 0.27], [0.355, 0.425], [0.51, 0.58], [0.665, 0.735]], tip: 0.83, ringed: "dark", knob: 0 },
  /* today's pale belly, on A; on B nothing is under his chin but his coat */
  belly: o === "A" ? (p) => oval(0, 272, 44, 54, p.cream) : () => "",
  lit: o === "B",
  gloved: o === "B",
});

/* C: his shoulders under his cheeks and narrower hips, his coat down to the elbow and over the top of each leg, his weight on the leg on our left and a paw on that hip */
const BUILD_C: Build = {
  floor: 520,
  torso: "M-58 128C-84 134 -100 158 -100 190C-100 246 -92 310 -86 340C-82 364 -68 380 -44 380C-28 380 -16 372 -6 356C4 372 16 380 32 380C56 380 68 364 72 340C80 310 100 246 100 190C100 158 84 134 58 128Z",
  shade: [304, 318, 238, 112],
  legs: [{ x: -42, top: 346, wide: 56, toe: -34 }, { x: 54, top: 346, wide: 56, toe: 36, lean: 20 }],
  arm: [44, 30, 21],
  calm: [{ s: [-86, 198], e: [-146, 262], p: [-88, 320], rests: true }, { s: [86, 198], e: [110, 274], p: [100, 348] }],
  boss: [{ s: [-88, 196], e: [-106, 288], p: [58, 284] }, { s: [88, 196], e: [106, 286], p: [-66, 262] }],
  tail: { t: { a: [44, 346], b: [104, 520], c: [300, 496], d: [268, 356] }, wide: 114, rings: [[0.2, 0.27], [0.355, 0.425], [0.51, 0.58], [0.665, 0.735]], tip: 0.83, ringed: "dark", knob: 0 },
  belly: () => "",
  lit: true,
  gloved: true,
};

/** how each of them holds his face, at ease and as the boss */
const MIEN: Record<"B" | "C", Record<Stance, Mien>> = {
  B: {
    calm: { lid: [0.14, 0.14], lean: [1.5, 1.5], brow: [[0, 9], [0, 9]], look: [2, 0], mouth: "even", tilt: 4 },
    boss: { lid: [0.34, 0.34], lean: [3.5, 3.5], brow: [[-8, 12], [-8, 12]], look: [1, 2], mouth: "wry", tilt: 0 },
  },
  C: {
    calm: { lid: [0.2, 0.12], lean: [2, 1], brow: [[-2, 8], [11, -5]], look: [2, 0], mouth: "wry", tilt: 4 },
    boss: { lid: [0.38, 0.38], lean: [3.5, 3.5], brow: [[-8, 12], [-8, 12]], look: [0, 2], mouth: "wry", tilt: 0 },
  },
};

/** how many of his own heads tall each stands, crown to sole */
export const HEADS: Record<Option, number> = { A: BUILD_AB("A").floor / HEAD_TALL, B: BUILD_AB("B").floor / HEAD_TALL, C: BUILD_C.floor / HEAD_TALL };

/** One of the three, standing or only his head. */
export function study(option: Option, stance: Stance, uid: string, { crop = "full", ink = false, bare }: Asked = {}): Drawn {
  const look = LOOKS[option](ink);
  const pn = pen(uid, look);
  const b = option === "C" ? BUILD_C : BUILD_AB(option);
  const head = option === "A" ? headNow(stance, stance === "boss" ? 0 : 3) : option === "B" ? headB(MIEN.B[stance]) : headC(MIEN.C[stance]);
  const hisHead = `<g transform="${head.at}">${head.ears(pn, look)}</g>` + pn.form(head.d, "coat", { far: head.far, near: head.near, marks: head.marks, at: head.at }) + `<g transform="${head.at}">${head.face(pn, look)}</g>`;
  if (crop === "head") return { svg: hisHead, box: [-146, -62, 292, 272] };
  /* as wide as he is with his tail and an elbow out, and no wider, so he stands in the middle of where he is put */
  const [left, right, top] = [option === "C" ? -176 : -150, 320, -62];
  if (bare) {
    const shape = (bare === "body" ? "" : `<path d="${head.d}" transform="${head.at}"/>`) + (bare === "head" ? "" : `<path d="${b.torso}"/>`) + (bare === "stands" ? b.legs.map((l) => `<path d="${boot(l, b.floor)}"/>`).join("") : "");
    return { svg: `<g fill="#000">${shape}</g>`, box: [left, top, right - left, b.floor - top] };
  }

  const lights = (d: string) => (b.lit ? [past(d, [5, 6])] : []);
  const dark = (d: string, by: Pt = [-7, -5]) => pn.form(d, "dark", { far: past(d, by), near: lights(d) });
  /* an arm: his coat to the elbow and dark from there where he is gloved, and dark all the way where he is not */
  const sleeve = (d: string, a: Arm, by: Pt = [-7, -5]) => (b.gloved ? pn.form(d, "coat", { far: past(d, by), near: lights(d), marks: (p) => mark(beyond(a.s, a.e, a.p), p.dark) }) : dark(d, by));
  const [w0, w1, paw] = b.arm;
  const mid = (m: Pt, n: Pt, by: Pt = [0, 0]): Pt => [(m[0] + n[0]) / 2 + by[0], (m[1] + n[1]) / 2 + by[1]];
  /* hanging, it is one easy curve; with a paw on his hip it has an elbow */
  const hangs = (a: Arm) => sleeve(a.rests ? bent(a.s, a.e, a.p, w0, w1, 34) : limb(a.s, a.e, a.p, w0, w1), a) + dark(ring(a.p[0], a.p[1], paw * (a.rests ? 1.1 : 1), paw * (a.rests ? 0.88 : 0.94)), [-5, -4]);
  /* folded: the arm on our left goes across him first and its paw is under the other one; then the arm on our right over it, its paw on his own arm */
  const upper = ({ s, e }: Arm) => (b.gloved ? pn.form(limb(s, mid(s, e, [Math.sign(s[0]) * 6, 0]), e, w0, w0 - 3), "coat", { far: past(limb(s, mid(s, e, [Math.sign(s[0]) * 6, 0]), e, w0, w0 - 3), [-7, -5]) }) : dark(limb(s, mid(s, e, [Math.sign(s[0]) * 6, 0]), e, w0, w0 - 3)));
  const fore = ({ e, p }: Arm) => dark(limb(e, mid(e, p, [0, 5]), p, w0 - 1, w1 + 5), [-4, -8]);
  const mitt = ({ p }: Arm) => dark(ring(p[0], p[1], paw * 1.04, paw * 0.9), [-4, -5]);
  const arms = stance === "boss" ? upper(b.boss[0]) + fore(b.boss[0]) + mitt(b.boss[0]) + upper(b.boss[1]) + fore(b.boss[1]) + mitt(b.boss[1]) : b.calm.map(hangs).join("");

  const svg =
    tail(pn, b.tail) +
    b.legs.map((l) => dark(boot(l, b.floor), [-6, -3])).join("") +
    pn.form(b.torso, "coat", { far: lens(...b.shade), marks: b.belly }) +
    arms +
    hisHead;
  return { svg, box: [left, top, right - left, b.floor - top] };
}
