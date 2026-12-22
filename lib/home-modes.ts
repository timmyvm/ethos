/**
 * Today's other two things (#478, docs/plan-next.md section 10, "the
 * bike in the room"): Hostile Q&A and this week's boss. Since #500
 * (Timothy, 18 Nov: "I don't fuck with all the cards on the homepage";
 * the two tiles "doesn't look that good... it's kind of shit") they are
 * two rows on the page's ground under the practice card, each led by
 * its 3D mark, never a tile. Neither glows (section 1: only the thing to
 * do today does); each stands out by its place, its object, its name in
 * its picture tone, and one line that is a reason to come back:
 *
 *   Hostile Q&A   the claim of the day, then the free plan's rounds on
 *                 the allowance meter's dots and words, used in the last
 *                 24 hours ("1 of 3 rounds used"), or when the next opens
 *                 at the cap ("Next round tomorrow at 4:12 pm"); on
 *                 Premium, the one rule ("Argue either side").
 *   Weekly boss   the week's topic, then what it asks, or "Done this
 *                 week" in sage once it is taken. The boss's one name
 *                 (#494), as /boss, Practice's stage and the Log say it.
 *
 * Pure, so the rows only lay these out. The clock is the device's,
 * read after mount (`now` null until then), and the rows are every
 * recording's date and kind (`fetchRepSpine`), so a busy week never
 * pushes this week's boss out of the count.
 */

import { nextRound, nextShort, roundsUsed } from "./allowance-copy";
import { keptClock } from "./kept-take";
import { backAt, clockTime } from "./time-label";
import { BOSS_DONE_LINE, bossCardTopic, takeThisWeek, type BossTakeRow } from "./boss";
import { dayKey } from "./challenge";
import { HOSTILE_FREE_ROUNDS, claimOfTheDay, hostileAllowance } from "./hostile";

export interface ModeTile {
  /** Today's two games, a recording kept (#551) and a take waiting to send (S4) when there is one. */
  id: "hostile" | "boss" | "kept" | "waiting";
  /** One tap away, and back returns to Today (`?from=today`). Empty for a row whose tap is an action. */
  href: string;
  /** The tap does something here rather than opening a screen (the waiting take's send): a button, with no chevron. */
  action?: boolean;
  name: string;
  /** What it is about now: the claim of the day, the week's topic. Null until the clock is read. */
  subject: string | null;
  /**
   * What the subject is, said before it in the line's grey ("Topic:"),
   * where the name alone does not say it (#558: "Weekly boss" over
   * "Plate tectonics" read as the boss's own name). Hostile's claim
   * reads as a claim and goes without.
   */
  subjectKey?: string;
  /** The one line under it; a no-break space while unknown, so the tile never moves. */
  line: string;
  /** The week's boss taken: earned, so its line is sage. */
  done: boolean;
  /**
   * The free plan's rounds before the line, as the allowance meter's
   * dots (components/ui/Allowance.tsx, the review of the premium-states
   * round): `used` of `of` in ink, one for each round played in the last
   * 24 hours, the rest ink at 13%, all ink at the cap. The recorder's
   * meter counts the same way, so three dots mean one thing on every
   * screen. Null on Premium, for the boss, and while the plan or the
   * rows are unread.
   */
  meter: { used: number; of: number } | null;
  /** The tile as one sentence for a screen reader, its name first. */
  label: string;
}

const NBSP = " ";

const sentence = (parts: (string | null)[]) =>
  parts
    .filter((p): p is string => !!p && p !== NBSP)
    .map((p) => (/[.!?]$/.test(p) ? p : `${p}.`))
    .join(" ");

export function hostileTile(opts: {
  now: Date | null;
  premium: boolean | null;
  rows: readonly { lesson_id: string | null; created_at: string }[] | null;
  /** Says a time ("4:12 pm"; the padded form before mount, lib/time-label.ts useClockLabel). */
  clock?: (d: Date) => string;
}): ModeTile {
  const { now, premium, rows } = opts;
  const clock = opts.clock ?? ((d: Date) => clockTime(d));
  const claim = now ? claimOfTheDay(dayKey(now)).claim : null;
  let line = NBSP;
  let meter: ModeTile["meter"] = null;
  let whole: string | null = null;
  if (premium === true) line = "Argue either side";
  else if (premium === false && rows && now) {
    const a = hostileAllowance(rows, now);
    const used = HOSTILE_FREE_ROUNDS - a.left;
    /* At the cap the row's one line is the time, short enough to stand beside the dots at 390; the name says it whole. */
    line = a.nextAt ? nextShort(backAt(a.nextAt, now, clock)) : roundsUsed(used, HOSTILE_FREE_ROUNDS);
    whole = a.nextAt ? nextRound(backAt(a.nextAt, now, clock)) : null;
    meter = { used, of: HOSTILE_FREE_ROUNDS };
  }
  return {
    id: "hostile",
    href: "/hostile?from=today",
    name: "Hostile Q&A",
    subject: claim,
    line,
    done: false,
    meter,
    /* At the cap the line is the time, so the name carries the count too: "3 of 3 rounds used. Next round …". */
    label: sentence(["Hostile Q&A", claim ? `Today's claim: ${claim}` : null, meter && meter.used >= meter.of ? roundsUsed(meter.used, meter.of) : null, whole ?? line]),
  };
}

/** What the weekly boss asks, on Today's row before the week is taken. */
export const BOSS_ASK_LINE = "Read it, explain it";

/** The weekly boss's one name (#494), as /boss's eyebrow, Practice's stage, the Log and the tab title say it. */
export const BOSS_NAME = "Weekly boss";

/** What the boss's subject is (#558), before it on Today's row, Practice's stage and /boss's. */
export const BOSS_TOPIC_KEY = "Topic";

export function bossTile(opts: { now: Date | null; rows: readonly BossTakeRow[] | null }): ModeTile {
  const { now, rows } = opts;
  /* Once taken, the topic the take stored, as Practice's stage and the
     Log's row name it (#494 review): a Spin or a pick takes another. */
  const topic = now ? bossCardTopic(rows, now).title : null;
  const done = now && rows ? takeThisWeek(rows, now) !== null : null;
  /* No countdown and no time frame (#486, Timothy: "get rid of 6 days
     left", "they don't need to know any time frame"): what the boss
     asks, until the week is taken. */
  const line = done === true ? BOSS_DONE_LINE : done === false ? BOSS_ASK_LINE : NBSP;
  return {
    id: "boss",
    href: "/boss?from=today",
    name: BOSS_NAME,
    subject: topic,
    subjectKey: BOSS_TOPIC_KEY,
    line,
    done: done === true,
    meter: null,
    label: sentence([BOSS_NAME, topic ? `This week's topic: ${topic}` : null, line]),
  };
}

/**
 * A recording kept (#551): the take left past half a practice, as the row
 * that scores it. It opens the same recording screen with `kept=<id>`,
 * which scores it as if Stop had been tapped. Shown until its midnight,
 * and not once a newer recording has been made that day.
 */
export function keptTile(take: { id: string; href: string; name: string; seconds: number }): ModeTile {
  const at = keptClock(take.seconds);
  return {
    id: "kept",
    href: `${take.href}${take.href.includes("?") ? "&" : "?"}kept=${encodeURIComponent(take.id)}`,
    name: "Recording kept",
    subject: `${at} of ${take.name}`,
    line: "Score it before midnight",
    done: false,
    meter: null,
    label: sentence(["Recording kept", `${at} of ${take.name}`, "Score it before midnight"]),
  };
}

/** What a take waiting to send is doing, as its row's line says it (the premium-states plan, S4). */
export type WaitingState = "send" | "offline" | "consent" | "sending" | "failed";

/** The waiting take's row: its name, and each state's one line. */
export const WAITING_NAME = "Waiting to send";
export const WAITING_LINE: Record<WaitingState, string> = {
  /* Online, nothing in flight: the tap sends it now. */
  send: "Send it now",
  /* The outbox sends it on the next return to the network (components/OutboxRetry.tsx). */
  offline: "Sends itself when you're online",
  /* The server refuses it until the yes to the AI services; the tap asks. */
  consent: "Needs your yes to send",
  sending: "Sending now",
  /* A tap that did not land: the take is still here, and the tap is still there. */
  failed: "Didn't go through. Send it again",
};

/**
 * Which line a waiting take's row says: the hold for the yes first (no
 * network sends it without that), then the network (nothing is going
 * while offline, whatever is still open), then a send in flight, then a
 * tap that failed, else Send it now.
 */
export function waitingState(p: { sending: boolean; consent: boolean; online: boolean; failed: boolean }): WaitingState {
  if (p.consent) return "consent";
  if (!p.online) return "offline";
  if (p.sending) return "sending";
  if (p.failed) return "failed";
  return "send";
}

/**
 * A take waiting to send (S4; L1-05, B02): the recording the wait said
 * was saved on this device, standing on Today under the card until it
 * lands, on the kept row's recipe (tone-mint, the mic mark). Its tap
 * sends it (or, held for the yes, asks for it); it is never a door.
 */
export function waitingTile(take: { name: string; seconds: number | null }, state: WaitingState): ModeTile {
  const subject = take.seconds !== null ? `${keptClock(take.seconds)} of ${take.name}` : take.name;
  const line = WAITING_LINE[state];
  return {
    id: "waiting",
    href: "",
    action: true,
    name: WAITING_NAME,
    subject,
    line,
    done: false,
    meter: null,
    label: sentence([WAITING_NAME, subject, line]),
  };
}

/**
 * The Log's waiting row as its tap's name (the review: Today and the Log
 * described one take two ways, and the Log's row never said the tap sends
 * it): the line Today's row says, then the take. "Send it now, 0:12 of
 * Today's practice". Both screens run `waitingState` and say `WAITING_LINE`.
 */
export function waitingAction(take: { name: string; seconds: number | null }, state: WaitingState): string {
  const subject = take.seconds !== null ? `${keptClock(take.seconds)} of ${take.name}` : take.name;
  return `${WAITING_LINE[state]}, ${subject}`;
}

/** The waiting take's way to take it back, on Today's row, the Log's and the recorder's outcome (lib/take-outcome.ts DELETE_TAKE). */
export const WAITING_DELETE = "Delete";

/** The streak chip's name while today's only take waits to send (S4): the count it shows is kept. */
export const WAITING_STREAK_LINE = "Today counts once it's sent";
