import { describe, expect, it } from "vitest";
import {
  PERIOD_WORDS,
  PREMIUM_MONTHLY,
  PREMIUM_PLANS,
  PREMIUM_PRODUCT_IDS,
  PREMIUM_WEEKLY,
  PREMIUM_YEARLY,
  isPremiumProduct,
  periodOfIso,
  planPeriodOf,
} from "./premium-plans";

/* Premium's three plans (Timothy, 17 Dec): one list for the phone and the server. */
describe("Premium's three plans", () => {
  it("are yearly, monthly and weekly, in the sheet's order, in the app's bundle", () => {
    expect(PREMIUM_PRODUCT_IDS).toEqual([
      "com.speakethos.app.premium.yearly",
      "com.speakethos.app.premium.monthly",
      "com.speakethos.app.premium.weekly",
    ]);
    expect(PREMIUM_PLANS.map((p) => p.period)).toEqual(["year", "month", "week"]);
    expect([PREMIUM_YEARLY, PREMIUM_MONTHLY, PREMIUM_WEEKLY]).toEqual(PREMIUM_PRODUCT_IDS);
  });

  it("know their own period from the product id; anything else is not Premium", () => {
    expect(planPeriodOf(PREMIUM_YEARLY)).toBe("year");
    expect(planPeriodOf(PREMIUM_MONTHLY)).toBe("month");
    expect(planPeriodOf(PREMIUM_WEEKLY)).toBe("week");
    expect(planPeriodOf("com.speakethos.app.coins")).toBeNull();
    expect(planPeriodOf(null)).toBeNull();
    expect(isPremiumProduct(PREMIUM_WEEKLY)).toBe(true);
    expect(isPremiumProduct("")).toBe(false);
    expect(isPremiumProduct(undefined)).toBe(false);
  });

  it("read StoreKit's ISO period", () => {
    expect(periodOfIso("P1W")).toBe("week");
    expect(periodOfIso("P7D")).toBe("week");
    expect(periodOfIso("P1M")).toBe("month");
    expect(periodOfIso("P1Y")).toBe("year");
    expect(periodOfIso("P12M")).toBe("year");
    expect(periodOfIso("P3M")).toBeNull();
    expect(periodOfIso(null)).toBeNull();
  });

  it("say each period plainly", () => {
    expect(PERIOD_WORDS.year).toEqual({ name: "Yearly", adverb: "yearly", per: "a year", noun: "year" });
    expect(PERIOD_WORDS.week.per).toBe("a week");
    expect(PERIOD_WORDS.month.name).toBe("Monthly");
  });
});
