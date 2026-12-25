"use client";

import { useEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode, type Ref } from "react";
import { Key } from "./Key";
import { Line, SENTENCE, SLOTS } from "./Line";
import { BackIcon, CloseIcon } from "./icons";

/**
 * A screen that is the whole phone (DESIGN.md, section 5): back or a cross at the
 * top left, words under it, one thing, and the key at the foot. No tab bar.
 *
 *   <Flow>
 *     <FlowBar onClose={leave} />
 *     <FlowBody> … </FlowBody>
 *     <Foot><Go onClick={next}>Continue</Go></Foot>
 *   </Flow>
 *
 * It is its own container: insides can measure the phone in cqw and cqh.
 *
 * `data-wide` is for the few that somebody meets first and may well meet on a computer:
 * the landing, the first run, the account pages. Past a phone's width the page is the
 * window, with what is on it in a column in the middle (app/globals.css, the front door).
 * Everything else in the app stays the phone it is.
 */
export function Flow({ children, className = "", ...rest }: HTMLAttributes<HTMLElement> & { children: ReactNode; ref?: Ref<HTMLElement>; "data-live"?: ""; /** what is on it is going, and what of it stays (carry.ts) */ "data-going"?: "" | "him" | "record" }) {
  return <main {...rest} className={`flow ${className}`}>{children}</main>;
}

/** What is over the first word: clear of the phone's own top, whatever phone it is. */
export const TOP = "calc(var(--safe-t) + 8px)";

/** The top of a flow. As a page's bar does (components/ui/ScreenHeader.tsx), it draws its rule once something has gone under it. */
export function FlowBar({ onBack, onClose, label, progress, progressLabel = "How far through", unsaid = false, hidden = false, children }: { onBack?: () => void; onClose?: () => void; /** what leaving is called, for somebody who cannot see the mark */ label?: string; /** nought to one: the line, and there is no other progress bar */ progress?: number; /** what the line is of, aloud */ progressLabel?: string; /** nobody has spoken in it yet, so it is dots and no voice: time to read in */ unsaid?: boolean; /** the way out is gone while a mic is hot; its place is not */ hidden?: boolean; /** at the right end */ children?: ReactNode }) {
  const out = onBack ?? onClose;
  const el = useRef<HTMLDivElement>(null);
  const [under, setUnder] = useState(false);
  /* what is next to it is another screen's now and then, with the same bar over it */
  useEffect(() => {
    const body = el.current?.nextElementSibling;
    if (!body) return;
    const look = () => setUnder(body.scrollTop > 0);
    look();
    body.addEventListener("scroll", look, { passive: true });
    return () => body.removeEventListener("scroll", look);
  });
  return (
    <div ref={el} data-under={under ? "" : undefined} className="flow-bar flex items-center" style={{ position: "relative", zIndex: 2, flex: "none", gap: 18, justifyContent: "space-between", padding: `${TOP} var(--side, var(--gutter)) 0`, minHeight: 44, boxSizing: "content-box", borderBottom: `2px solid ${under ? "var(--edge)" : "transparent"}`, marginBottom: -2 }}>
      {out ? <button type="button" className="ico" aria-label={label ?? (onBack ? "Back" : "Leave")} onClick={out} inert={hidden || undefined} style={{ visibility: hidden ? "hidden" : undefined }}>{onBack ? <BackIcon /> : <CloseIcon />}</button> : <span style={{ width: 22, height: 44 }} />}
      {progress === undefined ? null : <div className="flex-1"><Line height={26} dot={3.5} bars={unsaid ? [] : SENTENCE} to={Math.max(1, Math.round(Math.min(1, progress) * SLOTS))} progress={progress} label={progressLabel} /></div>}
      {children}
    </div>
  );
}

/** What is between the bar and the foot. It scrolls if it has to, and only then does the foot draw its rule. */
export function FlowBody({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <div className="flow-body flex min-h-0 flex-1 flex-col overflow-y-auto" style={{ padding: "min(10px, 1.2cqh) var(--side, var(--gutter)) 18px", ...style }}>{children}</div>;
}

/** The foot. Its key stands 50 from the bottom of the phone on every screen, or 106 with a quiet one under it. It draws its line only while something runs under it. */
export function Foot({ children, hidden = false }: { children: ReactNode; /** its place is kept, so nothing moves when it comes */ hidden?: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  const [ruled, setRuled] = useState(false);
  useEffect(() => {
    const over = el.current?.previousElementSibling;
    if (!over || !/auto|scroll/.test(getComputedStyle(over).overflowY)) return;
    const look = () => setRuled(over.scrollHeight - over.clientHeight > 1);
    const watch = new ResizeObserver(look);
    watch.observe(over);
    look();
    /* and once more when what was still flying to its place has got there: on its way it reaches past the end, and nothing is resized when it lands */
    const settled = window.setTimeout(look, 460);
    return () => { watch.disconnect(); window.clearTimeout(settled); };
  });
  return <div ref={el} className="shelf flex flex-col" data-ruled={ruled ? "" : undefined} style={{ flex: "none", gap: 8, visibility: hidden ? "hidden" : undefined }}>{children}</div>;
}

/** The way on: it comes up once the screen has settled, and when it is pressed it goes down for good, in its own colour, so moving on is one thing that happened and never a tap and then a wait. */
export function Go({ after = 380, ready = true, wants, onClick, children }: { /** ms after it is ready */ after?: number; ready?: boolean; /** what it says for as long as it is not, where that is long enough to be read: "Listening" */ wants?: string; onClick: () => void; children: ReactNode }) {
  const [up, setUp] = useState(false);
  const [spent, setSpent] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const id = window.setTimeout(() => setUp(true), after);
    return () => window.clearTimeout(id);
  }, [ready, after]);
  return <Key disabled={!up || spent} wants={up ? undefined : wants} data-held={spent ? "" : undefined} onClick={() => { setSpent(true); onClick(); }}>{children}</Key>;
}
