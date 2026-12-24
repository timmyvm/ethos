import type { TraitId } from "@/content/traits";
import { PAINS } from "@/content/portfolio";

/**
 * Which skill an answer of the first run points at. The answer says so itself
 * (content/portfolio.ts PAINS `trait`), and there is no other rule: the skill a
 * record starts on, Settings' Focus and the lessons all read this one.
 */
export function traitForSaid(said: string | null | undefined): TraitId | null {
  return PAINS.find((p) => p.said === said)?.trait ?? null;
}
