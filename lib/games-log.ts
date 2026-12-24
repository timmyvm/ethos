/**
 * The Log's Games side (components/log/GamesLog.tsx): each game they have played,
 * how far up it they have got, and its rounds, newest first.
 *
 *  - A game with levels says the one that is open, as its key on Games does, and the
 *    best at it (lib/ladder.ts).
 *  - The week's boss is one row a week taken: the week's take as the lobby counts
 *    it (the first scored, else the first; `takeThisWeek`'s rule, and the week the
 *    analyze route's delta compares with, `bossWeekField`). It is named by its
 *    topic, with the fact-check's score.
 *  - A round is named by how it went, in words that stand alone in a list and carry
 *    their verdict ("Paused 1.2s, just right", `roundLine`), because that is what
 *    one round has that the next one has not.
 *  - Hostile Q&A is named by the claim they held, with its first verdict.
 *
 * Pure: the rows come from `fetchGameRounds` and `fetchPracticeTakes`
 * (lib/client-data.ts), in any order.
 */

import { isBossTake } from "./boss";
import { beatenBosses } from "./boss-fight";
import { GAMES, clampLevel, gameOfLessonId } from "./games";
import { HOSTILE_TAKE_ID, hostileRecordOf } from "./hostile";
import { ladderState, type LadderRow } from "./ladder";
import { weekStart } from "./level";
import { recordingName, recordingTopic } from "./log";
import { topicFromLessonId } from "./rep-config";
import { BEAT_MIN_S } from "./metrics";
import { INTERVIEW_WINDOW, SPOKE_AFTER_MIN_S, type GameRound } from "./round";
import { clock, clockTenth, decidingCutIn, gapSecs, secs } from "./round-copy";
import { secondsLabel } from "./round-live";

/** A stored take as the Games side reads it: a game round, a boss, a Hostile take. */
export interface GamesLogRow {
  id: string;
  lesson_id: string | null;
  created_at: string;
  ethos_index: number | null;
  /** The boss's fact-check (`reps.accuracy`); absent on the game rounds' read. */
  accuracy?: { score: number; coverage?: number } | null;
  /** A game's measured round or Hostile's stored verdict (`reps.round`, 0026). */
  round?: unknown;
}

/** One week of the weekly boss. */
interface BossWeekRow {
  /** The take the week counts, which the row opens. */
  id: string;
  at: string;
  /** Monday 00:00 of its week, on the device's calendar. */
  week: Date;
  /** The topic's title ("The Great Vowel Shift"). */
  topic: string;
  /** Null when the week's take was too short to score. */
  index: number | null;
  /** The fact-check's score out of 100; null when it was not checked. */
  accuracy: number | null;
}

/** One game round or Hostile Q&A take. */
interface RoundRow {
  id: string;
  at: string;
  kind: "game" | "hostile";
  /** the game's id (lib/games.ts), or "hostile" */
  game: string;
  /** what it was about: the question drawn, the claim held */
  topic: string;
  /** the level it was played at, where that was stored */
  level: number | null;
  /** "Q&A, level 2", "Hostile Q&A". */
  name: string;
  /** How the round went, in one line (`roundLine`); null when there is none to say. */
  line: string | null;
  index: number | null;
  /** it counts towards the next level (lib/ladder.ts); nothing that has no levels does */
  counted: boolean;
}

interface GamesLog {
  weeks: BossWeekRow[];
  rounds: RoundRow[];
}

const time = (r: { created_at: string }) => new Date(r.created_at).getTime();
const newestFirst = <T extends { created_at: string }>(rows: readonly T[]) =>
  [...rows].sort((a, b) => time(b) - time(a));

/**
 * The weekly boss's rows: each week a boss was taken, newest first, and
 * the take that week counts. A week with none is simply not there: a
 * missed week is not a row, and never a zero.
 */
export function bossWeekRows(rows: readonly GamesLogRow[]): BossWeekRow[] {
  const byWeek = new Map<number, GamesLogRow[]>();
  for (const r of rows) {
    if (!isBossTake(r) || !Number.isFinite(time(r))) continue;
    const key = weekStart(new Date(r.created_at)).getTime();
    byWeek.set(key, [...(byWeek.get(key) ?? []), r]);
  }
  return [...byWeek.entries()]
    .sort(([a], [b]) => b - a)
    .map(([key, takes]) => {
      const oldestFirst = [...takes].sort((a, b) => time(a) - time(b));
      const take = oldestFirst.find((t) => t.ethos_index !== null) ?? oldestFirst[0];
      const score = take.accuracy?.score;
      return {
        id: take.id,
        at: take.created_at,
        week: new Date(key),
        topic: topicFromLessonId(take.lesson_id)?.title ?? "Weekly boss",
        index: take.ethos_index,
        accuracy: typeof score === "number" && Number.isFinite(score) ? Math.round(score) : null,
      };
    });
}

/** The filler that broke a pause, quoted at the head of its line: "“Um”", "“You know”". */
function heading(word: string): string {
  return `“${word.charAt(0).toUpperCase()}${word.slice(1)}”`;
}

/**
 * A game round's outcome, in words that stand on their own in a list
 * (the results' own lines lean on what is round them: "0.5s after he cut
 * in" names nobody out of it) and that say whether it went well (#494:
 * "Paused 0.5s at the cut-in" beside "Held 1.2s at the cut-in" never said
 * which was the good one). Each traces to the measured round
 * (lib/round.ts) and to the number the results showed.
 *   Q&A        "Paused 1.2s, just right" (held: 0.8 to 3.5s, nothing on
 *              it), "Paused 1.2s, then stopped" (held, and the round
 *              ended on you), "Paused 0.5s, too
 *              short", "Paused 4.1s, too long",
 *              "“Um” broke the pause", "Talked over Demos" (no pause
 *              at all), "Ended before Demos cut in"
 *   Speed rush "Finished 2.4s early", "Clock ran out at 0:20"
 *   Interview  "Ended at 1:13, in time", "Ended at 0:48, 12s short",
 *              "Ended at 1:31.2, too long", "Clock ran out at 1:30"
 * Each holds one line in the Log's row at 320.
 */
export function roundLine(round: GameRound): string {
  if (round.game === "qa") {
    const fired = round.cutIns.filter((f) => f.at !== null);
    if (fired.length === 0) return "Ended before Demos cut in";
    const f = decidingCutIn(round);
    if (!f || f.verdict === "through" || f.gap === null || f.gap < BEAT_MIN_S) return "Talked over Demos";
    if (f.verdict === "filled") return f.fillerWord ? `${heading(f.fillerWord)} broke the pause` : "A sound broke the pause";
    if (f.verdict === "held") {
      /* Every pause held, but the round ended on you, not on the
         answer (#494 review): you stopped inside 5s of his last cut-in
         or before he could cut in again, so the results say "You
         stopped" and the round does not count. "Just right" there read
         as a round that went well. */
      const last = fired[fired.length - 1];
      const stopped = round.cutIns.some((x) => x.at === null) || (last.spokeAfter ?? 0) < SPOKE_AFTER_MIN_S;
      return `Paused ${gapSecs(f)}, ${stopped ? "then stopped" : "just right"}`;
    }
    return `Paused ${gapSecs(f)}, ${f.verdict === "long" ? "too long" : "too short"}`;
  }
  if (round.game === "rush") {
    if (round.stoppedBy === "clock" || round.lastWord === null) return `Clock ran out at ${clock(round.cap)}`;
    return `Finished ${secs(round.spare ?? Math.max(0, round.cap - round.lastWord))} early`;
  }
  const last = round.lastWord;
  if (round.stoppedBy === "clock" && !round.inWindow) return `Clock ran out at ${clock(round.cap)}`;
  if (last === null) return `Ended at ${clock(round.durationS)}`;
  const [lo] = INTERVIEW_WINDOW;
  if (round.inWindow) return `Ended at ${clock(last)}, in time`;
  if (last < lo) return `Ended at ${clock(last)}, ${Math.max(1, Math.round(lo - last))}s short`;
  return `Ended at ${clockTenth(last)}, too long`;
}

/** A stored game round's line, or null when the row holds none this build can read. */
function gameLine(lessonId: string | null, round: unknown): string | null {
  const game = gameOfLessonId(lessonId);
  const r = round as GameRound | null | undefined;
  if (!game || !r || typeof r !== "object" || r.game !== game.id) return null;
  try {
    return roundLine(r);
  } catch {
    // A round stored in a shape this build does not read: no line, never a wrong one.
    return null;
  }
}

/** Hostile's first verdict, the claim held, out of 100. */
function hostileLine(round: unknown): string | null {
  const record = hostileRecordOf(round);
  return record ? `Held the claim ${record.verdict.held.score} of 100` : null;
}

/** Every game round and Hostile Q&A take, newest first. */
export function roundRows(rows: readonly GamesLogRow[]): RoundRow[] {
  return newestFirst(
    rows.filter((r) => gameOfLessonId(r.lesson_id) !== null || r.lesson_id === HOSTILE_TAKE_ID)
  ).map((r) => {
    const hostile = r.lesson_id === HOSTILE_TAKE_ID;
    const round = (r.round ?? null) as { game?: unknown; level?: unknown; counted?: unknown } | null;
    const game = gameOfLessonId(r.lesson_id)?.id ?? "hostile";
    return {
      id: r.id,
      at: r.created_at,
      kind: hostile ? "hostile" : "game",
      game,
      topic: recordingTopic({ lesson_id: r.lesson_id, mode: "daily", round: r.round }),
      level: !hostile && round?.game === game ? clampLevel(round.level) : null,
      name: recordingName({ lesson_id: r.lesson_id, mode: "daily", round }),
      line: hostile ? hostileLine(r.round) : gameLine(r.lesson_id, r.round),
      index: r.ethos_index,
      counted: !hostile && round?.game === game && round.counted === true,
    };
  });
}

/** A row read twice (a game round is in both reads only if a caller passes it twice) counts once. */
function onceEach(rows: readonly GamesLogRow[]): GamesLogRow[] {
  const seen = new Set<string>();
  return rows.filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)));
}

/** The boss's weeks and every round, from every row the Games side read. */
export function gamesLog(rows: readonly GamesLogRow[]): GamesLog {
  const unique = onceEach(rows);
  return { weeks: bossWeekRows(unique), rounds: roundRows(unique) };
}

/** One round, as a row of the list says it. */
interface PlayedRow {
  id: string;
  at: string;
  /** how it went, or what it was about */
  title: string;
  /** after the day: the level, the fact-check, how well the claim was held */
  more: string | null;
  index: number | null;
  /** it counted: a tick on its record */
  counted: boolean;
  /** a boss they beat: its record is gold */
  beaten?: boolean;
  /** the one that set the best its game says it has */
  best: boolean;
  /** all of it but the day and the number, for somebody who cannot see it */
  said: string;
}

export interface PlayedGame {
  id: string;
  name: string;
  /** how far they have got in it: "Level 2, best 31s clean" */
  fact: string | null;
  rows: PlayedRow[];
}

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const top = (n: readonly (number | null)[]): number | null => n.reduce<number | null>((a, b) => (b !== null && (a === null || b > a) ? b : a), null);

/** The best at a level, as each game counts one: seconds clean after he cut in, rounds landed in a row, an Ethos number. */
function bestAt(game: string, best: number | null): string | null {
  if (best === null || !Number.isFinite(best) || best < 1) return null;
  if (game === "qa") return `best ${secondsLabel(best)} clean`;
  return game === "rush" ? `best ${Math.round(best)} in a row` : `best ${Math.round(best)}`;
}

/** Which of them set the best: the first to reach it, and none where there is only one to choose from (as lib/log.ts `bestRecording`). */
function setBy(rows: readonly { id: string; at: string; v: number | null | undefined }[]): string | null {
  const had = rows.filter((r): r is { id: string; at: string; v: number } => typeof r.v === "number" && Number.isFinite(r.v)).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  return had.length < 2 ? null : had.reduce((a, b) => (b.v > a.v ? b : a)).id;
}

/**
 * Every game they have played, in the order Games has them: the week's boss, the
 * free ones, then the Premium ones. One nobody has played is not here, and nothing
 * is held back by a plan: the boss's weeks never were, and a game's rounds are how
 * its levels open.
 */
export function playedGames(read: readonly GamesLogRow[], now: Date = new Date()): PlayedGame[] {
  const rows = onceEach(read);
  const { weeks, rounds } = gamesLog(rows);
  const out: PlayedGame[] = [];
  if (weeks.length > 0) {
    const best = top(weeks.map((w) => w.index));
    const set = setBy(weeks.map((w) => ({ id: w.id, at: w.at, v: w.index })));
    const won = beatenBosses(rows);
    out.push({
      id: "boss",
      name: "Weekly boss",
      fact: best === null ? null : `Best ${best}`,
      rows: weeks.map((w) => {
        const more = w.accuracy === null ? null : `accuracy ${w.accuracy}`;
        return { id: w.id, at: w.at, title: w.topic, more, index: w.index, counted: false, beaten: won.has(w.id), best: w.id === set, said: ["Weekly boss", w.topic, more].filter(Boolean).join(", ") };
      }),
    });
  }
  const of = (id: string) => rounds.filter((r) => r.game === id);
  const free = GAMES.filter((g) => !g.premium).map((g) => g.id);
  for (const id of [...free, "hostile", ...GAMES.filter((g) => g.premium).map((g) => g.id)]) {
    const played = of(id);
    if (played.length === 0) continue;
    if (id === "hostile") {
      const scores = rows.filter((r) => r.lesson_id === HOSTILE_TAKE_ID).map((r) => ({ id: r.id, at: r.created_at, v: hostileRecordOf(r.round)?.verdict.held.score ?? null }));
      const held = top(scores.map((r) => r.v));
      const set = setBy(scores);
      out.push({
        id,
        name: "Hostile Q&A",
        fact: held === null ? null : `Best ${held} of 100`,
        rows: played.map((r) => ({ id: r.id, at: r.at, title: r.topic, more: r.line ? lower(r.line.replace(" the claim", "")) : null, index: r.index, counted: false, best: r.id === set, said: [r.name, r.topic === r.name ? null : r.topic, r.line].filter(Boolean).join(", ") })),
      });
      continue;
    }
    const game = GAMES.find((g) => g.id === id)!;
    const ladder = ladderState(rows as readonly LadderRow[], id, now);
    /* the best that is said is the open level's: a round of it, except in Speed rush, where it is so many of them in a row */
    const at = rows.flatMap((r) => {
      const round = (r.round ?? null) as GameRound | null;
      return round?.game === id && round.level === ladder.open && round.scorable ? [{ id: r.id, at: r.created_at, v: round.best ?? (id === "interview" ? r.ethos_index : null) }] : [];
    });
    const set = id === "rush" ? null : setBy(at);
    out.push({
      id,
      name: game.name,
      fact: [ladder.mastered ? "Mastered" : `Level ${ladder.open}`, bestAt(id, ladder.best[ladder.open])].filter(Boolean).join(", "),
      rows: played.map((r) => ({ id: r.id, at: r.at, title: r.line ?? r.topic, more: r.level === null ? null : `level ${r.level}`, index: r.index, counted: r.counted, best: r.id === set, said: [r.name, r.line ?? (r.topic === r.name ? null : r.topic)].filter(Boolean).join(", ") })),
    });
  }
  return out;
}
