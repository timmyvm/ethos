import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StreakMoment } from "@/components/StreakMoment";
import { haptic, MOMENTS, renderingFor, resetHapticsForTests } from "./haptics";
import { RECIPES, SOUND_HITS, STREAK_LAND_S, STREAK_SOUND, streakTier, type StreakTier } from "./sound-recipes";
import { computeStreak, freezeBalance, keptDays, MAX_EQUIPPED_FREEZES, repairState } from "./streak";
import {
  bestLine,
  BURST_FAN,
  burstPieceSize,
  burstPieces,
  bridgedDays,
  dayKey,
  earnsFreeze,
  FLAME_HOLD,
  FLAME_STEP_MS,
  FLAME_STEPS,
  FREEZE_CHIP,
  freezeLine,
  keptLine,
  longestEarlierRun,
  momentTimeline,
  momentWeek,
  odometer,
  passesBest,
  STREAK_HAPTIC,
  streakCheer,
  streakLabel,
  streakLine,
  streakMoment,
  tierCues,
  type StreakMomentView,
} from "./streak-moment";

/* Thursday 19 November 2026, 19:30 local: the week runs Monday 16 to Sunday 22. */
const NOW = new Date(2026, 10, 19, 19, 30);
const ago = (n: number, h = 18) => new Date(2026, 10, 19 - n, h, 12);
const TODAY = ago(0, 19);

/**
 * The moment as the recording screen asks for it: the stored streak read
 * back after the take (`after` holds today's row only when it was stored),
 * against what the screen knew before the take.
 */
function moment(p: {
  spoke: number[];
  frozen?: number[];
  stored?: boolean;
  before?: { didToday: boolean } | null;
  shownOn?: string | null;
}) {
  const earlier = p.spoke.map((n) => ago(n));
  const repDates = p.stored === false ? earlier : [...earlier, TODAY];
  const frozenDays = (p.frozen ?? []).map((n) => ago(n, 0));
  const streak = computeStreak(repDates, NOW, frozenDays);
  const before =
    p.before !== undefined ? p.before : { didToday: computeStreak(earlier, NOW, frozenDays).didToday };
  return streakMoment({ streak, before, repDates, frozenDays, now: NOW, shownOn: p.shownOn ?? null });
}

describe("when the streak's moment shows", () => {
  it("shows on the first take of the day, rolling yesterday's count to today's: 3 to 4", () => {
    const m = moment({ spoke: [1, 2, 3] });
    expect(m).not.toBeNull();
    expect(m!.from).toBe(3);
    expect(m!.to).toBe(4);
    expect(m!.day).toBe(dayKey(NOW));
  });

  it("does not show on a second take of a day already spoken", () => {
    expect(moment({ spoke: [0, 1, 2, 3] })).toBeNull();
    // Nor when the screen's own read already had today in it.
    expect(moment({ spoke: [1, 2, 3], before: { didToday: true } })).toBeNull();
  });

  it("does not show for a take too short to count: nothing was stored, the streak never moved", () => {
    // Inside 1.5s or unheard (lib/unheard.ts), no row lands: today is not in the read.
    expect(moment({ spoke: [1, 2, 3], stored: false })).toBeNull();
  });

  it("does not show on a day a freeze carried and nobody spoke", () => {
    // Wednesday rescued on Thursday's open, nothing recorded yet: the freeze adds no day.
    const repDates = [ago(2), ago(3)];
    const frozenDays = [ago(1, 0)];
    const streak = computeStreak(repDates, NOW, frozenDays);
    expect(streak.didToday).toBe(false);
    expect(streakMoment({ streak, before: { didToday: false }, repDates, frozenDays, now: NOW, shownOn: null })).toBeNull();
  });

  it("shows a run a freeze carried honestly: 3 to 4, the frozen day drawn and named", () => {
    // Spoke Sunday to Tuesday, Wednesday on a freeze, Thursday's take.
    const m = moment({ spoke: [2, 3, 4], frozen: [1] });
    expect(m).not.toBeNull();
    expect(m!.from).toBe(3);
    expect(m!.to).toBe(4);
    expect(m!.bridged.map(dayKey)).toEqual([dayKey(ago(1))]);
    expect(m!.week.map((d) => d.mark)).toEqual(["spoken", "spoken", "frozen", "spoken", "open", "open", "open"]);
    expect(freezeLine(m!.bridged)).toBe("A freeze covered Wednesday.");
  });

  it("goes 0 to 1 for a new account's first take", () => {
    const m = moment({ spoke: [] });
    expect(m).not.toBeNull();
    expect(m!.from).toBe(0);
    expect(m!.to).toBe(1);
    expect(m!.bridged).toEqual([]);
    expect(streakLine(m!.to)).toBe("1 day running");
  });

  it("goes 0 to 1 after a break, with no word about the run before it", () => {
    const m = moment({ spoke: [3, 4, 5, 6, 7, 8, 9, 10] });
    expect(m!.from).toBe(0);
    expect(m!.to).toBe(1);
    expect(streakLine(m!.to)).toBe("1 day running");
  });

  it("shows once a day on this phone, whatever a stale read says", () => {
    expect(moment({ spoke: [1, 2, 3], shownOn: dayKey(NOW) })).toBeNull();
    // A screen whose first read failed still knows the phone showed it.
    expect(moment({ spoke: [1, 2, 3], before: null, shownOn: dayKey(NOW) })).toBeNull();
    // Yesterday's showing is yesterday's.
    expect(moment({ spoke: [1, 2, 3], shownOn: dayKey(ago(1)) })).not.toBeNull();
  });

  it("shows when the screen never learned the day's start, as the celebration did", () => {
    expect(moment({ spoke: [1, 2, 3], before: null })?.to).toBe(4);
  });

  it("is always one day: yesterday's count is today's less one", () => {
    for (const spoke of [[], [1], [1, 2], [1, 2, 3, 4, 5, 6], [2, 3]]) {
      const m = moment({ spoke });
      expect(m!.to - m!.from).toBe(1);
    }
  });

  it("marks the milestones the chime escalates on", () => {
    expect(moment({ spoke: [1, 2, 3, 4, 5, 6] })!.milestone).toBe(true);
    expect(moment({ spoke: [1, 2, 3, 4, 5, 6] })!.tier).toBe("milestone");
    expect(moment({ spoke: [1, 2, 3] })!.milestone).toBe(false);
    expect(moment({ spoke: [1, 2, 3] })!.tier).toBe("daily");
  });
});

/*
 * The day after a miss (closure.md row 14): spoke Thursday 12 to Monday 16
 * November (a run of five), missed Tuesday 17, and Wednesday 18 is the
 * repair. The rule's ship date is moved back for these days
 * (lib/streak.ts REPAIR_FROM); the moment reads whatever it keeps.
 */
describe("the moment on the day two recordings keep a missed one", () => {
  const FROM = "2026-11-01";
  const WED = new Date(2026, 10, 18, 19, 30);
  const take = (day: number, h = 18, scorable = true) => ({ created_at: new Date(2026, 10, day, h, 12).toISOString(), scorable });
  const five = [12, 13, 14, 15, 16].map((n) => take(n));
  /** The moment after Wednesday's takes, against the screen's state before the last of them. */
  function repaired(wednesday: ReturnType<typeof take>[], beforeTakes: ReturnType<typeof take>[]) {
    const takes = [...five, ...wednesday];
    const repDates = takes.map((t) => new Date(t.created_at));
    const kept = keptDays(takes, [], WED, FROM);
    const streak = computeStreak(repDates, WED, kept);
    const before = [...five, ...beforeTakes];
    return streakMoment({
      streak,
      before: {
        didToday: computeStreak(before.map((t) => new Date(t.created_at)), WED).didToday,
        repair: repairState(before, [], WED, FROM),
      },
      repDates,
      frozenDays: [],
      keptDays: kept,
      repair: repairState(takes, [], WED, FROM),
      now: WED,
      shownOn: null,
    });
  }

  it("owes nothing for the first recording of 20+ words: the day is not kept yet", () => {
    expect(repaired([take(18, 9)], [])).toBeNull();
  });

  it("owes nothing for a take too short to count either", () => {
    expect(repaired([take(18, 9, false)], [])).toBeNull();
  });

  it("rolls 5 to 6 on the second, the kept Tuesday drawn without a freeze and named under the row", () => {
    const m = repaired([take(18, 9), take(18, 19)], [take(18, 9)]);
    expect(m).not.toBeNull();
    expect(m!.from).toBe(5);
    expect(m!.to).toBe(6);
    expect(streakLine(m!.to)).toBe("6 days running");
    expect(m!.week.map((d) => d.mark)).toEqual(["spoken", "kept", "spoken", "open", "open", "open", "open"]);
    expect(m!.bridged).toEqual([]);
    expect(dayKey(m!.kept!)).toBe(dayKey(new Date(2026, 10, 17)));
    expect(keptLine(m!.kept)).toBe("Two recordings covered Tuesday.");
    expect(freezeLine(m!.bridged)).toBeNull();
  });

  it("is still once a day on this phone", () => {
    const takes = [...five, take(18, 9), take(18, 19)];
    const repDates = takes.map((t) => new Date(t.created_at));
    const kept = keptDays(takes, [], WED, FROM);
    const before = [...five, take(18, 9)];
    expect(
      streakMoment({
        streak: computeStreak(repDates, WED, kept),
        before: { didToday: true, repair: repairState(before, [], WED, FROM) },
        repDates,
        frozenDays: [],
        keptDays: kept,
        repair: null,
        now: WED,
        shownOn: dayKey(WED),
      })
    ).toBeNull();
  });

  it("rolls a kept run of 6 to 7 on its milestone, Tuesday still named under the row", () => {
    const six = [11, 12, 13, 14, 15, 16].map((n) => take(n));
    const takes = [...six, take(18, 9), take(18, 19)];
    const repDates = takes.map((t) => new Date(t.created_at));
    const kept = keptDays(takes, [], WED, FROM);
    const before = [...six, take(18, 9)];
    const m = streakMoment({
      streak: computeStreak(repDates, WED, kept),
      before: { didToday: true, repair: repairState(before, [], WED, FROM) },
      repDates,
      frozenDays: [],
      keptDays: kept,
      repair: repairState(takes, [], WED, FROM),
      now: WED,
      shownOn: null,
    });
    expect(m).not.toBeNull();
    expect(m!.from).toBe(6);
    expect(m!.to).toBe(7);
    expect(m!.milestone).toBe(true);
    expect(keptLine(m!.kept)).toBe("Two recordings covered Tuesday.");
  });

  it("says nothing on a day nothing was kept", () => {
    expect(keptLine(null)).toBeNull();
  });
});

describe("this week's row", () => {
  it("runs Monday first, today spoken whether or not the read has it yet", () => {
    const week = momentWeek([ago(3), ago(2)], [], NOW);
    expect(week.map((d) => d.label)).toEqual(["M", "T", "W", "T", "F", "S", "S"]);
    expect(week.map((d) => d.mark)).toEqual(["spoken", "spoken", "open", "spoken", "open", "open", "open"]);
    expect(week.findIndex((d) => d.today)).toBe(3);
  });

  it("draws a spoken day as spoken even where a freeze was also filed", () => {
    expect(momentWeek([ago(1)], [ago(1, 0)], NOW)[2].mark).toBe("spoken");
  });
});

describe("the days a freeze carried to today", () => {
  it("are the frozen days running back from yesterday, oldest first", () => {
    expect(bridgedDays([ago(1, 0), ago(2, 0), ago(5, 0)], NOW).map(dayKey)).toEqual([dayKey(ago(2)), dayKey(ago(1))]);
    expect(bridgedDays([ago(2, 0)], NOW)).toEqual([]);
  });

  it("never name a day that was spoken, even where a freeze was also filed for it", () => {
    // Wednesday was spoken and a freeze was filed for it too: no gap was crossed.
    expect(bridgedDays([ago(1, 0)], NOW, [ago(1)])).toEqual([]);
    // Tuesday frozen, Wednesday spoken: the gap ended before yesterday.
    expect(bridgedDays([ago(2, 0), ago(1, 0)], NOW, [ago(1)])).toEqual([]);
    // The moment agrees with its own week row: no "A freeze covered Wednesday." over a spoken Wednesday.
    const repDates = [ago(3), ago(2), ago(1), TODAY];
    const frozenDays = [ago(1, 0)];
    const m = streakMoment({
      streak: computeStreak(repDates, NOW, frozenDays),
      before: { didToday: false },
      repDates,
      frozenDays,
      now: NOW,
      shownOn: null,
    });
    expect(m!.week[2].mark).toBe("spoken");
    expect(m!.bridged).toEqual([]);
    expect(freezeLine(m!.bridged)).toBeNull();
  });

  it("name themselves in one line", () => {
    expect(freezeLine([])).toBeNull();
    expect(freezeLine([ago(2), ago(1)])).toBe("Freezes covered Tuesday and Wednesday.");
    expect(freezeLine([ago(3), ago(2), ago(1)])).toBe("Freezes covered Monday, Tuesday and Wednesday.");
  });
});

describe("the moment's words", () => {
  it("says the count with its number", () => {
    expect(streakLine(4)).toBe("4 days running");
    expect(streakLine(2)).toBe("2 days running");
    expect(streakLine(1)).toBe("1 day running");
    expect(streakLabel(4)).toBe("days running");
    expect(streakLabel(1)).toBe("day running");
  });

  it("never shames: no loss, no pressure, no dash", () => {
    const lines = [1, 2, 4, 7, 30, 365].map(streakLine).concat([freezeLine([ago(1)])!, freezeLine([ago(2), ago(1)])!]);
    for (const l of lines) {
      expect(l).not.toMatch(/lose|lost|break|broke|miss|don't|keep it|alive|risk|—/i);
      expect(l).toMatch(/\d|[A-Z][a-z]+day/);
    }
  });
});

/* Demos's line under the week (#560): the frame, never the number. */
describe("the moment's cheer", () => {
  const days = Array.from({ length: 400 }, (_, i) => i + 1);

  const SHAPED = [1, 7, 14, 30, 50, 100, 200, 365];

  it("gives the first day and every day the streak changes shape their own line", () => {
    expect(streakCheer(1)).toBe("A flame has to start somewhere.");
    expect(streakCheer(7)).toBe("A whole week of talking on purpose.");
    expect(streakCheer(14)).toBe("Demos is quietly impressed.");
    expect(streakCheer(30)).toBe("Demos ran out of toes to count on.");
    expect(streakCheer(50)).toBe("Demos needs a bigger notebook.");
    expect(streakCheer(100)).toBe("Three digits. Demos counted twice.");
    expect(streakCheer(200)).toBe("Demos framed this one.");
    expect(streakCheer(365)).toBe("A whole year of talking on purpose.");
    expect(streakCheer(730)).toBe("Another year of talking on purpose.");
    expect(streakCheer(1095)).toBe(streakCheer(730));
    expect(new Set(SHAPED.map(streakCheer)).size).toBe(SHAPED.length);
  });

  it("turns over day to day, the same count always the same line", () => {
    expect(streakCheer(4)).not.toBe(streakCheer(5));
    expect(streakCheer(9)).toBe(streakCheer(9));
    const daily = new Set(days.filter((d) => !SHAPED.includes(d)).map(streakCheer));
    expect(daily.size).toBe(5);
  });

  it("is speech in one short line: a full stop, no dash, no number, no shout, no loss", () => {
    for (const l of new Set([...days, 730, 1095].map(streakCheer))) {
      expect(l).toMatch(/^[A-Z].*\.$/);
      expect(l.length, l).toBeLessThanOrEqual(36);
      expect(l).not.toMatch(/[—–!\d]/);
      expect(l).not.toMatch(/lose|lost|break|broke|miss|don't|keep it|alive|risk|again|back/i);
    }
  });
});

describe("the odometer", () => {
  it("turns only the places that change: 3 to 4 turns one", () => {
    expect(odometer(3, 4)).toEqual([{ was: "3", now: "4", turns: true }]);
    expect(odometer(13, 14)).toEqual([
      { was: "1", now: "1", turns: false },
      { was: "3", now: "4", turns: true },
    ]);
  });

  it("turns every place that changes and brings a new one in from nothing", () => {
    expect(odometer(9, 10)).toEqual([
      { was: "", now: "1", turns: true },
      { was: "9", now: "0", turns: true },
    ]);
    expect(odometer(99, 100).map((p) => p.turns)).toEqual([true, true, true]);
    expect(odometer(0, 1)).toEqual([{ was: "0", now: "1", turns: true }]);
  });
});

describe("the moment's clock", () => {
  it("rolls the count on the sound's landing note (#226, #505), after the flame lights", () => {
    for (const [milestone, id] of [
      [false, "streak"],
      [true, "streak-milestone"],
    ] as const) {
      const t = momentTimeline(milestone);
      /* The landing note: the figure's loudest, its last and highest. */
      const figure = RECIPES[id].notes.filter((n) => n.voice === "mallet");
      const landing = figure.reduce((a, n) => (n.peak > a.peak ? n : a));
      expect(landing).toBe(figure[figure.length - 1]);
      expect(t.rollAt - t.lightAt).toBe(Math.round(landing.at * 1000));
      expect(Math.round(landing.at * 1000)).toBe(Math.round((milestone ? STREAK_LAND_S.milestone : STREAK_LAND_S.daily) * 1000));
    }
  });

  it("brings the line in after the turn and is over inside a second and a half", () => {
    const t = momentTimeline(false);
    expect(t.lineAt).toBeGreaterThan(t.rollAt);
    expect(t.end).toBeGreaterThanOrEqual(t.rollAt + t.rollMs);
    expect(t.end).toBeLessThanOrEqual(1500);
  });

  it("keeps the plan's frames: a day lights at 300, rolls at 680, says its line at 880; 7 up rolls at 750 and speaks at 950", () => {
    const day = momentTimeline("daily");
    expect([day.lightAt, day.rollAt, day.lineAt]).toEqual([300, 680, 880]);
    expect(momentTimeline("best")).toEqual(day);
    for (const tier of ["milestone", "century", "year"] as const) {
      const t = momentTimeline(tier);
      expect([t.lightAt, t.rollAt, t.lineAt], tier).toEqual([300, 750, 950]);
    }
    // The old two-way call still means what it meant.
    expect(momentTimeline(true).rollAt).toBe(750);
    expect(momentTimeline(false).rollAt).toBe(680);
  });

  it("rolls every tier on its own sound's landing, the one its haptic lands on", () => {
    for (const tier of ["daily", "best", "milestone", "century", "year"] as const) {
      const t = momentTimeline(tier);
      const land = SOUND_HITS[STREAK_SOUND[tier]].land;
      expect(t.rollAt - t.lightAt, tier).toBe(Math.round(land * 1000));
      const landing = renderingFor(STREAK_HAPTIC[tier]).score!.transients.find((x) => "land" in x && x.land);
      // The roll's transient is the hit plus the note's attack (6 ms), never another frame.
      expect(Math.abs(landing!.at - (t.rollAt - t.lightAt)), tier).toBeLessThanOrEqual(10);
    }
  });

  it("steps the flame flat on the figure's first three notes, each felt, 80 ms each, never past 1.06 before the roll", () => {
    expect(momentTimeline("daily").steps).toEqual([360, 450, 540]);
    expect(momentTimeline("milestone").steps).toEqual([360, 490, 620]);
    expect(FLAME_STEPS).toEqual([1.02, 1.04, 1.06]);
    expect(FLAME_STEP_MS).toBe(80);
    for (const tier of ["daily", "best", "milestone", "century", "year"] as const) {
      const t = momentTimeline(tier);
      const felt = renderingFor(STREAK_HAPTIC[tier]).score!.transients.map((x) => x.at + t.lightAt);
      for (const step of t.steps) expect(felt.some((f) => Math.abs(f - step) <= 10), `${tier} ${step}`).toBe(true);
      // Each step reaches its scale before the next one starts.
      t.steps.slice(1).forEach((next, i) => expect(next - t.steps[i], tier).toBeGreaterThanOrEqual(FLAME_STEP_MS));
      expect(t.steps[t.steps.length - 1] + FLAME_STEP_MS, tier).toBeLessThanOrEqual(t.rollAt);
    }
  });

  it("bursts only from 7: 12 pieces, 24 from 50, and a year bursts twice; the flame holds at 1.12 from 50", () => {
    expect(momentTimeline("daily").bursts).toEqual([]);
    expect(momentTimeline("best").bursts).toEqual([]);
    expect(momentTimeline("milestone").bursts).toEqual([{ at: 750, pieces: 12 }]);
    expect(momentTimeline("century").bursts).toEqual([{ at: 750, pieces: 24 }]);
    expect(momentTimeline("year").bursts).toEqual([
      { at: 750, pieces: 24 },
      { at: 990, pieces: 12 },
    ]);
    expect(["daily", "best", "milestone"].map((t) => momentTimeline(t as StreakTier).hold)).toEqual([1, 1, 1]);
    expect(momentTimeline("century").hold).toBe(FLAME_HOLD);
    expect(momentTimeline("year").hold).toBe(1.12);
  });

  it("lands a freeze's chip 200 ms after the line, clear of the tier's pattern, and every tier is over inside 1.7 s", () => {
    for (const tier of ["daily", "best", "milestone", "century", "year"] as const) {
      const t = momentTimeline(tier);
      expect(t.chipAt, tier).toBe(t.lineAt + 200);
      const pattern = renderingFor(STREAK_HAPTIC[tier]).score!;
      const lastTap = t.lightAt + Math.max(...pattern.transients.map((x) => x.at));
      const boomEnd = pattern.continuous ? t.lightAt + pattern.continuous.at + pattern.continuous.ms : 0;
      // The chip's first tap is the budget's 80 ms past the pattern's last, and after its boom.
      expect(t.chipAt - lastTap, tier).toBeGreaterThanOrEqual(80);
      expect(t.chipAt, tier).toBeGreaterThanOrEqual(boomEnd);
      expect(Math.max(t.end, t.chipAt + t.chipMs), tier).toBeLessThanOrEqual(1700);
    }
  });

  it("earns a freeze only on a day a week ends, so never on 50, 100 or 200, and on a year only every seventh", () => {
    const weeks = (d: number) => d % 7 === 0;
    expect([7, 14, 30, 50, 100, 200, 365].filter(weeks)).toEqual([7, 14]);
    expect(Array.from({ length: 7 }, (_, i) => 365 * (i + 1)).filter(weeks)).toEqual([2555]);
  });

  it("flies every burst over the top and the sides, never down over the count", () => {
    expect(BURST_FAN).toBeLessThan(180);
    for (const [n, echo] of [[12, false], [24, false], [12, true]] as const) {
      const pieces = burstPieces(n, echo);
      expect(pieces).toHaveLength(n);
      for (const p of pieces) {
        // The flat flame is 88u of its 96u square, centred: its base is 0.46 under the centre, and the count under that.
        expect(p.y).toBeLessThan(0.4);
        // Out past the flame's own outline, so a piece is seen leaving it.
        expect(Math.hypot(p.x, p.y)).toBeGreaterThan(0.38);
      }
    }
    // The echo is half a step round and wider, not the same burst again.
    expect(burstPieces(12, true)[0].x).not.toBeCloseTo(burstPieces(12)[0].x);
    const reach = (ps: { x: number; y: number }[]) => Math.max(...ps.map((p) => Math.hypot(p.x, p.y)));
    expect(reach(burstPieces(12, true))).toBeGreaterThan(reach(burstPieces(12)));
    // Each piece a fortieth of the flame, so it reads at 112 and at 380.
    expect([112, 220, 360, 380, 600].map(burstPieceSize)).toEqual([6, 6, 9, 10, 10]);
  });
});

/*
 * The tiers (the YAY wave, plan S4, S5, rows 22 to 27): fixed, public
 * days; a best run by the longestEarlierRun rule; a freeze earned only
 * when the balance rose. A loss is never a tier.
 */
describe("the streak's tiers", () => {
  it("changes shape at 7, 14, 30, 50, 100, 200, 365 and each year, nowhere else", () => {
    const shaped = Array.from({ length: 1500 }, (_, i) => i + 1).filter((d) => streakTier(d, { best: false }) !== "daily");
    expect(shaped).toEqual([7, 14, 30, 50, 100, 200, 365, 730, 1095, 1460]);
    expect([7, 14, 30].map((d) => streakTier(d, { best: false }))).toEqual(["milestone", "milestone", "milestone"]);
    expect([50, 100, 200].map((d) => streakTier(d, { best: false }))).toEqual(["century", "century", "century"]);
    expect([365, 730].map((d) => streakTier(d, { best: false }))).toEqual(["year", "year"]);
  });

  it("plays the tier's own sound and haptic, and the haptic is that sound's", () => {
    for (const tier of ["daily", "best", "milestone", "century", "year"] as const) {
      const { sound, haptic: h } = tierCues(tier);
      expect(sound).toBe(STREAK_SOUND[tier]);
      expect((MOMENTS[h] as { sound?: string }).sound, tier).toBe(sound);
    }
    expect(Object.values(STREAK_HAPTIC)).toEqual(["streakDay", "streakBest", "streakMilestone", "streakCentury", "streakYear"]);
  });

  it("has no loss tier: every tier is a day spoken, and nothing on the screen asks for a warning or an error", () => {
    const tiers = new Set(Array.from({ length: 800 }, (_, i) => streakTier(i, { best: i % 2 === 0 })));
    expect([...tiers].sort()).toEqual(["best", "century", "daily", "milestone", "year"]);
    const tsx = readFileSync("components/StreakMoment.tsx", "utf8");
    expect(tsx).not.toMatch(/"(warning|error|nearMiss|scoreSettle|streakFlame|weekFill)"/);
    // A break, a freeze spent, freezes at nothing: the moment is never owed at all.
    expect(moment({ spoke: [3, 4, 5, 6, 7] })!.tier).toBe("daily");
  });

  it("is told on the moment: the view carries its tier, the milestone flag from 7 up", () => {
    const big = (spoke: number) => moment({ spoke: Array.from({ length: spoke }, (_, i) => i + 1) })!;
    expect([big(6).tier, big(13).tier, big(29).tier]).toEqual(["milestone", "milestone", "milestone"]);
    expect([big(49).tier, big(99).tier, big(199).tier]).toEqual(["century", "century", "century"]);
    expect(big(364).tier).toBe("year");
    expect([big(49).milestone, big(364).milestone, big(10).milestone]).toEqual([true, true, false]);
  });
});

/*
 * The best-run rule (plan row 27): longestEarlierRun is the longest run
 * that ended before this one began. It fires only when it is above 0,
 * yesterday's count was it, today's is one more, and today is no
 * milestone: once per record, never on the days after, never on a first run.
 */
describe("the best run", () => {
  /* An earlier run of 5 (14 to 18 days ago), a gap, and this run's days. */
  const EARLIER = [14, 15, 16, 17, 18];
  const withEarlier = (run: number[], shownOn: string | null = null) => {
    const earlier = [...EARLIER, ...run].map((n) => ago(n));
    const repDates = [...earlier, TODAY];
    const streak = computeStreak(repDates, NOW, []);
    return streakMoment({
      streak,
      before: { didToday: false },
      repDates,
      frozenDays: [],
      now: NOW,
      shownOn,
      longestEarlierRun: longestEarlierRun(repDates, [], NOW),
    });
  };

  it("measures the longest run that ended before this one began, never this run itself", () => {
    expect(longestEarlierRun([...EARLIER, 1, 2, 3, 4, 5].map((n) => ago(n)).concat(TODAY), [], NOW)).toBe(5);
    // Before today's take: this run reaches yesterday, and is still not counted.
    expect(longestEarlierRun([...EARLIER, 1, 2, 3].map((n) => ago(n)), [], NOW)).toBe(5);
    // A first run: nothing ended before it.
    expect(longestEarlierRun([1, 2, 3, 4].map((n) => ago(n)).concat(TODAY), [], NOW)).toBe(0);
    // The longest of several earlier runs, counted in spoken days, a freeze bridging and adding nothing.
    expect(longestEarlierRun([30, 31, 33, 34, 35, 20, 21, 2, 1].map((n) => ago(n)), [ago(32, 0)], NOW)).toBe(5);
    // A freeze inside this run keeps it one run.
    expect(longestEarlierRun([...EARLIER, 1, 3, 4].map((n) => ago(n)).concat(TODAY), [ago(2, 0)], NOW)).toBe(5);
  });

  it("fires on the one day the count passes it: 5 to 6 past an earlier 5", () => {
    const m = withEarlier([1, 2, 3, 4, 5])!;
    expect([m.from, m.to, m.tier, m.pastRun]).toEqual([5, 6, "best", 5]);
    expect(bestLine(m.pastRun!)).toBe("Longest run yet, past your 5.");
    expect(passesBest(5, 6, 5)).toBe(true);
  });

  it("never on the days after it: 6 to 7 is past it already (and 7 is the milestone anyway), 7 to 8 is a plain day", () => {
    expect(withEarlier([1, 2, 3, 4, 5, 6])!.tier).toBe("milestone");
    expect(withEarlier([1, 2, 3, 4, 5, 6, 7])!.tier).toBe("daily");
    expect(withEarlier([1, 2, 3, 4, 5, 6, 7])!.pastRun).toBeNull();
    expect(passesBest(6, 7, 5)).toBe(false);
  });

  it("never before it, and never on a first run", () => {
    expect(withEarlier([1, 2, 3])!.tier).toBe("daily");
    expect(passesBest(0, 1, 0)).toBe(false);
    const first = moment({ spoke: [1, 2, 3, 4, 5] })!;
    expect(first.tier).toBe("daily");
    expect(passesBest(5, 6, 0)).toBe(false);
  });

  it("never on a milestone day: 7 is the milestone's, not the best's, and says the milestone's line", () => {
    // An earlier run of 6, this one 6 to 7.
    const earlier = [9, 10, 11, 12, 13, 14, 1, 2, 3, 4, 5, 6].map((n) => ago(n));
    const repDates = [...earlier, TODAY];
    const m = streakMoment({
      streak: computeStreak(repDates, NOW),
      before: { didToday: false },
      repDates,
      frozenDays: [],
      now: NOW,
      shownOn: null,
      longestEarlierRun: longestEarlierRun(repDates, [], NOW),
    })!;
    expect(passesBest(m.from, m.to, 6)).toBe(true);
    expect(m.tier).toBe("milestone");
    expect(m.pastRun).toBeNull();
  });

  it("without the earlier run told, never fires: a caller with part of the history claims nothing", () => {
    const earlier = [...EARLIER, 1, 2, 3, 4, 5].map((n) => ago(n));
    const repDates = [...earlier, TODAY];
    const m = streakMoment({ streak: computeStreak(repDates, NOW), before: { didToday: false }, repDates, frozenDays: [], now: NOW, shownOn: null })!;
    expect(m.tier).toBe("daily");
    expect(m.pastRun).toBeNull();
  });

  it("is still once a day on this phone", () => {
    expect(withEarlier([1, 2, 3, 4, 5], dayKey(NOW))).toBeNull();
  });
});

/*
 * A freeze earned (plan row 26): the take raised the balance,
 * freezeBalance(longestAfter, spent, purchased) > freezeBalance(longestBefore,
 * spent, purchased). A full cap earns nothing.
 */
describe("a streak freeze earned", () => {
  const run = (days: number, freezes?: { purchased: number; spent?: number }, frozen: number[] = []) => {
    const earlier = Array.from({ length: days }, (_, i) => ago(i + 1));
    const repDates = [...earlier, TODAY];
    const frozenDays = frozen.map((n) => ago(n, 0));
    return streakMoment({
      streak: computeStreak(repDates, NOW, frozenDays),
      before: { didToday: false },
      repDates,
      frozenDays,
      now: NOW,
      shownOn: null,
      freezes,
    })!;
  };

  it("lands on the day the longest run reaches a full week: 7, 14, 21", () => {
    expect(run(6, { purchased: 0 }).freezeEarned).toBe(true);
    expect(run(13, { purchased: 0 }).freezeEarned).toBe(true);
    expect(run(20, { purchased: 0 }).freezeEarned).toBe(true);
    expect(earnsFreeze(6, 7, 0, 0)).toBe(true);
  });

  it("only when the balance rose: never on the days between, never on a run shorter than the longest", () => {
    for (const d of [1, 2, 5, 7, 8, 12]) expect(run(d, { purchased: 0 }).freezeEarned, `day ${d + 1}`).toBe(false);
    // The longest was 30 long ago: a new run reaching 7 raises nothing.
    expect(earnsFreeze(30, 30, 0, 0)).toBe(false);
  });

  it("never at the cap: three held, a fourth week earns nothing", () => {
    expect(freezeBalance(21, 0, 0)).toBe(MAX_EQUIPPED_FREEZES);
    expect(earnsFreeze(27, 28, 0, 0)).toBe(false);
    // Bought freezes fill the cap too.
    expect(earnsFreeze(6, 7, 0, 3)).toBe(false);
    expect(run(20, { purchased: 1 }).freezeEarned).toBe(false);
    expect(run(20, { purchased: 1, spent: 1 }).freezeEarned).toBe(true);
  });

  it("counts a freeze spent as spent: the frozen days, unless the caller says", () => {
    // One bought, two earned by 20 days: the cap. A freeze spent leaves room, so the third week earns.
    expect(run(20, { purchased: 1 }).freezeEarned).toBe(false);
    expect(run(20, { purchased: 1 }, [25]).freezeEarned).toBe(true);
    expect(run(20, { purchased: 1, spent: 0 }, [25]).freezeEarned).toBe(false);
    expect(earnsFreeze(20, 21, 2, 0)).toBe(true);
  });

  it("without the freeze inputs, never: no chip on a balance nobody can tell", () => {
    expect(run(6).freezeEarned).toBe(false);
  });
});

/*
 * The moment's room (#496, the morning tour,
 * docs/look/tour/07-streak-moment-end-390-light.png: a 160pt flame with
 * about 200pt of bare ground over it and again over Continue). The free
 * height goes to the flame; four bands share the rest, none over 64.
 * scripts/look-streak.mjs measures them at 390x844, 375x667 and 320x568.
 */
/*
 * DESIGN principle 10: a colour is never the whole message. A kept day
 * shares the freeze's sky, so it carries a mark of its own, the mic, where
 * the freeze carries its snowflake; an open day carries none (the review,
 * 26 Nov: on a later day's moment, with no line under the row, a plain sky
 * tile read as a lighter open day).
 */
describe("the week's marks differ in shape, not colour alone", () => {
  const tsx = readFileSync("components/StreakMoment.tsx", "utf8");
  const css = readFileSync("app/globals.css", "utf8");
  it("draws the snowflake on a frozen day and the mic on a kept one", () => {
    expect(tsx).toMatch(/d\.mark === "frozen" && <IconFreeze size=\{16\} \/>/);
    expect(tsx).toMatch(/d\.mark === "kept" && \(\s*<span data-mark="recordings"[^>]*>\s*<IconMic size=\{16\} \/>/);
  });
  it("inks the kept day's mark in the freeze's sky ink", () => {
    const at = css.indexOf('.streak-day[data-day="kept"] {');
    expect(at).toBeGreaterThan(-1);
    const rule = css.slice(at, css.indexOf("}", at));
    expect(rule).toMatch(/background: var\(--pop-sky-wash\)/);
    expect(rule).toMatch(/color: var\(--pop-sky-ink\)/);
  });
});

describe("the moment's room", () => {
  const css = readFileSync("app/globals.css", "utf8");
  const tsx = readFileSync("components/StreakMoment.tsx", "utf8");
  const rule = (sel: string) => {
    const at = css.indexOf(`${sel} {`);
    expect(at, sel).toBeGreaterThan(-1);
    return css.slice(at, css.indexOf("}", at));
  };
  const px = (block: string, prop: string) => Number(block.match(new RegExp(`${prop}:\\s*(\\d+)px`))?.[1]);

  it("stands four bands round the flame, the count, the words and the week", () => {
    const gaps = [...tsx.matchAll(/className="streak-gap" data-gap="(\w+)"/g)].map((m) => m[1]);
    expect(gaps).toEqual(["top", "count", "week", "foot"]);
    // Each in its place: over the flame, flame to count, words to week, week to Continue.
    const order = ["data-gap=\"top\"", "streak-flame-slot", "data-gap=\"count\"", "<h1", "data-gap=\"week\"", "streak-week", "data-gap=\"foot\"", "<FooterShelf"];
    const at = order.map((o) => tsx.indexOf(o));
    expect(at.every((v, i) => v > -1 && (i === 0 || v > at[i - 1])), order.join(" < ")).toBe(true);
  });

  it("lets no band grow past 64: the top's counting the flame's own air, the foot's the shelf's 16", () => {
    expect(px(rule(".streak-gap"), "max-height")).toBe(64);
    // The flat flame is 88u tall, centred on its 96u square: 4u of air over its tip.
    const air = (380 * 4) / 96;
    expect(px(rule(`.streak-gap[data-gap="top"]`), "max-height") + air).toBeLessThanOrEqual(64);
    expect(rule(`.streak-gap[data-gap="count"]`)).toMatch(/flex: 0 0 8px/);
    expect(px(rule(`.streak-gap[data-gap="week"]`), "max-height")).toBeLessThanOrEqual(64);
    // FooterShelf pads 16 over Continue (pt-4), and that padding is ground too.
    expect(readFileSync("components/ui/FooterShelf.tsx", "utf8")).toMatch(/\bpt-4\b/);
    expect(px(rule(`.streak-gap[data-gap="foot"]`), "max-height") + 16).toBeLessThanOrEqual(64);
    expect(rule(".streak-stage")).toMatch(/justify-content: center/);
  });

  it("gives what is left to the flame, from 112 up to 380 and never wider than the screen, drawn inline at the slot's size", () => {
    const slot = rule(".streak-flame-slot");
    expect(slot).toMatch(/flex: 1 1 112px/);
    expect(px(slot, "min-height")).toBe(112);
    expect(slot).toMatch(/max-height: min\(380px, calc\(100vw - 16px\)\)/);
    expect(rule(".streak-flame")).toMatch(/aspect-ratio: 1 \/ 1/);
    expect(tsx.match(/<StatIcon kind="streak"[^>]*size=\{380\} \/>/g)?.length).toBe(2);
    expect(tsx).not.toMatch(/<StatIcon[^>]*\blarge\b/);
    expect(rule(".streak-flame > span > .stat-icon")).toMatch(/width: 100%;\s*height: 100%;/);
  });

  it("grows the count with the screen, from num-xl's 72 to 160", () => {
    expect(rule(".streak-count").replace(/\s+/g, " ")).toMatch(
      /font-size: clamp\( var\(--text-num-xl\), min\(19dvh, calc\(\(100vw - 40px\) \/ \(var\(--places, 1\) \* 0\.6\)\)\), 10rem \)/
    );
    expect(css).toMatch(/--text-num-xl: 4\.5rem;/);
  });

  /* The #496 review: at 160 a thousand days stood 378 wide in 390x844's
     350 column (Outfit 800's tabular figure is 0.59em, measured on the
     build). The column bounds the size by the count's places. */
  it("never sets the count wider than the column, a thousand days included", () => {
    const FIGURE = 0.59;
    const size = (w: number, h: number, places: number) =>
      Math.min(Math.max(72, Math.min(0.19 * h, (w - 40) / (places * 0.6))), 160);
    for (const [w, h] of [[320, 568], [320, 692], [360, 800], [375, 667], [390, 844], [393, 852], [430, 932]]) {
      for (const places of [1, 2, 3, 4]) {
        expect(places * FIGURE * size(w, h, places), `${places} places at ${w}x${h}`).toBeLessThanOrEqual(w - 40);
      }
      // One place keeps the height's size: the bound only bites on a long count.
      expect(size(w, h, 1)).toBe(Math.min(Math.max(72, 0.19 * h), 160));
    }
    expect(tsx).toMatch(/className="streak-count text-num-xl" style=\{\{ "--places": places\.length \} as CSSProperties\}/);
  });

  it("stands the count in the same one-line places with motion or without, so reduced motion lays out the same", () => {
    const calm = tsx.slice(tsx.indexOf("{calm ? ("), tsx.indexOf(") : (", tsx.indexOf("{calm ? (")));
    expect(calm).toMatch(/className="streak-place"/);
    expect(calm).toMatch(/String\(moment\.to\)/);
  });
});

/* The screen, drawn (server markup: what the first frame holds, before any effect runs). */
describe("the moment's screen", () => {
  const view = (over: Partial<StreakMomentView> = {}): StreakMomentView => ({
    from: 3,
    to: 4,
    week: momentWeek([ago(1), ago(2), ago(3)], [], NOW),
    bridged: [],
    kept: null,
    day: dayKey(NOW),
    tier: "daily",
    milestone: false,
    pastRun: null,
    freezeEarned: false,
    ...over,
  });
  const draw = (v: StreakMomentView) => renderToStaticMarkup(createElement(StreakMoment, { moment: v, onContinue: () => {} }));
  const burst = (html: string, k: number) => (html.match(new RegExp(`data-burst="${k}"[^>]*>((?:<i [^>]*></i>)*)`))?.[1].match(/<i /g) ?? []).length;

  it("names its tier and its frames for the cameras", () => {
    const html = draw(view({ tier: "milestone", milestone: true, from: 6, to: 7 }));
    expect(html).toContain('data-tier="milestone"');
    expect(html).toContain('data-steps="360,490,620"');
    expect(html).toContain('data-bursts="750:12"');
    expect(html).toContain('data-roll-at="750"');
    expect(html).toContain('data-line-at="950"');
  });

  it("draws the bursts' pieces from the first frame, invisible, behind the flame: 12 at 7, 24 at 50, 24 and 12 for a year, none on a day", () => {
    expect(burst(draw(view()), 0)).toBe(0);
    expect(burst(draw(view({ tier: "milestone", milestone: true })), 0)).toBe(12);
    expect(burst(draw(view({ tier: "century", milestone: true })), 0)).toBe(24);
    const year = draw(view({ tier: "year", milestone: true }));
    expect([burst(year, 0), burst(year, 1)]).toEqual([24, 12]);
    expect(year.indexOf('data-burst="0"')).toBeLessThan(year.indexOf('class="streak-flame"'));
    expect(year).not.toMatch(/data-burst[^>]*>[^]*?<i [^>]*opacity:1/);
  });

  it("puts a chip under the week only when a freeze was earned, in the freeze's sky with its snowflake", () => {
    expect(draw(view())).not.toContain("data-freeze-chip");
    const html = draw(view({ freezeEarned: true, to: 7, from: 6, tier: "milestone", milestone: true }));
    expect(html).toContain("data-freeze-chip");
    expect(html).toContain(FREEZE_CHIP);
    expect(html).toContain('data-chip-at="1150"');
    const chip = html.slice(html.indexOf("data-freeze-chip"));
    expect(chip).toMatch(/var\(--pop-sky-wash\)/);
    expect(chip.slice(0, chip.indexOf("</span>"))).toMatch(/<svg/);
    // Under the week and its line, over Continue.
    expect(html.indexOf("data-freeze-chip")).toBeGreaterThan(html.indexOf("data-under-week"));
    expect(html.indexOf("data-freeze-chip")).toBeLessThan(html.indexOf("data-continue"));
  });

  it("says the best run in the line's slot, ahead of what carried the run, and the row still draws the freeze", () => {
    const html = draw(view({ tier: "best", pastRun: 12, from: 12, to: 13, bridged: [ago(1)], week: momentWeek([ago(2), ago(3)], [ago(1, 0)], NOW) }));
    expect(html).toContain('data-under-week="best"');
    expect(html).toContain("Longest run yet, past your 12.");
    expect(html).not.toContain("A freeze covered");
    expect(html).toContain('data-day="frozen"');
    // One line under the row, never two.
    expect(html.match(/data-under-week=/g)).toHaveLength(1);
  });

  it("keeps the slot's old order on a day with no best: what carried the run, else Demos", () => {
    const kept = draw(view({ kept: ago(1), week: momentWeek([ago(2), ago(3)], [], NOW, [ago(1)]) }));
    expect(kept).toContain('data-under-week="kept"');
    expect(kept).toContain("Two recordings covered Wednesday.");
    const frozen = draw(view({ bridged: [ago(1)] }));
    expect(frozen).toContain('data-under-week="freeze"');
    expect(frozen).toContain("A freeze covered Wednesday.");
    expect(draw(view())).toContain('data-under-week="cheer"');
  });

  it("cuts its sound and its haptics on Continue's press, before Continue's own tap is felt", () => {
    const tsx = readFileSync("components/StreakMoment.tsx", "utf8");
    expect(tsx).toMatch(/onClickCapture=\{cut\}\s+onClick=\{onContinue\}/);
    const cut = tsx.slice(tsx.indexOf("const cut = () => {"), tsx.indexOf("};", tsx.indexOf("const cut = () => {")));
    expect(cut).toMatch(/ring\.current\?\.drop\(\)/);
    expect(cut).toMatch(/ring\.current\?\.stop\(\)/);
    expect(cut).toMatch(/felt\.current\.forEach\(\(off\) => off\(\)\)/);
    // One pattern from the light, a freeze on its chip, both built as the screen opens.
    expect(tsx).toMatch(/preloadHaptics\(names\)/);
    expect(tsx).toMatch(/hapticAt\(cues\.haptic, time\.lightAt\)/);
    expect(tsx).toMatch(/hapticAt\("freezeEarned", time\.chipAt\)/);
    // Reduced motion stills the picture only: the sound keeps the light's time too.
    expect(tsx).toMatch(/playSound\(cues\.sound, \{ delayS: time\.lightAt \/ 1000 \}\)/);
  });
});

/*
 * Why the cut comes first (Android, one vibrator): Continue's tap is rank
 * 0, and a rank-0 moment inside a running pattern is dropped by the
 * guard. Called off first, the pattern stops and the tap is felt.
 */
describe("Continue against the running pattern", () => {
  let now = 0;
  let vibrated: (number | number[])[] = [];
  const android = () => {
    now = 10_000;
    vibrated = [];
    resetHapticsForTests(() => now);
    vi.stubGlobal("localStorage", { getItem: () => JSON.stringify({ haptics: true }), setItem: () => {}, removeItem: () => {} });
    vi.stubGlobal("navigator", {
      userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36",
      audioSession: { type: "auto" },
      vibrate: (p: number | number[]) => (vibrated.push(p), true),
    });
  };
  afterEach(() => {
    vi.unstubAllGlobals();
    resetHapticsForTests();
  });

  it("swallows the tap when the pattern is left running", () => {
    android();
    haptic("streakDay");
    now += 250;
    haptic("primary");
    expect(vibrated).toEqual([renderingFor("streakDay").vibrate]);
  });

  it("feels the tap once the moment's haptic is called off, and silences what was left", () => {
    android();
    const off = haptic("streakDay");
    now += 250;
    off();
    haptic("primary");
    expect(vibrated).toEqual([renderingFor("streakDay").vibrate, 0, renderingFor("primary").vibrate]);
  });

  it("calls each haptic off once: Continue and the unmount both reach it, and a second off would stop the tap", () => {
    android();
    const off = haptic("streakDay");
    now += 250;
    off();
    haptic("primary");
    now += 30;
    off();
    // What a second call does: another vibrate(0), over whatever plays then.
    expect(vibrated.slice(-1)).toEqual([0]);
    const tsx = readFileSync("components/StreakMoment.tsx", "utf8");
    expect(tsx).toMatch(/once\(hapticAt\(cues\.haptic,/);
    expect(tsx).toMatch(/once\(hapticAt\("freezeEarned",/);
  });
});
