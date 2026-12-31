"use client";

/**
 * Something worth showing to somebody, as a picture: a best, as the dial it was read off round the
 * record it is cut into, or his tail with a stripe for every day in a row. It is drawn on this phone
 * and handed to the phone's own share sheet, and to nobody else: where it goes is between them and
 * that sheet. Not a word they said is on it. (What can be sent and is their voice is the two clips on
 * What he heard: ./use-without.ts.)
 *
 * It is the one thing the app says to a stranger, and it has their name beside it. So it is the
 * instrument and never the mascot: on the booth's own ink, the number as big as the picture allows,
 * and what it was measured with. He is on neither of them. What is gold is what was earned.
 *
 * It is drawn before it is offered, because a phone opens its sheet for a finger and not for
 * something that has to be waited for first. Where the phone has no sheet that takes a picture there
 * is nothing to press.
 */

import { useEffect, useState } from "react";
import { newest, tailMarkup } from "@/components/demos/tail";
import { heroLies } from "@/components/you/tail-hero";
import { CUT, PRESSED } from "@/lib/groove";
import { bars, lay, line, marks, swing, type Groove } from "@/lib/record";
import { inkAt } from "@/lib/you";

const W = 1080, H = 1350;
/** The booth, its three steps and what stands on it (app/globals.css `.booth`, the dark tokens): a picture has no stylesheet to read them from. */
const INK = "#232120", STEPS = ["#2b2927", "#343130", "#3e3b39"] as const, LIGHT = "#f3f1ef", SOFT = "#aaa49f", UNLIT = "#77716c", GOLD = "#ffb800";
/** a record's deck where it is not one to press, its label, and what is written on that */
const DECK = "#f3f2f0", PAPER = "#f6e9da", DARK = "#1c1a19";
/** a ring wide enough to be read as bars, as on the record itself (components/record/Disc.tsx) */
const READABLE = 2.4;
/** From how many days in a row. Before that it is not a tail yet. */
export const TAIL_FROM = 3;
export const SEND_IT = "Send it to someone";
/** where everything on one begins and ends */
const EDGE = 72;

/** what is written on one: the text, its size and how heavy, the colour, and where it begins, or its middle or its end is. `most` is as wide as it may be: bigger numbers are a little smaller. */
interface Words { says: string; size: number; weight: 700 | 800; ink: string; x: number; y: number; align?: "center" | "right"; most?: number }
export interface Picture { name: string; svg: string; words: readonly Words[] }

/** Every groove there is on it, as it lies: so wide from its middle, and where that is. */
function record(grooves: readonly Groove[], golds: number, cx: number, cy: number, r: number): string {
  const [vinyl, ghost] = PRESSED[golds % PRESSED.length], { at: places } = lay(grooves.length);
  const cut = grooves.map((g, i) => {
    const { r: lies, wide } = places[i], { at } = swing(lies), tone = CUT[g.hue];
    if (wide <= READABLE) return `<path d='${line(g, lies, at)}' stroke='${tone}' stroke-width='${wide}'/><path d='${marks(g, lies, at)}' stroke='#fff' stroke-width='1.9'/>`;
    const b = bars(g, lies, wide, at), fat = Math.min(b.fat, 1.4 + wide * 0.24);
    return `<g stroke-linecap='round' stroke-width='${fat}'><path d='${b.quiet}' stroke='${tone}' stroke-width='${Math.min(b.dot, fat)}'/><path d='${b.talk}' stroke='${tone}'/><path d='${b.ums}' stroke='#fff'/></g>`;
  }).join("");
  return `<svg x='${cx - r}' y='${cy - r}' width='${2 * r}' height='${2 * r}' viewBox='0 0 400 400'><circle cx='200' cy='200' r='200' fill='${DECK}'/><circle cx='200' cy='200' r='190' fill='${vinyl}'/><circle cx='200' cy='200' r='74' fill='none' stroke='${ghost}' stroke-width='1.4'/><g fill='none'>${cut}</g><circle cx='200' cy='200' r='60' fill='${PAPER}'/></svg>`;
}

/** The score's own dial (components/ui/Dial.tsx): a sweep open at its foot, lit as far as the score, and gold from their old best on. A few more ticks than on a page, because it goes round something and is twice as big. */
const TICKS = 72, SWEEP = 270;
function dial({ index, before, cx, cy, r }: { index: number; before: number | null; cx: number; cy: number; r: number }): string {
  const upTo = (score: number) => Math.round((Math.min(1000, score) / 1000) * TICKS), was = before === null ? TICKS : Math.max(0, upTo(before) - 1);
  const ticks = Array.from({ length: TICKS }, (_, i) => {
    const turn = ((i * SWEEP) / (TICKS - 1) - SWEEP / 2) * (Math.PI / 180), end = (k: number) => `${(cx + r * k * Math.sin(turn)).toFixed(1)} ${(cy - r * k * Math.cos(turn)).toFixed(1)}`;
    return `<path d='M${end(0.835)}L${end(i === was ? 1.045 : 1)}' stroke='${i >= upTo(index) ? UNLIT : i >= was ? GOLD : LIGHT}'/>`;
  });
  return `<g stroke-width='${(r * 0.034).toFixed(1)}' stroke-linecap='round'>${ticks.join("")}</g>`;
}

/** A best: the number, and under it the dial it was read off, round the record it is cut into. */
export function aBest(p: { grooves: readonly Groove[]; golds: number; index: number; /** the most it had been before this one */ before: number | null; recordings: number }): Picture {
  const cx = W / 2, cy = 922, n = String(p.recordings);
  return {
    name: `My best, ${p.index} out of 1000`,
    svg: dial({ index: p.index, before: p.before, cx, cy, r: 456 }) + record(p.grooves, p.golds, cx, cy, 356),
    words: [
      { says: String(p.index), size: 330, weight: 800, ink: LIGHT, x: EDGE, y: 316, most: 740 },
      { says: "my best score, out of 1000", size: 48, weight: 700, ink: SOFT, x: EDGE, y: 390 },
      { says: "ethos", size: 50, weight: 800, ink: LIGHT, x: W - EDGE, y: 116, align: "right" },
      { says: n, size: 96, weight: 800, ink: DARK, x: cx, y: cy + 20, align: "center", most: 150 },
      { says: p.recordings === 1 ? "recording" : "recordings", size: 30, weight: 700, ink: DARK, x: cx, y: cy + 60, align: "center" },
    ],
  };
}

/** as wide as a phone, which is what his tail is laid out on: then it is made as big as the picture */
const PHONE = 393;
/** the booth's light, off the newest stripe */
const light = (x: number, y: number, band: number) => [1.25 + 1 + 1.35, 1.25 + 1, 1.25].map((r, i) => `<circle cx='${x}' cy='${y}' r='${r * band}' fill='${STEPS[i]}'/>`).join("");

/** His tail, a stripe for every one of them, and every full four weeks woven into a band. It lies as it does on You (components/you/tail-hero.ts): in at the left, along the foot, up the edge and back over the top of the count, which stands on it; and from four weeks on it never lies shorter. */
export function aTail({ days }: { days: number }): Picture {
  const by = W / PHONE, tall = H / by, band = 64, inset = 16;
  const { shape, floor } = heroLies(days, PHONE, tall, band, [], { past: 20, inset, bend: band * 1.7, end: 24 + band * 0.45 });
  const [x, y] = newest(shape, days), stands = Math.round(floor * by) - 44, inner = W + (20 - band) * by - 40;
  return {
    name: `${days} days`,
    svg: `<g transform='scale(${by})'>${light(x, y, band)}${tailMarkup(shape, days, "sendt")}</g>`,
    words: [
      { says: String(days), size: days > 9 ? 700 : 860, weight: 800, ink: LIGHT, x: EDGE, y: stands - 96, most: inner - EDGE },
      { says: "days in a row", size: 68, weight: 800, ink: LIGHT, x: EDGE, y: stands },
      { says: "ethos", size: 50, weight: 800, ink: SOFT, x: inner - 56, y: stands, align: "right" },
    ],
  };
}

const loaded = (src: string) => new Promise<HTMLImageElement>((yes, no) => { const i = new Image(); i.onload = () => yes(i); i.onerror = no; i.src = src; });
/** Drawn, at the size it is sent. */
export async function drawn({ svg, words }: Picture): Promise<HTMLCanvasElement | null> {
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext("2d");
  if (!c) return null;
  const font = getComputedStyle(document.body).getPropertyValue("--font-lexend").trim() || "system-ui";
  await Promise.all([700, 800].map((w) => document.fonts?.load(`${w} 300px ${font}`))).catch(() => {});
  const picture = await loaded(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}' viewBox='0 0 ${W} ${H}'>${svg}</svg>`)}`);
  c.fillStyle = INK;
  c.fillRect(0, 0, W, H);
  c.drawImage(picture, 0, 0, W, H);
  for (const { says, size, weight, ink, x, y, align = "left", most } of words) {
    const set = (px: number) => { c.font = `${weight} ${px}px ${font}`; return c.measureText(says); };
    c.fillStyle = ink;
    c.textAlign = align;
    const wide = set(size).width, px = most && wide > most ? (size * most) / wide : size;
    set(px);
    /* the ink of a number begins where the words under it do, and not after the room the face leaves before it: at 700px that is 43 */
    c.fillText(says, align === "left" && /^\d/.test(says) ? x - inkAt(Number(says)) * px : x, y);
  }
  return canvas;
}
async function asFile(picture: Picture): Promise<File | null> {
  const canvas = await drawn(picture), blob = canvas && (await new Promise<Blob | null>((yes) => canvas.toBlob(yes, "image/png")));
  return blob && new File([blob], `${picture.name}.png`, { type: "image/png" });
}

/** The phone's own sheet takes a thing like this. */
export const takes = (file: File): boolean => { try { return typeof navigator.share === "function" && !!navigator.canShare?.({ files: [file] }); } catch { return false; } };
/** Into the phone's own sheet, from the press itself. */
export const sendFile = (file: File): void => void navigator.share({ files: [file] }).catch(() => {});
/** when the page has a moment, and not in the middle of what is moving on it */
const LATEST_MS = 4000;

/** What sends it, once it is drawn and where the phone can: null until then, and on a phone that cannot. */
export function useSendIt(of: (() => Picture) | null): (() => void) | null {
  const [file, setFile] = useState<File | null>(null);
  const due = of !== null;
  useEffect(() => {
    if (!of || !takes(new File(["x"], "x.png", { type: "image/png" }))) return;
    let live = true;
    const go = () => void asFile(of()).then((f) => { if (live && f && takes(f)) setFile(f); }).catch(() => {});
    const idle = typeof window.requestIdleCallback === "function";
    const id = idle ? window.requestIdleCallback(go, { timeout: LATEST_MS }) : window.setTimeout(go, LATEST_MS / 2);
    return () => { live = false; if (idle) window.cancelIdleCallback(id); else window.clearTimeout(id); };
    // It is of what there was when it was first due.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [due]);
  /* closing the sheet is an answer, and there is nothing to say about it */
  return file ? () => sendFile(file) : null;
}
