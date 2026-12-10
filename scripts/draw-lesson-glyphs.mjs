/**
 * The fifteen lessons' glyphs (#559): one colour, drawn in two or three
 * strengths of it, the way a hierarchical symbol is drawn. Each file is
 * black at full strength for the part that names the lesson and at
 * SECONDARY (or TERTIARY) for what stands behind it, so the app paints
 * it as a CSS mask in whatever ink its ground asks for: white on Today's
 * card and the recorder's topic card, the stage's ink on Up next and the
 * lesson page, the family's own deep tone on its pale tile in the list
 * (`.lesson-glyph`, components/lessons/LessonGlyph.tsx). No colour lives
 * in a file, so no ground needs a disc to keep a glyph from melting.
 *
 * The grid is 96 square; every glyph keeps 4u of air at its widest and
 * fills about 80u, its parts rounded (pills, round joins, round caps).
 *
 *   node scripts/draw-lesson-glyphs.mjs
 *
 * writes public/lessons/<lesson id>.svg. The files are committed;
 * lib/lesson-glyphs.test.ts fails while one differs from what this would
 * write. A changed file keeps its path, so bump CACHE in public/sw.js.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** What stands behind: the glass, the track, the far bubble. */
export const SECONDARY = 0.36;
/** The cube's lit side, between the two. */
export const TERTIARY = 0.66;

const n = (v) => Math.round(v * 100) / 100;
const alpha = (o) => (o < 1 ? ` opacity="${o}"` : "");
const pill = (x, y, w, h, r, o = 1) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(r)}"${alpha(o)}/>`;
const dot = (cx, cy, r, o = 1) => `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}"${alpha(o)}/>`;
const shape = (d, o = 1, extra = "") => `<path d="${d}"${alpha(o)}${extra}/>`;
/** A polygon with round joins: its fill and a stroke of the same black, one strength for both. */
const poly = (pts, o = 1, round = 6) =>
  `<g${alpha(o)}><path d="M${pts.map((p) => p.map(n).join(",")).join("L")}Z" stroke="#000" stroke-width="${round}" stroke-linejoin="round"/></g>`;
const stroke = (d, w, o = 1) =>
  `<path d="${d}" fill="none" stroke="#000" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${alpha(o)}/>`;
/** A polygon pulled in toward its centre, so neighbouring faces part by a hairline of ground. */
const inset = (pts, by) => {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  return pts.map(([x, y]) => {
    const d = Math.hypot(x - cx, y - cy);
    return [x - ((x - cx) / d) * by, y - ((y - cy) / d) * by];
  });
};
/** A point on a circle, the angle in degrees counter-clockwise from three o'clock. */
const on = (cx, cy, r, deg) => [cx + r * Math.cos((deg * Math.PI) / 180), cy - r * Math.sin((deg * Math.PI) / 180)];

const S = SECONDARY;

/** Each lesson's glyph: the markup inside its 96u square. */
export const LESSON_GLYPHS = {
  /* ---------------- Pausing ---------------- */

  /* Finish, then go quiet: the voice falling away into its full stop. */
  "the-landing": [
    pill(6, 22, 10, 52, 5, S),
    pill(21, 28, 10, 40, 5, S),
    pill(36, 34, 10, 28, 5, S),
    pill(51, 40, 10, 16, 5, S),
    dot(78, 48, 12),
  ].join(""),

  /* Pause between sentences: a sentence, the pause, the next one. */
  "inside-or-after": [pill(4, 42, 24, 12, 6, S), pill(68, 42, 24, 12, 6, S), pill(35, 24, 11, 48, 5.5), pill(50, 24, 11, 48, 5.5)].join(""),

  /* The two-second pause: an hourglass, its glass behind its sand. */
  "the-long-one": [
    poly([[25, 20], [71, 20], [53, 48], [71, 76], [25, 76], [43, 48]], S, 5),
    poly([[33, 74], [63, 74], [48, 60]], 1, 6),
    poly([[38, 33], [58, 33], [48, 45]], 1, 5),
    pill(46.5, 44, 3, 18, 1.5),
    pill(17, 8, 62, 12, 6),
    pill(17, 76, 62, 12, 6),
  ].join(""),

  /* ---------------- Fillers ---------------- */

  /* Your first sentence: the opening quote, its first mark the strong one. */
  "the-cold-open": (() => {
    const mark = (cx) =>
      `M${cx - 12},56 C${cx - 12},40 ${cx - 4},28 ${cx + 10},21 L${cx + 13},28 C${cx + 5},33 ${cx + 1},38 ${cx},44 A12 12 0 1 1 ${cx - 12},56 Z`;
    return `<g transform="translate(48 48) scale(1.32) translate(-47.5 -45)">${shape(mark(30))}${shape(mark(64), S)}</g>`;
  })(),

  /* The closed mouth: the bubble with its one held line, the silence where
     the um was. It was a face with its mouth shut, and at Up next's 112 it
     read as a chat emoji, ring or disc. */
  "closed-mouth": `<defs><mask id="closed-mouth-line"><rect width="96" height="96" fill="#fff"/>${pill(28, 38, 40, 10, 5).replace("/>", ' fill="#000"/>')}</mask></defs>${shape("M24,12 H72 a16,16 0 0 1 16,16 V58 a16,16 0 0 1 -16,16 H44 L26,88 V74 H24 a16,16 0 0 1 -16,-16 V28 a16,16 0 0 1 16,-16 Z", 1, ' mask="url(#closed-mouth-line)"')}`,

  /* The word you overuse: the glass the recording looks through. */
  "the-crutch": [
    dot(41, 41, 22, S),
    shape("M41,11 a30,30 0 1,0 0.01,0 Z M41,21 a20,20 0 1,1 -0.01,0 Z", 1, ' fill-rule="evenodd"'),
    stroke("M63,63 L83,83", 14),
  ].join(""),

  /* ---------------- Repairs ---------------- */

  /* Finish it anyway: the chequered flag. */
  "finish-it": (() => {
    const x0 = 27, y0 = 10, w = 60, h = 45, cols = 4, rows = 3;
    let cells = "";
    for (let r = 0; r < rows; r++)
      for (let k = 0; k < cols; k++)
        cells += `<rect x="${n(x0 + (k * w) / cols)}" y="${n(y0 + (r * h) / rows)}" width="${n(w / cols)}" height="${n(h / rows)}"${(r + k) % 2 ? alpha(S) : ""}/>`;
    return `<defs><clipPath id="finish-it-flag"><rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="7"/></clipPath></defs>${pill(12, 6, 11, 84, 5.5)}<g clip-path="url(#finish-it-flag)">${cells}</g>`;
  })(),

  /* Know how it ends: the pin at the end of the way there. */
  "know-the-landing": [
    shape("M60,82 C60,82 36,56 36,38 a24,24 0 0 1 48,0 C84,56 60,82 60,82 Z M60,29 a9,9 0 1 0 0.01,0 Z", 1, ' fill-rule="evenodd"'),
    dot(12, 84, 5, S),
    dot(26, 76, 5, S),
    dot(38, 84, 5, S),
  ].join(""),

  /* Fix it after: the turn back, onto a new line. */
  "or-rather": [stroke("M74,72 L74,42 A24,24 0 0 0 26,42 L26,50", 12), poly([[12, 50], [40, 50], [26, 68]], 1, 6), pill(8, 80, 80, 10, 5, S)].join(""),

  /* ---------------- Pace ---------------- */

  /* Let it sink in: the drop and the ring it leaves. */
  "room-to-land": [
    `<ellipse cx="48" cy="78" rx="40" ry="11"${alpha(S)}/>`,
    `<ellipse cx="48" cy="78" rx="19" ry="5"/>`,
    shape("M48,6 C48,6 29,30 29,44 A19,19 0 0 0 67,44 C67,30 48,6 48,6 Z"),
  ].join(""),

  /* Slow your main point: the gauge, its needle low. */
  "one-gear-down": (() => {
    const cx = 48, cy = 58, r = 34;
    const arc = (from, to, large) => {
      const [x1, y1] = on(cx, cy, r, from);
      const [x2, y2] = on(cx, cy, r, to);
      return `M${n(x1)},${n(y1)} A${r},${r} 0 ${large} 1 ${n(x2)},${n(y2)}`;
    };
    const [nx, ny] = on(cx, cy, 24, 150);
    return [stroke(arc(200, -20, 1), 12, S), stroke(arc(200, 150, 0), 12), stroke(`M${cx},${cy} L${n(nx)},${n(ny)}`, 9), dot(cx, cy, 10)].join("");
  })(),

  /* Change speed once: the metronome, its arm swung. */
  "change-gear": [poly([[25, 84], [71, 84], [58, 12], [38, 12]], S, 8), stroke("M48,70 L70,16", 8), dot(61.5, 37, 8.5), pill(18, 78, 60, 11, 5.5)].join(""),

  /* ---------------- Range ---------------- */

  /* Name it once: the name tag. */
  "name-it-once": `<defs><mask id="name-it-once-hole"><rect width="96" height="96" fill="#fff"/><circle cx="33" cy="48" r="7" fill="#000"/></mask></defs><g transform="rotate(45 48 48)" mask="url(#name-it-once-hole)"><path d="M12,48 L31,28 L82,28 L82,68 L31,68 Z" stroke="#000" stroke-width="8" stroke-linejoin="round"/></g>`,

  /* The actual thing: a solid block, three faces lit three ways. */
  "short-and-concrete": (() => {
    const top = [48, 10], ur = [84, 30], lr = [84, 68], bot = [48, 88], ll = [12, 68], ul = [12, 30], mid = [48, 50];
    return [poly(inset([top, ur, mid, ul], 2.2), S, 5), poly(inset([ul, mid, bot, ll], 2.2), 1, 5), poly(inset([mid, ur, lr, bot], 2.2), TERTIARY, 5)].join("");
  })(),

  /* Same idea, new words: the bubble said again in front of the first. */
  "second-pass": (() => {
    const back = "M22,10 H54 a14,14 0 0 1 14,14 V38 a14,14 0 0 1 -14,14 H24 L12,62 V48 a14,14 0 0 1 -4,-10 V24 a14,14 0 0 1 14,-14 Z";
    const front = "M42,36 H74 a14,14 0 0 1 14,14 V64 a14,14 0 0 1 -4,10 V88 L72,78 H42 a14,14 0 0 1 -14,-14 V50 a14,14 0 0 1 14,-14 Z";
    return `<defs><mask id="second-pass-gap"><rect width="96" height="96" fill="#fff"/><path d="${front}" fill="#000" stroke="#000" stroke-width="10" stroke-linejoin="round"/></mask></defs><g mask="url(#second-pass-gap)">${shape(back, S)}</g>${shape(front)}`;
  })(),
};

/** One lesson's glyph as its file. */
export function glyphSvg(id) {
  const body = LESSON_GLYPHS[id];
  if (!body) throw new Error(`no glyph for lesson ${id}`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96" fill="#000">${body}</svg>\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const id of Object.keys(LESSON_GLYPHS).sort()) writeFileSync(`public/lessons/${id}.svg`, glyphSvg(id));
  console.log(`wrote ${Object.keys(LESSON_GLYPHS).length} files to public/lessons/`);
}
