import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { backAt, clockTime, formatHour, padClock, padHour, useClockLabel, useHourLabel } from "./time-label";

describe("hour labels", () => {
  it("pads the 24 hour form both renders agree on", () => {
    expect(padHour(0)).toBe("00:00");
    expect(padHour(9)).toBe("09:00");
    expect(padHour(21)).toBe("21:00");
  });

  it("says an hour the way the locale does", () => {
    expect(formatHour(21, "en-GB")).toBe("21");
    expect(formatHour(21, "en-US")).toMatch(/^9\s?PM$/i);
    expect(formatHour(9, "en-AU")).toMatch(/^9\s?am$/i);
  });

  it("uses the device's own locale when none is given", () => {
    const device = new Intl.DateTimeFormat(undefined, { hour: "numeric" }).format(new Date(2000, 0, 1, 7));
    expect(formatHour(7)).toBe(device);
  });

  /* The server render is what the client's first render must match
     (#418): before mount the label is the padded form, never the
     device's words. */
  it("renders the padded form on the server", () => {
    function Probe() {
      const hour = useHourLabel();
      return createElement("span", null, hour(21));
    }
    expect(renderToString(createElement(Probe))).toBe("<span>21:00</span>");
  });
});

/*
 * When something comes back (the premium-states plan, S1): a clock time
 * on the device's own clock, said from now. Never "about N hours".
 */
describe("clock times", () => {
  it("says a time the way the locale does", () => {
    expect(clockTime(new Date(2026, 11, 22, 15, 40), "en-AU")).toMatch(/^3:40\spm$/i);
    expect(clockTime(new Date(2026, 11, 22, 9, 5), "en-AU")).toMatch(/^9:05\sam$/i);
    expect(clockTime(new Date(2026, 11, 22, 15, 40), "en-GB")).toBe("15:40");
  });

  it("pads the 24 hour form both renders agree on", () => {
    expect(padClock(new Date(2026, 11, 22, 9, 5))).toBe("09:05");
    expect(padClock(new Date(2026, 11, 22, 15, 40))).toBe("15:40");
    expect(padClock(new Date(2026, 11, 23, 0, 0))).toBe("00:00");
  });

  it("renders the padded form on the server, before mount", () => {
    function Probe() {
      const clock = useClockLabel();
      return createElement("span", null, clock(new Date(2026, 11, 22, 15, 40)));
    }
    expect(renderToString(createElement(Probe))).toBe("<span>15:40</span>");
  });
});

describe("backAt", () => {
  const now = new Date(2026, 11, 22, 15, 0); // a Tuesday, 3 pm
  const au = (d: Date) => clockTime(d, "en-AU");

  it("later today is a time", () => {
    expect(backAt(new Date(2026, 11, 22, 15, 40), now, au)).toMatch(/^at 3:40\spm$/);
  });

  it("the next midnight is midnight", () => {
    expect(backAt(new Date(2026, 11, 23, 0, 0), now, au)).toBe("at midnight");
  });

  it("tomorrow names the day and the time", () => {
    expect(backAt(new Date(2026, 11, 23, 9, 5), now, au)).toMatch(/^tomorrow at 9:05\sam$/);
    expect(backAt(new Date(2026, 11, 23, 0, 30), now, au)).toMatch(/^tomorrow at 12:30\sam$/);
  });

  it("two to six days on names the weekday", () => {
    expect(backAt(new Date(2026, 11, 24, 10, 0), now, au, "en-AU")).toBe("on Thursday");
    expect(backAt(new Date(2026, 11, 28, 10, 0), now, au, "en-AU")).toBe("on Monday");
  });

  it("a week or more names the date", () => {
    expect(backAt(new Date(2026, 11, 30, 10, 0), now, au, "en-AU")).toBe("on 30 December");
  });

  it("never says about N hours", () => {
    for (const h of [1, 5, 11, 30, 70]) {
      expect(backAt(new Date(now.getTime() + h * 3_600_000), now, au, "en-AU")).not.toMatch(/about|hours?/);
    }
  });
});
