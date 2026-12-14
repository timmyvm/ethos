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
 *      hour) and, for IPv6, on its /48 (`guestGuessSite`), before the
 *      password is hashed, and a right one gives them back. The limiter
 *      failing refuses, as it does for every secret.
 *   3. The password against the row's scrypt hash, constant-time.
 *   4. The ceilings on making accounts: fifty a day on this address
 *      (`guestMade`), the same fifty on an IPv6 /48 (`guestMadeSite`;
 *      App Review signs in from one network, plan S2), and
 *      `daily_cap` across everyone (40 by default), which logs a line
 *      each time it is full (`noteGuestLoginFull`).
 *   5. The guest account this device is in now, if it is one, is
 *      deleted first, through Delete my account's path
 *      (lib/guest-accounts.ts). Only one the auth server says the guest
 *      login made; any other session is left as every sign-in leaves it.
 *   6. The new account, then its session, which the phone sets as its
 *      own (`setSession`), so the browser and the iPhone app's web view
 *      are signed in exactly as after a normal sign-in.
 *
 * DELETE /api/guest is signing out of a guest account (lib/auth.ts
 * `signOutGuest`): the account the session names goes, everything in
 * it, only when the auth server says the guest login made it. A real
 * account answers 409 and nothing is deleted, whatever the page that
 * asked believed it was (another tab, a refresh or an OAuth return can
 * have put a real account in the session since it drew).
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
  noteGuestLoginFull,
  readGuestLogin,
} from "@/lib/guest-login";
import { wipeGuestAccount } from "@/lib/guest-accounts";
import {
  GUEST_LOGIN_CEILING,
  LIMITS,
  clientIp,
  consumeRateLimit,
  ipv6Site,
  refundRateLimit,
  type LimitTier,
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

/** One bucket a request takes a slot in. */
interface Slot {
  subject: string;
  tier: LimitTier;
  /** In place of the tier's own (the row's `daily_cap`). */
  limits?: { hour: number; day: number };
}

/**
 * A slot in each bucket in turn, failing closed. The first that refuses
 * gives back the slots taken before it, so a refused request counts
 * nowhere, and says which bucket it was.
 */
async function takeEach(slots: Slot[]): Promise<{ ok: true } | { ok: false; slot: Slot; verdict: RateVerdict }> {
  const taken: string[] = [];
  for (const slot of slots) {
    const verdict = await consumeRateLimit(slot.subject, slot.tier, {
      failClosed: true,
      ...(slot.limits ? { limits: slot.limits } : {}),
    });
    if (!verdict.allowed) {
      for (const subject of taken.reverse()) await refundRateLimit(subject);
      return { ok: false, slot, verdict };
    }
    taken.push(slot.subject);
  }
  return { ok: true };
}

async function giveBack(slots: Slot[]): Promise<void> {
  for (const slot of [...slots].reverse()) await refundRateLimit(slot.subject);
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
  const site = ipv6Site(ip);
  const guessSlots: Slot[] = [
    { subject: `guestguess:ip:${ip}`, tier: "guestGuess" },
    ...(site ? [{ subject: `guestguess:site:${site}`, tier: "guestGuessSite" } as const] : []),
  ];
  const guess = await takeEach(guessSlots);
  if (!guess.ok) return refused(guestRefusal("guesses", guess.verdict), guess.verdict);

  const check = await checkGuestPassword(row, body.password);
  if (check === "broken") {
    console.error("guest login: the row's hash is not scrypt:<salt>:<hash>");
    await giveBack(guessSlots);
    return answer({ error: GUEST_COPY.off }, 403);
  }
  if (check === "off") {
    await giveBack(guessSlots);
    return answer({ error: GUEST_COPY.off }, 403);
  }
  if (check === "wrong") return answer({ error: GUEST_COPY.wrong }, 401);
  // A right password gives its slots back: the buckets count wrong ones.
  await giveBack(guessSlots);

  const cap = dailyCap(row);
  const madeSlots: Slot[] = [
    { subject: `guestmade:ip:${ip}`, tier: "guestMade" },
    ...(site ? [{ subject: `guestmade:site:${site}`, tier: "guestMadeSite" } as const] : []),
    { subject: GUEST_LOGIN_CEILING, tier: "guestMade", limits: { hour: cap, day: cap } },
  ];
  const room = await takeEach(madeSlots);
  if (!room.ok) {
    if (room.slot.subject === GUEST_LOGIN_CEILING) {
      noteGuestLoginFull(room.verdict, cap);
      return refused(guestRefusal("full", room.verdict), room.verdict);
    }
    const made = room.slot.tier === "guestMadeSite" ? LIMITS.guestMadeSite.day : LIMITS.guestMade.day;
    return refused(guestRefusal("address", room.verdict, made), room.verdict);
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
    await giveBack(madeSlots);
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

/**
 * Signing out of a guest account. The session's own account, read here
 * on the server, goes only when the auth server's record says the guest
 * login made it (`wipeGuestAccount` checks app_metadata's flag and the
 * address): 200 once it is gone (or already was), 409 for any other
 * account with nothing deleted, 502 when the deletion stopped part way
 * (it is safe to ask again, and the sweep finishes it within 7 days).
 */
export async function DELETE(req: NextRequest) {
  const auth = await resolveAuthHeader(req.headers.get("authorization"));
  if (auth.kind === "unavailable") return answer({ error: GUEST_COPY.failed }, 503);
  if (auth.kind !== "user") return answer({ error: "That session has expired. Sign in and try again." }, 401);

  const db = supabaseAdmin();
  if (!db) return answer({ error: "Accounts aren't configured on this server." }, 503);

  const wiped = await wipeGuestAccount(db, auth.user.id);
  if (wiped === "wiped" || wiped === "gone") return answer({ ok: true });
  if (wiped === "not-guest") return answer({ error: GUEST_COPY.notGuest }, 409);
  return answer({ error: GUEST_COPY.failed }, 502);
}
