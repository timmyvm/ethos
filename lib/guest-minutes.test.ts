import { describe, expect, it } from "vitest";
import { GUEST_MAX_BYTES, GUEST_MINUTES, GUEST_TOO_BIG_COPY, minutesOf, minutesVerdict } from "./guest-minutes";

describe("guests' Whisper minutes (#549)", () => {
  it("charges what Whisper heard, a started minute whole, never nothing", () => {
    expect(minutesOf(61)).toBe(2);
    expect(minutesOf(60)).toBe(1);
    expect(minutesOf(0.4)).toBe(1);
    expect(minutesOf(Number.NaN)).toBe(1);
    expect(minutesOf(90 * 60)).toBe(90);
  });

  it("turns a guest away when their day or every guest's is used", () => {
    expect(minutesVerdict(0, 0)).toEqual({ allowed: true, full: null });
    expect(minutesVerdict(GUEST_MINUTES.perGuest, 0)).toEqual({ allowed: false, full: "guest" });
    expect(minutesVerdict(0, GUEST_MINUTES.all)).toEqual({ allowed: false, full: "all" });
  });

  it("bounds a day at a price Timothy can carry, and a take at ten times a real one", () => {
    expect(GUEST_MINUTES.all * 0.006).toBeLessThanOrEqual(1.5);
    expect(GUEST_MAX_BYTES).toBe(4 * 1024 * 1024);
    expect(GUEST_TOO_BIG_COPY).not.toMatch(/—/);
  });
});
