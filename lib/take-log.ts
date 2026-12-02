/**
 * The take log (#546, migration 0040): `analyze.stages` (#508) kept as a
 * row, so a week of takes can be read where Vercel's log keeps an hour.
 * The row is the line's own keys (lib/analyze-timing.ts `stageLine`) and
 * nothing else: nothing personal by construction.
 *
 * And the founder's read of it on /active: per day, how many takes, how
 * long each part of the wait took, and what each take used (audio
 * minutes for Whisper, the coach's billed tokens). Turning those into
 * dollars waits on confirmed rates; nothing here guesses a price.
 */

import type { StageReport } from "./analyze-timing";
import { addDays, zoneDayKey } from "./tester-days";

/** The table's row, as written. */
export interface TakeLogRow {
  status: number;
  duplicate: boolean;
  mode: "daily" | "boss" | null;
  region: string | null;
  audio_kb: number | null;
  take_s: number | null;
  upload_ms: number | null;
  gate_ms: number | null;
  whisper_ms: number | null;
  coach_ms: number | null;
  coach_attempts: number;
  coach_in_tok: number;
  coach_cache_read_tok: number;
  coach_cache_write_tok: number;
  coach_out_tok: number;
  coach_error: string | null;
  save_ms: number | null;
  total_ms: number;
}

/** The report as the table's row: the same keys `stageLine` writes, less its event name. */
export function takeLogRow(r: StageReport): TakeLogRow {
  return {
    status: r.status,
    duplicate: r.duplicate,
    mode: r.mode,
    region: r.region,
    audio_kb: r.audioKB,
    take_s: r.takeS,
    upload_ms: r.uploadMs,
    gate_ms: r.gateMs,
    whisper_ms: r.whisperMs,
    coach_ms: r.coachMs,
    coach_attempts: r.coachAttempts,
    coach_in_tok: r.coachTokens.input,
    coach_cache_read_tok: r.coachTokens.cacheRead,
    coach_cache_write_tok: r.coachTokens.cacheWrite,
    coach_out_tok: r.coachTokens.output,
    coach_error: r.coachError,
    save_ms: r.saveMs,
    total_ms: r.totalMs,
  };
}

/** How many days /active reads back. */
export const TAKE_LOG_DAYS = 7;

export interface TakeDay {
  /** "YYYY-MM-DD" on the page's calendar. */
  day: string;
  /** Takes answered 200 and not a resend: the ones that cost a read. */
  takes: number;
  /** Answers that were not 200. */
  failed: number;
  /** Medians over the day's takes, in ms; null with no takes. */
  whisperMs: number | null;
  coachMs: number | null;
  totalMs: number | null;
  /** The slowest one in ten, end to end. */
  totalP90Ms: number | null;
  /** Audio sent to Whisper, in minutes, over the day. */
  audioMin: number;
  /** The coach's billed tokens over the day. */
  tokens: { input: number; cacheRead: number; cacheWrite: number; output: number };
}

function quantile(xs: number[], q: number): number | null {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
}

/** The last `TAKE_LOG_DAYS` days, newest first, each day's takes summed on the zone's calendar. */
export function takeDays(
  rows: readonly (TakeLogRow & { at: string })[],
  now: Date,
  zone: string,
  count: number = TAKE_LOG_DAYS
): TakeDay[] {
  const today = zoneDayKey(now, zone);
  const days = Array.from({ length: count }, (_, i) => addDays(today, -i));
  const byDay = new Map<string, (TakeLogRow & { at: string })[]>(days.map((d) => [d, []]));
  for (const r of rows) byDay.get(zoneDayKey(r.at, zone))?.push(r);
  return days.map((day) => {
    const all = byDay.get(day) ?? [];
    const ok = all.filter((r) => r.status === 200 && !r.duplicate);
    const ms = (pick: (r: TakeLogRow) => number | null) => ok.map(pick).filter((v): v is number => typeof v === "number");
    const sum = (pick: (r: TakeLogRow) => number) => ok.reduce((n, r) => n + pick(r), 0);
    return {
      day,
      takes: ok.length,
      failed: all.filter((r) => r.status !== 200).length,
      whisperMs: quantile(ms((r) => r.whisper_ms), 0.5),
      coachMs: quantile(ms((r) => r.coach_ms), 0.5),
      totalMs: quantile(ms((r) => r.total_ms), 0.5),
      totalP90Ms: quantile(ms((r) => r.total_ms), 0.9),
      audioMin: Math.round((sum((r) => r.take_s ?? 0) / 60) * 10) / 10,
      tokens: {
        input: sum((r) => r.coach_in_tok),
        cacheRead: sum((r) => r.coach_cache_read_tok),
        cacheWrite: sum((r) => r.coach_cache_write_tok),
        output: sum((r) => r.coach_out_tok),
      },
    };
  });
}
