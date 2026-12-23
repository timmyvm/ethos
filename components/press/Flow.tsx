"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Key } from "./Key";
import { Line, SLOTS } from "./Line";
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
 */
export function Flow({ children, className = "", ...rest }: { children: ReactNode; className?: string; style?: CSSProperties; "data-live"?: ""; "data-going"?: "" }) {
  return <main {...rest} className={`flow ${className}`}>{children}</main>;
}

/** What is over the first word: clear of the phone's own top, whatever phone it is. */
export const TOP = "calc(var(--safe-t) + 8px)";

export function FlowBar({ onBack, onClose, label, progress, hidden = false, children }: { onBack?: () => void; onClose?: () => void; /** what leaving is called, for somebody who cannot see the mark */ label?: string; /** nought to one: the line, and there is no other progress bar */ progress?: number; /** the way out is gone while a mic is hot; its place is not */ hidden?: boolean; /** at the right end */ children?: ReactNode }) {
  const out = onBack ?? onClose;
  return (
    <div className="flex items-center" style={{ flex: "none", gap: 18, justifyContent: "space-between", padding: `${TOP} var(--gutter) 0`, minHeight: 44, boxSizing: "content-box" }}>
      {out ? <button type="button" className="ico" aria-label={label ?? (onBack ? "Back" : "Leave")} onClick={out} inert={hidden || undefined} style={{ visibility: hidden ? "hidden" : undefined }}>{onBack ? <BackIcon /> : <CloseIcon />}</button> : <span style={{ width: 22, height: 44 }} />}
      {progress === undefined ? null : <div className="flex-1"><Line height={26} dot={3.5} to={Math.max(1, Math.round(Math.min(1, progress) * SLOTS))} progress={progress} label="How far through" /></div>}
      {children}
    </div>
  );
}

/** What is between the bar and the foot. It scrolls if it has to, and only then does the foot draw its rule. */
export function FlowBody({ children, className = "", style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return <div className={`flex min-h-0 flex-1 flex-col overflow-y-auto ${className}`} style={{ padding: "min(10px, 1.2cqh) var(--gutter) 18px", ...style }}>{children}</div>;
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
    return () => watch.disconnect();
  });
  return <div ref={el} className="shelf flex flex-col" data-ruled={ruled ? "" : undefined} style={{ flex: "none", gap: 8, visibility: hidden ? "hidden" : undefined }}>{children}</div>;
}

/** The way on: it comes up once the screen has settled, and when it is pressed it goes down for good, so moving on is one thing that happened and never a tap and then a wait. */
export function Go({ after = 380, ready = true, onClick, children }: { /** ms after it is ready */ after?: number; ready?: boolean; onClick: () => void; children: ReactNode }) {
  const [up, setUp] = useState(false);
  const [spent, setSpent] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const id = window.setTimeout(() => setUp(true), after);
    return () => window.clearTimeout(id);
  }, [ready, after]);
  return <Key disabled={!up || spent} onClick={() => { setSpent(true); onClick(); }}>{children}</Key>;
}
