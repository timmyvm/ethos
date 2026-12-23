"use client";

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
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
    for (const bit of plain.split(/(\s+)/)) {
      if (!bit) continue;
      if (/^\s+$/.test(bit)) { spaced = true; turn ||= bit.includes("\n"); continue; }
      out.push({ text: bit, bold, hue: part.startsWith("##"), glue: !spaced, turn });
      spaced = false;
      turn = false;
    }
  }
  return out;
}

/**
 * What Demos says. It lands a word at a time with a blip under each (his voice,
 * lib/intro-sound.ts, at lib/talk.ts's pace) while his mouth moves. A tap
 * anywhere finishes the line at once, and still does what it was for. A screen
 * reader gets the line once, whole. `mute` while a mic is open: it would hear
 * him, and score him. `told` when a live region outside it says the line.
 */
export const plainLine = (say: string) => say.replace(/\*\*|##/g, "").replace(/\s+/g, " ");
export function Bubble({ say, tail = "left", from = 120, mute = false, told = false, bare = false, onTalk, style }: { say: string; tail?: "left" | "down"; from?: number; mute?: boolean; told?: boolean; /** the words with nothing round them, set as a heading */ bare?: boolean; /** his first word, and his last: his mouth moves between them and at no other time */ onTalk?: (on: boolean) => void; style?: CSSProperties }) {
  const list = useMemo(() => words(say), [say]);
  const step = stepFor(list.length);
  const [whole, setWhole] = useState("");
  const talk = useRef(onTalk);
  talk.current = onTalk;
  /* Wrapped text leaves its box at full width, so the box is taken in to its longest line. */
  const box = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    let gone = false;
    const fit = () => {
      const el = box.current;
      if (gone || !el || !text.current) return;
      el.style.width = "";
      /* Layout sizes, never screen rects: he may still be saying it out of a bubble that is growing. */
      let widest = 0;
      let first = Infinity;
      for (const w of text.current.querySelectorAll<HTMLElement>(".word")) {
        widest = Math.max(widest, w.offsetLeft + w.offsetWidth);
        first = Math.min(first, w.offsetLeft);
      }
      const pad = parseFloat(getComputedStyle(el).paddingLeft) * 2 + 4;
      if (widest) el.style.width = `${Math.ceil(tail === "down" ? widest - first : widest) + pad + 2}px`;
    };
    fit();
    /* The first line on a cold open can be measured before Lexend is in. */
    if (document.fonts && document.fonts.status !== "loaded") void document.fonts.ready.then(fit);
    return () => { gone = true; };
  }, [say, tail]);
  useEffect(() => {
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
  }, [list, from, step, say, mute]);
  const word = (w: (typeof list)[number], i: number, gap: boolean) => <Fragment key={`${say}${i}`}>{gap && !w.glue ? " " : ""}<span className="word" style={{ "--i": i } as CSSProperties}>{w.bold ? <b data-hue={w.hue ? "go" : undefined}>{w.text}</b> : w.text}</span></Fragment>;
  return (
    <div ref={box} className="bub" data-tail={tail} data-bare={bare ? "" : undefined} style={style}>
      <svg className="nib" viewBox={tail === "left" ? "0 0 16 18" : "0 0 20 14"} aria-hidden="true">
        {tail === "left" ? (
          <><path d="M17 0 L2.6 8.4 Q0.6 9.8 2.8 10.8 L17 17Z" fill="var(--ground)" /><path d="M14 -4V1.8L2.6 8.4Q0.6 9.8 2.8 10.8L14 15.8V22" fill="none" stroke="var(--edge)" strokeWidth="2" strokeLinejoin="round" /></>
        ) : (
          <><path d="M0 -1 L8.6 11.2 Q10 12.8 11.4 11.2 L20 -1Z" fill="var(--ground)" /><path d="M-4 2H2.2L8.6 11.2Q10 12.8 11.4 11.2L17.8 2H24" fill="none" stroke="var(--edge)" strokeWidth="2" strokeLinejoin="round" /></>
        )}
      </svg>
      {told ? null : <span className="sr-only">{plainLine(say)}</span>}
      <span ref={text} className="said" aria-hidden="true" data-whole={whole === say ? "" : undefined} style={{ "--from": `${from}ms`, "--step": `${step}ms` } as CSSProperties}>
        {bare
          /* a heading is set a sentence at a time, each with lines of a length */
          ? list.reduce<number[]>((at, w, i) => (w.turn || !i ? [...at, i] : at), []).map((from, g, at) => <span key={from} className="sentence">{list.slice(from, at[g + 1]).map((w, i) => word(w, from + i, i > 0))}</span>)
          : list.map((w, i) => [w.turn ? <br key={`turn${i}`} /> : null, word(w, i, i > 0)])}
      </span>
    </div>
  );
}

/** What he says, as the heading, and him leaning on whatever comes next from behind it. The next thing has to be positioned, so that it is in front of him. */
export function Ask({ say, pose = "count", count, beat = 0, bubbles = false }: { say: string; pose?: DemosPose; count?: number; beat?: number; /** as Duolingo does it: him at the left with a speech bubble */ bubbles?: boolean }) {
  const him = useRef<DemosHandle>(null);
  const [talking, setTalking] = useState(false);
  useEffect(() => { if (beat) him.current?.beat("click"); }, [beat]);
  if (!bubbles) {
    return (
      <div className="relative" style={{ height: "min(99px, 27cqw)" }}>
        <div style={{ position: "absolute", right: -6, top: 0, width: "min(134px, 33cqw)" }}><Demos ref={him} pose={pose} count={count} size="100%" talking={talking} /></div>
        <div style={{ position: "absolute", left: 0, top: 4, right: "calc(min(134px, 33cqw) + 2px)" }}><Bubble key={say} say={say} bare onTalk={setTalking} /></div>
      </div>
    );
  }
  return (
    <div className="flex items-center" style={{ gap: 16, minHeight: 116 }}>
      <Demos ref={him} pose={pose} count={count} size={106} talking={talking} />
      <Bubble key={say} say={say} onTalk={setTalking} />
    </div>
  );
}
