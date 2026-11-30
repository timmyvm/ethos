/**
 * When inside the person's reminder window the push goes (#529).
 *
 * Timothy, 30 Nov: "I only want to send them notifications when they're
 * home ... no one's going to do this on the train. Say the user picks
 * 5 to 7. From 5 to 7, when are people most likely to be at home? If it's
 * 7 pm, send the notification at 7 pm." The research is
 * docs/growth/notify-at-home.md. A web app cannot know where a phone is,
 * so the rule leans on two things it does know:
 *
 *  - Where people are by hour: the share at home on a weekday and a
 *    weekend, 16:00 to 22:00 (ONS time use, England and Wales, 2023; no
 *    Australian hourly figure exists). Outside those hours there is no
 *    data, and the window's first hour stands, as before.
 *  - The person: the start of their first recording each day for 28
 *    days. Speaking out loud is the evidence they were somewhere private.
 *    A week old counts half, the newest day double (Duolingo's anchor:
 *    about when you last practised), and trust in it rises over four days.
 *
 * The window is the chosen hour and the two after it, less quiet hours:
 * "5 to 7 pm" sends at 5, 6 or 7. The clock ticks hourly (HH:01), so the
 * push takes the hour nearest LEAD_MIN before the time they usually start,
 * and never one inside ten minutes of it: the cue, not an echo.
 *
 * Not here yet (the proposal's §6): a recording the push itself caused
 * counting half, and one day in ten moved to learn. Both want a log of
 * when each push went, which needs a migration; with six subscribers the
 * day key on the subscription is all there is.
 */

/** Weekday, weekend share at home, by local hour (§2 of the research). */
export const AT_HOME: Readonly<Record<number, readonly [number, number]>> = {
  16: [58, 68],
  17: [65, 74],
  18: [73, 78],
  19: [76, 78],
  20: [83, 82],
  21: [88, 88],
};

/** The chosen hour and this many after it. */
export const WINDOW_HOURS = 2;
/** The push comes this long before they usually start. */
export const LEAD_MIN = 20;
export const HISTORY_DAYS = 28;
const HALF_LIFE_DAYS = 7;
const FULL_TRUST_DAYS = 4;

/** One day's first recording, in the person's local time. */
export type First = { minute: number; ageDays: number; weekend: boolean };

function quiet(h: number, from: number, to: number): boolean {
  if (from === to) return false;
  return from < to ? h >= from && h < to : h >= from || h < to;
}

/** The hours a window can ring in: the chosen one and two after, never quiet, never past midnight. */
export function windowHours(from: number, quietFrom: number, quietTo: number): number[] {
  const out: number[] = [];
  for (let h = from; h <= Math.min(23, from + WINDOW_HOURS); h++) if (!quiet(h, quietFrom, quietTo)) out.push(h);
  return out;
}

/** The window's hour with the most people at home; its first where the data is silent. */
export function priorHour(hours: readonly number[], weekend: boolean): number {
  let best = hours[0];
  for (const h of hours) {
    const share = AT_HOME[h]?.[weekend ? 1 : 0];
    const top = AT_HOME[best]?.[weekend ? 1 : 0];
    if (share !== undefined && (top === undefined || share > top)) best = h;
  }
  return best;
}

/**
 * Each local day's first recording start, for the days before today.
 * `starts` are instants; `tzOffset` is Date.getTimezoneOffset()'s minutes.
 */
export function firstsByDay(starts: readonly Date[], tzOffset: number, now: Date): First[] {
  const local = (d: Date) => new Date(d.getTime() - tzOffset * 60_000);
  const today = Math.floor(local(now).getTime() / 86_400_000);
  const byDay = new Map<number, number>();
  for (const s of starts) {
    const l = local(s);
    const day = Math.floor(l.getTime() / 86_400_000);
    if (day >= today || today - day > HISTORY_DAYS) continue;
    const minute = l.getUTCHours() * 60 + l.getUTCMinutes();
    byDay.set(day, Math.min(byDay.get(day) ?? Infinity, minute));
  }
  return [...byDay].map(([day, minute]) => {
    const dow = new Date(day * 86_400_000).getUTCDay();
    return { minute, ageDays: today - day, weekend: dow === 0 || dow === 6 };
  });
}

export function weightedMedian(values: readonly number[], weights: readonly number[]): number {
  const pairs = values.map((v, i) => [v, weights[i]] as const).sort((a, b) => a[0] - b[0]);
  const half = pairs.reduce((s, [, w]) => s + w, 0) / 2;
  let run = 0;
  for (const [v, w] of pairs) {
    run += w;
    if (run >= half) return v;
  }
  return pairs[pairs.length - 1]?.[0] ?? 0;
}

/**
 * The hour to ring today. Days of today's kind (weekday or weekend) when
 * there are two or more, else every day at half trust.
 */
export function sendHour(hours: readonly number[], weekend: boolean, firsts: readonly First[]): number {
  const prior = priorHour(hours, weekend);
  const same = firsts.filter((f) => f.weekend === weekend);
  const pool = same.length >= 2 ? same : firsts;
  if (pool.length === 0) return prior;
  const trust = (Math.min(pool.length, FULL_TRUST_DAYS) / FULL_TRUST_DAYS) * (pool === same ? 1 : 0.5);
  const newest = Math.min(...pool.map((f) => f.ageDays));
  const weights = pool.map((f) => 0.5 ** (f.ageDays / HALF_LIFE_DAYS) * (f.ageDays === newest ? 2 : 1));
  const usual = weightedMedian(pool.map((f) => f.minute), weights);
  const target = prior * 60 + trust * (usual - LEAD_MIN - prior * 60);
  // The window's hour nearest the target, the earlier on a tie.
  let i = 0;
  hours.forEach((h, k) => {
    if (Math.abs(h * 60 - target) < Math.abs(hours[i] * 60 - target)) i = k;
  });
  // A habit trusted enough is never rung at, or after, its own start.
  if (trust >= 0.5 && i > 0 && hours[i] * 60 > usual - LEAD_MIN / 2) i--;
  return hours[i];
}

/** "5 to 7 pm" from a labeller's "5 pm" and "7 pm"; "18:00 to 20:00" where there is no shared word. */
export function windowWords(label: (h: number) => string, hours: readonly number[]): string {
  if (hours.length === 0) return "";
  const a = label(hours[0]);
  if (hours.length === 1) return a;
  const b = label(hours[hours.length - 1]);
  const tail = (s: string) => s.match(/\s\D+$/)?.[0] ?? "";
  return tail(a) && tail(a) === tail(b) ? `${a.slice(0, -tail(a).length)} to ${b}` : `${a} to ${b}`;
}
