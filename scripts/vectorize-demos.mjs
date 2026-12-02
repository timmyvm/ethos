/**
 * Demos in vector (#547): the rig Rive would have been, drawn in code.
 * Timothy, 2 Dec: "Can u do the rive urself, i dont have money." A .riv
 * comes only out of Rive's editor, so this traces the flat master's two
 * parts (public/demos-parts, cut by scripts/place-elephant.py) into
 * vector, colour by colour, and writes:
 *
 *  - public/demos-rig/body.svg: the body, five flat colours, crisp at
 *    any size, the stand-in for the body.webp the recording screen drew.
 *  - lib/demos-rig.ts: each ear's paths as numbers, with the pivots, the
 *    seams and the bend the place script uses, so the recording screen
 *    turns and fans the ears every frame (components/DemosRig.tsx)
 *    instead of picking one of six frames.
 *
 * The tracer is potrace's JavaScript port (GPL-2.0), used as a tool, never
 * shipped: it is not in package.json. Install it beside this run:
 *
 *   npm i --prefix /tmp/vec potrace@2.1.8 sharp
 *   VECTOR_MODULES=/tmp/vec/node_modules node scripts/vectorize-demos.mjs
 */
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { promisify } from "node:util";

const MODS = process.env.VECTOR_MODULES;
if (!MODS) throw new Error("VECTOR_MODULES: a node_modules holding potrace and sharp");
const req = createRequire(`${MODS}/`);
const sharp = req("sharp");
const potrace = req("potrace");
const trace = promisify(potrace.trace);

const ROOT = new URL("..", import.meta.url).pathname;
/* The five colours (DECISIONS #530), drawn in this order: the silhouette
   in the base, then the cream, then the shade (eyebrows and creases sit on
   the cream), then the eyes' whites and the black. */
const PAL = { base: [255, 155, 66], light: [255, 221, 176], shade: [226, 116, 42], white: [255, 255, 255], black: [30, 26, 23] };
const HEX = { base: "#ff9b42", light: "#ffddb0", shade: "#e2742a", white: "#ffffff", black: "#1e1a17" };
const ORDER = ["base", "light", "shade", "white", "black"];
/* Speckles under this many pixels go, but never a glint: the whites and
   the black keep everything. */
const TURD = { base: 12, light: 12, shade: 8, white: 2, black: 2 };

/* scripts/place-elephant.py's ear constants, in the square's pixels. */
const HEAD_CX = 545;
const EAR = { l: { pivot: [345, 470], seam: 520 }, r: { pivot: [740, 445], seam: 455 } };
const BEND = 220;

async function labels(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const label = new Int8Array(w * h).fill(-1);
  for (let i = 0; i < w * h; i++) {
    if (data[i * 4 + 3] < 128) continue;
    let best = 0;
    let bd = Infinity;
    ORDER.forEach((k, j) => {
      const [r, g, b] = PAL[k];
      const d = (data[i * 4] - r) ** 2 + (data[i * 4 + 1] - g) ** 2 + (data[i * 4 + 2] - b) ** 2;
      if (d < bd) {
        bd = d;
        best = j;
      }
    });
    label[i] = best;
  }
  return { w, h, label };
}

/** One colour's region as a potrace path, grown a pixel so no seam shows (the base is the whole silhouette). */
async function pathOf({ w, h, label }, j, keep = () => true) {
  const mask = Buffer.alloc(w * h, 255);
  for (let i = 0; i < w * h; i++) {
    const x = i % w;
    const y = (i / w) | 0;
    if (!keep(x, y)) continue;
    const on = j === 0 ? label[i] >= 0 : label[i] === j;
    if (!on) continue;
    const grow = j === 0 ? 0 : 1;
    for (let dy = -grow; dy <= grow; dy++)
      for (let dx = -grow; dx <= grow; dx++) {
        const xx = x + dx;
        const yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < w && yy < h) mask[yy * w + xx] = 0;
      }
  }
  const png = await sharp(mask, { raw: { width: w, height: h, channels: 1 } }).png().toBuffer();
  const svg = await trace(png, { threshold: 128, turdSize: TURD[ORDER[j]], optTolerance: 0.4, color: "#000", background: "transparent" });
  return /<path d="([^"]+)"/.exec(svg)?.[1]?.trim() ?? "";
}

/** A path's numbers moved by (dx, dy), its commands kept: potrace writes absolute M, C, L and Z. */
function parsePath(d, dx, dy) {
  const out = [];
  for (const m of d.matchAll(/([MCLZ])([^MCLZ]*)/g)) {
    const nums = (m[2].match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number);
    for (let k = 0; k < nums.length; k += 2) {
      nums[k] = Math.round((nums[k] + dx) * 10) / 10;
      nums[k + 1] = Math.round((nums[k + 1] + dy) * 10) / 10;
    }
    out.push([m[1], nums]);
  }
  return out;
}

const body = await labels(`${ROOT}public/demos-parts/body.webp`);
const bodyPaths = [];
for (const [j, k] of ORDER.entries()) {
  const d = await pathOf(body, j);
  /* Even-odd, as potrace means it: a hole (a pupil's glint) stays a hole. */
  if (d) bodyPaths.push(`<path fill="${HEX[k]}" fill-rule="evenodd" d="${d}"/>`);
}
mkdirSync(`${ROOT}public/demos-rig`, { recursive: true });
const bodySvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${body.w} ${body.h}">${bodyPaths.join("")}</svg>\n`;
writeFileSync(`${ROOT}public/demos-rig/body.svg`, bodySvg);

/* The ears' rest frame sits at the square's EARS_BOX (lib/demos-face.ts). */
const { EARS_BOX } = await import(`${ROOT}lib/demos-face.ts`).catch(() => ({ EARS_BOX: null }));
const box = EARS_BOX ?? [5.57, -0.98, 88.77, 51.17];
const ox = (box[0] / 100) * 1024;
const oy = (box[1] / 100) * 1024;
const ears = await labels(`${ROOT}public/demos-parts/ears-0.webp`);
const sides = {};
for (const side of ["l", "r"]) {
  const keep = (x) => (side === "l" ? x + ox < HEAD_CX : x + ox >= HEAD_CX);
  sides[side] = [];
  for (const [j, k] of ORDER.entries()) {
    const d = await pathOf(ears, j, keep);
    if (d) sides[side].push({ fill: HEX[k], path: parsePath(d, ox, oy) });
  }
}

const ts = `/* Generated by scripts/vectorize-demos.mjs (#547). Do not edit by hand. */

/** A path as its commands and absolute numbers, x then y, in the square's 1024 pixels. */
export type RigPath = { fill: string; path: [string, number[]][] };

/** Each ear at rest, its colours in drawing order. */
export const EAR_PATHS: Record<"l" | "r", RigPath[]> = ${JSON.stringify(sides)};

/** Where each ear turns, and the row below which it holds still (scripts/place-elephant.py). */
export const EAR_PIVOT = ${JSON.stringify(EAR)} as const;

/** Pixels above the seam over which the turn reaches its full angle. */
export const EAR_BEND = ${BEND};

/** The body, in vector: five flat colours over the ears. */
export const RIG_BODY = "/demos-rig/body.svg";
`;
writeFileSync(`${ROOT}lib/demos-rig.ts`, ts);
console.log(`body.svg ${bodySvg.length} bytes; ears ${ts.length} bytes`);
