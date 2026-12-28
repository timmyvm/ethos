-- 0044: how loud a recording was, kept with it (docs/duo/plan.md, 1a: "how loud
-- each part was is not stored today").
--
-- Every recording is a groove on the record on Today, and a groove is as tall as
-- they were loud. The phone has always measured that, twenty times a second, and
-- sent it to be scored (lib/envelope.ts: a gap with a sound in it is not a pause),
-- and then it was thrown away, so the grooves were made up from the pauses. Now
-- /api/analyze boils it down to forty eight numbers and stores them with the row
-- (lib/envelope.ts voiceOf, lib/db.ts saveRep): nought to a hundred, first second to
-- last, against the quiet and the loud of that same recording. The envelope itself
-- is still not kept. Nothing can be heard in forty eight numbers and no word can be
-- read out of them.
--
-- One nullable column. Everything recorded before this keeps null, and so does a
-- recording with nothing true to keep (an upload, one the phone did not hear all
-- of): its groove is drawn from its pauses, as it is today. The policies on reps
-- already cover a new column: a person reads only their own rows, and only the
-- server writes one. The check holds what the server writes to the shape every
-- reader draws from.
--
-- Additive and idempotent, and it touches no row. Until it is applied the app works
-- as it does now: saveRep stores the recording without it, and the lists read it
-- back without it (lib/client-data.ts, 42703 or PGRST204).

alter table public.reps add column if not exists voice smallint[];

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'reps_voice_shape' and conrelid = 'public.reps'::regclass
  ) then
    alter table public.reps
      add constraint reps_voice_shape
      check (
        voice is null
        or (cardinality(voice) = 48 and array_position(voice, null) is null and 0 <= all (voice) and 100 >= all (voice))
      );
  end if;
end $$;

comment on column public.reps.voice is
  'How loud it was, 48 numbers from its first second to its last, 0 to 100 against its own quiet and loud (lib/envelope.ts voiceOf). Null before 0044 and where there was nothing true to keep.';
