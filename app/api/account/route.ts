/**
 * DELETE /api/account: the whole account, gone.
 *
 * The session names the account; lib/account-delete.ts deletes it, in
 * the order that can never strand data or a charge (the plan first, then
 * the files, the rate-limit rows, the sessions a tester carried in, the
 * Sign in with Apple token revoked at Apple, which never blocks (plan
 * C10), and the auth user last, whose cascade takes every row). An App
 * Store subscription is Apple's to cancel and never stops it. The guest
 * login's wipe and its 7-day sweep go through the same function
 * (lib/guest-accounts.ts, docs/guest-login.md).
 *
 * Works identically for anonymous-first accounts: they are real auth
 * users, and their token authorises deleting exactly themselves.
 */

import { NextRequest, NextResponse } from "next/server";
import { deleteAccountEverything } from "@/lib/account-delete";
import { getUserFromAuthHeader, supabaseAdmin } from "@/lib/db";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function DELETE(req: NextRequest) {
  const auth = await getUserFromAuthHeader(
    req.headers.get("authorization")
  ).catch(() => null);
  if (!auth) {
    return NextResponse.json(
      { error: "That session has expired. Sign in and try again." },
      { status: 401 }
    );
  }

  const db = supabaseAdmin();
  if (!db) {
    return NextResponse.json(
      { error: "Accounts aren't configured on this server." },
      { status: 503 }
    );
  }

  const gone = await deleteAccountEverything(db, auth.id);
  if (!gone.ok) return NextResponse.json({ error: gone.error }, { status: gone.status });
  return NextResponse.json({ ok: true });
}
