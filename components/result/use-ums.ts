"use client";

/**
 * Hearing the ums of a recording: one that was pressed, or all of them, one after
 * another, with a breath between two (components/result/TakeLine.tsx, Score.tsx). It
 * plays through the recording's one element (components/TakeAudio.tsx), so whatever else
 * on the screen starts to sound stops it, and that is the end of it.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TakeAudio } from "@/components/TakeAudio";
import { haptic } from "@/lib/haptics";
import type { UmClip } from "@/lib/result-ums";

/** from the press to the first of them, and between the end of one and the start of the next */
const FIRST_MS = 60;
const REST_MS = 120;
/** a sound that never comes must not hold the rest of them up */
const LOST_MS = 4000;

export interface Ums {
  /** the one that is sounding, or is about to */
  um: number | null;
  /** they are going by, and this many have */
  run: number | null;
  /** that one, or nothing if it is the one that sounds */
  play: (i: number) => void;
  /** every one of them, or stop */
  all: () => void;
  stop: () => void;
}

export function useUms(take: TakeAudio, clips: readonly UmClip[]): Ums {
  const [um, setUm] = useState<number | null>(null);
  const [run, setRun] = useState<number | null>(null);
  const now = useRef<{ i: number; all: boolean; began: boolean } | null>(null);
  const timer = useRef(0);
  const { play: playTake, pause, span, ref } = take;

  const over = useCallback(() => {
    window.clearTimeout(timer.current);
    now.current = null;
    setUm(null);
    setRun(null);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const start = useCallback((i: number, all: boolean, wait: number) => {
    const clip = clips[i];
    if (!clip) return over();
    window.clearTimeout(timer.current);
    now.current = { i, all, began: false };
    const go = () => {
      setUm(i);
      if (all) setRun(i + 1);
      playTake(clip.from, clip.until);
      timer.current = window.setTimeout(() => { if (now.current?.i === i) over(); }, LOST_MS);
    };
    if (wait) timer.current = window.setTimeout(go, wait); else go();
  }, [clips, playTake, over]);

  /* The stretch is the element's own (`span`): when it has gone, this one has been heard, or something else took its place. */
  const next = useRef(() => {});
  next.current = () => {
    const at = now.current;
    if (!at) return;
    const clip = clips[at.i];
    const mine = !!span && !!clip && Math.abs(span.from - clip.from) < 0.02;
    if (mine) { at.began = true; return; }
    if (!at.began) return;
    const heard = !span && (ref.current?.currentTime ?? 0) >= clip.until - 0.15;
    if (heard && at.all && at.i + 1 < clips.length) return start(at.i + 1, true, REST_MS);
    over();
    /* they have all gone by, and nothing sounds now: the number is whole again, and that is felt */
    if (heard && at.all) window.setTimeout(() => haptic("detent"), 0);
  };
  useEffect(() => next.current(), [span]);

  return useMemo<Ums>(() => {
    const stop = () => { const was = now.current; over(); if (was) pause(); };
    return {
      um, run, stop,
      play: (i) => (now.current?.i === i && !now.current.all ? stop() : start(i, false, 0)),
      all: () => (now.current?.all ? stop() : start(0, true, FIRST_MS)),
    };
  }, [um, run, start, over, pause]);
}
