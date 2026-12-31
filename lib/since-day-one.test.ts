import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { barsOf } from "./trait-sheet";
import type { RepRow } from "./client-data";
import { FILLERS_A_MINUTE, PAUSES_BETWEEN, WORDS_A_MINUTE } from "./metric-labels";
import {
  boardLine,
  calendarDay,
  DASH,
  fillersPerMinute,
  PACE_AIM,
  sinceDayOneCard,
  sinceBars,
  sinceGain,
  sinceName,
  sinceOf,
  sinceSeries,
  saveWallLine,
  sinceShows,
  sinceStands,
} from "./since-day-one";

/** Enough words to score (`measured`): the rows below are real takes. */
const SAID =
  "The best part of my week was a long walk by the river with my sister after work on Friday, talking about nothing much.";

function rep(over: Partial<RepRow>): RepRow {
  return {
    id: "r",
    lesson_id: "f1",
    created_at: "2026-10-01T09:00:00Z",
    duration_s: 60,
    transcript: SAID,
    wpm: 140,
    filler_count: 4,
    fillers: [],
    pauses: [],
    stars: 1,
    ethos_index: 512,
    dimensions: null,
    mode: "daily",
    mods: [],
    ...over,
  } as RepRow;
}

const pre = (n: number) => Array.from({ length: n }, (_, i) => ({ t: i * 5, len: 1.1, kind: "pre" as const }));

/* The look fixture's story in small: day 1 at 9.3 fillers a minute, 611,
   128 words a minute, one pause between sentences; 26 days on, 2.8, 662,
   155 and two. */
const day1 = rep({ id: "a", created_at: "2026-10-01T09:00:00Z", duration_s: 64.5, filler_count: 10, ethos_index: 611, wpm: 128, pauses: pre(1) });
const mid = rep({ id: "m", created_at: "2026-10-12T09:00:00Z" });
const day26 = rep({ id: "z", created_at: "2026-10-26T09:00:00Z", duration_s: 64.3, filler_count: 3, ethos_index: 662, wpm: 155, pauses: pre(2) });

describe("sinceDayOneCard: the rows Since day one draws", () => {
  it("is null under two measured recordings", () => {
    expect(sinceDayOneCard([])).toBeNull();
    expect(sinceDayOneCard([day1])).toBeNull();
  });

  it("counts the days both ends included, and every recording on the list", () => {
    const card = sinceDayOneCard([day1, mid, day26])!;
    expect(card.days).toBe(26);
    expect(card.recordings).toBe(3);
  });

  it("leads with the score where both ends have it, then the three measures in their order", () => {
    const card = sinceDayOneCard([day1, day26])!;
    expect(card.rows.map((r) => r.key)).toEqual(["ethos", "fillers", "wpm", "pause"]);
    expect(card.rows.map((r) => r.label)).toEqual(["Your score", FILLERS_A_MINUTE, WORDS_A_MINUTE, PAUSES_BETWEEN]);
    const [ethos, fillers, wpm, pause] = card.rows;
    expect([ethos.a, ethos.b, ethos.went, ethos.better]).toEqual(["611", "662", "up", true]);
    expect([fillers.a, fillers.b, fillers.went, fillers.better]).toEqual(["9.3", "2.8", "down", true]);
    expect([wpm.a, wpm.b, wpm.went, wpm.better]).toEqual(["128", "155", "up", true]);
    expect([pause.a, pause.b, pause.went, pause.better]).toEqual(["1", "2", "up", true]);
  });

  it("puts the introduction's focus first (#232), whichever it is", () => {
    expect(sinceDayOneCard([day1, day26], "fillers")!.rows[0].key).toBe("fillers");
    expect(sinceDayOneCard([day1, day26], "wpm")!.rows[0].key).toBe("wpm");
    expect(sinceDayOneCard([day1, day26], "pause")!.rows[0].key).toBe("pause");
    // A focus the card does not draw leaves the order alone.
    expect(sinceDayOneCard([day1, day26], "variety")!.rows[0].key).toBe("ethos");
    expect(sinceDayOneCard([day1, day26], null)!.rows[0].key).toBe("ethos");
    // The lead moves; nothing is lost or doubled.
    expect(sinceDayOneCard([day1, day26], "pause")!.rows.map((r) => r.key).sort()).toEqual(["ethos", "fillers", "pause", "wpm"]);
  });

  it("drops the Ethos row when either end has no Ethos number, and the filler rate leads", () => {
    const card = sinceDayOneCard([{ ...day1, ethos_index: null }, day26])!;
    expect(card.rows.map((r) => r.key)).toEqual(["fillers", "wpm", "pause"]);
  });

  it("says worse in rust's terms: more fillers, pace further from the aim, fewer pauses between sentences", () => {
    const worse = { ...day26, filler_count: 12, duration_s: 65, wpm: 104, pauses: [{ t: 8, len: 1.2, kind: "mid" as const }] };
    const [, fillers, wpm, pause] = sinceDayOneCard([day1, worse])!.rows;
    expect([fillers.a, fillers.b, fillers.went, fillers.better]).toEqual(["9.3", "11.1", "up", false]);
    expect([wpm.went, wpm.better]).toEqual(["down", false]);
    expect([pause.a, pause.b, pause.went, pause.better]).toEqual(["1", "0", "down", false]);
  });

  it("reads pace by its distance from the aim, either side of it", () => {
    const fast = { ...day26, wpm: PACE_AIM + 30 };
    const slow = { ...day1, wpm: PACE_AIM - 30 };
    // 115 to 175 is up, and no nearer: held at the same distance, so plain.
    expect(sinceDayOneCard([slow, fast])!.rows.find((r) => r.key === "wpm")!.better).toBeNull();
    expect(sinceDayOneCard([slow, { ...fast, wpm: 150 }])!.rows.find((r) => r.key === "wpm")!.better).toBe(true);
    expect(sinceDayOneCard([{ ...slow, wpm: 150 }, fast])!.rows.find((r) => r.key === "wpm")!.better).toBe(false);
  });

  it("compares the numbers as drawn, so a row that reads the same wears no colour", () => {
    // 9.34 and 9.26 a minute both read 9.3.
    const a = { ...day1, filler_count: 9.34, duration_s: 60 };
    const b = { ...day26, filler_count: 9.26, duration_s: 60 };
    const fillers = sinceDayOneCard([a, b])!.rows.find((r) => r.key === "fillers")!;
    expect([fillers.a, fillers.b, fillers.went, fillers.better]).toEqual(["9.3", "9.3", "held", null]);
  });

  it("draws an unknown as a dash, never zero, and gives it no colour", () => {
    const noLength = { ...day26, duration_s: 0 };
    const noPace = { ...day1, wpm: 0 };
    const noPauses = { ...day26, pauses: null as unknown as RepRow["pauses"] };
    expect(fillersPerMinute(noLength)).toBeNull();
    const card = sinceDayOneCard([noPace, { ...noLength, pauses: noPauses.pauses }])!;
    const by = (k: string) => card.rows.find((r) => r.key === k)!;
    expect([by("fillers").b, by("fillers").went, by("fillers").better]).toEqual([DASH, null, null]);
    expect([by("wpm").a, by("wpm").went, by("wpm").better]).toEqual([DASH, null, null]);
    expect([by("pause").b, by("pause").better]).toEqual([DASH, null]);
    for (const r of card.rows) expect(`${r.a} ${r.b}`).not.toMatch(/NaN|Infinity/);
  });

  it("borrows the measures' one names (#495)", () => {
    expect(sinceDayOneCard([day1, day26])!.rows.map((r) => r.label)).toEqual(["Your score", FILLERS_A_MINUTE, WORDS_A_MINUTE, PAUSES_BETWEEN]);
  });
});

describe("sinceStands: Since day one's two ends on two days (#526's review)", () => {
  /* Two takes too short to score on days 1 and 2, then two measured on
     day 3: three days spoken, two measured ends, both on one day. The
     claim would print "Day 1" under both numbers, so the moment waits. */
  const short = (at: string) => rep({ id: at, created_at: at, transcript: "um hi", scorable: false } as Partial<RepRow>);
  const measuredOn = (at: string, ethos: number) => rep({ id: at, created_at: at, ethos_index: ethos });

  it("waits while both measured ends stand on one calendar day", () => {
    const rows = [
      short("2026-10-01T09:00:00Z"),
      short("2026-10-02T09:00:00Z"),
      measuredOn("2026-10-03T09:00:00Z", 600),
      measuredOn("2026-10-03T10:00:00Z", 640),
    ];
    const card = sinceDayOneCard(rows);
    expect(card?.days).toBe(1);
    expect(sinceStands(card)).toBe(false);
  });

  it("stands once the ends are on two days, and never on no card", () => {
    expect(sinceStands(sinceDayOneCard([measuredOn("2026-10-01T09:00:00Z", 600), measuredOn("2026-10-02T09:00:00Z", 640)]))).toBe(true);
    expect(sinceStands(sinceDayOneCard([day1, mid, day26]))).toBe(true);
    expect(sinceStands(null)).toBe(false);
    expect(sinceStands(sinceDayOneCard([short("2026-10-01T09:00:00Z"), short("2026-10-03T09:00:00Z")]))).toBe(false);
  });
});

describe("saveWallLine: what the save wall says lives only in this browser", () => {
  it("says where they are and where they would be, and promises no score (#526's review)", () => {
    expect(saveWallLine(3)).toBe("They’re only in this browser, with every recording behind them. An account opens them anywhere.");
    for (const n of [0, 1]) expect(saveWallLine(n)).toMatch(/^It’s only in this browser, with every recording behind it\./);
    expect(saveWallLine(3)).not.toMatch(/score|lose|lost/);
  });
});

describe("sinceName: every number in the row's name, and the way it went in words", () => {
  const card = sinceDayOneCard([day1, day26])!;
  it("names both numbers, both days, up or down, and better in words where it is green (DESIGN 10)", () => {
    expect(sinceName(card.rows[1], card.days)).toBe("Ums and likes a minute: 9.3 on day 1, down to 2.8 on day 26, better");
    expect(sinceName(card.rows[0], card.days)).toBe("Your score: 611 on day 1, up to 662 on day 26, better");
    // Words a minute is better nearer 145, which no direction says: the word does.
    expect(sinceName(card.rows[2], card.days)).toBe("Words a minute: 128 on day 1, up to 155 on day 26, better");
    const worse = { ...card.rows[1], b: "11.1", went: "up" as const, better: false };
    expect(sinceName(worse, 26)).toBe("Ums and likes a minute: 9.3 on day 1, up to 11.1 on day 26");
    // Up and no nearer the aim: not better, so no word.
    const level = { ...card.rows[2], a: "115", b: "175", went: "up" as const, better: null };
    expect(sinceName(level, 26)).toBe("Words a minute: 115 on day 1, up to 175 on day 26");
  });
  it("says a held number once, and an unknown as not counted", () => {
    const held = { ...card.rows[0], b: "611", went: "held" as const, better: null };
    expect(sinceName(held, 26)).toBe("Your score: 611 on day 1, the same on day 26");
    const unknown = { ...card.rows[1], b: DASH, to: null, went: null, better: null };
    expect(sinceName(unknown, 26)).toBe("Ums and likes a minute: 9.3 on day 1, not counted on day 26");
  });
});

describe("sinceGain: how far the claim has come, across from it in green", () => {
  const card = sinceDayOneCard([day1, day26])!;
  const row = (key: string) => card.rows.find((r) => r.key === key)!;
  it("is what is between the two numbers that are drawn, with the way it went", () => {
    expect(["ethos", "fillers", "wpm", "pause"].map((k) => sinceGain(row(k)))).toEqual(["+51", "\u22126.5", "+27", "+1"]);
  });
  it("is nothing where it is no better, or cannot be told: a green figure is only ever good news", () => {
    for (const better of [false, null]) expect(sinceGain({ ...row("fillers"), better })).toBeNull();
  });
  it("says under each figure what it is a number of, in the row's own words", () => {
    expect(card.rows.map(sinceOf)).toEqual(["your score", "ums and likes a minute", "words a minute", "pauses between sentences"]);
  });
});

describe("boardLine: the save wall's title", () => {
  it("is a title, with no full stop (#454), and never says 1 days", () => {
    expect(boardLine(3)).toBe("3 days in a row");
    expect(boardLine(12)).toBe("12 days in a row");
    for (const n of [0, 1]) expect(boardLine(n)).toBe("1 day in a row");
    for (const l of [boardLine(1), boardLine(3)]) expect(l.endsWith(".")).toBe(false);
  });
});

describe("the days are calendar days on this phone (the panel's must-fix 2)", () => {
  const was = process.env.TZ;
  beforeAll(() => {
    process.env.TZ = "Australia/Melbourne";
  });
  afterAll(() => {
    if (was === undefined) delete process.env.TZ;
    else process.env.TZ = was;
  });
  const at = (m: number, d: number, h: number, min = 0) => new Date(2026, m - 1, d, h, min).toISOString();

  it("counts last night and this morning as day 1 and day 2", () => {
    const card = sinceDayOneCard([{ ...day1, created_at: at(11, 1, 23, 30) }, { ...day26, created_at: at(11, 2, 7) }])!;
    expect(card.days).toBe(2);
  });

  it("counts 23:00 and 01:00 two days on as day 3, not day 2", () => {
    const card = sinceDayOneCard([{ ...day1, created_at: at(11, 1, 23) }, { ...day26, created_at: at(11, 3, 1) }])!;
    expect(card.days).toBe(3);
  });

  it("holds across a clock change: Melbourne's 23-hour Sunday 4 October", () => {
    // 00:30 Saturday to 23:59 Monday is 70.5 hours, which rounds to four days.
    const card = sinceDayOneCard([{ ...day1, created_at: at(10, 3, 0, 30) }, { ...day26, created_at: at(10, 5, 23, 59) }])!;
    expect(card.days).toBe(3);
    expect(calendarDay(at(10, 3, 0, 30), at(10, 5, 23, 59))).toBe(3);
  });

  it("is day 1 for two recordings on one day", () => {
    expect(calendarDay(at(11, 1, 0, 5), at(11, 1, 23, 55))).toBe(1);
  });
});

describe("sinceSeries: the lead measure across every measured recording", () => {
  const story = [
    day1,
    rep({ id: "b", created_at: "2026-10-05T09:00:00Z", duration_s: 60, filler_count: 7 }),
    rep({ id: "c", created_at: "2026-10-09T09:00:00Z", duration_s: 0, filler_count: 3 }),
    rep({ id: "d", created_at: "2026-10-12T09:00:00Z", transcript: "Too short.", duration_s: 4, filler_count: 0 }),
    rep({ id: "e", created_at: "2026-10-20T09:00:00Z", duration_s: 60, filler_count: 4, pauses: null as unknown as RepRow["pauses"], wpm: 0 }),
    day26,
  ];
  it("is oldest first, one value a measured recording, and leaves out what a recording cannot read", () => {
    const f = sinceSeries(story, "fillers").map((v) => v.toFixed(1));
    // c has no length, d is too short to be measured: both left out, never 0.
    expect(f).toEqual(["9.3", "7.0", "4.0", "2.8"]);
    // e has no pace (0) and no pause list: left out of those two lines.
    expect(sinceSeries(story, "wpm")).toEqual([128, 140, 140, 155]);
    expect(sinceSeries(story, "pause")).toEqual([1, 0, 0, 2]);
    expect(sinceSeries(story, "ethos")).toEqual([611, 512, 512, 512, 662]);
    expect(sinceSeries(story, "ethos").length).toBe(story.filter((r) => r.id !== "d").length);
  });
});

describe("sinceBars: a bar a recording, as the Log and You draw theirs", () => {
  it("is null under two: a line of one is only the number again", () => {
    expect(sinceBars([], "fillers")).toBeNull();
    expect(sinceBars([3], "fillers")).toBeNull();
  });

  it("agrees with the number over it, as You draws the same skill: half the ums is half as tall", () => {
    expect(sinceBars([6, 3], "fillers")).toEqual([1, 0.5]);
    expect(sinceBars([6, 3], "fillers")).toEqual(barsOf("fillers", [6, 3]));
    /* a pace that came down to where people follow it is a line that went up */
    const [fast, good] = sinceBars([210, 145], "wpm")!;
    expect(good).toBeGreaterThan(fast);
    const [few, more] = sinceBars([1, 4], "pause")!;
    expect(more).toBeGreaterThan(few);
  });

  it("draws a small change small, and never past its room", () => {
    const [a, b] = sinceBars([5, 5.2], "fillers")!;
    expect(b - a).toBeGreaterThan(0);
    expect(b - a).toBeLessThan(0.06);
    for (const v of sinceBars([40, 250, 130], "wpm")!) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
    const flat = sinceBars([640, 640, 640], "ethos")!;
    expect(new Set(flat).size).toBe(1);
  });

  it("starts on day 1 and ends on today however many there are: the claim over it is those two", () => {
    const v = Array.from({ length: 200 }, (_, i) => (i === 0 ? 6 : i === 199 ? 1.5 : 3));
    const l = sinceBars(v, "fillers")!;
    expect(l).toHaveLength(48);
    /* from the most ums to the fewest */
    expect(l[0]).toBe(Math.max(...l));
    expect(l[47]).toBe(Math.min(...l));
    expect(l[47]).toBeLessThan(l[24]);
  });

  it("is the whole way between them, and not day 1 and then only the newest", () => {
    const l = sinceBars(Array.from({ length: 372 }, (_, i) => 548 + 298 * (i / 371)), "ethos")!;
    expect(l).toHaveLength(48);
    l.forEach((b, i) => { if (i) expect(b - l[i - 1], String(i)).toBeGreaterThan(0.01); });
  });
});

describe("sinceShows: nobody is sold their own bad day", () => {
  const two = (a: Partial<RepRow>, b: Partial<RepRow>) => [rep({ id: "a", created_at: "2026-10-01T09:00:00Z", duration_s: 60, ...a }), rep({ id: "b", created_at: "2026-10-03T09:00:00Z", duration_s: 60, ...b })];
  it("waits when the number it leads with got worse, whatever the rest did", () => {
    expect(sinceShows(sinceDayOneCard(two({ filler_count: 4 }, { filler_count: 9 }), "fillers"))).toBe(false);
    expect(sinceShows(sinceDayOneCard(two({ filler_count: 9 }, { filler_count: 4 }), "fillers"))).toBe(true);
  });
  it("stands on one that is level, or that cannot be told", () => {
    expect(sinceShows(sinceDayOneCard(two({ filler_count: 4 }, { filler_count: 4 }), "fillers"))).toBe(true);
    expect(sinceShows(null)).toBe(false);
  });
});
