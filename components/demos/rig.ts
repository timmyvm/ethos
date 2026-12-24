/**
 * Demos, drawn in code: one flat vector rig, every pose the same parts moved.
 *
 * The character is the red panda Timothy kept (#555), redrawn flat with two
 * layers of light (#843: "Duolingo style buddy, 2 but 3d layers"): a base
 * colour per form, one shade on the side away from the light and, on the head,
 * one light on the side facing it. No outline, no gradient, no texture.
 *
 * `demosSvg(pose, uid)` returns the inside of an <svg viewBox={VIEW_BOX}>.
 * It is a string on purpose: it renders the same on the server, costs React
 * nothing, and the moving is CSS on the named groups (demos.css): d-tail,
 * d-body, d-arm-l, d-arm-r, d-head, d-ear-l, d-ear-r, d-brows, d-eye, d-pupil,
 * and one group per mouth shape, so talking is one attribute changing.
 */

import { ROUND, tailMarkup } from "./tail";

const VIEW_BOX = "-8 0 420 450";
/** how much of him is drawn: all of him, his head and shoulders in a round coin, or his head with nothing cut off under it */
export type DemosCrop = "full" | "bust" | "head";
const HEAD_BOX = "28 -8 344 300";
const BUST_BOX = "22 0 356 356";

type Pt = readonly [number, number];
type Tone = "coat" | "dark" | "cream" | "tear" | "buff";
type Palette = Record<Tone, string>;

/** Base, shade and light, each tone a custom property so a dark ground can lift the darkest one. */
/* Buff is cream for the parts that stand against the page: his ears and the rings of his tail. Cream on white is no edge at all. */
const BASE: Palette = { coat: "#EC6438", dark: "var(--demos-dark,#6E2518)", cream: "#FFF3E3", tear: "#C64828", buff: "#FBCFA2" };
const SHADE: Palette = { coat: "#D04E28", dark: "var(--demos-dark-lo,#561A10)", cream: "#F6DCC2", tear: "#AB3A1F", buff: "#EFB27C" };
const LIGHT: Palette = { coat: "#F57F55", dark: BASE.dark, cream: "#FFFFFF", tear: BASE.tear, buff: BASE.buff };
const INK = "#2A1310";
/** the line round him on a colour that is nearly his own */
const LINE = BASE.cream;
const MOUTH_IN = "#5E1711";
const TONGUE = "#FF8D7C";

type MouthName = "smile" | "smirk" | "open" | "o" | "flat";

interface Arm {
  /** shoulder, elbow, paw */
  s: Pt;
  e: Pt;
  p: Pt;
  /** the paw faces us, pads showing */
  palm?: boolean;
  /** bent up in front of him: the upper arm stays behind his body, the forearm and the paw come forward */
  fold?: boolean;
  /** which way his fingers run, in degrees, on a paw that holds something or leans on it */
  grip?: number;
}
interface Tail {
  a: Pt;
  b: Pt;
  c: Pt;
  d: Pt;
}
interface PoseSpec {
  tail?: Tail;
  /** curled up on the floor with his tail for a pillow, in place of standing */
  curled?: boolean;
  arms?: { l?: Arm; r?: Arm };
  /** arms that pass in front of the head (a mic, a paw on the chin) */
  late?: { l?: Arm; r?: Arm; under?: string; over?: string };
  /** what the right paw holds */
  over?: string;
  /** worn on the head, tilting with it */
  crown?: string;
  head?: number;
  ears?: number;
  brow?: number;
  browTilt?: number;
  look?: Pt;
  lid?: number;
  lidTilt?: number;
  cheek?: number;
  eyes?: "open" | "happy" | "shut";
  mouth?: MouthName;
  /** what a round coin shows of this one, where a paw or a prop would be cut off by the usual one */
  bust?: string;
}

const REST: { l: Arm; r: Arm } = {
  l: { s: [150, 288], e: [108, 322], p: [126, 362] },
  r: { s: [250, 288], e: [292, 322], p: [274, 362] },
};
const TAIL_UP: Tail = { a: [240, 384], b: [330, 404], c: [394, 340], d: [352, 262] };
const TAIL_LOW: Tail = { a: [236, 392], b: [334, 414], c: [406, 376], d: [370, 302] };
/** round in front of him, where he has put his head down on it */
const TAIL_PILLOW: Tail = { a: [396, 372], b: [372, 412], c: [250, 392], d: [94, 396] };

/* ------------------------------------------------------------------ props */

/** the counter's window, with a number in it */
const reads = (n: number, name = "") => `<rect x="236" y="303" width="50" height="42" rx="9" fill="#fff"/><text${name} x="261" y="337.5" text-anchor="middle" style="font:800 37px var(--font-lexend),system-ui,sans-serif" fill="#3a3633">${n}</text>`;
const NOUGHT = reads(0, ` class="d-count"`);
/** a tally counter: a window with the count in it, and a thumb on the plunger. One click for each thing he counts. */
const COUNTER = `<g transform="translate(8 -22) rotate(-9 262 320)"><g class="d-plunge"><rect x="249" y="272" width="26" height="24" rx="7" fill="#FFC53D"/><rect x="266" y="272" width="9" height="24" rx="4" fill="#E09E00"/></g><rect x="222" y="288" width="80" height="72" rx="22" fill="#2B66FF"/><path d="M284 288h-4a22 22 0 0 1 22 22v28a22 22 0 0 1-22 22h-6a22 22 0 0 0 22-22v-28a22 22 0 0 0-12-19.6z" fill="#1C49C4"/>${NOUGHT}</g><ellipse cx="250" cy="346" rx="15" ry="12" fill="${BASE.dark}" transform="rotate(-28 250 346)"/>`;
const MIC = `<g transform="translate(286 306) rotate(-40) scale(1.18) translate(-232 -332)"><rect x="224" y="286" width="16" height="66" rx="8" fill="#3B4653"/><rect x="214" y="246" width="36" height="46" rx="18" fill="#8894A3"/><path d="M214 262h36M214 274h36" stroke="#6D7988" stroke-width="4"/><rect x="211" y="284" width="42" height="9" rx="4.5" fill="#FFC53D"/></g>`;
/** a stopwatch, round and blue like everything he is lent: a crown to start it, and one hand with the time it has eaten behind it */
const WATCH = `<g transform="translate(313 272) rotate(9)"><rect x="-11" y="-75" width="22" height="24" rx="7" fill="#FFC53D"/><path d="M3-75h1a7 7 0 0 1 7 7v17H3z" fill="#E09E00"/><rect x="-8" y="-70" width="16" height="20" rx="6" fill="#1C49C4" transform="rotate(42)"/><circle r="55" fill="#2B66FF"/><path d="M22-50.4A55 55 0 1 1-28 47.3 55 55 0 0 0 22-50.4z" fill="#1C49C4"/><circle r="39" fill="#fff"/><g class="d-hand"><path d="M0 0V-32A32 32 0 0 1 30.4 9.9Z" fill="#B4CAFF"/><path d="M0 0 21.9 7.1" stroke="#2A1310" stroke-width="8.5" stroke-linecap="round"/></g><path d="M0-32v6M32 0h-6M0 32v-6M-32 0h6" stroke="#8FA6D9" stroke-width="5" stroke-linecap="round"/><circle r="7" fill="#2A1310"/></g>`;
const PHONES = `<path d="M70 150 C60 10 340 10 330 150" fill="none" stroke="#2B66FF" stroke-width="17" stroke-linecap="round"/><path d="M84 96 C108 26 292 26 316 96" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="5" stroke-linecap="round"/><rect x="38" y="118" width="46" height="84" rx="22" fill="#1C49C4"/><rect x="48" y="118" width="36" height="84" rx="18" fill="#2B66FF"/><rect x="316" y="118" width="46" height="84" rx="22" fill="#1C49C4"/><rect x="316" y="118" width="36" height="84" rx="18" fill="#2B66FF"/>`;
const HAT = `<path d="M112 86 C112 6 288 6 288 86Z" fill="#FFC21A"/><path d="M232 30 C266 38 288 60 288 86 H262 C262 62 252 42 232 30Z" fill="#E09E00"/><path d="M184 20 q0 -8 8 -8 h16 q8 0 8 8 v58 h-32z" fill="#FFD75E"/><path d="M92 80 h216 q14 0 14 11 q0 11 -14 11 H92 q-14 0 -14 -11 q0 -11 14 -11z" fill="#FFC21A"/><path d="M78 91 h244 q0 11 -14 11 H92 q-14 0 -14 -11z" fill="#E09E00"/>`;
const CONE = `<g transform="translate(20 340)"><path d="M34 6 q6 -8 12 0 l20 74 H14z" fill="#2B66FF"/><path d="M27 32 h26 l5 18 H22z" fill="#fff"/><path d="M46 6 l20 74 H50 L40 2 q4 0 6 4z" fill="#1C49C4"/><path d="M44 32 h9 l5 18 H48z" fill="#D9E4FF"/><rect x="0" y="78" width="80" height="14" rx="7" fill="#2B66FF"/><path d="M0 87 h80 q-1 5 -7 5 H7 q-6 0 -7 -5z" fill="#1C49C4"/></g>`;
const ZZZ = `<g class="d-zzz" fill="none" stroke="#8FA9E3" stroke-linecap="round" stroke-linejoin="round"><path d="M304 186h18l-18 23h18" stroke-width="7.5"/><path d="M338 136h25l-25 32h25" stroke-width="9"/></g>`;

/* ------------------------------------------------------------------ poses */

const POSES = {
  /** at ease, looking a little to his left, where the bubble is */
  neutral: { look: [4, 1] },
  hello: {
    bust: "8 -8 384 384",
    tail: TAIL_LOW, mouth: "open", head: -4, brow: 6, look: [5, 0],
    arms: { l: REST.l, r: { s: [252, 290], e: [322, 302], p: [352, 226], palm: true } },
  },
  /** counting: headphones on, eyes open, the counter in his paw. He clicks it once for every answer, and for every um. */
  count: { bust: "10 -6 380 380", look: [7, 2], crown: PHONES, brow: 4, over: COUNTER, arms: { l: REST.l, r: { s: [256, 290], e: [308, 330], p: [264, 344] } } },
  celebrate: {
    bust: "-2 -30 404 404", tail: TAIL_LOW, eyes: "happy", mouth: "open", brow: 9, ears: 4,
    arms: { l: { s: [148, 296], e: [52, 282], p: [28, 150], palm: true }, r: { s: [252, 296], e: [348, 282], p: [372, 150], palm: true } },
  },
  /** saying something: his mouth open and a paw out, palm up, with it on it. It is the paw his tail is not behind, so there is nothing behind it at any size. */
  speak: {
    bust: "4 -10 392 392", mouth: "open", head: -3, brow: 7, look: [3, 1],
    arms: { l: { s: [148, 290], e: [80, 344], p: [50, 284], palm: true }, r: REST.r },
  },
  /** on the clock: a stopwatch held up by his cheek, and one eye on it */
  clock: {
    bust: "18 -8 384 384", mouth: "smirk", head: 4, brow: 6, browTilt: -3, look: [9, 7], arms: { l: REST.l },
    late: { under: WATCH, r: { s: [250, 290], e: [318, 372], p: [320, 330], fold: true, grip: 74 } },
  },
  /** headphones on, eyes shut: he is listening */
  listen: { eyes: "shut", head: 4, brow: 5, crown: PHONES, arms: REST },
  mic: {
    mouth: "open", head: -3, look: [3, 0], brow: 5, arms: { l: REST.l },
    late: { under: MIC, r: { s: [250, 290], e: [306, 356], p: [292, 300], fold: true, grip: 38 } },
  },
  think: {
    look: [8, -10], mouth: "smirk", brow: 8, browTilt: -5, head: 3, arms: { l: REST.l },
    late: { r: { s: [250, 290], e: [292, 360], p: [232, 286], fold: true, grip: 52 } },
  },
  /** the boss, Hostile Q&A: he means it */
  focused: { lid: 0.27, lidTilt: 5, browTilt: 8, brow: -5, mouth: "smirk", look: [4, 4] },
  proud: { cheek: 0.55, brow: 4 },
  /** looking down at his own tail, waiting for it to do something */
  peek: { look: [11, 10], head: 5, brow: 3, mouth: "flat" },
  /** it did */
  pleased: { eyes: "happy", mouth: "open", brow: 9, ears: 3 },
  /** hard hat on, watching the cone: something is being made */
  build: { crown: HAT, brow: -16, look: [-6, 6], arms: REST, late: { over: CONE } },
  /** nothing here, so he has curled up: his head on his own tail */
  asleep: { bust: "-26 128 330 330", curled: true, eyes: "shut", mouth: "smirk", brow: -6, head: -5, ears: 9, late: { over: ZZZ } },
} satisfies Record<string, PoseSpec>;

export type DemosPose = keyof typeof POSES;
export const DEMOS_POSES = Object.keys(POSES) as DemosPose[];

/** The viewBox for a pose and a crop. */
export function cropBox(name: DemosPose, crop: DemosCrop = "full"): string {
  const { bust = BUST_BOX }: PoseSpec = POSES[name];
  return crop === "full" ? VIEW_BOX : crop === "head" ? HEAD_BOX : bust;
}

/* --------------------------------------------------------------- geometry */

const r1 = (n: number) => Math.round(n * 10) / 10;
const xy = (p: Pt) => `${r1(p[0])} ${r1(p[1])}`;
const quad = (a: Pt, b: Pt, c: Pt, t: number): Pt => {
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]];
};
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

/** A smooth curve through points (Catmull-Rom as beziers), without its opening move when it continues a path. */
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

function limb(s: Pt, e: Pt, p: Pt, w0: number, w1: number): string {
  const { L, R } = ribbon((t) => quad(s, e, p, t), (t) => w0 + (w1 - w0) * t, 14);
  const back = [...R].reverse();
  return `${curve(L)}A${w1 / 2} ${w1 / 2} 0 0 0 ${xy(back[0])}${curve(back, false)}A${w0 / 2} ${w0 / 2} 0 0 0 ${xy(L[0])}Z`;
}

/* ------------------------------------------------------------------ parts */

const HEAD =
  "M200 46 C278 46 332 92 339 158 C340 170 346 178 358 183 C351 193 343 197 335 198 C337 207 333 215 324 219 C304 252 256 272 200 272 C144 272 96 252 76 219 C67 215 63 207 65 198 C57 197 49 193 42 183 C54 178 60 170 61 158 C68 92 122 46 200 46Z";
/** the head without its tufts: what the light falls on */
const SKULL = "M200 46 C278 46 330 92 338 158 C346 236 262 290 200 290 C138 290 54 236 62 158 C70 92 122 46 200 46Z";
const BODY = "M150 254 C138 292 134 330 138 360 C143 398 257 398 262 360 C266 330 262 292 250 254 C238 232 162 232 150 254Z";
/** curled up: his back, and the thigh in front of it */
const LOAF = "M92 430 C74 330 150 236 284 232 C394 230 442 318 438 386 C436 416 420 430 398 430Z";
const THIGH = "M300 430 C276 372 316 316 372 318 C420 320 442 360 438 396 C434 422 420 430 398 430Z";
const LEG_L = "M142 364 h50 v40 q0 26 -20 26 h-34 q-18 0 -18 -14 q0 -12 20 -16z";
const LEG_R = "M258 364 h-50 v40 q0 26 20 26 h34 q18 0 18 -14 q0 -12 -20 -16z";
const EAR_L = "M80 122 C54 76 50 30 72 16 C94 4 142 28 164 64Z";
const EAR_R = "M320 122 C346 76 350 30 328 16 C306 4 258 28 236 64Z";
/** everywhere, for what is cut out of it */
const ALL = "M-600-600H1000V1200H-600Z";

const mark = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;
const oval = (cx: number, cy: number, rx: number, ry: number, fill: string, extra = "") =>
  `<ellipse cx="${r1(cx)}" cy="${r1(cy)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="${fill}"${extra}/>`;

/** The marks down his cheeks run into the muzzle, never past it. With his eyes shut they start lower, clear of the lash line. */
const TEARS = {
  open: ["M122 170 C112 196 118 226 146 248 L172 250 C140 230 134 200 146 176Z", "M278 170 C288 196 282 226 254 248 L228 250 C260 230 266 200 254 176Z"],
  shut: ["M126 184 C118 204 118 226 146 248 L172 250 C140 230 136 212 146 190 C142 180 130 178 126 184Z", "M274 184 C282 204 282 226 254 248 L228 250 C260 230 264 212 254 190 C258 180 270 178 274 184Z"],
};
const faceMarks = (tears: string[]) => (p: Palette) =>
  tears.map((d) => mark(d, p.tear)).join("") +
  mark("M92 172 C70 184 66 222 90 242 C112 258 138 262 146 254 C122 232 114 200 122 176 C114 166 100 166 92 172Z", p.cream) +
  mark("M308 172 C330 184 334 222 310 242 C288 258 262 262 254 254 C278 232 286 200 278 176 C286 166 300 166 308 172Z", p.cream) +
  mark("M200 176 C234 176 262 198 262 228 C262 256 234 270 200 270 C166 270 138 256 138 228 C138 198 166 176 200 176Z", p.cream);
/** the light comes from his right, so it never reaches the tuft on his far cheek: everywhere but there */
const NEAR = "M-600-600H1000V120H300V300H1000V1200H-600Z";

const MOUTHS: Record<MouthName, (id: string) => string> = {
  smile: () => `<path d="M179 236 Q190 249 200 238 Q210 249 221 236" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`,
  smirk: () => `<path d="M185 241 Q205 250 222 233" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`,
  flat: () => `<path d="M186 242H214" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`,
  o: () => oval(200, 248, 11, 13, MOUTH_IN),
  open: (id) => {
    const d = "M174 233 Q200 241 226 233 Q224 267 200 267 Q176 267 174 233Z";
    return `<clipPath id="${id}mo"><path d="${d}"/></clipPath>${mark(d, MOUTH_IN)}<g clip-path="url(#${id}mo)">${oval(200, 267, 17, 12, TONGUE)}</g>`;
  },
};

/* --------------------------------------------------------------- the rig */

/** how much smaller he is drawn curled up */
const CURL = 0.88;

/** What of him moves on its own: his tail, what he stands on, the rest of him, and what is beside him. Each is a drawing of its own so that a phone can move it without painting it again (Demos.tsx). */
interface DemosLayers { back: string; legs: string; up: string; over: string }

/** `days`: the days in a row, worn as stripes. Below nought he has no tail here, because the screen draws it for him, or because there is no room for one. */
export function demosLayers(name: DemosPose, uid: string, days?: number, crop: DemosCrop = "full", outline = false): DemosLayers {
  const pose: PoseSpec = POSES[name];
  let n = 0;
  const id = () => `${uid}${(n++).toString(36)}`;

  /**
   * One form: its base, its markings, and the same drawing again in shade (and
   * light) wherever its own shape, moved towards the light, does not reach. Cut
   * with clip paths and never a mask: a mask is a picture of its own that the
   * phone paints again every frame he moves, and he had ten of them.
   */
  const form = (d: string, tone: Tone, o: { shade?: Pt; light?: Pt; cut?: string; marks?: (p: Palette) => string } = {}) => {
    const { shade = [-9, -6], light, cut = d, marks = () => "" } = o;
    if (outline) return mark(d, LINE);
    const k = id();
    const past = (key: string, by: Pt) => `<clipPath id="${k}${key}"><path d="${ALL}${cut}" clip-rule="evenodd" transform="translate(${by[0]} ${by[1]})"/></clipPath>`;
    const within = (key: string, inner: string) => (inner ? `<g clip-path="url(#${k}${key})">${inner}</g>` : "");
    /* The coat and its shade, and only then the markings and theirs. A marking's shade laid over the coat's would let a hair of the coat through all along its edge. */
    const turned = (draw: (p: Palette) => string) => within("s", draw(SHADE)) + (light ? within("n", within("l", draw(LIGHT))) : "");
    return (
      `<clipPath id="${k}c"><path d="${d}"/></clipPath>${past("s", shade)}${light ? `${past("l", light)}<clipPath id="${k}n"><path d="${NEAR}"/></clipPath>` : ""}` +
      `<path d="${d}" fill="${BASE[tone]}"/>${within("c", turned((p) => mark(ALL, p[tone])) + marks(BASE) + turned(marks))}`
    );
  };

  const dark = (d: string) => form(d, "dark", { shade: [-8, -5] });
  /** the upper half of a bent arm: behind his body, so it grows out of a shoulder */
  const shoulder = (a?: Arm) => (a?.fold ? dark(limb(a.s, [(a.s[0] + a.e[0]) / 2 + 8, (a.s[1] + a.e[1]) / 2 - 4], a.e, 38, 36)) : "");
  const arm = (a: Arm | undefined, side: "l" | "r") => {
    if (!a) return "";
    const { s, e, p } = a;
    const size = a.palm ? 25 : a.fold ? 25 : 19;
    const pads = a.palm
      ? `<g fill="${BASE.coat}"><ellipse cx="${p[0]}" cy="${p[1] + 6}" rx="10.5" ry="8.5"/><circle cx="${p[0] - 13}" cy="${p[1] - 6}" r="4.8"/><circle cx="${p[0]}" cy="${p[1] - 12.5}" r="5"/><circle cx="${p[0] + 13}" cy="${p[1] - 6}" r="4.8"/></g>`
      : "";
    const drawn = a.fold ? limb(e, [(p[0] + e[0]) / 2, (p[1] + e[1]) / 2 + 3], p, 35, 31) : limb(s, e, p, 38, 35);
    const fingers = a.grip === undefined ? "" : `<path d="M-15 -6h12M-17 6h12" fill="none" stroke="${SHADE.dark}" stroke-width="5" stroke-linecap="round" transform="translate(${p[0]} ${p[1]}) rotate(${a.grip})"/>`;
    return `<g class="d-arm-${side}" style="transform-origin:${s[0]}px ${s[1]}px">${dark(drawn)}${oval(p[0], p[1], size, size, BASE.dark)}${pads}${fingers}</g>`;
  };

  const tail = (t: Tail) => {
    const N = 48;
    const width = (u: number) => 40 + 34 * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.55) - (u > 0.86 ? (u - 0.86) * 60 : 0);
    const { L, R } = ribbon((u) => cubic(t, u), width, N);
    const back = [...R].reverse();
    const half = width(1) / 2;
    const outline = `${curve(L)}A${r1(half)} ${r1(half * 0.95)} 0 0 0 ${xy(back[0])}${curve(back, false)}Z`;
    const band = (u0: number, u1: number, fill: string) => {
      const i0 = Math.round(u0 * N);
      const i1 = Math.round(u1 * N);
      const pts = [...L.slice(i0, i1 + 1), ...R.slice(i0, i1 + 1).reverse()];
      return `<path d="M${pts.map(xy).join("L")}Z" fill="${fill}"/>`;
    };
    const marks = (p: Palette) =>
      [0.125, 0.3125, 0.5, 0.6875].map((u) => band(u, u + 0.1042, p.buff)).join("") +
      band(0.875, 1, p.dark) +
      oval(t.d[0], t.d[1], half + 6, half + 6, p.dark);
    return `<g class="d-tail">${form(outline, "coat", { shade: [-10, -9], marks })}</g>`;
  };

  const eye = (x: number, side: 1 | -1) => {
    const y = 163;
    const { eyes = "open", look = [4, 1], lid = 0, lidTilt = 0, cheek = 0 } = pose;
    const line = `fill="none" stroke="${INK}" stroke-linecap="round"`;
    if (eyes === "happy") return `<path d="M${x - 24} ${y + 10} Q${x} ${y - 26} ${x + 24} ${y + 10}" ${line} stroke-width="12"/>`;
    if (eyes === "shut") return `<path d="M${x - 22} ${y} Q${x} ${y + 19} ${x + 22} ${y}" ${line} stroke-width="10.5"/>`;
    const k = id();
    const rx = 28;
    const ry = 32;
    const top = y - ry + ry * 2 * lid;
    const tilt = lidTilt * side;
    const under = lid
      ? `M${x - 34} ${top - tilt} Q${x} ${top + 7} ${x + 34} ${top + tilt}V${y + 38}H${x - 34}Z`
      : `M${x - 34} ${y - 38}h68v76h-68Z`;
    const c = Math.min(0.98, Math.max(0, 1 - 2 * lid));
    const half = rx * Math.sqrt(1 - c * c);
    const px = x + look[0];
    const py = y + look[1];
    return (
      `<clipPath id="${k}u"><path d="${under}"/></clipPath><clipPath id="${k}e"><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/></clipPath>` +
      `<g class="d-eye"><g clip-path="url(#${k}u)">${oval(x, y, rx, ry, "#fff")}<g clip-path="url(#${k}e)"><g class="d-gaze"><g class="d-pupil">${oval(px, py, rx * 0.72, ry * 0.77, INK)}` +
      `<circle cx="${px - 7}" cy="${py - 10}" r="7.6" fill="#fff"/><circle cx="${px + 8}" cy="${py + 11}" r="3.4" fill="#fff" opacity=".5"/></g></g>` +
      `${cheek ? oval(x, y + ry + 17 - cheek * 24, rx + 12, 18, BASE.cream) : ""}</g></g></g>` +
      (lid ? `<path d="M${r1(x - half - 3)} ${r1(top - tilt * 0.9)} Q${x} ${r1(top + 6)} ${r1(x + half + 3)} ${r1(top + tilt * 0.9)}" ${line} stroke-width="7"/>` : "")
    );
  };

  const { head = 0, ears = 0, brow = 0, browTilt = 0, mouth = "smile", late = {}, arms = REST } = pose;
  const mouthId = id();
  const mouths = (Object.keys(MOUTHS) as MouthName[])
    .map((m) => `<g class="d-mouth" data-m="${m}"${m === mouth ? ' data-rest=""' : ""}>${MOUTHS[m](mouthId)}</g>`)
    .join("");
  const ear = (d: string, inside: string, side: "l" | "r", x: number, turn: number) =>
    `<g transform="rotate(${turn} ${x} 100)"><g class="d-ear-${side}" style="transform-origin:${x}px 100px">${form(d, "buff", { shade: [-9, -4] })}${mark(inside, BASE.dark)}</g></g>`;

  const face =
    `<g transform="rotate(${head} 200 262)"><g class="d-head">` +
    ear(EAR_L, "M94 108 C80 76 76 48 88 41 C102 35 128 54 142 78Z", "l", 104, -ears) +
    ear(EAR_R, "M306 108 C320 76 324 48 312 41 C298 35 272 54 258 78Z", "r", 296, ears) +
    form(HEAD, "coat", { cut: SKULL, shade: [-15, 0], light: [7, 11], marks: faceMarks(TEARS[pose.eyes && pose.eyes !== "open" ? "shut" : "open"]) }) +
    `<g transform="translate(0 ${-brow})"><g class="d-brows">${oval(137, 108, 25, 12, BASE.cream, ` transform="rotate(${15 + browTilt} 137 108)"`)}${oval(263, 108, 25, 12, BASE.cream, ` transform="rotate(${-15 - browTilt} 263 108)"`)}</g></g>` +
    eye(146, 1) + eye(254, -1) +
    `${mark("M176 196 Q200 187 224 196 Q227 211 207 222 Q200 226 193 222 Q173 211 176 196Z", INK)}${oval(191, 201, 8, 3.6, "#fff", ' opacity=".55"')}` +
    `${mouths}${pose.crown ?? ""}</g></g>`;
  if (crop === "head") return { back: "", legs: "", up: face, over: "" };
  if (pose.curled) {
    /* he is longer lying down than he is wide standing up, so all of him is drawn a little smaller */
    const up =
      `<g transform="translate(${r1(200 * (1 - CURL))} ${r1(430 * (1 - CURL))}) scale(${CURL})">${form(LOAF, "coat", { shade: [-13, -8] })}${form(THIGH, "coat", { shade: [-13, -6], light: [6, 9] })}` +
      `${tail(TAIL_PILLOW)}<g transform="translate(-64 128)">${face}</g>${oval(262, 384, 27, 20, BASE.dark)}<path d="M247 381l-2 9M259 383l-1 9" fill="none" stroke="${SHADE.dark}" stroke-width="5" stroke-linecap="round"/></g>`;
    return { back: "", legs: "", up, over: late.over ?? "" };
  }
  return {
    back: days === undefined ? tail(pose.tail ?? TAIL_UP) : days < 0 ? "" : tailMarkup(ROUND, days, uid),
    legs: form(LEG_L, "dark", { shade: [-8, -4] }) + form(LEG_R, "dark", { shade: [-8, -4] }),
    up:
      `${shoulder(late.l)}${shoulder(late.r)}${arm(arms.l, "l")}${arm(arms.r, "r")}<g class="d-body">${form(BODY, "coat", { shade: [-11, -5], marks: (p) => oval(200, 338, 37, 48, p.cream) })}</g>` +
      `${pose.over ?? ""}${face}${late.under ?? ""}${arm(late.l, "l")}${arm(late.r, "r")}`,
    over: late.over ?? "",
  };
}

/**
 * Him with a counter that counts by itself, before any code is there to tell it to:
 * every number is in it already, each on a window of its own over the last, and comes
 * when the stylesheet says (`.d-tally`). `at` is the place in the sentence beside him
 * of each thing he counts (components/press/Pitch.tsx).
 */
export const tallied = (svg: string, at: readonly number[]): string => svg.replace(NOUGHT, (nought) => nought + at.map((i, n) => `<g class="d-tally" style="--i:${i}">${reads(n + 1)}</g>`).join(""));

/**
 * All of him in one drawing, for a picture that does not move about: a coin, an
 * icon, a page that is a file. `line`: how thick a cream line goes round him, in
 * his own units, where he stands on a colour that is nearly his: it is his own
 * shape again behind him, all one colour, drawn with a pen that wide.
 */
export function demosSvg(name: DemosPose, uid: string, days?: number, crop: DemosCrop = "full", line = 0): string {
  const all = (l: DemosLayers) => `<g class="d-all">${l.back}${l.legs}<g class="d-up">${l.up}</g>${l.over}</g>`;
  const him = all(demosLayers(name, uid, days, crop));
  if (!line) return him;
  const shape = all(demosLayers(name, `${uid}o`, days, crop, true))
    .replace(/(fill|stroke)="(?!none)[^"]*"/g, `$1="${LINE}"`)
    /* what is itself a line (a headband) is as much wider */
    .replace(/stroke-width="([\d.]+)"/g, (_, w: string) => `stroke-width="${r1(Number(w) + line * 2)}"`);
  return `<g stroke="${LINE}" stroke-width="${line * 2}" stroke-linejoin="round" stroke-linecap="round">${shape}</g>${him}`;
}
