/**
 * What the boss says on his own pages (app/boss/page.tsx) and on his key in Games, before anybody
 * has taken him and after. Whether he is beaten is lib/boss-fight.ts's to say, and the verdict is in
 * the result's own words (lib/result-boss.ts), so it is one fight wherever it is told.
 */

import { DAILY_GRANT } from "./metering";
import { curly } from "./typeset";

/** What he asks: the order of things, and no clock (#486). */
export const BOSS_RULE = "Read it. Then say all of it from memory.";

/** Over the key, before anybody has started: that there is one go, on a plan that has one, because somebody lost theirs thinking there was a spare; and what beats him, which is all of his points, or a score over the last boss's where there has been one. */
export const beatsHim = (of: number, { last, once }: { last: number | null | undefined; once: boolean }): string[] => [...(once ? ["One go a week."] : []), `Say all ${of} points from memory.`, ...(typeof last === "number" ? [`So does a score over ${last}.`] : [])];

/** In its place once the day's scores are had, because nobody can check his points then. It used to be said after they had learnt all of them by heart. He is there until the end of the week, and that is up to them. */
export const noCheck = (now: Date): string[] => [`You’ve had today’s ${DAILY_GRANT} scores, so I can’t check your points.`, now.getDay() === 0 ? "It closes at midnight." : "It’s here till Sunday."];
/** and what the key says then: it is a white one, and it is still there */
export const READ_ANYWAY = "Read it anyway";

/** Under the verdict, until Monday, a sentence at a time. `covered` is null where nobody could check his points, and then what stands is the score they got (`counts`). */
export const takenLine = ({ title, covered, of, counts = null }: { title: string; covered: number | null; of: number; counts?: number | null }): string[] => [
  `${title}${covered === null ? "" : `, ${covered}\u00a0of\u00a0${of}\u00a0points`}.${counts === null ? "" : ` Your ${counts} counts.`}`,
  "A new one on Monday.",
];

/** One of his facts as it is read: a number is never left at the end of a line without what it is a number of. */
export const asRead = (fact: string): string => curly(fact).replace(/(\d) (?=[a-z%])/g, "$1\u00a0");

/** Under the two arrows: how many more topics there are to turn to this week. "2 left" was taken for two goes at him. With none it is what has more of them, where that can be had, and otherwise nothing: the arrows are down. */
export const spinsSay = (left: number, sells: boolean): string => (left ? `${left} more topic${left === 1 ? "" : "s"}` : sells ? "Premium" : "");

/* ------------------------------------------------------------ how it went */

/** Over what they missed, on the result: the one thing they want to know is which one. */
export const LEFT_OUT = "You left out";

/** His points in the order they are told once it is over, by their places: what they left out, and then the ones they had. */
export const leftOutFirst = (points: readonly { covered: boolean }[]): { missed: number[]; had: number[] } => ({ missed: points.flatMap((p, i) => (p.covered ? [] : [i])), had: points.flatMap((p, i) => (p.covered ? [i] : [])) });

/** Under the verdict: how many, and where their score won it, that. Nobody is told how far under anything they were, nor what would have done it: what they left out is right under this. */
export function wentLine(p: { covered: number | null; of: number; index: number | null; /** the last boss's score: null on a first */ last: number | null | undefined; beaten: boolean }): string {
  const { covered, of, index, last, beaten } = p;
  if (covered === null) return index === null ? "What you said is kept." : beaten ? `Your ${index} counts, and every point was there.` : `Your ${index} counts.`;
  const points = covered === of ? `All ${of} points` : covered ? `${covered} of ${of} points` : `None of the ${of} points`;
  return beaten && covered < of ? `${points}, and ${index} beats last time’s ${last}` : points;
}

/** The point he stands beside: the one he has got to, and the last of them where he has come down on the floor (lib/result-boss.ts `bossShow`). */
export const besideOf = (on: number | "behind" | "front" | undefined, of: number): number => (typeof on === "number" ? on : of - 1);
