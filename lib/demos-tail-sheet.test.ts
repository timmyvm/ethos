import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TailStrip } from "@/components/demos/TailSheet";
import { daySays, tailRun, type TailRun } from "@/components/demos/tail-days";
import { dayAt, drawn, strip, stripeOf, whole } from "@/components/demos/tail-lies";
import { dayWords } from "./log";

/*
 * All of his tail at once (components/demos/TailSheet.tsx): a gold stripe a day, one that is
 * only its edge for a day nobody spoke, and the day under a finger.
 */
const NOW = new Date(2026, 11, 25, 15, 0);
const day = (back: number, hour = 9) => new Date(2026, 11, 25 - back, hour, 0);
const rep = (back: number, id = `r${back}`, hour = 9) => ({ id, created_at: day(back, hour).toISOString() });
const long = (back: number, seconds: number, id = `r${back}`, hour = 9) => ({ ...rep(back, id, hour), duration_s: seconds });

describe("the days", () => {
  it("go back from today for as long as each was spoken or covered, and only the spoken ones count", () => {
    const run = tailRun({ spine: [rep(9), rep(5), rep(4), rep(2), rep(1), rep(0)], frozenDays: [day(3)], best: 11, now: NOW });
    expect(run.all.map((d) => d.how)).toEqual(["spoke", "spoke", "off", "spoke", "spoke", "spoke"]);
    expect([run.days, run.best]).toEqual([5, 11]);
  });
  it("keep a place for today until it is spoken, and lose nothing by it", () => {
    const run = tailRun({ spine: [rep(2), rep(1)], now: NOW });
    expect(run.all.map((d) => d.how)).toEqual(["spoke", "spoke", "open"]);
    expect([run.days, run.best]).toEqual([2, 2]);
  });
  it("are none at all when the run is over, and a covered day by itself is not a run", () => {
    expect(tailRun({ spine: [rep(3)], now: NOW }).all).toEqual([]);
    expect(tailRun({ spine: [], frozenDays: [day(1)], now: NOW })).toEqual({ days: 0, best: 0, all: [] });
  });
  it("open the longest thing said on them, and say how long it was", () => {
    const rows = [long(1, 41, "a"), long(1, 64, "b", 20), long(0, 75, "c")];
    const run = tailRun({ spine: rows, rows, now: NOW });
    expect(run.all.map((d) => [d.rep, d.seconds])).toEqual([["b", 64], ["c", 75]]);
    expect(run.all.map((d) => daySays(d, NOW))).toEqual(["Yesterday, 1:04", "Today, 1:15"]);
  });
  it("say what covered one that nobody spoke, and never blame anybody for it", () => {
    const run = tailRun({ spine: [rep(6), rep(5), rep(3), rep(1)], frozenDays: [day(4)], keptDays: [day(2)], now: NOW });
    /* the words takes has for the same two things on the day itself */
    const on = (back: number) => dayWords(day(back, 0).toISOString(), NOW);
    expect(run.all.map((d) => daySays(d, NOW))).toEqual([on(6), on(5), `${on(4)}, saved by a day off`, on(3), `${on(2)}, saved by two recordings`, "Yesterday", "Today, not yet"]);
  });
  it("open what the Log does on their plan, and a plan nobody has read is not a free one", () => {
    const spine = Array.from({ length: 12 }, (_, i) => rep(11 - i));
    const opens = (premium: boolean | null) => tailRun({ spine, premium, now: NOW }).all.filter((d) => d.opens).length;
    expect([opens(true), opens(null)]).toEqual([12, 12]);
    expect(opens(false)).toBe(7);
  });
});

describe("where it lies", () => {
  const lengths = [0, 1, 4, 7, 12, 13, 30, 60, 61, 100, 366, 1000];
  it("is all on the strip and all on the sheet, however long it is", () => {
    for (const w of [288, 361]) for (const n of lengths) {
      const s = strip(n, w, 156, 120);
      const b = whole(n, w, 420);
      for (const [where, l] of [["strip", s], ["sheet", b]] as const) {
        for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 9))) {
          const at = [...stripeOf(l.shape, i).matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
          for (const [x, y] of at) {
            expect(x, `${where} ${n} ${w}`).toBeGreaterThan(-2);
            expect(x, `${where} ${n} ${w}`).toBeLessThan(w + 2);
            expect(y, `${where} ${n} ${w}`).toBeGreaterThan(-2);
            expect(y, `${where} ${n} ${w}`).toBeLessThan(l.h + 3);
          }
        }
      }
      expect(b.h).toBeLessThanOrEqual(424);
      /* on a very small phone he and it are smaller, and nothing goes over the top of the sheet */
      expect(whole(n, w, 296).h, `${n} short`).toBeLessThanOrEqual(300);
    }
  });
  it("finds the day a finger is on", () => {
    for (const n of [1, 7, 12, 45, 366]) {
      const { shape } = whole(n, 361, 420);
      for (const i of [0, Math.floor(n / 2), n - 1]) {
        const at = [...stripeOf(shape, i).matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
        const [x, y] = [0, 1].map((k) => at.reduce((a, p) => a + p[k], 0) / at.length);
        expect(dayAt(shape, n, x, y), `${n} days, ${i}`).toBe(i);
      }
      expect(dayAt(shape, n, 180, -200)).toBeNull();
    }
  });
  it("is light enough to be on You, a year of it too", () => {
    for (const n of lengths) expect(drawn(strip(n, 361, 156, 120), n, [], "t").length, String(n)).toBeLessThan(n > 366 ? 90_000 : 34_000);
  });
  it("draws every day gold, and one nobody spoke as its edge with nothing in it", () => {
    const svg = drawn(strip(6, 361, 156, 120), 6, [2], "t");
    expect(svg.match(/fill="#FFC21A"/g)).toHaveLength(7);
    expect(svg.match(/fill="var\(--ground\)"/g)).toHaveLength(1);
    expect(svg).not.toMatch(/NaN|undefined|Infinity/);
  });
});

describe("the strip", () => {
  const html = (run: TailRun) => renderToStaticMarkup(createElement(TailStrip, { run }));
  it("is a picture: him with his own tail put away, pressed by nobody and read by nobody", () => {
    const run = tailRun({ spine: [rep(1), rep(0)], now: NOW });
    const drawnIt = html(run);
    expect(drawnIt).toMatch(/^<span class="tail-lies"[^>]*aria-hidden="true"/);
    expect(drawnIt).toContain('data-pose="pleased"');
    expect(drawnIt).not.toContain("d-hit");
    expect(html(tailRun({ spine: [rep(1)], now: NOW }))).toContain('data-pose="neutral"');
    expect(html({ days: 0, best: 3, all: [] })).toContain('data-pose="neutral"');
  });
});
