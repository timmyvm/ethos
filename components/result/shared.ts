/** What the recorder (app/rep/page.tsx) and its results (ResultFlow.tsx) both read. */

import { safeNextPath } from "@/lib/use-paywall-return";

/** Where the mic went before Stop (#412): seconds into the take, and whether the page was left. */
export interface MicLost {
  at: number;
  why: "hidden" | "mic";
}

/**
 * A `back` that is a path on this app and nothing else. Anything with a
 * scheme, a host, or a second slash at the front is dropped: a redirect
 * target taken from a query string is the oldest hole there is.
 */
export function safeBack(raw: string | null): string | null {
  // The one check every return path goes through: "/\\host" and a tab
  // before a second slash both read as another site in a browser, and
  // the two-line test that stood here let them by (security audit, 11 Nov).
  return safeNextPath(raw);
}
