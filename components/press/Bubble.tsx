"use client";

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Demos, type DemosHandle, type DemosPose } from "@/components/demos/Demos";
import { playTalk } from "@/lib/intro-sound";
import { stepFor } from "@/lib/talk";
import { still } from "./still";

/** "**bold**" inside a line of his is bold, "##blue##" is the number to look at, and "\n" is where he takes a breath. `glue` is a word with no space before it ("4 ums" then ","). */
interface Word { text: string; bold: boolean; hue: boolean; glue: boolean; turn?: boolean }
function words(line: string): Word[] {
  const out: Word[] = [];
  let spaced = true;
  let turn = false;
  for (const [i, part] of line.split(/(\*\*.+?\*\*|##.+?##)/).entries()) {
    if (!part) continue;
    const bold = i % 2 === 1;
    const plain = bold ? part.slice(2, -2) : part;
    /* a space that never breaks does not part two words: they land together, on one line */
    for (const bit of plain.split(/([^\S\u00a0]+)/)) {
      if (!bit) continue;
      if (/^[^\S\u00a0]+$/.test(bit)) { spaced = true; turn ||= bit.includes("\n"); continue; }
      out.push({ text: bit, bold, hue: part.startsWith("##"), glue: !spaced, turn });
      spaced = false;
      turn = false;
    }
  }
  return out;
}

/** Where a bubble points, on its left (the right is the same one turned over): two strokes that open its own line, so it is one shape. It is drawn over the bubble's edge, in the ground's colour. */
const Nib = () => (
  <svg className="nib" viewBox="0 0 16 18" aria-hidden="true">
    <path d="M17 0 L2.6 8.4 Q0.6 9.8 2.8 10.8 L17 17Z" fill="var(--ground)" /><path d="M14 -4V1.8L2.6 8.4Q0.6 9.8 2.8 10.8L14 15.8V22" fill="none" stroke="var(--edge)" strokeWidth="2" strokeLinejoin="round" />
  </svg>
);

const word = (w: Word, i: number) => <span key={i} className="word" style={{ "--i": i } as CSSProperties}>{w.bold ? <b data-hue={w.hue ? "go" : undefined}>{w.text}</b> : w.text}</span>;
/** The words of a line as they are set. `bare` is a heading: a sentence at a time, each with lines of a length. */
function set(list: Word[], say: string, bare: boolean): ReactNode {
  /* each word is a box of its own, and a line may break between any two boxes: a comma is held to the word it is after */
  const row = (from: number, to: number) => {
    const out: ReactNode[] = [];
    for (let i = from; i < to; ) {
      let end = i + 1;
      while (end < to && list[end].glue) end++;
      const held = list.slice(i, end).map((w, k) => word(w, i + k));
      out.push(<Fragment key={`${say}${i}`}>{list[i].turn && !bare ? <br /> : i > from ? " " : ""}{held.length > 1 ? <span className="whitespace-nowrap">{held}</span> : held}</Fragment>);
      i = end;
    }
    return out;
  };
  if (!bare) return row(0, list.length);
  return list.reduce<number[]>((at, w, i) => (w.turn || !i ? [...at, i] : at), []).map((from, g, at) => <span key={from} className="sentence">{row(from, at[g + 1] ?? list.length)}</span>);
}

/** How long after his first word his last one is (ms). */
export const spokenIn = (say: string): number => { const n = words(say).length; return Math.max(0, n - 1) * stepFor(n); };

/** A line of his set as a heading, whole and saying nothing: for the room it takes, and for one that is on its way out. */
export const SaidWords = ({ say }: { say: string }) => <div className="bub" data-bare="" data-tail="left"><span className="said" data-whole="">{set(words(say), say, true)}</span></div>;

/**
 * What Demos says. It lands a word at a time with a blip under each (his voice,
 * lib/intro-sound.ts, at lib/talk.ts's pace) while his mouth moves. A tap
 * anywhere finishes the line at once, and still does what it was for. A screen
 * reader gets the line once, whole. `mute` while a mic is open: it would hear
 * him, and score him. `told` when a live region outside it says the line.
 */
export const plainLine = (say: string) => say.replace(/\*\*|##/g, "").replace(/\s+/g, " ");
export function Bubble({ say, tail = "left", from = 120, mute = false, told = false, bare = false, said = false, onTalk, style }: { say: string; tail?: "left" | "right" | "down"; from?: number; mute?: boolean; told?: boolean; /** the words with nothing round them, set as a heading */ bare?: boolean; /** he has said this one already: it stands there whole, and he says nothing */ said?: boolean; /** his first word, and his last: his mouth moves between them and at no other time */ onTalk?: (on: boolean) => void; style?: CSSProperties }) {
  const list = useMemo(() => words(say), [say]);
  const step = stepFor(list.length);
  const [whole, setWhole] = useState("");
  const talk = useRef(onTalk);
  talk.current = onTalk;
  /* Wrapped text leaves its box at full width, so a bubble is taken in to its longest line. */
  const box = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (bare) return;
    let gone = false;
    const fit = () => {
      const el = box.current;
      if (gone || !el || !text.current) return;
      el.style.width = "";
      /* Layout sizes, never screen rects: he may still be saying it out of a bubble that is growing. */
      let widest = 0;
      for (const w of text.current.querySelectorAll<HTMLElement>(".word")) widest = Math.max(widest, w.offsetLeft + w.offsetWidth);
      const pad = parseFloat(getComputedStyle(el).paddingLeft) * 2 + 4;
      if (widest) el.style.width = `${widest + pad + 2}px`;
    };
    fit();
    /* The first line on a cold open can be measured before Lexend is in. */
    if (document.fonts && document.fonts.status !== "loaded") void document.fonts.ready.then(fit);
    return () => { gone = true; };
  }, [say, bare]);
  useEffect(() => {
    if (said) return talk.current?.(false);
    const quick = still();
    const ids = mute ? [] : list.map((_, i) => (quick && i ? 0 : window.setTimeout(playTalk, from + i * step)));
    const stop = () => { ids.forEach((id) => window.clearTimeout(id)); document.removeEventListener("pointerdown", finish, true); };
    const end = () => { stop(); talk.current?.(false); };
    /* A press that lands before his bubble has grown is the one that asked for it, not one that hurries it. */
    const born = performance.now();
    const finish = () => { if (performance.now() - born > 80) { setWhole(say); end(); } };
    if (!quick) ids.push(window.setTimeout(() => talk.current?.(true), from));
    ids.push(window.setTimeout(end, quick ? from : from + (list.length - 1) * step + 150));
    document.addEventListener("pointerdown", finish, true);
    return stop;
  }, [list, from, step, say, mute, said]);
  return (
    <div ref={box} className="bub" data-tail={tail} data-bare={bare ? "" : undefined} style={style}>
      {bare ? null : <Nib />}
      {told ? null : <span className="sr-only">{plainLine(say)}</span>}
      <span ref={text} className="said" aria-hidden="true" data-whole={said || whole === say ? "" : undefined} style={{ "--from": `${from}ms`, "--step": `${step}ms` } as CSSProperties}>{set(list, say, bare)}</span>
    </div>
  );
}

/** What he says, as the heading, and him leaning on whatever comes next from behind it. The next thing has to be positioned, so that it is in front of him. */
export function Ask({ say, pose = "neutral", count, beat = 0 }: { say: string; pose?: DemosPose; count?: number; beat?: number }) {
  const him = useRef<DemosHandle>(null);
  const [talking, setTalking] = useState(false);
  const counts = useRef(false);
  counts.current = pose === "count";
  useEffect(() => { if (beat) him.current?.beat(counts.current ? "click" : "nod"); }, [beat]);
  return (
    /* three lines of his is as tall as he is over the next thing; a fourth makes room for itself, and he stays where he leans */
    <div className="relative" style={{ minHeight: "min(99px, 27cqw)", padding: "4px calc(min(134px, 33cqw) + 2px) 5px 0" }}>
      <div style={{ position: "absolute", right: -6, bottom: "calc(min(99px, 27cqw) - min(134px, 33cqw) * 1.0238)", width: "min(134px, 33cqw)" }}><Demos ref={him} pose={pose} count={count} size="100%" talking={talking} /></div>
      <Bubble key={say} say={say} bare onTalk={setTalking} />
    </div>
  );
}
