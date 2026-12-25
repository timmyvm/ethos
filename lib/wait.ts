/**
 * The wait after Stop, as the route reports it (#472, lib/analyze-stream.ts).
 *
 * From Stop to a score took a median 76 seconds when it was measured, and the
 * people who left did it in the first 30. So the wait only ever says what is
 * happening, the moment the phone knows it. Nothing here is estimated, nothing
 * counts a percentage, and a stage the phone has not heard of is never said to be
 * done. How many ums there were it knows and does not say: they are counted once,
 * on the score, as each of them is found.
 */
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

const NUMBER = "Working out your number";
const KEEPS = "Keeping it";

/**
 * What he is doing, a few words at a time and in this order, under their wave
 * (components/rep/Wait.tsx). The last of them stands until the next stage.
 *
 * Only what the route has said is said: before there are words he counts nothing,
 * and where no number is coming he works none out. The day's three are given by
 * then (lib/metering.ts), or there was too little in it.
 */
export function waitSays(state: WaitState, { boss = false }: { boss?: boolean } = {}): string[] {
  const e = readBack(state);
  if (!e) return [state.stage === "sending" ? "Sending it" : !state.early ? "Writing it all down" : state.early.reads ? NUMBER : KEEPS];
  if (!e.scorable) return ["Too short for a number, so I’m keeping it"];
  return ["Counting your ums", "Timing your pauses", !e.reads ? KEEPS : state.stage === "saving" ? "Here it comes" : boss ? "Checking your points" : NUMBER];
}

/** How long each of those stands before the next. */
export const SAY_MS = 3000;
/** How long after Stop somebody is told that they need not wait for it, and how long that and what he is doing take turns after that. By then it has been kept, and the number can be a minute away. */
export const OUT_MS = 12_000;
export const TURN_MS = 5000;
export const GO_ANYWAY = "Go if you like. It’ll be in your Log";
