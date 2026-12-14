/**
 * The guest login, on the server (docs/guest-login.md): the password
 * check against public.guest_login's one row, the refusals, and the
 * brand-new account each sign-in makes.
 *
 * The repository is public, so the password is never in it. The row
 * holds its hash, `scrypt:<saltHex>:<hashHex>` (Node's crypto.scrypt, N
 * 16384, r 8, p 1, 32 bytes), put in by hand; only the service role can
 * read it (migration 0041: row security on, no policy, no grant).
 */

import "server-only";
import { randomBytes, randomUUID, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { GUEST_LOGIN_EMAIL, guestAddressFor } from "./guest-address";
import { LIMITS, retryWhen, type RateVerdict } from "./rate-limit";

/** The hash's parameters, exactly as docs/guest-login.md's one-line command makes it. */
export const GUEST_SCRYPT = { N: 16384, r: 8, p: 1, keylen: 32 } as const;

/** Above Node's 32 MB default with room: N 16384 and r 8 want 16 MB. */
const MAXMEM = 64 * 1024 * 1024;

/** `daily_cap` when the row's is missing or not a whole number: the column's default. */
export const DEFAULT_DAILY_CAP = 40;

/** A password longer than this is not the guest login's, and is never hashed. */
const MAX_PASSWORD = 1024;

/** The one row (0041). */
export interface GuestLoginRow {
  email: string;
  pass_hash: string;
  daily_cap: number;
  enabled: boolean;
}

/** What the server says, each one a line in the ledger's register (COPY-RULES.md). */
export const GUEST_COPY = {
  /** The password typed is not the guest login's. */
  wrong: "That email and password don't match. Try again.",
  /** `enabled` false, no row, or a row whose hash is not in the one format. */
  off: "The guest login is off.",
  /** Anything on the server's side. */
  failed: "That didn't go through. Try again.",
  /**
   * A guest sign-out (DELETE /api/guest) whose session is not a guest
   * account: another tab or a refresh put a real one there. The phone
   * then only signs out, and never shows this.
   */
  notGuest: "That isn't a guest account, so nothing was deleted.",
} as const;

/**
 * A limit's refusal, said as the app's other limit lines say theirs
 * (lib/rate-limit.ts `limitMessage`, lib/auth.ts `humanise`): what was
 * reached, then when it reopens. `made` is the room of the network
 * bucket that refused: an address's, or an IPv6 /48's.
 */
export function guestRefusal(
  kind: "guesses" | "address" | "full",
  v: RateVerdict,
  made: number = LIMITS.guestMade.day
): string {
  const when = retryWhen(v);
  if (kind === "guesses") return `Too many tries in a row. Try again in ${when}.`;
  if (kind === "address") return `That's ${made} guest accounts today on this network. It resets in ${when}.`;
  return `The guest login is full for today. It resets in ${when}.`;
}

/**
 * One line each time `daily_cap` turns a guest sign-in away (the route's
 * ceiling across everyone): the password is shared with every tester and
 * with App Review, so a full day is either a busy one or someone burning
 * it, and docs/guest-login.md says what to do about each. Nothing
 * personal, no address.
 */
export function noteGuestLoginFull(v: RateVerdict, cap: number): void {
  console.warn(JSON.stringify({ evt: "limit.guestlogin", cap, window: v.window, retry_after_s: v.retryAfterS }));
}

const HASH = /^scrypt:((?:[0-9a-f]{2}){8,}):([0-9a-f]{64})$/;

/** The stored hash's salt and key, or null for anything not in the one format. */
export function parseGuestHash(stored: unknown): { salt: Buffer; key: Buffer } | null {
  if (typeof stored !== "string") return null;
  const m = HASH.exec(stored);
  if (!m) return null;
  return { salt: Buffer.from(m[1], "hex"), key: Buffer.from(m[2], "hex") };
}

function derive(password: string, salt: Buffer): Promise<Buffer> {
  const opts: ScryptOptions = { N: GUEST_SCRYPT.N, r: GUEST_SCRYPT.r, p: GUEST_SCRYPT.p, maxmem: MAXMEM };
  return new Promise((resolve, reject) =>
    scrypt(password, salt, GUEST_SCRYPT.keylen, opts, (err, key) => (err ? reject(err) : resolve(key)))
  );
}

/** A password's stored form, as the docs' command writes it. Tests and the docs' check use it. */
export async function hashGuestPassword(password: string, salt: Buffer = randomBytes(16)): Promise<string> {
  const key = await derive(password, salt);
  return `scrypt:${salt.toString("hex")}:${key.toString("hex")}`;
}

/**
 * The password against the row: `off` (no row, or `enabled` false),
 * `broken` (a hash not in the one format: said as off, logged as
 * broken), `wrong` or `ok`. The comparison is constant-time.
 */
export async function checkGuestPassword(
  row: GuestLoginRow | null,
  password: unknown
): Promise<"ok" | "wrong" | "off" | "broken"> {
  if (!row || row.enabled !== true) return "off";
  const stored = parseGuestHash(row.pass_hash);
  if (!stored) return "broken";
  if (typeof password !== "string" || password.length === 0 || password.length > MAX_PASSWORD) return "wrong";
  const key = await derive(password, stored.salt);
  return key.length === stored.key.length && timingSafeEqual(key, stored.key) ? "ok" : "wrong";
}

/** The row's ceiling: its `daily_cap` when that is a whole number from 0, else the default. */
export function dailyCap(row: Pick<GuestLoginRow, "daily_cap"> | null): number {
  const cap = row?.daily_cap;
  return typeof cap === "number" && Number.isInteger(cap) && cap >= 0 ? cap : DEFAULT_DAILY_CAP;
}

/**
 * The row, read with the service role. Null when there is none or its
 * table is not there yet (0041 not applied): the guest login is off.
 * `unread` for any other failure.
 */
export async function readGuestLogin(db: SupabaseClient): Promise<GuestLoginRow | null | "unread"> {
  try {
    const { data, error } = await db
      .from("guest_login")
      .select("email, pass_hash, daily_cap, enabled")
      .eq("email", GUEST_LOGIN_EMAIL)
      .maybeSingle();
    if (error) {
      const code = (error as { code?: string }).code;
      if (code === "42P01" || code === "PGRST205") return null;
      console.error("guest login: row unread", code ?? error.message);
      return "unread";
    }
    return (data as GuestLoginRow | null) ?? null;
  } catch (e) {
    console.error("guest login: row unread", (e as Error).message);
    return "unread";
  }
}

/** A password nobody sees: 256 random bits. The account is signed into once, here. */
function throwawayPassword(): string {
  return randomBytes(32).toString("base64url");
}

/**
 * A brand-new account for this device, and its session.
 *
 * The id is chosen here so the address can name it
 * (`guest-<id>@guest.speakethos.com`, lib/guest-address.ts), which is
 * what 0041's trigger lets through and nothing else can choose. The email
 * is confirmed, so no mail is ever sent to it; the flag is app_metadata,
 * which only the service role writes. Then one sign-in on a client of
 * its own (lib/db.ts `supabaseServerAnon`), so the session handed back
 * is the auth server's own, as a normal sign-in's is. A sign-in that
 * fails takes the account back out, so nothing is left that nobody can
 * reach.
 */
export async function makeGuestAccount(
  admin: SupabaseClient,
  signer: SupabaseClient
): Promise<{ ok: true; id: string; session: Session } | { ok: false }> {
  const id = randomUUID();
  const email = guestAddressFor(id);
  const password = throwawayPassword();
  const made = await admin.auth.admin.createUser({
    id,
    email,
    password,
    email_confirm: true,
    app_metadata: { guest_login: true },
  });
  if (made.error || !made.data?.user) {
    console.error("guest login: account not made", made.error?.message ?? "no user");
    return { ok: false };
  }
  const signed = await signer.auth.signInWithPassword({ email, password }).catch((e: Error) => ({
    data: { session: null },
    error: { message: e.message },
  }));
  const session = signed.data?.session ?? null;
  if (signed.error || !session) {
    console.error("guest login: sign-in failed", signed.error?.message ?? "no session");
    await admin.auth.admin.deleteUser(id).catch(() => null);
    return { ok: false };
  }
  return { ok: true, id, session };
}
