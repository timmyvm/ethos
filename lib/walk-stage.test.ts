import { describe, expect, it } from "vitest";
import { BIG, FEET, stageOf, type Room } from "./walk-stage";

/*
 * Where he and his words go on a walk (the first run, a skill), on every phone
 * there is: what a browser would otherwise have to be opened at forty sizes to see.
 */

/** A phone with one key at the foot of it, or that and a quiet one under it. `notch`: what it keeps for itself, over and under. */
function phone(w: number, tall: number, notch = tall >= 780, two = false): Room {
  const shelf = 2 + 12 + 48 + (two ? 56 : 0) + 16 + (notch ? 34 : 0);
  const foot = tall - (notch ? 59 : 0) - 52;
  const h = foot - shelf;
  return { w, h, key: [w / 2, h + 14], foot };
}
const PHONES = [[280, 653], [320, 480], [320, 568], [360, 640], [360, 740], [375, 553], [375, 667], [390, 844], [393, 852], [430, 932], [440, 956]] as const;
/** his line in so many rows, as tall as the kit sets them at that width */
const rows = (n: number, w: number, big = false) => n * 1.25 * (big ? Math.min(26, 0.066 * w) : Math.min(24, 0.062 * w));

describe("leaning on an answer", () => {
  it("never lies over his words: three rows fit over it as it is, and a fourth or a fifth moves it down", () => {
    for (const [w, tall] of PHONES) for (const n of [1, 2, 3, 4, 5]) {
      const room = phone(w, tall);
      const { words } = stageOf(room, "corner", 0);
      const said = words + rows(n, w);
      const { edge, him } = stageOf(room, "corner", said);
      expect(edge - said, `${n} rows at ${w}x${tall}`).toBeGreaterThanOrEqual(8);
      const base = stageOf(room, "corner", 0).edge;
      if (said + 8 <= base) expect(edge, `${n} rows at ${w}x${tall}`).toBe(base);
      /* and he leans on it wherever it is: as much of him over it, and the rest of him behind it */
      const bust = edge - him.y;
      expect(bust / (him.size * FEET)).toBeGreaterThan(0.75);
      expect(bust / (him.size * FEET)).toBeLessThan(0.85);
    }
  });
  it("his tail ends where the answers do", () => {
    for (const [w, tall] of PHONES) { const { him } = stageOf(phone(w, tall), "corner", 0); expect(him.x + him.size).toBe(w - 16); }
  });
});

describe("standing on the key", () => {
  it("his feet are on its top edge, over the middle of it, and he is clear of his own words", () => {
    for (const [w, tall] of PHONES) for (const said of [60, 120, 200, 260]) {
      const room = phone(w, tall);
      const { him } = stageOf(room, "key", said);
      expect(him.y + him.size * FEET).toBeCloseTo(room.key[1], 6);
      expect(him.x + him.size / 2).toBeCloseTo(room.key[0], 6);
      if (him.shown) expect(him.y - said, `${said} at ${w}x${tall}`).toBeGreaterThanOrEqual(24 - 1e-6);
    }
  });
  it("is as big as there is room for, and never drawn bigger than he is laid out", () => {
    expect(stageOf(phone(393, 852), "key", 85).him.size).toBe(BIG);
    for (const [w, tall] of PHONES) { const { size } = stageOf(phone(w, tall), "key", 20 + rows(2, w, true)).him; expect(size, `${w}x${tall}`).toBeLessThanOrEqual(BIG); expect(size, `${w}x${tall}`).toBeGreaterThan(Math.min(0.55 * w, BIG) - 1); }
  });
  it("leaves the smallest phone to the words when they take all of it", () => {
    expect(stageOf(phone(320, 480), "key", 330).him.shown).toBe(false);
  });
});

it("his words start at one height, whatever is on the screen and however many keys are under it", () => {
  for (const [w, tall] of PHONES) {
    const at = [false, true].flatMap((two) => (["corner", "key"] as const).map((place) => stageOf(phone(w, tall, undefined, two), place, 0).words));
    expect(new Set(at).size, `${w}x${tall}`).toBe(1);
  }
});
