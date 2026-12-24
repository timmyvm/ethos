import { LESSONS } from "@/content/lessons";
import type { TraitId } from "@/content/traits";
import type { Life } from "./life";
import { practiceOf } from "./next-practice";
import { repHref } from "./rep-config";

/**
 * A skill somebody picks under Working on comes after the one they have begun
 * (lib/life.ts: they stay on a skill until its nine are done, whether they were
 * sent there or went by themselves). Going there by themselves is the way to have
 * it today, and this is the door: the first of its practices they have not done,
 * at the recorder. One recording of it and their record is on it.
 *
 * Null where there is nothing to start: they never picked, they are on it already,
 * or their recordings are not known.
 */
export function startNow(picked: TraitId | null, life: Pick<Life, "next" | "lessons" | "practices"> | null): string | null {
  if (!picked || !life || life.next.skill === picked) return null;
  const its = LESSONS.filter((l) => l.trait === picked);
  /* one that is part done, then the first that is not */
  const lesson = its.find((l) => life.lessons[l.id] > 0 && life.lessons[l.id] < l.practices.length) ?? its.find((l) => life.lessons[l.id] < l.practices.length) ?? its[0];
  return repHref({ lesson: lesson.id, q: String(practiceOf(lesson, life.practices[lesson.id])), back: "/" });
}
