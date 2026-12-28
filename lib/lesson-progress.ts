/**
 * What a recording says it was a practice of (DECISIONS #269).
 *
 * There is no lesson-progress table and no localStorage key for this.
 * The only durable record of "I practised that" is the `lesson_id`
 * stored on a recording, so what is done of a lesson is DERIVED from
 * the log (lib/life.ts `lifeOf`) rather than tracked beside it. That is
 * deliberate: a counter that can drift from the recordings is a counter
 * that will, and the recordings are the thing the whole product is made of.
 *
 * A lesson's practice N writes `lesson:<id>:<n>`. The namespace matters
 * for a reason found the hard way (#271): `resolveRepConfig` used to
 * fall back to the day's lesson for any id it did not recognise, so an
 * unnamespaced one filed its star against a lesson nobody had done.
 */

/**
 * What a recording started from practice `n` of `lesson` is filed as. A person
 * who swapped the topic is still doing that practice, so the lesson stays and
 * the topic they took goes on the end: `lesson:the-cold-open:1:t212`. It is the
 * only record of what they talked about, and the Log titles it by that.
 */
export function practiceLessonId(lessonId: string, n: number, topicId?: string | null): string {
  return `lesson:${lessonId}:${n}${topicId ? `:${topicId}` : ""}`;
}

/** The lesson and practice a stored id came from, and the topic where it was not the practice's own; or null. */
export function parsePracticeId(
  stored: string | null | undefined
): { lessonId: string; practice: number; topicId?: string } | null {
  if (!stored?.startsWith("lesson:")) return null;
  const [, lessonId, n, topicId] = stored.split(":");
  const practice = Number(n);
  if (!lessonId || !Number.isInteger(practice) || practice < 1) return null;
  return topicId ? { lessonId, practice, topicId } : { lessonId, practice };
}
