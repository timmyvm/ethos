/**
 * The whole account, gone: Delete my account's one path (DELETE
 * /api/account), which the guest login's wipe and its 7-day sweep take
 * too (lib/guest-accounts.ts, docs/guest-login.md).
 *
 * Ordered so a partial failure can never strand data or a charge:
 *
 *   0. The recordings' audio paths are read first, every page of them
 *      (lib/recordings-read.ts); it changes nothing, so a failure here
 *      really does leave everything as it was.
 *   1. The plan, before anything is deleted. Every Checkout still open
 *      for the account's Stripe customer is closed, then every
 *      subscription that has not ended is cancelled now (lib/billing.ts
 *      endEveryPlan), so a deleted account is never charged again, and
 *      an ended plan's unpaid invoice is voided so nobody can pay it.
 *      Then the Stripe customer itself is deleted (deleteCustomer), with
 *      the email and saved card on it; Stripe keeps its own records of
 *      the payments it took. If Stripe isn't configured while the billing
 *      row may hold a plan, or a cancel, a void or the customer's
 *      deletion fails, it stops here with nothing of ours deleted, and
 *      is safe to retry: a customer already gone counts as done. A
 *      cancel can't be undone: once a plan is cancelled, every later
 *      failure says so, and a retry finishes the rest.
 *   2. Files. The profile photo (#485, the `avatars` bucket, under the
 *      account's id) and then the audio. They're the only thing a
 *      cascade can't reach (storage objects aren't rows), so they go
 *      while the recordings' rows still hold their paths. Any failure here
 *      aborts with every other row untouched, and it is safe to retry.
 *      A bucket whose migration is not applied holds no photo.
 *   3. Rate-limit rows, which key on a subject string, not a foreign key:
 *      `u:<id>` and every route's `<route>:u:<id>`.
 *   3b. A tester who signed in from an anonymous session that was testing
 *      carried it here (app/api/tester `carry`, 0022 `carried_from`): its
 *      recordings stayed under its own id, as every sign-in leaves them,
 *      and "deleting your account deletes it too" is on the consent. So
 *      each such session goes the same way, audio, rate limits and the
 *      auth user, once the auth service confirms it is still anonymous.
 *      A failure stops before the account goes, and a retry finds the
 *      ones already gone and carries on.
 *   3c. Sign in with Apple (plan C10; design.md B7 step 4; Apple's
 *      "offering account deletion in your app"): the refresh token kept
 *      at sign-in (`apple_tokens`, lib/apple-siwa.ts) is revoked at
 *      Apple, so Ethos leaves the Apple Account's list of apps using
 *      Sign in with Apple. It never stops the deletion: one retry, then
 *      `apple.revoke_failed` in the log, and on to step 4, whose cascade
 *      takes the row. Without the server's key (Timothy's T8) it logs
 *      `apple.revoke_unconfigured`, and an account that signed in with
 *      Apple while no token could be kept logs `apple.revoke_no_token`
 *      (or `apple.revoke_unknown` when the account couldn't be read to
 *      tell), so a deletion Apple asked to revoke and that revoked
 *      nothing is always in the log. An App Store subscription is not ours to
 *      cancel: Privacy and data says so before the confirm, and the
 *      deletion goes on (C10).
 *   4. The auth user, last. Every table references auth.users with
 *      on delete cascade (migrations 0001 to 0004, billing in 0012, and
 *      the testers and tester_feedback rows in 0020), so this one call
 *      removes the recordings, lexicon, streaks, freezes, profiles, XP, coins, the
 *      billing row, and a tester's consent and match answers atomically
 *      (lib/tester-route.test.ts, scripts/check-testers-sql.mjs).
 *
 * Works identically for anonymous-first accounts: they are real auth
 * users, and their token authorises deleting exactly themselves.
 */

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { removeAvatars } from "./avatar-server";
import { deleteCustomer, endEveryPlan, hasEnded, voidEndedInvoices } from "./billing";
import { appleSubsOf, revokeAppleTokens, siwaConfig } from "./apple-siwa";
import { readAccountRecordings } from "./recordings-read";
import { stripeClient, stripeLivemode } from "./stripe";

export type AccountDeletion = { ok: true } | { ok: false; status: number; error: string };

/** How long a sitting is: a link in an email lasts an hour, and the questions come after it. */
const SITTING_MS = 60 * 60_000;

/**
 * Whether an account was made in the sitting it is being asked about, and there is nothing on it
 * to lose: made or confirmed within the hour, no recording and no plan. A guest's session is
 * this phone's and nobody's account, so one with nothing scored on it always is. Anything that
 * could not be read is no: this is asked before an account is deleted that nobody asked to delete.
 */
export async function madeInThisSitting(db: SupabaseClient, userId: string, now = Date.now()): Promise<boolean> {
  const count = (table: string) => db.from(table).select("user_id", { count: "exact", head: true }).eq("user_id", userId);
  const [found, said, web, app] = await Promise.all([
    db.auth.admin.getUserById(userId),
    db.from("reps").select("scorable").eq("user_id", userId).limit(100),
    count("billing"),
    count("apple_subscriptions"),
  ]);
  const user = found.data?.user;
  if (found.error || !user || said.error || web.error || app.error || web.count || app.count) return false;
  const rows = (said.data ?? []) as { scorable: boolean | null }[];
  if (user.is_anonymous) return rows.every((r) => r.scorable === false);
  const made = Math.max(Date.parse(user.created_at), Date.parse(user.email_confirmed_at ?? user.confirmed_at ?? "") || 0);
  return rows.length === 0 && now - made < SITTING_MS;
}

const PLAN_NOT_CANCELLED =
  "Your plan didn’t cancel, so nothing was deleted. Try again in a minute.";

/** Everything the account holds and then the account, in the order above. */
export async function deleteAccountEverything(db: SupabaseClient, userId: string): Promise<AccountDeletion> {
  const fail = (status: number, error: string): AccountDeletion => ({ ok: false, status, error });

  // Every page of them (lib/recordings-read.ts): the cascade takes every
  // row, so a path left unread is audio nobody can reach again.
  const read = await readAccountRecordings(db, userId);
  if (!read.ok) return fail(502, "Your recordings didn’t load, so nothing was deleted. Try again in a minute.");

  const { data: plan, error: planError } = await db
    .from("billing")
    .select("stripe_customer_id, status")
    .eq("user_id", userId)
    .maybeSingle();
  if (planError) {
    console.error("account delete: billing read failed", planError.message);
    return fail(502, PLAN_NOT_CANCELLED);
  }
  // Plans this request cancelled. From here on, a failure says so.
  let cancelled = 0;
  if (plan) {
    const stripe = stripeClient();
    const customerId = plan.stripe_customer_id as string;
    if (stripe) {
      try {
        cancelled = await endEveryPlan(stripe, customerId, { livemode: stripeLivemode() });
      } catch (e) {
        console.error(
          "account delete: plan cancel failed",
          e instanceof Error ? e.message : e
        );
        return fail(502, PLAN_NOT_CANCELLED);
      }
      // A cancelled plan's declined renewal stays payable from its email;
      // nothing on an account that is gone should be.
      try {
        await voidEndedInvoices(stripe, customerId, { livemode: stripeLivemode() });
      } catch (e) {
        console.error(
          "account delete: unpaid invoice void failed",
          e instanceof Error ? e.message : e
        );
        return fail(
          502,
          cancelled > 0
            ? "Your plan is cancelled, but its unpaid invoice didn’t close, so nothing else was deleted. Try again in a minute."
            : "Your plan’s unpaid invoice didn’t close, so nothing was deleted. Try again in a minute."
        );
      }
      // Last at Stripe: with nothing left on it to charge or pay, the
      // customer goes, and the email and saved card with it.
      try {
        await deleteCustomer(stripe, customerId, { livemode: stripeLivemode() });
      } catch (e) {
        console.error(
          "account delete: Stripe customer deletion failed",
          e instanceof Error ? e.message : e
        );
        return fail(
          502,
          cancelled > 0
            ? "Your plan is cancelled, but your details at Stripe didn’t delete, so nothing else was deleted. Try again in a minute."
            : "Your details at Stripe didn’t delete, so nothing was deleted. Try again in a minute."
        );
      }
    } else if (!hasEnded(plan.status as string | null)) {
      // Without a key nothing can be checked against Stripe, and a row that
      // never synced may hold a Checkout someone paid: fail closed.
      console.error("account delete: a plan that may be live and no Stripe key to cancel it");
      return fail(502, PLAN_NOT_CANCELLED);
    }
  }

  const photo = await removeAvatars(db, userId);
  if ("failed" in photo) {
    console.error("account delete: photo removal failed", photo.failed);
    return fail(
      502,
      cancelled > 0
        ? "Your plan is cancelled, but your photo didn’t delete. Nothing else was touched; try again."
        : "Couldn’t delete your photo. Nothing else was touched; try again."
    );
  }

  const goneAudio = await removeAudio(db, read.paths, cancelled);
  if (goneAudio) return goneAudio;
  /* An upload that finished after the first read wrote a path the first list did not have. Read again, and take that audio too, before the rows go. */
  const again = await readAccountRecordings(db, userId);
  if (!again.ok) return fail(502, cancelled > 0 ? "Your plan is cancelled, but your recordings didn’t load, so nothing else was deleted. Try again in a minute." : "Your recordings didn’t load, so nothing was deleted. Try again in a minute.");
  const extra = again.paths.filter((p) => !read.paths.includes(p));
  const goneExtra = await removeAudio(db, extra, cancelled);
  if (goneExtra) return goneExtra;

  // `u:<id>` and `checkout:u:<id>` alike; a uuid holds no LIKE wildcard.
  await db.from("rate_limits").delete().like("subject", `%u:${userId}`);

  const accountLeft =
    cancelled > 0
      ? "Your plan is cancelled, but the account didn’t delete. Try again in a minute."
      : "The account didn’t delete. Try again in a minute.";

  if (await removeCarried(db, userId)) return fail(502, accountLeft);

  // Last before the account goes, so a step that can still stop the
  // deletion never leaves an account whose Apple sign-in was revoked.
  await revokeApple(db, userId);

  /* One last read: a save that landed while Apple was being told still has a path on its row. */
  const last = await readAccountRecordings(db, userId);
  if (!last.ok) return fail(502, accountLeft);
  const leftover = last.paths.filter((p) => !read.paths.includes(p) && !extra.includes(p));
  const goneLast = await removeAudio(db, leftover, cancelled);
  if (goneLast) return goneLast;

  const del = await db.auth.admin.deleteUser(userId);
  if (del.error) {
    console.error("account delete: auth deletion failed", del.error.message);
    return fail(502, accountLeft);
  }

  return { ok: true };
}

/** Storage objects for these paths, a hundred at a time. Null when they went. */
async function removeAudio(db: SupabaseClient, paths: string[], cancelled: number): Promise<AccountDeletion | null> {
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await db.storage.from("audio").remove(paths.slice(i, i + 100));
    if (error) {
      console.error("account delete: audio removal failed", error.message);
      return {
        ok: false,
        status: 502,
        error: cancelled > 0
          ? "Your plan is cancelled, but your audio didn’t delete. Nothing else was touched; try again."
          : "Couldn’t delete your audio. Nothing else was touched; try again.",
      };
    }
  }
  return null;
}

/**
 * Step 3c: the account's Sign in with Apple token, revoked at Apple
 * (lib/apple-siwa.ts `revokeAppleTokens`, which never throws and logs
 * its own failures). One line for a revoke that went through, and one
 * for an account that used Apple with no token kept, which is the gap
 * a missing key (T8) leaves. Nothing personal in either.
 */
async function revokeApple(db: SupabaseClient, userId: string): Promise<void> {
  const outcome = await revokeAppleTokens(db, userId);
  if (outcome === "revoked") console.info(JSON.stringify({ evt: "apple.revoked" }));
  if (outcome !== "none") return;
  /* Whether the account signs in with Apple; null when it couldn't be read. */
  let used: boolean | null = null;
  try {
    const { data } = await db.auth.admin.getUserById(userId);
    if (data?.user) used = usedApple(data.user);
  } catch {
    used = null;
  }
  const key = siwaConfig() ? "set" : "missing";
  // A read that fails still leaves a line (review fix, security F4): this
  // may be an Apple account whose token was never kept, and the deletion
  // goes on either way.
  if (used === null) console.error(JSON.stringify({ evt: "apple.revoke_unknown", key }));
  else if (used) console.error(JSON.stringify({ evt: "apple.revoke_no_token", key }));
}

/** Whether an auth user signs in with Apple: an Apple identity, or Apple among its providers. */
function usedApple(user: {
  identities?: { provider?: string; id?: string; identity_data?: Record<string, unknown> }[] | null;
  app_metadata?: Record<string, unknown> | null;
}): boolean {
  if (appleSubsOf(user).length > 0) return true;
  const meta = user.app_metadata ?? {};
  const providers = Array.isArray(meta.providers) ? meta.providers : [];
  return meta.provider === "apple" || providers.includes("apple");
}

/**
 * The anonymous sessions a tester carried into this account (step 3b),
 * removed as the account is: their audio, their photo, their rate-limit rows, then
 * the auth user, whose cascade takes the rest. Only ids the auth service
 * says are still anonymous: a real account is never removed by another's
 * request. True when one could not be removed (the deletion stops there).
 */
async function removeCarried(db: SupabaseClient, userId: string): Promise<boolean> {
  // Read whole: `carried_from` is 0022's, and a server without it has none.
  const { data } = await db.from("testers").select("*").eq("user_id", userId).maybeSingle();
  const carried = ((data as { carried_from?: unknown } | null)?.carried_from ?? []) as unknown[];
  for (const id of carried) {
    if (typeof id !== "string" || id === userId) continue;
    const found = await db.auth.admin.getUserById(id);
    // Already gone (an earlier try got this far): nothing left to do.
    if (found.error || !found.data?.user) continue;
    if (!found.data.user.is_anonymous) continue;
    const { data: takes, error: readError } = await db
      .from("reps")
      .select("audio_path")
      .eq("user_id", id)
      .not("audio_path", "is", null);
    if (readError) {
      console.error("account delete: carried session's recordings unread", readError.message);
      return true;
    }
    const paths = (takes ?? []).map((r) => r.audio_path as string).filter(Boolean);
    for (let i = 0; i < paths.length; i += 100) {
      const { error } = await db.storage.from("audio").remove(paths.slice(i, i + 100));
      if (error) {
        console.error("account delete: carried session's audio removal failed", error.message);
        return true;
      }
    }
    const photo = await removeAvatars(db, id);
    if ("failed" in photo) {
      console.error("account delete: carried session's photo removal failed", photo.failed);
      return true;
    }
    await db.from("rate_limits").delete().like("subject", `%u:${id}`);
    const gone = await db.auth.admin.deleteUser(id);
    if (gone.error) {
      console.error("account delete: carried session's deletion failed", gone.error.message);
      return true;
    }
  }
  return false;
}
