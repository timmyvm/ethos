import { describe, expect, it } from "vitest";
import { GAMES, gameById, levelCapS, type LevelN } from "./games";
import { doorIn, faceDown, fallen, FRAME, glassIn, GREEN_S, halfAt, handAt, heapAt, levelOf, NEARLY_S, OUT_TALL, panelIn, SAND_S, TURN_S } from "./game-sets";
import { INTERVIEW_WINDOW } from "./round";

/** every room there is: how wide the page, and how much of it the words leave */
const ROOMS = [[320, 108], [320, 151], [375, 172], [375, 210], [393, 200], [393, 252], [430, 330], [500, 420]] as const;
const LEVELS: LevelN[] = [1, 2, 3];
const rush = gameById("rush")!;

describe("the sand in Speed rush is the time", () => {
  it("has run out when the clock has, at every level, and not a second before", () => {
    for (const n of LEVELS) {
      const cap = levelCapS(rush, n);
      expect(fallen(cap, cap), `level ${n}`).toBe(1);
      expect(fallen(cap, cap - 1)).toBeLessThan(1);
      expect(levelOf(1 - fallen(cap, cap))).toBe(0);
    }
  });

  it("begins with as much in the top as there is time, and the rest is down with him already", () => {
    expect(SAND_S).toBe(45);
    expect(LEVELS.map((n) => Math.round((1 - fallen(levelCapS(rush, n), 0)) * SAND_S))).toEqual([45, 30, 20]);
  });

  it("goes by volume: slowly at first, and then fast at the neck", () => {
    const at = Array.from({ length: 46 }, (_, s) => levelOf(1 - s / 45));
    for (let s = 1; s < at.length; s++) expect(at[s], `second ${s}`).toBeLessThan(at[s - 1]);
    const sinks = (from: number) => at[from] - at[from + 5];
    expect(sinks(40)).toBeGreaterThan(sinks(0) * 2);
    /* half of what is left is half of it by volume, and not by height */
    const under = (t: number) => { let v = 0; for (let i = 0; i < 400; i++) v += halfAt(((i + 0.5) / 400) * t, 84) ** 2 * t; return v; };
    expect(under(levelOf(0.5)) / under(levelOf(1))).toBeCloseTo(0.5, 1);
  });

  it("is over his feet at a fifth, his belly at two fifths and his chin at two thirds, and his eyes are clear of it when he opens them", () => {
    const [feet, belly, chin, eyes] = [26, 92, 158, 235].map((y) => y / 414);
    expect(heapAt(0)).toBeLessThan(0);
    expect(heapAt(0.2)).toBeGreaterThan(feet);
    expect(heapAt(0.4)).toBeGreaterThan(belly);
    expect(heapAt(2 / 3)).toBeGreaterThanOrEqual(chin);
    expect(heapAt(40 / 45)).toBeLessThan(eyes);
    /* and all that is out of it at the end is the tips of his ears */
    expect(heapAt(1)).toBeGreaterThan(0.9);
    expect(heapAt(1)).toBeLessThan(1);
    for (let f = 0; f < 1; f += 0.01) expect(heapAt(f + 0.01), String(f)).toBeGreaterThan(heapAt(f));
  });
});

describe("the clock in Interview", () => {
  it("goes round once in the longest a round runs, and is green for the seconds that win it", () => {
    expect(TURN_S).toBe(90);
    expect(GREEN_S).toBe(INTERVIEW_WINDOW[0]);
    expect([0, 45, GREEN_S, TURN_S].map(handAt)).toEqual([0, 180, 240, 360]);
    expect(NEARLY_S).toBe(80);
  });

  it("keeps the question on the table where the level says so", () => {
    expect(LEVELS.map((n) => faceDown("interview", n))).toEqual([false, true, true]);
    for (const g of GAMES.filter((g) => g.id !== "interview")) for (const n of LEVELS) expect(faceDown(g.id, n)).toBe(false);
  });
});

describe("what stands in a room fits it", () => {
  it.each(ROOMS)("%i wide and %i tall", (w, h) => {
    const door = doorIn(w, h);
    expect(door.h + FRAME).toBeLessThanOrEqual(h);
    expect(door.x + door.w + FRAME + 23).toBe(w);
    /* the clock is beside it: four figures and a colon, 2.4 of its size wide */
    expect(14 + door.clock * 2.4).toBeLessThan(door.x - FRAME);
    /* out of it he is never in his own words, however many lines they take */
    for (const free of [0, 20, 54]) expect(doorIn(w, h, free).out * OUT_TALL).toBeLessThanOrEqual(Math.max(h + free - 5, 96 * OUT_TALL));
    /* he looks past the edge of it, so it is well open and never edge on */
    expect(door.ajar).toBeGreaterThan(50);
    expect(door.ajar).toBeLessThan(75);

    const glass = glassIn(w, h);
    expect(glass.up + glass.low + glass.plate * (glass.up ? 2 : 1)).toBeLessThanOrEqual(h);
    expect(glass.cx + glass.wide / 2).toBeLessThanOrEqual(w - 16);
    expect(14 + glass.num * 1.36).toBeLessThan(glass.cx - glass.wide / 2);
    /* his ears are inside it: as high as they are it is wider than they are apart */
    const tips = glass.low - glass.him * (414 / 420);
    expect(tips).toBeGreaterThan(0);
    expect(halfAt((tips + 6) / glass.low, glass.r)).toBeGreaterThan(glass.him * 0.3);

    const panel = panelIn(w, h);
    expect(panel.clock.y - panel.clock.r).toBeGreaterThanOrEqual(0);
    expect(panel.clock.x + panel.clock.r).toBeLessThanOrEqual(w - 16);
    /* the clock and he are the last to go, and are clear of each other */
    expect(panel.him).toBeGreaterThan(90);
    if (!panel.people) expect(panel.cx + panel.him / 2).toBeLessThan(panel.clock.x - panel.clock.r + 6);
    /* and with the two people there it hangs clear of the head under it */
    else expect(panel.clock.y + panel.clock.r).toBeLessThanOrEqual(h - 160 * panel.size - 8);
  });
});
