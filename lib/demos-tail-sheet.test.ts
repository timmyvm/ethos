import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TailStrip } from "@/components/demos/TailSheet";
import { daySays, tailRun, type TailRun } from "@/components/demos/tail-days";
import { at, stripeOf, weave } from "@/components/demos/tail";
import { dayAt, drawn, lifted, strip, whole } from "@/components/demos/tail-lies";
import { dayWords } from "./log";

/*
 * All of his tail at once (components/demos/TailSheet.tsx): a gold stripe a day, four weeks of
 * them woven into one, a stripe that is only its edge for a day nobody spoke, and the day
 * under a finger.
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
    /* today and the seven days before it, whole, and day 1 */
    expect(opens(false)).toBe(9);
  });
});

describe("where it lies", () => {
  const lengths = [0, 1, 4, 7, 12, 13, 27, 28, 29, 40, 60, 71, 100, 314, 366, 391, 1000];
  const points = (d: string) => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  it("is all on the strip and all on the sheet, however long it is", () => {
    for (const w of [288, 361]) for (const n of lengths) {
      const s = strip(n, w, 156, 120);
      const b = whole(n, w, 420);
      for (const [where, l] of [["strip", s], ["sheet", b]] as const) {
        for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 9))) {
          for (const [x, y] of points(stripeOf(l.shape, i))) {
            expect(x, `${where} ${n} ${w}`).toBeGreaterThan(-2);
            expect(x, `${where} ${n} ${w}`).toBeLessThan(w + 2);
            expect(y, `${where} ${n} ${w}`).toBeGreaterThan(-2);
            expect(y, `${where} ${n} ${w}`).toBeLessThan(l.h + 3);
          }
        }
        /* the end of it too, dark tip and all */
        const end = at(l.shape, n);
        const long = l.shape.way.s.at(-1)!;
        if (where === "strip") expect(end + l.shape.tip * 0.5, `${where} ${n} ${w}`).toBeLessThan(long + 4);
      }
      expect(b.h).toBeLessThanOrEqual(424);
      /* on a very small phone he and it are smaller, and nothing goes over the top of the sheet */
      expect(whole(n, w, 296).h, `${n} short`).toBeLessThanOrEqual(300);
    }
  });
  it("never bends so sharply that its stripes would fold over each other, on a strip as wide as a phone or as a laptop", () => {
    for (const w of [288, 361, 560, 700, 900]) for (const n of [12, 71, 314]) {
      const { way, wide } = strip(n, w, 156, 120).shape;
      for (let i = 1; i < way.pts.length - 1; i++) {
        const [a, b, c] = [way.pts[i - 1], way.pts[i], way.pts[i + 1]];
        const [p, q] = [Math.atan2(b[1] - a[1], b[0] - a[0]), Math.atan2(c[1] - b[1], c[0] - b[0])];
        const turn = Math.abs(Math.atan2(Math.sin(q - p), Math.cos(q - p)));
        const long = (Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1])) / 2;
        /* where it leaves him it is thin, and behind him */
        if (way.s[i] > wide && turn > 0.01) expect(long / turn, `${n} days, ${w} wide, ${Math.round(way.s[i])} along`).toBeGreaterThan(wide * 0.5);
      }
    }
  });
  it("on the strip keeps a day at three across and a band at eighteen, and the oldest go in behind him: thirteen at the most", () => {
    for (const w of [288, 361]) for (const n of lengths.filter((n) => n >= 28)) {
      const { shape } = strip(n, w, 156, 120);
      const say = `${n} days, ${w} wide`;
      expect(shape.band, say).toBeGreaterThanOrEqual(18);
      expect(shape.band, say).toBeLessThanOrEqual(64);
      if (weave(n).at(-1) !== n) expect(shape.stripe, say).toBeGreaterThanOrEqual(3);
      const seen = shape.cuts.length - shape.behind;
      expect(seen, say).toBeGreaterThan(0);
      expect(seen, say).toBeLessThanOrEqual(13);
    }
    expect(strip(71, 361, 156, 120).shape.behind).toBe(0);
    expect(strip(314, 361, 156, 120).shape.behind).toBe(0);
    expect(strip(1000, 361, 156, 120).shape.behind).toBeGreaterThan(20);
  });
  it("finds the day a finger is on, through all twenty eight of four weeks that are one band", () => {
    for (const n of [1, 7, 12, 45, 71, 366]) {
      const { shape } = whole(n, 361, 420);
      for (const i of [0, 13, 27, Math.floor(n / 2), n - 1].filter((i) => i < n)) {
        const all = points(stripeOf(shape, i));
        const [x, y] = [0, 1].map((k) => all.reduce((a, p) => a + p[k], 0) / all.length);
        expect(dayAt(shape, n, x, y), `${n} days, ${i}`).toBe(i);
      }
      expect(dayAt(shape, n, 180, -200)).toBeNull();
    }
  });
  it("brings the day that is chosen up out of it: wide enough to see, six longer at both ends, white in the middle and gold round it", () => {
    for (const [n, i] of [[12, 5], [71, 3], [71, 60], [366, 200]]) {
      const { shape } = whole(n, 361, 420);
      const across = (d: string) => { const all = points(d); return Math.max(...all.flatMap((a) => all.map((b) => Math.hypot(a[0] - b[0], a[1] - b[1])))); };
      const { gold, white } = lifted(shape, i);
      const say = `${n} days, ${i}`;
      expect(gold, say).not.toMatch(/NaN|undefined/);
      expect(across(gold), say).toBeGreaterThan(shape.wide * 0.98 + 10);
      expect(across(white), say).toBeLessThan(across(gold) - 3);
    }
  });
  it("is light enough to be on You, a year of it too", () => {
    for (const n of lengths) expect(drawn(strip(n, 361, 156, 120), n, [], "t").length, String(n)).toBeLessThan(34_000);
  });
  it("draws every day gold, and one nobody spoke as its edge with nothing in it", () => {
    const svg = drawn(strip(6, 361, 156, 120), 6, [2], "t");
    const of = (key: string) => [...svg.matchAll(new RegExp(`data-t="${key}" d="([^"]*)"`, "g"))].at(-1)![1].match(/Z/g)?.length ?? 0;
    expect([of("gold"), of("edge"), of("inside")]).toEqual([6, 1, 1]);
    expect(svg).toMatch(/data-t="inside" d="[^"]+" fill="var\(--ground\)"/);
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
