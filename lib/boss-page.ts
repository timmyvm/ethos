/**
 * What the boss says on his own pages (app/boss/page.tsx) and on his key in Games, before anybody
 * has taken him and after. Whether he is beaten is lib/boss-fight.ts's to say, and the verdict is in
 * the result's own words (lib/result-boss.ts), so it is one fight wherever it is told.
 */

import { curly } from "./typeset";

/** What he asks: the order of things, and no clock (#486). */
export const BOSS_RULE = "Read it. Then tell me all of it from memory.";

/** What beats him: all of his points, or a number over the last boss's, where there has been one. */
export const beatsHim = (of: number, last: number | null | undefined): string[] => [`All ${of} beats him.`, ...(typeof last === "number" ? [`So does more than ${last}.`] : [])];

/** Under the verdict, until Monday, a sentence at a time. `covered` is null where nobody could check his points, and then what stands is the number they got (`counts`). */
export const takenLine = ({ title, covered, of, counts = null }: { title: string; covered: number | null; of: number; counts?: number | null }): string[] => [
  `${title}${covered === null ? "" : `, ${covered}\u00a0of\u00a0${of}\u00a0points`}.${counts === null ? "" : ` Your ${counts} counts.`}`,
  "A new one on Monday.",
];

/** One of his facts as it is read: a number is never left at the end of a line without what it is a number of. */
export const asRead = (fact: string): string => curly(fact).replace(/(\d) (?=[a-z%])/g, "$1\u00a0");

/** What is left of the week's spins, under the key that spends one. At none, what has more of them, where that can be had. */
export const spinsSay = (left: number, sells: boolean): string => (left === 0 && sells ? "Premium" : `${left} left`);

/**
 * Which of his points stood up. The light read of every recording has only how much of him was
 * covered, so until the recording itself has said which, none is drawn as up and none is guessed.
 * Where it will not say, as many as there were, from the first.
 */
export function stoodUp(p: { covered: readonly number[] | null; share: number | null; of: number; gaveUp?: boolean }): number[] {
  if (p.covered) return p.covered.filter((i) => i >= 0 && i < p.of);
  return p.gaveUp && p.share ? Array.from({ length: Math.round(p.share * p.of) }, (_, i) => i) : [];
}
