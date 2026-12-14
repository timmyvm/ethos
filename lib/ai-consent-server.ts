/**
 * The server's half of the AI consent (lib/ai-consent.ts; plan C4): the
 * four routes that reach OpenAI or Anthropic (/api/analyze, /api/hostile,
 * /api/say, /api/words) answer 428 to a caller without the current
 * version, after the sign-in check and before any limiter slot, Whisper
 * or Claude.
 *
 * A session's yes is read from the bearer token's own claims
 * (`user_metadata.ai_consent`), after the route has had that same token
 * verified by GoTrue (lib/db.ts resolveAuthHeader), so lib/db.ts is not
 * touched and no second round trip is made. The token is a snapshot:
 * Agree and Withdraw refresh the session, and a send that meets a 428
 * while the page holds a yes refreshes once and sends again
 * (lib/rep-outbox.ts). A caller with no session carries this device's
 * yes in a header (`x-ethos-ai-consent`), which counts only then: a
 * session's own record always decides, so Withdraw holds.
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

/**
 * The claims of a bearer token, read without checking its signature.
 * Trusted only for a token the route has just had verified for the same
 * subject (`expect`): anything else is null.
 */
export function verifiedClaims(header: string | null, expect: string): Record<string, unknown> | null {
  if (!header?.startsWith("Bearer ")) return null;
  const parts = header.slice(7).split(".");
  if (parts.length !== 3 || parts[1].length === 0 || parts[1].length > 16384) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as unknown;
    if (!payload || typeof payload !== "object") return null;
    const claims = payload as Record<string, unknown>;
    return claims.sub === expect ? claims : null;
  } catch {
    return null;
  }
}

/**
 * Whether this caller has said yes to the current version: the session's
 * record when there is a session (`user`, already verified), this
 * device's header when there is none.
 */
export function aiConsentGiven(req: Request, user: { id: string } | null): boolean {
  if (user) {
    const claims = verifiedClaims(req.headers.get("authorization"), user.id);
    return hasAiConsent(claims?.user_metadata);
  }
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
  user: { id: string } | null,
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
