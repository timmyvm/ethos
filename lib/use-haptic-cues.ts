"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import type { HapticCue } from "./haptic-cues";
import { haptic } from "./haptics";

/**
 * A moment's haptics on its clock (#571), the way `useSoundCues` plays
 * its sounds (#505): each cue at its time from the first render that has
 * cues; a later read replaces only what has not played (a slot played
 * never plays again, a slot waiting takes its new moment); whatever is
 * still waiting is dropped when the screen goes. Started in the commit,
 * with the stars' own clock, so a haptic lands on its frame.
 */
export class HapticRunner {
  private start: number | null = null;
  private waiting = new Map<string, { key: string; atMs: number; cancel: () => void }>();
  private played = new Set<string>();
  constructor(
    private play: (c: HapticCue) => void = (c) => haptic(c.moment, { step: c.step }),
    private now: () => number = () => (typeof performance !== "undefined" ? performance.now() : Date.now()),
    private later: (fn: () => void, ms: number) => () => void = (fn, ms) => {
      const t = setTimeout(fn, ms);
      return () => clearTimeout(t);
    }
  ) {}

  private elapsed(): number {
    if (this.start === null) this.start = this.now();
    return this.now() - this.start;
  }

  private settle(elapsed: number): void {
    for (const [slot, w] of this.waiting) {
      if (w.atMs <= elapsed) {
        this.waiting.delete(slot);
        this.played.add(slot);
      }
    }
  }

  run(cues: readonly HapticCue[]): void {
    const elapsed = this.elapsed();
    this.settle(elapsed);
    const keyOf = (c: HapticCue) => `${c.moment}:${c.step ?? 0}@${c.atMs}`;
    const want = new Map(cues.map((c) => [c.slot, c] as const));
    for (const [slot, w] of this.waiting) {
      const next = want.get(slot);
      if (!next || keyOf(next) !== w.key) {
        w.cancel();
        this.waiting.delete(slot);
      }
    }
    for (const c of cues) {
      if (this.played.has(c.slot) || this.waiting.has(c.slot)) continue;
      const delay = Math.max(0, c.atMs - elapsed);
      const at = elapsed + delay;
      const cancel = this.later(() => {
        this.waiting.delete(c.slot);
        this.played.add(c.slot);
        this.play(c);
      }, delay);
      this.waiting.set(c.slot, { key: keyOf(c), atMs: at, cancel });
    }
  }

  cancel(): void {
    for (const w of this.waiting.values()) w.cancel();
    this.waiting.clear();
  }
}

/** Pass null until the moment starts. */
export function useHapticCues(cues: readonly HapticCue[] | null): void {
  const runner = useRef<HapticRunner | null>(null);
  const key = cues ? cues.map((c) => `${c.slot}:${c.moment}:${c.step ?? 0}@${c.atMs}`).join("|") : "";
  useLayoutEffect(() => {
    if (!cues || cues.length === 0) return;
    if (!runner.current) runner.current = new HapticRunner();
    runner.current.run(cues);
    // The key is the cues: a re-render with the same cues changes nothing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => () => runner.current?.cancel(), []);
}
