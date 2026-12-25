/**
 * What a game's round came to, on a screen of its own before the score
 * (components/result/Round.tsx): the verdict, that game's own number, one line of what it
 * counts, and the place in the recording that decided it. The everyday number has the next
 * screen, so nobody loses a game under a cheerful 700.
 *
 * He is the one they were up against, so it is he who says it. Every number is measured on
 * the round (lib/round.ts), and whether it was won is lib/round-copy.ts's to say, so the Log and
 * this never tell two stories.
 */

import { gameLevel, type Game } from "./games";
import type { LadderState } from "./ladder";
import { BEAT_MIN_S, HELD_MIN_S } from "./metrics";
import { DEAD_AIR_S } from "./pause-quality";
import { INTERVIEW_WINDOW, RUSH_MARGIN_S, SPOKE_AFTER_MIN_S, type CutInFact, type GameRound, type InterviewRound, type QaRound, type RushRound } from "./round";
import { clock, clockTenth, decidingCutIn, gapSecs, roundReveal, secs } from "./round-copy";

/** Somewhere on the line with a word on it. `quiet` is how long they were quiet there. */
export interface RoundMark { t: number; says: string }

export interface RoundView {
  won: boolean;
  title: string;
  /** the game's own number */
  number: string;
  /** what it counts, one line under it */
  counts: string;
  marks: RoundMark[];
  /** how long the line is: the round's own clock where it was up against one */
  long: number;
  /** what was left of that clock, on one that was beaten: from their last word to the end of it */
  left: { from: number; until: number } | null;
}

const LAST = "your last word";
export const CUT = "I cut in";

function rush(round: RushRound, won: boolean): RoundView {
  const { cap: long, lastWord, durationS } = round;
  if (round.stoppedBy === "clock" || lastWord === null) return { won: false, title: "The clock got you", number: clock(long), counts: "and you were still going", marks: [{ t: long, says: "time" }], long, left: null };
  const spare = round.spare ?? Math.max(0, long - lastWord);
  const marks = [{ t: lastWord, says: LAST }];
  if (won) return { won, title: "You beat the clock", number: secs(spare), counts: "left when you finished", marks, long, left: { from: lastWord, until: long } };
  /* under half of it, or so near the end that it was the clock's as much as theirs */
  if (lastWord < long / 2) return { won, title: "You stopped early", number: clock(lastWord), counts: "when you finished. It counts from halfway.", marks, long: Math.max(long, durationS), left: null };
  return { won, title: "Too close to call", number: secs(spare), counts: `left when you finished. It takes ${RUSH_MARGIN_S}s.`, marks, long, left: null };
}

/** “You filled it with an um”, whichever one it was, and a sound nobody can name where that is all that was heard. */
const filledWith = (f: CutInFact): string => (f.fillerWord ? `You filled it with ${/^[aeiou]/i.test(f.fillerWord) ? "an" : "a"} ${/^(um|uh|er|erm)$/i.test(f.fillerWord) ? f.fillerWord : `“${f.fillerWord}”`}` : "There was a sound in it");

function qa(game: Game, round: QaRound, won: boolean): RoundView {
  const long = Math.max(round.durationS, round.lastWord ?? 0);
  const fired = round.cutIns.filter((f) => f.at !== null);
  const stopped = round.lastWord ?? round.durationS;
  const f = decidingCutIn(round);
  if (!f || f.at === null) {
    const aim = gameLevel(game, round.level).cutIns[0]?.[0] ?? null;
    return { won: false, title: "I never got a word in", number: clock(stopped), counts: aim === null ? "when you stopped" : `when you stopped. I cut in after ${clock(aim)}.`, marks: [{ t: stopped, says: LAST }], long, left: null };
  }
  const marks = [{ t: f.at, says: CUT }];
  const base = { won, marks, long, left: null };
  const gap = f.gap === null ? "0.0s" : gapSecs(f);
  if (f.verdict === "through") return { ...base, title: "You talked straight over me", number: f.gap === null || f.gap < BEAT_MIN_S ? secs(f.gap ?? 0) : gap, counts: "between me and your next word" };
  if (f.verdict === "filled") return { ...base, title: filledWith(f), number: gap, counts: f.fillerWord ? "of quiet, but for that" : "of quiet, but for that sound" };
  if (f.verdict === "breath") return { ...base, title: "You were too quick", number: gap, counts: `before you answered. It takes ${HELD_MIN_S}s.` };
  if (f.verdict === "long") return { ...base, title: "You left me hanging", number: gap, counts: `before you answered. ${DEAD_AIR_S}s is the most.` };
  /* held, every time he got in, and this is what else there is to it */
  if (round.cutIns.some((x) => x.at === null)) return { ...base, title: "You got away before my second", number: clock(stopped), counts: "when you stopped", marks: [...marks, { t: stopped, says: LAST }] };
  const after = fired[fired.length - 1].spokeAfter ?? 0;
  if (!won && after < SPOKE_AFTER_MIN_S) return { ...base, title: "You held it, then stopped", number: secs(after), counts: `of talking after that. It takes ${SPOKE_AFTER_MIN_S}.`, marks: [{ t: fired[fired.length - 1].at as number, says: CUT }] };
  if (fired.length > 1) return { ...base, title: "You held them both", number: gap, counts: "before you answered, the shorter time", marks: fired.map((x) => ({ t: x.at as number, says: CUT })) };
  return { ...base, title: "You held it", number: gap, counts: "before you answered" };
}

function interview(round: InterviewRound, won: boolean): RoundView {
  const [lo, hi] = INTERVIEW_WINDOW, last = round.lastWord ?? round.durationS;
  const base = { won, marks: [{ t: last, says: LAST }], long: round.cap, left: null };
  if (won) return { ...base, title: "Right on time", number: clock(last), counts: `when you finished. ${clock(lo)}\u00a0to\u00a0${clock(round.cap)} is what they like.` };
  if (last < lo) return { ...base, title: "Too short", number: clock(last), counts: `when you finished. It takes ${clock(lo)}.` };
  if (round.stoppedBy === "clock") return { ...base, title: "Too long", number: clock(round.cap), counts: "and you were still going", marks: [{ t: round.cap, says: "time" }] };
  return { ...base, title: "Too long", number: clockTenth(last), counts: `when you finished. ${clockTenth(hi)} is the last of it.` };
}

export function roundView(game: Game, round: GameRound): RoundView {
  const won = roundReveal(game, round).win;
  return round.game === "rush" ? rush(round, won) : round.game === "qa" ? qa(game, round, won) : interview(round, won);
}

const WORD = ["No", "One", "Two", "Three"] as const;
const wins = (n: number) => `win${n === 1 ? "" : "s"}`;

/** What opens next, said plainly, once: how many more wins, and that they have to be on days of their own. `before` null: nobody knows whether it was this one that opened it. */
export function whatOpens(p: { before: LadderState | null; now: LadderState; /** this round counted towards it */ counted: boolean; won: boolean }): string {
  const { before, now, counted, won } = p;
  if (now.mastered) return before && !before.mastered ? "That masters it." : "You’ve already mastered it.";
  if (before && now.open > before.open) return `That opens level ${now.open}.`;
  /* won, and with too few stars to count */
  const short = won && !counted ? "It takes two stars to count. " : "";
  const left = now.of - now.counted;
  if (now.open === 3) return `${short}${WORD[left]} more ${wins(left)} with three stars${now.countedToday ? (left === 1 ? " on another day" : " on other days") : ""} ${left === 1 ? "masters" : "master"} it.`;
  const next = now.open + 1;
  if (!now.counted) return `${short}Two wins on two different days open level ${next}.`;
  return `${short}${WORD[left]} more ${wins(left)}${now.countedToday ? " on another day" : ""} opens level ${next}.`;
}
