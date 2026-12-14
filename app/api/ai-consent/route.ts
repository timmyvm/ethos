/**
 * GET /api/ai-consent: whether the four AI routes would refuse this
 * caller for want of the yes (lib/ai-consent-server.ts), asked by the
 * gate on Hostile Q&A, Say it better's test and Upload before it shows
 * the sheet (components/AiConsentGate.tsx). The same check the routes
 * run, on the same token, so the sheet shows exactly when a round would
 * be refused. `{ required, consent }`: required is false where no account
 * can hold a yes (local mode).
 *
 * Reads only: nothing is stored, no model is asked, no limiter slot is
 * spent. A token GoTrue cannot verify right now answers 503, and the gate
 * shows nothing (the routes still guard).
 */
import { NextRequest, NextResponse } from "next/server";
import { resolveAuthHeader } from "@/lib/db";
import { aiConsentEnforced, aiConsentGiven } from "@/lib/ai-consent-server";
import { AI_CONSENT_VERSION } from "@/lib/ai-consent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(req: NextRequest) {
  if (!aiConsentEnforced()) {
    return NextResponse.json({ required: false, consent: true, version: AI_CONSENT_VERSION }, { headers: NO_STORE });
  }
  const auth = await resolveAuthHeader(req.headers.get("authorization")).catch(
    () => ({ kind: "unavailable" }) as const
  );
  if (auth.kind === "unavailable" || auth.kind === "rejected") {
    return NextResponse.json({ error: "Try again." }, { status: auth.kind === "rejected" ? 401 : 503, headers: NO_STORE });
  }
  const user = auth.kind === "user" ? auth.user : null;
  return NextResponse.json(
    { required: true, consent: aiConsentGiven(req, user), version: AI_CONSENT_VERSION },
    { headers: NO_STORE }
  );
}
