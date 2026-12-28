/**
 * What a game round says after Stop (the games plan, items 4, 5, 6, 8,
 * 11 and 13; proposal-feel F3, F6a, F7 and proposal-mastery M4, M5).
 *
 * Every string here reads a number off the measured round (lib/round.ts)
 * or the ladder (lib/ladder.ts): a timestamp, a duration, a count. Nothing
 * is said about a cut-in that did not come, and nothing here moves a star,
 * the Index or a threshold. Pure, so each line is tested where it is
 * written (lib/round-copy.test.ts), the copy rules included.
 */

import { gameLevel, type Game, type LevelN } from "./games";
import type { LadderState } from "./ladder";
import { BEAT_MIN_S, HELD_MIN_S, MIN_WORDS_TO_SCORE } from "./metrics";
import { DEAD_AIR_S } from "./pause-quality";
import type { RewardMoment } from "./rewards";
import {
  INTERVIEW_WINDOW,
  RUSH_MARGIN_S,
  SPOKE_AFTER_MIN_S,
  type CutInFact,
  type GameRound,
  type InterviewRound,
  type QaRound,
  type RushRound,
} from "./round";

// --- numbers as the screen writes them ---------------------------------

/** m:ss, whole seconds down: 17.8 reads "0:17", as a clock does. */
export function clock(t: number): string {
  const s = Math.max(0, Math.floor(t + 1e-6));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** m:ss.s, to the tenth: "0:27.4". */
export function clockTenth(t: number): string {
  const tenths = Math.max(0, Math.round(t * 10));
  const s = Math.floor(tenths / 10);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}.${tenths % 10}`;
}

/** Seconds to one decimal: "1.2s". */
export function secs(t: number): string {
  return `${(Math.round(t * 10) / 10).toFixed(1)}s`;
}

/** To the tenth, and whole once it is long: "22", "8.5". */
const toTenth = (t: number): string => (Math.round(t * 10) / 10).toFixed(1);
const long = (t: number): string => (t >= 10 ? String(Math.round(t)) : toTenth(t));
/** A run of seconds inside a sentence: "22 seconds". */
const run = (t: number): string => `${long(t)}\u00a0seconds`;

/** "An “um”", "A “like”". */
function quoted(word: string): string {
  return `${/^[aeiou]/i.test(word) ? "An" : "A"} “${word}”`;
}

// --- the round (F3) ------------------------------------------------------

/** What the results say of a round, top to bottom. */
export interface RoundReveal {
  eyebrow: string;
  /** The round's one number ("1.2s", "2.6s", "1:14"); null when there is none. */
  number: string | null;
  /** Beside the number: what it measures ("held after I cut in"). */
  note: string | null;
  /** One sentence under it, when one helps. */
  line: string | null;
  /** The game's one thing, done: green, and the round's one sound. */
  win: boolean;
}

/**
 * The cut-in that decides a round of Interrupted: the first one not held, else the
 * shortest held. Null when he never got in.
 */
export function decidingCutIn(round: QaRound | InterviewRound): CutInFact | null {
  const fired = round.cutIns.filter((f) => f.at !== null);
  if (fired.length === 0) return null;
  const miss = fired.find((f) => f.verdict !== "held");
  if (miss) return miss;
  return fired.reduce((a, b) => ((b.gap ?? 0) < (a.gap ?? 0) ? b : a));
}

/**
 * A cut-in's silence in seconds, as every surface of it writes it: to the
 * tenth, or to the hundredth where the tenth would round it onto the
 * line its verdict is judged against (#494 review). A 0.77s pause is too
 * short and reads "0.77s", never "0.8s", where held starts; a 3.52s one
 * is too long and reads "3.52s", never "3.5s", the last that holds. The
 * results, the taste sheet and the Log's row all read it, so one round
 * says one number.
 */
export function gapSecs(f: Pick<CutInFact, "gap" | "verdict">): string {
  const g = f.gap ?? 0;
  const tenth = Math.round(g * 10) / 10;
  const crosses =
    (f.verdict === "breath" && tenth >= HELD_MIN_S) || (f.verdict === "long" && tenth <= DEAD_AIR_S);
  return crosses ? `${g.toFixed(2)}s` : secs(g);
}

/** The take's measured silence after the cut-in, as written. */
function gapNumber(f: CutInFact): string {
  if (f.verdict === "through" || f.gap === null || f.gap < BEAT_MIN_S) return `<${BEAT_MIN_S}s`;
  return gapSecs(f);
}

/** What an Interrupted verdict says under its number (F, "Every new string"). */
function verdictLine(f: CutInFact): string | null {
  switch (f.verdict) {
    case "breath":
      return `It counts from ${HELD_MIN_S}s.`;
    case "filled":
      return f.fillerAt === null
        ? null
        : f.fillerWord
          ? `${quoted(f.fillerWord)} at ${clock(f.fillerAt)} broke it.`
          : `A sound at ${clock(f.fillerAt)} broke it.`;
    case "long":
      return `Past ${DEAD_AIR_S}s it’s too long to count.`;
    case "through":
      return "You kept talking through me.";
    default:
      return null;
  }
}

/** Where a level's first cut-in can come, for a round he never reached. */
function firstAim(game: Game, level: LevelN): number | null {
  return gameLevel(game, level).cutIns[0]?.[0] ?? null;
}

function qaReveal(game: Game, round: QaRound): RoundReveal {
  const fired = round.cutIns.filter((f) => f.at !== null);
  const stoppedAt = round.lastWord ?? round.durationS;
  if (fired.length === 0) {
    const aim = firstAim(game, round.level);
    return {
      eyebrow: "I never got in",
      number: null,
      note: null,
      line:
        aim === null
          ? `You stopped at ${clock(stoppedAt)}.`
          : `You stopped at ${clock(stoppedAt)}. I cut in after ${clock(aim)}.`,
      win: false,
    };
  }
  const f = decidingCutIn(round) as CutInFact;
  const allHeld = fired.every((x) => x.verdict === "held");
  const missedLater = round.cutIns.some((x) => x.at === null);
  /* Plan item 3: held after each cut-in, and you kept talking. */
  const keptTalking = (fired[fired.length - 1].spokeAfter ?? 0) >= SPOKE_AFTER_MIN_S;
  const eyebrow =
    fired.length === 1
      ? `I cut in at ${clock(fired[0].at as number)}`
      : `I cut in at ${clock(fired[0].at as number)} and ${clock(fired[1].at as number)}`;

  let line: string | null;
  if (f.verdict !== "held") {
    line = verdictLine(f);
  } else if (missedLater) {
    line = `You stopped at ${clock(stoppedAt)}, before I cut in again.`;
  } else if (allHeld && !keptTalking) {
    const last = fired[fired.length - 1];
    line = `You stopped ${Math.round(last.spokeAfter ?? 0)}s after I cut in.`;
  } else if (fired.length > 1) {
    line = `Both held: ${fired.map((x) => secs(x.gap ?? 0)).join(" and ")}.`;
  } else if (f.cleanAfter !== null && f.cleanAfter >= 1) {
    /* Its subject named (the #427 review: "after it" pointed at nothing
       once the line stood apart from the number). */
    line = `After that you spoke for ${run(f.cleanAfter)} without an um.`;
  } else {
    line = null;
  }

  return {
    eyebrow,
    number: gapNumber(f),
    note: f.verdict === "held" ? "held after I cut in" : "after I cut in",
    line,
    win: round.scorable && allHeld && !missedLater && keptTalking,
  };
}

function rushReveal(round: RushRound): RoundReveal {
  const eyebrow = `${round.cap} seconds`;
  const short = !round.scorable || round.lastWord === null;
  if (round.stoppedBy === "clock" || round.lastWord === null) {
    return {
      eyebrow,
      number: clock(round.cap),
      note: "the clock stopped you",
      line: short
        ? `It takes ${MIN_WORDS_TO_SCORE} words to count.`
        : `Last word at ${clockTenth(round.lastWord as number)}.`,
      win: false,
    };
  }
  const spare = round.spare ?? Math.max(0, round.cap - round.lastWord);
  const win = round.landed && round.scorable;
  let line: string;
  if (short) line = `It takes ${MIN_WORDS_TO_SCORE} words to count.`;
  else if (round.lastWord < round.cap / 2) {
    // Level 1's half is 22.5s: never "0:22", a time a 22.3s round passed.
    const half = round.cap / 2;
    line = `A round counts from ${Number.isInteger(half) ? clock(half) : clockTenth(half)}.`;
  }
  else if (spare < RUSH_MARGIN_S) line = `A round needs ${RUSH_MARGIN_S}s to spare.`;
  else line = `Last word at ${clockTenth(round.lastWord)}.`;
  return { eyebrow, number: secs(spare), note: "to spare", line, win };
}

function interviewReveal(round: InterviewRound): RoundReveal {
  const [lo, hi] = INTERVIEW_WINDOW;
  const eyebrow = `${clock(lo)} to ${clock(round.cap)}`;
  const last = round.lastWord;
  if (!round.scorable || last === null) {
    return {
      eyebrow,
      number: clock(last ?? round.durationS),
      note: null,
      line: `It takes ${MIN_WORDS_TO_SCORE} words to count.`,
      win: false,
    };
  }
  if (round.inWindow) {
    return {
      eyebrow,
      number: clock(last),
      note: "inside the window",
      line: round.numberAtEnd
        ? `Your last sentence had a number: “${round.numberAtEnd}”.`
        : round.level > 1 && round.firstWord !== null
          ? `First word at ${clock(round.firstWord)}.`
          : null,
      win: true,
    };
  }
  if (last < lo) {
    const short = Math.max(1, Math.round(lo - last));
    return {
      eyebrow,
      number: clock(last),
      note: `under ${clock(lo)}`,
      line: `${short} second${short === 1 ? "" : "s"} short.`,
      win: false,
    };
  }
  // Past 1:29.5: the clock's, or a last word on the window's edge, to the
  // tenth, so 1:29.7 never reads "1:29" beside "past 1:29".
  return {
    eyebrow,
    number: round.stoppedBy === "clock" ? clock(round.cap) : clockTenth(last),
    note: round.stoppedBy === "clock" ? "the clock stopped you" : `past ${clockTenth(hi)}`,
    line: round.stoppedBy === "clock" ? `Last word at ${clockTenth(last)}.` : null,
    win: false,
  };
}

/** The round's words, and whether it was won. */
export function roundReveal(game: Game, round: GameRound): RoundReveal {
  if (round.game === "qa") return qaReveal(game, round);
  if (round.game === "rush") return rushReveal(round);
  return interviewReveal(round);
}

// --- the walk around it -------------------------------------------------

/** What the last step's Tomorrow says for a game round (M5). */
interface LadderView {
  /** "Interrupted, level 2". */
  head: string;
  /** "1 of 2 counted. One more on another day opens level 3." */
  line: string;
  /** The game's rule, once, when this round did not count. */
  rule: string | null;
  /** A level opened or the game was mastered: the closing Moment, with emphasis. */
  moment: RewardMoment | null;
}

const WORD = ["Zero", "One", "Two", "Three"] as const;

/**
 * The ladder after this round, against where it stood before it. `before`
 * is null when the history before the take could not be read: then
 * nothing is said to have opened. `counted` is this round's verdict, null
 * when the round was not measured.
 */
export function ladderView(
  game: Game,
  before: LadderState | null,
  after: LadderState,
  counted: boolean | null
): LadderView {
  const head = `${game.name}, level ${after.open}`;
  let line: string;
  if (after.mastered) {
    line = `${after.of} of ${after.of} days at three stars.`;
  } else if (after.open === 3) {
    const left = after.of - after.counted;
    const rest =
      after.counted === 0
        ? `${WORD[after.of]} on ${WORD[after.of].toLowerCase()} different days master ${game.name}.`
        : left === 1
          ? `One more${after.countedToday ? " on another day" : ""} masters ${game.name}.`
          : `${WORD[left]} more${after.countedToday ? " on other days" : ""} master ${game.name}.`;
    line = `${after.counted} of ${after.of} days at three stars. ${rest}`;
  } else {
    const nextLevel = after.open + 1;
    line =
      after.counted === 0
        ? `0 of ${after.of} counted. Two on two different days open level ${nextLevel}.`
        : `${after.counted} of ${after.of} counted. One more${
            after.countedToday ? " on another day" : ""
          } opens level ${nextLevel}.`;
  }

  let moment: RewardMoment | null = null;
  if (before && after.mastered && !before.mastered) {
    moment = {
      headline: `${game.name}, mastered`,
      detail: "Three days at level 3, three stars each.",
    };
  } else if (before && after.open > before.open) {
    moment = {
      headline: `Level ${after.open} is open`,
      detail: gameLevel(game, after.open).condition,
    };
  }
  return { head, line, rule: counted === false ? game.countsWhen : null, moment };
}

/** The level's best, as the record line writes it (M4). */
function bestText(gameId: string, level: LevelN, v: number): string {
  if (gameId === "qa") return long(v);
  if (gameId === "rush") return String(v);
  return `${v} at level ${level}`;
}

/**
 * "Best round yet" (M4), when this round beat the level's best from
 * before the take. Nothing when there was no best to beat: a first round
 * sets one, it breaks nothing.
 */
export function bestMoment(p: {
  gameId: string;
  level: LevelN;
  before: number | null;
  now: number | null;
}): RewardMoment | null {
  if (p.before === null || p.now === null || !(p.now > p.before)) return null;
  let a = bestText(p.gameId, p.level, p.now);
  let b = bestText(p.gameId, p.level, p.before);
  if (p.gameId === "qa" && a === b) {
    a = toTenth(p.now);
    b = toTenth(p.before);
  }
  const detail =
    p.gameId === "qa"
      ? `${a}\u00a0seconds without an um after I cut in, past your ${b}`
      : p.gameId === "rush"
        ? `${a} in a row, past your ${b}`
        : `${a}, past your ${p.before}`;
  return { headline: "Best round yet", detail };
}
