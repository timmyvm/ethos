/**
 * POST /api/redeem: premium by invite code.
 *
 * `profiles.premium` is the gate every premium check reads. Two things
 * set it, and `premium_source` says which (migration 0012): this route
 * writes 'code', and the price ladder's sync (lib/billing.ts) writes
 * 'stripe'. A code's premium has no end date, and the billing sync never
 * touches it, so a paid plan ending can't switch off a premium the
 * account was given. The code lives in PREMIUM_UNLOCK_CODE on the
 * server, compared in constant time. Attempts ride the existing rate
 * limiter twice: per account on the visitor tier (3/hour, 5/day), and
 * per address on the account tier (10/hour, 30/day). The second one
 * matters because anonymous sign-in mints a new account id for free,
 * so the per-account limit alone falls to a script that keeps signing
 * in; the address limit is loose enough for a shared school network.
 * Neither stands in for a strong code: PREMIUM_UNLOCK_CODE should be
 * long and random (.env.example).
 *
 * Anonymous-first sessions qualify: premium attaches to the same auth
 * user their recordings already point at, so saving progress later loses
 * nothing (the same no-migration property lib/auth.ts documents).
 *
 * Never from the iPhone app (lib/app-money.ts `codeAccepted`): App Review
 * 3.1.1 refuses an app's own way to unlock what it sells, so a request
 * whose user agent names the shell is refused first, before it spends a
 * guess or reads the session. A code already redeemed keeps working
 * there, because Premium belongs to the account.
 */

import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { codeAccepted } from "@/lib/app-money";
import { getUserFromAuthHeader, supabaseAdmin } from "@/lib/db";
import { clientIp, consumeRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

function codesMatch(given: string, expected: string): boolean {
  // Hashed first, so the comparison takes the same time whatever the
  // guess's length and says nothing about the code's.
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

/** What the app is told if it ever sends a code. */
const CODE_NOT_IN_APP = "Codes can’t be used in the app.";

export async function POST(req: NextRequest) {
  if (!codeAccepted(req.headers.get("user-agent"))) {
    return NextResponse.json({ error: CODE_NOT_IN_APP }, { status: 403 });
  }

  const auth = await getUserFromAuthHeader(
    req.headers.get("authorization")
  ).catch(() => null);
  if (!auth) {
    return NextResponse.json(
      { error: "You’re signed out. Sign in, then try again." },
      { status: 401 }
    );
  }

  const expected = process.env.PREMIUM_UNLOCK_CODE?.trim();
  if (!expected) {
    return NextResponse.json(
      { error: "Codes aren’t switched on for this server." },
      { status: 503 }
    );
  }

  const byAddress = await consumeRateLimit(`redeem:ip:${clientIp(req.headers)}`, "user", { failClosed: true });
  const verdict = byAddress.allowed
    ? await consumeRateLimit(`redeem:u:${auth.id}`, "anon", { failClosed: true })
    : byAddress;
  if (!verdict.allowed) {
    return NextResponse.json(
      { error: "Too many tries. Give it an hour." },
      { status: 429 }
    );
  }

  const body = (await req.json().catch(() => null)) as {
    code?: unknown;
  } | null;
  const given = typeof body?.code === "string" ? body.code.trim().slice(0, 200) : "";
  if (!given || !codesMatch(given, expected)) {
    return NextResponse.json(
      { error: "That code doesn’t match. Check it and try again." },
      { status: 403 }
    );
  }

  const db = supabaseAdmin();
  if (!db) {
    return NextResponse.json(
      { error: "Accounts aren’t configured on this server." },
      { status: 503 }
    );
  }

  const { error } = await db
    .from("profiles")
    .upsert(
      {
        user_id: auth.id,
        premium: true,
        premium_source: "code",
        premium_until: null,
      },
      { onConflict: "user_id" }
    );
  if (error) {
    console.error("redeem: premium write failed", error.message);
    return NextResponse.json(
      { error: "Premium didn’t switch on. Try again in a minute." },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true });
}
