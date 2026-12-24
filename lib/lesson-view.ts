/**
 * One lesson, worked out (app/lessons/[id]/page.tsx draws it). No reads and no
 * React, so every state of the page is something a test can hold.
 *
 * It is the sheet under Today's record grown up, so it counts what that sheet
 * counts (lib/life.ts), opens what a lesson pressed there opens (lib/next-practice.ts)
 * and asks what the recorder will ask: the topic beside a practice is the one that
 * is on the screen when it is pressed.
 */

import { settledPrompt, type Lesson } from "@/content/lessons";
import type { Pool } from "@/content/portfolio";
import type { TraitId } from "@/content/traits";
import { parsePracticeId } from "./lesson-progress";
import { SKILLS, isOnRecord, lifeOf, type Filed } from "./life";
import { lastTopicOf, practiceOf, talkOf, topicIdOf } from "./next-practice";
import { repHref } from "./rep-config";

interface PracticeView {
  /** which of the three, from 1 */
  n: number;
  /** what it asks them to talk about, or null while who they are is not known */
  topic: string | null;
  /** where pressing it goes, or null while what they have done is not known */
  href: string | null;
  /** the newest recording of it, once it is done this time round */
  rep: string | null;
  done: boolean;
  /** the one Talk starts */
  next: boolean;
  /** the topic goes when they start */
  memory: boolean;
}

interface LessonView {
  practices: PracticeView[];
  /** how many are done, or null while that is not known */
  done: number | null;
  /** all three */
  all: boolean;
}

/** The recordings of one practice, the newest first. */
function takesOf(filed: readonly Filed[], lessonId: string, n: number): Filed[] {
  return filed
    .filter((r) => {
      const p = parsePracticeId(r.lesson_id);
      return isOnRecord(r) && p?.lessonId === lessonId && p.practice === n;
    })
    .sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0));
}

/**
 * Which of a lesson's three are done, as the sheet under the record counts them:
 * this time round, and all of them for as long as the last of the forty five is
 * still the last thing they said.
 */
export function doneOf(filed: readonly Filed[], lesson: Lesson): number[] {
  const life = lifeOf(filed);
  const whole = life.round > 0 && SKILLS.every((k) => !life.skills[k.id]);
  return whole ? lesson.practices.map((_, i) => i + 1) : life.practices[lesson.id];
}

/** Which one Talk starts: the first that is not done, and once all three are, the one they did longest ago. So Again goes round. */
export function nextOf(filed: readonly Filed[], lesson: Lesson, done: readonly number[]): number {
  if (done.length < lesson.practices.length) return practiceOf(lesson, done);
  const at = lesson.practices.map((_, i) => takesOf(filed, lesson.id, i + 1)[0]?.created_at ?? "");
  return at.indexOf([...at].sort()[0]) + 1;
}

/**
 * The page. `filed` is every recording, or null while that is being read or could
 * not be; `pool` is whose topics they are given, or null until the phone's answers
 * are read, and a topic the pools do not agree on is not guessed at (#492).
 *
 * It never opens the recorder as Today does on a day nobody has spoken yet (`ready`):
 * that leads with what the last recording left them, and somebody who has just read
 * a lesson is about to try the lesson.
 */
export function lessonView(lesson: Lesson, { filed, pool, back }: { filed: readonly Filed[] | null; pool: Pool | null; back: string }): LessonView {
  const known = filed !== null && pool !== null;
  const done = filed ? doneOf(filed, lesson) : [];
  const all = filed !== null && done.length === lesson.practices.length;
  const next = filed ? nextOf(filed, lesson, done) : null;
  const last = known ? lastTopicOf(filed, pool) : null;
  return {
    done: filed ? done.length : null,
    all,
    practices: lesson.practices.map((p, i) => {
      const n = i + 1;
      const take = done.includes(n) ? (takesOf(filed ?? [], lesson.id, n)[0] ?? null) : null;
      /* one that is done says what they talked about, and doing it again is that again. One that is not is never what they have just talked about. */
      const talk = pool ? talkOf({ lesson, practice: n, skill: lesson.trait, left: 0 }, { pool, last: take ? null : last, swap: take && topicIdOf(take.lesson_id, pool) }) : null;
      return {
        n,
        topic: talk?.topic.prompt ?? settledPrompt(lesson, i),
        /* a practice is a practice whether or not what they have done could be read */
        href: talk
          ? repHref({ lesson: lesson.id, q: String(n), topic: talk.swapped ? talk.topic.id : undefined, back })
          : null,
        rep: take?.id ?? null,
        done: done.includes(n),
        next: n === next,
        memory: !!p.mods?.includes("no-notes"),
      };
    }),
  };
}

/* ------------------------------------------------------------------ the words */

/** What the number beside the record is of. The same number as You's (lib/trait-sheet.ts), where the row's own name says the rest; here nothing else does. */
export const MEASURES: Record<TraitId, string> = {
  fillers: "fillers a minute",
  pause: "clean pauses a minute",
  repairs: "sentence restarts a minute",
  pace: "words a minute",
  range: "different words",
};

/** Beside the skill's name once they are, where the sheet has "9 of 9". */
export const ALL_DONE = "All 3 done";

/** The record, for somebody who cannot see it. */
export function ringsLabel(view: Pick<LessonView, "done" | "all">): string {
  return view.all ? "All 3 practices done" : `${view.done ?? 0} of 3 practices done`;
}
