/**
 * The same thing said two ways (content/traits.ts `walkthrough`), so that what a skill is
 * can be seen and heard and nobody has to take our word for it: how long each word
 * takes, and where it goes quiet. A `Player` draws it and Demos says it
 * (components/press/Player.tsx, components/lessons/TwoWays.tsx). Nothing here is anybody's
 * recording.
 *
 * It is written as it is said, with four marks:
 *
 *   …            quiet
 *   um, uh       an um, wherever one stands
 *   ~we should~  said, and left for another go at it
 *   *my phone*   what this one turns on
 */

type ToldKind = "word" | "um" | "left" | "point" | "quiet";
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

/** Said aloud, for somebody who hears the page: the words, with "pause" where it is quiet. */
export const spoken = (told: Told): string => told.words.map((w) => (w.kind === "quiet" ? "(pause)" : w.text)).join(" ");
