/**
 * The ums of a recording, as the results say them and play them
 * (components/result/TakeLine.tsx, Score.tsx, Said.tsx).
 *
 * A count says the words it counted: “4 ums” where every one was an um or an uh, and
 * “2 um, 1 like, 1 basically” where they were not, because nobody has been told that a
 * filler is an um. Played, an um is a moment of its own: a breath before it, the word,
 * and a breath after.
 */

import { isHum } from "./life";
import type { FillerHit, Word } from "./metrics";
import { SLOTS } from "@/components/press/sentence";

/** what is heard either side of one */
export const BEFORE_S = 0.35;
export const AFTER_S = 0.25;
/** and never less than this altogether: a shorter one is only a click */
const LEAST_S = 0.6;
/** how long one takes to say, where the words have no times */
const ONE_S = 0.3;

export interface UmClip { word: string; /** when it was said, and what is played of it */ t: number; from: number; until: number }

const bare = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}' ]/gu, "").trim();

/** Each of them as something to play, in the order they were said. */
export function umClips(fillers: readonly FillerHit[] | null | undefined, words: readonly Word[] | null | undefined, seconds: number): UmClip[] {
  return [...(fillers ?? [])].sort((a, b) => a.t - b.t).map(({ word, t }) => {
    /* “you know” is two words, and is over at the end of the second */
    const at = words?.findIndex((w) => Math.abs(w.start - t) < 0.06) ?? -1, long = bare(word).split(/\s+/).length;
    const end = at < 0 ? t + ONE_S : (words![Math.min(words!.length - 1, at + long - 1)]?.end ?? t + ONE_S);
    const from = Math.max(0, t - BEFORE_S);
    return { word, t, from, until: Math.min(Math.max(seconds, t + 0.1), Math.max(end + AFTER_S, from + LEAST_S)) };
  });
}

/** How many of each, the one said most first and the one said first where they are level. */
function each(fillers: readonly Pick<FillerHit, "word">[]): [string, number][] {
  const n = new Map<string, number>();
  for (const { word } of fillers) n.set(word.toLowerCase(), (n.get(word.toLowerCase()) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1]);
}

/** how many different ones are named before the rest are only counted */
const NAMED = 3;
/** What they were, after how many there were: "ums", or "2 um, 1 like, 1 basically". A row that kept how many and not which says the two everybody says. */
export function whichUms(fillers: readonly Pick<FillerHit, "word">[] | null | undefined, count: number): string {
  const all = fillers ?? [];
  if (!all.length) return umsWord(null, count);
  if (all.every((f) => isHum(f.word))) return count === 1 ? "um" : "ums";
  const kinds = each(all);
  if (kinds.length === 1) return `“${kinds[0][0]}”`;
  const some = kinds.length > NAMED + 1 ? kinds.slice(0, NAMED) : kinds;
  const rest = all.length - some.reduce((s, [, n]) => s + n, 0);
  /* a line may turn after a comma and nowhere else: "1 you know" is one thing */
  return `${some.map(([w, n]) => `${n}\u00a0${w.replace(/ /g, "\u00a0")}`).join(", ")}${rest ? ` and ${rest}\u00a0more` : ""}`;
}

/** The same in one word or two, where there is room for no more: "um", "ums", "ums and likes". */
export function umsWord(fillers: readonly Pick<FillerHit, "word">[] | null | undefined, count: number): string {
  if (!fillers?.length || !fillers.every((f) => isHum(f.word))) return count === 1 ? "um or like" : "ums and likes";
  return count === 1 ? "um" : "ums";
}

/** Everything the stars count, in the words that are true of these: "ums", "ums and likes", "ums, likes and restarts", "restart". */
export function slipsWord(fillers: readonly Pick<FillerHit, "word">[] | null | undefined, ums: number, restarts: number): string {
  const one = ums + restarts === 1, s = one ? "" : "s", all = fillers ?? [];
  const said = !ums ? [] : all.length && all.every((f) => isHum(f.word)) ? [`um${s}`] : all.length && all.every((f) => f.word.toLowerCase() === "like") ? [`like${s}`] : one ? ["um or like"] : ["ums", "likes"];
  const kinds = [...said, ...(restarts ? [`restart${s}`] : [])];
  return kinds.length < 2 ? (kinds[0] ?? "ums and likes") : `${kinds.slice(0, -1).join(", ")} and ${kinds[kinds.length - 1]}`;
}

/** which place on the line a second of the recording has */
export const slotOf = (t: number, seconds: number) => Math.min(SLOTS - 1, Math.max(0, Math.floor((t / Math.max(0.1, seconds)) * SLOTS)));

/** A number stands over an um only where every one of them has room for its own: this far apart, or none of them has one. */
const APART_PX = 22;
export function roomForNumbers(places: readonly number[], wide: number): boolean {
  const row = [...places].sort((a, b) => a - b), each = wide / SLOTS;
  return row.every((p, i) => i === 0 || (p - row[i - 1]) * each >= APART_PX);
}

/** Which of them a finger that came down here is on, or null: the nearest, where it is near enough. */
export function umNear(x: number, places: readonly number[], wide: number, reach = 22): number | null {
  let best: number | null = null, far = reach + 0.001;
  places.forEach((p, i) => {
    const d = Math.abs(x - ((p + 0.5) / SLOTS) * wide);
    if (d < far) { far = d; best = i; }
  });
  return best;
}
