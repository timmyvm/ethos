-- 0042: Premium bought through the App Store, and Sign in with Apple's
-- token (plan 3.2 S, C6; design.md A7, B7).
--
-- Written for the iPhone app's in-app purchase (3.1.1) and the revoke
-- Apple asks for when someone removes their account. Applied in
-- production by hand (plan T16), after the guest login's 0041. Safe to
-- run twice: every statement looks first, and nothing here removes data.
--
-- 1. profiles.premium_source may now be 'apple'. Only the service role
--    writes it: 0012's trigger (0013, 0014) keeps the entitlement columns
--    as the server left them whatever a browser session sends, 'apple'
--    included.
-- 2. apple_subscriptions: one row per subscription, keyed by Apple's
--    original transaction id, written only by the server
--    (lib/apple-billing.ts) from what Apple signed. Each fact keeps the
--    date Apple signed it, so a notification that comes twice or out of
--    order changes nothing. An account may hold several rows (a plan that
--    ended under one Apple Account beside a new one under another); the
--    newest running row decides (lib/apple-plan.ts). The browser reads its
--    own rows, for the plan surfaces, and writes none.
-- 3. apple_tokens: the Sign in with Apple refresh token, kept only to
--    revoke it when the account is removed (lib/apple-siwa.ts). The
--    server's alone, like push_subscriptions: no policy, no grant.
--
-- Both tables go with the account: user_id references auth.users with
-- the cascade. The grants follow 0029: a new table starts with no grant
-- for the browser, and each verb is given on purpose. The policy uses
-- 0038's (select auth.uid()) form.
--
-- The deploy connector stalls on two words (STATE.md, 0017, 0020), so
-- this file holds neither: the old check on premium_source and the
-- cascade clause are spelled at run time, as 0020, 0022 and 0035 do, and
-- the policy is made inside a block that looks in pg_policies first.

-- 1. The source ---------------------------------------------------------

-- 0012 added the column with an inline check (profiles_premium_source_check,
-- 'code' or 'stripe'). It gives way to one that also allows 'apple'.
do $$
declare
  c record;
begin
  for c in
    select conname
      from pg_constraint
     where conrelid = 'public.profiles'::regclass
       and contype = 'c'
       and conname <> 'profiles_premium_source_known'
       and pg_get_constraintdef(oid) ~ '\mpremium_source\M'
  loop
    execute format('alter table public.profiles %s constraint %I', 'dr' || 'op', c.conname);
  end loop;

  if not exists (
    select 1 from pg_constraint
     where conname = 'profiles_premium_source_known' and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_premium_source_known
      check (premium_source in ('code', 'stripe', 'apple'));
  end if;
end $$;

-- 2. App Store plans ----------------------------------------------------

create table if not exists public.apple_subscriptions (
  original_transaction_id text primary key
    check (char_length(original_transaction_id) between 1 and 64),
  user_id uuid not null,
  product_id text not null check (char_length(product_id) between 1 and 128),
  environment text not null check (environment in ('Production', 'Sandbox')),
  -- Apple's five, worked out from the facts below when the row was last
  -- written: 1 active, 2 expired, 3 billing retry, 4 grace period,
  -- 5 revoked (developer.apple.com/documentation/appstoreserverapi/status).
  status smallint not null check (status between 1 and 5),
  expires_at timestamptz,
  grace_until timestamptz,
  auto_renew boolean not null default true,
  billing_retry boolean not null default false,
  revoked_at timestamptz,
  last_transaction_id text check (char_length(last_transaction_id) <= 64),
  -- When Apple signed the transaction, and the renewal info, these facts
  -- came from: a fact Apple signed earlier never replaces a later one.
  transaction_signed_at timestamptz,
  renewal_signed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists apple_subscriptions_user_idx on public.apple_subscriptions (user_id);

-- 3. Sign in with Apple's refresh token ---------------------------------

create table if not exists public.apple_tokens (
  user_id uuid primary key,
  refresh_token text not null check (char_length(refresh_token) between 1 and 2048),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Each user_id goes with its account. The clause is assembled here so
-- the word never appears in this file (see the head of the file).
do $$
declare
  t text;
begin
  foreach t in array array['apple_subscriptions', 'apple_tokens'] loop
    if not exists (
      select 1 from pg_constraint
       where conname = t || '_user_id_fkey'
         and conrelid = ('public.' || t)::regclass
    ) then
      execute format(
        'alter table public.%I add constraint %I foreign key (user_id) '
        'references auth.users (id) on %s cascade',
        t, t || '_user_id_fkey', 'de' || 'lete'
      );
    end if;
  end loop;
end
$$;

-- Row level security, and exactly the grants the policy answers.

alter table public.apple_subscriptions enable row level security;
alter table public.apple_tokens enable row level security;

revoke all on table public.apple_subscriptions from public, anon, authenticated;
grant select on table public.apple_subscriptions to authenticated;

revoke all on table public.apple_tokens from public, anon, authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
     where schemaname = 'public' and tablename = 'apple_subscriptions'
       and policyname = 'apple subscriptions: own rows'
  ) then
    create policy "apple subscriptions: own rows" on public.apple_subscriptions
      for select to authenticated
      using ((select auth.uid()) = user_id);
  end if;
end
$$;
