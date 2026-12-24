/**
 * Today, worked out (app/page.tsx draws it, components/home/ is its parts).
 *
 * The whole of the page is one thing to do, so nearly all of this file is words
 * and one order: what the number at the top says, what stands over the topic, and
 * which one thing takes the row under the record. No reads and no React: every
 * state is something a test can hold (lib/home.test.ts).
 */

import { LESSONS } from "@/content/lessons";
import type { Pool } from "@/content/portfolio";
import type { TraitId } from "@/content/traits";
import { dayKey } from "./days";
import { BOSS_ASK_LINE, BOSS_NAME } from "./home-modes";
import { DAILY_GRANT } from "./metering";
import { isOnRecord, isWhole, lifeOf, markWord, skillOf, type Filed, type Life, type Said } from "./life";
import { lastTopicOf, talkHref, talkOf, type Talk } from "./next-practice";
import { landedPause, type MarkedPause } from "./pause-mark";
import { BAND } from "./record";
import type { TopicShape } from "./topics";

/* ----------------------------------------------------------- the top of it */

/** Their Ethos number: the newest there is, and how far up it is on their first. Nobody is ever told how far down. */
export function headOf(rows: readonly { created_at: string; ethos_index: number | null }[]): { number: number | null; up: number } {
  let first: { at: string; n: number } | null = null;
  let last: { at: string; n: number } | null = null;
  for (const { created_at: at, ethos_index: n } of rows) {
    if (n === null) continue;
    if (!first || at < first.at) first = { at, n };
    if (!last || at >= last.at) last = { at, n };
  }
  return { number: last?.n ?? null, up: first && last ? Math.max(0, last.n - first.n) : 0 };
}

const many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/**
 * The days in a row beside his tail, for somebody who cannot see it: the stripe at its
 * tip is empty until today is spoken, and this says so. `held` when today's only
 * recording is the one that has not been sent: it counts from when it was made.
 */
export const daysWords = (run: number, today: boolean, held = false): string => `${many(run, "day")} in a row${today ? "" : held ? ". Today counts once it’s sent" : ", not yet today"}`;

/** "0:31" */
export const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s)) % 60).padStart(2, "0")}`;

/** Seconds spoken so far on this day, on the person's own calendar. */
export function spokenOn(rows: readonly { created_at: string; duration_s: number; scorable?: boolean | null }[], now: Date): number {
  const today = dayKey(now);
  return Math.round(rows.filter((r) => isOnRecord(r) && dayKey(new Date(r.created_at)) === today).reduce((n, r) => n + (r.duration_s || 0), 0));
}

/** "Explain what makes a good friend" is something to do, and "The best thing you own" is something to talk about. */
const isTask = (shape: TopicShape) => shape === "explain" || shape === "pitch";

/**
 * What stands over the topic. Before they have spoken it asks; after, it says how
 * much of the minutes they said they would talk is done (lib/daily-goal.ts), and
 * asks for one more. Somebody back after a gap is met, and never told how long it
 * was. A topic they swapped to is a question again. `seconds` is how long the first one
 * they picked is, where that is not a minute (lib/welcome-steps.ts).
 */
export function askLine({ shape, spoken = 0, minutes = 1, back = false, swapped = false, seconds = 60 }: { shape: TopicShape; spoken?: number; minutes?: number; back?: boolean; swapped?: boolean; seconds?: number }): string {
  if (spoken > 0 && !swapped) return spoken >= minutes * 60 - 2 ? "That’s today done. One more?" : `${clock(spoken)} of ${minutes}:00 today. One more?`;
  if (back && !swapped) return isTask(shape) ? "There you are. A minute to" : "There you are. A minute about";
  return isTask(shape) ? `Take ${asLong(seconds)} to` : `Talk for ${asLong(seconds)} about`;
}
const asLong = (seconds: number) => (seconds < 60 ? `${seconds} seconds` : "a minute");

/** What pressing the record does, for somebody who cannot see it. */
export const talkLabel = (prompt: string, shape: TopicShape, seconds = 60) => (isTask(shape) ? `Talk for ${asLong(seconds)}: ${prompt}` : `Talk for ${asLong(seconds)} about: ${prompt}`);

/* ------------------------------------------------------ the row under the record */

/**
 * One thing at a time takes the row under the record, and this is the order.
 *
 *  waiting  a recording that has not been sent: it is only here until it is
 *  kept     one they left, and it goes at midnight
 *  failed   their record did not load, so nothing under this can be known
 *  test     a tester, on a day of the test
 *  frozen   a freeze covered a day (said by the load that spent it, once)
 *  spent    out of scored recordings today, and what happens if they press anyway
 *  offline  no network, and what happens if they press anyway
 *  boss     the week's boss, on the day it opens, until it is done
 *  guest    their recordings are only on this device
 *  lessons  the lesson Talk opens next, and that there are fifteen
 *
 * The first three are theirs to deal with and stay until they are. The last is
 * the door to the lessons, and so are `frozen`, `spent` and `offline`, which have
 * something to say first. `boss` leads somewhere else, so it has the row until it has been
 * seen once that day (lib/once-a-day.ts); a guest cannot go on to a lesson without
 * an account, so for them that door is the one.
 */
export const ROW_ORDER = ["waiting", "kept", "failed", "test", "frozen", "spent", "offline", "boss", "guest", "lessons"] as const;
export type RowKind = (typeof ROW_ORDER)[number];
export const rowOf = (on: Partial<Record<RowKind, boolean>>): RowKind => ROW_ORDER.find((k) => on[k]) ?? "lessons";

export interface RowWords { title: string; line: string }

/** What a row that opens the lessons ends in, whatever it says first. */
const SEE_ALL = `See all ${LESSONS.length} lessons`;

/**
 * The way to the lessons, by the name of the one Talk opens: how far its skill is, and
 * that there are fifteen. How many recordings there are is on the record itself, so it is
 * not said again under it.
 */
export function lessonWords(life: Pick<Life, "recordings" | "round" | "skills" | "next">): RowWords {
  const { lesson, skill } = life.next;
  if (!life.recordings) return { title: lesson.title, line: `Lesson 1 of ${LESSONS.length}` };
  if (isWhole(life)) return { title: `All ${LESSONS.length} lessons done`, line: "The next one starts them again" };
  return { title: lesson.title, line: `${skillOf(skill).name}, ${life.skills[skill]} of ${BAND}. ${SEE_ALL}` };
}

/**
 * On the day of a recording, in that one's place: the marks in it, beside the marks in
 * their very first. Only when it is truly fewer, a minute as well as in all, so a short
 * one never passes for a clean one. `alone` when it is the only one today: with two,
 * "today" would be both.
 */
export function betterWords(newest: Said | null, first: Said | null, alone: boolean): RowWords | null {
  if (!newest || !first || newest.id === first.id) return null;
  const [n, then] = [newest.fillers?.length ?? 0, first.fillers?.length ?? 0];
  if (n >= then || n / Math.max(1, newest.duration_s) >= then / Math.max(1, first.duration_s)) return null;
  return { title: `${n || "No"} ${markWord([newest, first], n)} ${alone ? "today" : "last time"}`, line: `${then} on day 1. ${SEE_ALL}` };
}

/**
 * What there is of one skill on the record that is on. Fillers count the fillers in it, and
 * Pausing the clean pauses: ums have nothing to do with it. The other three
 * are not counted from these rows, so they say how many recordings there are. `gold` when
 * there are records behind it, whose recordings are not counted in this.
 */
export function hereWords(here: readonly Said[], gold: boolean, skill: TraitId): string {
  if (!here.length) return `Nothing ${gold ? "on this record" : "recorded here"} yet.`;
  const where = `in your ${here.length === 1 ? "one recording" : `${here.length} recordings`} ${gold ? "on this record" : "here"}.`;
  if (skill === "fillers") {
    const n = here.reduce((k, r) => k + (r.fillers?.length ?? 0), 0);
    return `${n || "No"} ${markWord(here, n)} ${where}`;
  }
  if (skill === "pause") {
    const n = here.reduce((k, r) => k + (r.pauses ?? []).filter((p) => landedPause(p as MarkedPause)).length, 0);
    return `${n || "No"} clean ${n === 1 ? "pause" : "pauses"} ${where}`;
  }
  return `${here.length === 1 ? "One recording" : `${here.length} recordings`} ${gold ? "on this record" : "here"}.`;
}

/** A day off was used: which day it was matters less than that the run held. */
export const frozenWords = (days: number, run: number): RowWords => ({
  title: days === 1 ? "You had a day off" : `You had ${days} days off`,
  line: `${run > 1 ? `Still ${run} days` : "It’s covered"}. ${SEE_ALL}`,
});

export const spentWords = (): RowWords => ({ title: `${DAILY_GRANT} of ${DAILY_GRANT} scored today`, line: `More at midnight. ${SEE_ALL}` });
/** The one of them with no room for that: what a recording does with no network matters more here (scripts/check-offline.mjs holds that it is so). */
export const offlineWords = (): RowWords => ({ title: "You’re offline", line: "Talk anyway. It sends itself later" });
/** "here" is this phone in the app and this browser on the web, and it is true of both. Where there is room to say which, You does (components/you/Who.tsx). */
export const guestWords = (recordings: number, where = "here"): RowWords => ({
  title: `${many(recordings, "recording")}, only ${where}`,
  line: `Put your name on ${recordings === 1 ? "it" : "them"} to keep ${recordings === 1 ? "it" : "them"}`,
});
/** `drawn` when the page is what the phone kept from last time, and only what is newer did not come. Its key asks again; with no network there is none, and it asks by itself once there is one. */
export const failedWords = (online: boolean, drawn: boolean): RowWords =>
  drawn ? { title: "This is from last time", line: online ? "The rest didn’t load" : "You’re offline. Talk anyway" } : { title: "Your record didn’t load", line: online ? "Nothing’s lost" : "Nothing’s lost. You’re offline" };
/** One they left: its length, and until when. */
export const keptWords = (seconds: number): RowWords => ({ title: `${clock(seconds)} is still here`, line: "Score it before midnight" });
/** One that has not been sent: where it is, and what is so (lib/home-modes.ts heldWords). */
export const waitingWords = (seconds: number | null, line: string): RowWords => ({ title: `${seconds === null ? "A recording" : clock(seconds)} is safe here`, line });
/** The week's boss: what it is about, under a name nobody could take for the topic (#558). */
export const bossWords = (topic: string): RowWords => ({ title: topic, line: `${BOSS_NAME}. ${BOSS_ASK_LINE}` });

/* ------------------------------------------------------------- the shelf */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** When a record was made, from its first recording to its last: "Aug", "Jan and Feb", "Nov to Feb", and the year once it is not this one. */
export function whenOf(from: string, to: string, now: Date): string {
  const [a, b] = [new Date(from), new Date(to)];
  const span = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
  const year = b.getFullYear() === now.getFullYear() ? "" : ` ${b.getFullYear()}`;
  return `${span ? `${MONTHS[a.getMonth()]} ${span === 1 ? "and" : "to"} ` : ""}${MONTHS[b.getMonth()]}${year}`;
}

/** The letter on somebody's picture, or null for the neutral one. */
export function initialOf(name: string | null): string | null {
  if (!name) return null;
  const first = Array.from(name.trim())[0];
  return first ? first.toLocaleUpperCase() : null;
}

/* ------------------------------------------------------------- the day */

/** The device's local day of an instant, "YYYY-MM-DD". */
export const localDay = (at: Date): string => dayKey(at);

/**
 * Whether Today's read was made on an earlier local day than `now`. A
 * phone locked on Today at 23:50 and woken at 08:00 resumes the page
 * without a reload, and it kept yesterday's date, its lit streak and
 * "One more" while the topic moved to the new day under them.
 */
export function dayTurned(loadedAt: Date | null, now: Date): boolean {
  return loadedAt !== null && dayKey(loadedAt) !== dayKey(now);
}

/** The local day of the newest recording, or null with none. */
export function lastSpokeOn(rows: readonly { created_at: string }[]): string | null {
  let newest = -Infinity;
  for (const r of rows) newest = Math.max(newest, Date.parse(r.created_at));
  return Number.isFinite(newest) ? dayKey(new Date(newest)) : null;
}

/** Whole local days from day key `a` to day key `b`, by date parts. */
function daysFrom(a: string, b: string): number {
  const utc = (k: string) => Date.UTC(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8, 10)));
  return Math.round((utc(b) - utc(a)) / 86_400_000);
}

/**
 * The day, from the local day of the newest recording: spoken today,
 * open, or open after a break. A break is a last recording two or more
 * days before today, so one missed day (the day the run ends) counts, and
 * so does four days away: that is when a welcome is needed most (fresh
 * start, Dai, Milkman and Riis 2014). The gap is never put into words;
 * this says only whether to welcome.
 */
export function dayOf(lastDay: string | null, now: Date = new Date()): "none" | "spoken" | "open" | "back" {
  if (!lastDay) return "none";
  const gap = daysFrom(lastDay, dayKey(now));
  if (gap <= 0) return "spoken";
  return gap >= 2 ? "back" : "open";
}

/** The week's boss opens on a Monday, on the person's own calendar (lib/boss.ts). */
export const bossOpens = (now: Date): boolean => now.getDay() === 1;

/* ------------------------------------------------------------- where Talk goes */

/** What the next recording is worked out from, besides the recordings: this phone's answers on Today and in the command menu, the account's in a reminder. The same answers, once synced. */
export interface Who {
  pool: Pool;
  /** the skill they said they notice first */
  focus: TraitId | null;
  /** the skills from the one that needs most, off their newest measured recording */
  weakest?: readonly TraitId[];
}

/** A recording that could be made now: what it asks, and where it opens. The record on Today, a lesson in its sheet, the command menu and the reminders all get theirs here. */
export function talkNow(next: Life["next"], rows: readonly Filed[], now: Date, { pool, swap }: { pool: Pool; swap?: string | null }): { talk: Talk; href: string } {
  const talk = talkOf(next, { pool, last: lastTopicOf(rows, pool), swap });
  return { talk, href: talkHref(talk, { ready: dayOf(lastSpokeOn(rows), now) !== "spoken", first: rows.length === 0 }) };
}

/**
 * The address the record opens on Today, and so the one a reminder and the command
 * menu open. With no recording yet it is Today itself, where the first one starts.
 */
export function todayHref(rows: readonly Filed[], now: Date, { pool, focus, weakest }: Who): string {
  return rows.length === 0 ? "/" : talkNow(lifeOf(rows, { focus, weakest }).next, rows, now, { pool }).href;
}

/**
 * An instant as it reads on a wall clock `tzOffset` minutes behind UTC
 * (`Date.getTimezoneOffset`'s sign, as push_subscriptions stores it):
 * a Date whose LOCAL fields are that wall clock's, wherever this runs.
 * The day is the person's own calendar's (#77), so the server hands it
 * the subscriber's.
 */
export function onWall(at: Date, tzOffset: number): Date {
  const s = new Date(at.getTime() - tzOffset * 60_000);
  return new Date(
    s.getUTCFullYear(),
    s.getUTCMonth(),
    s.getUTCDate(),
    s.getUTCHours(),
    s.getUTCMinutes(),
    s.getUTCSeconds(),
    s.getUTCMilliseconds()
  );
}

/** `todayHref` on a subscriber's calendar, for the server's reminder. */
export function todayHrefOn(rows: readonly Filed[], now: Date, tzOffset: number, who: Who): string {
  const wall = rows.map((r) => ({ ...r, created_at: onWall(new Date(r.created_at), tzOffset).toISOString() }));
  return todayHref(wall, onWall(now, tzOffset), who);
}
