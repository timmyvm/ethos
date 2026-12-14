-- The guest login (docs/guest-login.md): one shared email and password
-- for TestFlight and App Review that signs each device into a brand-new
-- account of its own, wiped when it signs out and swept after 7 days.
--
-- 1. public.guest_login: the one row app/api/guest checks a password
--    against. The repository is public, so the password is never in it:
--    the row holds only its scrypt hash, inserted by hand in the SQL
--    editor (docs/guest-login.md says how), never by this file. Row
--    security on, no policy, and no grant to the browser's roles: only
--    the service role reads it.
--
-- 2. Reserved addresses, held by the database itself: guest@speakethos.com
--    and every address at guest.speakethos.com. No auth user may hold or
--    move to one, except a guest account the server made, whose address
--    names its own id (guest-<id>@guest.speakethos.com: a sign-up cannot
--    choose its id, the admin API can). A sign-up with one fails before
--    any mail is sent, a Google account with one cannot be made or
--    linked, and a guest account links no other way in and never changes
--    its address. The app refuses all of these before they reach the
--    auth server too (lib/guest-address.ts); this is the part a script
--    calling the auth server directly cannot get past. It holds writes
--    only: mail the auth server sends without writing an address (a
--    reset or magic link asked for an existing guest address) or before
--    the write these triggers refuse (an email change to a reserved
--    address) still goes, so docs/guest-login.md's Going live makes
--    guest.speakethos.com unable to take mail.
--
-- 3. public.guest_accounts() and public.guest_account_page(): the guest
--    accounts the server made, flag and address both, oldest first: what
--    the 7-day sweep and /active's counts read (service role only).
--
-- Safe to run twice.

create table if not exists public.guest_login (
  email text primary key check (email = lower(btrim(email)) and email like '_%@_%'),
  -- scrypt:<saltHex>:<hashHex>, node crypto.scrypt, N 16384, r 8, p 1, 32 bytes.
  pass_hash text not null check (pass_hash ~ '^scrypt:([0-9a-f]{2}){8,}:[0-9a-f]{64}$'),
  daily_cap integer not null default 40 check (daily_cap between 0 and 1000),
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

-- One row at most.
create unique index if not exists guest_login_one_row on public.guest_login ((true));

alter table public.guest_login enable row level security;
revoke all on public.guest_login from public, anon, authenticated;

comment on table public.guest_login is
  'The guest login (docs/guest-login.md): one row, the password as a scrypt hash only. Service role only.';

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- An address nobody signs up with: the guest login itself, or any on the guest domain.
create or replace function private.reserved_email(addr text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    lower(btrim(addr)) = 'guest@speakethos.com'
      or lower(btrim(addr)) like '%@guest.speakethos.com'
      or lower(btrim(addr)) like '%.guest.speakethos.com',
    false
  )
$$;

-- The one address a guest account may hold: its own id's.
create or replace function private.guest_address(uid uuid)
returns text
language sql
immutable
set search_path = ''
as $$
  select 'guest-' || uid::text || '@guest.speakethos.com'
$$;

create or replace function private.guard_user_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.reserved_email(new.email) then
    if tg_op = 'UPDATE' and old.email is not distinct from new.email then
      null; -- unchanged: a write to some other column
    elsif tg_op = 'INSERT' and lower(new.email) = private.guest_address(new.id) then
      null; -- a guest account the server made
    else
      raise exception 'reserved email address' using errcode = 'P0001';
    end if;
  end if;
  if private.reserved_email(new.email_change)
     and (tg_op = 'INSERT' or new.email_change is distinct from old.email_change) then
    raise exception 'reserved email address' using errcode = 'P0001';
  end if;
  -- A guest account keeps the address it was made with.
  if tg_op = 'UPDATE' and private.reserved_email(old.email)
     and coalesce(new.email_change, '') <> ''
     and new.email_change is distinct from old.email_change then
    raise exception 'a guest account keeps its address' using errcode = 'P0001';
  end if;
  return new;
end
$$;

create or replace function private.guard_identity_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  addr text := new.identity_data ->> 'email';
  own text;
begin
  select u.email into own from auth.users u where u.id = new.user_id;
  if private.reserved_email(addr)
     and not (new.provider = 'email' and lower(addr) = private.guest_address(new.user_id)) then
    raise exception 'reserved email address' using errcode = 'P0001';
  end if;
  if private.reserved_email(own) and new.provider <> 'email' then
    raise exception 'a guest account links no other way in' using errcode = 'P0001';
  end if;
  return new;
end
$$;

revoke all on function private.reserved_email(text) from public, anon, authenticated;
revoke all on function private.guest_address(uuid) from public, anon, authenticated;
revoke all on function private.guard_user_email() from public, anon, authenticated;
revoke all on function private.guard_identity_email() from public, anon, authenticated;

-- The auth server's own role fires these triggers.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    grant usage on schema private to supabase_auth_admin;
    grant execute on function private.guard_user_email() to supabase_auth_admin;
    grant execute on function private.guard_identity_email() to supabase_auth_admin;
  end if;
end
$$;

-- A host that refuses triggers on its auth tables fails this whole file,
-- loudly, rather than leaving a notice to scroll past: without them a
-- script calling the auth server with the public key signs up as a
-- reserved address, and the app's own checks are only a form's. Nothing
-- here is applied then (the SQL editor and `supabase db push` both run a
-- file as one transaction), so the guest login stays off: with no row,
-- every guest sign-in reads "The guest login is off." docs/guest-login.md's
-- Going live checks both triggers are there.
create or replace trigger guard_reserved_email
  before insert or update of email, email_change on auth.users
  for each row execute function private.guard_user_email();
create or replace trigger guard_reserved_email
  before insert or update of identity_data, provider on auth.identities
  for each row execute function private.guard_identity_email();

-- An account that already holds a reserved address and is not a guest
-- the server made: the guest login can never reach it. Said here, never
-- removed by this file.
do $$
declare
  n integer;
begin
  select count(*) into n from auth.users u
   where private.reserved_email(u.email) and lower(u.email) <> private.guest_address(u.id);
  if n > 0 then
    raise notice 'guest_login: % account(s) already hold a reserved address; remove them by hand (docs/guest-login.md)', n;
  end if;
end
$$;

-- The guest accounts the server made: the flag in app_metadata, which
-- only the service role can set, and the address naming the account's
-- own id. Oldest first; `p_older_than_hours` 0 is all of them. What the
-- 7-day sweep reads.
create or replace function public.guest_accounts(p_older_than_hours integer default 0, p_limit integer default 1000)
returns table (id uuid, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, u.created_at
    from auth.users u
   where u.raw_app_meta_data ->> 'guest_login' = 'true'
     and lower(u.email) = private.guest_address(u.id)
     and u.created_at < now() - make_interval(hours => greatest(p_older_than_hours, 0))
   order by u.created_at, u.id
   limit least(greatest(p_limit, 0), 1000)
$$;
revoke all on function public.guest_accounts(integer, integer) from public, anon, authenticated;
grant execute on function public.guest_accounts(integer, integer) to service_role;

-- The same accounts, every one, a page of 1000 (PostgREST's max_rows) at
-- a time: each page starts after the last row's (created_at, id), so
-- /active leaves out every guest account however many a stalled sweep
-- has left (lib/guest-accounts.ts `guestAccountIds`).
create or replace function public.guest_account_page(p_after_created timestamptz default null, p_after_id uuid default null)
returns table (id uuid, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, u.created_at
    from auth.users u
   where u.raw_app_meta_data ->> 'guest_login' = 'true'
     and lower(u.email) = private.guest_address(u.id)
     and (p_after_created is null
          or (u.created_at, u.id) > (p_after_created, coalesce(p_after_id, '00000000-0000-0000-0000-000000000000'::uuid)))
   order by u.created_at, u.id
   limit 1000
$$;
revoke all on function public.guest_account_page(timestamptz, uuid) from public, anon, authenticated;
grant execute on function public.guest_account_page(timestamptz, uuid) to service_role;
