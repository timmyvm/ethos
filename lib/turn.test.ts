import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { EASE_OUT_CUBIC, TURN } from "./motion";
import { glanceCues } from "./sound-recipes";
import { turnCross, turnShown } from "./turn";

const css = readFileSync(path.resolve(__dirname, "../app/globals.css"), "utf8");
const token = (name: string) => new RegExp(`--${name}:\\s*([^;]+);`).exec(css)?.[1].trim();

describe("the turn (#537)", () => {
  it("counts from 0 to the final number in TURN.ms, never past it", () => {
    expect(turnShown(0, 684)).toBe(0);
    expect(turnShown(TURN.ms, 684)).toBe(684);
    let last = 0;
    for (let ms = 0; ms <= TURN.ms; ms += 10) {
      const shown = turnShown(ms, 684);
      expect(shown).toBeGreaterThanOrEqual(last);
      expect(shown).toBeLessThanOrEqual(684);
      last = shown;
    }
  });

  it("runs one curve for every take, shaped by the final number alone", () => {
    for (const ms of [100, 300, 600]) {
      expect(turnShown(ms, 500) / 500).toBeCloseTo(turnShown(ms, 900) / 900, 10);
    }
  });

  it("crosses your line where the shown number reaches it", () => {
    const at = turnCross(684, 662)!;
    expect(turnShown(at - 1, 684)).toBeLessThan(662);
    expect(turnShown(at + 1, 684)).toBeGreaterThanOrEqual(662);
  });

  it("is silent at or under the line, and with no line", () => {
    expect(turnCross(662, 662)).toBeNull();
    expect(turnCross(640, 662)).toBeNull();
    expect(turnCross(684, null)).toBeNull();
    expect(turnCross(null, 662)).toBeNull();
  });

  it("plays one note at the crossing, on the glance's clock", () => {
    const clock = { landAfter: 900, starStep: 120, starMs: 300, reduced: false };
    const crossed = glanceCues({ stars: 2 }, { ...clock, crossAt: 700 });
    expect(crossed.filter((c) => c.sound === "line")).toEqual([{ sound: "line", atMs: 700, slot: "line" }]);
    expect(glanceCues({ stars: 2 }, clock).some((c) => c.sound === "line")).toBe(false);
  });

  it("mirrors its length and curve in CSS, the track's fill on the digits' curve", () => {
    expect(token("duration-turn")).toBe(`${TURN.ms}ms`);
    expect(token("ease-turn")).toBe(EASE_OUT_CUBIC);
  });
});
