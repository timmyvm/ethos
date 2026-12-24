/**
 * The weekly boss as a fight somebody can see. Its facts are what it is made of: a
 * dot for each point its topic has. One they explained stands up as a bar, with
 * their own words beside it, and one they did not stays a dot and is named.
 *
 *  - It is beaten when every point is standing, or when it scores over their last
 *    one. A first has no last one, so it takes every point.
 *  - One number to beat, the last one's, never a row of weeks, and no clock (#486).
 *  - What was covered and what was wrong is the fact check's to say (lib/accuracy.ts)
 *    and nobody else's. With no check there are no points on the screen, and words it
 *    did not tie to a point are never put beside one.
 *
 * All of it is worked out from the recordings and none of it is stored. Pure, and it
 * reads no topic: what has to know one is handed it (Today's record is drawn with this).
 */

import { weekStart } from "./level";
import type { Word } from "./metrics";

/* ------------------------------------------------------- beaten, or not */

/** A recording, as much of it as says whether it was a boss and how it went. */
export interface BossRow {
  id: string;
  created_at: string;
  lesson_id?: string | null;
  mode?: string | null;
  stars?: number;
  ethos_index?: number | null;
  /** how much of the topic it covered, 0 to 1, as the light read of every recording has it */
  coverage?: number | null;
  /** or in its place in the row, where all of it was read */
  accuracy?: { coverage?: number | null } | null;
}

const isBoss = (r: BossRow): boolean => r.mode === "boss" || (r.lesson_id ?? "").startsWith("boss:");
/** The share of its points it covered, nought to one, and null where nobody checked. It is kept to two places, and only all of them comes to one. */
export const coverageOf = (r: Pick<BossRow, "coverage" | "accuracy">): number | null => r.coverage ?? r.accuracy?.coverage ?? null;

/** Beaten: all of its points, or a number over the last one's. With no number the week is not taken, so nothing is. */
export function bossBeaten(p: { index: number | null; stars: number; /** the last one's number: null on a first, undefined where nobody knows */ last: number | null | undefined; /** every point was covered */ all?: boolean }): boolean {
  if (p.index === null || p.stars < 1) return false;
  return !!p.all || (typeof p.last === "number" && p.index > p.last);
}

/**
 * The number of the last boss before this one, whenever it was, from every
 * recording there is (past the newest 90 a boss read as none, and the next one as
 * a first). Null when there was no earlier boss at all. Undefined when that is not
 * known, or none of them scored: not a first, and nothing to beat.
 */
export function lastBossIndex(before: readonly BossRow[] | null | undefined, takeId?: string | null): number | null | undefined {
  if (!before) return undefined;
  let last: { at: number; index: number } | null = null;
  let unscored = false;
  for (const r of before) {
    if (!isBoss(r) || (takeId && r.id === takeId)) continue;
    if (typeof r.ethos_index !== "number") { unscored = true; continue; }
    const at = Date.parse(r.created_at);
    if (!last || at > last.at) last = { at, index: r.ethos_index };
  }
  return last ? last.index : unscored ? undefined : null;
}

/** Every boss they have beaten, by its recording: each held against the one before it. Its groove is cut in gold (lib/life.ts). */
export function beatenBosses(rows: readonly BossRow[]): Set<string> {
  const won = new Set<string>();
  let last: number | null = null;
  for (const r of rows.filter(isBoss).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))) {
    if (typeof r.ethos_index !== "number") continue;
    if (bossBeaten({ index: r.ethos_index, stars: r.stars ?? 1, last, all: coverageOf(r) === 1 })) won.add(r.id);
    last = r.ethos_index;
  }
  return won;
}

/** This week's was beaten: what its key in Games says until Monday. Somebody on Premium can have more than one go at it. */
export function beatenThisWeek(rows: readonly BossRow[], now: Date = new Date()): boolean {
  const monday = weekStart(now);
  const next = new Date(monday);
  next.setDate(next.getDate() + 7);
  const won = beatenBosses(rows);
  return rows.some((r) => won.has(r.id) && Date.parse(r.created_at) >= monday.getTime() && Date.parse(r.created_at) < next.getTime());
}

/* ------------------------------------------------------------ the points */

/** A stretch of the recording, in seconds. */
export interface Span { from: number; until: number }

export interface Point {
  /** what there was to say, as the reading had it */
  truth: string;
  covered: boolean;
  /** their own words that covered it, where the check tied some to it */
  said: string | null;
  /** when they said them, where the words have their times */
  at: Span | null;
}

/** Something they said that the topic says otherwise. */
export interface Wrong {
  quote: string;
  why: string;
  /** they said they were not sure of it, so it cost less */
  hedged: boolean;
  at: Span | null;
}

export interface Fight {
  points: Point[];
  covered: number;
  of: number;
  wrong: Wrong[];
}

/** The fact check, as much of it as this reads. One from before a claim said which point it is about has no `point`. */
export interface Checked {
  covered: readonly number[];
  claims: readonly { quote: string; verdict: string; hedged: boolean; why: string; point?: number | null }[];
}

const letters = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** When a run of their words was said. Whole words only, however either side spells or stops them; null where the timed words do not have it. */
export function spanOf(quote: string, words: readonly Word[] | null | undefined): Span | null {
  const want = letters(quote);
  if (!want || !words?.length) return null;
  const said = words.map((w) => letters(w.word));
  for (let i = 0; i < said.length; i++) {
    if (!said[i] || !want.startsWith(said[i])) continue;
    let run = "";
    for (let k = i; k < said.length && want.startsWith(run + said[k]); k++) {
      run += said[k];
      if (run === want) return { from: words[i].start, until: words[k].end };
    }
  }
  return null;
}

/** What the fact check made of it, point by point in the order the reading had them, and what was wrong. */
export function fightOf(p: { checked: Checked; truth: readonly string[]; words?: readonly Word[] | null }): Fight {
  const { checked, truth, words } = p;
  const claims = checked.claims.map((c) => ({ ...c, at: spanOf(c.quote, words) }));
  const points = truth.map((t, i): Point => {
    const covered = checked.covered.includes(i);
    const by = covered ? claims.find((c) => c.verdict === "supported" && c.point === i) : undefined;
    return { truth: t, covered, said: by?.quote ?? null, at: by?.at ?? null };
  });
  const wrong = claims.filter((c) => c.verdict === "contradicted").map(({ quote, why, hedged, at }) => ({ quote, why, hedged, at }));
  return { points, covered: points.filter((x) => x.covered).length, of: points.length, wrong };
}

/** As much of a quote as is read at a glance, two lines on most phones, cut between two words. */
export function brief(quote: string, room = 68): string {
  const q = quote.trim().replace(/\s+/g, " ");
  if (q.length <= room) return q;
  const cut = q.lastIndexOf(" ", room);
  return `${q.slice(0, cut > 0 ? cut : room).replace(/[\s,.;:]+$/, "")}…`;
}

/* ------------------------------------------------------------- its words */

/** What this week's says once it is beaten, until Monday: on its key in Games and over its topic. */
export const BOSS_BEATEN_LINE = "Beaten this week";

const things = (n: number) => `${n === 1 ? "one" : n} thing${n === 1 ? "" : "s"}`;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Over the points: how many there are, how many are standing as he goes (`up`), and what it came to once he is through. */
export function pointsHead({ covered, of }: Pick<Fight, "covered" | "of">, up?: number): string {
  if (up !== undefined) return up ? `${up} of ${of} points` : `${of} points to cover`;
  return covered === of ? `All ${of} points` : covered ? `${covered} of ${of} points` : `None of the ${of} points`;
}

/** What he says about what was wrong, where something was. What it was, and whether they had been sure of it, is under him. */
export const wrongSay = (n: number): string => `**${cap(things(n))}** you said ${n === 1 ? "was" : "were"} wrong.`;
/**
 * What a wrong fact takes off the 100 that is Accuracy (lib/accuracy.ts). Less for one the
 * speaker flagged as uncertain: saying "I think" when you are wrong is a smaller failure of
 * credibility than asserting it.
 */
export const WRONG_TAKES = { sure: 18, unsure: 6 } as const;
/** Beside one they were not sure of, wherever it is shown. */
export const UNSURE = `You said you weren’t sure, so it took ${WRONG_TAKES.unsure} off your accuracy, not ${WRONG_TAKES.sure}.`;

/** The fact check in one line, over all it said (components/AccuracyCard.tsx). */
export function checkedLine({ covered, of, wrong }: { covered: number; of: number; wrong: readonly Pick<Wrong, "hedged">[] }): string {
  const n = wrong.length;
  const unsure = wrong.filter((w) => w.hedged).length;
  const head = `${covered} of ${of} points covered.`;
  if (!n) return `${head} Nothing you said was wrong`;
  const was = `${head} ${cap(things(n))} wrong`;
  return unsure === n ? `${was}, and you said you weren’t sure` : unsure ? `${was}, and you said you weren’t sure of ${unsure === 1 ? "one" : unsure}` : was;
}

/** Under the number: what it was held against, and what came of it. */
export function bossUnder(p: { index: number; last: number | null | undefined; beaten: boolean; /** every point was covered */ all?: boolean; /** a new best number, and the one it passed */ best?: { past: number | null } | null }): { under: string | null; more: string | null } {
  const { index, last, beaten, best } = p;
  const by = typeof last === "number" ? index - last : null;
  const topped = best ? `Your best yet${best.past ? `, past ${best.past}` : ""}` : null;
  if (beaten) return { under: "Boss beaten", more: topped ?? (by !== null && by > 0 ? `${p.all ? `Every point, and ${by}` : by} over your last` : "Every point covered") };
  if (topped) return { under: topped, more: null };
  if (by === null) return last === null ? { under: "Your first weekly boss", more: `The next one has ${index} to beat` } : { under: null, more: null };
  return { under: by < 0 ? `${-by} short of your last boss` : by ? `${by} over your last boss` : "Right on your last boss", more: null };
}

/** As its groove goes on the record: a beaten one is cut in gold, and the first says why. `n` is how many there are with it. */
export function goldNote(n: number): { title: string; line: string } {
  return { title: "That one’s gold", line: n < 2 ? "A boss you beat is cut in gold. That’s your first." : `${n} bosses beaten, ${n === 2 ? "both" : "all"} of them gold.` };
}
