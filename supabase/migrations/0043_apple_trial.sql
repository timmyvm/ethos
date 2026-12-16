-- 0043: the App Store plan's free trial (paywall v2 plan 5.3, section 9).
--
-- Written for paywall v2's 7-day free trial (DECISIONS #764), an App
-- Store introductory offer. Applied in production by hand once 1.0.0 is
-- approved and released, before the code that writes these columns
-- reaches main (future.md, paywall v2 release step 1; plan 5.3, the
-- deploy order). In production: apply this file, run
-- `notify pgrst, 'reload schema';` so PostgREST's cache has the three
-- columns before any code writes them, then read them back with step 1's
-- read-only information_schema.columns query, which returns three rows
-- (cancelled_in_trial_at timestamptz, nullable, no default; in_trial
-- boolean, not null, default false; trial_started_at timestamptz,
-- nullable, no default). scripts/check-apple-sql.mjs runs every migration
-- on an in-memory PGlite and never reaches production: it proves this
-- file, twice over, and is never proof of production (#773, #782, #789).
-- Safe to run twice: every statement looks first, and nothing here
-- removes data.
--
-- apple_subscriptions (0042) gains three facts, each written only by the
-- server (lib/apple-billing.ts) from the transaction Apple signed, where
-- offerType 1 with offerDiscountType FREE_TRIAL is an introductory free
-- trial:
--   - trial_started_at: when the trial was bought. Set once, never
--     cleared: the trial starts a day's count (plan section 9).
--   - in_trial: the latest transaction the row holds was the trial's.
--     It follows that transaction, so the first paid renewal clears it.
--   - cancelled_in_trial_at: when auto-renew first went off while
--     in_trial was true. For counting only.
--
-- Rows from before stay as they are: no trial (in_trial false, the two
-- dates null), which is true of every plan bought before the offer
-- exists. The browser's grant is 0042's (select on its own rows), so a
-- session reads the new columns of its own rows and writes none. Nothing
-- here touches the policy, the grants or the cascade.
--
-- The deploy connector stalls on two words (STATE.md, 0017, 0020), so
-- this file holds neither, comments included (lib/migrations.test.ts).

alter table public.apple_subscriptions
  add column if not exists trial_started_at timestamptz;

alter table public.apple_subscriptions
  add column if not exists in_trial boolean not null default false;

alter table public.apple_subscriptions
  add column if not exists cancelled_in_trial_at timestamptz;

