import { describe, expect, it } from "vitest";
import { firstsByDay, priorHour, sendHour, weightedMedian, windowHours, windowWords, type First } from "./send-time";

const pm = (h: number) => (h === 0 ? "12 am" : h < 12 ? `${h} am` : h === 12 ? "12 pm" : `${h - 12} pm`);
const day = (minute: number, ageDays: number, weekend = false): First => ({ minute, ageDays, weekend });

describe("the reminder's window (#529)", () => {
  it("is the chosen hour and two after, never in quiet hours", () => {
    expect(windowHours(17, 22, 7)).toEqual([17, 18, 19]);
    expect(windowHours(21, 22, 7)).toEqual([21]);
    expect(windowHours(6, 22, 7)).toEqual([7, 8]);
  });

  it("is said as a span", () => {
    expect(windowWords(pm, [17, 18, 19])).toBe("5 to 7 pm");
    expect(windowWords(pm, [11, 12, 13])).toBe("11 am to 1 pm");
    expect(windowWords(pm, [21])).toBe("9 pm");
    expect(windowWords((h) => `${h}:00`, [18, 19, 20])).toBe("18:00 to 20:00");
  });
});

describe("where the push lands with no history", () => {
  it("is the window's hour with the most people at home: 7 pm for 5 to 7", () => {
    expect(priorHour([17, 18, 19], false)).toBe(19);
    expect(sendHour([17, 18, 19], false, [])).toBe(19);
  });

  it("keeps the window's first hour where there is no data (the morning)", () => {
    expect(sendHour([8, 9, 10], false, [])).toBe(8);
  });
});

describe("where the push lands with their history", () => {
  it("comes before they usually start: recordings at 6:40 pm ring at 6 pm", () => {
    const firsts = [day(18 * 60 + 32, 1), day(18 * 60 + 44, 2), day(18 * 60 + 41, 3), day(18 * 60 + 58, 4), day(18 * 60 + 36, 7)];
    expect(sendHour([17, 18, 19], false, firsts)).toBe(18);
  });

  it("rings at the window's start for someone who records at its start", () => {
    const firsts = [1, 2, 3, 4].map((a) => day(17 * 60 + 10, a));
    expect(sendHour([17, 18, 19], false, firsts)).toBe(17);
  });

  it("never rings at the habit's own start: recordings at 7 pm ring at 6 pm", () => {
    const firsts = [1, 2, 3, 4].map((a) => day(19 * 60, a));
    expect(sendHour([17, 18, 19], false, firsts)).toBe(18);
  });

  it("stays inside the window when the habit is later", () => {
    const firsts = [1, 2, 3, 4].map((a) => day(20 * 60 + 30, a));
    expect(sendHour([17, 18, 19], false, firsts)).toBe(19);
  });

  it("trusts one day only a little", () => {
    expect(sendHour([17, 18, 19], false, [day(17 * 60 + 5, 1)])).toBe(19);
  });

  it("weights the newest day double", () => {
    expect(weightedMedian([10, 20, 30], [1, 1, 3])).toBe(30);
  });
});

describe("a day's first recording", () => {
  it("is read in local time, one per day, never today", () => {
    const now = new Date("2026-11-30T09:00:00Z"); // 20:00 in Melbourne (UTC+11)
    const starts = [
      new Date("2026-11-29T07:40:00Z"), // 18:40 local, yesterday
      new Date("2026-11-29T08:30:00Z"), // later the same day
      new Date("2026-11-30T07:00:00Z"), // today: not history
    ];
    expect(firstsByDay(starts, -660, now)).toEqual([{ minute: 18 * 60 + 40, ageDays: 1, weekend: true }]);
  });
});
