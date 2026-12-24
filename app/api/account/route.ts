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
 *
 * With `ONLY_IF_NEW` on it, it is the first run's stop asking and not the
 * person: somebody has just said they are under 16 (lib/age-stop.ts). Then the
 * account goes only if it was made in this sitting and has nothing on it, and any
 * other answers 409, untouched. With `ONLY_IF_GUEST` it is what a guest left on a
 * phone going (lib/bring.ts), and one who has made an account since is the same 409.
 */

import { NextRequest, NextResponse } from "next/server";
import { deleteAccountEverything, madeInThisSitting } from "@/lib/account-delete";
import { ONLY_IF_GUEST, ONLY_IF_NEW } from "@/lib/age-gate";
import { getUserFromAuthHeader, supabaseAdmin } from "@/lib/db";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function DELETE(req: NextRequest) {
  const auth = await getUserFromAuthHeader(
    req.headers.get("authorization")
  ).catch(() => null);
  if (!auth) {
    return NextResponse.json(
      { error: "You’re signed out. Sign in, then try again." },
      { status: 401 }
    );
  }

  const db = supabaseAdmin();
  if (!db) {
    return NextResponse.json(
      { error: "Accounts aren’t configured on this server." },
      { status: 503 }
    );
  }

  if (req.headers.get(ONLY_IF_NEW) && !(await madeInThisSitting(db, auth.id))) {
    return NextResponse.json({ error: "That account isn’t new. Nothing was deleted." }, { status: 409 });
  }
  if (req.headers.get(ONLY_IF_GUEST) && !auth.anonymous) {
    return NextResponse.json({ error: "That’s an account now. Nothing was deleted." }, { status: 409 });
  }

  const gone = await deleteAccountEverything(db, auth.id);
  if (!gone.ok) return NextResponse.json({ error: gone.error }, { status: gone.status });
  return NextResponse.json({ ok: true });
}
