"use client";

import { forwardRef, useEffect, useId, useImperativeHandle, useMemo, useRef } from "react";
import { VIEW_BOX, demosSvg, type DemosPose } from "./rig";
import "./demos.css";

export type { DemosPose } from "./rig";

/** The frames his mouth walks while he talks. Never the same one twice, and it always ends closed. */
const TALK = ["open", "smile", "o", "open", "flat", "o"] as const;
const TALK_MS = 92;

export interface DemosHandle {
  /** 0 to 1: how loud the person is. Written straight to the element, so a mic loop costs React nothing. */
  level(value: number): void;
  /** One beat of life in answer to something the person did. */
  beat(kind: "nod" | "note"): void;
}

/**
 * Demos on a screen. Decorative by default: what he says is in his bubble, so a
 * screen reader hears the words once and not the picture.
 */
export const Demos = forwardRef<
  DemosHandle,
  { pose?: DemosPose; /** width in px, or any CSS length */ size?: number | string; talking?: boolean; idle?: boolean; arrive?: boolean; label?: string; className?: string }
>(function Demos({ pose = "neutral", size = 160, talking = false, idle = true, arrive = false, label, className = "" }, handle) {
  const el = useRef<HTMLSpanElement>(null);
  const uid = `d${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const html = useMemo(() => ({ __html: demosSvg(pose, uid) }), [pose, uid]);

  useEffect(() => {
    const node = el.current;
    if (!node || !talking) return;
    let i = 0;
    const id = window.setInterval(() => {
      node.dataset.mouth = TALK[i++ % TALK.length];
    }, TALK_MS);
    return () => {
      window.clearInterval(id);
      delete node.dataset.mouth;
    };
  }, [talking]);

  useImperativeHandle(handle, () => ({
    level: (v) => el.current?.style.setProperty("--level", String(Math.max(0, Math.min(1, v)))),
    beat: (kind) => {
      const node = el.current;
      if (!node) return;
      delete node.dataset.beat;
      void node.offsetWidth;
      node.dataset.beat = kind;
    },
  }), []);

  return (
    <span
      ref={el}
      className={`demos ${className}`}
      data-demos=""
      data-pose={pose}
      data-idle={idle ? "" : undefined}
      data-arrive={arrive ? "" : undefined}
      style={{ width: size }}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <svg viewBox={VIEW_BOX} focusable="false" dangerouslySetInnerHTML={html} />
    </span>
  );
});
