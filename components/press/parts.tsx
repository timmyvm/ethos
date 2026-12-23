"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from "react";
import { Demos, type DemosHandle, type DemosPose } from "@/components/demos/Demos";

export type Tone = "go" | "plain" | "quiet" | "good" | "bad" | "gold" | "fire" | "royal" | "card";

/** The one button. Every tap in the app that is not a row, a road key or Record is one of these. */
export function Key({ tone = "go", size, busy = false, children, disabled, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone; size?: "s" | "sq"; busy?: boolean }) {
  return (
    <button type="button" className="key" data-tone={tone} data-size={size} disabled={disabled} aria-busy={busy || undefined} {...rest}>
      {busy ? <span className="spin" aria-hidden="true" /> : children}
    </button>
  );
}

const check = (
  <svg width="15" height="12" viewBox="0 0 15 12" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 6.4 5.6 10 13 2" />
  </svg>
);

export interface Option {
  id: string;
  label: string;
  /** a word at the right end: "Regular" */
  aside?: string;
  /** a second line under the label */
  note?: string;
  art?: ReactNode;
  tag?: string;
}

/** Answers. One of many is a radio group, some of many are checkboxes; both are the same key. */
export function Choices({ options, value, onPick, multi = false, big = false, label }: { options: Option[]; value: string[]; onPick: (id: string) => void; multi?: boolean; big?: boolean; label: string }) {
  return (
    <div role={multi ? "group" : "radiogroup"} aria-label={label} className="flex flex-col" style={{ gap: big ? 22 : "min(12px, 1.6cqh)" }}>
      {options.map((o, i) => (
        <button key={o.id} type="button" role={multi ? "checkbox" : "radio"} aria-checked={value.includes(o.id)} className="choice rise" data-big={big ? "" : undefined} style={{ "--i": i } as CSSProperties} onClick={() => onPick(o.id)}>
          {o.tag ? <span className="tag">{o.tag}</span> : null}
          {o.art ? <span className="art" aria-hidden="true">{o.art}</span> : null}
          <span className="min-w-0">
            {o.label}
            {o.note ? <small>{o.note}</small> : null}
          </span>
          {o.aside ? <span className="aside">{o.aside}</span> : null}
          {multi ? <span className="box" aria-hidden="true">{check}</span> : null}
        </button>
      ))}
    </div>
  );
}

/** "**bold**" inside a line of his is bold, "##blue##" is the number to look at. `glue` is a word with no space before it ("4 ums" then ","). */
interface Word { text: string; bold: boolean; hue: boolean; glue: boolean }
function words(line: string): Word[] {
  const out: Word[] = [];
  let spaced = true;
  for (const [i, part] of line.split(/(\*\*.+?\*\*|##.+?##)/).entries()) {
    if (!part) continue;
    const bold = i % 2 === 1;
    const plain = bold ? part.slice(2, -2) : part;
    for (const bit of plain.split(/(\s+)/)) {
      if (!bit) continue;
      if (/^\s+$/.test(bit)) { spaced = true; continue; }
      out.push({ text: bit, bold, hue: part.startsWith("##"), glue: !spaced });
      spaced = false;
    }
  }
  return out;
}

const PER_WORD_MS = 36;

/** What Demos says. It lands word by word while his mouth moves, and a screen reader gets the line once, whole. */
export function Bubble({ say, tail = "left", from = 120, onDone, style }: { say: string; tail?: "left" | "down"; from?: number; onDone?: () => void; style?: CSSProperties }) {
  const list = useMemo(() => words(say), [say]);
  const done = useRef(onDone);
  done.current = onDone;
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
    const id = window.setTimeout(() => done.current?.(), from + list.length * PER_WORD_MS + 150);
    return () => window.clearTimeout(id);
  }, [list, from]);
  return (
    <div ref={box} className="bub" data-tail={tail} style={style}>
      <svg className="nib" viewBox={tail === "left" ? "0 0 16 18" : "0 0 20 14"} aria-hidden="true">
        {tail === "left" ? (
          <><path d="M17 0 L2.6 8.4 Q0.6 9.8 2.8 10.8 L17 17Z" fill="var(--ground)" /><path d="M15.4 1 L2.6 8.4 Q0.6 9.8 2.8 10.8 L15.4 16.4" fill="none" stroke="var(--edge)" strokeWidth="2" strokeLinejoin="round" /></>
        ) : (
          <><path d="M0 -1 L8.6 11.2 Q10 12.8 11.4 11.2 L20 -1Z" fill="var(--ground)" /><path d="M0.8 0 L8.6 11.2 Q10 12.8 11.4 11.2 L19.2 0" fill="none" stroke="var(--edge)" strokeWidth="2" strokeLinejoin="round" /></>
        )}
      </svg>
      <span className="sr-only">{say.replace(/\*\*|##/g, "")}</span>
      <span ref={text} className="said" aria-hidden="true" style={{ "--from": `${from}ms` } as CSSProperties}>
        {list.map((w, i) => [i && !w.glue ? " " : "", <span key={`${say}${i}`} className="word" style={{ "--i": i } as CSSProperties}>{w.bold ? <b data-hue={w.hue ? "go" : undefined}>{w.text}</b> : w.text}</span>])}
      </span>
    </div>
  );
}

/** Demos at the left with his bubble: the head of every question. He stays while what is under him changes. */
export function Ask({ say, pose = "clipboard", beat = 0 }: { say: string; pose?: DemosPose; beat?: number }) {
  const him = useRef<DemosHandle>(null);
  const [talking, setTalking] = useState(true);
  useEffect(() => setTalking(true), [say]);
  useEffect(() => { if (beat) him.current?.beat("note"); }, [beat]);
  return (
    <div className="flex items-center" style={{ gap: 16, minHeight: 116 }}>
      <Demos ref={him} pose={pose} size={106} talking={talking} />
      <Bubble key={say} say={say} onDone={() => setTalking(false)} />
    </div>
  );
}

/** Demos in the middle of the screen with one thing to say, and nothing else on it. */
export function Beat({ say, pose = "hello", size = "min(176px, 27cqh)" }: { say: string; pose?: DemosPose; size?: number | string }) {
  const [talking, setTalking] = useState(true);
  return (
    <div className="flex flex-1 flex-col items-center justify-center" style={{ paddingBottom: "7cqh" }}>
      <Bubble say={say} tail="down" from={420} onDone={() => setTalking(false)} style={{ maxWidth: 300, marginBottom: 20 }} />
      <Demos pose={pose} size={size} talking={talking} arrive />
    </div>
  );
}

export function Meter({ value, fill, label }: { value: number; fill?: string; label: string }) {
  return (
    <div className="meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)} style={fill ? ({ "--fill": fill } as CSSProperties) : undefined}>
      <i style={{ width: `${Math.max(5, value * 100)}%` }} />
    </div>
  );
}

const icon = { fill: "none", stroke: "currentColor", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
export const BackIcon = () => <svg width="24" height="20" viewBox="0 0 24 20" {...icon} strokeWidth="2.8"><path d="M22 10H2.6M10 2.4 2.4 10l7.6 7.6" /></svg>;
export const CloseIcon = () => <svg width="21" height="21" viewBox="0 0 21 21" {...icon} strokeWidth="3"><path d="m2.5 2.5 16 16M18.5 2.5l-16 16" /></svg>;
export const TickDisc = ({ bad = false }: { bad?: boolean }) => (
  <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="13" fill="currentColor" /><path d={bad ? "m9 9 8 8M17 9l-8 8" : "m7.5 13.5 3.6 3.6 7.4-7.6"} fill="none" stroke="var(--pt, #fff)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

/** What just happened, in its colour, with the way on inside it. */
export function Panel({ tone, title, children, action, onAction }: { tone: "good" | "bad" | "gold"; title: string; children?: ReactNode; action: string; onAction: () => void }) {
  return (
    <div className="panel" data-tone={tone} role={tone === "bad" ? "alert" : "status"} style={{ "--pt": `var(--${tone}-tint)` } as CSSProperties}>
      <h2><TickDisc bad={tone === "bad"} />{title}</h2>
      {children ? <p>{children}</p> : null}
      <div style={{ marginTop: 16 }}><Key tone={tone} onClick={onAction}>{action}</Key></div>
    </div>
  );
}

export function Sheet({ children, onClose, label }: { children: ReactNode; onClose: () => void; label: string }) {
  return (
    <>
      <div className="dim" onClick={onClose} aria-hidden="true" />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={label}><div className="grab" aria-hidden="true" />{children}</div>
    </>
  );
}

/** A number counting up to itself, once. */
export function Climb({ to, ms = 900, wait = 300 }: { to: number; ms?: number; wait?: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setN(to); return; }
    let raf = 0;
    const t0 = performance.now() + wait;
    const step = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - t0) / ms));
      setN(Math.round(to * (1 - (1 - p) ** 3)));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, ms, wait]);
  return <>{n}</>;
}
