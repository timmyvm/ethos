/**
 * What one recording won, for the record it goes on (components/result/Groove.tsx,
 * lib/groove-note.ts): the badge it earned. It is worked out for You already
 * (lib/achievements.ts); here it is said once, at the moment, and only the rarest of them.
 *
 * A badge may count something the score page counted another way: every pause between two
 * sentences, where the page before it said only the clean ones. Then it says both numbers.
 */

import { achievements, isWhole, tallyOf, type Achievement, type Earned } from "./achievements";
import type { RepNumbers, RepSpine } from "./client-data";
import { heldPauseMarks } from "./pause-mark";

/** What it says beside one: what it takes, and what they had. */
export interface Badge { id: string; name: string; line: string; /** one that nearly everybody has within a week: a boss cut in gold goes before it */ easy: boolean }

const n1 = (n: number) => String(Math.round(n * 10) / 10);
/** the pauses it is of, and how many of them the score page counted, where that is fewer */
const pauses = (n: number, clean: number) => `You had ${n}${clean < n ? `, ${clean || "none"} of them clean` : ""}.`;
const LINE: Record<string, (n: number, clean: number) => string> = {
  first: () => "Talk once. That was it.",
  minute: (n) => `A whole minute of talking. You did ${Math.floor(n)} seconds.`,
  nolike: (n) => `${Math.floor(n)} seconds, and not one “like” in them.`,
  between: (n) => `A pause between two sentences. Yours was ${n1(n)} seconds.`,
  under3: (n) => `Under 3 ums, likes and restarts. You had ${n ? n : "none"}.`,
  clean: (n) => `Under 3 ums and likes a minute. You had ${n ? n1(n) : "none"}.`,
  silence: (n, clean) => `5 pauses between sentences. ${pauses(n, clean)}`,
  seven: (n) => `A score of 700 or more. You got ${n}.`,
  zone: () => "5 recordings at 130 to 160 words a minute. That’s the fifth.",
  held: (n, clean) => `8 one-second pauses in one recording. ${pauses(n, clean)}`,
  eight: (n) => `A score of 800 or more. You got ${n}.`,
  thirty: () => "30 recordings. That was the thirtieth.",
};
/** These are read off every recording there has been; the rest only off the ones that are to hand. */
const FROM_ALL = new Set(["seven", "eight", "thirty"]);
/** Nearly everybody has these on their first, and a first has more to say than that. */
const EASY = new Set(["first", "minute", "nolike", "between"]);

/**
 * The hardest badge that this recording is the one it was won on, or null. The days in a row
 * have theirs said by his tail, on the way out. `reps` and `spine` are the oldest first, with this one in.
 */
export function badgeNow(p: { id: string; reps: readonly RepNumbers[]; spine: readonly RepSpine[]; /** what this phone has counted before the ones in `reps` (lib/kept-count.ts) */ was: Earned | null }): Badge | null {
  const { id, reps, spine, was } = p;
  if (!reps.length || !spine.length) return null;
  const whole = isWhole(reps, spine, was);
  const won = achievements(tallyOf(reps, { all: spine, was: whole ? was : null })).filter((a: Achievement) => a.won?.rep === id && LINE[a.id] && (whole || FROM_ALL.has(a.id)) && !(spine.length === 1 && EASY.has(a.id)));
  const top = won[won.length - 1];
  return top ? { id: top.id, name: top.name, line: LINE[top.id](top.won!.n, heldPauseMarks(reps.find((r) => r.id === id)?.pauses ?? []).landed), easy: EASY.has(top.id) } : null;
}
