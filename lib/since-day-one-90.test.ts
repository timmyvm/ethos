import { describe, expect, it } from "vitest";
import type { StoredRep as RepRow } from "./client-data";
import { dayOneMissing, sinceDayOneCard, withDayOne } from "./since-day-one";

const SAID =
  "The best part of my week was a long walk by the river with my sister after work on Friday, talking about nothing much.";

/* One recording a day from 1 Jul 2026, its fillers falling from 12 to 2. */
const rec = (i: number): RepRow => ({
  id: `r${i}`,
  lesson_id: "f1",
  created_at: new Date(2026, 6, 1 + i, 9).toISOString(),
  duration_s: 60,
  transcript: SAID,
  wpm: 145,
  filler_count: Math.max(2, 12 - Math.floor(i / 12)),
  fillers: [],
  pauses: [],
  stars: 2,
  focus: null,
  strength: null,
  supply: null,
  ethos_index: 600 + i,
  audio_path: null,
  dimensions: null,
  mode: "daily",
  mods: [],
  xp_multiplier: 1,
  boss_topic_id: null,
  accuracy: null,
  capture_mode: "voice",
  delivery_metrics: null,
  presence_score: null,
  delivery_moments: null,
});

const all = Array.from({ length: 120 }, (_, i) => rec(i));
const spine = all.map((r) => ({ id: r.id, created_at: r.created_at, ethos_index: r.ethos_index, scorable: true }));
/* What the list read holds: the newest 90, oldest first. */
const listed = all.slice(-90);

describe("Since day one past 90 recordings (#545)", () => {
  it("names the real first from the spine when the list starts after it", () => {
    expect(dayOneMissing(spine, listed)).toBe("r0");
    expect(dayOneMissing(spine, all)).toBeNull();
  });

  it("skips a first that measured nothing, as the card does", () => {
    const short = [{ ...spine[0], scorable: false }, ...spine.slice(1)];
    expect(dayOneMissing(short, listed)).toBe("r1");
  });

  it("stands day 1 on the real first, and counts every recording in its foot", () => {
    const wrong = sinceDayOneCard(listed)!;
    expect(wrong.days).toBe(90);
    const card = sinceDayOneCard(withDayOne(listed, all[0]), null, spine.length)!;
    expect(card.days).toBe(120);
    expect(card.recordings).toBe(120);
    const ethos = card.rows.find((r) => r.key === "ethos")!;
    expect(ethos.from).toBe(600);
    expect(ethos.to).toBe(719);
  });

  it("leaves the list as it is when the first is already in it, or was never read", () => {
    expect(withDayOne(all, all[0])).toBe(all);
    expect(withDayOne(listed, null)).toBe(listed);
  });
});
