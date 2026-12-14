/**
 * The server's half of the AI consent (lib/ai-consent.ts; plan C4): the
 * four routes that reach OpenAI or Anthropic (/api/analyze, /api/hostile,
 * /api/say, /api/words) answer 428 to a caller without the current
 * version, after the sign-in check and before any limiter slot, Whisper
 * or Claude.
 *
 * A session's yes is read from the account's record as GoTrue holds it
 * now (`user_metadata.ai_consent`), which the route's own sign-in check
 * already fetched (lib/db.ts resolveAuthHeader carries it as `metadata`),
 * so no second round trip is made. Never from the token's claims: a
 * token is a snapshot from when it was minted, and one minted before a
 * Withdraw on another device would carry the old yes until it expired
 * (review fix, security F1). A caller with no session carries this
 * device's yes in a header (`x-ethos-ai-consent`), which counts only
 * then: a session's own record always decides, so Withdraw holds.
 *
 * Local mode (no Supabase service key: a developer's machine, and the
 * fixture builds every check script runs against) has no accounts to
 * hold a yes, and asks for none, as it stores nothing.
 */

import "server-only";
import { NextResponse } from "next/server";
import {
  AI_CONSENT_COPY,
  AI_CONSENT_HEADER,
  AI_CONSENT_STATUS,
  AI_CONSENT_VERSION,
  hasAiConsent,
} from "./ai-consent";

/** The routes ask for the yes wherever accounts exist (supabaseAdmin's own condition, lib/db.ts). */
export function aiConsentEnforced(): boolean {
  return !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.SUPABASE_SERVICE_ROLE_KEY;
}

/** The caller as the route's sign-in check resolved it (lib/db.ts AuthedUser). */
export interface ConsentCaller {
  id: string;
  /** GoTrue's current `user_metadata`; missing reads as no yes. */
  metadata?: Record<string, unknown> | null;
}

/**
 * Whether this caller has said yes to the current version: the account's
 * current record when there is a session, this device's header when
 * there is none.
 */
export function aiConsentGiven(req: Request, user: ConsentCaller | null): boolean {
  if (user) return hasAiConsent(user.metadata);
  return req.headers.get(AI_CONSENT_HEADER) === String(AI_CONSENT_VERSION);
}

/**
 * The 428 a route answers before anything reaches an AI service, or null
 * to carry on. Its `error` is a sentence, because Hostile and Say it
 * better show a route's error as it comes; `aiConsent: true` is what the
 * page keys on (lib/ai-consent.ts isAiConsentRefusal).
 */
export function aiConsentRefusal(
  req: Request,
  user: ConsentCaller | null,
  route: "analyze" | "hostile" | "say" | "words"
): NextResponse | null {
  if (!aiConsentEnforced() || aiConsentGiven(req, user)) return null;
  /* One line per refusal, nothing personal in it: how often the yes is missing, and where. */
  console.info(JSON.stringify({ evt: "ai_consent.refused", route, session: user !== null }));
  return NextResponse.json(
    { error: AI_CONSENT_COPY.refused, aiConsent: true, version: AI_CONSENT_VERSION },
    { status: AI_CONSENT_STATUS, headers: { "Cache-Control": "no-store" } }
  );
}
