/**
 * Where a recording is, from the press on Record until it is handed over, and what
 * becomes of it whatever happens. app/rep/page.tsx says what happened, and does what
 * it is told here.
 *
 * The page used to work it out each time from whichever of five refs was at hand, and
 * a mic that is still opening, or a recording under the sheet that asks about it, was
 * something some of them had never heard of. This is one table, so every cell of it is
 * a decision, and lib/take-state.test.ts has them all. What runs through it:
 *
 *  - Nobody is recorded who is not there. A mic that opens after they have gone is
 *    shut as it opens.
 *  - Nothing is sent that they were told goes, or stays here: once a sheet has asked,
 *    a phone that stops hearing is not an answer. Only the end of its time is.
 *  - What is left behind is kept where the sheet says it is (lib/kept-take.ts).
 *  - A recording waits while they are asked. A round does not: its clock is the
 *    whole of it, and a cross that stopped it was time to think.
 */

import { KEEP_FROM_S, keepable } from "./kept-take";
import { MIN_TAKE_MS } from "./unheard";

/** `leaving` and `restarting` are `live`, with the sheet up that asks. */
export type TakeAt = "idle" | "thinking" | "opening" | "live" | "leaving" | "restarting" | "finishing" | "gone";

export type Happened =
  /** Record */
  | "record"
  /** "I'm ready", once they have thought: before the half minute is over or after it. By itself it starts nothing. */
  | "ready"
  /** the mic is open and the recorder runs */
  | "opened"
  /** it would not open, or broke as it began */
  | "refused"
  /** Stop */
  | "stop"
  /** its time is up */
  | "cap"
  /** the phone has stopped hearing: a call, the app put away, the mic pulled out */
  | "lost"
  /** the cross, or Not now */
  | "cross"
  /** Start over */
  | "over"
  /** Keep talking, or the sheet put away */
  | "stay"
  /** what the sheet asked: Leave, or Start over */
  | "yes"
  /** the address is another recording's now, on the same screen */
  | "moved"
  /** the screen has gone */
  | "left"
  /** it is on its way, and the mic is let go */
  | "handed";

export type Deed =
  /** half a minute to think */
  | "think"
  /** ask the phone for its mic */
  | "open"
  /** it is on */
  | "begin"
  /** let go of whatever has opened, or is about to */
  | "shut"
  /** say what to do about the mic */
  | "block"
  /** raise the sheet over one that waits */
  | "hold"
  /** raise the sheet over one that goes on */
  | "ask"
  /** on from where it was */
  | "goOn"
  /** stop it, and send it */
  | "score"
  /** stop it, and say there was nothing in it to send */
  | "short"
  /** stop it, and put it by on this phone */
  | "keep"
  /** stop it, and let it go */
  | "drop";

/** What decides, where it could be one thing or another. */
export interface TakeFacts {
  /** seconds said so far, on the recording's own clock */
  said: number;
  game: boolean;
  boss: boolean;
  /** they think first (Settings, Practice), and this one lets them */
  thinks: boolean;
}

export interface TakeState {
  at: TakeAt;
  /** which start it is. A mic answers when it likes, and by then there may have been another. */
  go: number;
  /** they have had their half minute for this one */
  thought: boolean;
}
export const TAKE_START: TakeState = { at: "idle", go: 0, thought: false };

type Cell = readonly [TakeAt, (Deed | null)?, "leaves"?];
type Row = Partial<Record<Happened, Cell | ((f: TakeFacts, s: TakeState) => Cell)>>;

/** Too little to be anything: a press by mistake (lib/unheard.ts). */
const nothing = (f: TakeFacts) => f.said * 1000 < MIN_TAKE_MS;
const asked = (f: TakeFacts): Deed => (f.game || f.boss ? "ask" : "hold");
const kept = (f: TakeFacts): Deed => (keepable({ seconds: f.said, game: f.game, boss: f.boss }) ? "keep" : "drop");
const sent = (f: TakeFacts): Cell => (nothing(f) ? ["idle", "short"] : ["finishing", "score"]);
const unsent = (at: TakeAt) => (f: TakeFacts): Cell => [at, kept(f)];

const ASKED: Row = {
  stay: ["live", "goOn"],
  cap: ["finishing", "score"],
  lost: unsent("idle"),
  moved: unsent("idle"),
  left: unsent("gone"),
};

/** What is not in it changes nothing. */
const TABLE: Record<TakeAt, Row> = {
  idle: {
    record: (f, s) => (f.thinks && !s.thought ? ["thinking", "think"] : ["opening", "open"]),
    cross: ["idle", null, "leaves"],
    moved: ["idle"],
    left: ["gone"],
  },
  thinking: {
    ready: ["opening", "open"],
    cross: ["thinking", null, "leaves"],
    moved: ["idle"],
    left: ["gone"],
  },
  /* Record is not in it: a second tap while the phone asks would start one that nothing ever stops */
  opening: {
    opened: ["live", "begin"],
    refused: ["idle", "block"],
    lost: ["idle", "shut"],
    cross: ["idle", "shut", "leaves"],
    moved: ["idle", "shut"],
    left: ["gone", "shut"],
  },
  live: {
    refused: ["idle", "block"],
    stop: sent,
    cap: sent,
    lost: sent,
    cross: (f) => (nothing(f) ? ["idle", "drop", "leaves"] : ["leaving", asked(f)]),
    /* from where it would be kept if they left it, it is worth asking about */
    over: (f) => (f.said < KEEP_FROM_S ? ["idle", "drop"] : ["restarting", asked(f)]),
    moved: unsent("idle"),
    left: unsent("gone"),
  },
  leaving: { ...ASKED, yes: (f) => ["idle", kept(f), "leaves"] },
  restarting: { ...ASKED, yes: ["idle", "drop"] },
  /* its recorder has been told to stop, and hands over what it has whoever is still here */
  finishing: { handed: ["idle"], moved: ["idle", "shut"], left: ["gone", "shut"] },
  gone: {},
};

/** Whether there is still somebody there for the mic this start asked for. If not, whoever holds it shuts it, and says nothing. */
export const takeWanted = (state: TakeState, go: number): boolean => state.at === "opening" && state.go === go;
/** Whether that start is the one being recorded now, with a sheet up over it or without. */
export const takeRuns = (state: TakeState, go: number): boolean => state.go === go && (state.at === "live" || state.at === "leaving" || state.at === "restarting");

/**
 * What happened, and what is to be done about it. `go` is which start it is about,
 * where whoever says so was told: one that has been called off since, or been
 * followed by another, moves nothing.
 */
export function takeNext(state: TakeState, happened: Happened, facts: TakeFacts, go: number = state.go): { state: TakeState; does: Deed | null; leaves: boolean } {
  const cell = go === state.go ? TABLE[state.at][happened] : undefined;
  if (!cell) return { state, does: null, leaves: false };
  const [at, does = null, leaves] = typeof cell === "function" ? cell(facts, state) : cell;
  return {
    state: {
      at,
      go: does === "open" ? state.go + 1 : state.go,
      thought: happened === "ready" || (state.thought && happened !== "opened" && happened !== "moved"),
    },
    does,
    leaves: leaves === "leaves",
  };
}
