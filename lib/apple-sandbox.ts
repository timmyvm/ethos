/**
 * Who a plan bought in Apple's sandbox gives Premium to (the review
 * fixes, security F2).
 *
 * TestFlight and App Review buy in the sandbox against the production
 * server (lib/apple-billing.ts), and a sandbox purchase costs nothing: a
 * TestFlight plan renews daily for free, and a new one can be bought as
 * soon as it lapses. So a Sandbox row is worth Premium only on an account
 * meant to test with:
 *   - a guest login account (docs/guest-login.md): App Review's demo
 *     sign-in, deleted at sign-out and swept within seven days;
 *   - an account listed in `APPLE_SANDBOX_ACCOUNTS`: addresses or account
 *     ids, separated by commas or spaces (the review notes' second
 *     account, Timothy's own);
 *   - any account while `APPLE_SANDBOX_OPEN=1`: set while a build is in
 *     review, so a reviewer who makes an account with Sign in with Apple
 *     and buys on it gets what they bought; unset once it is approved.
 * Nothing set: guest accounts only, and every refusal is logged
 * (`apple.sandbox_refused`), so a missing list shows in the log.
 *
 * A Production row always counts. The rule runs where a row is bound (a
 * verify, a notification) and again where Premium is worked out from the
 * rows (lib/apple-billing.ts `writeAppleEntitlement`, lib/billing.ts
 * `appleRunsTo`), so closing the door also ends a plan bought while it
 * was open, at its next write.
 */

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AppleEnvironment } from "./apple-plan";
import { isGuestAccount, type GuestUser } from "./guest-address";

/** Why a sandbox plan counts on this account, or null when it does not. */
export type SandboxGrant = "guest" | "listed" | "open";

type Env = Record<string, string | undefined>;

function listed(env: Env): Set<string> {
  return new Set(
    (env.APPLE_SANDBOX_ACCOUNTS ?? "")
      .split(/[\s,;]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
}

/** `APPLE_SANDBOX_OPEN` reads as on. */
export function sandboxOpen(env: Env = process.env): boolean {
  return /^(1|on|true|yes)$/i.test((env.APPLE_SANDBOX_OPEN ?? "").trim());
}

/** Whether a sandbox plan counts on this account, and why. */
export function sandboxGrant(user: GuestUser & { id: string }, env: Env = process.env): SandboxGrant | null {
  if (isGuestAccount(user)) return "guest";
  const list = listed(env);
  if (list.has(user.id.toLowerCase())) return "listed";
  const email = (user.email ?? "").trim().toLowerCase();
  if (email && list.has(email)) return "listed";
  if (sandboxOpen(env)) return "open";
  return null;
}

/**
 * The grant for an account by its id, read from GoTrue. Null for an
 * account that is gone. Throws when the read fails, so the caller asks
 * again rather than guessing.
 */
export async function sandboxGrantFor(
  db: SupabaseClient,
  userId: string,
  env: Env = process.env
): Promise<SandboxGrant | null> {
  const { data, error } = await db.auth.admin.getUserById(userId);
  const user = data?.user ?? null;
  if (!user) {
    const status = (error as { status?: number } | null)?.status;
    if (status === 404 || /not found/i.test(error?.message ?? "")) return null;
    throw new Error(`account read failed: ${error?.message ?? "no user"}`);
  }
  return sandboxGrant(user, env);
}

/**
 * The rows whose Premium counts: every Production row, and Sandbox rows
 * only on an account with a grant. Reads the account only when a Sandbox
 * row is there.
 */
export async function rowsThatCount<T extends { environment: AppleEnvironment }>(
  db: SupabaseClient,
  userId: string,
  rows: readonly T[],
  env: Env = process.env
): Promise<T[]> {
  if (!rows.some((r) => r.environment === "Sandbox")) return [...rows];
  const grant = await sandboxGrantFor(db, userId, env);
  return grant ? [...rows] : rows.filter((r) => r.environment !== "Sandbox");
}
