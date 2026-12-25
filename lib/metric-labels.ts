/**
 * Each measure's one name, its unit in words (#495: "/ min", "/100
 * words" and "wpm" were three spellings of two ideas). Its own module,
 * so a screen that prints one does not load the Log.
 *
 * Fillers and pace are the skills' own numbers in the skills' own units, as
 * You, a lesson and Every number print them (lib/trait-sheet.ts UNIT). The
 * pauses between sentences are counted over one recording here, where a skill
 * counts them a minute, so they say no rate.
 */
import type { TraitId } from "@/content/traits";

/** What a skill's number is of, under its name on You and on a lesson. A skill's name does not say what was counted, and nobody has told them that a filler is an um. */
export const MEASURES: Record<TraitId, string> = {
  fillers: "ums and likes a minute",
  pause: "clean pauses a minute",
  repairs: "sentence restarts a minute",
  pace: "words a minute",
  range: "different words",
};

/** Every filler there was, um, uh, like, you know and the rest, by the minute. A count never says filler: nobody has been told that one is an um (COPY-RULES.md, Vocabulary). */
export const FILLERS_A_MINUTE = "Ums and likes a minute";

/** Pace is the Pace trait's own number, in the trait's own unit. */
export const WORDS_A_MINUTE = "Words a minute";

/**
 * Pauses between sentences counted over one recording (#495). It counted
 * every pause of 0.8s or more, the ones inside a sentence too, so the
 * number rose with the fault Demos names on the results; now it counts
 * the pauses the Pausing trait counts (kind "pre"), over the take.
 */
export const PAUSES_BETWEEN = "Pauses between sentences";

/** The pauses between sentences in one recording's stored pauses. */
export function pausesBetween(pauses: readonly { kind: string }[] | null | undefined): number {
  return (pauses ?? []).filter((p) => p.kind === "pre").length;
}
