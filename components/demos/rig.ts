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
 *
 * What he does when he is pressed (poke.ts) is in the drawing too, and not shown:
 * the other pair of eyes, two lids to frown with, and where a finger is on him. So are
 * the lids he blinks with, half way down and all the way.
 *
 * What he has on (components/demos/wear) goes on him here, a place at a time, so he has it
 * on in every pose there is, and it tilts and nods with what it is on.
 */

import { BARE, RECORD, WEAR, type Dressed } from "./wear/things";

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

type MouthName = "smile" | "smirk" | "open" | "o" | "flat" | "wide";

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
  /** the paw lies flat on the edge of something, its underside on it */
  flat?: boolean;
}
interface Tail {
  a: Pt;
  b: Pt;
  c: Pt;
  d: Pt;
}
interface PoseSpec {
  /** false: it is behind whatever he is behind */
  tail?: Tail | false;
  /** curled up on the floor with his tail for a pillow, in place of standing */
  curled?: boolean;
  /** and with his stopwatch held to him */
  hugs?: boolean;
  /** sat on the floor with his legs out in front of him, the soles of his feet to us */
  sat?: boolean;
  /** he is behind the thing he leans on: no feet, and his belly goes on down for as far as there is anything to lean on */
  deep?: boolean;
  /** he has thrown his weight to one side: all of him over his feet by so many degrees, his feet this far apart */
  throws?: { by: number; feet: number };
  arms?: { l?: Arm; r?: Arm };
  /** arms that pass in front of the head (a mic, a paw on the chin) */
  late?: { l?: Arm; r?: Arm; under?: string; over?: string };
  /** what the right paw holds */
  over?: string;
  /** worn on the head, tilting with it */
  crown?: string;
  head?: number;
  /** his head is this much lower: his weight is on his paws */
  low?: number;
  /** and this much nearer to us, and further to one side */
  near?: { by: number; x: number };
  ears?: number;
  brow?: number;
  browTilt?: number;
  /** the brow on our right goes up this much further, by itself */
  arch?: number;
  look?: Pt;
  lid?: number;
  lidTilt?: number;
  cheek?: number;
  /** open, two happy lines, shut, or screwed up tight with laughing */
  eyes?: "open" | "happy" | "shut" | "tight";
  mouth?: MouthName;
  /** what a round coin shows of this one, where a paw or a prop would be cut off by the usual one */
  bust?: string;
}

const REST: { l: Arm; r: Arm } = {
  l: { s: [150, 288], e: [108, 322], p: [126, 362] },
  r: { s: [250, 288], e: [292, 322], p: [274, 362] },
};
/* Out of the small of his back, down behind his leg and up again beside him. So what is seen at his hip, wherever no arm hangs over it, is his own back going on into a tail. */
const TAIL_UP: Tail = { a: [214, 330], b: [262, 442], c: [408, 407], d: [352, 262] };
const TAIL_LOW: Tail = { a: [214, 334], b: [268, 431], c: [417, 408], d: [368, 302] };
/** along the floor beside him with its end up, for somebody who has sat down in a hurry */
const TAIL_FLOOR: Tail = { a: [214, 330], b: [270, 412], c: [396, 411], d: [374, 350] };
/** flat out along the floor, with nothing in it either */
const TAIL_FLAT: Tail = { a: [214, 330], b: [262, 408], c: [346, 394], d: [374, 388] };
/** up behind his back: what is seen of it from in front is a little at his hip */
const TAIL_BEHIND: Tail = { a: [214, 336], b: [276, 424], c: [330, 384], d: [300, 330] };
/** round in front of him, where he has put his head down on it */
const TAIL_PILLOW: Tail = { a: [396, 372], b: [372, 412], c: [250, 392], d: [94, 396] };

/* ------------------------------------------------------------------ props */

/** the counter's window, with a number in it */
const reads = (n: number, name = "") => `<rect x="236" y="303" width="50" height="42" rx="9" fill="#fff"/><text${name} x="261" y="337.5" text-anchor="middle" style="font:800 37px var(--font-lexend),system-ui,sans-serif" fill="#3a3633">${n}</text>`;
const NOUGHT = reads(0, ` class="d-count"`);
/** the arm he has free, across him and over the counter: what somebody pressing him finds (poke.ts, "caught") */
const COVERS: Arm = { s: [152, 292], e: [172, 376], p: [271, 305] };
/** a tally counter: a window with the count in it, and a thumb on the plunger. One click for each thing he counts. */
const COUNTER = `<g transform="translate(8 -22) rotate(-9 262 320)"><g class="d-plunge"><rect x="249" y="272" width="26" height="24" rx="7" fill="#FFC53D"/><rect x="266" y="272" width="9" height="24" rx="4" fill="#E09E00"/></g><rect x="222" y="288" width="80" height="72" rx="22" fill="#2B66FF"/><path d="M284 288h-4a22 22 0 0 1 22 22v28a22 22 0 0 1-22 22h-6a22 22 0 0 0 22-22v-28a22 22 0 0 0-12-19.6z" fill="#1C49C4"/>${NOUGHT}</g><ellipse cx="250" cy="346" rx="15" ry="12" fill="${BASE.dark}" transform="rotate(-28 250 346)"/>`;
const MIC = `<g transform="translate(286 306) rotate(-40) scale(1.18) translate(-232 -332)"><rect x="224" y="286" width="16" height="66" rx="8" fill="#3B4653"/><rect x="214" y="246" width="36" height="46" rx="18" fill="#8894A3"/><path d="M214 262h36M214 274h36" stroke="#6D7988" stroke-width="4"/><rect x="211" y="284" width="42" height="9" rx="4.5" fill="#FFC53D"/></g>`;
/** a stopwatch, round and blue like everything he is lent: a crown to start it, and one hand with the time it has eaten behind it */
const WATCH = `<g transform="translate(313 272) rotate(9)"><rect x="-11" y="-75" width="22" height="24" rx="7" fill="#FFC53D"/><path d="M3-75h1a7 7 0 0 1 7 7v17H3z" fill="#E09E00"/><rect x="-8" y="-70" width="16" height="20" rx="6" fill="#1C49C4" transform="rotate(42)"/><circle r="55" fill="#2B66FF"/><path d="M22-50.4A55 55 0 1 1-28 47.3 55 55 0 0 0 22-50.4z" fill="#1C49C4"/><circle r="39" fill="#fff"/><g class="d-hand"><path d="M0 0V-32A32 32 0 0 1 30.4 9.9Z" fill="#B4CAFF"/><path d="M0 0 21.9 7.1" stroke="#2A1310" stroke-width="8.5" stroke-linecap="round"/></g><path d="M0-32v6M32 0h-6M0 32v-6M-32 0h6" stroke="#8FA6D9" stroke-width="5" stroke-linecap="round"/><circle r="7" fill="#2A1310"/></g>`;
const PHONES = `<path d="M70 150 C60 10 340 10 330 150" fill="none" stroke="#2B66FF" stroke-width="17" stroke-linecap="round"/><path d="M84 96 C108 26 292 26 316 96" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="5" stroke-linecap="round"/><rect x="38" y="118" width="46" height="84" rx="22" fill="#1C49C4"/><rect x="48" y="118" width="36" height="84" rx="18" fill="#2B66FF"/><rect x="316" y="118" width="46" height="84" rx="22" fill="#1C49C4"/><rect x="316" y="118" width="36" height="84" rx="18" fill="#2B66FF"/>`;
const HAT = `<path d="M112 86 C112 6 288 6 288 86Z" fill="#FFC21A"/><path d="M232 30 C266 38 288 60 288 86 H262 C262 62 252 42 232 30Z" fill="#E09E00"/><path d="M184 20 q0 -8 8 -8 h16 q8 0 8 8 v58 h-32z" fill="#FFD75E"/><path d="M92 80 h216 q14 0 14 11 q0 11 -14 11 H92 q-14 0 -14 -11 q0 -11 14 -11z" fill="#FFC21A"/><path d="M78 91 h244 q0 11 -14 11 H92 q-14 0 -14 -11z" fill="#E09E00"/>`;
const CONE = `<g transform="translate(20 340)"><path d="M34 6 q6 -8 12 0 l20 74 H14z" fill="#2B66FF"/><path d="M27 32 h26 l5 18 H22z" fill="#fff"/><path d="M46 6 l20 74 H50 L40 2 q4 0 6 4z" fill="#1C49C4"/><path d="M44 32 h9 l5 18 H48z" fill="#D9E4FF"/><rect x="0" y="78" width="80" height="14" rx="7" fill="#2B66FF"/><path d="M0 87 h80 q-1 5 -7 5 H7 q-6 0 -7 -5z" fill="#1C49C4"/></g>`;
/** the lead of his headphones, out of the cup on the far side, across him, and up to the paw that has the end of it */
const LEAD = `<path class="d-lead" d="M60 176C46 300 88 402 196 402C262 402 296 388 312 360" fill="none" stroke="#1C49C4" stroke-width="10" stroke-linecap="round"/>`;
/** and that end: a plug, and it is not in anything */
const PLUG = `<g transform="translate(340 324) rotate(21) scale(1.1)"><rect x="-7" y="34" width="14" height="26" rx="6" fill="#1C49C4"/><rect x="-18" y="-22" width="36" height="66" rx="11" fill="#2B66FF"/><path d="M8-22a11 11 0 0 1 10 11v44a11 11 0 0 1-11 11H2A11 11 0 0 0 10 33v-44A11 11 0 0 0 4-21.400z" fill="#1C49C4"/><path d="M-9-30v-44q0-5 4-8l5-5 5 5q4 3 4 8v44z" fill="#FFC53D"/><path d="M2-85l3 3q4 3 4 8v44H2z" fill="#E09E00"/><path d="M-9-62H9M-9-46H9" stroke="#2A1310" stroke-width="4.5"/><rect x="-21" y="-33" width="42" height="13" rx="6.5" fill="#8FB0FF"/></g>`;
/** the same lead, wound three times round him with his arms in it, and the end of it on the floor beside him */
const WOUND = ((round: string) => `<path d="${round}" fill="none" stroke="#153A9E" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" transform="translate(1 3.5)"/><path class="d-lead" d="${round}" fill="none" stroke="#1C49C4" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>`)("M60 180C44 236 74 272 112 284C156 298 240 299 283 286M99 309C150 330 250 331 301 311M97 336C150 358 250 358 303 337M100 352C84 364 76 380 80 400");
const DROPPED = PLUG.replace("translate(340 324) rotate(21) scale(1.1)", "translate(66 414) rotate(-86) scale(.86)");
/** The lead and the end of it in the colours of the pair he has on: the big ones they gave him have a walnut one. */
const wired = (drawn: string, big: string) => (big ? drawn.replace(/#1C49C4/g, WEAR.wear_phones.lead ?? "#8A5A34").replace(/#153A9E/g, "#6B4426").replace(/#2B66FF/g, "#F6E9DA").replace(/#8FB0FF/g, "#FFF6EA") : drawn);
/** a letter, sealed with the same gold as the things he is lent */
const LETTER = `<rect x="122" y="276" width="156" height="104" rx="13" fill="#2B66FF"/><path d="M265 276a13 13 0 0 1 13 13v78a13 13 0 0 1-13 13H135q-5 0-9-3.600H252a13 13 0 0 0 13-13z" fill="#1C49C4"/><path d="M126.500 279.500Q130 276 135 276H265Q270 276 273.500 279.500L212 332Q200 342 188 332Z" fill="#8FB0FF"/><path d="M131 374l44-38M269 374l-44-38" stroke="#1C49C4" stroke-width="6" stroke-linecap="round"/><circle cx="200" cy="332" r="17.500" fill="#FFC53D"/><path d="M206 315.600a17.500 17.500 0 0 1 0 32.800 22 22 0 0 0 0-32.800z" fill="#E09E00"/>`;
/** and the same letter with its flap up, and nothing in it */
const OPENED = `<path d="M124 320l64-52q12-9 24 0l64 52z" fill="#8FB0FF"/><path d="M276 320l-64-52q-6-4.500-12-4.500 4 2 6 4l58 52.500z" fill="#6E95FF"/><rect x="122" y="310" width="156" height="104" rx="13" fill="#153A9E"/><path d="M122 316l64 44q14 9 28 0l64-44v85a13 13 0 0 1-13 13H135a13 13 0 0 1-13-13z" fill="#2B66FF"/><path d="M278 316v85a13 13 0 0 1-13 13H135q-5 0-9-3.600H252a13 13 0 0 0 13-13v-72.500z" fill="#1C49C4"/>`;
const ZZZ = `<g class="d-zzz" fill="none" stroke="#8FA9E3" stroke-linecap="round" stroke-linejoin="round"><path d="M304 186h18l-18 23h18" stroke-width="7.5"/><path d="M338 136h25l-25 32h25" stroke-width="9"/></g>`;

/* ------------------------------------------------------------------ poses */

/** both his paws, on either side of a thing he has against his chest */
const HELD = { l: { s: [150, 290], e: [92, 352], p: [136, 356], fold: true, grip: 96 }, r: { s: [250, 290], e: [308, 352], p: [264, 356], fold: true, grip: 84 } } satisfies { l: Arm; r: Arm };
/** curled up, a coin has all of him, with the night over him */
const NIGHT = "-34 62 484 484";
/** `leaning`, and `attable`: how far down his drawing the thing he leans on begins, which is where the undersides of his paws are, and the middle of each paw. */
export const LEANS = { edge: 344, l: 80, r: 320 } as const;
/** `roundthedoor`: where the edge is that he looks round, and how far down it he has his paw. All of him past it is behind the door; his fingers are over it, by themselves in `over`. */
export const PEEKS = { edge: 236, paw: 296 } as const;
/** `bargesin`: the middle of the paw he has on the frame of the door, his weight on it, and how far he has thrown himself over his feet, in degrees */
export const BARGES = { x: 366, y: 222, by: -7 } as const;
/** the same place in him before he leans, which is how he is drawn */
const upright = (x: number, y: number): Pt => {
  const a = (-BARGES.by * Math.PI) / 180;
  return [200 + (x - 200) * Math.cos(a) - (y - 396) * Math.sin(a), 396 + (x - 200) * Math.sin(a) + (y - 396) * Math.cos(a)];
};

/*
 * One picture of him means one thing, on every page. On a page of his own he is as tall as
 * the room, 326 at the most, and stands on the key (OnKey.tsx).
 *
 *   nothing yet, or resting (an empty Log, no rounds, a limit)                           asleep
 *   a reminder that is off, and one that is on                                           snoozing, clock
 *   something did not reach him (a page, a word, a payment, no signal, a blocked mic)    unplugged
 *   a letter, on its way or run out                                                      letter, and with `open`
 *   it is not there                                                                      peek
 *   what somebody's records are pressed in, in the Shop                                  holds
 *   he is waiting for you to talk, and while you do                                      waiting, listen
 *   good news, and a small good thing                                                    celebrate, pleased
 *   hello, and goodbye                                                                   hello
 *   he is working something out                                                          think
 *   the boss, and Hostile                                                                focused, or leaning on two keys; then beaten (you won) or smug (you did not)
 *   he counts, and nothing else                                                          count
 *   the games that are a room of their own (components/rep/sets): round the door and out
 *   of it, across the table, and in the bottom of the glass                              roundthedoor, bargesin, attable, buried
 *
 * Asleep is never a fault. Nothing here is sad, and nothing here is disappointed in anybody.
 */

const AT_TABLE = {
  low: 8, ears: 2, crown: PHONES, tail: false, deep: true,
  arms: { l: { s: [152, 296], e: [66, 282], p: [LEANS.l + 8, LEANS.edge - 15], flat: true }, r: { s: [248, 296], e: [334, 282], p: [LEANS.r - 8, LEANS.edge - 15], flat: true } },
} satisfies PoseSpec;
/** four of them, one under another, over the edge of a door */
const FINGERS = `<g fill="var(--demos-dark-lo,#561A10)">${[0, 1, 2, 3].map((i) => `<rect x="${PEEKS.edge - 12}" y="${PEEKS.paw - 37 + i * 19}" width="${[33, 37, 36, 30][i]}" height="20" rx="10"/>`).join("")}</g><g fill="${BASE.dark}">${[0, 1, 2, 3].map((i) => `<rect x="${PEEKS.edge - 13}" y="${PEEKS.paw - 38 + i * 19}" width="${[31, 35, 34, 28][i]}" height="17" rx="8.5"/>`).join("")}</g>`;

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
  /** and before they have said a word: the same headphones, his eyes open and on them */
  waiting: { look: [0, 2], brow: 7, ears: 3, crown: PHONES, arms: REST },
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
  /** the same, leaning over the two keys in front of him with a paw flat on the edge of each (`LEANS`). All of him is there behind them. */
  leaning: {
    lid: 0.27, lidTilt: 5, browTilt: 8, brow: -5, mouth: "smirk", look: [0, 3], low: 15, ears: 2, tail: TAIL_FLAT, deep: true,
    arms: { l: { s: [152, 296], e: [62, 278], p: [LEANS.l, LEANS.edge - 15], flat: true }, r: { s: [248, 296], e: [338, 278], p: [LEANS.r, LEANS.edge - 15], flat: true } },
  },
  proud: { cheek: 0.55, brow: 4 },
  /** looking down at his own tail, waiting for it to do something */
  peek: { look: [11, 10], head: 5, brow: 3, mouth: "flat" },
  /** it did */
  pleased: { eyes: "happy", mouth: "open", brow: 9, ears: 3 },
  /** hard hat on, watching the cone: something is being made */
  build: { crown: HAT, brow: -16, look: [-6, 6], arms: REST, late: { over: CONE } },
  /** you beat him: his feet have gone from under him, his paws are up, and he thinks it is funnier than you do */
  beaten: {
    bust: "-2 34 404 404", sat: true, tail: TAIL_FLOOR, eyes: "tight", mouth: "open", head: -7, brow: 10, browTilt: -34, ears: 13,
    arms: { l: { s: [150, 296], e: [44, 350], p: [24, 232], palm: true }, r: { s: [250, 296], e: [356, 350], p: [376, 232], palm: true } },
  },
  /** you did not: his arms are folded, and one brow has gone up by itself */
  smug: {
    lid: 0.2, lidTilt: 1, brow: -2, browTilt: 4, arch: 26, mouth: "smirk", head: 4, look: [5, 5], ears: -2, arms: {},
    late: { l: { s: [150, 290], e: [112, 344], p: [262, 338], fold: true }, r: { s: [250, 290], e: [290, 336], p: [136, 316], fold: true, grip: -8 } },
  },
  /** something did not reach him: he has found the end of his own headphones, and it is not in anything */
  unplugged: {
    tail: TAIL_FLAT, crown: PHONES, look: [11, 8], head: 7, brow: 6, arch: 12, mouth: "flat", over: LEAD, arms: { l: REST.l },
    late: { under: PLUG, r: { s: [250, 290], e: [302, 390], p: [333, 334], fold: true, grip: 84 } },
  },
  /** the same, and he has looked for the end of it himself: `unplugged`, every other time somebody meets it (Demos.tsx) */
  tangled: { tail: TAIL_FLAT, crown: PHONES, look: [-7, 11], head: -5, brow: 7, arch: 14, mouth: "flat", arms: REST, late: { under: WOUND + DROPPED } },
  /** a letter, held to his chest in both paws */
  letter: { look: [0, 2], brow: 9, arms: {}, late: { under: LETTER, ...HELD } },
  /** the same letter, looked into: `letter` with `open` (Demos.tsx) */
  opened: {
    look: [0, 13], brow: 10, browTilt: -8, mouth: "flat", arms: {},
    late: { under: OPENED, l: { s: [150, 290], e: [92, 366], p: [132, 386], fold: true, grip: 96 }, r: { s: [250, 290], e: [308, 366], p: [268, 386], fold: true, grip: 84 } },
  },
  /** a record, held the same way: what theirs are pressed in, in the mirror of the Shop */
  holds: { look: [0, 2], brow: 9, arms: {}, late: { under: RECORD, ...HELD } },
  /** nothing here, so he has curled up: his head on his own tail */
  asleep: { bust: NIGHT, curled: true, eyes: "shut", mouth: "smirk", brow: -6, head: -5, ears: 9, late: { over: ZZZ } },
  /** the same, with his stopwatch in his arms: a reminder that is off. Its hand is where it stopped. */
  snoozing: { bust: NIGHT, curled: true, hugs: true, eyes: "shut", mouth: "smirk", brow: -6, head: -5, ears: 9, late: { over: ZZZ } },
  /** Interrupted: looking round the edge of a door at whoever is about to talk, and it amuses him (`PEEKS`). What is past the edge is behind it (demos.css). */
  roundthedoor: {
    look: [3, 3], brow: 9, arch: 7, head: 8, mouth: "smirk", ears: 3, tail: false, late: { over: FINGERS },
    arms: { l: { s: [152, 288], e: [118, 326], p: [138, 364] }, r: { s: [250, 288], e: [296, 336], p: [262, PEEKS.paw] } },
  },
  /** and out of it: his weight is on the paw that has the frame, and the other one is out for an answer (`BARGES`) */
  bargesin: {
    lid: 0.2, lidTilt: 6, brow: -9, browTilt: 12, mouth: "wide", look: [-3, 3], head: -5, ears: -5, tail: false,
    throws: { by: BARGES.by, feet: 13 }, near: { by: 1.1, x: -10 },
    arms: { l: { s: [148, 292], e: [66, 338], p: [36, 262], palm: true }, r: { s: [250, 288], e: [326, 306], p: upright(BARGES.x, BARGES.y), grip: 152 } },
  },
  /** Interview: across the table with both paws flat on the edge of it (`LEANS`), and his face at rest */
  attable: { ...AT_TABLE, look: [0, 2], brow: 6 },
  /** the same, and they are talking */
  attablelistens: { ...AT_TABLE, eyes: "shut", brow: 5 },
  /** Speed rush: stood in the bottom of the glass, and the sand comes down on his head */
  buried: { eyes: "shut", brow: 5, crown: PHONES, arms: REST, tail: TAIL_BEHIND },
  /** the same, and he would like to see how much more of it there is */
  buriedlooks: { look: [0, -13], brow: 12, mouth: "flat", crown: PHONES, arms: REST, tail: TAIL_BEHIND },
} satisfies Record<string, PoseSpec>;

export type DemosPose = keyof typeof POSES;
export const DEMOS_POSES = Object.keys(POSES) as DemosPose[];

/** Whether his eyes are shut in a pose, and where he looks when they are not: what he turns from when he is pressed (poke.ts). */
export function eyesOf(name: DemosPose): { shut: boolean; look: Pt } {
  const { eyes = "open", look = [4, 1] }: PoseSpec = POSES[name];
  return { shut: eyes !== "open", look: eyes === "open" ? look : [0, 0] };
}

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

/** A limb: from a shoulder round an elbow to a paw, thick at one end and less at the other. The man in the office has the same arms (components/room/art/Man.tsx). */
export function limb(s: Pt, e: Pt, p: Pt, w0: number, w1: number): string {
  const { L, R } = ribbon((t) => quad(s, e, p, t), (t) => w0 + (w1 - w0) * t, 8);
  const back = [...R].reverse();
  return `${curve(L)}A${w1 / 2} ${w1 / 2} 0 0 0 ${xy(back[0])}${curve(back, false)}A${w0 / 2} ${w0 / 2} 0 0 0 ${xy(L[0])}Z`;
}

/* ------------------------------------------------------------------ parts */

/** how far down he has his eyes */
const EYES = 163;
const HEAD =
  "M200 46 C278 46 332 92 339 158 C340 170 346 178 358 183 C351 193 343 197 335 198 C337 207 333 215 324 219 C304 252 256 272 200 272 C144 272 96 252 76 219 C67 215 63 207 65 198 C57 197 49 193 42 183 C54 178 60 170 61 158 C68 92 122 46 200 46Z";
/** the head without its tufts: what the light falls on */
const SKULL = "M200 46 C278 46 330 92 338 158 C346 236 262 290 200 290 C138 290 54 236 62 158 C70 92 122 46 200 46Z";
const BODY = "M150 254 C138 292 134 330 138 360 C143 398 257 398 262 360 C266 330 262 292 250 254 C238 232 162 232 150 254Z";
/** Leaning on a thing: the same shoulders, and then straight on down behind it for as far as there is a gap between two keys to see him in. The page says how far that is (demos.css). */
const DEEP = 1100;
const BODY_DEEP = `M150 254 C138 292 134 330 138 360 V${DEEP} H262 V360 C266 330 262 292 250 254 C238 232 162 232 150 254Z`;
/** curled up: his back, and the thigh in front of it */
const LOAF = "M92 430 C74 330 150 236 284 232 C394 230 442 318 438 386 C436 416 420 430 398 430Z";
const THIGH = "M300 430 C276 372 316 316 372 318 C420 320 442 360 438 396 C434 422 420 430 398 430Z";
const LEG_L = "M142 364 h50 v40 q0 26 -20 26 h-34 q-18 0 -18 -14 q0 -12 20 -16z";
const LEG_R = "M258 364 h-50 v40 q0 26 20 26 h34 q18 0 18 -14 q0 -12 -20 -16z";
/** sat down: how much lower all of him is but his feet, and a leg out in front of him with the sole of a foot on the end of it */
const SAT = 40;
const SHIN_L = "M158 366C130 368 96 386 92 410C90 426 104 430 124 430H172C192 430 200 420 200 408C198 384 184 366 158 366Z";
const SHIN_R = "M242 366C270 368 304 386 308 410C310 426 296 430 276 430H228C208 430 200 420 200 408C202 384 216 366 242 366Z";
const SOLE = "M0-31C20-31 31-17 31 1C31 18 19 28 0 28C-19 28-31 18-31 1C-31-17-20-31 0-31Z";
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
  /** a good loud word, with a tooth at each end of it */
  wide: (id) => {
    /* his chin goes down with it, or it would be a hole that ends in his neck */
    const d = "M160 227 Q200 241 240 227 Q242 288 200 288 Q158 288 160 227Z";
    return `<clipPath id="${id}mw"><path d="${d}"/></clipPath>${mark("M140 232C140 272 164 300 200 300C236 300 260 272 260 232Z", BASE.cream)}${mark(d, MOUTH_IN)}<g clip-path="url(#${id}mw)">${oval(200, 290, 28, 23, TONGUE)}<path d="M169 225l6 19 10-14zM231 225l-6 19-10-14z" fill="#fff"/></g>`;
  },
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

interface DrawnAs {
  /** -1: he has no tail here, because the page draws it with the days in a row on it (tail.ts), or because there is no room for one */
  days?: -1;
  crop?: DemosCrop;
  /** his shape and nothing in it, for the line round him */
  outline?: boolean;
  /** he can be pressed (poke.ts), so what he answers with is in the drawing */
  alive?: boolean;
  /** he is here himself, so his lids are in it */
  blinks?: boolean;
  /** what he has on */
  on?: Dressed;
}

export function demosLayers(name: DemosPose, uid: string, { days, crop = "full", outline = false, alive = false, blinks = alive, on = BARE }: DrawnAs = {}): DemosLayers {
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
  const arm = (a: Arm | undefined, side: "l" | "r" | "c") => {
    if (!a) return "";
    const { s, e, p } = a;
    if (a.flat) {
      /* his knuckles, four of them, over the front of a paw that has his weight on it */
      const [x, y] = p;
      const paw = `M${x - 31} ${y + 15}C${x - 35} ${y - 2} ${x - 22} ${y - 19} ${x} ${y - 19}C${x + 22} ${y - 19} ${x + 35} ${y - 2} ${x + 31} ${y + 15}Z`;
      return `<g class="d-arm-${side}" style="transform-origin:${s[0]}px ${s[1]}px">${dark(limb(s, e, [x, y - 4], 38, 34))}${dark(paw)}<path d="M${x - 15} ${y + 2}v13M${x} ${y}v15M${x + 15} ${y + 2}v13" fill="none" stroke="${SHADE.dark}" stroke-width="5" stroke-linecap="round"/></g>`;
    }
    const size = a.palm || a.fold ? 25 : side === "c" ? 27 : 19;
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
      [0.1875, 0.3542, 0.5208, 0.6875].map((u) => band(u, u + 0.0938, p.buff)).join("") +
      band(0.8542, 1, p.dark) +
      oval(t.d[0], t.d[1], half + 6, half + 6, p.dark);
    return `<g class="d-tail">${form(outline, "coat", { shade: [-10, -9], marks })}</g>`;
  };

  const inked = `fill="none" stroke="${INK}" stroke-linecap="round" stroke-linejoin="round"`;
  const edges: string[] = [];
  /** An eye that is open. Each turns to a thing by itself, so a finger on his nose is looked at by both. */
  const open = (x: number, side: 1 | -1, { look = [4, 1], lid = 0, lidTilt = 0, cheek = 0 }: PoseSpec) => {
    const y = EYES;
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
    /* What he blinks with: his own coat come down over an eye that is as it was, and the dark edge of the lid. This is half way; all the way is `lidded`. */
    /* one that is always a little way down has an edge there already, and that goes down with it */
    const edge = lid ? `M${r1(x - half - 3)} ${r1(top - tilt * 0.9)} Q${x} ${r1(top + 6)} ${r1(x + half + 3)} ${r1(top + tilt * 0.9)}` : "";
    const gone = edge ? `<path d="${edge}" fill="none" stroke="${BASE.coat}" stroke-width="11" stroke-linecap="round"/>` : "";
    edges.push(gone);
    const over = blinks ? `<g class="d-lid d-half">${gone}<path d="M${x - 30} ${y}A30 34.5 0 0 1 ${x + 30} ${y}Q${x} ${y + 10} ${x - 30} ${y}Z" fill="${BASE.coat}"/><path d="M${x - 28.5} ${y - 0.5}Q${x} ${y + 10} ${x + 28.5} ${y - 0.5}" ${inked} stroke-width="8"/></g>` : "";
    return (
      `<clipPath id="${k}u"><path d="${under}"/></clipPath><clipPath id="${k}e"><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/></clipPath>` +
      `<g class="d-eye"><g clip-path="url(#${k}u)">${oval(x, y, rx, ry, "#fff")}<g clip-path="url(#${k}e)"><g class="d-gaze d-gaze-${side > 0 ? "l" : "r"}"><g class="d-pupil">${oval(px, py, rx * 0.72, ry * 0.77, INK)}` +
      `<circle cx="${px - 7}" cy="${py - 10}" r="7.6" fill="#fff"/><circle cx="${px + 8}" cy="${py + 11}" r="3.4" fill="#fff" opacity=".5"/></g></g>` +
      `${cheek ? oval(x, y + ry + 17 - cheek * 24, rx + 12, 18, BASE.cream) : ""}</g></g></g>` +
      (edge ? `<path d="${edge}" ${inked} stroke-width="7"/>` : "") +
      over
    );
  };
  /** and one that is not */
  const shut = (x: number, side: 1 | -1, how: "happy" | "shut" | "tight") => {
    const y = EYES;
    if (how === "happy") return `<path d="M${x - 24} ${y + 10} Q${x} ${y - 26} ${x + 24} ${y + 10}" ${inked} stroke-width="12"/>`;
    if (how === "tight") return `<path d="M${x - 22 * side} ${y - 17}L${x + 20 * side} ${y + 1}L${x - 22 * side} ${y + 17}" ${inked} stroke-width="11.5"/>`;
    return `<path d="M${x - 22} ${y} Q${x} ${y + 19} ${x + 22} ${y}" ${inked} stroke-width="10.5"/>`;
  };
  /** A lid come down on the inside, over whatever eye is there: what he frowns with when he has had enough of being pressed. */
  const low = (x: number, side: 1 | -1) => {
    const [out, into] = [x - 26 * side, x + 29.5 * side];
    return `<path d="M${out} ${EYES - 16}A29.5 33.5 0 0 ${side > 0 ? 1 : 0} ${into} ${EYES - 1}Q${x + 3 * side} ${EYES - 5} ${out} ${EYES - 16}Z" fill="${BASE.coat}"/><path d="M${out - 3 * side} ${EYES - 17}Q${x + 3 * side} ${EYES - 5} ${into + 2 * side} ${EYES}" ${inked} stroke-width="7.5"/>`;
  };
  const { eyes = "open" } = pose;
  const own = (x: number, side: 1 | -1) => (eyes === "open" ? open(x, side, pose) : shut(x, side, eyes));
  /* The pair he has not got on: open where his own are shut, and laughing where they are open. Not shown until he is pressed, and nor are two lids, and both of them screwed up. */
  const other = (x: number, side: 1 | -1) => (eyes === "open" ? shut(x, side, "happy") : open(x, side, { look: [0, 0], lid: pose.curled ? 0.3 : 0 }));
  const pair = (["l", "r"] as const).map((e, i) => {
    const [x, side] = i ? [254, -1 as const] : [146, 1 as const];
    return alive ? `<g class="d-own d-${e}">${own(x, side)}</g><g class="d-other d-${e}" display="none">${other(x, side)}</g><g class="d-low" display="none">${low(x, side)}</g><g class="d-tight" display="none">${shut(x, side, "tight")}</g>` : own(x, side);
  }).join("");
  /* Both of them shut, for the one frame of a blink that is: what is on his face there with no eye on it, as far as his eyes go, and two lids closed. */
  const eyelids = id();
  const lidded = blinks && eyes === "open"
    ? `<clipPath id="${eyelids}"><ellipse cx="146" cy="${EYES}" rx="30" ry="34.5"/><ellipse cx="254" cy="${EYES}" rx="30" ry="34.5"/></clipPath><g class="d-lid d-shut">${edges.join("")}<g clip-path="url(#${eyelids})">${mark(ALL, BASE.coat)}${faceMarks(TEARS.shut)(BASE)}</g>${[146, 254].map((x) => `<path d="M${x - 23} ${EYES + 5}Q${x} ${EYES + 24} ${x + 23} ${EYES + 5}" ${inked} stroke-width="10.5"/>`).join("")}</g>`
    : "";

  const { head = 0, low: down = 0, near, throws, ears = 0, brow = 0, browTilt = 0, arch = 0, mouth = "smile", late = {}, arms = REST } = pose;
  const mouthId = id();
  const mouths = (Object.keys(MOUTHS) as MouthName[])
    /* only somebody who is shouting has that one with him */
    .filter((m) => m !== "wide" || m === mouth)
    .map((m) => `<g class="d-mouth" data-m="${m}"${m === mouth ? ' data-rest=""' : ""}>${MOUTHS[m](mouthId)}</g>`)
    .join("");
  const ear = (d: string, inside: string, side: "l" | "r", x: number, turn: number) =>
    `<g transform="rotate(${turn} ${x} 100)"><g class="d-ear-${side}" style="transform-origin:${x}px 100px">${form(d, "buff", { shade: [-9, -4] })}${mark(inside, BASE.dark)}</g></g>`;

  /* his own headphones, or the pair somebody has given him. A hard hat goes on over nothing. */
  const crown = pose.crown === PHONES ? on.ears || PHONES : pose.crown ?? "";
  const hat = pose.crown === HAT ? "" : on.head;
  const collar = pose.crown === PHONES ? on.neck : on.neck || on.round;
  const nearer = near ? `translate(${near.x} 0) translate(200 262) scale(${near.by}) translate(-200 -262) ` : "";
  const face =
    `<g transform="${down ? `translate(0 ${down}) ` : ""}${nearer}rotate(${head} 200 262)"><g class="d-head">` +
    ear(EAR_L, "M94 108 C80 76 76 48 88 41 C102 35 128 54 142 78Z", "l", 104, -ears) +
    ear(EAR_R, "M306 108 C320 76 324 48 312 41 C298 35 272 54 258 78Z", "r", 296, ears) +
    form(HEAD, "coat", { cut: SKULL, shade: [-15, 0], light: [7, 11], marks: faceMarks(TEARS[pose.eyes && pose.eyes !== "open" ? "shut" : "open"]) }) +
    `<g transform="translate(0 ${-brow})"><g class="d-brows"><g class="d-brow-l">${oval(137, 108, 25, 12, BASE.cream, ` transform="rotate(${15 + browTilt} 137 108)"`)}</g><g class="d-brow-r">${oval(263, 108 - arch, 25, 12, BASE.cream, ` transform="rotate(${-15 - browTilt} 263 ${108 - arch})"`)}</g></g></g>` +
    pair +
    lidded +
    `${mark("M176 196 Q200 187 224 196 Q227 211 207 222 Q200 226 193 222 Q173 211 176 196Z", INK)}${oval(191, 201, 8, 3.6, "#fff", ' opacity=".55"')}` +
    `${mouths}${on.lip}${on.eyes}${crown}${hat}</g></g>`;
  if (crop === "head") return { back: "", legs: "", up: face, over: "" };
  const behind = (own: Tail) => (days === undefined && pose.tail !== false ? tail(pose.tail ?? own) : "");
  /* Where a finger is on him: a little more than all of him, in a few round pieces, so a thumb on an ear counts and one in the gap under his arm does too. All of them are drawn the same way round: where two that are not lie over each other there is a hole, and he had one in his chest. */
  const blob = (x: number, y: number, rx: number, ry = rx) => `M${r1(x - rx)} ${r1(y)}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0z`;
  const hit = (d: string) => (alive ? `<path class="d-hit" d="${d}" fill="none"/>` : "");
  const reach = [...(Object.values(arms) as Arm[]), late.l, late.r].map((a) => (a ? blob(...quad(a.s, a.e, a.p, 0.6), 34) + blob(...a.p, 38) : "")).join("");
  if (pose.curled) {
    /* he is longer lying down than he is wide standing up, so all of him is drawn a little smaller */
    const paw = (x: number, y: number, rx = 27, ry = 20, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn})">${oval(0, 0, rx, ry, BASE.dark)}<path d="M-15 -3l-2 9M-3 -1l-1 9" fill="none" stroke="${SHADE.dark}" stroke-width="5" stroke-linecap="round"/></g>`;
    const up =
      `<g transform="translate(${r1(200 * (1 - CURL))} ${r1(430 * (1 - CURL))}) scale(${CURL})">${form(LOAF, "coat", { shade: [-13, -8] })}${form(THIGH, "coat", { shade: [-13, -6], light: [6, 9] })}` +
      `${tail(TAIL_PILLOW)}${pose.hugs ? `<g transform="translate(8 129) scale(0.92)">${WATCH}</g>` : ""}<g transform="translate(-64 128)">${face}</g>${pose.hugs ? paw(272, 400, 25, 17, -8) + paw(352, 378, 18, 24, 24) : paw(262, 384)}</g>${hit(blob(202, 296, 206, 142))}`;
    return { back: "", legs: "", up, over: late.over ?? "" };
  }
  /* behind two keys what is seen of his belly between them is buff, as his ears are, and for the same reason: cream beside paper is no edge at all */
  const belly = (p: Palette) => (pose.deep ? mark(`M163 338C163 310 179 290 200 290C221 290 237 310 237 338V${LEANS.edge}H163Z`, p.cream) + mark(`M163 ${LEANS.edge}H237V${DEEP}H163Z`, p.buff) : oval(200, 338, 37, 48, p.cream));
  const trunk = `<g class="d-body">${form(pose.deep ? BODY_DEEP : BODY, "coat", { shade: [-11, -5], marks: belly })}${collar}</g>`;
  const his = pose.tail === false || days !== undefined ? null : pose.tail ?? TAIL_UP;
  const himself = hit(blob(200, 148, 172, 156) + "M104 236V430H296V236Z" + (his ? blob(...cubic(his, 0.6), 50) + blob(...his.d, 44) : "") + reach);
  /* what hangs from his neck stops where the floor is, and so does he */
  const floored = (drawn: string) => { const k = id(); return `<clipPath id="${k}"><path d="M-600-600H1000V429H-600Z"/></clipPath><g clip-path="url(#${k})">${drawn}</g>`; };
  if (pose.sat) {
    const sole = (x: number, turn: number) =>
      `<g transform="translate(${x} 402) rotate(${turn})">${dark(SOLE)}<g fill="${BASE.coat}"><ellipse cx="0" cy="8" rx="13.5" ry="10.5"/><circle cx="-17" cy="-7" r="5.6"/><circle cx="-6.2" cy="-16.5" r="5.8"/><circle cx="6.2" cy="-16.5" r="5.8"/><circle cx="17" cy="-7" r="5.6"/></g></g>`;
    const down = (drawn: string) => `<g transform="translate(0 ${SAT})">${drawn}</g>`;
    return { back: behind(TAIL_FLOOR), legs: "", up: `${down(arm(arms.l, "l") + arm(arms.r, "r"))}${floored(down(trunk))}${dark(SHIN_L)}${dark(SHIN_R)}${sole(110, -14)}${sole(290, 14)}${down(face + himself)}`, over: late.over ?? "" };
  }
  const up = `${shoulder(late.l)}${shoulder(late.r)}${arm(arms.l, "l")}${arm(arms.r, "r")}${trunk}${wired(pose.over ?? "", pose.over === LEAD ? on.ears : "")}${face}${wired(late.under ?? "", pose.crown === PHONES ? on.ears : "")}${arm(late.l, "l")}${arm(late.r, "r")}${alive && pose.over === COUNTER ? `<g class="d-cover" display="none">${arm(COVERS, "c")}</g>` : ""}${himself}`;
  /* thrown to one side he stands with his feet apart, and each leg still comes out from under him */
  const leg = (d: string, x: 1 | -1) => (throws ? `<g transform="translate(${x * throws.feet} 430) skewX(${x * 14}) translate(0 -430)">${form(d, "dark", { shade: [-8, -4] })}</g>` : form(d, "dark", { shade: [-8, -4] }));
  return {
    back: behind(TAIL_UP),
    legs: pose.deep ? "" : leg(LEG_L, -1) + leg(LEG_R, 1),
    up: throws ? floored(`<g transform="rotate(${throws.by} 200 396)">${up}</g>`) : up,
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
export function demosSvg(name: DemosPose, uid: string, days?: number, crop: DemosCrop = "full", line = 0, on: Dressed = BARE): string {
  const all = (l: DemosLayers) => `<g class="d-all">${l.back}${l.legs}<g class="d-up">${l.up}</g>${l.over}</g>`;
  const tail = days === undefined ? undefined : -1;
  const him = all(demosLayers(name, uid, { days: tail, crop, on }));
  if (!line) return him;
  const shape = all(demosLayers(name, `${uid}o`, { days: tail, crop, outline: true }))
    .replace(/(fill|stroke)="(?!none)[^"]*"/g, `$1="${LINE}"`)
    /* what is itself a line (a headband) is as much wider */
    .replace(/stroke-width="([\d.]+)"/g, (_, w: string) => `stroke-width="${r1(Number(w) + line * 2)}"`);
  return `<g stroke="${LINE}" stroke-width="${line * 2}" stroke-linejoin="round" stroke-linecap="round">${shape}</g>${him}`;
}
