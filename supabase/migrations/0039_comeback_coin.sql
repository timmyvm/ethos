-- Comeback pays most (DECISIONS #535, docs/growth/casinos.md feature 6).
--
-- The first day someone speaks after a day they didn't pays 3 coins:
-- the streak_day 1 and a 'comeback' row of 2 beside it. lib/coins.ts
-- decides the day on the phone's local calendar (`comebackDays`);
-- lib/coin-sync.ts writes the row.
--
-- WHAT THE POLICY CAN AND CANNOT CHECK. It cannot see the phone's zone,
-- so it cannot name "yesterday" exactly. What it can check is the one
-- thing every real comeback has: a recording near the day whose previous
-- recording is at least 23 hours older (a whole local day sits between
-- them; 23, not 24, for the night the clocks go forward). That is
-- necessary, not sufficient, the same bargain 0011 made for the week's
-- coin: the row cannot be minted for a day with no recording, nor for a
-- day that followed one spoken a few hours before, nor before the day it
-- shipped, nor twice for one recording. The unique (user_id, reason,
-- earned_on) index from 0005 caps it at one a day.

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'coin_ledger_comeback_amount') then
    alter table public.coin_ledger add constraint coin_ledger_comeback_amount
      check (reason <> 'comeback' or amount = 2);
  end if;
end $$;

-- Whether the caller was paid a comeback on a day or either side of it.
-- A rule on coin_ledger may not read coin_ledger (Postgres calls that
-- recursion), so the read is this function's, as its owner. It answers
-- only about the caller (auth.uid() inside), which they can read anyway.
create or replace function public.comeback_paid_near(day date)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.coin_ledger c
    where c.user_id = (select auth.uid())
      and c.reason = 'comeback'
      and c.earned_on between day - 1 and day + 1
  )
$$;
revoke all on function public.comeback_paid_near(date) from public, anon;
grant execute on function public.comeback_paid_near(date) to authenticated;

-- 0038's rule word for word, with the comeback as its third branch.
alter policy "own coins insert" on public.coin_ledger
  with check (
    (select auth.uid()) = user_id
    and kind = 'earned'
    and earned_on is not null
    and (
      (
        reason = 'streak_day'
        and amount = 1
        and exists (
          select 1
          from public.reps r
          where r.user_id = (select auth.uid())
            and r.created_at >= (earned_on - 1)::timestamptz
            and r.created_at < (earned_on + 2)::timestamptz
        )
      )
      or
      (
        reason = 'challenge_week'
        and amount = 1
        and earned_on = (date_trunc('week', earned_on::timestamp))::date
        and exists (
          select 1
          from generate_series(-48, 56) as q(n)
          where (
            select count(distinct ((r.created_at at time zone 'utc') + q.n * interval '15 minutes')::date)
            from public.reps r
            where r.user_id = (select auth.uid())
              and r.created_at >= (earned_on - 1)::timestamptz
              and r.created_at < (earned_on + 8)::timestamptz
              and (r.created_at at time zone 'utc') + q.n * interval '15 minutes' >= earned_on
              and (r.created_at at time zone 'utc') + q.n * interval '15 minutes' < earned_on + 7
          ) >= 5
        )
      )
      or
      (
        reason = 'comeback'
        and amount = 2
        and earned_on >= date '2026-12-02'
        -- Two comebacks are never a day apart (the second needs the
        -- first's day empty), so one recording, which can sit on two
        -- local days across the zones, is paid once.
        and not public.comeback_paid_near(earned_on)
        and exists (
          select 1
          from public.reps r
          where r.user_id = (select auth.uid())
            -- The local day in every zone from -12 to +14, no wider.
            and r.created_at >= earned_on::timestamptz - interval '14 hours'
            and r.created_at < earned_on::timestamptz + interval '36 hours'
            and exists (
              select 1 from public.reps p
              where p.user_id = r.user_id and p.created_at < r.created_at
            )
            and not exists (
              select 1 from public.reps p
              where p.user_id = r.user_id
                and p.created_at < r.created_at
                and p.created_at > r.created_at - interval '23 hours'
            )
        )
      )
    )
  );
