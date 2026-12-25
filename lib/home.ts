/**
 * Today, worked out (app/page.tsx draws it, components/home/ is its parts).
 *
 * The whole of the page is one thing to do, so nearly all of this file is words
 * and one order: whether there is anything left to do today, what stands where the
 * topic is, and which one thing takes the row under the record. No reads and no
 * React: every state is something a test can hold (lib/home.test.ts).
 */

import { LESSONS } from "@/content/lessons";
import type { Pool } from "@/content/portfolio";
import type { TraitId } from "@/content/traits";
import { NEXT_ONE } from "./auth-words";
import { dayKey } from "./days";
import type { WaitingState } from "./home-modes";
import { DAILY_GRANT } from "./metering";
import { isHum, isOnRecord, isWhole, lifeOf, markWord, skillFor, skillOf, type Filed, type Life, type Said } from "./life";
import { lastTopicOf, talkHref, talkOf, type Talk } from "./next-practice";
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

/** Seconds spoken so far on this day, on the person's own calendar. Each as long as its own page says it is: cut to the second, and never rounded up. */
export function spokenOn(rows: readonly { created_at: string; duration_s: number; scorable?: boolean | null }[], now: Date): number {
  const today = dayKey(now);
  return rows.filter((r) => isOnRecord(r) && dayKey(new Date(r.created_at)) === today).reduce((n, r) => n + Math.floor(r.duration_s || 0), 0);
}

/* ---------------------------------------------------- what is left of today */

/**
 * What there is left to do today, which is what the record is lit for.
 *
 *   lit   there is something: a topic, and Talk on an orange label
 *   done  there is not. The deck goes white, the label turns over to its paper side, and
 *         no orange is left on the page. It is still a key, for one more
 *   sign  a guest who has had the one recording that needs no account (lib/account-gate.ts):
 *         what the record says is what it does, and it opens "Put your name on it"
 */
export type Left = "lit" | "done" | "sign";

/** Two seconds short of a minute is a minute: that is a thumb, and not somebody who stopped early. */
const NEAR_S = 2;
/**
 * One recording is a minute a day, however long it came to. Two or three are counted in
 * what they came to (lib/daily-goal.ts). `saves` is a run that one more today would keep
 * (lib/streak.ts repairState): as long as it would, the day is not done.
 */
export function leftToday({ signs = false, spoken, minutes = 1, saves = 0 }: { signs?: boolean; spoken: number; minutes?: number; saves?: number }): Left {
  if (signs) return "sign";
  return spoken > 0 && !saves && (minutes === 1 || spoken >= minutes * 60 - NEAR_S) ? "done" : "lit";
}

/** "Explain what makes a good friend" is something to do, and "The best thing you own" is something to talk about. */
const isTask = (shape: TopicShape) => shape === "explain" || shape === "pitch";

/**
 * What stands over the topic. Before they have spoken it asks. Part of the way through two
 * or three minutes it says how far, and somebody back after a gap is met, and never told how
 * long it was. `seconds` is how long the first one they picked is, where that is not a minute
 * (lib/welcome-steps.ts).
 */
export function askLine({ shape, spoken = 0, minutes = 1, back = false, seconds = 60, saves = 0 }: { shape: TopicShape; spoken?: number; minutes?: number; back?: boolean; seconds?: number; saves?: number }): string {
  if (saves > 0) return `One more keeps your ${many(saves, "day")}`;
  if (spoken > 0) return `${clock(spoken)} of ${minutes}:00 so far`;
  if (back) return isTask(shape) ? "There you are. A minute to" : "There you are. A minute about";
  return isTask(shape) ? `Take ${asLong(seconds)} to` : `Talk for ${asLong(seconds)} about`;
}
const asLong = (seconds: number) => (seconds < 60 ? `${seconds} seconds` : "a minute");

/**
 * Where the topic was, once today is done. `held`: it is made and not sent yet, so it is not
 * on the record and nobody is told that it is. `quiet`: the support line has just come up for
 * what they said, and nothing is counted at them.
 */
export const doneWords = (spoken: number, { held = false, quiet = false } = {}): { title: string; line: string | null } => ({
  title: "That’s today done",
  line: quiet ? null : held ? "It goes on the record once it’s sent." : `Your ${clock(spoken)} is on the record.`,
});
/** Word for word what the page behind it says (app/welcome/name). */
export const signWords = (): { title: string; line: string | null } => ({ title: "Put your name on it", line: NEXT_ONE });

/** What pressing the record does, for somebody who cannot see it. */
export const talkLabel = (prompt: string, shape: TopicShape, seconds = 60) => (isTask(shape) ? `Talk for ${asLong(seconds)}: ${prompt}` : `Talk for ${asLong(seconds)} about: ${prompt}`);
export const againLabel = (prompt: string, shape: TopicShape) => (isTask(shape) ? `One more, a minute: ${prompt}` : `One more, a minute about: ${prompt}`);
export const signLabel = () => "Sign it: put your name on your record";

/* ------------------------------------------------------ the row under the record */

/**
 * One thing at a time takes the row under the record, and this is the order.
 *
 *  unheard  one they made that nobody could be heard in, so today is still to do
 *  waiting  a recording that has not been sent: it is only here until it is
 *  kept     one they left part way, and it goes at midnight
 *  failed   their record did not load, so nothing under this can be known
 *  frozen   a day off covered a day (said by the load that spent it, once)
 *  spent    they have had today's numbers, and what happens if they talk anyway
 *  offline  no network, and what happens if they talk anyway
 *  boss     the week's boss, until they have met him
 *  today    what they said today
 *  lessons  the lesson that is next, and the way to all of them
 *
 * What is only news (`frozen`, `spent`, `offline`) is read and not pressed: a chevron stands
 * only where pressing goes to what the row says.
 */
export const ROW_ORDER = ["unheard", "waiting", "kept", "failed", "frozen", "spent", "offline", "boss", "today", "lessons"] as const;
export type RowKind = (typeof ROW_ORDER)[number];
export const rowOf = (on: Partial<Record<RowKind, boolean>>): RowKind => ROW_ORDER.find((k) => on[k]) ?? "lessons";

export interface RowWords { title: string; line: string }

/** The lesson the record opens next, by its name. How many there are is behind the row, and how far they are is on the record. */
export function lessonWords(life: Pick<Life, "recordings" | "round" | "skills" | "next">): RowWords {
  if (life.recordings && isWhole(life)) return { title: `All ${LESSONS.length} lessons done`, line: "The next one starts them again" };
  return { title: life.next.lesson.title, line: life.recordings ? "Your next lesson" : "Your first lesson" };
}

/**
 * On the day of a recording, that recording: the marks in it, and beside them the marks in
 * their very first where there are truly fewer, a minute as well as in all, so a short one
 * never passes for a clean one. Nobody is told that there are more. `alone` when it is the
 * only one today: with two, "today" would be both.
 */
export function todayWords(newest: Said, first: Said | null, alone: boolean): RowWords & { better: boolean } {
  const n = newest.fillers?.length ?? 0, then = first && first.id !== newest.id ? (first.fillers?.length ?? 0) : 0;
  const better = !!first && n < then && n / Math.max(1, newest.duration_s) < then / Math.max(1, first.duration_s);
  const words = markWord(better ? [newest, first!] : [newest], n || 1), when = alone ? "today" : "last time";
  /* the longer name leaves no room for when, and the first count is always the newest */
  const title = `${n || "Not one"} ${words}${better && words.length > 4 ? "" : ` ${when}`}`;
  return { better, title: better ? `${title}, ${then} on day 1` : title, line: n ? "Hear them back" : "Hear it back" };
}

/** A day off was used: which day it was matters less than that the run held. */
export const frozenWords = (days: number, run: number): RowWords => ({
  title: days === 1 ? "You had a day off" : `You had ${days} days off`,
  line: run > 1 ? `Still ${run} days` : "It’s covered",
});

export const spentWords = (): RowWords => ({ title: `You’ve had today’s ${DAILY_GRANT} numbers`, line: "More at midnight. Talk anyway." });
/** What a recording does with no network (scripts/check-offline.mjs holds that it is so). */
export const offlineWords = (): RowWords => ({ title: "You’re offline, but talk anyway", line: "It sends itself when you’re online" });
/** The line has the way to ask again after it, but for somebody with no network: then it asks by itself once there is one. */
export const failedWords = (online: boolean): RowWords => ({ title: "Your record didn’t load", line: online ? "It’s safe." : "It’s safe. It loads when you’re online." });
/** One they left: that it is a recording, whose, and until when. */
export const keptWords = (seconds: number): RowWords => ({ title: `Your ${clock(seconds)} recording is still here`, line: "Score it by midnight and it counts for today" });
/** One that has not been sent: that it is safe, and what is so. Its key is in the Log, where this goes. */
export function waitingWords(seconds: number | null, state: WaitingState): RowWords {
  const line = { offline: "It sends itself when you’re online", send: "It sends itself next time you open Ethos", sending: "Sending it now", failed: "It didn’t go through", consent: "It needs your yes first" }[state];
  return { title: `Your ${seconds === null ? "" : `${clock(seconds)} `}recording is safe`, line };
}
/** One the server heard nobody in. It is gone, and what it was about is still to say. */
export const unheardWords = (seconds: number | null): RowWords => ({ title: seconds ? `I couldn’t hear your ${clock(seconds)}` : "I couldn’t hear that one", line: "Say it again and it counts" });
/** The week's boss, until they have met him. */
export const bossWords = (topic: string): RowWords => ({ title: `New boss: ${topic}`, line: "Read it, then beat him" });

/* ------------------------------------------------------------- the shelf */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** When a record was made, from its first recording to its last: "Aug", "Jan and Feb", "Nov to Feb", and the year once it is not this one. */
export function whenOf(from: string, to: string, now: Date): string {
  const [a, b] = [new Date(from), new Date(to)];
  const span = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
  const year = b.getFullYear() === now.getFullYear() ? "" : ` ${b.getFullYear()}`;
  return `${span ? `${MONTHS[a.getMonth()]} ${span === 1 ? "and" : "to"} ` : ""}${MONTHS[b.getMonth()]}${year}`;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** Whose a ring of the record is, for a finger that rests on it: the day it was made, and the skill it was for. One that was for none says what it was. */
export function whoseWords(r: Pick<Filed, "created_at" | "lesson_id">, now: Date): { when: string; what: string } {
  const d = new Date(r.created_at), on = (x: Date) => Date.UTC(x.getFullYear(), x.getMonth(), x.getDate());
  const ago = Math.round((on(now) - on(d)) / 86_400_000), date = `${d.getDate()}\u00a0${MONTHS[d.getMonth()]}`;
  const skill = skillFor(r.lesson_id);
  return {
    when: ago === 0 ? "Today" : ago === 1 ? "Yesterday" : d.getFullYear() === now.getFullYear() ? `${DAYS[d.getDay()]} ${date}` : `${date} ${d.getFullYear()}`,
    what: skill ? skillOf(skill).name : r.lesson_id?.startsWith("boss:") ? "The boss" : r.lesson_id?.startsWith("game:") ? "A game" : r.lesson_id === "hostile-take" ? "Hostile Q&A" : "A topic",
  };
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
