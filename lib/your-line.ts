/**
 * Your line (#532, docs/growth/casinos.md feature 1): the median Ethos
 * score of your last seven scored recordings. Timothy, 30 Nov, after the
 * pigeon study: "I want that in my app. I need them to keep pressing."
 *
 * A median is beaten about half the time by someone holding steady, more
 * often by someone getting better, less by someone slipping, so each
 * recording from the second is an honest fifty-fifty bet against
 * yourself: the target shown before Record ("Your line: 662"), the
 * answer the moment the score lands ("▲ 22 over your line"). Nothing is
 * faked or nudged: it is your own numbers, read back.
 *
 * A capped take has no score and is not in it; nor is the weekly boss,
 * which is measured against last week's boss (the games plan, item 16).
 */

export const LINE_TAKES = 7;

type Scored = { ethos_index: number | null; created_at: string; mode?: string };

/** The line from the recordings so far, newest or not; null before a first score. */
export function yourLine(reps: readonly Scored[]): number | null {
  const scores = reps
    .filter((r) => typeof r.ethos_index === "number" && r.mode !== "boss")
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .slice(0, LINE_TAKES)
    .map((r) => r.ethos_index as number)
    .sort((a, b) => a - b);
  if (scores.length === 0) return null;
  const mid = scores.length >> 1;
  return scores.length % 2 ? scores[mid] : Math.round((scores[mid - 1] + scores[mid]) / 2);
}

/** What a score is against its line: "over your line", "under your line". */
export function lineWords(delta: number): string {
  return delta > 0 ? "over your line" : "under your line";
}
