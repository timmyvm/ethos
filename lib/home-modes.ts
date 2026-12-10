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
 *   Hostile Q&A   the claim of the day, then the free plan's rounds left
 *                 today as pips and words, or when the next opens at the
 *                 cap; on Premium, the one rule ("Argue either side").
 *   Weekly boss   the week's topic, then what it asks, or "Done this
 *                 week" in sage once it is taken. The boss's one name
 *                 (#494), as /boss, Practice's stage and the Log say it.
 *
 * Pure, so the rows only lay these out. The clock is the device's,
 * read after mount (`now` null until then), and the rows are every
 * recording's date and kind (`fetchRepSpine`), so a busy week never
 * pushes this week's boss out of the count.
 */

import { keptClock } from "./kept-take";
import { BOSS_DONE_LINE, bossCardTopic, takeThisWeek, type BossTakeRow } from "./boss";
import { dayKey } from "./challenge";
import {
  HOSTILE_FREE_ROUNDS,
  claimOfTheDay,
  hostileAllowance,
  hostileLeftLine,
  hostileNextLine,
} from "./hostile";

export interface ModeTile {
  /** Today's two games, and a recording kept (#551) when there is one. */
  id: "hostile" | "boss" | "kept";
  /** One tap away, and back returns to Today (`?from=today`). */
  href: string;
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
   * The free plan's rounds as pips before the line (#500): `left` of
   * `of` lit, one going out for each round played in the last 24 hours,
   * all out at the cap. Null on Premium, for the boss, and while the
   * plan or the rows are unread.
   */
  pips: { left: number; of: number } | null;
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
}): ModeTile {
  const { now, premium, rows } = opts;
  const claim = now ? claimOfTheDay(dayKey(now)).claim : null;
  let line = NBSP;
  let pips: ModeTile["pips"] = null;
  if (premium === true) line = "Argue either side";
  else if (premium === false && rows && now) {
    const a = hostileAllowance(rows, now);
    line = a.nextAt
      ? hostileNextLine((a.nextAt.getTime() - now.getTime()) / 1000)
      : hostileLeftLine(a.left);
    pips = { left: a.left, of: HOSTILE_FREE_ROUNDS };
  }
  return {
    id: "hostile",
    href: "/hostile?from=today",
    name: "Hostile Q&A",
    subject: claim,
    line,
    done: false,
    pips,
    label: sentence(["Hostile Q&A", claim ? `Today's claim: ${claim}` : null, line]),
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
    pips: null,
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
    pips: null,
    label: sentence(["Recording kept", `${at} of ${take.name}`, "Score it before midnight"]),
  };
}
