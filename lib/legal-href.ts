import { authHref } from "./use-paywall-return";

/**
 * Privacy and Terms, from an account ask (#446).
 *
 * What an account agrees to can be read before it is made: both asks
 * (/signup, and "Put your name on it" after the first recording) link the
 * two pages in the words Settings uses for them. The link says where it
 * came from, so the page's back is the ask that was left: `from=welcome`
 * for the second, `from=signup` for the first, each with the `next` it was
 * carrying (the recording, or a paywall's return), checked as every `next`
 * is.
 */
type LegalFrom = "signup" | "welcome";

export function legalHref(path: "/privacy" | "/terms", from: LegalFrom, next: string | null = null): string {
  const kept = authHref("signup", next).split("?")[1];
  return `${path}?from=${from}${kept ? `&${kept}` : ""}`;
}
