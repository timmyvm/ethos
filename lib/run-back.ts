/**
 * Say it again (#533, docs/growth/casinos.md feature 4): after a close
 * finish the results' tap records again on the same topic, the next hand
 * at the same table, until the day's third take, where Ethos keeps the
 * stopping cue a casino takes away.
 */
export const RUN_BACK = "Say it again";
export const RUN_BACK_TAKES = 3;

/** Recordings on `now`'s local day, by the phone's own calendar. */
export function takenToday(reps: readonly { created_at: string }[], now: Date): number {
  const day = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const today = day(now);
  return reps.filter((r) => day(new Date(r.created_at)) === today).length;
}
