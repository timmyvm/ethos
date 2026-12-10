import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AGE_BANDS } from "@/content/portfolio";
import { AGE_FLOOR, AGE_STOP, MIN_AGE } from "@/lib/age-gate";

/**
 * Ethos is for 16 and up (#561). The floor is a row on the age question,
 * never an age band, so it can never reach the onboarding table.
 */
describe("the age floor", () => {
  it("is 16, and its row says so", () => {
    expect(MIN_AGE).toBe(16);
    expect(AGE_FLOOR.label).toBe("Under 16");
  });

  it("is never a band, so nothing under 16 is stored", () => {
    expect(AGE_BANDS.map((b) => b.id)).not.toContain(AGE_FLOOR.id);
    const sql = readFileSync("supabase/migrations/0009_onboarding.sql", "utf8");
    expect(sql).not.toContain(`'${AGE_FLOOR.id}'`);
  });

  it("starts the bands at 16", () => {
    expect(AGE_BANDS[0].label).toBe("16 or 17");
  });

  it("stops kindly, in the house's rules", () => {
    expect(AGE_STOP.title).not.toMatch(/[.!]$/);
    for (const line of Object.values(AGE_STOP)) {
      expect(line).not.toMatch(/[–—]/);
      expect(line.toLowerCase()).not.toMatch(/\b(gym|workout|drill|reps?|training)\b|confiden/);
    }
  });

  it("is the age the legal pages state", () => {
    const terms = readFileSync("app/(marketing)/terms/page.tsx", "utf8");
    const privacy = readFileSync("app/(marketing)/privacy/page.tsx", "utf8");
    expect(terms).toContain(`${MIN_AGE} or older`);
    expect(privacy).toContain(`${MIN_AGE} and over`);
  });
});
