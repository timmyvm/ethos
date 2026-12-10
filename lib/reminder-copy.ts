/**
 * The words a reminder says (#430). One a day, at the hour the person
 * chose, echoing their own plan and one number from their own last take
 * (docs/growth/07-lifecycle.md §1: push echoes the user's plan at their
 * hour, nothing else). No streak to keep, no deadline, no day-two pep:
 * closure.md §4 is against open loops across days, and "keeps it" was a
 * loss frame the measurement does not need. Every line traces to the
 * hour they picked or a number they spoke (CLAUDE.md).
 *
 * Pure, so the cron route, the phone's local tiers and the service
 * worker's fallback say the same thing.
 *
 * With a cue carried into today (#477, profiles.carried_cue, 0034), the
 * body is the warm-up's own two lines, word for word (the reel's build 3,
 * 26 Nov): the screen the reminder opens leads with the same number and
 * the same move, so the push and the warm-up say one thing.
 */

import type { Cue } from "./carried-cue";
import { cueTitle, warmupLead } from "./cue-words";

/** The last take worth quoting: long enough to have been a real one. */
export interface LastTake {
  fillers: number;
  seconds: number;
}

/** A take shorter than this is not quoted back (it was a false start). */
export const QUOTE_MIN_SECONDS = 30;

/** The line when there is no take to quote; also sw.js's fallback body. */
export const FIRST_BODY = "About a minute. Demos does the counting.";

/** The title of a reminder that came late, or has no hour to name. */
export const LATE_TITLE = "Demos saved you a topic";

/*
 * The title is Demos's register (COPY-RULES, two registers, #560): it is
 * seen once a day, so it rotates through a small set picked by the day,
 * and every one names the hour they chose. The body is the ledger: their
 * own number, or the warm-up's two lines.
 */
export const ON_TIME_TITLES: readonly ((hour: string) => string)[] = [
  (h) => `${h}, ears on`,
  (h) => `It's ${h}. The mic's warm.`,
  (h) => `${h}, as promised`,
  (h) => `Your ${h} minute`,
  (h) => `${h}. Demos has a topic ready.`,
];

/**
 * "6 pm", "12 pm", "12 am": the hour as Ethos's testers' phones say it.
 * The server cannot know the phone's locale; the app's own screens say it
 * the device's way (lib/time-label.ts).
 */
export function hourWords(h: number): string {
  const hh = ((Math.trunc(h) % 24) + 24) % 24;
  const twelve = hh % 12 === 0 ? 12 : hh % 12;
  return `${twelve} ${hh < 12 ? "am" : "pm"}`;
}

/** Which title a day gets: the same all day, a different one most days. */
export function titleFor(hour: number, day?: string | null): string {
  let n = 0;
  for (const c of day ?? "") n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return ON_TIME_TITLES[n % ON_TIME_TITLES.length](hourWords(hour));
}

/** The newest take long enough to quote, from rows newest first. */
export function lastTake(rows: { filler_count?: number | null; duration_s?: number | string | null }[]): LastTake | null {
  for (const r of rows) {
    if (r.duration_s == null || r.filler_count == null) continue;
    const seconds = Math.round(Number(r.duration_s));
    const fillers = Number(r.filler_count);
    if (!Number.isFinite(seconds) || !Number.isFinite(fillers)) continue;
    if (seconds < QUOTE_MIN_SECONDS) continue;
    return { fillers: Math.max(0, Math.round(fillers)), seconds };
  }
  return null;
}

/**
 * "Last time: 4 fillers in 62 seconds. Fancy 3?" or the first-time line.
 * The ask is one under their own count, so the dare is a number they can
 * hit; at zero it asks for the same again.
 */
export function takeLine(last: LastTake | null): string {
  if (!last) return FIRST_BODY;
  const f = last.fillers === 1 ? "1 filler" : `${last.fillers} fillers`;
  const ask = last.fillers === 0 ? "Twice in a row?" : `Fancy ${last.fillers - 1}?`;
  return `Last time: ${f} in ${last.seconds} seconds. ${ask}`;
}

/**
 * The longest body a reminder sends. A lock screen shows about four lines
 * of a notification's body and cuts the rest with an ellipsis; at 110
 * characters a body stands whole in three lines on a 390 phone. Every
 * kind fits with room (the longest, "no pauses between sentences", is
 * 73; a "basically" filler 61), and a repeated word does up to 30
 * letters. Past it (a longer word, which the account's own column can
 * hold, lib/carried-cue.ts WORD_MAX 40), the body is today's words
 * rather than a cut one.
 */
export const PUSH_BODY_MAX = 110;

/** The warm-up's eyebrow and title as one body: "Last time, “like” 9 times. Pause where “like” was." */
export function cueBody(cue: Pick<Cue, "kind" | "word" | "last">): string {
  return `${warmupLead(cue)}. ${cueTitle(cue)}.`;
}

/**
 * The notification: its title names the hour they chose while the send
 * is on time. The body is the cue carried into today, as the warm-up says
 * it, when there is one that fits; otherwise their last take's numbers.
 */
export function reminderCopy(p: {
  hour: number | null;
  onTime: boolean;
  last: LastTake | null;
  /** The cue today's warm-up rehearses (lib/carried-cue.ts warmsUp), or null. */
  cue?: Pick<Cue, "kind" | "word" | "last"> | null;
  /** The person's date ("2026-12-10"), which picks the day's title. */
  day?: string | null;
}): {
  title: string;
  body: string;
} {
  const said = p.cue ? cueBody(p.cue) : null;
  return {
    title: p.hour !== null && p.onTime ? titleFor(p.hour, p.day) : LATE_TITLE,
    body: said !== null && said.length <= PUSH_BODY_MAX ? said : takeLine(p.last),
  };
}

/** Settings' "Send a test" (#430): what the test notification says. */
export const TEST_COPY = {
  title: "Testing, testing",
  body: "This is how it arrives: once a day, at your hour.",
} as const;

/** A test goes at most once a minute per phone. */
export const TEST_EVERY_MS = 60_000;
