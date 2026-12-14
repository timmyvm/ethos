"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { CueRunner, canSound, playSound } from "./sound";
import { countTicks, xpTicksOwed, type Cue } from "./sound-recipes";

/**
 * Plays a moment's sounds on its clock (#505): each cue at its time from
 * the first render that has cues, a later read replacing only what has
 * not played (`CueRunner`), and whatever is still waiting dropped when
 * the screen goes. Pass null until the moment starts.
 *
 * In the commit, not after the paint: the stars' landings start their
 * clock with the frame they are drawn in, and a passive effect on a busy
 * glance ran up to 300ms behind them (LOOK_SOUND=1 measured it), so every
 * ding came late. A layout effect starts the cues' clock with theirs.
 */
export function useSoundCues(cues: readonly Cue[] | null): void {
  const runner = useRef<CueRunner | null>(null);
  const key = cues ? cues.map((c) => `${c.slot}:${c.sound}@${c.atMs}`).join("|") : "";
  useLayoutEffect(() => {
    if (!cues || cues.length === 0) return;
    if (!runner.current) runner.current = new CueRunner();
    runner.current.run(cues);
    // The key is the cues: a re-render with the same cues changes nothing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => () => runner.current?.cancel(), []);
}

/**
 * A count's ticks (CountUp's `onClimb`): a click each step the shown
 * number passes, or one as it lands when there is no climb (reduced
 * motion). Returns the stop.
 */
export function tickClimb(from: number, to: number, durationMs: number): () => void {
  if (durationMs <= 0) {
    playSound("tick");
    return () => {};
  }
  const runner = new CueRunner();
  runner.run(countTicks(from, to, durationMs));
  return () => runner.cancel();
}

const HEARD = "ethos.xp.heard";

/**
 * XP today's ticks are owed once per climb this phone has not heard
 * (`xpTicksOwed`): read and marked in one go, so a second visit to You
 * with the same XP is quiet.
 *
 * An empty store is seeded silently with today's number (plan.md
 * section 4, owed once): the first visit after this shipped, cleared
 * storage, a private window and the iPhone app's first launch (its
 * storage is not Safari's) hear nothing; only a rise after the seed
 * plays. The key is marked heard only when a sound could play: a visit
 * before any tap, or with Sound off, leaves the climb owed.
 */
export function claimXpTicks(today: number, day: string): boolean {
  let raw: string | null = null;
  let heard: { day: string; xp: number } | null = null;
  try {
    raw = localStorage.getItem(HEARD);
    const parsed = raw ? (JSON.parse(raw) as { day?: unknown; xp?: unknown }) : null;
    heard = parsed && typeof parsed.day === "string" && typeof parsed.xp === "number" ? { day: parsed.day, xp: parsed.xp } : null;
  } catch {}
  if (!heard) {
    try {
      localStorage.setItem(HEARD, JSON.stringify({ day, xp: today }));
    } catch {}
    return false;
  }
  /* Nothing can sound yet (no tap this visit, or Sound off): the climb
     stays owed for a visit that can hear it. */
  if (!canSound()) return false;
  const owed = xpTicksOwed(today, day, heard);
  if (owed) {
    try {
      localStorage.setItem(HEARD, JSON.stringify({ day, xp: today }));
    } catch {}
  }
  return owed;
}
