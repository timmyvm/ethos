/**
 * What one recording won, for the record it goes on (components/result/Groove.tsx,
 * lib/groove-note.ts): the badge it earned. It is worked out for You already
 * (lib/achievements.ts); here it is said once, at the moment, and only the rarest of them.
 *
 * What it takes is a sentence, and what they had is the figure it was won with, by itself: that is the
 * number they will remember, and it was the end of the sentence, the smallest thing on the page.
 *
 * A badge may count something the score page counted another way: every pause between two
 * sentences, where the page before it said only the clean ones. Then it says both numbers.
 */

import { achievements, isWhole, tallyOf, type Achievement, type Earned } from "./achievements";
import type { RepNumbers, RepSpine } from "./client-data";
import { heldPauseMarks } from "./pause-mark";

/** The figure one was won with, and what it is a figure of. */
export interface WonWith { n: string; is: string }
/** What it says of one: what it takes, and what they had. */
export interface Badge { id: string; name: string; line: string; /** null where the line has all there is to say: a first has no number, and the thirtieth says its own */ won: WonWith | null; /** one that nearly everybody has within a week: a boss cut in gold goes before it */ easy: boolean }

const n1 = (n: number) => String(Math.round(n * 10) / 10);
const seconds = (n: number) => ({ n: String(Math.floor(n)), is: "seconds" });
/** the pauses it is of, and how many of them the score page counted, where that is fewer */
const pauses = (n: number, clean: number) => ({ n: String(n), is: `pauses${clean < n ? `, ${clean || "none"} of them clean` : ""}` });
const score = (n: number) => ({ n: String(n), is: "your score" });
const SAYS: Record<string, (n: number, clean: number) => Pick<Badge, "line" | "won">> = {
  first: () => ({ line: "Talk once. That was it.", won: null }),
  minute: (n) => ({ line: "A whole minute of talking.", won: seconds(n) }),
  nolike: (n) => ({ line: "Not one “like” in all of it.", won: seconds(n) }),
  between: (n) => ({ line: "A pause between two sentences.", won: { n: n1(n), is: n1(n) === "1" ? "second" : "seconds" } }),
  under3: (n) => ({ line: "Under 3 ums, likes and restarts.", won: { n: String(n), is: n === 1 ? "um, like or restart" : "ums, likes and restarts" } }),
  clean: (n) => ({ line: "Under 3 ums and likes a minute.", won: { n: n1(n), is: n1(n) === "1" ? "um or like a minute" : "ums and likes a minute" } }),
  silence: (n, clean) => ({ line: "5 pauses between sentences.", won: pauses(n, clean) }),
  seven: (n) => ({ line: "A score of 700 or more.", won: score(n) }),
  zone: (n) => ({ line: "5 recordings at 130 to 160 words a minute. That’s the fifth.", won: { n: String(Math.round(n)), is: "words a minute" } }),
  held: (n, clean) => ({ line: "8 one-second pauses in one recording.", won: pauses(n, clean) }),
  eight: (n) => ({ line: "A score of 800 or more.", won: score(n) }),
  thirty: () => ({ line: "30 recordings. That was the thirtieth.", won: null }),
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
  const won = achievements(tallyOf(reps, { all: spine, was: whole ? was : null })).filter((a: Achievement) => a.won?.rep === id && SAYS[a.id] && (whole || FROM_ALL.has(a.id)) && !(spine.length === 1 && EASY.has(a.id)));
  const top = won[won.length - 1];
  return top ? { id: top.id, name: top.name, ...SAYS[top.id](top.won!.n, heldPauseMarks(reps.find((r) => r.id === id)?.pauses ?? []).landed), easy: EASY.has(top.id) } : null;
}
