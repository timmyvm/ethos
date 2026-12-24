/**
 * What comes after a recording, one thing a screen, in order.
 *
 *   how did it feel   a friend testing the scores only, before any number
 *   the points        the week's boss: he goes through it, and each one they covered stands up
 *   the score         always, and it tells the truth of every kind of recording
 *   was that right    the same friend, straight after the number
 *   what he heard     when there is something to say
 *   the groove        every recording that goes on the record
 *
 * Then, on a way out that leaves (never between two recordings), his tail, once
 * a day, and at most one thing asked of them. Then home.
 *
 * On the way to Today the groove is the last of all of it, because the record it is
 * cut into is the one that is there: this one becomes that one
 * (components/press/carry.ts), and nothing stands between them. Only somebody with no
 * account has one more, which is to put their name on it.
 *
 * After words that sound like somebody thinking of harming themselves the support
 * line is up first (components/SupportSheet.tsx, #562). Then it is the score, the
 * groove and home, and nothing else: their words are not read back, nothing is asked,
 * and his tail waits for Today, where the day is counted all the same.
 *
 * Which key is on the last of them is lib/way-on.ts. The screens are
 * components/result; what each one says is lib/score-view.ts, lib/heard.ts,
 * lib/groove-note.ts and lib/streak-moment.ts.
 */

/** The things asked on the way out, the first that is due and never two: an account, a reminder, what Premium would add, how far they have come. */
const ASKS = ["name", "save", "reminder", "taste", "since"] as const;
type Ask = (typeof ASKS)[number];
/** Every screen there can be, in the order they come. This list is the order, and nothing else knows it: to move one, move it here. */
export const ORDER = ["felt", "points", "score", "match", "heard", "groove", "stripe", ...ASKS] as const;
export type Beat = (typeof ORDER)[number];
/** The recording's own screens. The others are owed on the way out. */
export type Step = Exclude<Beat, "stripe" | Ask>;
export const isStep = (b: Beat): b is Step => b !== "stripe" && !(ASKS as readonly Beat[]).includes(b);
/** And where the way on is Today, the same ones in the order that ends on the record. */
export const HOME: readonly Beat[] = [...ORDER.filter((b) => b !== "groove" && b !== "name"), "groove", "name"];

export interface TakeFacts {
  /** there was enough in it to score: twenty words, and not the same three over and over */
  scorable: boolean;
  /** a friend testing the scores: asked twice, or told that testing is paused */
  tester: "asked" | "paused" | null;
  /** the week's boss, and its fact check came back (lib/boss-fight.ts) */
  fight?: boolean;
  /** he has something to say about it (lib/heard.ts) */
  said: boolean;
  /** the recordings before this one are in hand, so the record is drawn true. Never a wrong one: without them the screen is not shown. */
  record: boolean;
  /** words the support line came up for */
  heavy?: boolean;
}

/** The screens of one recording, in order. One too short to score is one screen: what it was, and Try again. */
export function sitting(t: TakeFacts): Step[] {
  const more = t.scorable && !t.heavy;
  const due: Record<Step, boolean> = { felt: more && t.tester === "asked", points: more && !!t.fight, score: true, match: more && t.tester !== null, heard: more && t.said, groove: t.scorable && t.record };
  return ORDER.filter((s): s is Step => s in due && due[s as Step]);
}

/** The next of the recording's own, as things stand, whether or not this is still one of them (the question was answered elsewhere). While there is one the key says Continue; on the last, when there is none, it is the way out (lib/way-on.ts). */
export function after(at: Beat, t: TakeFacts, order: readonly Beat[] = ORDER): Step | null {
  const own: readonly Beat[] = sitting(t);
  return order.slice(order.indexOf(at) + 1).find((b): b is Step => own.includes(b)) ?? null;
}

/**
 * The next screen of all when a key is pressed, wherever in the list what is owed stands;
 * null when there is only the page they are going to. `t` is null once they are leaving:
 * somebody who has pressed a way out is shown no more of the recording. What is owed
 * (`leaving`) is worked out only when it could come next.
 */
export function nextUp(at: Beat, t: TakeFacts | null, owed: () => readonly Beat[], order: readonly Beat[] = ORDER): Beat | null {
  const own: readonly Beat[] = t ? sitting(t) : [];
  return order.slice(order.indexOf(at) + 1).find((b) => (isStep(b) ? own : owed()).includes(b)) ?? null;
}

/** Whether that could be something owed, and what is owed has to be known first. */
export function owedNext(at: Beat, t: TakeFacts | null, order: readonly Beat[] = ORDER): boolean {
  const own: readonly Beat[] = t ? sitting(t) : [];
  const next = order.slice(order.indexOf(at) + 1).find((b) => !isStep(b) || own.includes(b));
  return next !== undefined && !isStep(next);
}

/** What is owed on the way out: his tail when a stripe is, and the first ask that is due. One that is not asked is still due another day. */
export function leaving(p: { stripe: boolean; heavy?: boolean } & Partial<Record<Ask, boolean>>): Exclude<Beat, Step>[] {
  if (p.heavy) return [];
  const ask = ASKS.find((a) => p[a]);
  return ORDER.filter((b): b is Exclude<Beat, Step> => (b === "stripe" ? p.stripe : b === ask));
}

/**
 * The first recording of somebody with no account asks for their name on it
 * (`components/account/PutYourName.tsx`). Later, when three days in a row live
 * only in this browser, the save wall says so, once (lib/onboarding.ts
 * gateMoment decides which, and that each is once).
 */
export function accountAsk(gate: "rep1" | "streak" | null): Partial<Record<Ask, boolean>> {
  return gate === "rep1" ? { name: true } : gate === "streak" ? { save: true } : {};
}
