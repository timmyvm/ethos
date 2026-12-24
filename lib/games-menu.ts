/**
 * What Games says: every key's name, its one line, and the one fact about it
 * that matters today. Pure, so the page (app/games/page.tsx) only lays the
 * words out and every state can be read here.
 *
 *  - A game's fact is its level (lib/ladder.ts). Unknown is never said as
 *    Level 1: while the rounds are read, or when they did not load, there is
 *    no fact at all.
 *  - A free account plays one Premium game a day, in rotation (lib/games.ts
 *    `gameOfTheDay`). Its key says "Free today", then when it is free again.
 *    The other says "Premium".
 *  - Hostile Q&A is free, with so many rounds in any 24 hours (lib/hostile.ts).
 *    Its key counts what is left, and at none its line says when the next opens.
 *  - The week's boss says the number to beat, then "Done this week", or "Beaten
 *    this week", until Monday.
 *
 * Days are the device's own (`dayKey`, lib/days.ts), read after mount and
 * never in render: a server's day is not the phone's.
 */

import { nextRound } from "./allowance-copy";
import { BOSS_DONE_LINE } from "./boss";
import { BOSS_BEATEN_LINE } from "./boss-fight";
import { dayKey } from "./days";
import { DAY_ROTATION, gameById, gameOfTheDay, gameOpen, type Game } from "./games";
import { hostileAllowance, roundsLeft } from "./hostile";
import { ladderState, roundsToday, type LadderRow } from "./ladder";
import type { PaywallAsk } from "@/components/Paywall";
import { backAt, clockTime } from "./time-label";

/** The word at a key's right end, and what kind of word it is. */
export interface Fact {
  say: string;
  /** now: something they can do today and not every day. good: earned. gold: won. royal: it costs money. */
  tone: "plain" | "now" | "good" | "gold" | "royal";
}

/** The rounds the levels are read from: null while in flight, "failed" when they did not come. */
export type Rounds = readonly LadderRow[] | null | "failed";

/**
 * What each key is called, and what is different about doing it: one line each, and
 * read one after another none can be taken for another. `He`, in the only line that has
 * one, is whoever wants a pen sold to him: Demos goes by his name.
 */
export const MENU = {
  qa: { name: "Q&A", line: "Demos cuts in. Hold your pause" },
  hostile: { name: "Hostile Q&A", line: "Pick a side. Demos attacks it" },
  /* The practice interview (lib/room-script.ts). It goes by its first line, so it is never taken for the Premium game called Interview, and nobody passes it. */
  room: { name: "Sell me this pen", line: "He says no to everybody" },
  rush: { name: "Speed rush", line: "Finish before the clock does" },
  interview: { name: "Interview", line: "Real questions, 60 to 90 seconds" },
} as const;

/** Upload is not a game, so it is a row at the foot of them, beside their scores. What a file may be is said there, before one is chosen (lib/upload.ts). */
export const UPLOAD_ROW = "Score a recording you already have";

/** What the boss asks, over its topic: the order of things, and no clock (#486). */
export const BOSS_RULE = "Read it, then explain it from memory";

/** The level a game is played at, for its key. Null while unknown. */
export function levelFact(rounds: Rounds, gameId: string, now: Date | null): Fact | null {
  if (!Array.isArray(rounds) || !now) return null;
  const at = ladderState(rounds, gameId, now);
  return at.mastered ? { say: "Mastered", tone: "good" } : { say: `Level ${at.open}`, tone: "plain" };
}

/** Where this week's boss stands: still to do, done, or beaten. Null while the recordings are read. */
export type BossWeek = "open" | "done" | "beaten" | null;

/** The boss's fact: the number to beat, and once it is taken what came of it. On a first there is none to beat, and while the week is unread it says nothing. */
export function bossFact(week: BossWeek, last?: number | null): Fact | null {
  if (week === "beaten") return { say: BOSS_BEATEN_LINE, tone: "gold" };
  if (week === "done") return { say: BOSS_DONE_LINE, tone: "good" };
  return week === "open" && typeof last === "number" ? { say: `${last} to beat`, tone: "plain" } : null;
}

export { roundsLeft };

/**
 * Hostile Q&A's key: what is left on the free plan, or when the next round
 * opens. Premium has no count, so its key has no fact. Nothing is said until
 * the plan, the recordings and the clock are all known.
 */
export function hostileKey(p: {
  now: Date | null;
  premium: boolean | null;
  rows: readonly { lesson_id: string | null; created_at: string }[] | null;
  clock?: (d: Date) => string;
}): { line: string; fact: Fact | null } {
  const line = MENU.hostile.line;
  if (p.premium !== false || !p.rows || !p.now) return { line, fact: null };
  const { left, nextAt } = hostileAllowance(p.rows, p.now);
  if (nextAt) return { line: nextRound(backAt(nextAt, p.now, p.clock ?? clockTime)), fact: null };
  return { line, fact: { say: roundsLeft(left), tone: "plain" } };
}

/** Where today's free game stands for a free account. */
type DayState =
  /** Not read yet: nothing is said, and a press waits for it. */
  | "unknown"
  /** Playable now. */
  | "open"
  /** Today's round is taken. */
  | "spent";

/**
 * Today's free game for a free account. A failed read of the rounds
 * degrades open, as every allowance here does: the round is the
 * player's own, and nothing paid is given away by one more.
 */
export function dayState(game: Game, opts: { dayKey: string | null; rows: Rounds; now?: Date }): DayState {
  if (!opts.dayKey) return "unknown";
  if (opts.rows === null) return "unknown";
  const played = opts.rows === "failed" ? 0 : roundsToday(opts.rows, game.id, opts.now ?? new Date());
  return gameOpen(game, { premium: false, dayKey: opts.dayKey, roundsTodayOfGame: played }) ? "open" : "spent";
}

/**
 * A Premium game's fact. On Premium it is its level, like any game's. On the
 * free plan it is whether today is its day. Null while the plan is unread.
 */
export function premiumFact(game: Game, p: { premium: boolean | null; rounds: Rounds; now: Date | null }): Fact | null {
  if (p.premium === null || !p.now) return null;
  if (p.premium) return levelFact(p.rounds, game.id, p.now);
  const today = dayKey(p.now);
  if (gameOfTheDay(today) !== game.id) return { say: "Premium", tone: "royal" };
  const at = dayState(game, { dayKey: today, rows: p.rounds, now: p.now });
  if (at === "open") return { say: "Free today", tone: "now" };
  return at === "spent" ? { say: freeAgainLine(game.id, p.now) ?? "Premium", tone: "plain" } : null;
}

/**
 * The question ids already asked in a game, newest first, for
 * `drawFresh`. `rows` come oldest first, as `fetchGameRounds` hands them.
 */
export function lessonIdsNewestFirst(rows: readonly { lesson_id: string | null }[]): (string | null)[] {
  return [...rows].reverse().map((r) => r.lesson_id);
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
}

/** The next day after today on which `gameId` is the free game, or null if it never is. */
export function nextFreeDay(gameId: string, now: Date = new Date()): Date | null {
  for (let k = 1; k <= DAY_ROTATION.length; k++) {
    const d = addDays(now, k);
    if (gameOfTheDay(dayKey(d)) === gameId) return d;
  }
  return null;
}

/** "Free Sunday", or "Free tomorrow": the same words as "Free today", on another day. */
export function freeAgainLine(gameId: string, now: Date = new Date()): string | null {
  const d = nextFreeDay(gameId, now);
  if (!d) return null;
  const tomorrow = dayKey(addDays(now, 1)) === dayKey(d);
  return `Free ${tomorrow ? "tomorrow" : WEEKDAYS[d.getDay()]}`;
}

/**
 * What the Premium sheet says over one of the two: the game, and when it is theirs
 * without paying. It used to open on "Premium opens everything", with what was pressed
 * in the last of five rows and nothing about tomorrow.
 */
export function premiumAsk(game: Game, now: Date): PaywallAsk {
  const free = freeAgainLine(game.id, now)?.replace("Free ", "").replace(/^(?!tomorrow)/, "on ");
  return { reason: game.name, headline: `${game.name}, any day`, taste: free ? `With Premium, or play it free ${free}.` : "With Premium.", first: "games" };
}

/** Tomorrow's free game, named: "Interview is free tomorrow". */
export function tomorrowLine(now: Date = new Date()): string {
  const game = gameById(gameOfTheDay(dayKey(addDays(now, 1))));
  return `${game?.name ?? "Another game"} is free tomorrow`;
}

/** Needs the server the whole way through, so with no internet it cannot start. */
export const NEEDS_NET = "Needs the internet";
