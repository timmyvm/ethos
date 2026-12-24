import { describe, expect, it } from "vitest";
import { HAPTIC_BUDGET, MOMENTS, MOMENT_NAMES, renderingFor } from "./haptics";
import { glanceFindings, hapticsForCues, SOUND_HAPTIC, transientsOf, type HapticCue } from "./haptic-cues";
import { SHOW } from "./score-show";
import { glanceCues, SOUND_IDS, STAR_HIT_MS, topMoment, type GlanceWin } from "./sound-recipes";
import { HapticRunner } from "./use-haptic-cues";
import { repSource } from "./test-stubs/rep-source";

/* what is felt on the score's own clock */
const feel = (win: GlanceWin) => hapticsForCues(glanceCues(win, SHOW));
const at = (cues: HapticCue[], moment: string) => cues.filter((c) => c.moment === moment).map((c) => c.atMs);

/** Everything a recording can win beyond its stars. */
const TOPS: Record<string, Partial<GlanceWin>> = { none: {}, round: { roundWon: true }, best: { best: true }, boss: { boss: true } };
const win = (stars: number, top: keyof typeof TOPS) => ({ stars, ...TOPS[top] }) as GlanceWin;

describe("the score is felt as it sounds (#505, #571, plan 2 and 3)", () => {
  it("every sound the kit can play has its moment, and each is a moment with a score", () => {
    const sounds = SOUND_IDS.filter((id) => id !== "tick");
    for (const s of sounds) {
      const h = SOUND_HAPTIC[s];
      expect(h, s).toBeDefined();
      expect(MOMENT_NAMES, s).toContain(h.moment);
      expect(renderingFor(h.moment, h.step).sound, s).toBe(s);
    }
    expect(SOUND_HAPTIC.tick).toBeUndefined();
  });

  it("a star is felt as its ding plays, each on its own step, then the three-star chord", () => {
    const w = { stars: 3 };
    const sounds = glanceCues(w, SHOW);
    const felt = feel(w);
    const stars = felt.filter((c) => c.moment === "starLand");
    expect(stars.map((c) => [c.atMs, c.step])).toEqual([0, 1, 2].map((k) => [SHOW.landAfter + k * SHOW.starStep + STAR_HIT_MS, k]));
    for (const s of stars) expect(sounds.some((c) => c.atMs === s.atMs && c.sound.startsWith("star-"))).toBe(true);
    const chord = sounds.find((c) => c.sound === "three")!;
    expect(at(felt, "threeStars")).toEqual([chord.atMs]);
  });

  it("the haptic follows topMoment: one top, the sound's pick, felt at the sound's time", () => {
    for (const stars of [1, 2, 3]) {
      for (const top of Object.keys(TOPS)) {
        const w = win(stars, top);
        const sounds = glanceCues(w, SHOW);
        const felt = feel(w);
        const pick = topMoment(w);
        const tops = felt.filter((c) => c.slot === "top");
        if (pick === null) expect(tops, `${stars} ${top}`).toEqual([]);
        else {
          expect(tops.map((c) => c.moment), `${stars} ${top}`).toEqual([SOUND_HAPTIC[pick].moment]);
          expect(tops[0].atMs).toBe(sounds.find((c) => c.slot === "top")!.atMs);
        }
      }
    }
  });

  it("a loss is silent in the hand too: no star, no haptic; nothing near a miss; no settle (plan section 4)", () => {
    for (const top of Object.keys(TOPS)) expect(feel(win(0, top))).toEqual([]);
    const names = new Set<string>();
    for (const stars of [1, 2, 3]) for (const top of Object.keys(TOPS)) for (const c of feel(win(stars, top))) names.add(c.moment);
    expect(names.has("nearMiss")).toBe(false);
    expect(names.has("scoreSettle")).toBe(false);
  });

  it("every win keeps the budget: 80 ms between taps, 8 a second, 12 in all, quiet before the top, nothing continuous under the stars", () => {
    const found: string[] = [];
    for (const stars of [1, 2, 3]) for (const top of Object.keys(TOPS)) {
      const felt = feel(win(stars, top));
      expect(felt.reduce((n, c) => n + transientsOf(c).length, 0), top).toBeLessThanOrEqual(HAPTIC_BUDGET.perGlance);
      for (const f of glanceFindings(felt)) found.push(`${stars} stars + ${top}: ${f}`);
    }
    expect(found).toEqual([]);
  });

  it("the budget catches what it is for: taps too close, a top with no quiet, a boom under a star", () => {
    expect(glanceFindings([{ moment: "starLand", atMs: 1000, slot: "star-1", step: 0 }, { moment: "starLand", atMs: 1050, slot: "star-2", step: 1 }])).toHaveLength(1);
    expect(glanceFindings([{ moment: "starLand", atMs: 1000, slot: "star-1", step: 0 }, { moment: "levelUp", atMs: 1100, slot: "top" }]).join(" ")).toMatch(/quiet before the top/);
    expect(glanceFindings([{ moment: "bossBeaten", atMs: 0, slot: "top" }, { moment: "starLand", atMs: 400, slot: "star-1", step: 0 }]).join(" ")).toMatch(/under a star/);
  });

  it("a won round is felt once, after its stars: the recorder never asks for it itself (review, #571)", () => {
    const felt = feel({ roundWon: true, stars: 2 });
    const rounds = felt.filter((c) => c.moment === "roundWon");
    expect(rounds).toHaveLength(1);
    for (const star of at(felt, "starLand")) expect(star).toBeLessThan(rounds[0].atMs);
    expect(repSource()).not.toMatch(/haptic(At)?\(\s*"roundWon"/);
  });

  it("maps sound cues slot for slot, and a tick is not felt", () => {
    expect(hapticsForCues([{ sound: "three", atMs: 5, slot: "three" }, { sound: "tick", atMs: 9, slot: "tick-1" }])).toEqual([
      { moment: "threeStars", atMs: 5, slot: "three" },
    ]);
  });

  it("the moments a sound is felt as are all of rank 1 or 2, so a tap's echo never cuts one", () => {
    for (const s of Object.values(SOUND_HAPTIC)) expect(MOMENTS[s.moment].rank, s.moment).toBeGreaterThan(0);
  });
});

describe("HapticRunner: a later read replaces only what has not played", () => {
  const harness = (lead = 0) => {
    let t = 0;
    const played: string[] = [];
    const stopped: string[] = [];
    const queue: { at: number; fn: () => void; live: boolean }[] = [];
    const runner = new HapticRunner(
      (c, delayMs) => {
        played.push(delayMs ? `${c.moment}+${delayMs}` : c.moment);
        return () => void stopped.push(c.moment);
      },
      () => t,
      (fn, ms) => {
        const job = { at: t + ms, fn, live: true };
        queue.push(job);
        return () => void (job.live = false);
      },
      () => lead
    );
    const advance = (ms: number) => {
      t += ms;
      for (const j of queue) if (j.live && j.at <= t) {
        j.live = false;
        j.fn();
      }
    };
    return { runner, played, stopped, advance };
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
    runner.run([{ moment: "starLand", atMs: 0, slot: "star-1", step: 0 }, { moment: "threeStars", atMs: 500, slot: "three" }]);
    advance(10);
    runner.run([{ moment: "starLand", atMs: 0, slot: "star-1", step: 0 }, { moment: "threeStars", atMs: 500, slot: "three" }]);
    runner.cancel();
    advance(1000);
    expect(played).toEqual(["starLand"]);
  });

  it("in the app a moment goes to the plugin early with the rest as its delay; leaving before it lands stops it, after leaves it", () => {
    const { runner, played, stopped, advance } = harness(150);
    runner.run([{ moment: "starLand", atMs: 1010, slot: "star-1", step: 0 }, { moment: "newBest", atMs: 1890, slot: "top" }]);
    advance(859);
    expect(played).toEqual([]);
    advance(1);
    expect(played).toEqual(["starLand+150"]);
    advance(150);
    advance(730);
    expect(played).toEqual(["starLand+150", "newBest+150"]);
    runner.cancel();
    // The star had landed; the best had not.
    expect(stopped).toEqual(["newBest"]);
  });

  it("a cue already due when it is read plays at once, with no delay", () => {
    const { runner, played, advance } = harness(150);
    advance(0);
    runner.run([{ moment: "levelUp", atMs: 0, slot: "top" }]);
    advance(0);
    expect(played).toEqual(["levelUp"]);
  });
});
