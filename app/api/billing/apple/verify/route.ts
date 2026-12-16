/**
 * POST /api/billing/apple/verify: the App Store's transactions, from the
 * iPhone app (plan 3.2 S; design.md A4, A5, A10).
 *
 * Body `{ transactions: string[] }`: 1 to 10 of StoreKit 2's signed
 * transactions (`jwsRepresentation`), from a purchase, a transaction the
 * app heard about later, Restore, or the daily entitlement check. Each is
 * verified against Apple's root, bound to the caller's account and synced
 * (lib/apple-billing.ts). Answers:
 *
 *   200 { premium, plan, trial } synced; `plan` is the account's current
 *                               App Store plan (status, dates) or null.
 *                               `trial` (paywall v2 plan 5.3) is read off
 *                               the newest transaction sent that was kept:
 *                               { offer: "free_trial" | "none", expiresAt,
 *                               purchasedAt, offerPeriod, environment },
 *                               from Apple's signature, never the sheet;
 *                               absent when none was kept. v1 ignores it.
 *                               The app finishes the transaction only now.
 *   400                         no transactions, or not strings
 *   401                         no session
 *   403 { needsAccount }        an anonymous session: a plan needs an account
 *   409 { error, otherAccount } the plan is on another Ethos account, its
 *                               address masked ("t•••@gmail.com"); nothing
 *                               moved. The app keeps the transaction open.
 *   422                         nothing sent was a verified Ethos purchase;
 *                               `{ testOnly: true }` when it was a sandbox
 *                               purchase on an account not meant to test
 *                               with (lib/apple-sandbox.ts)
 *   429                         too many tries
 *   503                         Apple's check or the database didn't answer;
 *                               the app keeps the transaction and asks again
 */

import { NextRequest, NextResponse } from "next/server";
import { AppleRetry, defaultAppleVerifier, verifyForAccount } from "@/lib/apple-billing";
import { guardAccountRoute } from "@/lib/billing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Apple's revocation check can take a while on a cold start. */
export const maxDuration = 30;

/** StoreKit's signed transactions run a few kilobytes; this is far past any of them. */
const MAX_JWS = 16_384;
const MAX_TRANSACTIONS = 10;

const OTHER_ACCOUNT = "This plan is on another Ethos account.";
const TEST_ONLY = "Test purchases unlock Premium on test accounts only.";

export async function POST(req: NextRequest) {
  const gate = await guardAccountRoute(req, { rate: "apple-verify", needsAccount: true });
  if (!gate.ok) return gate.res;

  const body = (await req.json().catch(() => null)) as { transactions?: unknown } | null;
  const list = body?.transactions;
  if (
    !Array.isArray(list) ||
    list.length === 0 ||
    list.length > MAX_TRANSACTIONS ||
    !list.every((t) => typeof t === "string" && t.length > 0 && t.length <= MAX_JWS)
  ) {
    return NextResponse.json({ error: "That purchase couldn't be read." }, { status: 400 });
  }

  try {
    const out = await verifyForAccount(
      { db: gate.db, verifier: defaultAppleVerifier() },
      gate.auth.id,
      list as string[]
    );
    if (out.kind === "other_account") {
      return NextResponse.json(
        {
          error: out.account
            ? `This plan is on another Ethos account, ${out.account}.`
            : OTHER_ACCOUNT,
          otherAccount: out.account,
        },
        { status: 409 }
      );
    }
    if (out.kind === "test_only") {
      return NextResponse.json({ error: TEST_ONLY, testOnly: true }, { status: 422 });
    }
    if (out.kind === "refused") {
      return NextResponse.json({ error: "That purchase couldn't be checked." }, { status: 422 });
    }
    return NextResponse.json({ premium: out.premium, plan: out.plan, ...(out.trial ? { trial: out.trial } : {}) });
  } catch (e) {
    console.error(
      JSON.stringify({
        evt: "apple.verify_failed",
        why: e instanceof AppleRetry ? e.message : e instanceof Error ? e.name : "error",
      })
    );
    return NextResponse.json(
      { error: "Ethos couldn't confirm the purchase yet. It's kept, and checked again when Ethos next opens." },
      { status: 503 }
    );
  }
}
