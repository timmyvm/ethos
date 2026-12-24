/**
 * What the score says, for every kind of recording there is
 * (components/result/Score.tsx). One page: the stars, the number, one line under
 * it, the recording itself, and two things counted in it. Each part tells the
 * truth of the recording it is about, and there is never a made-up number: where
 * there is none, words stand in its place and say why and when.
 */

import { bossUnder } from "./boss-fight";
import { MIN_WORDS_TO_SCORE, closeGoals, isCloseGoal, starGoals, type RepMetrics } from "./metrics";
import { heldPauseMarks } from "./pause-mark";
import { markWord } from "./life";
import type { TraitId } from "@/content/traits";
import { CAPPED_PAST, CAPPED_SHEET, SCORED_BACK, scoredToday } from "./allowance-copy";
import { DAILY_GRANT } from "./metering";

export type Ink = "pink" | "blue" | "amber" | "teal" | "violet" | "ink";
interface Fact { value: string; label: string; ink: Ink }

export interface ScoreView {
  stars: number;
  /** what each star was for, said as it lands */
  goals: readonly [string, string, string];
  /** under the stars once they are in: the last one's goal, or what the next one asks */
  rest: { text: string; met: boolean } | null;
  /** the number and what it is out of, or the words in its place */
  big: { kind: "score" | "words"; value: number } | { kind: "none"; title: string };
  under: string;
  /** they beat something of their own */
  up: boolean;
  /** and it was a boss */
  won: boolean;
  /** one more thing that has to be said about the number */
  more: string | null;
  facts: Fact[];
  /** all of it once, for somebody who cannot see it arrive */
  told: string;
}

/** Beside the number on somebody's first, and whenever there is nothing of theirs to hold it against. */
const WHAT_IT_IS = "Your Ethos number, out of 1000";
/** And on one looked at again. "Your Ethos number" is the one on Today and at the top of the Log: over an old recording's 611 as well, one name stood for two numbers. */
const whatItWas = (day: string) => `Out of 1000, ${day}`;
/** What the number is held against: the middle of their last seven (lib/your-line.ts). */
const USUAL = "your usual";
/** An upload is held against the recording before it: it has no usual of its own. */
const LAST_ONE = "your last one";
/** There is a number and no fact check, so nothing is known about its points. */
const NOT_CHECKED = "I couldn’t check the points this time.";
const NOT_SCORED = "That one’s not scored";

/** So many fewer of what they said. Fillers, wherever there were enough of them: a sentence started twice counts as well, but it is not what anybody would go looking for. */
function fewer(n: number, m: Pick<RepMetrics, "fillerCount" | "repairCount">): string {
  const one = m.fillerCount >= n ? ["filler"] : m.fillerCount ? ["filler", "restart"] : ["restart"];
  return `${n} fewer ${one.map((w) => (n === 1 ? w : `${w}s`)).join(" or ")}`;
}

/** What the line under the stars says when the show is over. */
export function restGoal(m: Pick<RepMetrics, "fillerCount" | "repairCount" | "durationS" | "stars">): ScoreView["rest"] {
  const goals = starGoals(m.durationS);
  if (m.stars >= 3) return { text: goals[2], met: true };
  if (m.stars < 1) return null;
  const next = m.stars === 1 ? 1 : 2;
  const close = closeGoals({ slips: m.fillerCount + m.repairCount, durationS: m.durationS, stars: m.stars })[next];
  if (isCloseGoal(close)) return { text: `${fewer(Number(close.split(" ")[0]), m)} for the next star`, met: false };
  return { text: `Next star: ${goals[next][0].toLowerCase()}${goals[next].slice(1)}`, met: false };
}

/** A number against one of theirs: "9 over your usual". Plain when it is under: it is a number, never a telling off. */
export function against(delta: number, what: string): string {
  return delta === 0 ? `Right on ${what}` : `${Math.abs(delta)} ${delta > 0 ? "over" : "under"} ${what}`;
}

export function scoreView(p: {
  metrics: RepMetrics;
  scorable: boolean;
  index: number | null;
  /** what the recording was for: its own count stands beside the fillers */
  trait: TraitId;
  /** a new best, and the one it passed */
  best?: { past: number | null } | null;
  /** their usual before this one, or null where there is none yet */
  usual?: number | null;
  /** the recording before it, where their usual is not to hand */
  last?: number | null;
  /** the week's boss: the last one's number, null on a first, undefined where it is not known; and how many of its points, null where the fact check did not come back */
  boss?: { last: number | null | undefined; covered: number | null; of: number; beaten?: boolean } | null;
  /** a game's own number for the round ("1.2s", "to spare") */
  round?: { number: string; note: string } | null;
  /** how much of a jump is the new way pauses are scored (lib/pause-rules.ts), once ever */
  rules?: string | null;
  /** past the day's scored recordings, today or on the day it was made */
  capped?: boolean | "then";
  /** it is kept, so the day still counts */
  kept?: string | null;
  /** the phone took the mic away before Stop */
  lost?: string | null;
  /** words the support line came up for: the number and what it is, and nothing made of it */
  plain?: boolean;
  /** one from the Log: when it was made, "today" or "that day" */
  day?: string;
}): ScoreView {
  const { metrics: m, index, scorable } = p;
  const what = p.day ? whatItWas(p.day) : WHAT_IT_IS;
  const goals = starGoals(m.durationS);

  if (p.plain) {
    const big: ScoreView["big"] = index === null ? { kind: "none", title: p.kept ? "It’s kept" : NOT_SCORED } : { kind: "score", value: index };
    const under = index !== null ? what : p.kept ? "This one isn’t scored." : "";
    return { stars: 0, goals, rest: null, big, under, up: false, won: false, more: null, facts: [], told: big.kind === "none" ? [`${big.title}.`, under].filter(Boolean).join(" ") : `Your Ethos number, ${index} of 1000.` };
  }

  const n = m.fillerCount;
  const um: Fact = { value: String(n), label: markWord([{ fillers: m.fillers?.length ? m.fillers : [{ word: "like", t: 0 }] }], n), ink: "pink" };
  const pace: Fact = { value: String(Math.round(m.wpm)), label: "words a minute", ink: "teal" };
  const said = m.substance?.wordCount ?? 0;

  if (!scorable) {
    const short = said < MIN_WORDS_TO_SCORE;
    const left = MIN_WORDS_TO_SCORE - said;
    const under = short ? `${said === 1 ? "word" : "words"}. ${left} more and I can score it.` : "Mostly the same few words. Try new ones.";
    const big: ScoreView["big"] = short ? { kind: "words", value: said } : { kind: "none", title: "I can’t score that one" };
    const more = p.lost ?? p.kept ?? null;
    return { stars: 0, goals, rest: null, big, under, up: false, won: false, more, facts: [], told: [short ? `${said} ${under}` : `I can’t score that one. ${under}`, more].filter(Boolean).join(" ") };
  }

  let own = pace;
  if (p.boss) own = p.boss.covered === null ? pace : { value: `${p.boss.covered} of ${p.boss.of}`, label: "points covered", ink: "ink" };
  else if (p.round) own = { value: p.round.number, label: p.round.note, ink: "ink" };
  else if (p.trait === "pause") { const { landed } = heldPauseMarks(m.pauses ?? []); own = { value: String(landed), label: landed === 1 ? "clean pause" : "clean pauses", ink: "blue" }; }
  else if (p.trait === "repairs") own = { value: String(m.repairCount ?? 0), label: m.repairCount === 1 ? "sentence restarted" : "sentences restarted", ink: "amber" };
  else if (p.trait === "range" && m.substance?.distinctRatio) own = { value: `${Math.round(m.substance.distinctRatio * 100)}%`, label: "different words", ink: "violet" };
  const facts = [um, own];

  let under = what;
  let up = false;
  let won = false;
  let big: ScoreView["big"];
  let more = p.lost ?? null;
  if (index === null) {
    big = { kind: "none", title: p.capped ? NOT_SCORED : "No number this time" };
    under = p.capped === "then" ? CAPPED_PAST : p.capped ? `${scoredToday(DAILY_GRANT)}. ${SCORED_BACK}` : "My read of it didn’t come through. Everything I counted is here.";
  } else {
    big = { kind: "score", value: index };
    const [was, whose] = typeof p.usual === "number" ? [p.usual, USUAL] : [p.last, LAST_ONE];
    if (p.boss) {
      const { last, covered, of, beaten = false } = p.boss;
      const said = bossUnder({ index, last, beaten, all: covered === of, best: p.best });
      under = said.under ?? what;
      won = beaten;
      up = !won && (!!p.best || (typeof last === "number" && index > last));
      /* one looked at again: what it was held against then is not their last one now */
      more = more ?? (p.day ? (beaten ? what : null) : covered === null ? [said.more, NOT_CHECKED].filter(Boolean).join(". ") : said.more);
    } else if (p.best) { under = p.best.past ? `Your best yet, past ${p.best.past}` : "Your best yet"; up = true; }
    else if (typeof was === "number") { under = against(index - was, whose); up = index > was; }
    more = p.rules ?? more;
  }
  const told = [
    index === null ? (big.kind === "none" ? big.title : "") : `Your Ethos number, ${index} of 1000`,
    under === what ? "" : under,
    `${m.stars} of 3 stars`,
    facts.map((f) => `${f.value} ${f.label}`).join(", "),
    more ?? "",
  ].filter(Boolean).map((x) => x.replace(/\.$/, "")).join(". ");
  return { stars: m.stars, goals, rest: restGoal(m), big, under, up, won, more, facts, told: `${told}.` };
}

/** Why there is no Ethos number on a recording his read never came back for (#484). */
export const NO_READ = "My read of it is missing, so this one has no Ethos number.";

/** What stands over Every number, where his read of it is not under it. One too short to score was never going to have one, and the score said so. */
export function sheetNote(p: { scorable: boolean; capped: boolean; read: boolean }): string | null {
  return !p.scorable || p.read ? null : p.capped ? CAPPED_SHEET : NO_READ;
}
