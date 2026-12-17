/**
 * Ethos Premium's three App Store plans (App Store Connect, the "Premium"
 * subscription group; Timothy's call of 17 Dec 2026, which replaces
 * DECISIONS #764's D2 "no yearly"). One list, shared by the phone
 * (lib/native-store.ts: what the sheet asks StoreKit for, what a Restore
 * sends on) and the server (lib/apple-plan.ts `APPLE_PRODUCTS`: what a
 * verify, a notification and the entitlement accept), so the three can
 * never disagree.
 *
 * Pure: no key, no network, no `server-only`. Prices are never here:
 * the phone says StoreKit's, in the shopper's storefront, and the server
 * says none. A plan's period is its product id's, which is all the
 * server and the plan surfaces need to say "a year" where a year is true.
 *
 * Order is the sheet's: Yearly first (selected on open), then Monthly,
 * then Weekly. All three are in one group, so StoreKit gives an Apple
 * Account one introductory offer across them, ever.
 */

export type PlanPeriod = "week" | "month" | "year";

export interface PremiumPlan {
  id: string;
  period: PlanPeriod;
}

export const PREMIUM_YEARLY = "com.speakethos.app.premium.yearly";
/** The plan 1.0.0 was built on; v1's sheet sells only this one. */
export const PREMIUM_MONTHLY = "com.speakethos.app.premium.monthly";
export const PREMIUM_WEEKLY = "com.speakethos.app.premium.weekly";

export const PREMIUM_PLANS: readonly PremiumPlan[] = [
  { id: PREMIUM_YEARLY, period: "year" },
  { id: PREMIUM_MONTHLY, period: "month" },
  { id: PREMIUM_WEEKLY, period: "week" },
];

/** Every Premium product id, in the sheet's order. */
export const PREMIUM_PRODUCT_IDS: readonly string[] = PREMIUM_PLANS.map((p) => p.id);

/** Whether `id` is one of Premium's products. */
export function isPremiumProduct(id: string | null | undefined): boolean {
  return typeof id === "string" && PREMIUM_PRODUCT_IDS.includes(id);
}

/** The plan's period from its product id, or null for an id that isn't Premium's. */
export function planPeriodOf(productId: string | null | undefined): PlanPeriod | null {
  return PREMIUM_PLANS.find((p) => p.id === productId)?.period ?? null;
}

/** A period from StoreKit's ISO 8601 ("P1W", "P1M", "P1Y"; "P7D" is a week, "P12M" a year), or null. */
export function periodOfIso(iso: string | null | undefined): PlanPeriod | null {
  switch (iso) {
    case "P1W":
    case "P7D":
      return "week";
    case "P1M":
      return "month";
    case "P1Y":
    case "P12M":
      return "year";
    default:
      return null;
  }
}

/** How each period is said: the plan's name, its adverb ("renews yearly"), "a year" after a price, and the bare noun. */
export const PERIOD_WORDS: Record<PlanPeriod, { name: string; adverb: string; per: string; noun: string }> = {
  week: { name: "Weekly", adverb: "weekly", per: "a week", noun: "week" },
  month: { name: "Monthly", adverb: "monthly", per: "a month", noun: "month" },
  year: { name: "Yearly", adverb: "yearly", per: "a year", noun: "year" },
};
