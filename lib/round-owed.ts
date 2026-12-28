/**
 * What a recording made outside the recorder is owed on the way out: the day's stripe, where it is
 * the first of the day, and the page of a badge, where it won one. The opening of Hostile Q&A is a
 * recording like any other, so the day is counted by it and the badge is on You; somebody who did the
 * brave thing first was shown neither, and found both by accident.
 *
 * It is worked out as the recorder works it out (app/rep/page.tsx), from the recordings read back with
 * this one in, and by the same rules: lib/streak-moment.ts, lib/result-won.ts, lib/groove-note.ts. What
 * cannot be read is not owed, and is never guessed.
 */

import type { AnalyzeResponse } from "@/app/api/analyze/route";
import { fetchReps, fetchRepSpine, type RepRow, type RepSpine } from "./client-data";
import { syncCoins } from "./coin-sync";
import { COIN_PER_STREAK_DAY, COMEBACK_BONUS, COMEBACK_COINS } from "./coins";
import { dayKey } from "./days";
import { syncFreezes } from "./freeze-sync";
import { grooveNote, type GrooveNote } from "./groove-note";
import { dayTurned, lastSpokeOn } from "./home";
import { keptCount } from "./kept-count";
import { keepLoud } from "./kept-grooves";
import { onRecordNow } from "./on-record";
import { phoneAccount } from "./phone-session";
import type { Groove } from "./record";
import { armReminder } from "./reminders";
import { leaveFresh } from "./result-fresh";
import { badgeNow } from "./result-won";
import { writeSpokeHint } from "./spoke-hint";
import { computeStreak, repairState, type RepairState } from "./streak";
import { longestEarlierRun, momentShownOn, streakMoment, type StreakMomentView } from "./streak-moment";

/** What there was before it. */
export interface Before { spine: RepSpine[]; repair: RepairState | null; at: Date }
export interface Owed {
  stripe: StreakMomentView | null;
  /** what the ledger paid for the day: "+1 coin" */
  coins: string | null;
  badge: { recordings: number; grooves: Groove[]; golds: Groove[][]; note: GrooveNote } | null;
}

/** Read as the page opens, before anybody has said anything. Null where it could not be, and then no day is called the first. */
export async function readBefore(): Promise<Before | null> {
  try {
    const spine = await fetchRepSpine();
    const sync = await syncFreezes(spine).catch(() => null);
    return { spine, repair: sync ? repairState(spine, sync.frozenDays) : null, at: new Date() };
  } catch {
    return null;
  }
}

/** What the day paid, as the page of the stripe says it. */
export const coinsLine = (paid: { granted: readonly string[]; cameBack: readonly string[] }, now: Date): string | null => {
  const n = (paid.granted.length > 0 ? COIN_PER_STREAK_DAY : 0) + (paid.cameBack.includes(dayKey(now)) ? COMEBACK_BONUS : 0);
  return n === COMEBACK_COINS ? `${n} coins for coming back` : n ? `+${n} coin${n === 1 ? "" : "s"}` : null;
};

/** The badge it won, on the record it went on. Null where it won none, or where not all of the record is to hand. */
export function badgeOwed(p: { take: AnalyzeResponse; lessonId: string; reps: RepRow[]; spine: RepSpine[]; voice: number[] | null }): Owed["badge"] {
  const { take, reps, spine } = p, m = take.metrics, id = take.repId;
  if (!id || take.scorable === false) return null;
  const badge = badgeNow({ id, reps, spine, was: keptCount(phoneAccount()) });
  if (!badge) return null;
  const on = onRecordNow({ spine, reps, mine: { id, created_at: reps.find((r) => r.id === id)?.created_at ?? new Date().toISOString(), lesson_id: p.lessonId, duration_s: m.durationS, fillers: m.fillers, pauses: m.pauses, voice: p.voice, beaten: false } });
  const note = on && grooveNote({ recordings: on.recordings, grooves: on.grooves, rows: on.rows, badge });
  return on && note ? { recordings: on.recordings, grooves: on.grooves, golds: on.golds, note } : null;
}

export async function owedAfter(p: { take: AnalyzeResponse; lessonId: string; before: Before | null; /** how loud it was, a bar at a time, out of a hundred */ voice: number[] | null }): Promise<Owed> {
  const now = new Date();
  const [reps, spine] = await Promise.all([fetchReps(), fetchRepSpine()]);
  const dates = spine.map((r) => new Date(r.created_at));
  const synced = await syncFreezes(spine).catch(() => null);
  const { streak, frozenDays, keptDays } = synced ?? { streak: computeStreak(dates), frozenDays: [] as Date[], keptDays: [] as Date[] };
  const { before } = p;
  const stripe = streakMoment({
    streak,
    before: before && { didToday: computeStreak(before.spine.map((r) => new Date(r.created_at)), before.at).didToday && !dayTurned(before.at, now), repair: before.repair },
    repDates: dates, frozenDays, keptDays,
    repair: synced ? repairState(spine, frozenDays) : null,
    now, shownOn: momentShownOn(),
    /* a best run and a day off are only called that from a read that had the days off in it */
    ...(synced ? { longestEarlierRun: longestEarlierRun(dates, [...frozenDays, ...keptDays], now) } : {}),
    ...(synced?.purchased !== undefined ? { freezes: { purchased: synced.purchased } } : {}),
  });
  const paid = await syncCoins(reps.map((r) => new Date(r.created_at))).catch(() => null);
  /* today's reminder is not rung at somebody who has talked, and Today knows it from its first frame, with the groove still to be cut on it */
  void armReminder({ streak: streak.current, didToday: streak.didToday });
  writeSpokeHint(lastSpokeOn(spine));
  if (p.take.repId && p.take.scorable !== false) { keepLoud(p.take.repId, p.voice); leaveFresh(p.take.repId); }
  return { stripe, coins: paid && coinsLine(paid, now), badge: badgeOwed({ ...p, reps, spine }) };
}
