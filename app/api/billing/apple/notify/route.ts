/**
 * POST /api/billing/apple/notify: App Store Server Notifications, version
 * 2, and only Apple (plan 3.2 S; design.md A6, A9). App Store Connect sends
 * production and sandbox here (T13).
 *
 * Body `{ signedPayload }`. There is no session: the payload is a JWS
 * whose chain must end at Apple's root (lib/apple-roots), for this app's
 * bundle id and, in production, its Apple ID. Answers:
 *
 *   200  synced, or nothing to do: TEST, a summary, a product that is not
 *        Premium, a purchase no account holds yet (the app binds it on its
 *        next verify), or an account that is gone (`apple.orphan`; Apple,
 *        not us, refunds)
 *   400  not a notification Apple signed for this app; nothing is touched
 *   413  far larger than any notification
 *   500  it could not be synced now: Apple sends it again (in production
 *        at 1, 12, 24, 48 and 72 hours; the sandbox sends once)
 *
 * A notification that arrives twice, late or out of order lands on the
 * same row: each fact is kept with the date Apple signed it.
 */

import { NextRequest, NextResponse } from "next/server";
import { AppleRefused, defaultAppleVerifier, handleNotification } from "@/lib/apple-billing";
import { supabaseAdmin } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** A notification is a few kilobytes. */
const MAX_BODY = 65_536;

export async function POST(req: NextRequest) {
  const text = await req.text().catch(() => "");
  if (text.length > MAX_BODY) {
    return NextResponse.json({ error: "Too large." }, { status: 413 });
  }
  let signedPayload: unknown;
  try {
    signedPayload = (JSON.parse(text) as { signedPayload?: unknown } | null)?.signedPayload;
  } catch {
    signedPayload = null;
  }
  if (typeof signedPayload !== "string" || !signedPayload) {
    return NextResponse.json({ error: "Missing signedPayload." }, { status: 400 });
  }

  const db = supabaseAdmin();
  if (!db) {
    // Apple retries a 5xx, and the database may be back by then.
    return NextResponse.json({ error: "Accounts aren’t configured." }, { status: 500 });
  }

  try {
    const outcome = await handleNotification({ db, verifier: defaultAppleVerifier() }, signedPayload);
    return NextResponse.json({ received: true, outcome });
  } catch (e) {
    if (e instanceof AppleRefused) {
      console.error(JSON.stringify({ evt: "apple.notify_refused", why: e.reason }));
      return NextResponse.json({ error: "Not verified." }, { status: 400 });
    }
    console.error(
      JSON.stringify({ evt: "apple.notify_failed", why: e instanceof Error ? e.message : "error" })
    );
    return NextResponse.json({ error: "Sync failed." }, { status: 500 });
  }
}
