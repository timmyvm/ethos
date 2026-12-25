/**
 * What Games says: every key's name, its one line, how far they have got with it, and
 * whether it can be played today. Pure, so the page (app/games/page.tsx) only lays the
 * words out and every state can be read here.
 *
 *  - At a key's right end there is one kind of thing: the level it is played at
 *    (lib/ladder.ts), or that it is mastered. Unknown is never said as Level 1: while
 *    the rounds are read, or when they did not load, there is nothing there.
 *  - One that cannot be played today is down, and its line says when it opens, or what
 *    it wants. A free account plays one Premium game a day, in rotation (lib/games.ts
 *    `gameOfTheDay`), and so many rounds of Hostile Q&A in any 24 hours (lib/hostile.ts).
 *    It opens, and is never said to be free: "Free tomorrow" was read as a price.
 *  - Where Premium is for sale (lib/app-money.ts `onSaleHere`) a Premium game is never
 *    down: it says so at its right end, and opens the sheet.
 *  - A game is a recording, so it takes one of the day's three scores. That is said over
 *    all of them, once there are fewer than three (`scoresLine`).
 *  - The week's boss says the number to beat, and once he is taken how that went, until
 *    Monday.
 *
 * Days are the device's own (`dayKey`, lib/days.ts), read after mount and
 * never in render: a server's day is not the phone's.
 */

import { BOSS_DONE_LINE } from "./boss";
import { bossVerdict } from "./result-boss";
import { dayKey } from "./days";
import { DAY_ROTATION, gameOfTheDay, gameOpen, type Game } from "./games";
import { hostileAllowance } from "./hostile";
import { ladderState, roundsToday, type LadderRow } from "./ladder";
import { DAILY_GRANT } from "./metering";
import type { PaywallAsk } from "@/components/Paywall";
import { backAt, clockTime } from "./time-label";

/** The word at a key's right end, and what kind of word it is. */
export interface Fact {
  say: string;
  /** good: earned. gold: won. royal: it costs money. */
  tone: "plain" | "good" | "gold" | "royal";
}

/** The rounds the levels are read from: null while in flight, "failed" when they did not come. */
export type Rounds = readonly LadderRow[] | null | "failed";

/**
 * What each key is called, and what is different about doing it: one line each, and
 * read one after another none can be taken for another. Demos says them, so `I` is him;
 * `He`, in the only line that has one, is whoever wants a pen sold to him. `cover` is the
 * wall of the room behind it (components/rep/sets, and the pen man's own in
 * app/globals.css): a card is its room's sleeve, so what is pressed is what they get.
 */
export const MENU = {
  qa: { name: "Interrupted", line: "I cut in. Hold your nerve", cover: "#1F4A44" },
  hostile: { name: "Hostile Q&A", line: "Pick a side. I attack it", cover: "#6E2518" },
  /* The practice interview (lib/room-script.ts). It goes by its first line, so it is never taken for the Premium game called Interview, and nobody passes it. */
  room: { name: "Sell me this pen", line: "He says no to everybody", cover: "#5B4D86" },
  rush: { name: "Speed rush", line: "Finish before I’m buried", cover: "#1E2A52" },
  interview: { name: "Interview", line: "Finish while the clock is green", cover: "#465166" },
} as const;

/** Upload is not a game, so it is a row at the foot of them, beside their scores. What a file may be is said there, before one is chosen (lib/upload.ts). */
export const UPLOAD_ROW = "Score a recording you already have";

/** Needs the server the whole way through, so with no internet it cannot start. */
export const NEEDS_NET = "Needs a signal";
/** Somebody with no account who has had the one recording that needs none (lib/games-wall.ts). It is said once, on the key over the games, and each of them says what it is; only the file at the foot, which is no game, says it for itself. */
export const GAMES_NEED_NAME = "Every game but the pen one needs an account.";
export const NEEDS_NAME = "Needs an account";
/** The boss, for somebody who has never met him */
export const BOSS_LINE = "Read it, then say it from memory";
/** What the boss's key is called here. "New boss" is a new manager to somebody at work, and this one is only this week's. */
export const BOSS_HERE = "This week’s boss";
/** He has no room, and his own card is the orange one; this is his sleeve among the others, for somebody who has to sign first. */
export const BOSS_COVER = "#7A4A1E";

/**
 * What is left of the day's three scores, under the page's name, for whoever counts them: it is
 * the one thing that changes what they are about to get, and two people found it out afterwards.
 * With all three there it changes nothing, so nothing is said; nor on Premium, nor until both
 * the plan and what has been used are known.
 */
export function scoresLine(p: { premium: boolean | null; used: number | null }): string | null {
  if (p.premium !== false || !p.used) return null;
  const left = Math.max(0, DAILY_GRANT - p.used);
  return left ? `${left} score${left === 1 ? "" : "s"} left today` : "Stars only until midnight";
}

/** The level a game is played at, for its key. Null while unknown. */
export function levelFact(rounds: Rounds, gameId: string, now: Date | null): Fact | null {
  if (!Array.isArray(rounds) || !now) return null;
  const at = ladderState(rounds, gameId, now);
  return at.mastered ? { say: "Mastered", tone: "gold" } : { say: `Level ${at.open}`, tone: "plain" };
}

/** Where this week's boss stands: still to do, beaten, not beaten, or done and nobody can say how it went (his points were never checked, or it has been deleted). Null while the recordings are read. */
export type BossWeek = "open" | "beaten" | "standing" | "done" | null;

/** How a taken one went, from the light read of it. */
export const bossWeek = (take: { id?: string } | null, { beaten, share }: { beaten: boolean; /** how much of him was covered: null where nobody checked */ share: number | null }): Exclude<BossWeek, null> =>
  !take ? "open" : beaten ? "beaten" : take.id && share !== null ? "standing" : "done";

/**
 * What the boss's key says. Open, it is what he asks, with the number to beat where there is
 * one. Once he is taken it is how that went, word for word as the result had it, and when
 * there is a new one; on Premium there is another whenever they like, so nothing is said of when.
 */
export function bossSays(week: BossWeek, p: { asks: string; last?: number | null; premium: boolean | null }): { says: string; fact: string | null } {
  if (week === null || week === "open") return { says: p.asks, fact: week === "open" && typeof p.last === "number" ? `${p.last} to beat` : null };
  return { says: week === "done" ? BOSS_DONE_LINE : bossVerdict({ beaten: week === "beaten" }), fact: p.premium === false ? "New one on Monday" : null };
}

/** Whether a key can be pressed for its game today, and what its second line says. `at` is when that stops being so. */
export interface Stands { line: string; off: boolean; at?: Date }

/** Hostile Q&A's key: its line, or when the next round opens once the day's are had. Where Premium is for sale it stays up all the same: the page behind it is the one that offers more rounds (components/hostile/NoRound.tsx). Nothing is said until the plan, the recordings and the clock are all known, and Premium has no limit. */
export function hostileKey(p: {
  now: Date | null;
  premium: boolean | null;
  sells?: boolean;
  rows: readonly { lesson_id: string | null; created_at: string }[] | null;
  clock?: (d: Date) => string;
}): Stands {
  const line = MENU.hostile.line;
  if (p.premium !== false || !p.rows || !p.now) return { line, off: false };
  const { nextAt } = hostileAllowance(p.rows, p.now);
  /* "Opens tomorrow at 7:24 am", or "Opens at 3:41 pm" where that is today */
  return nextAt ? { line: `Opens ${backAt(nextAt, p.now, p.clock ?? clockTime)}`, off: !p.sells, at: nextAt } : { line, off: false };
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
 * A Premium game's key. On Premium, or on the day it is everybody's, it is like any
 * other game's. Otherwise it is down until its next day, and says which that is; or,
 * where Premium is for sale, it is up, and says that. Nothing is said of it while the plan
 * is unread, so a paying account never sees the word go by (#146).
 */
export function premiumKey(game: Game, p: { premium: boolean | null; rounds: Rounds; now: Date | null; sells: boolean }): Stands & { fact: Fact | null; /** it opens the Premium sheet */ sells: boolean } {
  const { line } = MENU[game.id as keyof typeof MENU];
  const up = { line, off: false, sells: false };
  if (p.premium === null || !p.now) return { ...up, fact: null };
  const today = dayKey(p.now), at = p.premium ? "open" : gameOfTheDay(today) === game.id ? dayState(game, { dayKey: today, rows: p.rounds, now: p.now }) : "spent";
  if (at === "open") return { ...up, fact: levelFact(p.rounds, game.id, p.now) };
  if (at === "unknown") return { ...up, fact: null };
  if (p.sells) return { ...up, fact: { say: "Premium", tone: "royal" }, sells: true };
  return { line: opensLine(game.id, p.now) ?? line, off: true, at: startOf(addDays(p.now, 1)), fact: null, sells: false };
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
const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** The next day after today on which `gameId` is the free game, or null if it never is. */
export function nextFreeDay(gameId: string, now: Date = new Date()): Date | null {
  for (let k = 1; k <= DAY_ROTATION.length; k++) {
    const d = addDays(now, k);
    if (gameOfTheDay(dayKey(d)) === gameId) return d;
  }
  return null;
}

/** "tomorrow", or "on Sunday". */
const whichDay = (d: Date, now: Date) => (dayKey(addDays(now, 1)) === dayKey(d) ? "tomorrow" : `on ${WEEKDAYS[d.getDay()]}`);

/** "Opens tomorrow", "Opens on Sunday". */
export function opensLine(gameId: string, now: Date = new Date()): string | null {
  const d = nextFreeDay(gameId, now);
  return d && `Opens ${whichDay(d, now)}`;
}

/**
 * What the Premium sheet says over one of the two: the game, and when it is theirs
 * without paying. `play` is the address its key has, so that once they are in they are
 * at the thing they came for.
 */
export function premiumAsk(game: Game, now: Date, play?: string): PaywallAsk {
  const free = nextFreeDay(game.id, now);
  return { reason: game.name, headline: `${game.name}, any day`, taste: free ? `With Premium, or play it free ${whichDay(free, now)}.` : "With Premium.", first: "games", ...(play ? { go: { label: `Play ${game.name}`, href: play } } : null) };
}
