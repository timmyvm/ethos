/**
 * The games' side of the Log (components/log/GamesList.tsx): every game they have
 * played, and each time they played it, newest first.
 *
 *  - It is called what they talked about, as every recording is: the question that was
 *    drawn, the boss's topic, the claim they held.
 *  - How it went is said first, and whether they won, in the words the result had.
 *  - Its number is the game's own, because that is the one to compare: how long was left
 *    on the clock, how long they held their pause, how many of the boss's points. The
 *    Ethos number of the same recording is on the other side.
 *  - The week's boss is one a week: the first of that week with a number, or else the
 *    first, as Games counts it (lib/boss.ts `takeThisWeek`).
 *
 * Whether one was won is asked of whoever decided it on the result (lib/round-copy.ts,
 * lib/boss-fight.ts, lib/hostile-view.ts), so the Log can never say otherwise. Pure: the
 * rows come from `fetchGameRounds` and `fetchPracticeTakes` (lib/client-data.ts).
 */

import { isBossTake } from "./boss";
import { beatenBosses, coverageOf } from "./boss-fight";
import { GAMES, gameOfLessonId, type Game } from "./games";
import { HOSTILE_TAKE_ID, hostileRecordOf } from "./hostile";
import { ladderState, type LadderRow } from "./ladder";
import { weekStart } from "./level";
import { LINE_MOST, placesFor, recordingTopic } from "./log";
import { BEAT_MIN_S } from "./metrics";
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

/** How one went: in words, in the game's own number, and whether it was won. */
export interface Went { verdict: string | null; number: string | null; won: boolean }
const NOTHING_KNOWN: Went = { verdict: null, number: null, won: false };

/** They held their pause after he cut in, or they did not. */
function interrupted(r: QaRound, won: boolean): Went {
  const f = decidingCutIn(r);
  if (!f) return { verdict: "Stopped before he cut in", number: null, won };
  const number = f.gap === null ? "0s" : gapSecs(f);
  if (f.verdict === "through" || f.gap === null || f.gap < BEAT_MIN_S) return { verdict: "Talked over Demos", number, won };
  if (f.verdict === "filled") return { verdict: !f.fillerWord ? "Filled it with a sound" : /^u[mh]+$/i.test(f.fillerWord) ? `Filled it with an ${f.fillerWord.toLowerCase()}` : `Filled it with “${f.fillerWord}”`, number, won };
  if (f.verdict === "held") return { verdict: won ? "Held it" : "Held it, then stopped", number, won };
  return { verdict: f.verdict === "long" ? "Paused too long" : "Came back too soon", number, won };
}

/** How long was left when they had finished, or how long the clock had when it finished them. */
function speedRush(r: RushRound, won: boolean): Went {
  if (r.stoppedBy === "clock" || r.lastWord === null) return { verdict: "The clock got you", number: clock(r.cap), won: false };
  return { verdict: won ? "Beat the clock" : r.lastWord < r.cap / 2 ? "Stopped too early" : "Cut it too fine", number: secs(r.spare ?? Math.max(0, r.cap - r.lastWord)), won };
}

/** Where their last word fell. */
function interview(r: InterviewRound, won: boolean): Went {
  const last = r.lastWord ?? r.durationS;
  if (won) return { verdict: "Right on time", number: clock(last), won };
  if (last < INTERVIEW_WINDOW[0]) return { verdict: "Too short", number: clock(last), won };
  return { verdict: "Too long", number: r.stoppedBy === "clock" ? clock(r.cap) : clockTenth(last), won };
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

/** The boss: how many of his points. Where nobody checked them there is only the number he was held to. */
export function bossWent(r: GameTake, won: boolean): Went {
  if (r.ethos_index === null) return { verdict: "Too short to count", number: null, won: false };
  const of = topicFromLessonId(r.lesson_id)?.truth.length ?? 0;
  const share = coverageOf(r);
  return { verdict: won ? "Beat him" : "He’s still standing", number: share === null || !of ? String(r.ethos_index) : `${Math.round(share * of)} of ${of}`, won };
}

/** Hostile: how well they held their side, out of a hundred. */
function hostileWent(round: unknown): Went {
  const held = hostileRecordOf(round)?.verdict.held.score;
  if (held === undefined) return NOTHING_KNOWN;
  const won = hostileWon(held);
  return { verdict: won ? "Held your ground" : "Gave some ground", number: String(held), won };
}

/** One time they played, as a row of the list says it. */
export interface Played extends Went {
  id: string;
  at: string;
  /** what they talked about */
  title: string;
  /** the one that is the best of its game, where one can be better than another by its own number */
  best: boolean;
}
export interface PlayedGame {
  id: string;
  name: string;
  /** how far up it they have got: "Level 2", "Mastered" */
  fact: string | null;
  rows: Played[];
}

const time = (r: { created_at: string }) => Date.parse(r.created_at);
const newestFirst = (rows: readonly GameTake[]) => [...rows].sort((a, b) => time(b) - time(a));

/** Which of them has the most, the first to get there where two have; and none where there is only the one, or they are all as good as each other. */
function bestBy(rows: readonly GameTake[], much: (r: GameTake) => number | null): string | null {
  const had = rows.map((r) => ({ id: r.id, at: time(r), v: much(r) })).filter((r): r is { id: string; at: number; v: number } => r.v !== null && Number.isFinite(r.v)).sort((a, b) => a.at - b.at);
  if (new Set(had.map((r) => r.v)).size < 2) return null;
  return had.reduce((a, b) => (b.v > a.v ? b : a)).id;
}

/** The boss of each week they took one, newest first. A week with none is not there: a missed week is never a row, and never a nought. */
export function bossWeeks(rows: readonly GameTake[]): GameTake[] {
  const weeks = new Map<number, GameTake[]>();
  for (const r of newestFirst(rows).reverse()) {
    if (!isBossTake(r) || !Number.isFinite(time(r))) continue;
    const key = weekStart(new Date(r.created_at)).getTime();
    weeks.set(key, [...(weeks.get(key) ?? []), r]);
  }
  return [...weeks.values()].map((takes) => takes.find((t) => t.ethos_index !== null) ?? takes[0]).reverse();
}

const topic = (r: GameTake, mode: "daily" | "boss" = "daily") => recordingTopic({ lesson_id: r.lesson_id, mode, round: r.round });

/**
 * Every game they have played, in the order Games has them: the week's boss, the
 * free ones, then the other two. One nobody has played is not here, and nothing is
 * held back by a plan: a game's rounds are how its levels open.
 */
export function playedGames(read: readonly GameTake[], now: Date = new Date()): PlayedGame[] {
  /* a row that came in both reads is one row */
  const rows = [...new Map(read.map((r) => [r.id, r])).values()];
  const out: PlayedGame[] = [];

  const weeks = bossWeeks(rows);
  if (weeks.length) {
    const beaten = beatenBosses(rows);
    const best = bestBy(weeks, (r) => (r.ethos_index === null ? null : coverageOf(r)));
    out.push({ id: "boss", name: "Weekly boss", fact: null, rows: weeks.map((r) => ({ id: r.id, at: r.created_at, title: topic(r, "boss"), best: r.id === best, ...bossWent(r, beaten.has(r.id)) })) });
  }

  for (const id of [...GAMES.filter((g) => !g.premium).map((g) => g.id), "hostile", ...GAMES.filter((g) => g.premium).map((g) => g.id)]) {
    if (id === "hostile") {
      const takes = newestFirst(rows.filter((r) => r.lesson_id === HOSTILE_TAKE_ID));
      const best = bestBy(takes, (r) => hostileRecordOf(r.round)?.verdict.held.score ?? null);
      if (takes.length) out.push({ id, name: "Hostile Q&A", fact: null, rows: takes.map((r) => ({ id: r.id, at: r.created_at, title: topic(r), best: r.id === best, ...hostileWent(r.round) })) });
      continue;
    }
    const game = GAMES.find((g) => g.id === id)!;
    const takes = newestFirst(rows.filter((r) => gameOfLessonId(r.lesson_id)?.id === id));
    if (!takes.length) continue;
    const ladder = ladderState(rows as readonly LadderRow[], id, now);
    out.push({ id, name: game.name, fact: ladder.mastered ? "Mastered" : `Level ${ladder.open}`, rows: takes.map((r) => ({ id: r.id, at: r.created_at, title: topic(r), best: false, ...roundWent(game, r.round) })) });
  }
  return out;
}

/** Every time they played, oldest first, and which game it was. */
export function everyGame(games: readonly PlayedGame[]): (Played & { game: string })[] {
  return games.flatMap((g) => g.rows.map((r) => ({ ...r, game: g.name }))).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

/** The line over the list: a bar each time they played, tall where they won. Past as many as it has places for it is the newest of them. */
export function gamesLine(played: readonly (Played & { game: string })[]): { bars: { r: Played & { game: string }; h: number }[]; places: number } {
  const shown = played.slice(-LINE_MOST);
  return { bars: shown.map((r) => ({ r, h: r.won ? 1 : LOST })), places: placesFor(shown.length) };
}
const LOST = 0.4;

/** After how many there are: "13 games. You won 9." A nought is never said. */
export function gamesCaption(played: readonly Pick<Played, "won">[]): string {
  const n = played.length, won = played.filter((r) => r.won).length;
  const games = n === 1 ? "game" : "games";
  return !won ? `${games} so far` : n === 1 ? "game. You won it." : won === n ? "games. You won them all." : `${games}. You won ${won}.`;
}
