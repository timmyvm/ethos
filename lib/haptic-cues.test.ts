import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { GUARD_MS, MOMENTS, renderingFor, spanOf, vibrateSpanOf } from "./haptics";
import { glanceHaptics, hapticsForCues, NEAR_MISS_POINTS, SOUND_HAPTIC, type HapticCue } from "./haptic-cues";
import { glanceCues, PAYOUT_LEAD_MS, STAR_HIT_MS, type GlanceClock, type SoundId } from "./sound-recipes";
import { HapticRunner } from "./use-haptic-cues";

/* RepResult's glance clock: the count, then a star every 120 ms, each 600 ms long. */
const CLOCK: GlanceClock = { landAfter: 1400, starStep: 120, starMs: 600, reduced: false, crossAt: null };
const at = (cues: HapticCue[], moment: string) => cues.filter((c) => c.moment === moment).map((c) => c.atMs);

describe("the glance is felt as it sounds (#505, #571)", () => {
  it("every sound the glance can play has its moment", () => {
    const glanceSounds: SoundId[] = ["line", "star-1", "star-2", "star-3", "three", "boss", "level", "lesson", "best", "round"];
    for (const s of glanceSounds) expect(MOMENTS[SOUND_HAPTIC[s]!.moment], s).toBeDefined();
  });

  it("a star is felt as its ding plays, light, medium, heavy, then the payout's coins", () => {
    const win = { stars: 3 };
    const sounds = glanceCues(win, CLOCK);
    const felt = glanceHaptics(win, CLOCK, { score: 640, line: 600 });
    const stars = felt.filter((c) => c.moment === "starLand");
    expect(stars.map((c) => [c.atMs, c.step])).toEqual([
      [1400 + STAR_HIT_MS, 0],
      [1520 + STAR_HIT_MS, 1],
      [1640 + STAR_HIT_MS, 2],
    ]);
    for (const s of stars) expect(sounds.some((c) => c.atMs === s.atMs && c.sound.startsWith("star-"))).toBe(true);
    expect(at(felt, "coinsPaid")).toEqual([1640 + 600]);
    // A take with stars has its count's stop carried by the first star, 60 ms on.
    expect(at(felt, "scoreSettle")).toEqual([]);
  });

  it("the take's top moment is felt with its sound: a level up after the payout", () => {
    const felt = glanceHaptics({ stars: 3, level: true, best: true }, CLOCK, { score: 700, line: 600 });
    expect(at(felt, "levelUp")).toEqual([2240 + PAYOUT_LEAD_MS]);
    expect(at(felt, "newBest")).toEqual([]);
  });

  it("the count passing your line is a selection tick, where its note plays (#537)", () => {
    const felt = glanceHaptics({ stars: 1 }, { ...CLOCK, crossAt: 900 }, { score: 640, line: 600 });
    expect(at(felt, "lineCross")).toEqual([900]);
  });

  it("a take with no star is felt only as its count stops: it won nothing, and nothing says it did", () => {
    const felt = glanceHaptics({ stars: 0 }, CLOCK, { score: 410, line: 600 });
    expect(felt).toEqual([{ moment: "scoreSettle", atMs: 1400, slot: "settle" }]);
    expect(glanceHaptics({ stars: 0 }, CLOCK, { score: null, line: 600 })).toEqual([]);
  });

  it(`a count stopping 1 to ${NEAR_MISS_POINTS} under your line is a near miss, felt as it stops (#49)`, () => {
    expect(at(glanceHaptics({ stars: 0 }, CLOCK, { score: 598, line: 600 }), "nearMiss")).toEqual([1400]);
    expect(at(glanceHaptics({ stars: 2 }, CLOCK, { score: 597, line: 600 }), "nearMiss")).toEqual([1400]);
    expect(at(glanceHaptics({ stars: 0 }, CLOCK, { score: 596, line: 600 }), "nearMiss")).toEqual([]);
    expect(at(glanceHaptics({ stars: 0 }, CLOCK, { score: 600, line: 600 }), "nearMiss")).toEqual([]);
    expect(at(glanceHaptics({ stars: 0 }, CLOCK, { score: 598, line: null }), "nearMiss")).toEqual([]);
  });

  it("a comeback is felt where nothing bigger plays, and gives way to a bigger moment", () => {
    expect(at(glanceHaptics({ stars: 2 }, CLOCK, { score: 640, line: 600, comeback: true }), "comeback")).toEqual([1520 + 600]);
    expect(at(glanceHaptics({ stars: 2, lessonDone: true }, CLOCK, { score: 640, line: 600, comeback: true }), "comeback")).toEqual([]);
  });

  it("reduced motion lands everything at once, so it is one haptic, the biggest", () => {
    const reduced = { ...CLOCK, reduced: true };
    expect(glanceHaptics({ stars: 3, level: true }, reduced, { score: 700, line: 600 })).toEqual([
      { moment: "levelUp", atMs: 0, slot: "once" },
    ]);
    expect(glanceHaptics({ stars: 2 }, reduced, { score: 640, line: 600 })).toEqual([
      { moment: "starLand", atMs: 0, slot: "once", step: 1 },
    ]);
  });

  it("no two of the glance's haptics land inside the guard, in the app; on Android one waits, and none is dropped", () => {
    const inside: string[] = [];
    for (const span of [spanOf, vibrateSpanOf]) {
      for (const stars of [0, 1, 2, 3]) {
        for (const win of [{}, { level: true }, { best: true }, { roundWon: true }]) {
          const felt = glanceHaptics({ ...win, stars }, { ...CLOCK, crossAt: 700 }, { score: 598, line: 600, comeback: true });
          let last: HapticCue | null = null;
          let lastAt = -Infinity;
          for (const c of felt) {
            if (c.atMs - lastAt < GUARD_MS) {
              // Inside the guard it must outrank the one before, so it waits instead of being lost.
              expect(span, JSON.stringify(felt)).toBe(vibrateSpanOf);
              expect(MOMENTS[c.moment].rank, JSON.stringify(felt)).toBeGreaterThan(MOMENTS[last!.moment].rank);
              inside.push(`${last!.moment}>${c.moment}`);
            }
            last = c;
            lastAt = c.atMs + span(renderingFor(c.moment, c.step));
          }
        }
      }
    }
    // The near miss's double (6, 30, 6) ends 36 ms in; the first star's stamp hits 110 ms after the count stops (STAR_HIT_MS), clear of it.
    expect([...new Set(inside)]).toEqual([]);
  });

  it("a won round is felt once, as the glance's top cue after its stars: the recorder never asks for it itself (review, #571)", () => {
    const felt = glanceHaptics({ roundWon: true, stars: 2 }, CLOCK, { score: 640, line: 600 });
    const rounds = felt.filter((c) => c.moment === "roundWon");
    expect(rounds).toHaveLength(1);
    for (const star of at(felt, "starLand")) expect(star).toBeLessThan(rounds[0].atMs);
    expect(readFileSync("app/rep/page.tsx", "utf8")).not.toMatch(/haptic(At)?\(\s*"roundWon"/);
  });

  it("maps sound cues slot for slot", () => {
    expect(hapticsForCues([{ sound: "three", atMs: 5, slot: "payout" }, { sound: "tick", atMs: 9, slot: "tick-1" }])).toEqual([
      { moment: "coinsPaid", atMs: 5, slot: "payout" },
    ]);
  });
});

describe("HapticRunner: a later read replaces only what has not played", () => {
  const harness = () => {
    let t = 0;
    const played: string[] = [];
    const queue: { at: number; fn: () => void; live: boolean }[] = [];
    const runner = new HapticRunner(
      (c) => played.push(c.moment),
      () => t,
      (fn, ms) => {
        const job = { at: t + ms, fn, live: true };
        queue.push(job);
        return () => void (job.live = false);
      }
    );
    const advance = (ms: number) => {
      t += ms;
      for (const j of queue) if (j.live && j.at <= t) {
        j.live = false;
        j.fn();
      }
    };
    return { runner, played, advance };
  };

  it("a level up read after the stored row takes the waiting top slot", () => {
    const { runner, played, advance } = harness();
    runner.run([{ moment: "starLand", atMs: 100, slot: "star-1", step: 0 }, { moment: "roundWon", atMs: 800, slot: "top" }]);
    advance(300);
    runner.run([{ moment: "starLand", atMs: 100, slot: "star-1", step: 0 }, { moment: "levelUp", atMs: 800, slot: "top" }]);
    advance(600);
    expect(played).toEqual(["starLand", "levelUp"]);
  });

  it("a slot played never plays again, and leaving drops what waits", () => {
    const { runner, played, advance } = harness();
    runner.run([{ moment: "starLand", atMs: 0, slot: "star-1", step: 0 }, { moment: "coinsPaid", atMs: 500, slot: "payout" }]);
    advance(10);
    runner.run([{ moment: "starLand", atMs: 0, slot: "star-1", step: 0 }, { moment: "coinsPaid", atMs: 500, slot: "payout" }]);
    runner.cancel();
    advance(1000);
    expect(played).toEqual(["starLand"]);
  });
});
