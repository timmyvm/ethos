import { describe, expect, it } from "vitest";
import * as path from "./path";

/*
 * #494, the morning tour: the road's units were Title Case ("Filler
 * Elimination", "Pace Control") where every other name in the app is
 * sentence case ("Speed rush", "Your words", "Weekly boss"). The names
 * are display strings; the units keep their ids.
 */
describe("the road's names", () => {
  const sentence = (name: string) => name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();

  it("names every unit and every lesson's unit in sentence case", () => {
    for (const u of path.UNITS) expect(u.name, u.id).toBe(sentence(u.name));
    for (const u of path.UNITS) for (const l of u.lessons) expect(l.unit, l.id).toBe(sentence(l.unit));
  });

  it("keeps the ids, and every unit still holds its lessons", () => {
    expect(path.UNITS.map((u) => u.id)).toEqual(["filler", "pace", "pause", "boss", "structure", "compression", "fire"]);
    for (const u of path.UNITS) {
      expect(u.lessons.length, u.id).toBeGreaterThan(0);
      for (const l of u.lessons) expect(l.unit, l.id).toBe(u.name);
    }
  });

  it("calls the boss's unit by the boss's one name", () => {
    expect(path.UNITS.find((u) => u.boss)?.name).toBe("Weekly boss");
  });
});
