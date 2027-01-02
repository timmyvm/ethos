/**
 * The eight App Store pictures: their words, and how each is laid out.
 *
 * There is no phone in them and nothing behind them. A picture is the app itself, at its full
 * size, under one line that Demos says the way he talks in the app; in two of them, a room, the
 * screen is the whole picture. Every screen is a photograph of the app (marketing/store/screens.mjs).
 * Demos is drawn by the app's own code (components/demos) and the colours are its own
 * (app/globals.css), so when they change these change with them. He is in three of the eight,
 * where something happens. A number in a picture is read off the screen in it, and `proves` is
 * what has to be on that screen for the words over it to be true.
 *
 * They are one week of one person's. What she says in the first is what is scored in the second,
 * and the score it gets is in the seventh's month, on its Friday.
 *
 * And one line goes through all of them: her. It begins with her first um, goes along the foot of
 * every picture, and in the last it is cut into her record. Every um in it has its number, and that
 * picture says how many there were, so they are counted here each time (`ledger`). The room with the
 * pen has none: nothing is counted in there.
 *
 * Everything is in units of a picture 1320 wide, and the second size is the same one drawn smaller.
 * What stands on a screen is placed by where the app has it (`at`).
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const { build } = createRequire(`${root}/package.json`)("esbuild");
const { outputFiles } = await build({ stdin: { contents: `export * from "./components/demos/rig";`, resolveDir: root, loader: "ts" }, bundle: true, format: "esm", write: false, logLevel: "error" });
const { cropBox, demosSvg, tallied } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString("base64")}`);

export const W = 1320;
const H = 2868;
/** The phone they are photographed on, in its own points: both sizes the store asks for are its shape. */
export const PHONE = { w: 402, h: 874 };
/* The app's own colours, off its stylesheet, light and dark. */
const css = readFileSync(`${root}/app/globals.css`, "utf8");
const [light, dark] = [/^:root \{([^}]*)\}/m, /^\[data-dark\] \{([^}]*)\}/m].map((theme) => { const said = css.match(theme)[1]; return (name) => said.match(new RegExp(`--${name}: (#[0-9a-f]{6});`))[1]; });
const [INK, QUIET_INK, PINK, GOOD, GOLD, BLUE] = ["ink", "ink-2", "pink", "good", "gold", "blue-ink"].map(light), WHITE = "#ffffff";
/* what stands in a booth reads the dark ones, in both themes, and so does the booth */
const [BOOTH, RING1, RING2, EDGE, UNLIT, SAID, DIM, CHIP, CHIP_INK, QUIET] = ["booth", "booth-2", "booth-3", "booth-edge", "unlit", "ink", "ink-2", "um", "um-ink", "blue-ink"].map(dark);
/** Where the words start, and the app under them. */
const LEFT = 100, WIDE = W - LEFT * 2;

/* ---------------------------------------------------------------- the line */

/** The foot of every picture, and the middle of the line on it. */
const FOOT = 2562, MID = 2728;
/** So many of it to a picture, so that the side of one is always between two bars. */
const SLOTS = 56, STEP = W / SLOTS, BAR = 15, DOT = 14;
/** Where in each picture she says an um, in parts of it: her five in the first, and never one near a side. In the third nobody is counting, and in the fifth it is being recorded. */
const UMS = [[0.083, 0.245, 0.46, 0.63, 0.81], [0.66], [], [0.74], [0.3, 0.72], [0.42], [0.6]];
/** and in the last, how far round her record, in turns from the foot of it */
const LAST = 0.44;

/** What she says, as the app draws talking: a bar for what somebody says and a dot for what nobody does, in words and breaths. After a sentence the quiet is a clean one, and those are blue. The same every time. */
function talking(from, to, ums) {
  let seed = 41; const any = (a, b) => { seed = (seed * 16807) % 2147483647; return a + ((seed % 9973) / 9973) * (b - a); }, whole = (a, b) => Math.floor(any(a, b + 1));
  const all = []; let words = whole(3, 6);
  while (all.length < to - from) {
    const n = whole(2, 5), loud = any(0.5, 1);
    for (let i = 0; i < n; i++) all.push(Math.max(0.2, loud * (0.45 + 0.55 * Math.sin((Math.PI * (i + 0.7)) / (n + 0.4))) * any(0.82, 1.1)));
    if (--words > 0) all.push("."); else { const clean = any(0, 1) > 0.45; all.push(".", ...Array(whole(2, 4)).fill(clean ? "quiet" : "."), "."); words = whole(3, 6); }
  }
  const line = all.slice(0, to - from);
  /* an um stands by itself: a breath, the um, a breath */
  for (const um of ums) { const i = um - from; if (i) line[i - 1] = "."; line[i] = "um"; line[i + 1] = "."; }
  return line;
}

/** It, from her first um to the top of her record: what each place on it is, where, and which way is up there. Up is out from the record as it goes round it. */
function layLine({ cx, cy, r }) {
  const round = Math.round((2 * Math.PI * r) / STEP), straight = Math.ceil((7 * W + cx) / STEP) - 0.5, last = Math.round(straight + round * LAST);
  const ums = [...UMS.flatMap((all, i) => all.map((part) => Math.floor((i + part) * SLOTS))), last], first = ums[0];
  const said = talking(first, straight + round * 0.56, ums), places = [];
  for (let j = first; ; j++) {
    const x = (j + 0.5) * STEP, over = x - (7 * W + cx), is = said[j - first] ?? "ahead";
    if (over <= 0) { places.push({ is, x, y: MID, turn: 0 }); continue; }
    const a = over / r; if (a > Math.PI && cx + Math.sin(a) * r < -40) break;
    places.push({ is, x: 7 * W + cx + Math.sin(a) * r, y: cy + Math.cos(a) * r, turn: -a, round: true });
  }
  const mine = places.filter((p) => p.is === "um").map((p) => (p.round ? 7 : Math.floor(p.x / W)));
  return { places, ledger: { each: Array.from({ length: 8 }, (_, i) => mine.filter((m) => m === i).length), split: places.filter((p) => p.is === "um" && Math.min(p.x % W, W - (p.x % W)) < 60).length } };
}
/** What there is of it in picture `i`, its ums numbered. */
function drawn(places, i) {
  let n = 0;
  const marks = places.map((p) => {
    const um = p.is === "um" ? ++n : 0, x = p.x - i * W; if (x < -60 || x > W + 60 || (p.round && i < 7)) return "";
    const at = `translate(${x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${((p.turn * 180) / Math.PI).toFixed(2)})`, tall = um ? 166 : typeof p.is === "number" ? Math.max(BAR, p.is * 148) : 0;
    if (!tall) return `<circle transform="${at}" r="${DOT / 2}" fill="${p.is === "quiet" ? QUIET : p.is === "ahead" ? UNLIT : SAID}"/>`;
    return `<g transform="${at}"><rect x="${-BAR / 2}" y="${-tall / 2}" width="${BAR}" height="${tall}" rx="${BAR / 2}" fill="${um ? PINK : SAID}"/>${um ? `<g transform="translate(0 ${-tall / 2 - 10}) rotate(${((-p.turn * 180) / Math.PI).toFixed(2)})"><circle r="29" fill="${PINK}"/><text y="12.500" text-anchor="middle" fill="#fff" style="font: 800 35px Lexend">${um}</text></g>` : ""}</g>`;
  });
  return `<svg class="line" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${marks.join("")}</svg>`;
}
/** What it stands on: the app's ink, right across. On a ground that is nearly as dark it has the line every booth has. */
const foot = ({ ledge, is = BOOTH }) => `<div class="foot" style="${px({ top: FOOT, height: H + 6 - FOOT, background: is })}${ledge ? `;border-top:4px solid ${EDGE}` : ""}"></div>`;

/* ----------------------------------------------------- what a picture is made of */

let uid = 0;
const px = (o) => Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}:${typeof v === "number" ? `${Math.round(v * 100) / 100}px` : v}`).join(";");

/** The words. Each line starts where the ink of its first letter does (`INKED`), so an I and a y stand on one edge. */
const words = (lines, { size, y = 112, x = LEFT, color = WHITE, lead = 1 }) => `<h2 style="${px({ left: x, top: y, "font-size": size, color })};line-height:${lead}">${lines.map((l) => `<span>${l}</span>`).join("")}</h2>`;
const aside = (text, { y, color = WHITE }) => `<p style="${px({ left: LEFT, top: y, "font-size": 76, color })}">${text}</p>`;
/** Those at the top of a picture, as big and as high up in every one that has them, and what he says after. Words the app wrote are as long as they are: where a line of them is wider than the app under it they are a size down. */
const TOP = 90, SIZE = 204;
const says = (lines, { size = SIZE, color = WHITE, then, quiet = DIM } = {}) => words(lines, { size, y: TOP + (SIZE - size) * 0.17, color }) + (then ? aside(then, { y: TOP + size * lines.length + 40, color: quiet }) : "");
const INKED = `<script>document.fonts.ready.then(() => { const c = document.createElement("canvas").getContext("2d"); for (const l of document.querySelectorAll("h2 > span, p")) { const s = getComputedStyle(l); c.font = s.fontWeight + " " + s.fontSize + " Lexend"; l.style.marginLeft = c.measureText(l.textContent.trim()[0]).actualBoundingBoxLeft + "px"; } document.body.dataset.inked = ""; });</script>`;

/** His feet, in parts of how tall he is; the middle of him and the tips of his ears, in parts of how wide. */
const FEET = 0.956, TALL = 450 / 420;
/** Him, `w` wide, the top left of his box at x, y. `count` is what his counter reads, and `mouth` which of his own he has on for it. */
function him(pose, { x, y, w, count, mouth }) {
  let svg = demosSvg(pose, `p${uid++}`, undefined, "full", 0);
  if (mouth) svg = svg.replace(' data-rest=""', "").replace(`data-m="${mouth}"`, `data-m="${mouth}" data-rest=""`);
  return `<svg class="him" viewBox="${cropBox(pose, "full")}" style="${px({ left: x, top: y, width: w, height: w * TALL })}">${count ? tallied(svg, Array(count).fill(0)) : svg}</svg>`;
}
/** A piece of a screen: [x, y, width, height] in its points, k units to one. */
const piece = (s, [sx, sy, sw, sh], { x, y, k, ...style }) => `<div class="piece" style="${px({ left: x, top: y, width: sw * k, height: sh * k, ...style })}"><img src="${s.src}" style="${px({ left: -sx * k, top: -sy * k, width: s.w * k })}"></div>`;
/** The app's own page from one height of it to another, its parts as wide as the words over them, ending at `to`: all of its width, or `beside` so much either side of them. */
function page(s, from, until, to, beside = s.at.booth[0]) {
  const [bx, , bw] = s.at.booth, k = WIDE / bw;
  return piece(s, [bx - beside, from, bw + beside * 2, until - from], { x: LEFT - beside * k, y: to - (until - from) * k, k });
}
/** The whole of a screen, side to side, `down` so much. What is over it is the wall it has at its top. */
const room = (s, down) => piece(s, [0, 0, s.w, s.h], { x: 0, y: down, k: W / s.w });
/** the flat rings every instrument in the app stands in */
const rings = (x, y, all) => `<svg class="line" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${all.map(([r, fill]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`).join("")}</svg>`;
const bottom = ([, y, , h]) => y + h;

/* --------------------------------------------------------------- the pictures */

/** her record in the last one, and how far out from it the line goes round */
const RECORD = { cx: W / 2, r: 752, rim: 604 };
RECORD.cy = MID - RECORD.r;

/**
 * Each: its name, its words as they are read out, the screen it is of, what that screen has to say
 * for them to be true, its ground, and what is drawn behind its foot (`back`) and in front of it.
 */
export const FRAMES = [
  {
    /* The booth fills the picture: what she said, and him on the ledge under it, who has every one of them. */
    name: "ums", says: "I count your ums. Likes too. Like, constantly.", of: "count", proves: ["Um", "like"], ground: BOOTH, foot: { ledge: true },
    draw: (s) => {
      const [bx, , bw] = s.at.booth, [, sy, , sh] = s.at.says, z = WIDE / (bw - 32), from = 740, until = from + (sh + 12) * z, cy = 2080, w = 1150;
      return {
        back: rings(720, cy, [[Math.min(760, cy - until - 20), RING1], [Math.min(560, cy - until - 220), RING2]])
          + says(["I count", `your <b class="um">ums<i>${s.reads.ums}</i></b>.`], { then: "Likes too. Like, constantly." })
          + piece(s, [bx + 8, sy - 6, bw - 16, sh + 12], { x: LEFT - 8 * z, y: from, k: z }),
        front: him("count", { x: 170, y: FOOT + 1 - w * TALL * FEET, w, count: s.reads.ums, mouth: "smirk" }),
      };
    },
  },
  {
    name: "score", says: "Then I score it. Out of 1000. No pressure.", of: "score", proves: ["664", "of 1000", "Fillers", "Pace", "Pausing"], ground: WHITE,
    draw: (s) => ({ back: says(["Then I", "score it."], { color: INK, then: "Out of 1000. No pressure.", quiet: QUIET_INK }) + page(s, s.at.booth[1], bottom(s.at.last), FOOT - 34) }),
  },
  {
    /* The room fills the phone, so it fills the picture, and he says it himself. */
    name: "pen", says: "Sell me this pen.", of: "pen", proves: ["Sell me this pen."], ground: "#5a45a0",
    draw: (s) => {
      const box = { left: LEFT, top: 100, width: WIDE, height: 504 };
      return { back: room(s, 66) + `<div class="bubble" style="${px(box)}"><svg viewBox="0 0 100 62" style="${px({ left: 300, top: box.height - 6, width: 156, height: 97 })}"><path d="M0 0H100L27 58Q18 64 17 53Z" fill="#fff"/></svg></div>` + words(["Sell me", "this pen."], { size: 196, x: LEFT + 74, y: 100 + 54, color: INK }) };
    },
  },
  {
    /* His room. What it says at its head is taken off it and said as big as everything else here is. */
    name: "argue", says: "University is worth the debt. Take a side. I’ll take the other.", of: "argue", proves: ["University is worth the debt", "Take a side. I’ll take the other."], ground: "#55160c",
    draw: (s) => ({ back: room(s, FOOT - 44 - (bottom(s.at.keys) * W) / s.w) + words(["University", "is worth", "the debt"], { size: SIZE, y: 190 }) + aside("Take a side. I’ll take the other.", { y: 190 + SIZE * 3 + 40 }) }),
  },
  {
    /* What the app asked for, and the recorder it is said into, whole. */
    name: "minute", says: "Explain how a group chat falls apart. You’ve got a minute.", of: "minute", proves: ["Explain how a group chat falls apart", "0:41"], ground: BLUE,
    draw: (s) => {
      const k = WIDE / s.at.booth[2];
      return { back: says(["Explain how", "a group chat", "falls apart"], { size: 169, then: "You’ve got a minute.", quiet: WHITE }) + piece(s, s.at.booth, { x: LEFT, y: FOOT - 44 - s.at.booth[3] * k, k, "border-radius": `${28 * k}px` }) };
    },
  },
  {
    /* A better word is green in the app, and so is this. The sheet comes up from the foot, and he is asleep on the edge of it. */
    name: "better", says: "Very tired? Running on fumes.", of: "word", proves: ["very tired", "running on fumes", "Say it like this"], ground: GOOD,
    draw: (s) => {
      const [x, y, wide] = s.at.sheet, [sx, sy, sw] = [x + 1, y + 1, wide - 2], k = WIDE / (wide - 32), sh = bottom(s.at.last) + 24 - sy, top = FOOT - sh * k;
      /* asleep he is low in his box, and what he is dreaming is over him: the top of that is 0.313 of how wide he is down it */
      const floor = TALL * 0.9625, w = (top - 738) / (floor - 0.313);
      return {
        back: says(["<s>Very tired</s>", "Running", "on fumes"]) + him("asleep", { x: W / 2 - w / 2, y: top + 5 - w * floor, w })
          + piece(s, [sx, sy, sw, sh], { x: (W - sw * k) / 2, y: top, k, "border-radius": "64px 64px 0 0" }),
      };
    },
  },
  {
    /* Gold is for a best, and she has one. The Log comes up from the foot as its own page. */
    name: "log", says: "Up 51. So far.", of: "log", proves: ["since day 1", "first score"], ground: GOLD,
    draw: (s) => {
      const [, from, bw] = s.at.booth, to = FOOT - 34, until = s.reads.weeks[0] + 4, top = to - ((until - from) * WIDE) / bw - 48;
      return { back: says([`Up ${s.reads.up}.`, "So far."], { color: INK }) + `<div class="sheet" style="${px({ left: LEFT - 48, top, width: WIDE + 96, height: FOOT - top + 4 })}"></div>` + page(s, from, until, to, 6) };
    },
  },
  {
    /* And it goes on her record. The line comes off the foot and round it: that is the next groove. */
    name: "record", says: "This goes on the record. 11 ums and a like. I counted.", of: "record", proves: ["Talk", "41 of 45"], ground: BOOTH, foot: null,
    draw: (s, { ums, likes }) => {
      const { cx, cy, rim } = RECORD, [dx, dy, dw] = s.at.disc, k = (rim * 2) / dw;
      return { back: rings(cx, cy, [[rim + 250, RING1], [rim + 34, RING2]]) + says(["This goes", "on the", "record."], { then: `${ums} ums and ${likes === 1 ? "a like" : `${likes} likes`}. I counted.` }) + piece(s, [dx, dy, dw, dw], { x: cx - rim, y: cy - rim, k, "border-radius": "50%" }) };
    },
  },
];
/** the screens they are made of */
export const SHOTS = FRAMES.map((f) => f.of);

/* ------------------------------------------------------------------- the page */

const CSS = `
@font-face { font-family: Lexend; src: url("${pathToFileURL(path.join(root, "native/www/lexend-latin.woff2")).href}") format("woff2"); font-weight: 100 900; }
:root { --font-lexend: Lexend; }
* { margin: 0; box-sizing: border-box; }
body { font-family: Lexend, sans-serif; text-rendering: geometricPrecision; }
.frame { position: absolute; left: 0; top: 0; width: ${W}px; height: ${H + 6}px; overflow: hidden; transform-origin: 0 0; }
h2 { position: absolute; font-weight: 800; letter-spacing: -0.012em; white-space: nowrap; }
h2 > span { display: block; width: fit-content; }
p { position: absolute; font-weight: 600; line-height: 1.2; letter-spacing: -0.008em; white-space: nowrap; }
.him, .line { position: absolute; left: 0; top: 0; overflow: visible; }
.foot { position: absolute; left: 0; width: 100%; }
.piece img { position: absolute; top: 0; display: block; max-width: none; }
.piece { position: absolute; overflow: hidden; }
.bubble { position: absolute; border-radius: 72px; background: #fff; }
.sheet { position: absolute; border-radius: 128px 128px 0 0; background: #fff; }
.bubble svg { position: absolute; overflow: visible; }
/* ums he has caught, marked as the front door marks one, and how many */
.um { position: relative; display: inline-block; margin-left: -0.02em; padding: 0 0.11em 0.05em 0.1em; border-radius: 0.15em; background: ${CHIP}; color: ${CHIP_INK}; line-height: 1; font-weight: 800; }
.um i { position: absolute; right: -0.72em; top: -0.5em; width: 1.5em; height: 1.5em; display: grid; place-items: center; border-radius: 50%; background: ${PINK}; color: #fff; font: 800 0.3em/1 Lexend; letter-spacing: 0; }
/* what she said, struck out, as Say it better has it */
s { position: relative; color: rgb(255 255 255 / 0.62); text-decoration: none; }
s::after { content: ""; position: absolute; left: 0.02em; right: -0.02em; top: 0.655em; height: 0.075em; border-radius: 0.05em; background: #fff; }
.d-mouth { display: none; } .d-mouth[data-rest] { display: inline; }
.d-tally { display: none; } .d-tally:last-of-type { display: inline; }
`;

/**
 * The pages, one a picture, for the phone whose screens `shot(name)` has: { src, w, h, at, reads, text }.
 * `wide` by `tall` is how big a picture is in its own pixels.
 */
export function pages({ shot, wide, tall }) {
  const { places, ledger } = layLine(RECORD), counted = ledger.each.reduce((a, b) => a + b, 0), { ums, likes } = shot("count").reads;
  const html = FRAMES.map((f, i) => {
    const { back, front = "" } = f.draw(shot(f.of), { ums: counted - likes, likes });
    return `<!doctype html><html lang="en"><meta charset="utf-8"><title>${f.says}</title><style>${CSS}html, body { width: ${wide}px; height: ${tall}px; overflow: hidden; } .frame { transform: scale(${wide / W}); }</style><section class="frame" style="background:${f.ground}">${back}${f.foot === null ? "" : foot(f.foot ?? {})}${drawn(places, i)}${front}</section>${INKED}</html>`;
  });
  /** what a picture says that its screen does not */
  const untrue = FRAMES.flatMap((f) => { const has = shot(f.of).text; return f.proves.filter((t) => !has.includes(t)).map((t) => `${f.name}: its screen does not say “${t}”`); });
  if (ledger.each[0] !== ums) untrue.push(`ums: the app counted ${ums} in what she says, and the line under it has ${ledger.each[0]}`);
  return { html, ledger: { ...ledger, counted }, untrue };
}
