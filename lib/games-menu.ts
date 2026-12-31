/**
 * What Games says: every key's name, its one line, how far they have got with it, and
 * whether it can be played today. Pure, so the page (app/games/page.tsx) only lays the
 * words out and every state can be read here.
 *
 *  - A key has one kind of fact: the level it is played at (lib/ladder.ts), or that it
 *    is mastered. Unknown is never said as Level 1: while the rounds are read, or when
 *    they did not load, there is nothing there. Once a game has a score its tile says
 *    the best of them, and its level as a line of three (`tileStats`).
 *  - One that cannot be played today is down, and its line says when it opens, or what
 *    it wants. A free account plays one Premium game a day, in rotation (lib/games.ts
 *    `gameOfTheDay`), and so many rounds of Hostile Q&A in any 24 hours (lib/hostile.ts).
 *    It opens, and is never said to be free: "Free tomorrow" was read as a price.
 *  - Where Premium is for sale (lib/app-money.ts `onSaleHere`) a Premium game is never
 *    down: it says so at its right end, and opens the sheet.
 *  - A game is a recording, so it takes one of the day's three scores. That is said over
 *    all of them, once there are fewer than three (`scoresLine`).
 *  - The week's boss says the number to beat, and once he is taken how that went, until
 *    Monday. A win on the score alone is said to be that, and never that every point was
 *    there (`bossCameTo`).
 *
 * Days are the device's own (`dayKey`, lib/days.ts), read after mount and
 * never in render: a server's day is not the phone's.
 */

import { BOSS_DONE_LINE, isBossTake } from "./boss";
import { bossVerdict } from "./result-boss";
import { dayKey } from "./days";
import { DAY_ROTATION, gameOfLessonId, gameOfTheDay, gameOpen, type Game } from "./games";
import { HOSTILE_TAKE_ID, hostileAllowance } from "./hostile";
import { ladderState, roundsToday, type LadderRow } from "./ladder";
import { weekStart } from "./level";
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
 * app/globals.css): a card is its room in small, so what is pressed is what they get.
 * `lit` is the same wall with the lights up, which is how its tile has it in Games: in a
 * room the lights are low, and on a white page beside an orange key that was dusty and
 * grey (Timothy, 31 Dec, #989). A room's colour is that game's and nothing else's. Pressed,
 * the tile goes down to `cover`, so the wall that grows out of it is the one it had.
 */
export const MENU = {
  qa: { name: "Interrupted", line: "I cut in. Hold your nerve", cover: "#1F4A44", lit: "#17594F" },
  hostile: { name: "Hostile Q&A", line: "Pick a side. I attack it", cover: "#6E2518", lit: "#7A2417" },
  /* The practice interview (lib/room-script.ts). It goes by its first line, so it is never taken for the Premium game called Interview, and nobody passes it. */
  room: { name: "Sell me this pen", line: "He says no to everybody", cover: "#5B4D86", lit: "#5A45A0" },
  rush: { name: "Speed rush", line: "Finish before time runs out", cover: "#1E2A52", lit: "#1B2F6E" },
  interview: { name: "Interview", line: "Finish while the clock is green", cover: "#465166", lit: "#3F5578" },
} as const;

/** Upload is not a game, so it is a row at the foot of them, beside their scores. What a file may be is said there, before one is chosen (lib/upload.ts). */
export const UPLOAD_ROW = "Score a recording you already have";

/** Needs the server the whole way through, so with no internet it cannot start. */
export const NEEDS_NET = "Needs a signal";
/** Somebody with no account who has had the one recording that needs none (lib/games-wall.ts). It is said once, over the games it is about, from one side of the page to the other, and the page is the one everybody has; only the file at the foot, which is no game, says it for itself. It was two small grey lines at the end of the page's name, which is where a figure stands. */
export const GAMES_NEED_NAME = "All but the pen one need an account. It’s free.";
export const NEEDS_NAME = "Needs an account";
/** What the boss's key is called here. "New boss" is a new manager to somebody at work, and this one is only this week's. */
export const BOSS_HERE = "This week’s boss";
/** The one orange key on his poster, in what pressing it does: as the boss he is him, never me. Once he is taken there is nothing left to press for, so it is paper, and how it went is behind it. */
export const BOSS_GO = "Take him on";
export const BOSS_WENT = "See how it went";

/**
 * How wide each letter of Lexend at its heaviest is, in thousandths of its size: enough of
 * them to say how long a word is before it is drawn. What is not here is as wide as an n.
 */
const WIDE: Record<string, number> = Object.fromEntries("A692 B706 C691 D773 E659 F610 G778 H788 I590 J675 K742 L613 M884 N813 O805 P675 Q805 R705 S638 T661 U767 V711 W991 X713 Y662 Z694 a641 b651 c520 d633 e553 f393 g678 h653 i338 j338 k652 l328 m981 n653 o602 p651 q641 r478 s492 t405 u653 v620 w849 x626 y638 z580 –631 -472 ’292 ñ653".split(" ").map((p) => [p[0], Number(p.slice(1))]));
WIDE[" "] = 338;
const ADVANCE = 653;
/** The column the poster's words have beside him, and the lines they may take, at each of the sizes they can be said in: what it is drawn at on a phone 393 wide (app/look/games.css `.boss-ask`), and everything on the poster keeps step with its width. Three lines at the biggest, and four a step under it: the room over the ledge has that much, and nothing is said smaller than the step under. */
const ASK_FITS = [["l", 30, 3], ["m", 28, 4], ["s", 24, 4], ["xs", 20, 4]] as const;
const ASK_COLUMN = 196;
const wide = (word: string, size: number) => ([...word].reduce((sum, c) => sum + (WIDE[c] ?? ADVANCE), 0) / 1000 - 0.012 * word.length) * size;

/** The few words that are longer than the column is wide at any size worth reading: where each may be turned, as a dictionary has it. */
const TURNS: Record<string, string> = { superconductivity: "super\u00adconductivity", containerisation: "container\u00adisation", gerrymandering: "gerry\u00admandering" };
/** What the poster says, with a place to turn in a word that is too long for it: seen only where a line ends there, as a hyphen. */
export const askTurned = (says: string): string => says.replace(/[A-Za-z]{13,}/g, (word) => TURNS[word.toLowerCase()] ?? word);

/**
 * How big the boss's ask is said on his poster: as big as leaves its longest word whole on a
 * line beside him, and all of it in the lines there are. Worked out from the words alone, so
 * it is right in the first frame and on a page that is drawn before it is looked at
 * (components/TabPictures.tsx): nothing is measured.
 */
export function askFit(says: string): (typeof ASK_FITS)[number][0] {
  /* a line may turn after a space, a hyphen or a dash, and where a long word says it may: the space counted after those is only room to spare */
  const words = says.replace(/\u00ad/g, "-").replace(/([–-])/g, "$1 ").split(/\s+/).filter(Boolean);
  for (const [name, size, most] of ASK_FITS) {
    const space = wide(" ", size);
    let lines = 1, at = 0, fits = true;
    for (const w of words) {
      const long = wide(w, size);
      if (long > ASK_COLUMN) { fits = false; break; }
      if (at && at + space + long > ASK_COLUMN) { lines++; at = long; } else at += (at ? space : 0) + long;
    }
    if (fits && lines <= most) return name;
  }
  return "xs";
}

/** A line that begins with how many, as the two things it is: the figure, and the words that say what it is a figure of ("2", "scores left today"). One with no figure is all words. */
export function figureFirst(line: string): { figure: string | null; is: string } {
  const m = /^(\d+)\s+(.+)$/.exec(line);
  return m ? { figure: m[1], is: m[2] } : { figure: null, is: line };
}

/** How far somebody has got with a game, for its tile: the best score a round of it had, and the level it is played at where it has levels. */
export interface TileStats {
  /** out of 1000 */
  best: number;
  /** 1 to 3, the highest that is open; null where the game has none, or they are not read */
  level: { open: number; mastered: boolean } | null;
}
/** what the figure on a tile is: a score is a score wherever it is big */
export const BEST_SCORE = "best score";
/** the games that are played in levels (lib/ladder.ts): Hostile Q&A and the pen have none */
const HAS_LEVELS: readonly string[] = ["qa", "rush", "interview"];

/**
 * What a tile says once its game has been played and scored: its best score, and its level.
 * Null until then, and null while nothing is read: a tile nobody has a score on says what
 * the game is, and a nought is never said. `rows` are every recording (the spine), which
 * has Hostile's rounds in it; `rounds` are the three games' own, with what was measured.
 */
export function tileStats(gameId: string, p: { rows: readonly { lesson_id: string | null; ethos_index?: number | null }[] | null; rounds: Rounds; now: Date | null }): TileStats | null {
  const mine = (id: string | null) => (gameId === "hostile" ? id === HOSTILE_TAKE_ID : !!id?.startsWith(`game:${gameId}:`));
  const rounds = Array.isArray(p.rounds) ? p.rounds : null;
  const scores = [...(p.rows ?? []), ...(rounds ?? [])].flatMap((r) => (mine(r.lesson_id) && typeof r.ethos_index === "number" ? [r.ethos_index] : []));
  if (!scores.length) return null;
  const at = rounds && p.now && HAS_LEVELS.includes(gameId) ? ladderState(rounds, gameId, p.now) : null;
  return { best: Math.max(...scores), level: at && { open: at.open, mastered: at.mastered } };
}
/**
 * What is left of the day's three scores, on the line of the page's name, for whoever counts them: it is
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

/** what the figure beside his key is, on his poster and on the front of his room: the last boss's score */
export const TO_BEAT = "to beat";
/** A win on the score alone: he is beaten by every one of his points, or by a score over the last one (lib/boss-fight.ts), and this is the second. */
export const WON_ON_SCORE = "Won on score";
/**
 * What a taken boss came to, in the result's own words (lib/result-boss.ts) but for one. "All points
 * covered" is only said where every point was: it stood, as big as the page gets, over "3 of 4 points"
 * (true or gone, COPY-RULES). A win that was not that was won on the score, checked or not.
 */
export const bossCameTo = ({ beaten, all, checked = true }: { beaten: boolean; /** every one of his points was covered */ all: boolean; /** the points came back */ checked?: boolean }): string =>
  beaten && !all ? WON_ON_SCORE : bossVerdict({ beaten, checked });

/**
 * What the boss's key says. Open, it is what he asks, with the number to beat where there is
 * one. Once he is taken it is how that went, in the result's own words, and when there is a
 * new one; on Premium there is another whenever they like, so nothing is said of when.
 */
export function bossSays(week: BossWeek, p: { asks: string; last?: number | null; premium: boolean | null; /** every one of his points was covered */ all?: boolean }): { says: string; fact: string | null } {
  if (week === null || week === "open") return { says: p.asks, fact: week === "open" && typeof p.last === "number" ? `${p.last} ${TO_BEAT}` : null };
  return { says: week === "done" ? BOSS_DONE_LINE : bossCameTo({ beaten: week === "beaten", all: !!p.all }), fact: p.premium === false ? "New one on Monday" : null };
}

/**
 * What it takes, on the front of his room before anybody has started (app/boss/page.tsx): that
 * there is one go, on a plan that has one, because somebody lost theirs thinking there was a
 * spare; and what beats him, which is all of his points, or a score over the last boss's where
 * there has been one. The score itself is not in the words: it stands beside them as a figure
 * ("648", "to beat"), the same one his poster has, so it is said once. It read "So does a score
 * over 648.", which had nothing for "does" to mean, in a sentence that said "from memory" twice
 * on one page.
 */
export const bossTakes = (of: number, { last, once }: { last: number | null | undefined; once: boolean }): string[] =>
  [...(once ? ["One go a week."] : []), typeof last === "number" ? `Say all ${of} points, or beat the score.` : `Say all ${of} points from memory.`];

/** A figure, and the words that say what it is a figure of. */
export interface Figure { figure: string; is: string }
/** what the figure beside a taken boss's points is: a score is a score wherever it is big */
export const BOSS_SCORE = "score";
/**
 * How a taken boss went, as the figures on the front of his room: how many of his points, where
 * somebody checked them, and the score it had. Each is a figure and what it is a figure of, and
 * one that nobody knows is not there: never a nought in its place.
 */
export const bossFigures = ({ covered, of, index }: { /** how many of his points: null where nobody checked */ covered: number | null; of: number; index: number | null }): Figure[] => [
  ...(covered === null ? [] : [{ figure: String(covered), is: `of\u00a0${of}\u00a0points` }]),
  ...(index === null ? [] : [{ figure: String(index), is: BOSS_SCORE }]),
];

/**
 * How many times they have played, for the row that leads to them: as many as the Log's games
 * side lists (lib/log-games.ts `gamesPlayed`), which is a boss a week, every round of Hostile
 * Q&A and every round of a game. Null until every recording is read, and nothing where there
 * are none: a nought is never said.
 */
export function gamesCount(rows: readonly { lesson_id: string | null; created_at: string }[] | null): number | null | undefined {
  if (!rows) return null;
  const weeks = new Set(rows.filter((r) => isBossTake(r) && Number.isFinite(Date.parse(r.created_at))).map((r) => weekStart(new Date(r.created_at)).getTime()));
  const n = weeks.size + rows.filter((r) => r.lesson_id === HOSTILE_TAKE_ID || !!gameOfLessonId(r.lesson_id)).length;
  return n || undefined;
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
