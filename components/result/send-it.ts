"use client";

/**
 * Something worth showing to somebody, as a picture: a best on the record it is cut into, or his
 * tail with a stripe for every day in a row. It is drawn on this phone and handed to the phone's own
 * share sheet, and to nobody else: where it goes is between them and that sheet. Not a word they
 * said is on it. (What can be sent and is their voice is the two clips on What he heard: ./use-without.ts.)
 *
 * It is drawn before it is offered, because a phone opens its sheet for a finger and not for
 * something that has to be waited for first. Where the phone has no sheet that takes a picture there
 * is nothing to press.
 */

import { useEffect, useState } from "react";
import { demosSvg } from "@/components/demos/rig";
import { coils, side, tailMarkup, weave, worth, wound } from "@/components/demos/tail";
import { CUT, PRESSED } from "@/lib/groove";
import { bars, lay, line, marks, swing, type Groove } from "@/lib/record";

const W = 1080, H = 1350;
const INK = "#3a3633", SOFT = "#6f6861", PAPER = "#f6e8d8", EDGE = "#e5e0db";
/** a ring wide enough to be read as bars, as on the record itself (components/record/Disc.tsx) */
const READABLE = 2.4;
/** how wide the page is that his tail goes round him on */
const PHONE = 393;
/** From how many days in a row. Before that it is not a tail yet. */
export const TAIL_FROM = 3;
export const SEND_IT = "Send it to someone";

/** what is written on one: the text, its size and how heavy, the colour, and where */
type Words = readonly [text: string, size: number, weight: 400 | 700 | 800, ink: string, x: number, y: number, align?: CanvasTextAlign];
interface Picture { name: string; svg: string; words: readonly Words[] }

/** Every groove there is on it, as it lies. */
function record(grooves: readonly Groove[], golds: number): string {
  const [vinyl, ghost] = PRESSED[golds % PRESSED.length], { at: places } = lay(grooves.length);
  const cut = grooves.map((g, i) => {
    const { r, wide } = places[i], { at } = swing(r), tone = CUT[g.hue];
    if (wide <= READABLE) return `<path d='${line(g, r, at)}' stroke='${tone}' stroke-width='${wide}'/><path d='${marks(g, r, at)}' stroke='#fff' stroke-width='1.9'/>`;
    const b = bars(g, r, wide, at), fat = Math.min(b.fat, 1.4 + wide * 0.24);
    return `<g stroke-linecap='round' stroke-width='${fat}'><path d='${b.quiet}' stroke='${tone}' stroke-width='${Math.min(b.dot, fat)}'/><path d='${b.talk}' stroke='${tone}'/><path d='${b.ums}' stroke='#fff'/></g>`;
  }).join("");
  return `<circle cx='200' cy='208' r='200' fill='#c24b05'/><circle cx='200' cy='200' r='200' fill='#f5600a'/><circle cx='200' cy='200' r='188' fill='${vinyl}'/><circle cx='200' cy='200' r='74' fill='none' stroke='${ghost}' stroke-width='1.4'/><g fill='none'>${cut}</g><circle cx='200' cy='200' r='60' fill='${PAPER}'/><circle cx='200' cy='200' r='54' fill='none' stroke='${INK}' stroke-opacity='.16' stroke-width='1.5'/>`;
}
/** him, so wide, with his left edge and the top of his picture there */
const him = (pose: Parameters<typeof demosSvg>[0], x: number, y: number, wide: number, /** without his own tail, where all of it is drawn beside him */ days?: -1) => `<svg x='${x}' y='${y}' width='${wide}' height='${(wide * 450) / 420}' viewBox='-8 0 420 450'>${demosSvg(pose, "send", days)}</svg>`;

/** A best: the number, and the record it is on. */
export const aBest = (p: { grooves: readonly Groove[]; golds: number; index: number; recordings: number }): Picture => ({
  name: `My best, ${p.index} out of 1000`,
  svg: `${him("celebrate", 512, 268, 372)}<svg x='150' y='494' width='780' height='804' viewBox='0 0 400 412'>${record(p.grooves, p.golds)}</svg>`,
  words: [[String(p.index), 248, 800, INK, 70, 288], ["out of 1000", 44, 400, SOFT, 82, 352], [String(p.recordings), 92, 800, INK, 540, 900, "center"], [p.recordings === 1 ? "recording" : "recordings", 30, 700, INK, 540, 944, "center"], ["ethos", 46, 800, INK, W - 74, 120, "right"]],
});

/** His tail, a stripe for every one of them, and every full four weeks woven into a band. A short one is along the floor and up the side, all of it on the picture; a long one is round him, as it is in the app. */
export function aTail({ days }: { days: number }): Picture {
  const floor = 1230, words: Words[] = [[String(days), days > 99 ? 250 : 300, 800, INK, 66, 318], ["days in a row", 60, 700, INK, 78, 404]];
  const ground = `<rect x='0' y='${floor}' width='${W}' height='6' fill='${EDGE}'/>`;
  if (coils(days)) {
    /* laid out as on a phone, and then as big as the picture */
    const by = W / PHONE, feet = floor / by, { shape, cx, him: tall } = wound(days, PHONE, feet, 770 / by), wide = (tall * 420) / 428;
    return { name: `${days} days`, svg: `${ground}<g transform='scale(${by})'>${tailMarkup(shape, days, "sendt")}${him("celebrate", cx - wide * (208 / 420), feet - wide * (430 / 420), wide, -1)}</g>`, words: [...words, ["ethos", 46, 800, INK, W - 74, 120, "right"]] };
  }
  /* as big as leaves the whole of it on the picture: there is so much floor, and so much up the side */
  const cuts = weave(days), k = Math.min(2.35, 1560 / (128 + 44 * (4 + worth(days, cuts)))), size = 186 * k, cx = 30 + size / 2;
  return { name: `${days} days`, svg: `${ground}${tailMarkup(side(W, floor - 13 * k, k, cx, 0, cuts), days, "sendt")}${him("celebrate", 30, floor - size * (430 / 420), size, -1)}`, words: [...words, ["ethos", 46, 800, SOFT, 80, 486]] };
}

const loaded = (src: string) => new Promise<HTMLImageElement>((yes, no) => { const i = new Image(); i.onload = () => yes(i); i.onerror = no; i.src = src; });
async function drawn({ name, svg, words }: Picture): Promise<File | null> {
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext("2d");
  if (!c) return null;
  const font = getComputedStyle(document.body).getPropertyValue("--font-lexend").trim() || "system-ui";
  await document.fonts?.load(`800 300px ${font}`).catch(() => {});
  const picture = await loaded(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}' viewBox='0 0 ${W} ${H}'>${svg}</svg>`)}`);
  c.fillStyle = "#fff";
  c.fillRect(0, 0, W, H);
  c.drawImage(picture, 0, 0, W, H);
  for (const [text, size, weight, ink, x, y, align = "left"] of words) { c.font = `${weight} ${size}px ${font}`; c.fillStyle = ink; c.textAlign = align; c.fillText(text, x, y); }
  const blob = await new Promise<Blob | null>((yes) => canvas.toBlob(yes, "image/png"));
  return blob && new File([blob], `${name}.png`, { type: "image/png" });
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
    const go = () => void drawn(of()).then((f) => { if (live && f && takes(f)) setFile(f); }).catch(() => {});
    const idle = typeof window.requestIdleCallback === "function";
    const id = idle ? window.requestIdleCallback(go, { timeout: LATEST_MS }) : window.setTimeout(go, LATEST_MS / 2);
    return () => { live = false; if (idle) window.cancelIdleCallback(id); else window.clearTimeout(id); };
    // It is of what there was when it was first due.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [due]);
  /* closing the sheet is an answer, and there is nothing to say about it */
  return file ? () => sendFile(file) : null;
}
