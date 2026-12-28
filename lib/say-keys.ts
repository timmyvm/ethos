/**
 * This phone's copy of Say it better's test (#507), apart from
 * lib/say-store.ts as lib/cue-keys.ts is for the carried cue. Signing out
 * takes it (lib/what-is-kept.ts): the next account never read it, but it holds
 * this person's swaps (their ids) and the days each was tested, and a shared
 * phone keeps nothing of an account that left it.
 */

/** `{ uid, states }`: where each swap stands in the spaced test, by the account that wrote it. */
export const SAY_KEY = "ethos.say.v1";
