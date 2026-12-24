/**
 * The same thing said two ways (content/traits.ts `walkthrough`), so that what a skill is
 * can be seen and heard and nobody has to take our word for it: how long each word
 * takes, where it goes quiet, and the line that comes to (components/press/Line.tsx).
 * Demos says them (components/lessons/TwoWays.tsx). Nothing here is anybody's recording.
 *
 * It is written as it is said, with four marks:
 *
 *   …            quiet
 *   um, uh       an um, wherever one stands
 *   ~we should~  said, and left for another go at it
 *   *my phone*   what this one turns on
 */

import { SLOTS } from "@/components/press/sentence";

export type ToldKind = "word" | "um" | "left" | "point" | "quiet";
interface ToldWord {
  text: string;
  kind: ToldKind;
  /** when it starts, and how long it takes, in seconds */
  at: number;
  len: number;
}
interface Told {
  words: ToldWord[];
  seconds: number;
}

/** What a sentence needs besides its words: how long each quiet is, and how much slower the point is said. */
interface Pacing { quiet?: number; slow?: number }

const UMS = new Set(["um", "uh"]);
const bare = (w: string) => w.toLowerCase().replace(/[^a-z']/g, "");
/** He says it quicker than a person would and slower than he talks, so that where it goes quiet is heard. */
const takes = (w: string) => 0.13 + 0.021 * bare(w).length;

export function tell(line: string, { quiet = 1.4, slow = 1 }: Pacing = {}): Told {
  const words: ToldWord[] = [];
  let t = 0;
  let on: "left" | "point" | null = null;
  for (const raw of line.trim().split(/\s+/)) {
    const opens = raw.startsWith("~") ? "left" : raw.startsWith("*") ? "point" : null;
    if (opens) on = opens;
    const text = raw.replace(/[~*]/g, "");
    const kind: ToldKind = text === "…" ? "quiet" : UMS.has(bare(text)) ? "um" : (on ?? "word");
    const len = kind === "quiet" ? quiet : takes(text) * (kind === "point" ? slow : 1);
    words.push({ text, kind, at: t, len });
    t += len;
    if (/[~*][^~*\w]*$/.test(raw)) on = null;
  }
  return { words, seconds: t };
}

interface ToldLine {
  /** how tall each place on the line is, and nought where it is quiet or over */
  bars: number[];
  /** the place each word ends at, so the line can stand up a word at a time */
  ends: number[];
  /** which places are what */
  ums: number[];
  kinds: (ToldKind | null)[];
}

/** One telling on the line. Both of a pair are drawn over the longer one's `seconds`, so a word is as wide in either. */
export function lineOfTelling(told: Told, seconds: number): ToldLine {
  const each = seconds / SLOTS;
  const bars = Array<number>(SLOTS).fill(0);
  const kinds = Array<ToldKind | null>(SLOTS).fill(null);
  const ums: number[] = [];
  const ends: number[] = [];
  told.words.forEach((w, n) => {
    const from = Math.round(w.at / each);
    const to = Math.max(from + 1, Math.round((w.at + w.len) / each));
    /* the last word never runs off the end of it */
    ends.push(Math.min(SLOTS, to));
    for (let i = from; i < Math.min(SLOTS, to); i++) {
      kinds[i] = w.kind;
      if (w.kind === "quiet") continue;
      const x = (i + 0.5 - from) / (to - from);
      const loud = 0.62 + 0.38 * Math.abs(Math.sin(n * 2.3 + 0.8));
      bars[i] = Math.max(0.24, Math.sin(Math.PI * x) ** 0.7 * loud);
    }
    /* an um is one mark however long it is, as it is everywhere else */
    if (w.kind === "um") ums.push(Math.min(SLOTS - 1, Math.floor((from + to - 1) / 2)));
  });
  return { bars, ends, ums, kinds };
}

/** Said aloud, for somebody who hears the page: the words, with "pause" where it is quiet. */
export const spoken = (told: Told): string => told.words.map((w) => (w.kind === "quiet" ? "(pause)" : w.text)).join(" ");
