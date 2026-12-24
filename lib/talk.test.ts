import { describe, expect, it } from "vitest";
import { stepFor, TALK_PACE } from "./talk";
import { PICK, TALK, talkBlip } from "./intro-sound";
import { GOALS, LEVELS, PAINS, UNSURE } from "@/content/portfolio";
import { TRAITS } from "@/content/traits";
import { INTERVIEW, ROOM_COPY } from "./room-script";
import { SKILL_STEPS, saysOf } from "./skill-walk";
import { ASKS, QUICK } from "./welcome-steps";

describe("Demos talking (#501)", () => {
  /** From his first word to his last. */
  const saidIn = (line: string) => { const n = line.trim().split(/\s+/).length; return { ms: stepFor(n) * (n - 1), words: n }; };

  it("never holds a reader up: every line of the walk is said in about a second", () => {
    const lines = [
      ...Object.values(ASKS),
      ...[...GOALS, ...LEVELS, ...PAINS, UNSURE].map((o) => o.reply),
      QUICK,
      ROOM_COPY.guide,
      ...INTERVIEW.after,
      ...TRAITS.flatMap((t) => SKILL_STEPS.map((step) => saysOf(t.id, step))),
    ];
    for (const line of lines) {
      const { ms, words } = saidIn(line);
      /* A reader takes about 240 ms a word; he is never slower than a third of that. */
      expect([line, ms <= TALK_PACE.lineMs + TALK_PACE.maxStepMs]).toEqual([line, true]);
      expect([line, ms / Math.max(1, words - 1) <= 85]).toEqual([line, true]);
    }
  });

  it("keeps a word's step between 50 and 85 ms", () => {
    expect(stepFor(0)).toBe(85);
    expect(stepFor(1)).toBe(85);
    expect(stepFor(6)).toBe(85);
    expect(stepFor(12)).toBe(75);
    expect(stepFor(40)).toBe(50);
  });
});

describe("the introduction's sounds (#501)", () => {
  it("are quiet: under the room's own pops", () => {
    expect(TALK.peak).toBeLessThanOrEqual(0.05);
    for (const n of PICK) expect(n.peak).toBeLessThanOrEqual(0.05);
  });

  it("moves each talk blip's pitch a little, never far", () => {
    const low = talkBlip(() => 0);
    const high = talkBlip(() => 0.999999);
    expect(low.freq).toBeCloseTo(TALK.freq * (1 - TALK.spread));
    expect(high.freq).toBeCloseTo(TALK.freq * (1 + TALK.spread), 2);
    /* It falls, which is what makes it round rather than a beep. */
    expect(low.endFreq).toBeLessThan(low.freq);
  });

  it("picks rise", () => {
    expect(PICK[1].freq).toBeGreaterThan(PICK[0].freq);
    expect(PICK[1].at).toBeGreaterThan(PICK[0].at);
  });
});
