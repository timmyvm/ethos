"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type MouseEvent, type ReactNode, type RefObject } from "react";
import { Demos, type DemosHandle, type DemosPose } from "@/components/demos/Demos";
import { playTalk } from "@/lib/intro-sound";
import { stepFor } from "@/lib/talk";
import { useRovingRadio } from "@/lib/use-roving-radio";

export type Tone = "go" | "plain" | "quiet" | "good" | "bad" | "gold" | "fire" | "royal" | "card";

/** The second half of a double tap belongs to the screen before: a key does nothing until it has been there this long. */
const NEW_MS = 350;

/** Motion off, by the phone's setting or by ours. */
export const still = () => typeof window === "undefined" || document.documentElement.dataset.motion === "reduce" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The one button. Every tap in the app that is not a row, a road key or Record
 * is one of these. The first time it can be pressed it comes up higher than
 * when it is only let go (`data-rise`), so "you can go on" is something you see.
 *
 * It is never `disabled` in the browser's sense, only `aria-disabled`: a key
 * that goes grey under a keyboard or a screen reader must not drop their place.
 */
export function Key({ tone = "go", size, busy = false, children, disabled = false, onClick, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone; size?: "s" | "sq"; busy?: boolean }) {
  const [was, setWas] = useState(disabled);
  const [rise, setRise] = useState(false);
  if (was !== disabled) { setWas(disabled); setRise(was); }
  useEffect(() => {
    if (!rise) return;
    const id = window.setTimeout(() => setRise(false), 220);
    return () => window.clearTimeout(id);
  }, [rise]);
  const born = useRef(0);
  useEffect(() => { born.current = performance.now(); }, []);
  const press = (e: MouseEvent<HTMLButtonElement>) => {
    if (disabled || busy || performance.now() - born.current < NEW_MS) return e.preventDefault();
    onClick?.(e);
  };
  return (
    <button type="button" className="key" data-tone={tone} data-size={size} data-rise={rise ? "" : undefined} aria-disabled={disabled || undefined} aria-busy={busy || undefined} {...rest} onClick={press}>
      {busy ? <span className="dots" aria-hidden="true"><i /><i /><i /></span> : children}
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

/** Answers. One of many is a radio group (one stop for Tab, arrows inside it), some of many are checkboxes; both are the same key. */
export function Choices({ options, value, onPick, multi = false, big = false, label }: { options: Option[]; value: string[]; onPick: (id: string) => void; multi?: boolean; big?: boolean; label: string }) {
  const { getItemProps } = useRovingRadio({ values: options.map((o) => o.id), value: value[0] ?? null, onChange: onPick });
  return (
    <div role={multi ? "group" : "radiogroup"} aria-label={label} className="flex flex-col" style={{ gap: big ? 22 : "min(12px, 1.6cqh)" }}>
      {options.map((o, i) => (
        <button key={o.id} type="button" role={multi ? "checkbox" : "radio"} aria-checked={value.includes(o.id)} {...(multi ? null : getItemProps(o.id, i))} className="choice rise" data-big={big ? "" : undefined} style={{ "--i": i } as CSSProperties} onClick={() => onPick(o.id)}>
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
export function Bubble({ say, tail = "left", from = 120, mute = false, told = false, onTalk, style }: { say: string; tail?: "left" | "down"; from?: number; mute?: boolean; told?: boolean; /** his first word, and his last: his mouth moves between them and at no other time */ onTalk?: (on: boolean) => void; style?: CSSProperties }) {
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
  return (
    <div ref={box} className="bub" data-tail={tail} style={style}>
      <svg className="nib" viewBox={tail === "left" ? "0 0 16 18" : "0 0 20 14"} aria-hidden="true">
        {tail === "left" ? (
          <><path d="M17 0 L2.6 8.4 Q0.6 9.8 2.8 10.8 L17 17Z" fill="var(--ground)" /><path d="M14 -4V1.8L2.6 8.4Q0.6 9.8 2.8 10.8L14 15.8V22" fill="none" stroke="var(--edge)" strokeWidth="2" strokeLinejoin="round" /></>
        ) : (
          <><path d="M0 -1 L8.6 11.2 Q10 12.8 11.4 11.2 L20 -1Z" fill="var(--ground)" /><path d="M-4 2H2.2L8.6 11.2Q10 12.8 11.4 11.2L17.8 2H24" fill="none" stroke="var(--edge)" strokeWidth="2" strokeLinejoin="round" /></>
        )}
      </svg>
      {told ? null : <span className="sr-only">{plainLine(say)}</span>}
      <span ref={text} className="said" aria-hidden="true" data-whole={whole === say ? "" : undefined} style={{ "--from": `${from}ms`, "--step": `${step}ms` } as CSSProperties}>
        {list.map((w, i) => [i && !w.glue ? " " : "", w.turn ? <br key={`turn${i}`} /> : null, <span key={`${say}${i}`} className="word" style={{ "--i": i } as CSSProperties}>{w.bold ? <b data-hue={w.hue ? "go" : undefined}>{w.text}</b> : w.text}</span>])}
      </span>
    </div>
  );
}

/** Demos at the left with his bubble: the head of every question. He stays while what is under him changes. */
export function Ask({ say, pose = "clipboard", beat = 0 }: { say: string; pose?: DemosPose; beat?: number }) {
  const him = useRef<DemosHandle>(null);
  const [talking, setTalking] = useState(false);
  useEffect(() => { if (beat) him.current?.beat("note"); }, [beat]);
  return (
    <div className="flex items-center" style={{ gap: 16, minHeight: 116 }}>
      <Demos ref={him} pose={pose} size={106} talking={talking} />
      <Bubble key={say} say={say} onTalk={setTalking} />
    </div>
  );
}

/** Demos in the middle of the screen with one thing to say, and nothing else on it. */
export function Beat({ say, pose = "hello", size = "min(176px, 27cqh)" }: { say: string; pose?: DemosPose; size?: number | string }) {
  const [talking, setTalking] = useState(false);
  return (
    <div className="flex flex-1 flex-col items-center justify-center" style={{ paddingBottom: "7cqh" }}>
      <Bubble say={say} tail="down" from={420} onTalk={setTalking} style={{ maxWidth: 300, marginBottom: 20 }} />
      <Demos pose={pose} size={size} talking={talking} arrive />
    </div>
  );
}

export function Meter({ value: raw, fill, label }: { value: number; fill?: string; label: string }) {
  const value = Math.min(1, Math.max(0, raw));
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

/**
 * While something is up, what is behind it is out of reach: of a finger, of Tab
 * and of a screen reader. Focus comes in to it and goes back where it was, and
 * Escape is the way out where there is one.
 */
function useAlone(ref: RefObject<HTMLElement | null>, onEscape?: () => void) {
  const out = useRef(onEscape);
  out.current = onEscape;
  useEffect(() => {
    const el = ref.current;
    if (!el?.parentElement) return;
    const from = document.activeElement as HTMLElement | null;
    const behind = [...el.parentElement.children].filter((x) => x !== el && !x.matches(".dim,[inert]"));
    behind.forEach((x) => x.setAttribute("inert", ""));
    el.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") out.current?.(); };
    document.addEventListener("keydown", key);
    return () => {
      behind.forEach((x) => x.removeAttribute("inert"));
      document.removeEventListener("keydown", key);
      from?.focus?.({ preventScroll: true });
    };
  }, [ref]);
}

/**
 * What just happened, in its colour. The colour slides up behind the key, and
 * the key does not move: it only changes its word and its tone, where the
 * thumb already is. Over a tab bar there is no key to keep, so all of it
 * rides up together (`ride`).
 */
export function Panel({ tone, title, children, action, onAction, ride = false }: { tone: "good" | "bad" | "gold"; title: string; children?: ReactNode; action: string; onAction: () => void; ride?: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  useAlone(el, onAction);
  return (
    <div ref={el} tabIndex={-1} className="panel" data-tone={tone} data-ride={ride ? "" : undefined} role={tone === "bad" ? "alert" : "status"} style={{ "--pt": `var(--${tone}-tint)` } as CSSProperties}>
      <div className="slab">
        <h2><TickDisc bad={tone === "bad"} />{title}</h2>
        {children ? <p>{children}</p> : null}
      </div>
      <div className="hold"><Key tone={tone} onClick={onAction}>{action}</Key></div>
    </div>
  );
}

export function Sheet({ children, onClose, label }: { children: ReactNode; onClose: () => void; label: string }) {
  const el = useRef<HTMLDivElement>(null);
  useAlone(el, onClose);
  return (
    <>
      <div className="dim" onClick={onClose} aria-hidden="true" />
      <div ref={el} tabIndex={-1} className="sheet" role="dialog" aria-modal="true" aria-label={label}><div className="grab" aria-hidden="true" />{children}</div>
    </>
  );
}

/**
 * Moments in a row: how many of `at` (ms) have passed. A tap anywhere brings
 * them all now, because nobody should wait for a show they have already seen;
 * `on` hears each one that arrives in its own time, for its sound and its haptic.
 * The last moment is always the way on, and after a skip it still comes a breath
 * later, so the tap that hurries the show can never also be the one that leaves.
 */
export function useBeats(at: readonly number[], on?: (i: number) => void): number {
  const [n, setN] = useState(0);
  const heard = useRef(on);
  heard.current = on;
  const key = at.join();
  useEffect(() => {
    const times = key.split(",").map(Number);
    /* Motion off: it is all there at once, and it still sounds, in its own time. */
    if (still()) setN(times.length);
    const ids = times.map((ms, i) => window.setTimeout(() => { setN((x) => Math.max(x, i + 1)); heard.current?.(i); }, ms));
    let hurried = false;
    const all = () => {
      if (hurried) return;
      hurried = true;
      ids.forEach((id) => window.clearTimeout(id));
      setN((x) => Math.max(x, times.length - 1));
      ids.push(window.setTimeout(() => setN(times.length), 340));
    };
    document.addEventListener("pointerdown", all, true);
    return () => { ids.forEach((id) => window.clearTimeout(id)); document.removeEventListener("pointerdown", all, true); };
  }, [key]);
  return n;
}

/**
 * A number arriving: a reel, not a counter. Each place rolls past three wrong
 * digits and stops, the last place first, in a quarter of a second.
 */
export function Reel({ to }: { to: number }) {
  const digits = [...String(to)];
  return (
    <span className="reel">
      <span className="sr-only">{to}</span>
      {digits.map((d, i) => (
        <span key={i} aria-hidden="true" style={{ "--i": digits.length - 1 - i } as CSSProperties}>
          {d}<i>{[0, (Number(d) + 4) % 10, (Number(d) + 7) % 10, d].map((x, k) => <span key={k}>{x}</span>)}</i>
        </span>
      ))}
    </span>
  );
}
