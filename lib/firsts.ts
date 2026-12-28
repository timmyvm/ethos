/**
 * Firsts, then your line (#538, docs/growth/casinos.md feature 5): the
 * schedule itself. While the habit is new every recording should pay
 * something true, then the payouts thin as you improve (Ferster and
 * Skinner; Humphreys). Week one pays firsts: one-time, measured events
 * most people reach within a few recordings, each with its number or
 * its moment on the results and the round's sound once. From the second
 * recording your line (#532) does the rest.
 *
 * And the plateau, which needs a line too. After five scored takes in a
 * row under your line, Demos says what did move ("Fillers down 2 a
 * minute over your last 5."), or, when nothing did, the true flat thing
 * and the next tactic ("Your last 5 are all within 18 of 662." / "Pause at
 * every full stop."). Never "keep going" (#46).
 *
 * The first recording is its own moment (Day 0, #135), so firsts start
 * at the second. A stored recording is read by what it stored, never by
 * stored verdicts (#422), and where a stored row cannot say, the first
 * is withheld rather than claimed: unknown is never zero.
 */

import type { RepRow } from "./client-data";
import { clock } from "./glance";
import { measured } from "./trait-readings";
import { yourLine } from "./your-line";

export type FirstId = "minute" | "under3" | "landed" | "nolike";

/** The take that just landed, as the firsts and the plateau read it. */
export interface TakeNow {
  durationS: number;
  fillerCount: number;
  repairCount: number;
  fillersPerMin: number;
  fillers: readonly { word: string; t: number }[];
  pauses: readonly { t: number; kind: string; verdict?: string }[];
  ethosIndex: number | null;
  scorable: boolean;
}

const FULL_MINUTE_S = 60;
const UNDER_SLIPS = 3;
const LIKE = "like";

const slipsOf = (r: RepRow) => r.filler_count + (r.dimensions?.anchors?.restartCount ?? 0);
const saidLike = (fillers: readonly { word: string }[] | null | undefined) =>
  (fillers ?? []).some((f) => f.word.toLowerCase() === LIKE);

/**
 * This take's first, if it has one: the first that is new, in the order
 * they come for most people. Null on a first recording, an unmeasured
 * take, or one with nothing new.
 */
export function firstOf(prior: readonly RepRow[], take: TakeNow): { id: FirstId; text: string } | null {
  if (!take.scorable) return null;
  /* A recording with its Ethos score was scored, so it measured something. */
  const before = prior.filter((r) => typeof r.ethos_index === "number" || measured(r));
  if (before.length === 0) return null;

  if (take.durationS >= FULL_MINUTE_S && !before.some((r) => r.duration_s >= FULL_MINUTE_S)) {
    return { id: "minute", text: `First full minute: ${clock(take.durationS)}` };
  }
  const slips = take.fillerCount + take.repairCount;
  if (slips < UNDER_SLIPS && !before.some((r) => slipsOf(r) < UNDER_SLIPS)) {
    return { id: "under3", text: `First time under ${UNDER_SLIPS} ums, likes and restarts: ${slips}` };
  }
  const landed = take.pauses.find((p) => p.verdict === "landing");
  /* A stored pause before a sentence is never below the ones that landed on it (lib/rewards.ts). */
  if (landed && !before.some((r) => (r.pauses ?? []).some((p) => p.kind === "pre"))) {
    return { id: "landed", text: `First clean pause, at ${clock(landed.t)}` };
  }
  if (!saidLike(take.fillers) && before.every((r) => saidLike(r.fillers))) {
    return { id: "nolike", text: "First recording with no “like”" };
  }
  return null;
}

/** How many takes in a row under the line make a plateau. */
const PLATEAU_TAKES = 5;
/** The tactic when nothing moved: the pause, the signature dimension. */
export const PLATEAU_TACTIC = "Pause at every full stop.";

type Scored = { ethos_index: number; created_at: string; mode?: string };

const perMinute = (r: RepRow) => (r.duration_s > 0 ? (r.filler_count / r.duration_s) * 60 : 0);
const between = (pauses: readonly { kind: string }[] | null | undefined) =>
  (pauses ?? []).filter((p) => p.kind === "pre").length;

/**
 * The plateau's line, or null: this take and the four scored ones before
 * it each under the line as it stood when it was taken (the weekly boss
 * is measured against its own and stays out, as it does of the line).
 */
export function plateauLine(
  prior: readonly RepRow[],
  take: TakeNow,
  now: Date = new Date()
): { sentence: string; cue: string | null } | null {
  if (!take.scorable || take.ethosIndex === null) return null;
  const scored = prior
    .filter((r): r is RepRow & Scored => typeof r.ethos_index === "number" && r.mode !== "boss")
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  const takes = [...scored, { ethos_index: take.ethosIndex, created_at: now.toISOString() }];
  if (takes.length < PLATEAU_TAKES + 1) return null;
  const last = takes.length - PLATEAU_TAKES;
  for (let i = last; i < takes.length; i++) {
    const line = yourLine(takes.slice(0, i));
    if (line === null || takes[i].ethos_index >= line) return null;
  }

  /* What moved, across the five: the first of them against this one. */
  const first = scored[last];
  const fillersDown = Math.round(perMinute(first) - take.fillersPerMin);
  if (fillersDown >= 1) return { sentence: `Ums and likes, down ${fillersDown} a minute over your last ${PLATEAU_TAKES}.`, cue: null };
  const pausesUp = between(take.pauses) - between(first.pauses);
  if (pausesUp >= 2) return { sentence: `Pauses between sentences, up ${pausesUp} over your last ${PLATEAU_TAKES}.`, cue: null };

  const line = yourLine(scored) as number;
  const within = Math.max(...takes.slice(last).map((t) => Math.abs(line - t.ethos_index)));
  return { sentence: `Your last ${PLATEAU_TAKES} are all within ${within} of ${line}.`, cue: PLATEAU_TACTIC };
}
