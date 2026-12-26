/**
 * The skill that got better in one recording, by its own number (components/result/Score.tsx):
 * "Fewer ums and likes, 6.1 to 3.8 a minute". What it was is the last recording that measured
 * it, and it is said only where this one is better than that one AND better than their usual,
 * the middle of the last seven, each by as much as counts for a change (lib/trait-sheet.ts).
 * One at the most: the one that got furthest. Where nothing did, nothing is said here, and a
 * plain fact stands in its place.
 *
 * It took the place of a skill's level, which is counted and never lost: so it went up, and was
 * praised, on a day when the skill itself had gone from 80 to 62.
 */

import type { RepNumbers } from "./client-data";
import type { RepMetrics } from "./metrics";
import { heldPauseMarks } from "./pause-mark";
import type { SubstanceRow } from "./rep-substance";
import { RESTART_RULES, restartRulesOf } from "./restarts";
import { FIVE, JUDGED, isCounted, printed, readingOf, sinceDayOne, type SkillKey } from "./trait-sheet";
import { measured } from "./trait-readings";

export interface Better { key: SkillKey; title: string; line: string }

/** What got better, said so that nobody has to know which way is the good one. */
const SAYS: Record<SkillKey, readonly [title: string, unit: string, which?: string]> = {
  fillers: ["Fewer ums and likes", " a minute"],
  /* it is the only place some of them ever meet the word, so it says there what a clean one is */
  pause: ["More clean pauses", " a minute", "after a full sentence, "],
  repairs: ["Fewer restarts", " a minute"],
  pace: ["Easier to follow", " words a minute"],
  range: ["More different words", ""],
  structure: ["Clearer", " out of 100"],
  credibility: ["Easier to believe", " out of 100"],
  engagement: ["Harder to ignore", " out of 100"],
  confidence: ["Steadier", " out of 100"],
};
/** their usual at a skill: the middle one of so many */
const USUAL_OF = 7;

/** This one's own numbers, as the phone has them before it is stored. */
export interface Now { metrics: Pick<RepMetrics, "durationS" | "fillerCount" | "repairCount" | "wpm" | "pauses" | "substance">; judged?: Partial<Record<(typeof JUDGED)[number], { score: number }>> | null }
export function readingNow(key: SkillKey, { metrics: m, judged }: Now): number | null {
  if (!isCounted(key)) return judged?.[key]?.score ?? null;
  if (!(m.durationS > 0)) return null;
  const aMinute = (n: number) => (n * 60) / m.durationS;
  return { fillers: () => aMinute(m.fillerCount), repairs: () => aMinute(m.repairCount ?? 0), pause: () => aMinute(heldPauseMarks(m.pauses ?? []).landed), pace: () => m.wpm, range: () => (m.substance ? m.substance.distinctRatio * 100 : null) }[key]();
}

const middle = (all: readonly number[]): number => { const s = [...all].sort((a, b) => a - b), i = s.length >> 1; return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2; };
/** Better by as much as counts for a change, which is the one measure of that there is: the same that says "Down from 9.2 on day 1". */
const enough = (key: SkillKey, now: number, was: number): boolean => sinceDayOne(key, now, was) !== null;
/** How far that is, as a part of what it was. So what was counted, and can be checked, goes before a mark that moved by as little. */
const far = (now: number, was: number): number => Math.abs(now - was) / Math.max(1, was);

type Row = RepNumbers & SubstanceRow & { created_at: string };
/** `before` is every recording to hand but this one, in any order. `all` is whether the four the coach judges are theirs to follow, as on You. */
export function gotBetter({ now, before, all }: { now: Now; before: readonly Row[]; all: boolean }): Better | null {
  const rows = [...before].filter(measured).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  let best: (Better & { far: number }) | null = null;
  for (const key of all ? [...FIVE, ...JUDGED] : FIVE) {
    const is = readingNow(key, now);
    if (is === null) continue;
    /* restarts are held only against ones that were counted the same way (lib/restarts.ts): a new count is nobody's progress */
    const were = (key === "repairs" ? rows.filter((r) => restartRulesOf(r.dimensions) >= RESTART_RULES) : rows).map((r) => readingOf(key, r)).filter((v): v is number => v !== null).slice(0, USUAL_OF);
    if (!were.length || !enough(key, is, were[0]) || !enough(key, is, middle(were))) continue;
    const [from, to] = [printed(key, were[0]), printed(key, is)], how = far(is, were[0]);
    if (from !== to && (!best || how > best.far)) best = { key, title: SAYS[key][0], line: `${SAYS[key][2] ?? ""}${from} to ${to}${SAYS[key][1]}`, far: how };
  }
  return best && { key: best.key, title: best.title, line: best.line };
}
