/**
 * What the score says, for every kind of recording there is
 * (components/result/Score.tsx). One page: the stars, the score, one line under
 * it, the recording itself, and what was counted, each held in the colour of its skill: its ums
 * with which they were and its restarts, its pace and its clean pauses. Then one thing more: a
 * skill that got better, where one did, and otherwise what the recording was for, where that is
 * not one of those. Every number is on it once.
 * Each part tells the truth of the recording it is about, and there is never a made-up
 * number: with no score the stars are the big thing, and the line under them says why.
 * Nobody is told how far under anything they are, only what it is.
 */

import { MIN_WORDS_TO_SCORE, starGoals, type FillerHit, type RepMetrics } from "./metrics";
import { heldPauseMarks } from "./pause-mark";
import { PACE_ZONE } from "./glance";
import type { Better } from "./result-better";
import { slipsWord, whichUms } from "./result-ums";
import { skillOf } from "./life";
import { bossCameTo } from "./games-menu";
import type { TraitId } from "@/content/traits";
import { SCORED_BACK } from "./allowance-copy";
import { DAILY_GRANT } from "./metering";

export type Ink = "pink" | "blue" | "amber" | "teal" | "violet" | "ink";
/** One thing that was counted, and what it means: "145", "words a minute", "easy to follow". */
export interface Fact { value: string; label: string; means: string; ink: Ink }
/** A count, held: "Pace", "145", "a minute", and what that means in words anybody has, "easy to follow". The colour is the skill's, here as everywhere (lib/life.ts SKILLS). */
export interface Held { hue: Exclude<Ink, "ink">; name: string; value: string; unit: string; means: string }

export interface ScoreView {
  stars: number;
  /** what each star was for, said as it lands, and again when it is pressed */
  goals: readonly [string, string, string];
  /** under the stars once they are in: the last one's goal, or how many there were and what the next one asks */
  rest: { text: string; met: boolean } | null;
  /** the score; the stars themselves, where there is none; or the words that say why it has neither */
  big: { kind: "score"; value: number } | { kind: "stars" } | { kind: "none"; title: string };
  under: string;
  /** they beat their own best, or a boss: both are earned, so both are said in gold */
  tone: "best" | "won" | null;
  /** one more thing that has to be said about it */
  more: string | null;
  /** on one looked at again, what it won, in gold: "Your best yet", "All points covered", "Won on score" */
  earned: string | null;
  /** how many ums, which they were, and how many sentences were started twice: all that the stars count. Null where there is nothing to say of them. */
  ums: { n: number; which: string; restarts: string | null } | null;
  /** a skill that got better in this one, by its own number: it stands where the fact does, and before it */
  better: Pick<Better, "title" | "line"> | null;
  fact: Fact | null;
  /** the fact again, where no pane has it already: "145 words a minute" stood under a pane that said 145 (31 Dec, #989). Null where one has. */
  apart: Fact | null;
  /** the two counts beside the ums, each held in a pane of its skill's own colour: how fast they talked, and the pauses that were clean. Empty where there is nothing scored. */
  cards: readonly Held[];
  /** all of it once, for somebody who cannot see it arrive */
  told: string;
}

const YOURS = "Your score, out\u00a0of\u00a01000";
/** On somebody's first. */
const FIRST = "Your first score, out\u00a0of\u00a01000";
/** And on one looked at again: "that day", because the one on Today is another. It stands beside the record, where there is room for half of it, so it breaks after its comma and nowhere else. */
const whatItWas = (day: string) => [`Score ${day},`, "out of 1000"].map((x) => x.replace(/ /g, "\u00a0")).join(" ");
const TOO_SHORT = "Too short to score";

/** What the line under the stars says when the show is over: with all three, what the last was for; otherwise how many there were, of everything the stars count, and what the next one takes. */
export function restGoal(m: Pick<RepMetrics, "fillerCount" | "repairCount" | "durationS" | "stars"> & { fillers?: readonly Pick<FillerHit, "word">[] }): ScoreView["rest"] {
  const goals = starGoals(m.durationS);
  if (m.stars >= 3) return { text: goals[2], met: true };
  if (m.stars < 1) return null;
  const n = m.fillerCount + (m.repairCount ?? 0);
  if (!n) return null;
  const under = /^Under (\d+)/.exec(goals[m.stars === 1 ? 1 : 2])?.[1];
  return { text: `${n} ${slipsWord(m.fillers, m.fillerCount, m.repairCount ?? 0)}. ${under ? `Under ${under} for the next star.` : "The next star takes none."}`, met: false };
}

/** What a score is held against: theirs, and only what it is. */
export const usualIs = (n: number): string => `Your usual score is ${n}`;
const lastWas = (n: number): string => `Your last score was ${n}`;

/** This far outside the easy pace, and no further, a recording can still be a strong one. */
const NEAR_WPM = 15;
/** The one thing more that was counted, by what the recording was for, and what it means in words anybody has. */
export function factOf(m: RepMetrics, trait: TraitId): Fact {
  if (trait === "pause") {
    const { landed } = heldPauseMarks(m.pauses ?? []);
    return { value: String(landed), label: landed === 1 ? "clean pause" : "clean pauses", means: landed ? "after a full sentence" : "stop where a sentence ends", ink: "blue" };
  }
  if (trait === "repairs") {
    const n = m.repairCount ?? 0;
    return { value: String(n), label: n === 1 ? "sentence started twice" : "sentences started twice", means: n ? "the rest got there first time" : "you finished all of them", ink: "amber" };
  }
  if (trait === "range" && m.substance?.distinctRatio) return { value: `${Math.round(m.substance.distinctRatio * 100)}%`, label: "different words", means: "the rest came round again", ink: "violet" };
  const w = Math.round(m.wpm), [lo, hi] = PACE_ZONE;
  /* a little outside it can still be “Strong” (lib/index-score.ts paceScore), so nothing here says it was too much */
  const means = w > hi ? (w - hi <= NEAR_WPM ? "a touch quick" : "a lot to keep up with") : w < lo ? (lo - w <= NEAR_WPM ? "a touch slow" : "there’s room to speed up") : "easy to follow";
  return { value: String(w), label: "words a minute", means, ink: "teal" };
}

export function scoreView(p: {
  metrics: RepMetrics;
  scorable: boolean;
  index: number | null;
  /** what the recording was for: its own count stands beside the ums */
  trait: TraitId;
  /** yesterday's cue, answered (lib/heard.ts): it takes that place on the day it is */
  fact?: Fact | null;
  /** a skill that got better in this one (lib/result-better.ts): it goes before either */
  better?: ScoreView["better"];
  /** a new best, and the one it passed */
  best?: { past: number | null } | null;
  /** their usual before this one, or null where there is none yet */
  usual?: number | null;
  /** the recording before it, where their usual is not to hand */
  last?: number | null;
  /** false: there was one before it, whatever this phone could read of it. One that had to wait for a signal comes back to a page that has read nothing, and it was called their first to somebody who had just beaten their best. */
  first?: boolean;
  /** the week's boss, and how it ended: beaten, and by every one of his points (`all`) or by the score alone. The last one's number is null on a first, and undefined where it is not known. */
  boss?: { last: number | null | undefined; beaten?: boolean; all?: boolean } | null;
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
  const what = p.day ? whatItWas(p.day) : p.first === false ? YOURS : FIRST;
  const goals = starGoals(m.durationS);
  const nothing = { tone: null, ums: null, fact: null, apart: null, better: null, earned: null } as const;

  if (p.plain) {
    const big: ScoreView["big"] = index === null ? { kind: "none", title: p.kept ? "It’s kept" : "That one’s not scored" } : { kind: "score", value: index };
    const under = index !== null ? (p.day ? what : YOURS) : p.kept ? "This one isn’t scored." : "";
    return { ...nothing, stars: 0, goals, rest: null, big, under, more: null, cards: [], told: big.kind === "none" ? [`${big.title}.`, under].filter(Boolean).join(" ") : `Your score, ${index} of 1000.` };
  }

  const said = m.substance?.wordCount ?? 0;
  if (!scorable) {
    const short = said < MIN_WORDS_TO_SCORE;
    const title = short ? TOO_SHORT : "I can’t score that one";
    const under = short ? `${said || "No"} ${said === 1 ? "word" : "words"}. ${p.day ? "A score needs" : "It takes"} ${MIN_WORDS_TO_SCORE}.` : "It was mostly the same few words.";
    const more = p.lost ?? p.kept ?? null;
    return { ...nothing, stars: 0, goals, rest: null, big: { kind: "none", title }, under, more, cards: [], told: [`${title}.`, under, more].filter(Boolean).join(" ") };
  }

  const n = m.fillerCount, again = m.repairCount ?? 0;
  const which = whichUms(m.fillers, n);
  const ums = { n, which, restarts: again ? `${again}\u00a0restart${again === 1 ? "" : "s"}` : null };
  const fact = p.fact ?? factOf(m, p.trait), better = p.better ?? null;

  /** he is beaten by all of his points or by a score over the last one, and it is said which: the same words as on his own page */
  const won = p.boss?.beaten ? bossCameTo({ beaten: true, all: !!p.boss.all }) : null;
  let under = what;
  let tone: ScoreView["tone"] = null;
  let earned: string | null = null;
  let big: ScoreView["big"];
  if (index === null) {
    big = { kind: "stars" };
    under = p.capped === "then" ? `Stars only: you’d had your ${DAILY_GRANT} scores that day.` : p.capped ? `Stars only: you’ve had today’s ${DAILY_GRANT} scores. ${SCORED_BACK}` : "No score this time: my read of it didn’t come through.";
  } else {
    big = { kind: "score", value: index };
    if (p.day) earned = won ?? (p.best ? "Your best yet" : null);
    else if (won) { under = won; tone = "won"; }
    else if (p.best) { under = p.best.past ? `Your best score\u00a0yet, past\u00a0${p.best.past}` : "Your best score yet"; tone = "best"; }
    else if (p.boss) under = typeof p.boss.last === "number" ? `Your last boss score was ${p.boss.last}` : p.boss.last === null ? "Your first boss score, out\u00a0of\u00a01000" : YOURS;
    else if (typeof p.usual === "number") under = usualIs(p.usual);
    else if (typeof p.last === "number") under = lastWas(p.last);
  }
  const told = [
    big.kind === "score" ? `Your score, ${big.value} of 1000` : "",
    big.kind === "score" && under === what ? "" : under,
    `${m.stars} of 3 stars`,
    [umsTold(n, which), ums.restarts].filter(Boolean).join(", "),
    better ? `${better.title}, ${better.line}` : `${fact.value} ${fact.label}, ${fact.means}`,
    earned ?? "",
    p.lost ?? "",
  ].filter(Boolean).map((x) => x.replace(/\.$/, "")).join(". ");
  const held = (id: "pace" | "pause", unit?: string): Held => { const { value, label, means } = factOf(m, id); return { hue: skillOf(id).hue, name: skillOf(id).name, value, unit: unit ?? label, means }; };
  const cards = [held("pace", "a minute"), held("pause")];
  const apart = p.fact || !cards.some((c) => c.hue === fact.ink) ? fact : null;
  return { stars: m.stars, goals, rest: restGoal(m), big, under, tone, more: p.lost ?? null, earned, ums, better, fact, apart, cards, told: `${told}.` };
}
/** "4 ums", or "4 in all: 2 um, 1 like, 1 basically". */
const umsTold = (n: number, which: string) => (!n ? "Not one um" : /\d/.test(which) ? `${n} in all: ${which}` : `${n} ${which}`);
