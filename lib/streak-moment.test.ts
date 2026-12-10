import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { RECIPES, STREAK_LAND_S } from "./sound-recipes";
import { computeStreak, keptDays, repairState } from "./streak";
import {
  bridgedDays,
  dayKey,
  freezeLine,
  keptLine,
  momentTimeline,
  momentWeek,
  odometer,
  streakCheer,
  streakLabel,
  streakLine,
  streakMoment,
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
    expect(moment({ spoke: [1, 2, 3] })!.milestone).toBe(false);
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

  it("gives the first day and the milestones their own line", () => {
    expect(streakCheer(1)).toBe("A flame has to start somewhere.");
    expect(streakCheer(7)).toBe("A whole week of talking on purpose.");
    expect(streakCheer(14)).toBe("Demos is quietly impressed.");
    expect(streakCheer(30)).toBe("Demos ran out of toes to count on.");
  });

  it("turns over day to day, the same count always the same line", () => {
    expect(streakCheer(4)).not.toBe(streakCheer(5));
    expect(streakCheer(9)).toBe(streakCheer(9));
    const daily = new Set(days.filter((d) => ![1, 7, 14, 30].includes(d)).map(streakCheer));
    expect(daily.size).toBe(5);
  });

  it("is speech in one short line: a full stop, no dash, no number, no shout, no loss", () => {
    for (const l of new Set(days.map(streakCheer))) {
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
