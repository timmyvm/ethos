import { LESSONS } from "@/content/lessons";
import type { TraitId } from "@/content/traits";
import { BAND } from "./record";
import type { Life } from "./life";

/**
 * Settings, Working on: what the thing they pick does, said in full over the six there are
 * to pick from. A skill they have begun is finished before the next one (lib/life.ts), so
 * what they picked is where they are, or what comes after it, and one whose nine are all done
 * comes round again only once the rest are. Nothing starts here: they came to change a
 * setting, and a key on the page began a recording.
 */

/** Each of them as they would say it themselves, in the middle of a sentence. */
const CALLED: Record<TraitId, string> = { fillers: "fillers", pause: "pausing", repairs: "restarts", pace: "pace", range: "variety" };
const several = (skill: TraitId) => skill === "fillers" || skill === "repairs";
const first = (skill: TraitId) => CALLED[skill][0].toUpperCase() + CALLED[skill].slice(1);

/** `picked` is what they said, or null where they never did. `life` is what they have recorded, or null until it has been read. */
export function workingLine(picked: TraitId | null, life: Pick<Life, "next" | "skills"> | null): string {
  if (!life) return picked ? `${first(picked)} first.` : "";
  const { skill, left } = life.next;
  if (!picked || picked === skill) return `${first(skill)} it is. ${left} ${left === 1 ? "recording" : "recordings"} to go.`;
  if (life.skills[picked] >= BAND) return `You’ve done all ${LESSONS.filter((l) => l.trait === picked).length} lessons on ${CALLED[picked]}. ${first(skill)} next.`;
  return `${first(skill)} first, because you’ve begun ${several(skill) ? "them" : "it"}. Then ${CALLED[picked]}.`;
}
