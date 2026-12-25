/**
 * A recording whose groove nobody has seen cut yet. After an ordinary one there is no page about
 * the record: they go from the score, what he heard and the day's stripe to Today, and Today cuts
 * it in front of them (components/home/Today.tsx). The results say which one it is as they leave
 * (components/result/ResultFlow.tsx), and whoever cuts it asks once.
 *
 * It is kept for as long as the app is open and no longer: opened again tomorrow, the record has it on.
 */
let fresh: string | null = null;

/** As they leave the results, whichever way: this one is to be cut the next time their record is on the screen. Null where the record's own page has shown it, or there is nothing to cut. */
export const leaveFresh = (id: string | null): void => { fresh = id; };
/** Which one, without spending it: the first frame of a page may be drawn twice. */
export const isFresh = (): string | null => fresh;
/** It is on. */
export const spendFresh = (): void => { fresh = null; };
