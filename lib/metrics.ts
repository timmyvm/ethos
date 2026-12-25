/**
 * Deterministic scoring engine — BUILD-PLAN.md step 1, layer 3.
 *
 * Pure functions over Whisper word-level timestamps. No LLM anywhere in
 * this file: these numbers are the product's integrity (vision.md:
 * "measure, don't flatter"). Every metric traces to a timestamp.
 */

import { sentenceEnds } from "./sentence-ends";

/** One word from Whisper verbose_json `words[]`. */
export interface Word {
  word: string;
  start: number;
  end: number;
}

/** One segment from Whisper verbose_json `segments[]` (sentence-ish). */
export interface Segment {
  start: number;
  end: number;
  text: string;
}

/** Matches BUILD-PLAN schema: fillers jsonb [{word, t}] */
export interface FillerHit {
  word: string;
  t: number;
}

/**
 * Matches BUILD-PLAN schema: pauses jsonb [{t, len, kind}]
 * - beat: 0.3–0.8s — natural rhythm, not scored
 * - pre:  ≥0.8s landing before a sentence — composed (the good silence)
 * - mid:  ≥0.8s inside a sentence — searching for words
 */
type PauseKind = "beat" | "pre" | "mid";

export interface Pause {
  t: number;
  len: number;
  kind: PauseKind;
}

export interface RepMetrics {
  durationS: number;
  wordCount: number;
  wpm: number;
  fillerCount: number;
  fillersPerMin: number;
  fillers: FillerHit[];
  fillerCounts: Record<string, number>;
  topFiller: string | null;
  /** Filled pauses only: um, uh, erm. See `FILLED_PAUSES`. */
  filledPauseCount: number;
  /**
   * Filled pauses per hundred words, which is the unit the literature
   * reports and the one that cannot be gamed by talking faster. Per
   * minute, somebody who speeds up from 120 to 160 words a minute
   * appears to drop a third of their fillers without changing anything
   * a listener would notice.
   */
  filledPer100: number;
  /**
   * Sentence restarts (#502): a phrase restarted with a different landing.
   * A listener hears one of these exactly the way they hear an "um".
   */
  repairCount: number;
  repairsPerMin: number;
  /**
   * Set only on a stored recording whose Sentence restarts score is 0:
   * the count was read back from the score (index-score.ts
   * `repairsFromScore`), and a score of 0 says 3 a minute or more, not
   * how many. Never set on a live take, which counted them.
   */
  repairsAtLeast?: boolean;
  /**
   * Mid-clause gaps short enough to be a swallowed "um" rather than a
   * deliberate silence. A diagnostic, not a score — see
   * `countUnvoicedHesitations`.
   */
  unvoicedHesitations: number;
  /**
   * Fillers + repairs. Scored SEPARATELY in the Index — they are
   * different problems with different fixes — but stars need one
   * number, and to a listener both are the same kind of stumble.
   */
  disfluenciesPerMin: number;
  pauses: Pause[];
  heldPauses: number;
  composedPauses: number; // kind === "pre"
  midSentencePauses: number; // kind === "mid"
  stars: StarCount;
  /** Was there a recording here at all — length and variety, not opinion. */
  substance: Substance;
}

export const BEAT_MIN_S = 0.3;
export const HELD_MIN_S = 0.8;

/** Single-word fillers counted verbatim. "like" is handled separately. */
const SIMPLE_FILLERS = new Set([
  "um",
  "uh",
  "erm",
  "basically",
  "actually",
  "literally",
]);

/**
 * The subset of the above that the published literature actually
 * counts, and the only one a percentile can be drawn from.
 *
 * Every population rate Ethos could find (Bortfeld 2001, Shriberg 1996,
 * Clark & Fox Tree 2002) counts filled pauses and nothing else. Placing
 * somebody against those numbers while also counting their "like"s
 * compares two different quantities and calls the difference a
 * position, and it fails worst on exactly the people Ethos serves:
 * Tagliamonte found 8 of 18 Toronto speakers aged 10 to 19 used "like"
 * more often than "and". A 17 year old would be told they are unusually
 * disfluent for saying a word their whole year level says.
 *
 * So the discourse markers stay counted, stay visible and stay
 * timestamped. They are just not what the reading is made of.
 * See `docs/percentiles.md`, Fillers.
 */
export const FILLED_PAUSES = new Set(["um", "uh", "erm"]);

/** Two-word fillers, matched on consecutive words. */
const BIGRAM_FILLERS = [
  ["you", "know"],
  ["sort", "of"],
  ["kind", "of"],
];

/** Everything counted as a filler, as it is said. The support line reads past these (lib/support-line.ts), so a word counted here is never what hides one there. */
export const FILLER_WORDS: readonly string[] = [...SIMPLE_FILLERS, "like", ...BIGRAM_FILLERS.map((b) => b.join(" "))];

/**
 * "like" disambiguation — the naive pass BUILD-PLAN asks for.
 * Skip (i.e. treat as legitimate) when it reads as comparison or verb:
 *   - preceded by a perception/comparison word: "feels like", "looks like",
 *     "something like", "just like", "much like"
 *   - followed by a noun-phrase opener: "like a", "like the", "like my"
 *   - followed by "to" (verb usage: "I'd like to")
 * Everything else counts. Accept imperfection; log for tuning.
 */
const LIKE_PREV_SKIP = new Set([
  "feel",
  "feels",
  "felt",
  "look",
  "looks",
  "looked",
  "sound",
  "sounds",
  "sounded",
  "seem",
  "seems",
  "seemed",
  "something",
  "anything",
  "nothing",
  "just",
  "much",
  "would",
  "d", // "I'd like"
]);

const LIKE_NEXT_SKIP = new Set([
  "a",
  "an",
  "the",
  "this",
  "that",
  "these",
  "those",
  "my",
  "your",
  "his",
  "her",
  "its",
  "our",
  "their",
  "to",
]);

/** Lowercase, strip punctuation and whitespace: " Hello," -> "hello" */
export function normalizeWord(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9']/g, "")
    .replace(/^'+|'+$/g, "");
}

/**
 * Does this raw word end a sentence? Whisper's word list carries no
 * punctuation, so on a real take this never fires; the pauses read
 * sentence ends from the segment text instead (`lib/sentence-ends.ts`).
 */
function endsSentence(raw: string): boolean {
  return /[.?!]["')\]]*\s*$/.test(raw);
}

/**
 * Where each filler sits in the word list: the index of its first word,
 * how many words it spans (two for "you know"), and its label. The one
 * detector: `detectFillers` counts these, and the results screen's
 * transcript marks these (components/result/Words.tsx), so
 * a word is marked a filler exactly when it was counted as one.
 */
interface FillerSpan {
  index: number;
  length: 1 | 2;
  label: string;
}

export function fillerSpans(words: { word: string }[]): FillerSpan[] {
  const norm = words.map((w) => normalizeWord(w.word));
  const spans: FillerSpan[] = [];
  const consumed = new Array(words.length).fill(false);

  // Bigrams first so "you know" doesn't fall through to single-word passes.
  for (let i = 0; i < words.length - 1; i++) {
    if (consumed[i]) continue;
    for (const [a, b] of BIGRAM_FILLERS) {
      if (norm[i] === a && norm[i + 1] === b) {
        // "kind of a" / "sort of thing" are usually hedges — still counted.
        consumed[i] = consumed[i + 1] = true;
        spans.push({ index: i, length: 2, label: `${a} ${b}` });
        break;
      }
    }
  }

  for (let i = 0; i < words.length; i++) {
    if (consumed[i]) continue;
    const w = norm[i];
    if (SIMPLE_FILLERS.has(w)) {
      spans.push({ index: i, length: 1, label: w });
      continue;
    }
    if (w === "like") {
      const prev = i > 0 ? norm[i - 1] : null;
      const next = i < words.length - 1 ? norm[i + 1] : null;
      // Sentence boundary before "like" kills the comparison reading of prev.
      const prevEnds = i > 0 && endsSentence(words[i - 1].word);
      const prevSkips = !prevEnds && prev !== null && LIKE_PREV_SKIP.has(prev);
      const nextSkips = next !== null && LIKE_NEXT_SKIP.has(next);
      if (!prevSkips && !nextSkips) spans.push({ index: i, length: 1, label: "like" });
    }
  }

  return spans.sort((a, b) => a.index - b.index);
}

export function detectFillers(words: Word[]): {
  fillers: FillerHit[];
  fillerCounts: Record<string, number>;
} {
  const fillers: FillerHit[] = [];
  const fillerCounts: Record<string, number> = {};
  for (const s of fillerSpans(words)) {
    fillers.push({ word: s.label, t: round2(words[s.index].start) });
    fillerCounts[s.label] = (fillerCounts[s.label] ?? 0) + 1;
  }
  fillers.sort((a, b) => a.t - b.t);
  return { fillers, fillerCounts };
}

/**
 * Gaps between consecutive word timestamps, classified.
 * Held pauses (≥0.8s) split into pre-sentence vs mid-sentence — this
 * classification IS the pause-bar data (BUILD-PLAN).
 *
 * "Pre" means a sentence ended before the gap, read from the full stops
 * in Whisper's segment text (`lib/sentence-ends.ts`, #476). Until then it
 * meant only that Whisper started a new segment after the gap, because
 * the word list carries no punctuation; a segment whose text cannot be
 * lined up with its words still falls back to that rule.
 */
export function detectPauses(words: Word[], segments?: Segment[]): Pause[] {
  const pauses: Pause[] = [];
  const { stops } = sentenceEnds(words, segments);

  for (let i = 0; i < words.length - 1; i++) {
    const gap = words[i + 1].start - words[i].end;
    if (gap < BEAT_MIN_S) continue;
    const t = round2(words[i].end);
    const len = round2(gap);
    if (gap < HELD_MIN_S) {
      pauses.push({ t, len, kind: "beat" });
      continue;
    }
    pauses.push({ t, len, kind: stops[i] ? "pre" : "mid" });
  }
  return pauses;
}

/**
 * A phrase run again near where it was first said.
 *
 * WHAT IT ACTUALLY COUNTS, which is wider than the name: any run-up of
 * up to four words repeated within two words of itself, whether or not
 * the ending changes. "Ease the days rest, ease the days problems" and
 * "ease the days rest, ease the days rest" both score one. There is a
 * test for that, because this docstring used to claim the narrower
 * behaviour and the difference matters to what the number can be
 * compared against: the disfluency literature reports restarts and
 * verbatim repeats separately (Bortfeld 1.94 and 1.47 per 100 words),
 * and this function returns their sum.
 *
 * This was the count until 25 December 2026, and a recording from before
 * then is still read back with it. A recording made since is counted by
 * lib/restarts.ts, which takes these and keeps the ones somebody would
 * hear: "at the end of the day" is in here, and is not a restart.
 *
 * Only near-adjacent repeats count either way. Saying the same phrase
 * again a paragraph later is a vocabulary question, and `rangeScore`
 * already owns that.
 */
const REPAIR_MAX_NGRAM = 4;
const REPAIR_MAX_GAP = 2;

export function detectRepairs(words: Word[]): number {
  return restartsIn(words.map((w) => normalizeWord(w.word)).filter(Boolean)).length;
}

/** Where each one is: the word it was first started on, and the word it was started again on. */
export function restartsIn(tokens: readonly string[]): { from: number; again: number }[] {
  const found: { from: number; again: number }[] = [];
  const claimed = new Set<number>();

  // Longest run-up first, so "ease the days" is one repair rather than
  // also counting "ease the" and "the days" nested inside it.
  for (let k = REPAIR_MAX_NGRAM; k >= 1; k--) {
    for (let i = 0; i + k <= tokens.length; i++) {
      if (claimed.has(i)) continue;
      for (let j = i + 1; j <= i + k + REPAIR_MAX_GAP && j + k <= tokens.length; j++) {
        if (claimed.has(j)) continue;
        let same = true;
        for (let n = 0; n < k; n++) {
          if (tokens[i + n] !== tokens[j + n]) {
            same = false;
            break;
          }
        }
        if (!same) continue;
        found.push({ from: i, again: j });
        for (let n = 0; n < k; n++) {
          claimed.add(i + n);
          claimed.add(j + n);
        }
        break;
      }
    }
  }
  return found;
}

/**
 * SILENT hesitation: a mid-clause gap too short to be a held pause.
 *
 * This was added on 11 Aug under a theory that turned out to be wrong —
 * that these gaps were "um"s Whisper had deleted, leaving holes. The
 * experiment refuted it: with the disfluency prompt in `transcribe.ts`,
 * Whisper recovers every filler (3/3 "um", 2/2 "uh" on a known sample).
 * Nothing is being swallowed. The gaps are real silence.
 *
 * Which makes them worth keeping for a better reason. The held-pause
 * threshold is 0.8s, so a 0.3–0.8s gap in the middle of a clause is
 * currently invisible to every dimension — and that band is exactly
 * where someone composing mid-sentence lives. It is a genuine speech
 * pattern (hesitating in silence rather than filling), and this is the
 * only place it gets counted.
 *
 * Still NOT scored: the pause dimension already judges everything over
 * 0.8s, and scoring the short band too needs a calibration nobody has
 * earned yet. Shown, so it can be calibrated against real recordings.
 */
const UNVOICED_MIN_S = 0.3;
const UNVOICED_MAX_S = 1.2;

export function countUnvoicedHesitations(pauses: Pause[]): number {
  return pauses.filter(
    (p) =>
      p.kind !== "pre" &&
      p.len >= UNVOICED_MIN_S &&
      p.len <= UNVOICED_MAX_S
  ).length;
}

/**
 * Stars (DECISIONS #504). Timothy, 18 Nov: "1 stars and 1 stars, these
 * people gonna be discouraged ... 2 star should be easy ... in every
 * game, the stars are always measured." Three goals, each one a person
 * sees under its star on the results, each measured (#10), each harder
 * than the one before it:
 *
 *   1. A real answer: 20 words or more, not one phrase on repeat
 *      (`isScorable`). Nearly every take that is spoken properly.
 *   2. Fewer slips than 11 a minute: about 70% of scored takes.
 *   3. Fewer slips than 3 a minute: about 20%.
 *
 * A slip is a filler or a restart (`fillerCount + repairCount`): to a
 * listener they are the same stumble. The rate is held as a count for
 * the take's own length (`slipLimit`), so the goal under a star is a
 * number the take can be counted against ("Under 12 slips" on a 62s
 * take), and the goal and the star can never disagree. Each star needs
 * the one before it. A take with no real answer earns none: it was
 * handed one "for showing up" until #504, which is participation (#10).
 *
 * The cut points are fitted to production's last 30 days (213 takes:
 * the old rule's 16% at three stars and 39% at two or more, beside the
 * filler rate's and the length's percentiles); DECISIONS #504 has the
 * table. Substance no longer caps a star it did not name: a scored take
 * is one goal met, and a take too thin to score meets none.
 */
export const STAR_TWO_SLIPS_PER_MIN = 11;
export const STAR_THREE_SLIPS_PER_MIN = 3;

/** 0 to 3: a take with no real answer earns none. */
export type StarCount = 0 | 1 | 2 | 3;

/**
 * The slip count a take of `durationS` must stay under to hold a rate
 * below `perMin`: for a whole number of slips, "fewer than 11 a minute"
 * over 62 seconds is "fewer than 12". Never under 1, so the goal always
 * reads as a number a take can meet ("No slips").
 */
export function slipLimit(perMin: number, durationS: number): number {
  const allowed = (perMin * Math.max(0, durationS)) / 60;
  return Math.max(1, Math.ceil(allowed - 1e-9));
}

export function starsFor(p: {
  /** Fillers plus restarts. */
  slips: number;
  durationS: number;
  substance: Substance;
}): StarCount {
  if (!isScorable(p.substance)) return 0;
  if (p.slips >= slipLimit(STAR_TWO_SLIPS_PER_MIN, p.durationS)) return 1;
  if (p.slips >= slipLimit(STAR_THREE_SLIPS_PER_MIN, p.durationS)) return 2;
  return 3;
}

/**
 * The three goals in words, one under each star, for a take this long:
 * "20+ words", "Under 12 ums, likes and restarts", "Under 4 ums, likes and restarts" at 62 seconds.
 */
export function starGoals(durationS: number): [string, string, string] {
  const under = (n: number) => (n <= 1 ? "No ums, likes or restarts" : `Under ${n} ums, likes and restarts`);
  return [
    `${MIN_WORDS_TO_SCORE}+ words`,
    under(slipLimit(STAR_TWO_SLIPS_PER_MIN, durationS)),
    under(slipLimit(STAR_THREE_SLIPS_PER_MIN, durationS)),
  ];
}

/**
 * The goals with a close finish said (#533, docs/growth/casinos.md
 * feature 3): when the next star was missed by one or two slips, its goal
 * reads "2 slips away" in place of "Under 4 slips". The near miss in its
 * one honest form: the person controlled the outcome, the gap is counted,
 * and only the very next star, only that close, ever says it, so a big
 * gap is never softened into "so close".
 */
const CLOSE_SLIPS = 2;

export function closeGoals(p: { slips: number; durationS: number; stars: number }): [string, string, string] {
  const goals = starGoals(p.durationS);
  const next = p.stars === 1 ? STAR_TWO_SLIPS_PER_MIN : p.stars === 2 ? STAR_THREE_SLIPS_PER_MIN : null;
  if (next === null) return goals;
  const away = p.slips - (slipLimit(next, p.durationS) - 1);
  if (away >= 1 && away <= CLOSE_SLIPS) goals[p.stars] = `${away} ${away === 1 ? "slip" : "slips"} away`;
  return goals;
}

/** A goal that says a close finish. */
export const isCloseGoal = (goal: string) => / away$/.test(goal);

/**
 * Substance — is there actually a recording here to score?
 *
 * Filler rate alone is a trap: say "I don't know" eight times and you
 * have zero fillers, a clean pace and three stars. That is exactly the
 * flattery DECISIONS #10 exists to prevent, and it makes every other
 * number on the screen a lie.
 *
 * Deterministic, no LLM — the same rule as every other metric here.
 */
export interface Substance {
  wordCount: number;
  /** Type-token ratio: distinct words / total words. */
  distinctRatio: number;
  /** Largest share of the recording taken up by one repeated phrase. */
  repeatShare: number;
  /**
   * How many of the words are different: the count `distinctRatio` is
   * rounded from, kept with a stored recording as `reps.distinct_words`
   * (migration 0037, DECISIONS #511) so Variety reads it without the
   * transcript. Set by `substance`; absent on a Substance built elsewhere.
   */
  distinctWords?: number;
}

const WORD_RE = /[a-z0-9']+/g;

export function substance(text: string): Substance {
  const tokens = (text.toLowerCase().match(WORD_RE) ?? []).filter(Boolean);
  const wordCount = tokens.length;
  if (wordCount === 0) {
    return { wordCount: 0, distinctRatio: 0, repeatShare: 1, distinctWords: 0 };
  }
  const distinctWords = new Set(tokens).size;
  const distinctRatio = distinctWords / wordCount;

  // How much of the recording is one phrase said over and over.
  const trigrams = new Map<string, number>();
  for (let i = 0; i + 2 < tokens.length; i++) {
    const k = `${tokens[i]} ${tokens[i + 1]} ${tokens[i + 2]}`;
    trigrams.set(k, (trigrams.get(k) ?? 0) + 1);
  }
  const topCount = Math.max(0, ...trigrams.values());
  const repeatShare =
    tokens.length > 3 ? Math.min(1, (topCount * 3) / tokens.length) : 0;

  return {
    wordCount,
    distinctRatio: Math.round(distinctRatio * 1000) / 1000,
    repeatShare: Math.round(repeatShare * 1000) / 1000,
    distinctWords,
  };
}

/** Below this there is no recording to score, only noise. */
export const MIN_WORDS_TO_SCORE = 20;

/** True when there is enough real speech for the Index to mean anything. */
export function isScorable(s: Substance): boolean {
  return s.wordCount >= MIN_WORDS_TO_SCORE && s.distinctRatio >= 0.3;
}

export function computeMetrics(
  words: Word[],
  durationS: number,
  segments?: Segment[],
  /** How many sentences were started twice, from whoever has what was said as it is written, full stops and all (lib/restarts.ts). Without it they are counted off the bare words, which takes in plenty that are not. */
  restarts?: number
): RepMetrics {
  const dur =
    durationS > 0 ? durationS : words.length ? words[words.length - 1].end : 0;
  const minutes = dur / 60;

  const { fillers, fillerCounts } = detectFillers(words);
  const pauses = detectPauses(words, segments);

  const fillerCount = fillers.length;
  const fillersPerMin = minutes > 0 ? fillerCount / minutes : 0;
  const filledPauseCount = fillers.filter((f) => FILLED_PAUSES.has(f.word)).length;
  const repairCount = restarts ?? detectRepairs(words);
  const unvoicedHesitations = countUnvoicedHesitations(pauses);
  const repairsPerMin = minutes > 0 ? repairCount / minutes : 0;
  const disfluenciesPerMin =
    minutes > 0 ? (fillerCount + repairCount) / minutes : 0;
  const topFiller =
    Object.entries(fillerCounts).sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
    )[0]?.[0] ?? null;

  const composedPauses = pauses.filter((p) => p.kind === "pre").length;
  const midSentencePauses = pauses.filter((p) => p.kind === "mid").length;

  // Star 1 is whether anything was actually said. Reading the words
  // back off the token stream keeps this in step with the transcript
  // even when no separate text is handed in.
  const sub = substance(words.map((w) => w.word).join(" "));

  return {
    durationS: round2(dur),
    wordCount: words.length,
    wpm: minutes > 0 ? Math.round(words.length / minutes) : 0,
    fillerCount,
    fillersPerMin: round2(fillersPerMin),
    fillers,
    fillerCounts,
    topFiller,
    filledPauseCount,
    filledPer100: round2(per100(filledPauseCount, words.length)),
    repairCount,
    repairsPerMin: round2(repairsPerMin),
    unvoicedHesitations,
    disfluenciesPerMin: round2(disfluenciesPerMin),
    pauses,
    heldPauses: composedPauses + midSentencePauses,
    composedPauses,
    midSentencePauses,
    // The length the take is stored and shown with, so the goals the
    // results draw from `durationS` are the ones the stars were held to.
    stars: starsFor({ slips: fillerCount + repairCount, durationS: round2(dur), substance: sub }),
    substance: sub,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * A rate per hundred words, which is how the disfluency literature
 * reports and the only unit that holds still when somebody changes
 * pace. Zero words is zero, not a division by nothing.
 */
export function per100(count: number, wordCount: number): number {
  if (!Number.isFinite(wordCount) || wordCount <= 0) return 0;
  return (count * 100) / wordCount;
}
