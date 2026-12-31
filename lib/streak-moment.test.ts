import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Stripe, StreakMoment } from "@/components/StreakMoment";
import { haptic, MOMENTS, renderingFor, resetHapticsForTests } from "./haptics";
import { SOUND_HITS, STREAK_SOUND, streakTier } from "./sound-recipes";
import { computeStreak, freezeBalance, keptDays, MAX_EQUIPPED_FREEZES, repairState } from "./streak";
import {
  bestLine,
  bridgedDays,
  earnsFreeze,
  FREEZE_CHIP,
  longestEarlierRun,
  nextMark,
  passesBest,
  ROUND_MS,
  savedBy,
  savedDays,
  STREAK_HAPTIC,
  streakCheer,
  streakMoment,
  stretchTo,
  stripeClock,
  stripeSay,
  stripesOf,
  tierCues,
  type StreakMomentView,
} from "./streak-moment";
import { dayKey } from "./days";
import { inkAt, wideAt } from "./you";
import { COILED, lengthOf, weave } from "@/components/demos/tail";
import { tailRun } from "@/components/demos/tail-days";
import { dayBand, dayLie, heroLies } from "@/components/you/tail-hero";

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

  it("shows a run a freeze carried honestly: 3 to 4, the frozen day named", () => {
    // Spoke Sunday to Tuesday, Wednesday on a freeze, Thursday's take.
    const m = moment({ spoke: [2, 3, 4], frozen: [1] });
    expect(m).not.toBeNull();
    expect(m!.from).toBe(3);
    expect(m!.to).toBe(4);
    expect(m!.bridged.map(dayKey)).toEqual([dayKey(ago(1))]);
    /* the title says what saved it, and nothing explains that; the day itself is a stripe with nothing in it, just before today's */
    expect(savedBy(m!)).toBe("Saved by a day off");
    expect(stripeSay(m!)).toBe("");
    expect(m!.tail).toEqual({ all: 5, hollow: [3] });
    expect(savedDays(m!)).toEqual([{ at: 3, says: "Wed" }]);
  });

  it("goes 0 to 1 for a new account's first take", () => {
    const m = moment({ spoke: [] });
    expect(m).not.toBeNull();
    expect(m!.from).toBe(0);
    expect(m!.to).toBe(1);
    expect(m!.bridged).toEqual([]);
    expect(m!.back).toBe(false);
  });

  it("goes 0 to 1 after a break, glad they are back and with no word about the run before it", () => {
    const spoke = [3, 4, 5, 6, 7, 8, 9, 10];
    const repDates = [...spoke.map((n) => ago(n)), TODAY];
    const m = streakMoment({ streak: computeStreak(repDates, NOW), before: { didToday: false }, repDates, frozenDays: [], now: NOW, shownOn: null, longestEarlierRun: longestEarlierRun(repDates, [], NOW) })!;
    expect([m.from, m.to, m.back, m.tier, m.pastRun]).toEqual([0, 1, true, "daily", null]);
    expect(stripeSay(m)).toBe("Good to have you back.\nThat gold stripe’s yours.");
    expect(stripeSay(m)).not.toMatch(/\d|lost|broke|ended|before|again/i);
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

  it("knows the days the chime is bigger on", () => {
    expect(moment({ spoke: [1, 2, 3, 4, 5, 6] })!.tier).toBe("milestone");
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

  it("goes 5 to 6 on the second, and says the two of them covered Tuesday, not a freeze", () => {
    const m = repaired([take(18, 9), take(18, 19)], [take(18, 9)]);
    expect(m).not.toBeNull();
    expect(m!.from).toBe(5);
    expect(m!.to).toBe(6);
    expect(m!.bridged).toEqual([]);
    expect(dayKey(m!.kept!)).toBe(dayKey(new Date(2026, 10, 17)));
    expect(savedBy(m!)).toBe("Saved by two recordings");
    expect(m!.tail).toEqual({ all: 7, hollow: [5] });
    expect(savedDays(m!)).toEqual([{ at: 5, says: "Tue" }]);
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

  it("goes 6 to 7 on a run that was kept, as big as a week is, Tuesday still named", () => {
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
    expect(m!.tier).toBe("milestone");
    expect(savedBy(m!)).toBe("Saved by two recordings");
    expect(savedDays(m!)).toEqual([{ at: 6, says: "Tue" }]);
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
    // The page agrees: nothing saved a day they spoke, and its stripe is full.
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
    expect(m!.bridged).toEqual([]);
    expect(savedBy(m!)).toBeNull();
    expect(m!.tail).toEqual({ all: 4, hollow: [] });
  });

  it("are the title, and each is named beside its own stripe", () => {
    expect(savedBy({ bridged: [], kept: null })).toBeNull();
    expect(savedBy({ bridged: [ago(3), ago(2), ago(1)], kept: null })).toBe("Saved by 3 days off");
    const m = moment({ spoke: [3, 4], frozen: [1, 2] })!;
    expect([m.to, m.tail]).toEqual([3, { all: 5, hollow: [2, 3] }]);
    expect(savedDays(m)).toEqual([{ at: 2, says: "Tue" }, { at: 3, says: "Wed" }]);
  });
});

/* The number is the days they spoke. His tail has the others on it too, as it has wherever it can be pressed (components/demos/tail-days.ts), so it is one tail and not two. */
describe("stripesOf: every day of the run, the ones that were saved with nothing in them", () => {
  it("goes back a day at a time for as long as each was spoken or covered", () => {
    expect(stripesOf([ago(0), ago(1), ago(2)], [], NOW)).toEqual({ all: 3, hollow: [] });
    expect(stripesOf([ago(0), ago(2), ago(3), ago(6), ago(7)], [ago(1), ago(4), ago(5)], NOW)).toEqual({ all: 8, hollow: [2, 3, 6] });
    expect(stripesOf([ago(0), ago(2)], [], NOW)).toEqual({ all: 1, hollow: [] });
  });
  it("begins with a day somebody spoke, and a day that was both is a day they spoke", () => {
    expect(stripesOf([ago(0), ago(1)], [ago(2), ago(3)], NOW)).toEqual({ all: 2, hollow: [] });
    expect(stripesOf([ago(0), ago(1), ago(2)], [ago(1)], NOW)).toEqual({ all: 3, hollow: [] });
  });
  it("is the same tail as the sheet his tail opens in", () => {
    const [spoke, off, kept] = [[0, 2, 3, 5, 6, 7].map((n) => ago(n)), [ago(4)], [ago(1)]];
    const sheet = tailRun({ spine: spoke.map((d, i) => ({ id: String(i), created_at: d.toISOString() })), frozenDays: off, keptDays: kept, now: NOW });
    expect(stripesOf(spoke, [...off, ...kept], NOW)).toEqual({ all: sheet.all.length, hollow: sheet.all.flatMap((d, i) => (d.how === "spoke" ? [] : [i])) });
  });
  it("is a stripe a day where what was read does not add up to the count", () => {
    const m = streakMoment({ streak: { ...computeStreak([ago(1), TODAY], NOW, []), current: 9 }, before: { didToday: false }, repDates: [ago(1), TODAY], frozenDays: [], now: NOW, shownOn: null })!;
    expect(m.tail).toEqual({ all: 9, hollow: [] });
  });
});

/* What he says under the count: one thing, about his tail, and never the number, which is over it as big as it goes. */
describe("what he says", () => {
  const view = (over: Partial<StreakMomentView>) => stripeSay({ to: 4, pastRun: null, bridged: [], kept: null, back: false, ...over });
  const days = Array.from({ length: 1200 }, (_, i) => i + 1);

  it("is nothing under a title that says what saved it, then the best run passed, then that they are back, then the day's own line", () => {
    expect(view({ to: 13, pastRun: 12, bridged: [ago(1)] })).toBe("");
    expect(view({ kept: ago(2), back: true })).toBe("");
    /* said once: that it is the longest, and what it passed */
    expect(view({ to: 13, pastRun: 12 })).toBe("Longest run yet, past your 12.");
    expect(view({ to: 1, back: true })).toMatch(/^Good to have you back\./);
    expect(view({})).toBe(streakCheer(4));
  });

  it("gives the first fortnight and every day that is a bigger one its own line", () => {
    const own = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 29, 50, 100, 200, 365];
    expect(new Set(own.map(streakCheer)).size).toBe(own.length);
    const others = new Set(days.filter((d) => !own.includes(d) && d % 365 !== 0).map(streakCheer));
    for (const d of own) expect(others.has(streakCheer(d)), String(d)).toBe(false);
    expect(streakCheer(730)).toMatch(/^Another year, out loud\./);
  });

  /* The tail is still drawn; the line under the count is about the days of talking, never about the tail. */
  it("is true of the tail that is drawn", () => {
    const booth = (d: number) => heroLies(d, 361, 584, dayBand(584), [], { ...dayLie(dayBand(584)), him: 94 });
    expect(streakCheer(7)).toBe("A whole week of talking\non purpose.");
    /* four of the stripes are his own, and the rest are theirs */
    expect(lengthOf(booth(7).shape, 0)).toBeCloseTo(booth(7).shape.root + 4 * booth(7).shape.own);
    expect([streakCheer(4), streakCheer(5)]).toEqual(["Four days in.\nThis is how it starts.", "Five days of talking\non purpose."]);
    expect(streakCheer(COILED + 1)).toBe("Thirteen days.\nOne short of a fortnight.");
    expect(streakCheer(14)).toBe("Two weeks of talking\non purpose.");
    /* it has come back over the top of what is said by the end of the second week, and is there every day after that */
    for (const d of days.slice(12, 60)) expect(booth(d).back, `${d}`).toBeLessThan(361 * 0.5);
    /* then they are woven into one, and what he says is how many there are and how far it is to the next */
    expect([weave(29).length, streakCheer(29)]).toEqual([1, "Four weeks, and a day\ninto the next."]);
    /* on the hundredth, what is on it, and nothing about anybody else */
    expect([weave(100).length, 100 - weave(100).at(-1)!, streakCheer(100)]).toEqual([3, 16, "A hundred days: three bands\nand sixteen stripes."]);
    expect([streakCheer(30), streakCheer(57), streakCheer(71), streakCheer(83)]).toEqual(["Twenty-six more and that’s\ntwo bands.", "One stripe since\nthe last band.", "Fifteen stripes since\nthe last band.", "Twenty-seven stripes since\nthe last band."]);
    for (const d of days.slice(29).filter((d) => d % 28 && ![50, 100, 200].includes(d) && d % 365)) {
      const [bands, past] = [weave(d).length, d - weave(d).at(-1)!];
      expect(streakCheer(d), `${d}`).toMatch(past % 2 ? new RegExp(`^[A-Z][a-z-]+ stripes? since\\nthe last band\\.$`) : /^[A-Z][a-z-]+ more and that’s\n[a-z -]+ bands\.$/);
      expect(bands, `${d}`).toBe(Math.floor(d / 28));
    }
  });

  /* the page is seen every day, and a joke that is back on Thursday is not one */
  it("is another one every day for a fortnight, and none is back within a week after that", () => {
    expect(new Set(days.slice(0, 14).map(streakCheer)).size).toBe(14);
    for (const d of days.slice(14)) expect(days.slice(d - 8, d - 1).map(streakCheer), String(d)).not.toContain(streakCheer(d));
    for (const d of [3, 20, 63, 101]) expect(streakCheer(d)).toBe(streakCheer(d));
  });

  it("is a line or two: no figure, no dash, no shout, no loss and no threat", () => {
    for (const l of new Set(days.map(streakCheer))) {
      expect(l).toMatch(/^[A-Z][^]*[.]$/);
      for (const part of l.split("\n")) expect(part.length, l).toBeLessThanOrEqual(34);
      expect(l).not.toMatch(/[—–!\d]/);
      expect(l).not.toMatch(/lose|lost|break|broke|miss|don['’]t|keep it going|alive|risk|streak/i);
    }
    for (const l of [savedBy({ bridged: [ago(2), ago(1)], kept: null }), savedBy({ bridged: [], kept: ago(1) }), view({ pastRun: 12 }), view({ to: 1, back: true })]) expect(l).not.toMatch(/lose|lost|break|broke|miss|don['’]t|alive|risk|—/i);
  });
});

describe("its clock", () => {
  const TIERS = ["daily", "best", "milestone", "century", "year"] as const;
  it("brings the stripe out on the note its sound lands on, which is the one its haptic lands on", () => {
    for (const tier of TIERS) {
      const c = stripeClock(tier);
      const land = Math.round(SOUND_HITS[STREAK_SOUND[tier]].land * 1000);
      for (const x of [c, stripeClock(tier, true)]) { expect(x.soundAt + land, tier).toBe(x.at); expect(x.soundAt, tier).toBeGreaterThanOrEqual(0); }
      const landing = renderingFor(STREAK_HAPTIC[tier]).score!.transients.find((x) => "land" in x && x.land);
      expect(Math.abs(landing!.at - land), tier).toBeLessThanOrEqual(10);
    }
  });

  it("lets him speak once it is out, and has somewhere to go inside two and a quarter seconds", () => {
    for (const tier of TIERS) for (const round of [false, true]) {
      const c = stripeClock(tier, round);
      expect(c.at < c.sayAt && c.sayAt < c.keyAt, tier).toBe(true);
      /* on the few days it goes all the way round him first, a third of a second more */
      expect(c.keyAt, tier).toBeLessThanOrEqual(c.turns ? 2600 : 2250);
      /* his tail is there before a stripe is added to it */
      expect(c.comes.after + c.comes.ms, tier).toBeLessThan(c.at);
    }
  });

  /* A hundred is the flattest there was: him small, on nothing, and it all there at once. */
  it("takes its tail round him first on a bigger day, and only there, where it is long enough to", () => {
    expect(TIERS.filter((t) => stripeClock(t, true).turns)).toEqual(["milestone", "century", "year"]);
    expect(TIERS.filter((t) => stripeClock(t).turns)).toEqual([]);
    expect(stripeClock("century", true).comes.ms).toBe(ROUND_MS);
    expect(ROUND_MS).toBe(1200);
  });

  /* Android has one vibrator: a key's tap inside a running pattern is dropped, and to
     call the pattern off after it stops the tap. So it is all over before there is a key. */
  it("has felt all of it before there is a key to press, a freeze earned with it", () => {
    const length = (v: number | readonly number[]) => (typeof v === "number" ? v : v.reduce((a, b) => a + b, 0));
    for (const tier of TIERS) for (const round of [false, true]) {
      const c = stripeClock(tier, round);
      const r = renderingFor(STREAK_HAPTIC[tier]);
      const ends = Math.max(length(r.vibrate), ...r.score!.transients.map((x) => x.at), r.score!.continuous ? r.score!.continuous.at + r.score!.continuous.ms : 0);
      expect(c.soundAt + ends, tier).toBeLessThan(c.sayAt);
      expect(c.sayAt + length(renderingFor("freezeEarned").vibrate), tier).toBeLessThan(c.keyAt);
    }
    expect(readFileSync("components/StreakMoment.tsx", "utf8")).toMatch(/if \(n >= 3\) offs\.current = \[\];/);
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

  it("is told on the moment", () => {
    const big = (spoke: number) => moment({ spoke: Array.from({ length: spoke }, (_, i) => i + 1) })!;
    expect([big(6).tier, big(13).tier, big(29).tier]).toEqual(["milestone", "milestone", "milestone"]);
    expect([big(49).tier, big(99).tier, big(199).tier]).toEqual(["century", "century", "century"]);
    expect(big(364).tier).toBe("year");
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
 * Under the count: the stretch to the next mark, and no other (31 Dec, #989). It took the place of
 * a month of squares with three marks under it. Progress is a picture, and never a road or a map
 * of stops: so it is one row, to one mark.
 */
describe("the stretch to the next mark", () => {
  const tail = (all: number, hollow: number[] = []) => ({ to: all - hollow.length, tail: { all, hollow } });
  it("is on its way to a week, two weeks, four, and then each band of four after that", () => {
    expect([1, 6, 7].map((d) => nextMark(d))).toEqual([{ from: 0, mark: 7 }, { from: 0, mark: 7 }, { from: 0, mark: 7 }]);
    expect([8, 14].map((d) => nextMark(d).mark)).toEqual([14, 14]);
    expect(nextMark(15)).toEqual({ from: 14, mark: 28 });
    expect(nextMark(28)).toEqual({ from: 14, mark: 28 });
    expect(nextMark(29)).toEqual({ from: 28, mark: 56 });
    expect(nextMark(56)).toEqual({ from: 28, mark: 56 });
    expect(nextMark(100)).toEqual({ from: 84, mark: 112 });
    /* never a stretch longer than a band, so a stripe is always there to be seen */
    for (let d = 1; d < 800; d++) { const { from, mark } = nextMark(d); expect(mark - from, String(d)).toBeLessThanOrEqual(28); expect(d > from && d <= mark, String(d)).toBe(true); }
  });
  it("has a day for each of the stretch, today's an outline until its stripe is out", () => {
    const m = tail(4);
    expect(stretchTo(m, 3)).toEqual({ mark: 7, days: ["spoken", "spoken", "spoken", "to", "to", "to", "to"], today: 3 });
    expect(stretchTo(m)).toEqual({ mark: 7, days: ["spoken", "spoken", "spoken", "spoken", "to", "to", "to"], today: 3 });
    /* the day a mark is reached, the stretch is the one it fills */
    expect(stretchTo(tail(7)).days).toEqual(Array(7).fill("spoken"));
    /* and the day after, the next one begins */
    expect(stretchTo(tail(8))).toEqual({ mark: 14, days: ["spoken", "to", "to", "to", "to", "to", "to"], today: 0 });
  });
  it("draws a day that was saved as one, and never counts it", () => {
    /* six days talked and one a day off covered, the sixth stripe of seven */
    const m = tail(7, [5]);
    expect(m.to).toBe(6);
    expect(stretchTo(m)).toEqual({ mark: 7, days: ["spoken", "spoken", "spoken", "spoken", "spoken", "saved", "spoken", "to"], today: 6 });
    /* one that lies before the stretch is not on it */
    expect(stretchTo(tail(10, [2])).days).toEqual(["spoken", "spoken", "to", "to", "to", "to", "to"]);
  });
  it("is the year itself on the day one is full: its thirteen bands, and never the first day of the next one", () => {
    for (const year of [365, 730]) {
      expect(stretchTo(tail(year)), `${year}`).toEqual({ mark: year, days: Array(13).fill("spoken"), today: -1 });
      expect(stretchTo(tail(year), year - 1).mark, `${year}`).toBe(year);
    }
    expect(stretchTo(tail(366)).mark).toBe(392);
  });
  it("is drawn as one row with its mark at the end, and says how far along it is", () => {
    const html = renderToStaticMarkup(createElement(Stripe, { moment: { from: 3, to: 4, back: false, bridged: [], kept: null, day: dayKey(NOW), tier: "daily", pastRun: null, freezeEarned: false, tail: { all: 4, hollow: [] } }, onContinue: () => {} }));
    expect(html).toMatch(/class="streak-meter" role="img" aria-label="3 of 7 days"/);
    expect(html.match(/data-day="spoken"/g)).toHaveLength(3);
    expect(html.match(/data-day="to"/g)).toHaveLength(4);
    expect(html).toMatch(/<b>7<\/b>/);
    /* no month of squares, and no row of marks */
    expect(html).not.toMatch(/streak-cal|streak-miles|7 · 14 · 28/);
  });
});

/* The screen, drawn (server markup: what the first frame holds, before anything has moved). */
describe("the screen", () => {
  const view = (over: Partial<StreakMomentView> = {}): StreakMomentView => ({ from: 3, to: 4, back: false, bridged: [], kept: null, day: dayKey(NOW), tier: "daily", pastRun: null, freezeEarned: false, tail: { all: over.to ?? 4, hollow: [] }, ...over });
  const draw = (v: StreakMomentView, coins: string | null = null) => renderToStaticMarkup(createElement(Stripe, { moment: v, coins, onContinue: () => {} }));
  const heading = (html: string) => /<h1[^>]*>([^]*?)<\/h1>/.exec(html)![1].replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'");

  it("tells somebody who cannot see it the real number from the start, and what he says of it", () => {
    expect(heading(draw(view()))).toBe(`4 days in a row. ${streakCheer(4).replace("\n", " ")}`);
    expect(heading(draw(view({ from: 0, to: 1 })))).toMatch(/^1 day\. /);
  });

  it("says what the day paid once, and a freeze only when one was earned", () => {
    expect(heading(draw(view(), "+1 coin"))).toMatch(/\+1 coin\.$/);
    expect(draw(view())).not.toContain(FREEZE_CHIP);
    expect(heading(draw(view({ to: 7, from: 6, tier: "milestone", freezeEarned: true }), "+1 coin"))).toMatch(/\+1 coin\. \+1 day off\.$/);
  });

  it("opens a stripe short, and never shows a run that ended being cut off him", () => {
    /* what he is drawn with first is yesterday's count, which after a break is none */
    expect(draw(view())).toMatch(/class="huge"[^>]*>3</);
    expect(draw(view({ from: 0, to: 1, back: true }))).toMatch(/class="huge"[^>]*>0</);
    expect(readFileSync("components/StreakMoment.tsx", "utf8")).not.toMatch(/pastRun\}|longestEarlierRun|from - /);
  });

  it("says first what saved it, on a day it was saved, with the count under that", () => {
    const html = draw(view({ from: 5, to: 6, kept: ago(1), tail: { all: 7, hollow: [5] } }));
    expect(heading(html)).toMatch(/^Saved by two recordings\. 6 days in a row\./);
    expect(html.indexOf('class="topic"')).toBeLessThan(html.indexOf('class="huge"'));
    expect(draw(view())).not.toContain('class="topic"');
  });

  it("is one booth with him at the foot of it, on the first day as on the hundredth, and what is said has his tail over it once that is long enough", () => {
    for (const to of [1, 7, 28, 100]) { const html = draw(view({ from: to - 1, to })); expect(html.match(/class="days-booth booth" data-dark=""/g), `${to}`).toHaveLength(1); expect(html, `${to}`).toMatch(/class="days-him"[^>]*><span class="demos/); expect(html, `${to}`).not.toContain('class="bare"'); }
    expect(draw(view({ from: 0, to: 1 }))).not.toContain("data-over");
    const html = draw(view({ from: 99, to: 100, tier: "century" }));
    expect(html).toContain('data-over=""');
    /* the light is off today's stripe, and that is not out yet */
    expect(html).not.toContain("data-lit");
    expect(html).toMatch(/data-pose="neutral"/);
    /* he watches it go round, and it is felt each time */
    const tsx = readFileSync("components/StreakMoment.tsx", "utf8");
    expect(tsx).toMatch(/onEnd=\{follow\} onCrest=\{crest\}/);
  });

  it("begins the ink of the count where the words under it begin, whatever figure it begins with", () => {
    expect(new Set([1, 2, 7, 28].map((n) => inkAt(n).toFixed(3))).size).toBe(3);
    expect(inkAt(100)).toBe(inkAt(1));
    for (let n = 0; n <= 9; n++) { expect(inkAt(n)).toBeGreaterThan(0); expect(inkAt(n)).toBeLessThan(0.07); }
    expect(draw(view({ from: 0, to: 1 }))).toContain(`margin-left:-${inkAt(0)}em`);
  });

  /* 400 was set as big as 888, which is a sixth narrower, and its last nought was on his tail */
  it("sets the count as big as the room beside his tail allows that number, from the first frame", () => {
    expect(wideAt(400)).toBeGreaterThan(wideAt(888) * 1.1);
    expect(draw(view({ from: 99, to: 100, tier: "century" }))).toContain(`--wide:${wideAt(100)}`);
    expect(readFileSync("app/look/result.css", "utf8")).toMatch(/\.days-said \.huge \{ --big: max\(56px, min\(var\(--count\), \(100cqw - var\(--band\) - 9px\) \/ var\(--wide\)\) - var\(--less, 0px\)\)/);
  });

  /* with less motion a size that was read back as it was set was still the old one, and on a short phone the count stood over the meter and him */
  it("has nothing in the way of what it measures, with less motion as with all of it", () => {
    expect(readFileSync("app/look/result.css", "utf8")).toMatch(/\.days-booth > :is\(\.days-said, \.days-beside, \.days-him\), \.days-booth > :is\(\.days-said, \.days-beside\) \* \{ transition: none; \}/);
  });

  it("keeps the coin's place from the start, so nothing moves when the till answers in the middle of it", () => {
    const [none, paid] = [draw(view()), draw(view(), "+1 coin")];
    expect(none.match(/class="days-paid/g)).toHaveLength(1);
    expect(paid.match(/class="days-paid/g)).toHaveLength(1);
    expect(none).not.toContain("coin");
  });

  it("has one way on, and it comes last", () => {
    const html = draw(view());
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(html).toMatch(/Continue/);
  });

  it("is a screen of its own where the recorder is left with one still owed, named for the cameras", () => {
    const html = renderToStaticMarkup(createElement(StreakMoment, { moment: view({ from: 6, to: 7, tier: "milestone" }), onContinue: () => {} }));
    expect(html).toMatch(/data-streak-moment=""[^>]*data-from="6"[^>]*data-to="7"[^>]*data-tier="milestone"/);
  });

  it("keeps its sound and what is felt whether or not anything moves", () => {
    const tsx = readFileSync("components/StreakMoment.tsx", "utf8");
    expect(tsx).toMatch(/playSound\(sound, \{ delayS: clock\.soundAt \/ 1000 \}\)/);
    expect(tsx).toMatch(/hapticAt\(felt, clock\.soundAt\)/);
    expect(tsx).toMatch(/hapticAt\("freezeEarned", clock\.sayAt\)/);
    /* and a stripe a tap brought early has the short one, the long one cut first */
    expect(tsx).toMatch(/if \(hurried\) \{ cut\(\); playSound\("ding"\); haptic\("ding"\); \}/);
  });
});

/*
 * Why it is all over before there is a key (Android, one vibrator): a key's tap is
 * rank 0, and a rank-0 moment inside a running pattern is dropped by the guard.
 * Called off first, the pattern stops and the tap is felt.
 */
describe("a tap against a running pattern", () => {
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
});
