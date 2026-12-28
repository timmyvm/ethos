import { describe, expect, it } from "vitest";
import { isSaying, joinLine } from "./strip-line";

/** One in line, and everything it has been told. */
const one = (now = false) => {
  const told: boolean[] = [];
  return { told, leave: joinLine((mine) => told.push(mine), now), get up() { return told.at(-1) === true; } };
};

describe("the strip over the tabs", () => {
  it("says one thing at a time, and the second waits for the first to go", () => {
    const [a, b, c] = [one(), one(), one()];
    expect([a.up, b.up, c.up]).toEqual([true, false, false]);
    a.leave();
    expect([b.up, c.up]).toEqual([true, false]);
    b.leave();
    expect(c.up).toBe(true);
    c.leave();
    expect(isSaying()).toBe(false);
  });

  it("lets the answer to a press go first, and says what it stood in front of after", () => {
    const news = one();
    const deleted = one(true);
    expect([news.up, deleted.up]).toEqual([false, true]);
    /* deleted another: that is the one they can take back now */
    const another = one(true);
    expect([deleted.up, another.up]).toEqual([false, true]);
    deleted.leave();
    another.leave();
    expect(news.up).toBe(true);
    news.leave();
  });

  it("forgets one that goes while it is waiting, and tells one that has gone nothing", () => {
    const [a, b, c] = [one(), one(), one()];
    b.leave();
    a.leave();
    expect([b.told, c.up]).toEqual([[], true]);
    c.leave();
    expect(c.told).toEqual([true]);
  });
});
