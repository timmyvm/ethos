-- The take log (DECISIONS #546, scale audit M9, future.md Next up 3).
--
-- One row per take /api/analyze answered: the stage times and the
-- coach's billed tokens that lib/analyze-timing.ts already writes to
-- the function's log as one line (#508). That log lives an hour on
-- Vercel's Hobby plan, so a week of takes could never be read; this
-- keeps it. Nothing personal by construction: no user id, no client id,
-- no transcript, no file name, no address. The columns are the line's
-- own keys and nothing else.
--
-- Written and read only with the service role (the analyze route after
-- it answers, /api/active for the founder's daily sums): row security on
-- and no policy, so a browser can neither read nor write it.

create table if not exists public.take_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  status smallint not null,
  duplicate boolean not null default false,
  mode text check (mode is null or mode in ('daily', 'boss')),
  region text,
  audio_kb integer,
  take_s real,
  upload_ms integer,
  gate_ms integer,
  whisper_ms integer,
  coach_ms integer,
  coach_attempts smallint not null default 0,
  coach_in_tok integer not null default 0,
  coach_cache_read_tok integer not null default 0,
  coach_cache_write_tok integer not null default 0,
  coach_out_tok integer not null default 0,
  coach_error text,
  save_ms integer,
  total_ms integer not null
);

alter table public.take_log enable row level security;
revoke all on public.take_log from public, anon, authenticated;

create index if not exists take_log_at_idx on public.take_log (at);

comment on table public.take_log is
  'One row per analyzed take: stage times and coach tokens, nothing personal (#546). Service role only.';
