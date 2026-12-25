"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { haptic } from "@/lib/haptics";

/** Somebody going along with the arrow keys has stopped on one. */
const SETTLES_MS = 700;

/**
 * The hours a reminder can come at, as the line: a dot for each, and the one it comes at is a
 * bar. A thumb anywhere on it has it, and goes along it: the bar is under the thumb from the
 * first frame and there is a tick at every hour. `onOver` hears each of them as it goes by, and
 * null if the page was being scrolled after all; `onHour` hears the one it was let go on.
 * `onThumb` hears where the thumb itself is, and null once it is gone.
 *
 * One slider for Tab and for a screen reader, with the arrows, Home and End.
 */
export function HourLine({ hours, value, say, onOver, onHour, onThumb }: { hours: readonly number[]; /** one that is not among them stands nowhere */ value: number; say: (hour: number) => string; onOver: (hour: number | null) => void; onHour: (hour: number) => void; onThumb?: (x: number | null, y?: number) => void }) {
  const line = useRef<HTMLDivElement>(null);
  const held = useRef<{ id: number; hour: number } | null>(null);
  const [grabbed, setGrabbed] = useState(false);
  const settles = useRef(0);
  useEffect(() => () => window.clearTimeout(settles.current), []);
  const at = hours.indexOf(value);

  const under = (x: number) => {
    const { left, width } = line.current!.getBoundingClientRect();
    return hours[Math.max(0, Math.min(hours.length - 1, Math.floor(((x - left) / Math.max(1, width)) * hours.length)))];
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    window.clearTimeout(settles.current);
    const hour = under(e.clientX);
    held.current = { id: e.pointerId, hour };
    setGrabbed(true);
    haptic("select");
    onOver(hour);
    onThumb?.(e.clientX, e.clientY);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const h = held.current;
    if (!h || h.id !== e.pointerId) return;
    onThumb?.(e.clientX, e.clientY);
    const hour = under(e.clientX);
    if (hour === h.hour) return;
    h.hour = hour;
    haptic("detent");
    onOver(hour);
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const h = held.current;
    if (!h || h.id !== e.pointerId) return;
    held.current = null;
    setGrabbed(false);
    onThumb?.(null);
    if (e.type === "pointercancel") return onOver(null);
    onHour(h.hour);
  };
  const key = (e: KeyboardEvent) => {
    const to = { ArrowRight: at + 1, ArrowUp: at + 1, ArrowLeft: at - 1, ArrowDown: at - 1, Home: 0, End: hours.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const hour = hours[Math.max(0, Math.min(hours.length - 1, to))];
    if (hour === value) return;
    onOver(hour);
    window.clearTimeout(settles.current);
    settles.current = window.setTimeout(() => onHour(hour), SETTLES_MS);
  };
  return (
    <div className="hours-room">
      <div ref={line} role="slider" tabIndex={0} aria-label="When it comes" aria-valuemin={hours[0]} aria-valuemax={hours[hours.length - 1]} aria-valuenow={value} aria-valuetext={say(value)} className="hours" data-held={grabbed ? "" : undefined} data-no-swipe="" data-look="reminder-hours" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}>
        {hours.map((h, i) => <i key={h} data-on={h === value ? "" : undefined} data-by={at >= 0 && Math.abs(i - at) <= 2 && i !== at ? Math.abs(i - at) : undefined} style={{ "--i": i } as CSSProperties} />)}
      </div>
      <p className="ends" aria-hidden="true"><span>{say(hours[0])}</span><span>{say(hours[hours.length - 1])}</span></p>
    </div>
  );
}

/** The hour, as big as a page: a drum with all of them on it, which goes round to the one it is at. */
export function HourDrum({ hours, value, say }: { hours: readonly number[]; value: number; say: (hour: number) => string }) {
  const all = hours.includes(value) ? hours : [...hours, value].sort((a, b) => a - b);
  return (
    <p className="hour-drum" aria-hidden="true">
      <span style={{ "--at": all.indexOf(value) } as CSSProperties}>{all.map((h) => <b key={h}>{say(h)}</b>)}</span>
    </p>
  );
}
