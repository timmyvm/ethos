"use client";

import { useCallback, useEffect, useRef, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { TapTick } from "@/components/ui/TapTick";
import { haptic } from "@/lib/haptics";

/** A key that is held down begins to run after this, and then an hour goes by this often. */
const HOLD_MS = 380;
const RUN_MS = 90;
/** They have stopped on one: nobody is asked for every hour that went by on the way to it. */
const SETTLES_MS = 600;

/**
 * An hour, picked with two round keys: a press is an hour, and held down they go by. The
 * hour is the big thing over the two, or between them where there is no height for that, and
 * it goes round to the next as a drum does. It stands on a booth, so the keys are cut from
 * white. At the first hour and the last there is no further to go, and that key is flat.
 *
 * It was fifteen dots a thumb went along, and a thumb covered four of them.
 *
 * `onOver` hears each hour as it goes by, and `onHour` the one they stopped on, a moment
 * later, or as they leave the page. The number is a spin button for a keyboard and a screen
 * reader: the arrows, Home and End.
 */
export function HourKeys({ hours, value, say, onOver, onHour, onPress }: { hours: readonly number[]; /** one that is not among them is still said, and either key leads back to one that is */ value: number; say: (hour: number) => string; onOver: (hour: number) => void; onHour: (hour: number) => void; /** where a finger went down on one of the keys, and null once it is up */ onPress?: (x: number | null, y?: number) => void }) {
  const at = useRef(value);
  /** what is to be kept, until it has been */
  const owed = useRef<number | null>(null);
  const kept = useRef(onHour);
  useEffect(() => { kept.current = onHour; if (owed.current === null) at.current = value; });
  const settles = useRef(0), runs = useRef(0);
  /** the press the coming click belongs to: it has had its hour already, as the key went down */
  const pressed = useRef(-Infinity);

  const keep = useCallback(() => {
    window.clearTimeout(settles.current);
    const hour = owed.current;
    owed.current = null;
    if (hour !== null) kept.current(hour);
  }, []);
  const stop = useCallback(() => { window.clearTimeout(runs.current); window.clearInterval(runs.current); }, []);
  /* a page that is left, or put away, has not forgotten the hour that was on it */
  useEffect(() => {
    const away = () => { if (document.visibilityState === "hidden") { stop(); keep(); } };
    document.addEventListener("visibilitychange", away);
    return () => { document.removeEventListener("visibilitychange", away); stop(); keep(); };
  }, [keep, stop]);

  const next = (way: 1 | -1) => (way > 0 ? hours.find((h) => h > at.current) : hours.findLast((h) => h < at.current));
  const go = (hour: number | undefined): boolean => {
    if (hour === undefined || hour === at.current) return false;
    at.current = owed.current = hour;
    onOver(hour);
    window.clearTimeout(settles.current);
    settles.current = window.setTimeout(keep, SETTLES_MS);
    return true;
  };
  const down = (way: 1 | -1) => (e: PointerEvent<HTMLButtonElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    pressed.current = performance.now();
    if (!go(next(way))) return;
    onPress?.(e.clientX, e.clientY);
    /* a finger is held by what it came down on without being asked, and in Safari that has to stay the label the phone ticks for (components/ui/TapTick.tsx) */
    if (e.pointerType === "mouse") e.currentTarget.setPointerCapture?.(e.pointerId);
    stop();
    runs.current = window.setTimeout(() => {
      runs.current = window.setInterval(() => { pressed.current = performance.now(); if (go(next(way))) haptic("detent"); else stop(); }, RUN_MS);
    }, HOLD_MS);
  };
  const up = () => { pressed.current = performance.now(); stop(); onPress?.(null); };
  /* a press that was no finger's: Enter, the space bar, a screen reader's */
  const click = (way: 1 | -1) => (e: MouseEvent) => { if (e.detail > 0 && performance.now() - pressed.current < 700) return; if (go(next(way))) haptic("detent"); };
  const key = (e: KeyboardEvent) => {
    const to = { ArrowUp: next(1), ArrowRight: next(1), ArrowDown: next(-1), ArrowLeft: next(-1), Home: hours[0], End: hours[hours.length - 1] }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    go(to);
  };

  const all = hours.includes(value) ? hours : [...hours, value].sort((a, b) => a - b);
  const Way = (way: 1 | -1, name: string, on: boolean) => (
    <button type="button" className="key hour-key" data-tone="card" aria-label={name} aria-disabled={on ? undefined : true} data-no={on ? undefined : ""} data-why={on ? undefined : ""} data-look={way > 0 ? "hour-later" : "hour-earlier"} onPointerDown={down(way)} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} onClick={click(way)}>
      <svg viewBox="0 0 28 28" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" aria-hidden="true"><path d={way > 0 ? "M14 4v20M4 14h20" : "M4 14h20"} /></svg>
      {on ? <TapTick moment="detent" /> : null}
    </button>
  );
  return (
    <div className="hour-pick" role="group" aria-label="When it comes" data-no-swipe="">
      {Way(-1, "An hour earlier", hours.some((h) => h < value))}
      <div role="spinbutton" tabIndex={0} aria-label="The hour" aria-valuemin={hours[0]} aria-valuemax={hours[hours.length - 1]} aria-valuenow={value} aria-valuetext={say(value)} className="hour-drum" onKeyDown={key}>
        <span aria-hidden="true" style={{ "--at": all.indexOf(value) } as CSSProperties}>{all.map((h) => <b key={h}><Said>{say(h)}</Said></b>)}</span>
      </div>
      {Way(1, "An hour later", hours.some((h) => h > value))}
    </div>
  );
}

/** A number and what comes after it, apart: "8 pm", "1 minute", and a phone that says 20 has nothing after it. Words with no number in front have none (`n` null). */
export function splitHour(said: string): { n: string | null; unit: string } {
  const [, n, unit] = said.match(/^(\d+)\s*(\D*)$/) ?? [null, null, ""];
  return { n: n ?? null, unit: (unit ?? "").trim() };
}

/** "8 pm", with the 8 as big as the page has room for. */
function Said({ children }: { children: string }) {
  const { n, unit } = splitHour(children);
  return <>{n ?? children}{unit ? <small>{unit}</small> : null}</>;
}
