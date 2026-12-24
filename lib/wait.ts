/**
 * The wait after Stop, as the route reports it (#472, lib/analyze-stream.ts).
 *
 * From Stop to a score took a median 76 seconds when it was measured, and the
 * people who left did it in the first 30. So the wait only ever says what the
 * phone knows, the moment it knows it: how many words, the pace. Nothing here is
 * estimated, nothing counts a percentage, and a stage the phone has not heard of
 * is never said to be done. How many ums there were is the one thing it knows and
 * does not say: they are counted once, on the score, as each of them is found.
 */
import { clock } from "./glance";
import { substance } from "./metrics";
import { transcriptPieces } from "./transcript-words";
import type { AnalyzeEvent, EarlyRead } from "./analyze-stream";
import { needsSupport } from "./support-line";

/** Where the take is, in the order it gets there. */
type WaitStage = "sending" | "received" | "transcribing" | "reading" | "saving";

const ORDER: WaitStage[] = ["sending", "received", "transcribing", "reading", "saving"];
const rank = (s: WaitStage) => ORDER.indexOf(s);

export interface WaitState {
  stage: WaitStage;
  /** The words and their counts, once the route has them. */
  early: EarlyRead | null;
}

/** Stop, before the route has said anything. */
export const WAIT_START: WaitState = { stage: "sending", early: null };

/**
 * One line from the route, applied. Stages only go forward; the early
 * read, once in, stays (a resend is the same audio, so the same words).
 * The words being in means Demos reads next, or, on a take he does not
 * read (too short, or no read left), the save.
 */
export function nextWait(state: WaitState, event: AnalyzeEvent): WaitState {
  const early = event.stage === "measured" ? event.early : state.early;
  const stage: WaitStage =
    event.stage === "measured" ? (event.early.reads ? "reading" : "saving") : event.stage;
  return rank(stage) >= rank(state.stage) ? { stage, early } : { stage: state.stage, early };
}

/** A resend starts the stages again and keeps the words it already has. */
export function resendWait(state: WaitState): WaitState {
  return { stage: "sending", early: state.early };
}

/**
 * Its words, for the wait to show and count out loud. Never those the support line is
 * about to come up for (lib/support-line.ts): that is the first thing anybody hears about them.
 */
export const readBack = (state: Pick<WaitState, "early">): EarlyRead | null => (state.early && !needsSupport(state.early.transcript) ? state.early : null);

const wordsOf = (n: number) => `${n} word${n === 1 ? "" : "s"}`;
const SLOW = "Working out your score. This is the slow bit.";

/**
 * What the wait says, one thing at a time and in this order
 * (components/rep/Reading.tsx). The last of them stands until the next stage.
 *
 * All of it is only what the route has said or the words have shown: how many
 * words, the pace, then the slow part by its own name. A read that is not coming
 * says why.
 */
export function waitSays(state: WaitState, { seconds, boss = false }: { seconds: number; boss?: boolean }): string[] {
  const e = readBack(state);
  if (!e) return [state.stage === "sending" ? `Sending your ${clock(seconds)}.` : !state.early ? "Writing down what you said." : state.early.reads ? SLOW : "Keeping it."];
  const words = wordsOf(e.wordCount);
  if (!e.scorable) return [`${words}. Not enough to score, so I’m just keeping it.`];
  const pace = `${Math.round(e.wpm)} words a minute.`;
  /* the day's scored ones are used (lib/metering.ts): everything is counted, and there is no score to wait for */
  if (!e.reads) return [`Counting ${words}.`, pace, `Keeping it. Scores${boss ? " and the claim check" : ""} are back at midnight.`];
  return [`Reading ${words} for ums, pauses and pace.`, pace, state.stage === "saving" ? "Done. Here it comes." : boss ? "Checking your claims, then your score." : SLOW];
}

/** How long each of those stands before the next, how long the last of them does before he goes on, and how long each thing does after that. */
export const SAY_MS = 3000;
export const CLOCK_FROM_MS = 6000;
export const AGAIN_MS = 4000;

/** What else is known about it by now, to go on with. */
export function waitKnows(state: Pick<WaitState, "early">, seconds: number): string[] {
  const e = readBack(state);
  if (!e) return [];
  const longest = transcriptPieces(e.transcript, e.words, e.fillers).reduce((a, p) => (p.kind === "word" && p.mark !== "filler" && p.display.length > a.length ? p.display : a), "");
  const different = substance(e.transcript).distinctWords ?? 0;
  return [`${wordsOf(e.wordCount)} in ${clock(seconds)}.`, ...(longest.length > 6 ? [`Your longest word was “${longest}”.`] : []), ...(different > 1 ? [`${different} different words in it.`] : []), `${Math.round(e.wpm)} words a minute.`];
}

/**
 * And when all of that has been said and the score is still not here: how long it has
 * been, and between two of those one more thing that is `known`. `n` counts from
 * nought, `ms` is the time since Stop. It has no end, because nobody knows when the
 * score is done.
 */
export function waitGoesOn(state: Pick<WaitState, "early">, known: readonly string[], { n, ms }: { n: number; ms: number }): string {
  if (n % 2 && known.length) return known[((n - 1) / 2) % known.length];
  return `${state.early ? "Still on it" : "Still writing it down"}, ${clock(ms / 1000)}.`;
}
