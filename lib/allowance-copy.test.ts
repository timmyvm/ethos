import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CAPPED_PAST,
  CAPPED_REASON,
  CAPPED_SHEET,
  PRO_MOMENT_LINE,
  SCORED_BACK,
  SCORED_BENEFIT,
  SEE_PREMIUM,
  nextRound,
  scoredLeftToday,
  scoredToday,
} from "./allowance-copy";
import { DAILY_GRANT, meter, type MeterState } from "./metering";
import { webGives } from "./paywall-gives";

/*
 * #514, Timothy 19 Nov: "a free account gets a score 3 times a day
 * max", then "Nah give them a few recordings yo". Every line that states
 * the free allowance says the meter's own number.
 */
describe("the free allowance in words (#514)", () => {
  it("says 3 scored recordings a day, from the meter's own number", () => {
    expect(DAILY_GRANT).toBe(3);
    expect(CAPPED_REASON).toBe("3 scored recordings a day free");
    expect(PRO_MOMENT_LINE.replace(/\u00a0/g, " ")).toBe("Free shows day 1 and the last 7 days, and scores 3 recordings a day. Premium opens all of it.");
    // "a day" never breaks at "a" (the 390 shot ended a line on it).
    expect(PRO_MOMENT_LINE).toContain("a\u00a0day.");
    expect(SCORED_BENEFIT).toBe("Every recording scored");
  });

  it("says the score is back at midnight, which the meter keeps: the device's new day tops a spent day back up to 3", () => {
    expect(SCORED_BACK).toBe("More at midnight.");
    expect(CAPPED_SHEET).toBe("The Ethos number and my read of it are back at midnight. This one still counts for today.");
    const spent: MeterState = { balance: 0, accruedOn: "2026-11-19", usedAt: "2026-11-19T10:00:00.000Z" };
    expect(meter({ state: spent, now: new Date(2026, 10, 19, 23, 59), premium: false }).allowed).toBe(false);
    expect(meter({ state: spent, now: new Date(2026, 10, 20, 0, 0), premium: false })).toMatchObject({ allowed: true, remaining: DAILY_GRANT - 1 });
  });

  /* S1, the allowance meter: Undertone's "2 of 2 sessions used", one pattern under Record and on the capped glance. */
  it("counts the day's scored recordings used, out of DAILY_GRANT", () => {
    expect(scoredToday(1)).toBe("1 of 3 scored today");
    expect(scoredToday(2)).toBe("2 of 3 scored today");
    expect(scoredToday(3)).toBe("3 of 3 scored today");
    // Never past the grant, never negative.
    expect(scoredToday(5)).toBe(`${DAILY_GRANT} of ${DAILY_GRANT} scored today`);
    expect(scoredToday(-1)).toBe("0 of 3 scored today");
    const src = readFileSync("lib/allowance-copy.ts", "utf8");
    expect(src).toMatch(/`\$\{n\} of \$\{DAILY_GRANT\} scored today`/);
  });

  it("says when Hostile's next round opens, naming no day for a 24-hour window", () => {
    expect(nextRound("tomorrow at 4:12 pm")).toBe("Next round tomorrow at 4:12 pm");
    expect(nextRound("at 9:05 am")).toBe("Next round at 9:05 am");
  });

  it("says a capped take from an earlier day in the meter's words, in the past", () => {
    expect(CAPPED_PAST).toBe("3 of 3 scored that day, so this one has no Ethos number.");
    expect(readFileSync("lib/allowance-copy.ts", "utf8")).toMatch(/CAPPED_PAST = `\$\{DAILY_GRANT\} of \$\{DAILY_GRANT\} scored that day/);
  });

  it("retires the lines that said tomorrow and the door that said go Premium", () => {
    const src = readFileSync("lib/allowance-copy.ts", "utf8");
    expect(src).not.toMatch(/export const (SCORED_USED|CAPPED_LINE|CAPPED_DOOR)\b/);
    expect(src).not.toMatch(/back tomorrow|or go Premium/);
    expect(SEE_PREMIUM).toBe("See Premium");
  });

  it("counts down to none at the top of the recorder, never past either end", () => {
    expect([0, 1, 2, 3, 7, -1].map(scoredLeftToday)).toEqual(["3 scored left today", "2 scored left today", "1 scored left today", "None scored left today", "None scored left today", "3 scored left today"]);
  });

  it("follows the copy rules: no dash, no rep, no full stop on a door", () => {
    for (const s of [SCORED_BENEFIT, CAPPED_REASON, SCORED_BACK, CAPPED_PAST, CAPPED_SHEET, PRO_MOMENT_LINE, scoredToday(2), SEE_PREMIUM]) {
      expect(s).not.toMatch(/[—–]/);
      expect(s).not.toMatch(/\breps?\b/i);
      expect(s).not.toMatch(/\b(judged|analys[ie]s)\b/i);
      expect(s).not.toMatch(/confidence/i);
    }
    expect(SEE_PREMIUM).not.toMatch(/\.$/);
    expect(scoredToday(1)).not.toMatch(/\.$/);
  });
});

describe("no surface states the old one-a-day rule", () => {
  const SURFACES = [
    "components/Paywall.tsx",
    "components/RepResult.tsx",
    "components/premium/PremiumHave.tsx",
    "app/rep/page.tsx",
    "app/page.tsx",
    "app/you/page.tsx",
    "app/shop/page.tsx",
    "app/settings/plan/page.tsx",
    "app/welcome/page.tsx",
    "app/(marketing)/about/page.tsx",
    "app/(marketing)/terms/page.tsx",
    "lib/onboarding.ts",
    "lib/plan-view.ts",
    "lib/wait.ts",
  ];
  it.each(SURFACES)("%s", (path) => {
    const src = readFileSync(path, "utf8");
    expect(src).not.toMatch(/free: 1 a day/);
    expect(src).not.toMatch(/1 a day free/);
    expect(src).not.toMatch(/reads one recording a day/);
    expect(src).not.toMatch(/Measured, not judged/);
    expect(src).not.toMatch(/Premium reads every recording/);
  });

  it("the paywall's first benefit is built from the meter's number", () => {
    expect(webGives(true)[0]).toMatchObject({ name: "Every recording scored", more: `Free plan: ${DAILY_GRANT} a day` });
    expect(readFileSync("components/premium/WebSheet.tsx", "utf8")).toMatch(/webGives\(videoOffered\(false\), first\)/);
  });
});

/*
 * The reel's build 4 (26 Nov): free keeps every recording, so Since day
 * one never offers to "keep" anything. Its key is Settings' own "See
 * Premium", and the sheet opens on its own headline.
 */
describe("Since day one's keys (components/result/Asks.tsx SinceDayOne)", () => {
  const src = readFileSync("components/result/Asks.tsx", "utf8");
  const start = src.indexOf("export function SinceDayOne(");
  const moment = src.slice(start, src.indexOf("\n}\n", start));

  it("reads See Premium over Not now, and nothing in it says Keep", () => {
    expect(start).toBeGreaterThan(0);
    expect(moment).toMatch(/<Key tone="royal" onClick=\{\(\) => setSheet\(true\)\}>See Premium<\/Key>/);
    expect(moment).toMatch(/<Key tone="quiet" busy=\{busy\} onClick=\{onSkip\}>Not now<\/Key>/);
    expect(moment.indexOf("See Premium")).toBeLessThan(moment.indexOf("Not now"));
    expect(moment).not.toMatch(/Keep/);
  });

  it("opens the paywall on its own headline, with the day as the reason", () => {
    expect(moment).not.toMatch(/headline=/);
    expect(moment).toContain("reason={`Day ${days} of speaking`}");
    expect(moment).toContain("{PRO_MOMENT_LINE}");
  });
});
