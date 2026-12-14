/**
 * POST /api/guest: the guest login (docs/guest-login.md).
 *
 * guest@speakethos.com and its password, typed into the normal sign-in
 * form, come here instead of the auth server (lib/auth.ts `signIn`). The
 * answer is never a shared user: it is a brand-new account for this
 * device, so testers never see each other's recordings and every device
 * starts fresh. In order:
 *
 *   1. The row (public.guest_login, service role only). None, or
 *      `enabled` false: the guest login is off, said before any guess.
 *   2. A guess takes a slot on this address (`guestGuess`, ten wrong an
 *      hour) before the password is hashed, and a right one gives it
 *      back. The limiter failing refuses, as it does for every secret.
 *   3. The password against the row's scrypt hash, constant-time.
 *   4. The ceilings on making accounts: five a day on this address
 *      (`guestMade`), and `daily_cap` across everyone (40 by default).
 *   5. The guest account this device is in now, if it is one, is
 *      deleted first, through Delete my account's path
 *      (lib/guest-accounts.ts). Only one the auth server says the guest
 *      login made; any other session is left as every sign-in leaves it.
 *   6. The new account, then its session, which the phone sets as its
 *      own (`setSession`), so the browser and the iPhone app's web view
 *      are signed in exactly as after a normal sign-in.
 *
 * Every answer is no-store.
 */

import { NextRequest, NextResponse } from "next/server";
import { resolveAuthHeader, supabaseAdmin, supabaseServerAnon } from "@/lib/db";
import { isGuestLoginEmail } from "@/lib/guest-address";
import {
  GUEST_COPY,
  checkGuestPassword,
  dailyCap,
  guestRefusal,
  makeGuestAccount,
  readGuestLogin,
} from "@/lib/guest-login";
import { wipeGuestAccount } from "@/lib/guest-accounts";
import {
  GUEST_LOGIN_CEILING,
  clientIp,
  consumeRateLimit,
  refundRateLimit,
  type RateVerdict,
} from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

const NO_STORE = { "Cache-Control": "no-store" };

function answer(body: Record<string, unknown>, status = 200, extra: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { ...NO_STORE, ...extra } });
}

function refused(error: string, v: RateVerdict) {
  return answer({ error }, 429, { "Retry-After": String(Math.max(1, v.retryAfterS)) });
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { email?: unknown; password?: unknown } | null;
  if (!body || typeof body.email !== "string" || !isGuestLoginEmail(body.email) || typeof body.password !== "string") {
    return answer({ error: GUEST_COPY.failed }, 400);
  }

  const db = supabaseAdmin();
  const signer = supabaseServerAnon();
  if (!db || !signer) return answer({ error: "Accounts aren't configured on this server." }, 503);

  const row = await readGuestLogin(db);
  if (row === "unread") return answer({ error: GUEST_COPY.failed }, 503);
  if (!row || row.enabled !== true) return answer({ error: GUEST_COPY.off }, 403);

  const ip = clientIp(req.headers);
  const guessSlot = `guestguess:ip:${ip}`;
  const guess = await consumeRateLimit(guessSlot, "guestGuess", { failClosed: true });
  if (!guess.allowed) return refused(guestRefusal("guesses", guess), guess);

  const check = await checkGuestPassword(row, body.password);
  if (check === "broken") {
    console.error("guest login: the row's hash is not scrypt:<salt>:<hash>");
    await refundRateLimit(guessSlot);
    return answer({ error: GUEST_COPY.off }, 403);
  }
  if (check === "off") {
    await refundRateLimit(guessSlot);
    return answer({ error: GUEST_COPY.off }, 403);
  }
  if (check === "wrong") return answer({ error: GUEST_COPY.wrong }, 401);
  // A right password gives its slot back: the bucket counts wrong ones.
  await refundRateLimit(guessSlot);

  const madeSlot = `guestmade:ip:${ip}`;
  const mine = await consumeRateLimit(madeSlot, "guestMade", { failClosed: true });
  if (!mine.allowed) return refused(guestRefusal("address", mine), mine);
  const cap = dailyCap(row);
  const all = await consumeRateLimit(GUEST_LOGIN_CEILING, "guestMade", {
    failClosed: true,
    limits: { hour: cap, day: cap },
  });
  if (!all.allowed) {
    await refundRateLimit(madeSlot);
    return refused(guestRefusal("full", all), all);
  }

  /* The device's own guest account goes first. A failure is left to the
     7-day sweep: nobody can sign in to it again, and this person still
     gets in. */
  let replaced = false;
  const prior = await resolveAuthHeader(req.headers.get("authorization"));
  if (prior.kind === "user") {
    const wiped = await wipeGuestAccount(db, prior.user.id);
    replaced = wiped === "wiped";
    if (wiped === "failed") console.error("guest login: the device's last guest account is left for the sweep");
  }

  const made = await makeGuestAccount(db, signer);
  if (!made.ok) {
    await refundRateLimit(GUEST_LOGIN_CEILING);
    await refundRateLimit(madeSlot);
    return answer({ error: GUEST_COPY.failed }, 502);
  }
  const s = made.session;
  return answer({
    ok: true,
    replaced,
    session: {
      access_token: s.access_token,
      refresh_token: s.refresh_token,
      expires_in: s.expires_in,
      expires_at: s.expires_at ?? null,
      token_type: s.token_type,
    },
  });
}
