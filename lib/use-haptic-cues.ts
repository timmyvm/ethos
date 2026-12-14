"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import type { HapticCue } from "./haptic-cues";
import { haptic, hapticLater, hapticLead } from "./haptics";

/**
 * A moment's haptics on its clock (#571), the way `useSoundCues` plays
 * its sounds (#505): each cue at its time from the first render that has
 * cues; a later read replaces only what has not played (a slot played
 * never plays again, a slot waiting takes its new moment); whatever is
 * still waiting is dropped when the screen goes. Started in the commit,
 * with the stars' own clock, so a haptic lands on its frame.
 *
 * The clock is the screen's (`performance.now()` from its first frame),
 * never the sound's schedule, which lib/sound.ts pulls early by the
 * output's latency. In the app, a moment the plugin plays is handed
 * over `NATIVE_LOOKAHEAD_MS` early with the rest as its delay, so the
 * engine's own clock lands it on that frame (plan 3); handed over, it
 * counts as played, and leaving the screen before it lands stops it.
 */
export class HapticRunner {
  private start: number | null = null;
  private waiting = new Map<string, { key: string; atMs: number; cancel: () => void }>();
  private played = new Set<string>();
  /* Handed over ahead and not yet due: leaving stops them. */
  private ahead = new Map<string, { atMs: number; cancel: () => void }>();
  constructor(
    private play: (c: HapticCue, delayMs: number) => (() => void) | void = (c, delayMs) => haptic(c.moment, { step: c.step, delayMs }),
    private now: () => number = () => (typeof performance !== "undefined" ? performance.now() : Date.now()),
    /* Through haptics' own timer, so stopHaptics (Record's press) calls off what is still waiting. */
    private later: (fn: () => void, ms: number) => () => void = hapticLater,
    private lead: (c: HapticCue) => number = (c) => hapticLead(c.moment, c.step)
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
    for (const [slot, a] of this.ahead) if (a.atMs <= elapsed) this.ahead.delete(slot);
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
      const lead = Math.max(0, this.lead(c));
      const due = Math.max(elapsed, c.atMs);
      const delay = Math.max(0, due - lead - elapsed);
      const cancel = this.later(() => {
        this.waiting.delete(c.slot);
        this.played.add(c.slot);
        const rest = Math.max(0, due - this.elapsed());
        const stop = this.play(c, rest);
        if (rest > 0 && stop) this.ahead.set(c.slot, { atMs: due, cancel: stop });
      }, delay);
      this.waiting.set(c.slot, { key: keyOf(c), atMs: elapsed + delay, cancel });
    }
  }

  cancel(): void {
    for (const w of this.waiting.values()) w.cancel();
    this.waiting.clear();
    const elapsed = this.start === null ? 0 : this.now() - this.start;
    for (const a of this.ahead.values()) if (a.atMs > elapsed) a.cancel();
    this.ahead.clear();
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
