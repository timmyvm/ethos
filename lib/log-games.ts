/**
 * The games' side of the Log (components/log/GamesList.tsx): every time they played,
 * newest first, whichever game it was.
 *
 *  - It is called what they talked about, as every recording is: the question that was
 *    drawn, the boss's topic, the claim they held.
 *  - Which game it was and how it went is under that, in the words the result had, and
 *    whether they won.
 *  - Its number is the game's own, because that is the one to compare: how long was left
 *    on the clock, how long they held their pause, how many of the boss's points. The
 *    score of the same recording is on the other side, and on its own page.
 *  - The week's boss is one a week: the one that beat him, or else the first of that
 *    week with a score, or else the first, as Games counts it (lib/boss.ts `takeThisWeek`).
 *
 * Whether one was won is asked of whoever decided it on the result (lib/round-copy.ts,
 * lib/boss-fight.ts, lib/hostile-view.ts), so the Log can never say otherwise. Pure: the
 * rows come from `fetchGameRounds` and `fetchPracticeTakes` (lib/client-data.ts).
 */

import { isBossTake } from "./boss";
import { beatenBosses, coverageOf } from "./boss-fight";
import { gameOfLessonId, type Game } from "./games";
import { bossCameTo } from "./games-menu";
import { HOSTILE_TAKE_ID, hostileRecordOf } from "./hostile";
import { weekStart } from "./level";
import { LINE_MOST, placesFor, recordingTopic } from "./log";
import { BEAT_MIN_S } from "./metrics";
import { DEAD_AIR_S } from "./pause-quality";
import { topicFromLessonId } from "./rep-config";
import { INTERVIEW_WINDOW, type GameRound, type InterviewRound, type QaRound, type RushRound } from "./round";
import { clock, clockTenth, decidingCutIn, gapSecs, roundReveal, secs } from "./round-copy";
import { hostileWon } from "./sound-recipes";

/** A stored recording as this side reads it. */
export interface GameTake {
  id: string;
  lesson_id: string | null;
  created_at: string;
  ethos_index: number | null;
  stars?: number;
  /** the boss's fact check; it is not on the game rounds' read */
  accuracy?: { score: number; coverage?: number } | null;
  /** a game's measured round, or Hostile's verdict */
  round?: unknown;
}

/** How one went: in words, in the game's own number, how much of what the game asks for that is, from nought to one, and whether it was won. */
export interface Went { verdict: string | null; number: string | null; much: number; won: boolean }
const NOTHING_KNOWN: Went = { verdict: null, number: null, much: 0, won: false };
const share = (part: number, of: number) => Math.min(1, Math.max(0, part / of));

/** They held their pause after he cut in, or they did not. */
function interrupted(r: QaRound, won: boolean): Went {
  const f = decidingCutIn(r);
  if (!f) return { verdict: "Stopped before I cut in", number: null, much: 0, won };
  const number = f.gap === null ? "0s" : gapSecs(f), much = share(f.gap ?? 0, DEAD_AIR_S);
  if (f.verdict === "through" || f.gap === null || f.gap < BEAT_MIN_S) return { verdict: "Talked over me", number, much, won };
  if (f.verdict === "filled") return { verdict: !f.fillerWord ? "Filled it with a sound" : /^u[mh]+$/i.test(f.fillerWord) ? `Filled it with an ${f.fillerWord.toLowerCase()}` : `Filled it with “${f.fillerWord}”`, number, much, won };
  if (f.verdict === "held") return { verdict: won ? "Held it" : "Held it, then stopped", number, much, won };
  return { verdict: f.verdict === "long" ? "Paused too long" : "Came back too soon", number, much, won };
}

/** How long was left when they had finished, or how long the clock had when it finished them. The bar is how much of the clock they used. */
function speedRush(r: RushRound, won: boolean): Went {
  if (r.stoppedBy === "clock" || r.lastWord === null) return { verdict: "The clock got you", number: clock(r.cap), much: 1, won: false };
  return { verdict: won ? "Beat the clock" : r.lastWord < r.cap / 2 ? "Stopped too early" : "Cut it too fine", number: secs(r.spare ?? Math.max(0, r.cap - r.lastWord)), much: share(r.lastWord, r.cap), won };
}

/** Where their last word fell. */
function interview(r: InterviewRound, won: boolean): Went {
  const last = r.lastWord ?? r.durationS, much = share(last, r.cap);
  if (won) return { verdict: "Right on time", number: clock(last), much, won };
  if (last < INTERVIEW_WINDOW[0]) return { verdict: "Too short", number: clock(last), much, won };
  return { verdict: "Too long", number: r.stoppedBy === "clock" ? clock(r.cap) : clockTenth(last), much, won };
}

/** A round as it was measured. One stored in a shape this build does not read says nothing, and never something wrong. */
export function roundWent(game: Game, round: unknown): Went {
  const r = round as GameRound | null | undefined;
  if (!r || typeof r !== "object" || r.game !== game.id) return NOTHING_KNOWN;
  try {
    const won = roundReveal(game, r).win;
    return r.game === "qa" ? interrupted(r, won) : r.game === "rush" ? speedRush(r, won) : interview(r, won);
  } catch {
    return NOTHING_KNOWN;
  }
}

/** The boss: how it ended, in the words Games and his own page have for it (lib/games-menu.ts bossCameTo), and how many of his points. Where nobody checked them there is only the score he was held to, and whether that won it: nothing is said to have been missed. */
export function bossWent(r: GameTake, won: boolean): Went {
  /* with a star it was long enough: the day's three scores were had, or the coach never answered */
  if (r.ethos_index === null) return { verdict: r.stars ? "Not scored" : "Too short to count", number: null, much: 0, won: false };
  const of = topicFromLessonId(r.lesson_id)?.truth.length ?? 0;
  const covered = coverageOf(r), checked = covered !== null && of > 0;
  return { verdict: won || checked ? bossCameTo({ beaten: won, all: covered === 1 }) : null, number: checked ? `${Math.round(covered * of)} of ${of}` : String(r.ethos_index), much: checked ? share(covered, 1) : share(r.ethos_index, 1000), won };
}

/** Hostile: how well they held their side, out of a hundred. */
function hostileWent(round: unknown): Went {
  const held = hostileRecordOf(round)?.verdict.held.score;
  if (held === undefined) return NOTHING_KNOWN;
  const won = hostileWon(held);
  return { verdict: won ? "Held your ground" : "Gave some ground", number: String(held), much: share(held, 100), won };
}

/** One time they played, as a row of the list says it. */
export interface Played extends Went {
  id: string;
  created_at: string;
  /** "boss", "hostile", or the game's own id (lib/games.ts) */
  game: string;
  /** "The boss", "Hostile Q&A", "Interrupted" */
  name: string;
  /** what they talked about */
  title: string;
  /** the one that is the best of its game, where one can be better than another by its own number */
  best: boolean;
}

/**
 * The same time they played with nothing won and no best on it: how it went is still said, in words, and its
 * number is its own. For the visit in which the support line came up for what they said (lib/account-gate.ts
 * `resting`), where nothing is held up as won.
 */
export const unsung = (r: Played): Played => ({ ...r, won: false, best: false });

const time = (r: { created_at: string }) => Date.parse(r.created_at);
const newestFirst = (rows: readonly GameTake[]) => [...rows].sort((a, b) => time(b) - time(a));

/** Which of them has the most, the first to get there where two have; and none where there is only the one, or they are all as good as each other. */
function bestBy(rows: readonly GameTake[], much: (r: GameTake) => number | null): string | null {
  const had = rows.map((r) => ({ id: r.id, at: time(r), v: much(r) })).filter((r): r is { id: string; at: number; v: number } => r.v !== null && Number.isFinite(r.v)).sort((a, b) => a.at - b.at);
  if (new Set(had.map((r) => r.v)).size < 2) return null;
  return had.reduce((a, b) => (b.v > a.v ? b : a)).id;
}

/** The boss of each week they took one, newest first. A week with none is not there: a missed week is never a row, and never a nought. */
export function bossWeeks(rows: readonly GameTake[], beaten: ReadonlySet<string> = beatenBosses(rows)): GameTake[] {
  const weeks = new Map<number, GameTake[]>();
  for (const r of newestFirst(rows).reverse()) {
    if (!isBossTake(r) || !Number.isFinite(time(r))) continue;
    const key = weekStart(new Date(r.created_at)).getTime();
    weeks.set(key, [...(weeks.get(key) ?? []), r]);
  }
  return [...weeks.values()].map((takes) => takes.find((t) => beaten.has(t.id)) ?? takes.find((t) => t.ethos_index !== null) ?? takes[0]).reverse();
}

const topic = (r: GameTake, mode: "daily" | "boss" = "daily") => recordingTopic({ lesson_id: r.lesson_id, mode, round: r.round });

/**
 * Every time they have played, the newest first, one game or another. Nothing is held
 * back by a plan: a game's rounds are how its levels open.
 */
export function gamesPlayed(read: readonly GameTake[]): Played[] {
  /* a row that came in both reads is one row */
  const rows = [...new Map(read.map((r) => [r.id, r])).values()];
  const beaten = beatenBosses(rows), weeks = bossWeeks(rows, beaten);
  const bestBoss = bestBy(weeks, (r) => (r.ethos_index === null ? null : coverageOf(r)));
  const hostile = rows.filter((r) => r.lesson_id === HOSTILE_TAKE_ID);
  const bestHeld = bestBy(hostile, (r) => hostileRecordOf(r.round)?.verdict.held.score ?? null);
  return [
    ...weeks.map((r): Played => ({ id: r.id, created_at: r.created_at, game: "boss", name: "The boss", title: topic(r, "boss"), best: r.id === bestBoss, ...bossWent(r, beaten.has(r.id)) })),
    ...hostile.map((r): Played => ({ id: r.id, created_at: r.created_at, game: "hostile", name: "Hostile Q&A", title: topic(r), best: r.id === bestHeld, ...hostileWent(r.round) })),
    ...rows.flatMap((r): Played[] => {
      const game = gameOfLessonId(r.lesson_id);
      return game ? [{ id: r.id, created_at: r.created_at, game: game.id, name: game.name, title: topic(r), best: false, ...roundWent(game, r.round) }] : [];
    }),
  ].sort((a, b) => time(b) - time(a));
}

/**
 * How tall a bar of it stands. How it went comes first, so nothing they lost stands over anything they won:
 * one that was won is from seven tenths of the line to all of it, and one that was not from a fifth to
 * three fifths. Inside each, the more of what its game asks for, the taller: so the taller, the closer.
 * Nobody's worst is nothing.
 */
const WON = [0.7, 1] as const, NOT_WON = [0.2, 0.6] as const;
export const gameBar = ({ won, much }: Pick<Went, "won" | "much">): number => { const [from, to] = won ? WON : NOT_WON; return from + (to - from) * Math.min(1, Math.max(0, much)); };
/** The line over the list, the oldest first: a bar each time they played. Past as many as it has places for it is the newest of them. */
export function gamesLine(newestFirst: readonly Played[]): { bars: { r: Played; h: number }[]; places: number } {
  const shown = newestFirst.slice(0, LINE_MOST).reverse();
  return { bars: shown.map((r) => ({ r, h: gameBar(r) })), places: placesFor(shown.length) };
}

/** The number over it is how many they won: "9", "won of 13 games". Where that is none it is how many there have been, because a nought is never said. */
export function gamesCaption(played: readonly Pick<Played, "won">[]): { number: string; is: string; back: string } {
  const n = played.length, won = played.filter((r) => r.won).length;
  if (!won) return { number: String(n), is: n === 1 ? "game so far" : "games so far", back: n === 1 ? "1 game" : `all ${n}` };
  return { number: String(won), is: n === 1 ? "game, and you won it" : won === n ? "games, and you won them all" : `won of ${n} games`, back: `${won} won` };
}
