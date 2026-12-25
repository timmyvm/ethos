/**
 * What the score says, for every kind of recording there is
 * (components/result/Score.tsx). One page: the stars, the number, one line under
 * it, the recording itself, its ums, and one thing more that was counted, with what
 * that means. Each part tells the truth of the recording it is about, and there is
 * never a made-up number: where there is none, words stand in its place and say why
 * and when. Nobody is told how far under anything they are, only what it is.
 */

import { MIN_WORDS_TO_SCORE, closeGoals, isCloseGoal, starGoals, type RepMetrics } from "./metrics";
import { heldPauseMarks } from "./pause-mark";
import { PACE_ZONE } from "./glance";
import { umsWord, whichUms } from "./result-ums";
import type { TraitId } from "@/content/traits";
import { SCORED_BACK } from "./allowance-copy";
import { DAILY_GRANT } from "./metering";

export type Ink = "pink" | "blue" | "amber" | "teal" | "violet" | "ink";
/** One thing that was counted, and what it means: "145", "words a minute", "easy to follow". */
export interface Fact { value: string; label: string; means: string; ink: Ink }

export interface ScoreView {
  stars: number;
  /** what each star was for, said as it lands, and again when it is pressed */
  goals: readonly [string, string, string];
  /** under the stars once they are in: the last one's goal, or what the next one asks */
  rest: { text: string; met: boolean } | null;
  /** the number, the ums where they stand in its place, or the words that do */
  big: { kind: "score"; value: number } | { kind: "ums"; value: number } | { kind: "none"; title: string };
  under: string;
  /** they beat something of their own, or a boss */
  tone: "up" | "won" | null;
  /** one more thing that has to be said about it */
  more: string | null;
  /** on one looked at again, what it won, in gold: "Your best yet", "You beat him" */
  earned: string | null;
  /** how many ums, and which: null where they are the big number already, or there is nothing to say of them */
  ums: { n: number; which: string } | null;
  fact: Fact | null;
  /** all of it once, for somebody who cannot see it arrive */
  told: string;
}

const OUT_OF = "Out of 1000";
/** On somebody's first. */
const FIRST = `${OUT_OF}. This is the one to beat.`;
/** And on one looked at again: "that day", because the one on Today is another. It stands beside the record, where there is room for half of it, so it breaks after its comma and nowhere else. */
const whatItWas = (day: string) => `${OUT_OF}, ${day}`.replace(/ (?!today|that)/g, "\u00a0");
/** What the number is held against: the middle of their last seven (lib/your-line.ts). */
const USUAL = "your usual";
/** An upload is held against the recording before it: it has no usual of its own. */
const LAST_ONE = "your last one";
const TOO_SHORT = "Too short to score";
const BEAT_HIM = "You beat him";
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** So many fewer of what they said. Ums, wherever there were enough of them: a sentence started twice counts as well, but it is not what anybody would go looking for. */
function fewer(n: number, m: Pick<RepMetrics, "fillerCount" | "repairCount"> & { fillers?: RepMetrics["fillers"] }): string {
  if (m.fillerCount >= n) return `${n} fewer ${umsWord(m.fillers, n)}`;
  const restart = `restart${n === 1 ? "" : "s"}`;
  return `${n} fewer ${m.fillerCount ? `${umsWord(m.fillers, n)} or ${restart}` : restart}`;
}

/** What the line under the stars says when the show is over. */
export function restGoal(m: Pick<RepMetrics, "fillerCount" | "repairCount" | "durationS" | "stars"> & { fillers?: RepMetrics["fillers"] }): ScoreView["rest"] {
  const goals = starGoals(m.durationS);
  if (m.stars >= 3) return { text: goals[2], met: true };
  if (m.stars < 1) return null;
  const next = m.stars === 1 ? 1 : 2;
  const close = closeGoals({ slips: m.fillerCount + m.repairCount, durationS: m.durationS, stars: m.stars })[next];
  if (isCloseGoal(close)) return { text: `${fewer(Number(close.split(" ")[0]), m)} for the next star`, met: false };
  /* said as the close ones are, and on one line: a restart is only in it where there was one. The star itself says all of its rule when it is pressed. */
  const under = /^Under (\d+)/.exec(goals[next])?.[1];
  if (under && !m.repairCount) return { text: `Under ${under} ${umsWord(m.fillers, 2)} for the next star`, met: false };
  return { text: `Next star: ${goals[next][0].toLowerCase()}${goals[next].slice(1)}`, met: false };
}

/** A number against one of theirs: how far over it is, or only what that one is. */
export function against(is: number, was: number, what: string): string {
  return is === was ? `Right on ${what}` : is > was ? `${is - was} over ${what}` : what === USUAL ? `Your usual is ${was}` : `${cap(what)} was ${was}`;
}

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
    return { value: String(n), label: n === 1 ? "sentence restarted" : "sentences restarted", means: n ? "the rest got there first time" : "you finished all of them", ink: "amber" };
  }
  if (trait === "range" && m.substance?.distinctRatio) return { value: `${Math.round(m.substance.distinctRatio * 100)}%`, label: "different words", means: "the rest came round again", ink: "violet" };
  const w = Math.round(m.wpm), [lo, hi] = PACE_ZONE;
  /* a little outside it is still “Strong” on You and in Every number (lib/index-score.ts paceScore), so nothing here says it was too much */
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
  /** a new best, and the one it passed */
  best?: { past: number | null } | null;
  /** their usual before this one, or null where there is none yet */
  usual?: number | null;
  /** the recording before it, where their usual is not to hand */
  last?: number | null;
  /** false: there was one before it, whatever this phone could read of it. One that had to wait for a signal comes back to a page that has read nothing, and "This is the one to beat" was said to somebody who had just beaten their best. */
  first?: boolean;
  /** the week's boss, and how it ended. The last one's number is null on a first, and undefined where it is not known. */
  boss?: { last: number | null | undefined; beaten?: boolean } | null;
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
  const what = p.day ? whatItWas(p.day) : p.first === false ? `${OUT_OF}.` : FIRST;
  const goals = starGoals(m.durationS);
  const nothing = { tone: null, ums: null, fact: null, earned: null } as const;

  if (p.plain) {
    const big: ScoreView["big"] = index === null ? { kind: "none", title: p.kept ? "It’s kept" : "That one’s not scored" } : { kind: "score", value: index };
    const under = index !== null ? (p.day ? what : `${OUT_OF}.`) : p.kept ? "This one isn’t scored." : "";
    return { ...nothing, stars: 0, goals, rest: null, big, under, more: null, told: big.kind === "none" ? [`${big.title}.`, under].filter(Boolean).join(" ") : `Your Ethos number, ${index} of 1000.` };
  }

  const said = m.substance?.wordCount ?? 0;
  if (!scorable) {
    const short = said < MIN_WORDS_TO_SCORE;
    const title = short ? TOO_SHORT : "I can’t score that one";
    const under = short ? `${said || "No"} ${said === 1 ? "word" : "words"}. ${p.day ? "A score needs" : "It takes"} ${MIN_WORDS_TO_SCORE}.` : "It was mostly the same few words.";
    const more = p.lost ?? p.kept ?? null;
    return { ...nothing, stars: 0, goals, rest: null, big: { kind: "none", title }, under, more, told: [`${title}.`, under, more].filter(Boolean).join(" ") };
  }

  const n = m.fillerCount;
  const which = whichUms(m.fillers, n);
  let ums: ScoreView["ums"] = { n, which };
  const fact = p.fact ?? factOf(m, p.trait);
  const stars = { stars: m.stars, goals, rest: restGoal(m) };

  let under = what;
  let tone: ScoreView["tone"] = null;
  let more = p.lost ?? null;
  let earned: string | null = null;
  let big: ScoreView["big"];
  if (index === null && p.capped) {
    /* the ums are what the stars over it are for, so they are the number */
    big = n ? { kind: "ums", value: n } : { kind: "none", title: "Not one um" };
    under = n ? which : "Or like, or you know.";
    more = p.capped === "then" ? `No number that day: you’d had your ${DAILY_GRANT}.` : `No number today: you’ve had your ${DAILY_GRANT}. ${SCORED_BACK}`;
    ums = null;
  } else if (index === null) {
    big = { kind: "none", title: "No number this time" };
    under = "My read of it didn’t come through. What I counted is here.";
  } else {
    big = { kind: "score", value: index };
    if (p.day) earned = p.boss?.beaten ? BEAT_HIM : p.best ? bestLine({ past: null }) : null;
    else if (p.boss) {
      const { last, beaten = false } = p.boss;
      if (beaten) { under = BEAT_HIM; tone = "won"; }
      else if (p.best) { under = bestLine(p.best); tone = "up"; }
      else if (typeof last === "number") under = index > last ? `${index - last} over your last boss` : `Your last boss was ${last}`;
      else under = last === null ? `${OUT_OF}. The next one has ${index} to beat.` : `${OUT_OF}.`;
    } else if (p.best) { under = bestLine(p.best); tone = "up"; }
    else {
      const [was, whose] = typeof p.usual === "number" ? [p.usual, USUAL] : [p.last, LAST_ONE];
      if (typeof was === "number") { under = against(index, was, whose); tone = index > was ? "up" : null; }
    }
  }
  const told = [
    big.kind === "score" ? `Your Ethos number, ${big.value} of 1000` : big.kind === "ums" ? umsTold(big.value, under) : big.title,
    under === what || big.kind === "ums" ? "" : under,
    `${m.stars} of 3 stars`,
    [ums ? umsTold(n, which) : "", `${fact.value} ${fact.label}, ${fact.means}`].filter(Boolean).join(", "),
    earned ?? "",
    more ?? "",
  ].filter(Boolean).map((x) => x.replace(/\.$/, "")).join(". ");
  return { ...stars, big, under, tone, more, earned, ums, fact, told: `${told}.` };
}
/* held together, so a narrow phone breaks it after its comma */
const bestLine = (best: { past: number | null }) => (best.past ? `Your best\u00a0yet, past\u00a0${best.past}` : "Your best yet");
/** "4 ums", or "4 in all: 2 um, 1 like, 1 basically". */
const umsTold = (n: number, which: string) => (!n ? "Not one um" : /\d/.test(which) ? `${n} in all: ${which}` : `${n} ${which}`);
