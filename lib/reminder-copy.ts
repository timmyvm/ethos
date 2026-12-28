/**
 * The words a reminder says (#430). One a day, at the hour the person
 * chose, echoing their own plan and one number from their own last take
 * (docs/growth/07-lifecycle.md §1: push echoes the user's plan at their
 * hour, nothing else). No streak to keep, no deadline, no day-two pep:
 * closure.md §4 is against open loops across days, and "keeps it" was a
 * loss frame the measurement does not need. Every line traces to a
 * number they spoke (CLAUDE.md).
 *
 * Pure, so the cron route, the phone's local tiers and the service
 * worker's fallback say the same thing.
 *
 * With a cue carried into today (#477, profiles.carried_cue, 0034), the
 * body is the warm-up's own two lines, word for word: the screen the reminder opens leads with the same number and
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
const QUOTE_MIN_SECONDS = 30;

/** The line when there is no take to quote; also sw.js's fallback body. */
export const FIRST_BODY = "About a minute. I’ll do the counting.";

/** The title of a reminder that came late. */
export const LATE_TITLE = "A topic is waiting";

/*
 * The title is Demos's register (COPY-RULES, two registers, #560): it is
 * seen once a day, so it rotates through a small set picked by the day.
 * It is his face beside it, so it is I and me. None of them says the
 * hour: the phone writes that at the right of the same line. The body is the ledger: their own number, or the warm-up's
 * two lines.
 */
export const ON_TIME_TITLES = ["Time to talk", "Your topic is ready", "Got a minute?", "A topic is ready"] as const;

/** Which title a day gets: the same all day, a different one most days. */
export function titleFor(day?: string | null): string {
  let n = 0;
  for (const c of day ?? "") n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return ON_TIME_TITLES[n % ON_TIME_TITLES.length];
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
 * "Last time: 4 ums and likes in 62 seconds. Aim for 3." or the first-time line. A stored count does not say which they were.
 * The ask is one under their own count, so the dare is a number they can
 * hit; at zero it asks for the same again.
 */
export function takeLine(last: LastTake | null): string {
  if (!last) return FIRST_BODY;
  const f = last.fillers === 1 ? "1 um or like" : last.fillers ? `${last.fillers} ums and likes` : "not one um";
  const ask = last.fillers === 0 ? "Twice in a row?" : `Aim for ${last.fillers - 1 || "none"}.`;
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
function cueBody(cue: Pick<Cue, "kind" | "word" | "last">): string {
  return `${warmupLead(cue)}. ${cueTitle(cue)}.`;
}

/**
 * The notification: the day's own title while the send is on time. The
 * body is the cue carried into today, as the warm-up says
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
    title: p.hour !== null && p.onTime ? titleFor(p.day) : LATE_TITLE,
    body: said !== null && said.length <= PUSH_BODY_MAX ? said : takeLine(p.last),
  };
}

/** Settings' "Send a test" (#430): what the test notification says. */
export const TEST_COPY = {
  title: "Testing, testing",
  body: "This is how it arrives: one a day, and only if you haven’t talked.",
} as const;

/** A test goes at most once a minute per phone. */
export const TEST_EVERY_MS = 60_000;
