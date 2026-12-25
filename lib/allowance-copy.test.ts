import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CAPPED_REASON, SCORED_BACK, SCORED_BENEFIT, SEE_PREMIUM } from "./allowance-copy";
import { DAILY_GRANT, meter, type MeterState } from "./metering";
import { webGives } from "./paywall-gives";
import { SINCE_LINE } from "./since-day-one";

/*
 * #514, Timothy 19 Nov: "a free account gets a score 3 times a day
 * max", then "Nah give them a few recordings yo". Every line that states
 * the free allowance says the meter's own number.
 */
describe("the free allowance in words (#514)", () => {
  it("says 3 scored recordings a day, from the meter's own number", () => {
    expect(DAILY_GRANT).toBe(3);
    expect(CAPPED_REASON).toBe("3 scored recordings a day free");
    expect(SCORED_BENEFIT).toBe("Every recording scored");
  });

  it("says the score is back at midnight, which the meter keeps: the device's new day tops a spent day back up to 3", () => {
    expect(SCORED_BACK).toBe("More at midnight.");
    const spent: MeterState = { balance: 0, accruedOn: "2026-11-19", usedAt: "2026-11-19T10:00:00.000Z" };
    expect(meter({ state: spent, now: new Date(2026, 10, 19, 23, 59), premium: false }).allowed).toBe(false);
    expect(meter({ state: spent, now: new Date(2026, 10, 20, 0, 0), premium: false })).toMatchObject({ allowed: true, remaining: DAILY_GRANT - 1 });
  });

  it("retires the lines that said tomorrow and the door that said go Premium", () => {
    const src = readFileSync("lib/allowance-copy.ts", "utf8");
    expect(src).not.toMatch(/back tomorrow|or go Premium/);
    expect(SEE_PREMIUM).toBe("See Premium");
  });

  it("follows the copy rules: no dash, no rep, no full stop on a door", () => {
    for (const s of [SCORED_BENEFIT, CAPPED_REASON, SCORED_BACK, SEE_PREMIUM]) {
      expect(s).not.toMatch(/[—–]/);
      expect(s).not.toMatch(/\breps?\b/i);
      expect(s).not.toMatch(/\b(judged|analys[ie]s)\b/i);
      expect(s).not.toMatch(/confidence/i);
    }
    expect(SEE_PREMIUM).not.toMatch(/\.$/);
  });
});

describe("no surface states the old one-a-day rule", () => {
  const SURFACES = [
    "components/Paywall.tsx",
    "components/RepResult.tsx",
    "components/you/PlanPlace.tsx",
    "components/premium/FreePlan.tsx",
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
    expect(webGives(true).three[0]).toMatchObject({ name: "Every recording scored", more: `Free plan: ${DAILY_GRANT} a day` });
    expect(readFileSync("components/premium/WebSheet.tsx", "utf8")).toMatch(/webGives\(videoOffered\(false\), first\)/);
    /* and the free plan's own page says it from the same number */
    expect(readFileSync("components/premium/FreePlan.tsx", "utf8")).toMatch(/\{ n: DAILY_GRANT, what: "numbers a day"/);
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
    expect(moment).toContain("{SINCE_LINE}");
    expect(SINCE_LINE).toBe("Premium opens every day in between.");
  });
});
