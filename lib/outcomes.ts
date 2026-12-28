/**
 * Outcome logging (#540, docs/growth/casinos.md "measure first"): every
 * scored take gets one class, the one its results led with, and the
 * founder's /active reads how often each class came back the next day.
 * It is the measure behind #532 to #539: whether a close finish, a first
 * or a comeback brings people back more than a plain take under the line,
 * and the extinction curve the plateau line (#538) is meant to lengthen.
 *
 * The classes, in the results' own order (a best outranks a comeback,
 * which outranks a first, #535 and #538):
 *   record    a new best Ethos score
 *   comeback  the first take after a day without one
 *   first     a week-one first (lib/firsts.ts), as far as a stored row can say
 *   over      over your line (#532)
 *   close     a close finish: a star one or two slips away, or under the line by less than 10 (#533)
 *   under     the rest
 * A first recording ever has no line and no class, and the weekly boss
 * is measured against its own week, so it has none either.
 *
 * Pure: the route reads only each take's numbers (app/api/active/route.ts),
 * never its words or audio.
 */

import type { RepRow } from "./client-data";
import { firstOf } from "./firsts";
import { closeGoals, isCloseGoal } from "./metrics";
import { yourLine } from "./your-line";

export type Outcome = "record" | "comeback" | "first" | "over" | "close" | "under";

/** The order the page lists them in: the results'. */
export const OUTCOMES: readonly Outcome[] = ["record", "comeback", "first", "over", "close", "under"];

export const OUTCOME_NAMES: Record<Outcome, string> = {
  record: "Best yet",
  comeback: "Comeback",
  first: "A first",
  over: "Over the line",
  close: "Close finish",
  under: "Under the line",
};

/** A take as the route reads it: its numbers and when. */
export interface OutcomeTake {
  created_at: string;
  ethos_index: number | null;
  stars: number;
  mode?: string | null;
  duration_s: number;
  filler_count: number;
  fillers?: { word: string; t: number }[] | null;
  pauses?: { t: number; len: number; kind: string }[] | null;
  /** dimensions->anchors: the restarts a slip count needs; null when not stored. */
  anchors?: { restartCount: number } | null;
}

const asRow = (t: OutcomeTake) =>
  ({
    ...t,
    fillers: t.fillers ?? [],
    pauses: t.pauses ?? [],
    dimensions: t.anchors ? { tier1: null, anchors: t.anchors, tier2: null } : null,
  }) as unknown as RepRow;

/**
 * One take's class against the takes before it (one person's, any order),
 * days read by `dayOf` on that person's calendar. Null for a take with no
 * score, the boss, and a first recording.
 */
export function outcomeOf(prior: readonly OutcomeTake[], take: OutcomeTake, dayOf: (iso: string) => string): Outcome | null {
  if (take.ethos_index === null || take.mode === "boss") return null;
  const scored = prior.filter((p) => p.ethos_index !== null && p.mode !== "boss");
  if (scored.length === 0) return null;

  const best = Math.max(...scored.map((p) => p.ethos_index as number));
  if (take.ethos_index > best) return "record";

  const day = dayOf(take.created_at);
  const spoke = new Set(prior.map((p) => dayOf(p.created_at)));
  if (!spoke.has(day) && !spoke.has(dayBefore(day)) && [...spoke].some((d) => d < day)) return "comeback";

  const restarts = take.anchors?.restartCount ?? 0;
  const first = firstOf(prior.map(asRow), {
    durationS: take.duration_s,
    fillerCount: take.filler_count,
    repairCount: restarts,
    fillersPerMin: take.duration_s > 0 ? (take.filler_count / take.duration_s) * 60 : 0,
    fillers: take.fillers ?? [],
    /* A stored pause keeps no verdict (#422), so a stored take is never a "landed" first. */
    pauses: take.pauses ?? [],
    ethosIndex: take.ethos_index,
    scorable: true,
  });
  if (first) return "first";

  const line = yourLine(scored.map((p) => ({ ...p, mode: p.mode ?? undefined })));
  if (line !== null && take.ethos_index > line) return "over";
  const nearLine = line !== null && line - take.ethos_index < 10;
  const nearStar = closeGoals({ slips: take.filler_count + restarts, durationS: take.duration_s, stars: take.stars }).some(isCloseGoal);
  return nearLine || nearStar ? "close" : "under";
}

function dayBefore(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d - 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}

function dayAfter(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}

export interface OutcomeReturn {
  outcome: Outcome;
  /** Takes of this class whose next day is over. */
  takes: number;
  /** Of those, followed by a recording on the next day. */
  back: number;
}

/**
 * Next-day return by class, over each person's takes. A take counts only
 * once its next day has ended on that person's calendar (`today`): a take
 * from last night is not yet a no.
 */
export function outcomeReturns(
  people: readonly { takes: readonly OutcomeTake[]; dayOf: (iso: string) => string; today: string }[]
): OutcomeReturn[] {
  const tally = new Map<Outcome, { takes: number; back: number }>(OUTCOMES.map((o) => [o, { takes: 0, back: 0 }]));
  for (const p of people) {
    const takes = [...p.takes].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
    const spoke = new Set(takes.map((t) => p.dayOf(t.created_at)));
    takes.forEach((take, i) => {
      const next = dayAfter(p.dayOf(take.created_at));
      if (next >= p.today) return;
      const outcome = outcomeOf(takes.slice(0, i), take, p.dayOf);
      if (!outcome) return;
      const row = tally.get(outcome)!;
      row.takes += 1;
      if (spoke.has(next)) row.back += 1;
    });
  }
  return OUTCOMES.map((outcome) => ({ outcome, ...tally.get(outcome)! }));
}
