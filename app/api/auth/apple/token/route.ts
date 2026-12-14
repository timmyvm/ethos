/**
 * POST /api/auth/apple/token: keep the account's Sign in with Apple
 * token, so deleting the account can revoke it at Apple (plan 3.2 S;
 * design.md B7 steps 1 to 3; lib/apple-siwa.ts).
 *
 * The page posts the authorization code Apple's sheet gave it right after
 * signing in (lib/apple-auth.ts): it is single-use and lasts five
 * minutes. Body `{ code }`. Answers:
 *
 *   200 { stored: true }   swapped at Apple, and the refresh token kept
 *   200 { stored: false }  the Sign in with Apple key isn't set on this
 *                          server yet (T8); logged, nothing kept, and the
 *                          sign-in is unaffected
 *   400                    no code, or Apple refused it (used, or expired)
 *   401                    no session
 *   409                    the code is for an Apple Account this Ethos
 *                          account doesn't sign in with; nothing is kept
 *   429                    too many tries
 *   502                    Apple didn't answer, or the account or the
 *                          token couldn't be read or written
 *
 * The page never waits on this: a failure here costs only the revoke at
 * deletion, which never blocks deleting anyway (C10).
 *
 * GET answers `{ configured }`: whether this server holds the Sign in
 * with Apple key (T8). Without it no token is kept at sign-in, and
 * deleting an Apple account revokes nothing, which App Review checks
 * (5.1.1(v)). The submission checklist reads it before every submission
 * (docs/native/app-review.md, review fix F7). Nothing secret: no key, no
 * id, no account.
 */

import { NextRequest, NextResponse } from "next/server";
import { guardAccountRoute } from "@/lib/billing";
import {
  SiwaError,
  appleSubsOf,
  exchangeCode,
  siwaConfig,
  storeAppleToken,
} from "@/lib/apple-siwa";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Apple's codes are about a hundred characters of [A-Za-z0-9._-]. */
const CODE = /^[A-Za-z0-9._-]{1,1024}$/;

function log(evt: string, fields: Record<string, unknown> = {}, level: "info" | "error" = "info") {
  (level === "error" ? console.error : console.info)(JSON.stringify({ evt, ...fields }));
}

export async function GET() {
  return NextResponse.json({ configured: siwaConfig() !== null }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest) {
  const gate = await guardAccountRoute(req, { rate: "apple-token" });
  if (!gate.ok) return gate.res;

  const body = (await req.json().catch(() => null)) as { code?: unknown } | null;
  const code = typeof body?.code === "string" ? body.code.trim() : "";
  if (!CODE.test(code)) {
    return NextResponse.json({ error: "That Apple sign-in couldn't be read." }, { status: 400 });
  }

  const config = siwaConfig();
  if (!config) {
    log("apple.siwa_unconfigured");
    return NextResponse.json({ stored: false });
  }

  let exchanged: { refreshToken: string; sub: string };
  try {
    exchanged = await exchangeCode(config, code);
  } catch (e) {
    const kind = e instanceof SiwaError ? e.kind : "error";
    log("apple.token", { outcome: kind }, "error");
    if (kind === "invalid_grant") {
      return NextResponse.json(
        { error: "That Apple sign-in has expired. Sign in with Apple again." },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: "Apple didn't answer. Try again in a minute." }, { status: 502 });
  }

  // The code must be for the Apple Account this Ethos account signs in
  // with: a token for anyone else's would be revoked when this account is
  // deleted, signing them out of Ethos's Apple sign-in.
  // A token that is not kept is left alone: revoking it would sign that
  // Apple Account out of Ethos, and it may be someone else's.
  const { data, error } = await gate.db.auth.admin.getUserById(gate.auth.id);
  if (error || !data?.user) {
    log("apple.token", { outcome: "account_unread" }, "error");
    return NextResponse.json({ error: "That didn't save. Try again in a minute." }, { status: 502 });
  }
  if (!appleSubsOf(data.user).includes(exchanged.sub)) {
    log("apple.token", { outcome: "other_apple_account" }, "error");
    return NextResponse.json(
      { error: "That Apple Account isn't the one this Ethos account signs in with." },
      { status: 409 }
    );
  }

  try {
    await storeAppleToken(gate.db, gate.auth.id, exchanged.refreshToken);
  } catch {
    log("apple.token", { outcome: "write_failed" }, "error");
    return NextResponse.json({ error: "That didn't save. Try again in a minute." }, { status: 502 });
  }
  log("apple.token", { outcome: "stored" });
  return NextResponse.json({ stored: true });
}
