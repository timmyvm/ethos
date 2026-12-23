"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Demos } from "@/components/demos/Demos";
import { Key, still } from "@/components/press/parts";

export const TOP = "calc(max(env(safe-area-inset-top), var(--head, 0px)) + 8px)";
export const hue = (name: string): CSSProperties => ({ "--hue": `var(--${name})`, "--hue-lip": `var(--${name}-lip)` }) as CSSProperties;

/** The way on: it comes up once the screen has settled, and when it is pressed it goes down for good. */
export function Go({ after = 380, ready = true, onClick, children }: { after?: number; ready?: boolean; onClick: () => void; children: ReactNode }) {
  const [up, setUp] = useState(false);
  const [spent, setSpent] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const id = window.setTimeout(() => setUp(true), after);
    return () => window.clearTimeout(id);
  }, [ready, after]);
  return <Key disabled={!up || spent} onClick={() => { setSpent(true); onClick(); }}>{children}</Key>;
}

/** The foot of a screen. It draws its line only while something runs under it. */
export function Foot({ children, hidden = false }: { children: ReactNode; hidden?: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  const [ruled, setRuled] = useState(false);
  useEffect(() => {
    const over = el.current?.previousElementSibling;
    /* only something that scrolls can run under it: a thing on its way in is not */
    if (!over || !/auto|scroll/.test(getComputedStyle(over).overflowY)) return;
    const look = () => setRuled(over.scrollHeight - over.clientHeight > 1);
    const watch = new ResizeObserver(look);
    watch.observe(over);
    look();
    return () => watch.disconnect();
  });
  return <div ref={el} className="shelf" data-ruled={ruled ? "" : undefined} style={{ visibility: hidden ? "hidden" : undefined }}>{children}</div>;
}

/** The name, with its letters set by eye: "e" and "o" sit too close to what follows them at this weight. */
export const Wordmark = ({ size, color }: { size: number | string; color: string }) => (
  <span aria-hidden="true" style={{ font: `800 ${typeof size === "number" ? `${size}px` : size}/1.08 var(--font-lexend)`, letterSpacing: "-0.035em", color }}><span style={{ letterSpacing: "0.005em" }}>e</span>th<span style={{ letterSpacing: "0.015em" }}>o</span>s</span>
);

/** The app's icon: all of his head, as a thing you could pick up, on the accent, with a cream line round him so his outline holds at 29 pixels, and a mic up at his mouth. */
const LINE = "#fff3e3";
export const AppIcon = ({ size }: { size: number }) => {
  const r = Math.max(0.6, size * 0.012);
  return (
    <span aria-hidden="true" style={{ position: "relative", display: "block", flex: "none", width: size, height: size, borderRadius: size * 0.225, background: "#f5600a", overflow: "hidden" }}>
      <span style={{ position: "absolute", left: size * -0.14, top: size * 0.1, filter: [[r, 0], [-r, 0], [0, r], [0, -r]].map(([x, y]) => `drop-shadow(${x}px ${y}px 0 ${LINE})`).join(" ") }}><Demos pose="mic" days={-1} size={size * 1.3} idle={false} /></span>
    </span>
  );
};

/** Where the line and he were on the last screen, so that on this one they come from there and never jump. */
const were = new Map<string, DOMRect>();
export const leaveAt = (name: "line" | "him", el: Element | null | undefined) => { if (el) were.set(name, el.getBoundingClientRect()); };
export function comeFrom(name: "line" | "him", el: HTMLElement | null) {
  const from = were.get(name);
  were.delete(name);
  if (!el || !from || still()) return;
  const to = el.getBoundingClientRect();
  /* the phone may be drawn smaller than it is laid out (on the plan's page) */
  const k = to.width / (el.offsetWidth || 1) || 1;
  const frames = [{ transformOrigin: "0 0", transform: `translate(${(from.left - to.left) / k}px, ${(from.top - to.top) / k}px) scale(${from.width / to.width}, ${from.height / to.height})` }, { transformOrigin: "0 0", transform: "none" }];
  try { el.animate(frames, { duration: 400, easing: getComputedStyle(el).getPropertyValue("--move").trim() }); }
  catch { el.animate(frames, { duration: 400, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }); }
}
