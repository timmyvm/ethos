/**
 * The lessons, worked out: what pressing one opens, and its own page
 * (app/lessons/[id]/page.tsx draws it). No reads and no React, so every state of it is
 * something a test can hold.
 *
 * It counts what the sheet of them counts (lib/life.ts) and asks what the recorder will
 * ask: the topic beside a practice is the one that is on the screen when it is pressed.
 */

import { settledPrompt, type Lesson } from "@/content/lessons";
import type { Pool } from "@/content/portfolio";
import type { TraitId } from "@/content/traits";
import { withFrom, type From } from "./back-from";
import { parsePracticeId } from "./lesson-progress";
import { isHum, isOnRecord, isWhole, lifeOf, type Filed, type Life, type Said } from "./life";
import { lastTopicOf, practiceOf, talkOf, topicIdOf } from "./next-practice";
import { repHref } from "./rep-config";

/* --------------------------------------------------------- what a lesson opens */

/** Nobody has recorded anything in this skill yet, this time round or any other. */
export const isNewTo = (skill: TraitId, life: Pick<Life, "round" | "skills">): boolean => !life.round && !life.skills[skill];

/**
 * Where pressing a lesson goes, from the sheet of them and from the one before it. The
 * first time somebody opens one in a skill they have never recorded in, that skill is
 * taught first: the same thing said two ways, and then the recorder, on the lesson they
 * pressed (app/practice/[trait]). After that it is the lesson's own page. What they have
 * recorded says which of the two it is, and nothing is kept for it.
 */
export function lessonHref(lesson: Pick<Lesson, "id" | "trait">, life: Pick<Life, "round" | "skills">, from?: From): string {
  return isNewTo(lesson.trait, life) ? withFrom(`/practice/${lesson.trait}?lesson=${lesson.id}`, from ?? "today") : withFrom(`/lessons/${lesson.id}`, from);
}

/** The sheet of them, open over Today (app/lessons/page.tsx). */
export const SHEET = "/?lessons";

/* ---------------------------------------------------------------- its own page */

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
 * Which of a lesson's three are done, as the sheet counts them: this time round, and all
 * of them for as long as the last of the forty five is still the last thing they said.
 */
export const doneIn = (life: Pick<Life, "round" | "skills" | "practices">, lesson: Lesson): number[] => (isWhole(life) ? lesson.practices.map((_, i) => i + 1) : life.practices[lesson.id]);
export const doneOf = (filed: readonly Filed[], lesson: Lesson): number[] => doneIn(lifeOf(filed), lesson);

/** The recording that closed all forty five was one of this lesson's, and it is still the last thing they said: so it is here that they are told. */
export function closedHere(filed: readonly Filed[], lesson: Pick<Lesson, "id">): boolean {
  const last = filed.filter(isOnRecord).reduce<Filed | null>((a, r) => (a && a.created_at >= r.created_at ? a : r), null);
  return !!last && parsePracticeId(last.lesson_id)?.lessonId === lesson.id && isWhole(lifeOf(filed));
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

/** What a skill's number is of. The same number as You's (lib/trait-sheet.ts), where the row's own name says the rest; here nothing else does. */
export const MEASURES: Record<TraitId, string> = {
  fillers: "ums and likes a minute",
  pause: "clean pauses a minute",
  repairs: "sentence restarts a minute",
  pace: "words a minute",
  range: "different words",
};

/** The same of one recording, by the words that were counted in it: ums where every one of them was an um or an uh, and ums and likes where anything else was among them. */
export const measureOf = (skill: TraitId, r: Pick<Said, "fillers">): string => (skill === "fillers" ? `${(r.fillers ?? []).every((f) => isHum(f.word)) ? "ums" : "ums and likes"} a minute` : MEASURES[skill]);

/** Under a lesson's name once they are, where what to do stood. */
export const ALL_DONE = "All three done";

/** And once all fifteen are (components/lessons/AllDone.tsx). */
export const ALL_FIFTEEN = "All fifteen lessons done";
export const allLine = (lessons: readonly Lesson[]): string => `${lessons.reduce((n, l) => n + l.practices.length, 0)} recordings, five skills.`;

/** The record, for somebody who cannot see it. */
export function ringsLabel(view: Pick<LessonView, "done" | "all">): string {
  return view.all ? "All 3 practices done" : `${view.done ?? 0} of 3 practices done`;
}
