import { beforeEach, describe, expect, it } from "vitest";
import { forgetTries, triedAgain, tryOnce } from "./again";

describe("trying the same thing again", () => {
  beforeEach(forgetTries);
  it("is counted by what it was, however often the line that counted it is drawn afresh", () => {
    expect(triedAgain("Your Log")).toBe(0);
    expect(tryOnce("Your Log")).toBe(1);
    expect(triedAgain("Your Log")).toBe(1);
    expect(triedAgain("Your plan")).toBe(0);
    expect(tryOnce("Your Log")).toBe(2);
  });
  it("starts again once they have left the page, and after a good while on it", () => {
    tryOnce("Your Log", 1_000);
    expect(triedAgain("Your Log", 100_000)).toBe(1);
    expect(triedAgain("Your Log", 1_000 + 120_000)).toBe(0);
    tryOnce("Your Log");
    forgetTries();
    expect(triedAgain("Your Log")).toBe(0);
  });
});
