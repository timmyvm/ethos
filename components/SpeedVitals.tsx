"use client";

import { SpeedInsights } from "@vercel/speed-insights/next";
import { vitalsEvent } from "@/lib/web-analytics";

/**
 * Vercel's Speed Insights with every address cut as Web Analytics cuts
 * it (lib/web-analytics.ts `analyticsUrl`, review R1-4): a vital never
 * carries /signin?email=, a walk still in /auth/callback's address or a
 * sign-in token. A client component because the layout, a server one,
 * cannot hand a function to SpeedInsights.
 */
export function SpeedVitals() {
  return <SpeedInsights beforeSend={vitalsEvent} />;
}
