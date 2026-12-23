"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Demos } from "@/components/demos/Demos";
import { Key } from "@/components/press/parts";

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

/** The app's icon: all of his head, as a thing you could pick up, on a ground that is not his own colour, with a mic up at his mouth. */
export const AppIcon = ({ size }: { size: number }) => (
  <span aria-hidden="true" className="icon" style={{ position: "relative", display: "block", flex: "none", width: size, height: size, borderRadius: size * 0.225, background: "#fff0dc", overflow: "hidden" }}>
    <span style={{ position: "absolute", left: size * -0.115, top: size * 0.12 }}><Demos pose="mic" size={size * 1.23} idle={false} /></span>
  </span>
);
