"use client";

/** The kit in one place, for the prototype (app/workbench/feel). The app imports each part from its own file. */
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Demos, type DemosPose } from "@/components/demos/Demos";
import { Bubble } from "./Bubble";

export { Key, KeyLink, type Tone } from "./Key";
export { Choices, type Option } from "./Choices";
export { Ask, Bubble, plainLine } from "./Bubble";
export { BackIcon, CloseIcon } from "./icons";
export { useBeats } from "./beats";
export { Reel } from "./Reel";
export { NEW_MS, still } from "./still";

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
