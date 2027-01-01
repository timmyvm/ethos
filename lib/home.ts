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
import { dayKey } from "./days";
import type { WaitingState } from "./home-modes";
import { DAILY_GRANT } from "./metering";
import { isHum, isOnRecord, isWhole, lifeOf, markWord, skillFor, skillOf, type Filed, type Life, type Said } from "./life";
import { cameFor, lastTopicOf, talkHref, talkOf, type Talk } from "./next-practice";
import { PER_RECORD } from "./record";
import type { Goal, TopicShape } from "./topics";

/* ----------------------------------------------------------- the top of it */

/**
 * What is made on Today: a lesson's practice, or a topic for no lesson. A game, the boss and Hostile
 * Q&A are not, and neither is a file brought from elsewhere: what those came to is in the Log.
 */
export const isDaily = (r: { lesson_id?: string | null; mode?: string | null }): boolean => r.mode !== "boss" && !/^(game:|boss:|hostile-take$|upload$)/.test(r.lesson_id ?? "");

/** Their last score: what the newest of those came to. Somebody who plays on into the evening does not watch a good morning turn into a bad one. */
export function lastScore(rows: readonly { created_at: string; ethos_index: number | null; lesson_id?: string | null; mode?: string | null }[]): number | null {
  let last: { at: string; n: number } | null = null;
  for (const r of rows) if (r.ethos_index !== null && isDaily(r) && (!last || r.created_at >= last.at)) last = { at: r.created_at, n: r.ethos_index };
  return last?.n ?? null;
}

/**
 * Which recording their last score is, and the score before it, of the same recordings (`isDaily`): home with
 * a new one, the figure in its pane rolls to it from the one before. `before` is null where the last is the
 * only one, and all of it is null where there is none: nothing rolls from a nought.
 */
export function scoreBefore(rows: readonly { id: string; created_at: string; ethos_index: number | null; lesson_id?: string | null; mode?: string | null }[]): { last: string; before: number | null } | null {
  let last: { id: string; at: string; n: number } | null = null, before: { at: string; n: number } | null = null;
  for (const r of rows) {
    if (r.ethos_index === null || !isDaily(r)) continue;
    if (!last || r.created_at >= last.at) { before = last; last = { id: r.id, at: r.created_at, n: r.ethos_index }; }
    else if (!before || r.created_at >= before.at) before = { at: r.created_at, n: r.ethos_index };
  }
  return last ? { last: last.id, before: before?.n ?? null } : null;
}

/**
 * Their best score, for the gold tick on the dial beside the last one: the highest there has been, of
 * everything that has a score, once there are two of them. The Log's line has the same one in gold
 * (lib/log.ts `bestRecording`), and a first score is not yet a best.
 */
export function bestScore(rows: readonly { ethos_index: number | null }[]): number | null {
  let best: number | null = null, scored = 0;
  for (const r of rows) if (r.ethos_index !== null) { scored += 1; if (best === null || r.ethos_index > best) best = r.ethos_index; }
  return scored >= 2 ? best : null;
}

const many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
/** What the figure in the days' pane is, under it: the number is over it, and is never said twice. */
export const inARow = (run: number): string => `${run === 1 ? "day" : "days"} in a row`;

/**
 * The days in a row beside his tail, for somebody who cannot see it: the stripe at its
 * tip is empty until today is spoken, and this says so. `held` when today's only
 * recording is the one that has not been sent: it counts from when it was made.
 */
export const daysWords = (run: number, today: boolean, held = false): string => `${many(run, "day")} in a row${today ? "" : held ? ". Today counts once it’s sent" : ", not yet today"}`;

/** "0:31" */
export const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s)) % 60).padStart(2, "0")}`;

const WEEK = ["S", "M", "T", "W", "T", "F", "S"] as const;
/**
 * The last seven days, oldest first, and whether they recorded on each: any recording at all, one too short
 * to score as well, because the days in a row count it (lib/streak.ts) and these stand under that number.
 * `kept` are the days a run got over without one (a day off, or two recordings the day after: lib/freeze-sync.ts): such a
 * day is `saved`, which his tail draws as a stripe that is only its gold edge, and never spoken.
 */
export function weekStrip(rows: readonly { created_at: string }[], now: Date, kept: readonly Date[] = []): { key: string; label: string; spoken: boolean; saved: boolean; today: boolean }[] {
  const spoken = new Set(rows.map((r) => dayKey(new Date(r.created_at))));
  const over = new Set(kept.map((d) => dayKey(d)));
  const today = dayKey(now);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - (6 - i));
    const key = dayKey(d);
    return { key, label: WEEK[d.getDay()], spoken: spoken.has(key), saved: !spoken.has(key) && over.has(key), today: key === today };
  });
}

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
 * Where the topic was, once today is done: which groove of their record the newest one is, by its
 * length. `null` is one that is made and not sent yet, so it is not on the record and nobody is told
 * that it is. `quiet`: the support line has just come up for what they said, and nothing is counted
 * at them. `tie` is what stands between "groove", its number, "of" and how many: where the line is drawn
 * it is a space no line can turn at, because a number never parts from what it is of (COPY-RULES.md).
 */
export const doneWords = (on: { seconds: number; groove: number } | null, { quiet = false, tie = " " } = {}): { title: string; line: string | null } => ({
  title: "That’s today done",
  line: quiet ? null : !on ? "It goes on the record once it’s sent." : `Your ${clock(on.seconds)} is ${["groove", on.groove, "of", PER_RECORD].join(tie)}.${on.groove === PER_RECORD ? " It’s gold now." : ""}`,
});
/** How full the record is, in the corner of what it stands in: a groove for each recording on it, of the forty five it has room for. One thing said, "12 of 45 grooves": on one line where there is room, and the count over what it counts where there is not. */
export const fullWords = (cut: number): { count: string; what: string } => ({ count: `${cut} of ${PER_RECORD}`, what: "grooves" });
/** For whoever said Later. "Put your name on it" is the page behind this one (app/welcome/name) and is said there and nowhere else: a good line once, and by the fourth time a sales line. So this is the fact, and what it costs, which is nothing. */
export const signWords = (): { title: string; line: string | null } => ({ title: "The next one needs an account", line: "It’s free, and it keeps your first one too." });

/** What pressing the record does, for somebody who cannot see it. */
export const talkLabel = (prompt: string, shape: TopicShape, seconds = 60) => (isTask(shape) ? `Talk for ${asLong(seconds)}: ${prompt}` : `Talk for ${asLong(seconds)} about: ${prompt}`);
export const againLabel = (prompt: string, shape: TopicShape) => (isTask(shape) ? `One more, a minute: ${prompt}` : `One more, a minute about: ${prompt}`);
export const signLabel = () => "Sign up: put your name on your record";

/* ------------------------------------------------------ the row under the record */

/**
 * One thing at a time takes the row under the record, and this is the order.
 *
 *  unheard  one they made that nobody could be heard in, so today is still to do
 *  waiting  a recording that has not been sent: it is only here until it is
 *  kept     one they left part way, and it goes at midnight
 *  failed   their record did not load, so nothing under this can be known
 *  frozen   a day off covered a day (said by the load that spent it, once)
 *  spent    they have had today's scores: they can talk anyway, and that is where it goes
 *  offline  no network: the same
 *  boss     the week's boss, on the first day they open Ethos in his week
 *  today    what they said today, with a key that plays the ums in it
 *  lessons  the lesson that is next, and the way to all of them
 *
 * `frozen` is only news, so it is read and not pressed: a chevron stands only where pressing
 * goes to what the row says.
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
 * On the day of a recording, how many ums are in it. The key beside it plays them, and the row itself
 * opens the recording: what was in it, or, where there are truly fewer than in their very first, a
 * minute as well as in all, how many there were in that. Nobody is told that there are more. `alone`
 * when it is the only one today: with two, "today" would be both.
 */
export function todayWords(newest: Said, first: Said | null, alone: boolean): RowWords {
  const n = newest.fillers?.length ?? 0, then = first && first.id !== newest.id ? (first.fillers?.length ?? 0) : 0;
  const fewer = !!first && n < then && n / Math.max(1, newest.duration_s) < then / Math.max(1, first.duration_s);
  return { title: `${n || "Not one"} ${markWord([newest], n || 1)} ${alone ? "today" : "last time"}`, line: fewer ? `${then} on day 1` : `Your ${clock(newest.duration_s)}, word for word` };
}

/** A day off was used: which day it was matters less than that the run held. */
export const frozenWords = (days: number, run: number): RowWords => ({
  title: days === 1 ? "You had a day off" : `You had ${days} days off`,
  line: run > 1 ? `Still ${run} days` : "It’s covered",
});

/** The row goes to the microphone, because it says that they can. */
export const spentWords = (): RowWords => ({ title: `You’ve had today’s ${DAILY_GRANT} scores`, line: "Talk anyway, it gets stars" });
/** What a recording does with no network (scripts/check-offline.mjs holds that it is so), and the row opens the microphone. It only `sends` itself for somebody who has said yes to the two services (lib/ai-consent.ts `saidYes`). */
export const offlineWords = (sends: boolean): RowWords => ({ title: "You’re offline, but talk anyway", line: sends ? "It sends itself when you’re online" : "It’s kept safe here" });
/** The line has the way to ask again after it, but for somebody with no network: then it asks by itself once there is one. */
export const failedWords = (online: boolean): RowWords => ({ title: "Your record didn’t load", line: online ? "It’s safe." : "It’s safe. It loads when you’re online." });
/** One they left: that it is a recording, whose, and until when. */
export const keptWords = (seconds: number): RowWords => ({ title: `Your ${clock(seconds)} recording is still here`, line: "Score it by midnight and it counts for today" });
/** One that has not been sent: that it is safe, and what is so. Its key is in the Log, where this goes. */
export function waitingWords(seconds: number | null, state: WaitingState): RowWords {
  const line = { offline: "It sends itself when you’re online", send: "I’ll keep trying", sending: "Sending it now", failed: "It didn’t go through", consent: "It needs your yes before it can go" }[state];
  return { title: `Your ${seconds === null ? "" : `${clock(seconds)} `}recording is safe`, line };
}
/** One the server heard nobody in. It is gone, and what it was about is still to say. */
export const unheardWords = (seconds: number | null): RowWords => ({ title: seconds ? `I couldn’t hear your ${clock(seconds)}` : "I couldn’t hear that one", line: "Say it again and it counts" });
/** What the week's boss is, said over his topic on the key that opens him. */
export const BOSS_IS = "This week’s boss";
/** What he is about is one name: a short one is never broken in two at the end of a line. */
export const bossName = (topic: string): string => (topic.length > 18 ? topic : topic.replace(/ /g, "\u00a0"));
/** The week's boss, on the first day they open Ethos in his week: all of it in one breath, for somebody who cannot see the key. */
export const bossWords = (topic: string): RowWords => ({ title: `${BOSS_IS}: ${bossName(topic)}`, line: "Read it, then say it from memory" });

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
  /** what they said they want to be able to do */
  goal?: Goal | null;
  /** the skills from the one that needs most, off their newest measured recording */
  weakest?: readonly TraitId[];
}

/** A recording that could be made now: what it asks, and where it opens. The record on Today, a lesson in its sheet, the command menu and the reminders all get theirs here. */
export function talkNow(next: Life["next"], rows: readonly Filed[], now: Date, { pool, swap, goal }: { pool: Pool; swap?: string | null; goal?: Goal | null }): { talk: Talk; href: string } {
  const talk = talkOf(next, { pool, last: lastTopicOf(rows, pool), swap, asks: cameFor(goal, rows, now, pool) });
  return { talk, href: talkHref(talk, { ready: dayOf(lastSpokeOn(rows), now) !== "spoken", first: rows.length === 0 }) };
}

/**
 * The address the record opens on Today, and so the one a reminder and the command
 * menu open. With no recording yet it is Today itself, where the first one starts.
 */
export function todayHref(rows: readonly Filed[], now: Date, { pool, focus, weakest, goal }: Who): string {
  return rows.length === 0 ? "/" : talkNow(lifeOf(rows, { focus, weakest }).next, rows, now, { pool, goal }).href;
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
