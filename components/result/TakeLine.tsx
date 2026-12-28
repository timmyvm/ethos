"use client";

/**
 * What they said, as the big line at the foot of the words about it: the score, a round, one
 * too short. It is the line they made, and it plays. A finger on an um hears that um, with
 * the word over it; anywhere else it plays from there; and while it plays, a press stops it.
 * A finger that slides along it has the needle, and it plays from where that is let go.
 *
 * The needle is there on the frame the finger lands, and the sound when it lifts, because a
 * phone only lets a finger that has lifted start one.
 *
 * Where nothing can be heard it is a picture, and nothing on it says otherwise.
 */

import { useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type Ref } from "react";
import { Line, SLOTS } from "@/components/press/Line";
import { useAlong, useTakeSound } from "@/components/press/Player";
import type { TakeAudio } from "@/components/TakeAudio";
import { clock } from "@/lib/glance";
import { haptic } from "@/lib/haptics";
import { umNear, type UmClip } from "@/lib/result-ums";
import type { Ums } from "./use-ums";

/** further than this along it and it is not a press any more */
const SLIDE_PX = 9;
/** what a finger is on: one of the ums, or a second of the recording */
type Aim = { um: number } | { at: number };

export function TakeLine({ ref, take, ums, clips, places, seconds, long = seconds, bars, hues, pins, hang, shown = places.length, gold = 0, tone = "var(--voice-2)", height, label, ready = true, className = "", children }: {
  /** the row of bars, for whoever moves it from one screen to the next */
  ref?: Ref<HTMLDivElement>;
  take: TakeAudio;
  ums: Ums;
  clips: readonly UmClip[];
  /** the place of each um on it, in the order they were said */
  places: readonly number[];
  seconds: number;
  /** how long all of the line is, where that is more than they talked: a round's own clock */
  long?: number;
  bars: readonly number[];
  /** places with a colour of their own: a quiet, where the better words were */
  hues?: ReadonlyMap<number, string>;
  pins?: ReadonlyMap<number, number> | boolean;
  hang?: number;
  /** how many of the ums he has got to */
  shown?: number;
  gold?: number;
  tone?: string;
  height: string;
  label: string;
  /** it can be pressed: not while he is still going through it */
  ready?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const sound = useTakeSound(take, seconds);
  const row = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => row.current as HTMLDivElement, []);
  const needle = useRef<HTMLElement>(null);
  const chip = useRef<HTMLElement>(null);
  /** all of it is playing, and not one um out of it */
  const whole = sound.on && ums.um === null && take.span === null;
  /** where a finger has it, before anything sounds */
  const [aim, setAim] = useState<Aim | null>(null);
  const held = useRef<{ id: number; x: number; aim: Aim | null } | null>(null);
  const live = ready && take.playable;

  const on = aim && "um" in aim ? aim.um : ums.um;
  const at = aim && "at" in aim ? aim.at : null;
  const shows = live && (on !== null || at !== null || whole);

  const put = useCallback((where: number) => {
    const el = needle.current, wide = row.current?.offsetWidth ?? 0;
    if (el) el.style.transform = `translateX(${(Math.min(1, Math.max(0, where)) * wide).toFixed(2)}px)`;
    const past = Math.floor(where * SLOTS);
    [...(row.current?.children ?? [])].forEach((bar, i) => bar.toggleAttribute("data-heard", whole && i <= past));
  }, [whole]);
  useAlong(sound, (s) => put(on !== null ? ((places[on] ?? 0) + 0.5) / SLOTS : (at ?? s) / long));
  useLayoutEffect(() => {
    [...(row.current?.children ?? [])].forEach((bar, i) => bar.toggleAttribute("data-now", on !== null && places[on] === i));
    /* the word stays on the page, however near the edge its um was */
    const el = chip.current, wide = row.current?.offsetWidth ?? 0;
    if (!el || on === null) return;
    const half = el.offsetWidth / 2, x = ((places[on] + 0.5) / SLOTS) * wide;
    el.style.left = `${Math.min(wide - half + 6, Math.max(half - 6, x))}px`;
  }, [on, places]);

  /* on the row itself: what a finger can land on reaches a little past both its ends, and a phone may be drawn smaller than it is laid out */
  const where = (e: PointerEvent) => { const el = row.current!, r = el.getBoundingClientRect(), k = r.width / (el.offsetWidth || 1) || 1; return { x: (e.clientX - r.left) / k, wide: el.offsetWidth }; };
  const second = ({ x, wide }: { x: number; wide: number }) => Math.min(seconds - 0.05, Math.max(0, (x / Math.max(1, wide)) * long));
  const near = ({ x, wide }: { x: number; wide: number }) => umNear(x, places.slice(0, shown), wide);
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    const p = where(e), i = near(p), stops = i === null && (whole || ums.um !== null);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    haptic("tap");
    if (stops) { ums.stop(); sound.stop(); }
    held.current = { id: e.pointerId, x: p.x, aim: stops ? null : i === null ? { at: second(p) } : { um: i } };
    setAim(held.current.aim);
  };
  const slide = (e: PointerEvent<HTMLDivElement>) => {
    const h = held.current;
    if (!h?.aim || h.id !== e.pointerId) return;
    const p = where(e);
    if ("um" in h.aim && Math.abs(p.x - h.x) < SLIDE_PX) return;
    h.aim = { at: second(p) };
    setAim(h.aim);
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const h = held.current;
    if (!h || h.id !== e.pointerId) return;
    held.current = null;
    setAim(null);
    if (!h.aim || e.type === "pointercancel") return;
    if ("um" in h.aim) return ums.play(h.aim.um);
    ums.stop();
    sound.play(h.aim.at);
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (whole || ums.um !== null) { ums.stop(); sound.stop(); } else sound.play(); return; }
    const step = seconds / 20, to = { ArrowRight: sound.at() + step, ArrowUp: sound.at() + step, ArrowLeft: sound.at() - step, ArrowDown: sound.at() - step, Home: 0, End: seconds - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    ums.stop();
    sound.play(Math.min(seconds - 0.1, Math.max(0, to)));
  };

  const word = on === null ? null : clips[on]?.word;
  const slots = useMemo(() => places.slice(0, shown), [places, shown]);
  return (
    <div className={`take-line ${className}`} data-plays={live ? "" : undefined} data-sounds={whole ? "" : undefined}>
      <Line ref={row} bars={bars} ums={slots} counted={shows ? false : pins} hang={hang} height={height} gold={gold} tone={tone} hues={hues} label={live ? undefined : label} />
      {children}
      <i ref={needle} className="take-needle" data-on={shows ? "" : undefined} aria-hidden="true" />
      {word ? <b ref={chip} className="take-word" aria-hidden="true">{word}</b> : null}
      {live ? <div className="take-hits" role="slider" tabIndex={0} aria-label={`${label}. Press to hear it`} aria-valuemin={0} aria-valuemax={Math.round(seconds)} aria-valuenow={Math.round(sound.at())} aria-valuetext={`${clock(sound.at())} of ${clock(seconds)}`} data-no-swipe="" onPointerDown={down} onPointerMove={slide} onPointerUp={up} onPointerCancel={up} onKeyDown={key} /> : null}
    </div>
  );
}
