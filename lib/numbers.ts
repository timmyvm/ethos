/**
 * What made a score, as rows (components/result/Rows.tsx): the five things that are
 * counted, and the four the coach judges.
 *
 * The ones to work on stand first, then Okay, then Strong, because the one line somebody
 * should do something about is the one they would miss. Shut, a row is its name, its number,
 * and one word for how it went. Two people in a test asked whether a high number meant good
 * or bad, and the word is the answer. A mark says that it is out of 100: "64" under "4" read
 * as sixty four of something. Open, it says first what it is, in words nobody has to have been
 * on a course for; then what was heard; then one thing to do about it; and last how much of the
 * score it was. Those nine add up to it.
 */

import { BAND_WORD, bandOf, dimensionRows, everyLine, listWords, outsidePace, PACE_ZONE, type Band, type DimensionRow, type JudgedKey } from "./dimension-rows";
import type { Tier1Scores, Tier2Anchors } from "./index-score";
import { skillOf } from "./life";
import type { RepMetrics } from "./metrics";
import { filledWords, heldPauses, landedPause, missedWords, sharedMiss, type MarkedPause } from "./pause-mark";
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

/** What each of the nine is, once, for whoever has never been on a course: on You, here, and in Help. Each says what is really counted, or what the coach is really asked (lib/coach.ts). */
export const WHAT_IT_IS: Record<TraitId | JudgedKey, string> = {
  fillers: "Ums, uhs and likes",
  pause: "A breath after a full sentence",
  repairs: "Sentences started twice",
  pace: "How fast you talk",
  range: "How many different words you use",
  structure: "A point, a reason and an ending",
  credibility: "Giving them a reason to believe you",
  engagement: "Would they stay to the end?",
  confidence: "As sure at the end as at the start",
};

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

/** how many of what was started twice are quoted before the rest are only counted */
const QUOTED = 3;
const quoted = (all: readonly string[]): string => { const some = all.slice(0, QUOTED).map((w) => `“${w}”`), rest = all.length - some.length; return rest ? `${some.join(", ")} and ${rest} more` : listWords(some); };

function whyOf(key: TraitId, m: RepMetrics, trend: string | null, again: readonly string[] = []): Pick<NumberRow, "value" | "why" | "how"> {
  if (key === "fillers") {
    const n = m.fillerCount;
    if (!n) return { value: "0", why: trend ?? `Not one in ${secondsOf(m)} seconds` };
    const often = everyLine(n, m.durationS);
    const { said, word } = mostly(m);
    /* against their own first week is worth more than what anybody's "um" does, and there is room for one of them */
    return { value: String(n), why: [trend?.replace(/\.$/, "") ?? (often ? cap(often) : null), said].filter(Boolean).join(". "), how: word && !trend ? fillerWhy(word) : null };
  }
  if (key === "repairs") {
    const n = m.repairCount ?? 0;
    const how = "Finish the sentence, then say the better one";
    if (m.repairsAtLeast) return { value: "3+", why: "At least 3 a minute. Each is a sentence you started twice", how };
    return { value: String(n), why: !n ? "You finished every sentence you started" : `You started ${n === 1 ? "a sentence" : `${n} sentences`} twice${again.length === n ? `: ${quoted(again)}` : ""}`, how: n ? how : null };
  }
  if (key === "pause") {
    const held = heldPauses(m) as (MarkedPause & { len: number })[];
    const good = held.filter(landedPause);
    const missed = held.length - good.length;
    if (!held.length) return { value: "0", why: "Nothing longer than a breath" };
    const why = sharedMiss(held);
    const filled = held.filter((p) => p.verdict === "filled").length;
    const longest = Math.max(...(good.length ? good : held).map((p) => p.len)).toFixed(1);
    /* what the ones that missed did, where they all did the same: they are the hollow ones in the words */
    const which = good.length ? `The other ${missed === 1 ? "one" : missed}` : missed === 1 ? "It" : missed === 2 ? "Both" : `All ${missed}`;
    const alike = missed > 0 && why !== null && why !== "between";
    const rest = alike ? `${which} ${missedWords(why, missed)}` : `The longest was ${longest} seconds`;
    const n = held.length;
    const lead = !missed ? `${n === 1 ? "It" : n === 2 ? "Both" : `All ${n}`} came after a full sentence` : good.length ? `${good.length} of ${n} came after a full sentence` : alike ? null : "None came after a full sentence";
    return { value: `${good.length} of ${n}`, why: [lead, rest, filled && why !== "um" && why !== "sound" ? `${filled} ${filledWords(held, filled)}` : null].filter(Boolean).join(". ") };
  }
  if (key === "pace") {
    const off = outsidePace(m.wpm), w = Math.round(m.wpm);
    return { value: String(w), why: off ? `${w} words a minute is ${off}` : `${w} words a minute. ${PACE_ZONE.lo} to ${PACE_ZONE.hi} is easy to follow` };
  }
  const pct = Math.round((m.substance?.distinctRatio ?? 0) * 100);
  return { value: pct ? `${pct}%` : "—", why: pct ? `${pct} of every 100 words you said were new ones` : "There’s no count of this one" };
}

/** One too short to score says what was counted and nothing about it: a few words show nobody's pace, and prove no habit. */
function onlyCounted(key: TraitId, m: RepMetrics): Pick<NumberRow, "value" | "why"> {
  const { value, why } = whyOf(key, m, null);
  if (key === "fillers") return { value, why: (m.fillerCount ? mostly(m).said : null) ?? `In ${secondsOf(m)} seconds` };
  if (key === "repairs") return { value, why: "Sentences started twice" };
  if (key === "pace") return { value, why: `${value} words a minute` };
  return { value, why };
}

/** The five that are counted. A row from before restarts were scored on their own has no row for them, rather than a made-up one. */
export function skillRows(p: { metrics: RepMetrics; tier1: Tier1Scores; scored: boolean; /** lib/dimension-rows.ts fillerTrend: against their first week */ trend?: string | null; /** the words each restart was said twice in (lib/result-words.ts restartsSaid): they are the ones marked in what they said */ again?: readonly string[] }): NumberRow[] {
  const scores = new Map(dimensionRows(p.tier1, null).map((r) => [r.key as string, r.score]));
  return ORDER.flatMap((key) => {
    const score = scores.get(key);
    if (key === "repairs" && score === undefined) return [];
    const { name, hue } = skillOf(key);
    const band = score === undefined ? null : bandOf(score);
    return [{ key, name, ...(p.scored ? whyOf(key, p.metrics, key === "fillers" ? (p.trend ?? null) : null, p.again) : onlyCounted(key, p.metrics)), ink: hue, went: p.scored && score !== undefined && band ? { word: BAND_WORD[band], score, band } : null }];
  });
}

/** "2 phrases like “maybe” or “I guess”, no sentence restarts": what steadiness was counted from, after the moment it is about. */
function counted(anchors: Tier2Anchors, restarts: number): string {
  const n = anchors.hedgeCount;
  return `${n > 0 ? `${n}\u00a0${n === 1 ? "phrase" : "phrases"}` : "No phrases"} like “maybe” or “I guess”, ${restarts > 0 ? `${restarts}\u00a0${restarts === 1 ? "sentence" : "sentences"} started twice` : "no sentence started twice"}.`;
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

/* --------------------------------------------------------- as they fold */

export interface FoldedRow {
  key: TraitId | JudgedKey;
  name: string;
  /** what was counted, or, where it is judged, its mark */
  count: string;
  /** it is a mark, and out of 100 */
  mark: boolean;
  /** the skill's own colour, on the ones to work on and on no other */
  ink: Ink;
  /** how it went; null where nothing is claimed about it */
  band: Band | null;
  /** what it is, in one plain line */
  what: string;
  why: string;
  how: string | null;
  /** something else that is true of it on this one alone */
  also: string | null;
  /** how much of the score it was: null where there is no score, or where the nine do not add up to it */
  worth: number | null;
}

const SMALL = new Set("a an and as at be by for from in into it of on or so than that the then this to with you your".split(" "));
const words = (s: string) => new Set(s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w && !SMALL.has(w)));
/** Whether two pieces of advice are the same one, said in nearly the same words. */
export function sameAdvice(a: string, b: string): boolean {
  const [x, y] = [words(a), words(b)];
  if (!x.size || !y.size) return false;
  const both = [...x].filter((w) => y.has(w)).length;
  return both / Math.min(x.size, y.size) >= 0.7;
}

const FIRST: readonly (Band | null)[] = ["work", "okay", "strong", null];

/** What each of the nine was of a score, by its key. Null where they do not add up to it: an old one may have been made of other parts. */
function parts(tier1: Tier1Scores, coach: Parameters<typeof coachRows>[0]["dimensions"] | null | undefined, score: number | null | undefined): Map<DimensionRow["key"], number> | null {
  if (typeof score !== "number" || !coach) return null;
  const rows = dimensionRows(tier1, coach);
  return rows.reduce((n, r) => n + r.points, 0) === score ? new Map(rows.map((r) => [r.key, r.points])) : null;
}

/** All of them, the ones to work on first. A piece of advice is given once on the page, by the first row that has it. */
export function foldedRows(p: { metrics: RepMetrics; tier1: Tier1Scores; scored: boolean; trend?: string | null; again?: readonly string[]; coach?: Parameters<typeof coachRows>[0]["dimensions"] | null; anchors: Tier2Anchors; /** how much of a jump is the new way pauses are scored (lib/pause-rules.ts): it is about that row, and is said in it */ rules?: string | null; /** what they make together */ score?: number | null }): FoldedRow[] {
  const made = p.scored ? parts(p.tier1, p.coach, p.score) : null;
  const fold = (r: NumberRow, mark: boolean): FoldedRow => {
    const band = r.went?.band ?? null;
    return { key: r.key, name: r.name, count: r.value, mark, ink: band === "work" ? r.ink : "ink", band, what: WHAT_IT_IS[r.key], why: r.why, how: r.how ?? null, also: r.key === "pause" ? (p.rules ?? null) : null, worth: made?.get(r.key) ?? null };
  };
  const all = [...skillRows(p).map((r) => fold(r, false)), ...(p.scored && p.coach ? coachRows({ dimensions: p.coach, tier1: p.tier1, anchors: p.anchors, metrics: p.metrics }).map((r) => fold(r, true)) : [])];
  const given: string[] = [];
  return FIRST.flatMap((band) => all.filter((r) => r.band === band)).map((r) => {
    if (!r.how) return r;
    if (given.some((g) => sameAdvice(g, r.how!))) return { ...r, how: null };
    given.push(r.how);
    return r;
  });
}
