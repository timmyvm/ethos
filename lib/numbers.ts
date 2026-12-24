/**
 * Every number a recording has, as rows to read (components/result/Numbers.tsx):
 * the five things that are counted, each with what was counted, one line on what
 * is worth knowing about it, and how it went; then the four the coach judges,
 * each with the moment it is about.
 *
 * The big figure is what was counted. The score out of 100 beside its word is
 * what that comes to in the Ethos number (lib/dimension-rows.ts): two people in a
 * test asked whether a high number meant good or bad, and the word is the answer.
 */

import { BAND_WORD, bandOf, dimensionRows, everyLine, listWords, outsidePace, PACE_ZONE, type Band, type JudgedKey } from "./dimension-rows";
import type { Tier1Scores, Tier2Anchors } from "./index-score";
import { heldPauses } from "./heard";
import { skillOf } from "./life";
import { starGoals, type RepMetrics } from "./metrics";
import { filledWords, landedPause, missedWords, sharedMiss, type MarkedPause } from "./pause-mark";
import { fillerWhy } from "./thesaurus";
import type { TraitId } from "@/content/traits";
import type { Ink } from "./score-view";

export interface NumberRow {
  key: TraitId | JudgedKey;
  name: string;
  value: string;
  why: string;
  /** what to do about it, where somebody has said */
  how?: string | null;
  ink: Ink;
  /** null on a recording that was not scored: the count stands alone and claims nothing */
  went: { word: string; score: number; band: Band } | null;
}

/** slips first, because the stars are counted from them */
const ORDER: readonly TraitId[] = ["fillers", "repairs", "pause", "pace", "range"];

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const secondsOf = (m: Pick<RepMetrics, "durationS">) => Math.round(m.durationS);

/** The word that was most of them, how many it was ("3 were “um”"), and what that one does to a sentence. */
function mostly(m: RepMetrics): { said: string | null; word: string | null } {
  const list = m.fillers ?? [];
  if (!list.length) return { said: m.topFiller ? `Most were “${m.topFiller}”` : null, word: m.topFiller ?? null };
  const counts = new Map<string, number>();
  for (const f of list) counts.set(f.word, (counts.get(f.word) ?? 0) + 1);
  const [word, n] = [...counts].reduce((a, b) => (b[1] > a[1] ? b : a));
  if (counts.size === 1) return { said: n === 1 ? `It was “${word}”` : `Every one was “${word}”`, word };
  return n === 1 ? { said: `All different: ${listWords([...counts.keys()].slice(0, 3).map((w) => `“${w}”`))}`, word: null } : { said: `${n} were “${word}”`, word };
}

function whyOf(key: TraitId, m: RepMetrics, trend: string | null): Pick<NumberRow, "value" | "why" | "how"> {
  if (key === "fillers") {
    const n = m.fillerCount;
    if (!n) return { value: "0", why: trend ?? `Not one in ${secondsOf(m)} seconds` };
    const often = everyLine(n, m.durationS);
    const { said, word } = mostly(m);
    /* against their own first week is worth more than what anybody's "um" does, and there is room for one of them */
    return { value: String(n), why: [said, trend?.replace(/\.$/, "") ?? (often ? cap(often) : null)].filter(Boolean).join(". "), how: word && !trend ? fillerWhy(word) : null };
  }
  if (key === "repairs") {
    const n = m.repairCount ?? 0;
    const how = "Finish the sentence, then say the better one";
    if (m.repairsAtLeast) return { value: "3+", why: `A minute, at least. ${how}` };
    return { value: String(n), why: n ? how : "You finished every sentence you started" };
  }
  if (key === "pause") {
    const held = heldPauses(m) as (MarkedPause & { len: number })[];
    const good = held.filter(landedPause);
    const missed = held.length - good.length;
    const short = (m.unvoicedHesitations ?? 0) >= 3 ? `${m.unvoicedHesitations} short gaps as well` : null;
    if (!held.length) return { value: "0", why: ["Nothing longer than a breath", short].filter(Boolean).join(". ") };
    const why = sharedMiss(held);
    const filled = held.filter((p) => p.verdict === "filled").length;
    const longest = Math.max(...(good.length ? good : held).map((p) => p.len)).toFixed(1);
    /* what the ones that missed did, where they all did the same: they are the hollow ones in the words */
    const which = good.length ? `The other ${missed === 1 ? "one" : missed}` : missed === 1 ? "It" : missed === 2 ? "Both" : `All ${missed}`;
    const rest = missed && why && why !== "between" ? `${which} ${missedWords(why, missed)}` : `The longest was ${longest} seconds`;
    return { value: `${good.length} of ${held.length}`, why: ["Came after a full sentence", rest, filled && why !== "um" && why !== "sound" ? `${filled} ${filledWords(held, filled)}` : null, short].filter(Boolean).join(". ") };
  }
  if (key === "pace") {
    const off = outsidePace(m.wpm);
    return { value: String(Math.round(m.wpm)), why: off ? `Words a minute, ${off}` : `Words a minute. ${PACE_ZONE.lo} to ${PACE_ZONE.hi} is easy to follow` };
  }
  const pct = Math.round((m.substance?.distinctRatio ?? 0) * 100);
  return { value: pct ? `${pct}%` : "—", why: "Different words, out of all you said" };
}

/** One too short to score says what was counted and nothing about it: a few words show nobody's pace, and prove no habit. */
function onlyCounted(key: TraitId, m: RepMetrics): Pick<NumberRow, "value" | "why"> {
  const { value, why } = whyOf(key, m, null);
  if (key === "fillers") return { value, why: (m.fillerCount ? mostly(m).said : null) ?? `In ${secondsOf(m)} seconds` };
  if (key === "repairs") return { value, why: "Sentences started twice" };
  return { value, why: key === "pace" ? "Words a minute" : why };
}

/** The five that are counted. A row from before restarts were scored on their own has no row for them, rather than a made-up one. */
export function skillRows(p: { metrics: RepMetrics; tier1: Tier1Scores; scored: boolean; /** lib/dimension-rows.ts fillerTrend: against their first week */ trend?: string | null }): NumberRow[] {
  const scores = new Map(dimensionRows(p.tier1, null).map((r) => [r.key as string, r.score]));
  return ORDER.flatMap((key) => {
    const score = scores.get(key);
    if (key === "repairs" && score === undefined) return [];
    const { name, hue } = skillOf(key);
    const band = score === undefined ? null : bandOf(score);
    return [{ key, name, ...(p.scored ? whyOf(key, p.metrics, key === "fillers" ? (p.trend ?? null) : null) : onlyCounted(key, p.metrics)), ink: hue, went: p.scored && score !== undefined && band ? { word: BAND_WORD[band], score, band } : null }];
  });
}

/** "2 phrases like “maybe” or “I guess”, no sentence restarts": what steadiness was counted from, after the moment it is about. */
function counted(anchors: Tier2Anchors, restarts: number): string {
  const n = anchors.hedgeCount;
  return `${n > 0 ? `${n}\u00a0${n === 1 ? "phrase" : "phrases"}` : "No phrases"} like “maybe” or “I guess”, ${restarts > 0 ? `${restarts}\u00a0sentence ${restarts === 1 ? "restart" : "restarts"}` : "no sentence restarts"}.`;
}

/** Another sentence after one of the coach's, which is often only their words in quotes. */
const then = (first: string, next: string) => `${first.trim()}${/[.!?…]["”’']?$/.test(first.trim()) ? "" : "."} ${next}`;

/** The four the coach judges, each with the moment it is about and what would move it. */
export function coachRows(p: { dimensions: Record<JudgedKey, { score: number; citedMoment: string; improve: string }>; tier1: Tier1Scores; anchors: Tier2Anchors; metrics: RepMetrics }): NumberRow[] {
  /* the restarts row's own count where there is one, so two rows never disagree about it */
  const restarts = typeof p.tier1.repairs === "number" && !p.metrics.repairsAtLeast ? (p.metrics.repairCount ?? 0) : p.anchors.restartCount;
  return dimensionRows({} as Tier1Scores, p.dimensions).map((r) => {
    const d = p.dimensions[r.key as JudgedKey];
    return { key: r.key as JudgedKey, name: r.name, value: String(r.score), why: r.key === "confidence" ? then(d.citedMoment, counted(p.anchors, restarts)) : d.citedMoment, how: d.improve, ink: "ink" as const, went: { word: BAND_WORD[r.band], score: r.score, band: r.band } };
  });
}

/** What the third star asked of this one, under the rows it is counted from. */
export function slipsLine(durationS: number): string {
  const under = /(\d+)/.exec(starGoals(durationS)[2])?.[1];
  return `Fillers and restarts are slips. ${under ? `Under ${under} of them` : "None at all"} is the third star.`;
}
