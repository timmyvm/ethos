/**
 * The eight App Store pictures: their words, and how each is laid out.
 *
 * Demos says all but one of them (the interviewer says his own), the way he talks in the
 * app, and then the app shows it is so. Every screen is a photograph of the app
 * (marketing/store/screens.mjs). Demos and his tail are drawn by the app's own code
 * (components/demos) and the colours are its own (app/globals.css), so when they change
 * these change with them. In the first and the seventh he has stepped out of the screen,
 * bigger, in the same place. A number in a picture is read off the screen in it, and
 * `proves` is what has to be on that screen for the words over it to be true.
 *
 * His tail runs along the floor of all eight. Its first four stripes are his own, as they
 * always are; after them each is gold, one for every day in a row, and there are as many as
 * the phone in the last picture says, which dares them to count. So they are counted here
 * each time (`ledger`).
 *
 * Everything is in units of a picture 1320 wide. What stands on a screen is placed by where
 * the app has it (`at`), so the smaller phone lays itself out.
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const { build } = createRequire(`${root}/package.json`)("esbuild");
const { outputFiles } = await build({ stdin: { contents: `export * from "./components/demos/rig"; export * from "./components/demos/tail";`, resolveDir: root, loader: "ts" }, bundle: true, format: "esm", write: false, logLevel: "error" });
const { cropBox, demosSvg, tailMarkup, tallied } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString("base64")}`);

export const W = 1320;
const H = 2868;
/* The app's own colours, off its stylesheet, light and dark. */
const css = readFileSync(`${root}/app/globals.css`, "utf8");
const [light, dark] = [/^:root \{([^}]*)\}/m, /^\[data-dark\] \{([^}]*)\}/m].map((theme) => { const said = css.match(theme)[1]; return (name) => said.match(new RegExp(`--${name}: (#[0-9a-f]{6});`))[1]; });
const [GO, INK, QUIET, UM, PINK, BLUE, TEAL, VIOLET] = ["go", "ink", "ink-2", "um-ink", "pink", "blue", "teal", "violet"].map(light);
/* the vinyl's black, which is also the line round a phone; the top of the room's window; the rig's cream */
const BLACK = "#2a2523", NIGHT = "#17132f", CREAM = "#fff3e3", WHITE = "#ffffff";
/** Where the words and the phones start. */
const LEFT = 84;

/* ----------------------------------------------------------------- his tail */

/** The middle of it, where it lies on the floor. */
const FLOOR = 2682;
/** How many gold stripes there are in each picture from the second to the seventh. The last has what is left. */
const EACH = 13;
/** Along the floor of one picture: a gentle swell, the same in each, so that each has room for as many. */
const swell = (i) => [[0.25, 20], [0.5, 0], [0.75, -20], [1, 0]].map(([x, y]) => [(i + x) * W, FLOOR + y]);
/** and up the side of the last one, as it goes up the side of the phone in the app */
const UP = [[330, 20], [690, 4], [980, -74], [1150, -330], [1172, -640], [1140, -960], [1176, -1280], [1160, -1640], [1160, -2000]].map(([x, y]) => [7 * W + x, FLOOR + y]);

/** A smooth line through points, which may be near each other or far apart (a centripetal spline, or a turn has corners): points 6 apart, and how far along it each one is. */
function along(points) {
  const pts = [], s = [], beyond = (p, q) => p.map((v, k) => 2 * v - q[k]);
  const push = (q) => { const l = pts.at(-1); s.push(l ? s.at(-1) + Math.hypot(q[0] - l[0], q[1] - l[1]) : 0); pts.push(q); };
  for (let i = 0; i < points.length - 1; i++) {
    const [b, c] = [points[i], points[i + 1]], at = [points[i - 1] ?? beyond(b, c), b, c, points[i + 2] ?? beyond(c, b)];
    const u = [0]; for (let j = 1; j < 4; j++) u.push(u[j - 1] + Math.hypot(at[j][0] - at[j - 1][0], at[j][1] - at[j - 1][1]) ** 0.5);
    const n = Math.max(6, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 6));
    for (let j = 0; j < n; j++) {
      const t = u[1] + ((u[2] - u[1]) * j) / n, mix = (p, q, from, to) => p.map((v, k) => ((to - t) * v + (t - from) * q[k]) / (to - from));
      const [d, e, f] = [0, 1, 2].map((m) => mix(at[m], at[m + 1], u[m], u[m + 1]));
      push(mix(mix(d, e, u[0], u[2]), mix(e, f, u[1], u[3]), u[1], u[2]));
    }
  }
  push(points.at(-1));
  return { pts, s };
}

/** All of it, `days` long, from behind his hip in the first picture to its tip in the last. It goes down over the end of her line, `over`, and hides the time there whole. */
function layTail([x, y], days, over) {
  const down = Math.min(x + 146, over + 74), turn = Math.min(W - down, 200);
  /* it turns on to the floor in a quarter of a circle, wide enough that its inside edge is round too */
  const way = along([[x, y], [x + 92, y - 26], [x + 172, y + 18], [x + 186, y + 124], ...[0, 22.5, 45, 67.5].map((a) => [down + turn * (1 - Math.cos((a * Math.PI) / 180)), FLOOR - turn * (1 - Math.sin((a * Math.PI) / 180))]), [W, FLOOR], ...[1, 2, 3, 4, 5, 6].flatMap(swell), ...UP]);
  const border = (i) => way.s[way.pts.findIndex((q) => q[0] >= i * W)];
  const pitch = (border(2) - border(1)) / EACH, k = pitch / 44, stripe = 23 * k;
  /* A border is always half way between two stripes, so that none is cut in two and counted twice. As many are in the first picture as there is tail for. */
  const half = (pitch - stripe) / 2, first = Math.max(4, Math.round((border(1) + half - 66 * k) / pitch)), start = border(1) + half - first * pitch;
  const where = (s) => { const q = way.pts[way.s.findIndex((v) => v >= s)]; return q ? Math.floor(q[0] / W) : -1; };
  const each = Array.from({ length: 8 }, () => ({ own: 0, gold: 0 })), split = [];
  for (let i = 0; i < 4 + days; i++) { const a = where(start + i * pitch), b = where(start + i * pitch + stripe); if (a < 0 || a !== b) split.push(i); else each[a][i < 4 ? "own" : "gold"]++; }
  /* the proportions it has in the app (components/demos/tail.ts, `side`) */
  const wide = 68 * k;
  /* and where it is at the side of a picture without being on the floor: a scrap of it hangs in the one beside it */
  const stray = [...new Set(way.pts.filter(([a, b]) => { const side = Math.round(a / W); return side > 0 && side < 8 && Math.abs(a - side * W) < wide / 2 + 12 && b < FLOOR - 80; }).map(([a]) => Math.round(a / W)))];
  return { shape: { way, pitch, stripe, root: start, tip: 62 * k, wide, lift: 7 * k }, ledger: { each, split, stray, gold: each.reduce((n, e) => n + e.gold, 0) } };
}

/* ----------------------------------------------------- what a picture is made of */

let uid = 0;
const px = (o) => Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}:${typeof v === "number" ? `${Math.round(v * 100) / 100}px` : v}`).join(";");

/** The words. Each line starts where the ink of its first letter does (`INKED`), so an I and a y stand on one edge. */
const words = (lines, { size, y = 132, x = LEFT, color = WHITE, lead = 1 }) => `<h2 style="${px({ left: x, top: y, "font-size": size, color })};line-height:${lead}">${lines.map((l) => `<span>${l}</span>`).join("")}</h2>`;
const aside = (text, { y, color = WHITE }) => `<p style="${px({ left: LEFT, top: y, "font-size": 76, color })}">${text}</p>`;
const INKED = `<script>document.fonts.ready.then(() => { const c = document.createElement("canvas").getContext("2d"); for (const l of document.querySelectorAll("h2 > span, p")) { const s = getComputedStyle(l); c.font = s.fontWeight + " " + s.fontSize + " Lexend"; l.style.marginLeft = c.measureText(l.textContent.trim()[0]).actualBoundingBoxLeft + "px"; } document.body.dataset.inked = ""; });</script>`;

/** His feet, in parts of how tall he is; the middle of him and the tips of his ears, in parts of how wide. His tail comes from behind his right hip. */
const FEET = 0.956, MIDDLE = 208 / 420, EARS = 0.02, TALL = 450 / 420, HIP = [0.575, 0.855];
/**
 * Him, `w` wide, the top left of his box at x, y. `line` is the cream line he wears on a ground
 * that is nearly his own colour, `count` what his counter reads, `cut` how far down he is seen
 * when he is behind something, and `tail` whether he has his own short one with him.
 */
function him(pose, { x, y, w, line = 0, count, cut, tail = false }) {
  const box = cropBox(pose, "full"), wide = Number(box.split(" ")[2]);
  const drawn = demosSvg(pose, `p${uid++}`, tail ? undefined : -1, "full", (line / w) * wide);
  const svg = `<svg class="him" viewBox="${box}" style="${px({ left: x, top: y, width: w, height: w * TALL })}">${count ? tallied(drawn, Array(count).fill(0)) : drawn}</svg>`;
  return cut === undefined ? svg : `<div class="behind" style="${px({ height: cut })}">${svg}</div>`;
}
/** Where what the screen says ends, so many units further down. */
const below = (p, [, y, , h], room) => p.on(0, y + h)[1] + room;
/** Where he stands when he has stepped out of a screen: on the same spot, `most` wide, or as big as he can be `under` what the screen says over him. */
function stepped(s, p, most, under) {
  const [x, y, sw, sh] = s.at.him, [mx, feet] = p.on(x + sw * MIDDLE, y + sh * FEET), w = Math.min(most, (feet - below(p, under, 24)) / (TALL * FEET - EARS));
  return { x: mx - w * MIDDLE, y: feet - w * TALL * FEET, w };
}
/** A paw over the edge of something, as he has one over the edge of the record (components/record/Disc.tsx). */
const paw = (x, y, w, turn) => `<svg class="him" viewBox="-15 -12 31 26" style="${px({ left: x - w / 2, top: y, width: w, height: (w * 26) / 31 })};transform:rotate(${turn}deg)"><ellipse cx="0.8" cy="1.8" rx="14" ry="11.5" fill="#561A10"/><ellipse rx="13.5" ry="11" fill="#6E2518"/><path d="M-4.6 4.5V9.4M4 4.8V9.6" stroke="#561A10" stroke-width="2.4" stroke-linecap="round" fill="none"/></svg>`;

const EDGE = 18;
/**
 * A screen in a phone, which is a flat line round it and the hole at its top. `k` is how many units
 * a point of the screen is, or `w` how wide the phone is; it ends at `to`, behind the tail. What the
 * app leaves empty at the sides of a very wide phone is not shown. `on` is where a point of the
 * screen is in the picture.
 */
function phone(s, { x, y, k, w, to = FLOOR }) {
  const [cx, , cw] = s.at.column, z = k ?? (w - EDGE * 2) / cw, wide = cw * z + EDGE * 2, round = `${Math.round(wide * 0.135)}px`;
  return {
    html: `<div class="phone" style="${px({ left: x, top: y, width: wide, height: to - y, "border-width": EDGE, "border-radius": `${round} ${round} 0 0` })}"><img src="${s.src}" style="${px({ left: -cx * z, width: s.w * z })}"><i style="${px({ width: cw * z * 0.29, height: cw * z * 0.085, top: cw * z * 0.03 })}"></i></div>`,
    on: (sx, sy) => [x + EDGE + (sx - cx) * z, y + EDGE + sy * z],
    k: z,
  };
}
/** A piece of a screen with nothing round it: [x, y, width, height] in its points, k units to one. */
const piece = (s, [sx, sy, sw, sh], { x, y, k, ...style }) => `<div class="piece" style="${px({ left: x, top: y, width: sw * k, height: sh * k, ...style })}"><img src="${s.src}" style="${px({ left: -sx * k, top: -sy * k, width: s.w * k })}"></div>`;

/* --------------------------------------------------------------- the pictures */

/** the first phone, which he and his tail come out of */
const FIRST = { x: LEFT, y: 792, w: W - LEFT * 2, to: H + 6 };
/** and him, his headphones just inside the edge, and so is his tail where it goes out furthest: what is over the edge of one picture comes in at the side of the next (`stray`) */
const counting = (s) => { const d = stepped(s, phone(s, FIRST), 930, s.at.words); return { ...d, x: Math.min(d.x, W - d.w * 0.881 - 21, W - 292 - d.w * HIP[0]) }; };

/**
 * Each: its name, its words as they are read out, the screen it is of, what that screen has to say
 * for them to be true, its ground, and what is drawn behind his tail (`back`) and in front of it.
 */
export const FRAMES = [
  {
    name: "ums", says: "I count your ums.", of: "count", proves: ["Once more, for the ums."], ground: GO, line: 12,
    draw: (s) => ({
      back: words(["I count", `your <b class="um">ums<i>${s.reads.ums}</i></b>`], { size: 226 }) + phone(s, FIRST).html,
      front: him("count", { ...counting(s), count: s.reads.ums, line: 12 }),
    }),
  },
  {
    /* The room fills the phone, so it fills the picture, and he says it himself. */
    name: "pen", says: "Sell me this pen.", of: "pen", proves: ["Sell me this pen."], ground: NIGHT,
    draw: (s) => {
      const [cx, , cw] = s.at.column, box = { left: 52, top: 112, width: W - 104, height: 590 };
      return { back: `${piece(s, [cx + 1, 0, cw - 2, s.h], { x: 0, y: 0, k: W / (cw - 2) })}<div class="bubble" style="${px(box)}"><svg viewBox="0 0 100 62" style="${px({ left: 262, top: box.height - 6, width: 156, height: 97 })}"><path d="M0 0H100L27 58Q18 64 17 53Z" fill="#fff"/></svg></div>${words(["Sell me", "this pen."], { size: 250, y: 152, x: 132, color: INK })}` };
    },
  },
  {
    name: "said", says: "You said what?", of: "convince", proves: ["You said “it pays off eventually”", "Which year is eventually?"], ground: BLUE,
    draw: (s) => {
      /* So near that the marks at the far end of its bar are off the picture whole. He is so high that the line she is making is behind the tips of his cheeks (183 of his 420 down) and his mouth is over the tail, and so big that both sides of him are off the picture alike, which is from 1762: as big as there is room for under what the screen says. */
      const [cx] = s.at.column, [, ly, , lh] = s.at.line, p = phone(s, { x: LEFT, y: 632, k: (W + 6 - LEFT - EDGE) / (s.at.marks[0] - cx) });
      const cheeks = 183 / 420, line = p.on(0, ly + lh / 2)[1], w = Math.min(1800, Math.max(1762, (line - below(p, s.at.tip, 14)) / (cheeks - EARS)));
      return {
        back: words(["You said", "what?"], { size: 240 }) + p.html + him("focused", { x: W / 2 - w * MIDDLE, y: line - w * cheeks, w }),
        /* high enough that the foot of every stripe can still be seen, and counted */
        front: paw(322, FLOOR - 206, 268, -6) + paw(998, FLOOR - 214, 268, 6),
      };
    },
  },
  {
    /* Her record with today's cut into it, and only the record of that screen, bigger than the phone. It stands on the tail. */
    name: "record", says: "This is you talking. 21 times.", of: "record", proves: ["21"], ground: WHITE,
    draw: (s) => {
      const [dx, dy, dw, dh] = s.at.disc, top = s.at.him[1] - 6, foot = dy + dh, k = 1392 / dw;
      return { back: piece(s, [dx - 8, top, dw + 16, foot - top + 1], { x: W / 2 - (dw / 2 + 8) * k, y: FLOOR - 62 - (foot - top) * k, k }) + words(["This is you", "talking."], { size: 214, color: INK }) + aside(`${s.reads.recordings} times.`, { y: 600, color: QUIET }) };
    },
  },
  {
    name: "actually", says: "Well, actually…", of: "actually", proves: ["One thing you said was wrong.", "waiting for a marshmallow makes you successful"], ground: TEAL,
    draw: (s) => {
      /* He has come up behind the phone to say so. All of the card is over the tail, and his ears are under the words. */
      const at = { x: 55, w: 1210 }, y = Math.min(1470, FLOOR - 150 - below(phone(s, { ...at, y: 0 }), s.at.card, 0)), edge = y + 10, w = Math.min(1180, (edge - 652) / (300 / 420 - EARS));
      return { back: words(["Well,", "actually…"], { size: 236 }) + him("speak", { x: 700 - w * MIDDLE, y: edge - (w * 300) / 420, w, cut: edge }) + phone(s, { ...at, y }).html };
    },
  },
  {
    /* The sheet alone, and him tucked up in it with his paws over the edge. All of him is inside its corners, and his own tail is under it: the one along the floor is the only one there is. */
    name: "better", says: "Very tired? Shattered.", of: "word", proves: ["very tired", "shattered", "Say this instead"], ground: VIOLET,
    draw: (s) => {
      /* from a point inside its own edges, or a hair of the page behind it comes too */
      const [x, y, wide] = s.at.sheet, [sx, sy, sw] = [x + 1, y + 1, wide - 2], [, ly, , lh] = s.at.last, k = 1228 / sw, top = FLOOR - 124 - (ly + lh - sy) * k, w = 980, nose = 600;
      return {
        back: words([`<s>very tired</s>`, "shattered."], { size: 232 }) + him("asleep", { x: nose - w * 0.356, y: top + 156 - w * TALL * FEET, w, tail: true })
          + piece(s, [sx, sy, sw, (FLOOR - top) / k], { x: (W - sw * k) / 2, y: top, k, "border-radius": "60px 60px 0 0" })
          + paw(nose - 202, top - 52, 167, -5) + paw(nose + 202, top - 52, 167, 5),
      };
    },
  },
  {
    /* The recorder in the dark, from its topic down to its key and with no phone round it. */
    name: "minute", says: "Got a minute?", of: "minute", proves: ["Whether you can leave a party without saying bye", "0:41", "1:00"], ground: dark("ground"), dark: true,
    draw: (s) => {
      const { topic, tip } = s.at, [lx] = s.at.line, [, ky, , kh] = s.at.key, from = topic[1] - 8, to = ky + kh + 26, y = 706, k = (FLOOR - 80 - y) / (to - from), x = LEFT - lx * k, p = { on: (sx, sy) => [x + sx * k, y + (sy - from) * k] };
      /* as big as there is room for under the topic, or under what to do with it where that is long enough to reach him */
      const most = stepped(s, p, 640, topic), he = p.on(tip[0] + tip[2], 0)[0] + 16 > most.x + most.w * 0.13 ? stepped(s, p, 640, tip) : most;
      return { back: piece(s, [0, from, s.w, to - from], { x, y, k }) + words(["Got a", "minute?"], { size: 240 }) + him("clock", he) };
    },
  },
  {
    name: "stripe", says: "A stripe a day. Count them. I did.", of: "hundred", proves: ["days in a row"], ground: BLUE,
    draw: (s) => ({ back: words(["A stripe", "a day."], { size: 240 }) + aside("Count them. I did.", { y: 654 }) + phone(s, { x: LEFT, y: 840, w: 960, to: FLOOR - 34 }).html }),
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
h2 { position: absolute; font-weight: 800; letter-spacing: -0.018em; white-space: nowrap; }
h2 > span { display: block; width: fit-content; }
p { position: absolute; font-weight: 700; line-height: 1.2; letter-spacing: -0.012em; white-space: nowrap; }
.him, .tail { position: absolute; overflow: visible; }
.behind { position: absolute; left: 0; top: 0; width: 100%; overflow: hidden; }
.phone { position: absolute; overflow: hidden; border: 0 solid ${BLACK}; border-bottom: 0 !important; background: #fff; }
.phone img, .piece img { position: absolute; top: 0; display: block; max-width: none; }
.phone > i { position: absolute; left: 50%; transform: translateX(-50%); border-radius: 99px; background: ${BLACK}; }
.piece { position: absolute; overflow: hidden; }
.bubble { position: absolute; border-radius: 72px; background: #fff; }
.bubble svg { position: absolute; overflow: visible; }
/* ums he has caught, marked as the app marks one, and how many */
.um { position: relative; display: inline-block; margin-left: -0.03em; padding: 0 0.12em 0.03em 0.11em; border-radius: 0.17em; background: #fff; color: ${UM}; line-height: 0.98; font-weight: 800; }
.um i { position: absolute; right: -0.7em; top: -0.66em; width: 1.5em; height: 1.5em; display: grid; place-items: center; border-radius: 50%; background: ${PINK}; box-shadow: 0 0 0 0.13em ${GO}; color: #fff; font: 800 0.3em/1 Lexend; letter-spacing: 0; }
/* what she said, struck out, as Say it better has it */
s { position: relative; color: rgb(255 255 255 / 0.5); text-decoration: none; }
s::after { content: ""; position: absolute; left: 0.02em; right: -0.03em; top: 0.685em; height: 0.08em; border-radius: 0.05em; background: #fff; }
/* the dark theme lifts his darkest parts, so that he has feet (app/globals.css) */
.frame[data-dark] { --demos-dark: ${dark("demos-dark")}; --demos-dark-lo: ${dark("demos-dark-lo")}; }
.d-mouth { display: none; } .d-mouth[data-rest] { display: inline; }
.d-tally { display: none; } .d-tally:last-of-type { display: inline; }
`;

/**
 * The pages, one a picture, for the phone whose screens `shot(name)` has: { src, w, h, at, reads, text }.
 * `wide` by `tall` is how big a picture is in its own pixels.
 */
export function pages({ shot, wide, tall }) {
  const { days } = shot("hundred").reads, first = shot("count"), d = counting(first);
  const { shape, ledger } = layTail([d.x + d.w * HIP[0], d.y + d.w * TALL * HIP[1]], days, phone(first, FIRST).on(first.at.end[0], 0)[0]);
  const tail = (i, line) => {
    const svg = tailMarkup(shape, days, `t${uid++}`), all = svg.match(/data-t="out" d="([^"]*)"/)[1];
    return `<svg class="tail" width="${W}" height="${H}" viewBox="${i * W} 0 ${W} ${H}" style="left:0;top:0">${line ? `<path d="${all}" fill="${CREAM}" stroke="${CREAM}" stroke-width="${line * 2}" stroke-linejoin="round"/>` : ""}${svg}</svg>`;
  };
  const html = FRAMES.map((f, i) => {
    const s = shot(f.of), { back, front = "" } = f.draw(s);
    return `<!doctype html><html lang="en"><meta charset="utf-8"><title>${f.says}</title><style>${CSS}html, body { width: ${wide}px; height: ${tall}px; overflow: hidden; } .frame { transform: scale(${wide / W}); }</style><section class="frame"${f.dark ? " data-dark" : ""} style="background:${f.ground}">${back}${tail(i, f.line)}${front}</section>${INKED}</html>`;
  });
  /** what a picture says that its screen does not */
  const untrue = FRAMES.flatMap((f) => { const says = shot(f.of).text; return f.proves.filter((t) => !says.includes(t)).map((t) => `${f.name}: its screen does not say “${t}”`); });
  return { html, ledger, days, untrue };
}
