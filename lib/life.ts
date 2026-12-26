/**
 * Somebody's recordings, read as a record (lib/record.ts) and as the way on.
 *
 * One reading for every screen that says how far somebody has come: Today's
 * record, what a recording adds to it, the lessons under it, the Log's count.
 * Nothing here is stored. It is worked out from the recordings themselves, so it
 * can never drift from them, and there is nothing to migrate: people who already
 * have recordings have a record the first time they open this.
 *
 * The rules, and every word on a screen has to hold to them:
 *  - A recording is ON THE RECORD if there was enough in it to score. One too
 *    short is still in the Log, and says so.
 *  - Its colour is the skill it was FOR: the lesson it was filed under. One made
 *    under a topic, a game or the boss was for no skill, and is cut in cream. A
 *    boss they beat is cut in gold (lib/boss-fight.ts).
 *  - "N more to finish the Pausing ring" is the lessons themselves: nine
 *    practices a skill, three lessons of three. Doing one twice is not two.
 *  - Once all forty five are done it goes round again, from the skill that needs
 *    it most.
 */

import { LESSONS, type Lesson } from "@/content/lessons";
import { TRAITS, type TraitId } from "@/content/traits";
import { beatenBosses } from "./boss-fight";
import { parsePracticeId } from "./lesson-progress";
import { BAND, PER_RECORD, grooveOf, onRecord, type Groove, type Hue } from "./record";

/** The skills in the order the app teaches them, with the short names people read. */
export const SKILLS: readonly { id: TraitId; name: string; hue: Exclude<Hue, "cream" | "gold"> }[] = [
  { id: "fillers", name: "Fillers", hue: "pink" },
  { id: "pause", name: "Pausing", hue: "blue" },
  { id: "repairs", name: "Restarts", hue: "amber" },
  { id: "pace", name: "Pace", hue: "teal" },
  { id: "range", name: "Variety", hue: "violet" },
];
export const skillOf = (id: TraitId) => SKILLS.find((k) => k.id === id)!;

/** A recording as the spine has it: enough to count it, to say what it was for, and whether it was a boss they beat. */
export interface Filed { id: string; created_at: string; lesson_id: string | null; scorable?: boolean | null; mode?: string | null; stars?: number; ethos_index?: number | null; coverage?: number | null }
/** A recording as a list has it: enough to draw it. */
export interface Said extends Filed {
  duration_s: number;
  fillers: readonly { word: string; t: number }[] | null;
  pauses: readonly { t: number; len: number }[] | null;
  /** how loud it was, 48 of them from nought to a hundred, on one recorded since that was kept */
  voice?: readonly number[] | null;
  /** a boss they beat. A row does not know: what came before it does (`Life.beaten`). */
  beaten?: boolean;
}

/** Whether a recording is on the record. The one definition: Today, the Log and You all count with it. */
export const isOnRecord = (r: Pick<Filed, "scorable">): boolean => r.scorable !== false;

const TRAIT_OF_LESSON = new Map(LESSONS.map((l) => [l.id, l.trait]));
/** The skill a recording was for, or null: a topic, a game, the boss, anything from before there were lessons. */
export function skillFor(lessonId: string | null | undefined): TraitId | null {
  const practice = parsePracticeId(lessonId);
  if (practice) return TRAIT_OF_LESSON.get(practice.lessonId) ?? null;
  const walk = lessonId?.match(/^practice:trait-(\w+)$/)?.[1];
  return TRAITS.find((t) => t.id === walk)?.id ?? null;
}

/** The same groove every time it is drawn, whatever else is on the record. */
function seedOf(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (h >>> 0) % 1_000_000;
}

/** One recording as its groove. */
export function grooveFor(r: Said): Groove {
  const skill = skillFor(r.lesson_id);
  const seconds = Math.max(1, r.duration_s || 0);
  return grooveOf(
    {
      seconds,
      pauses: (r.pauses ?? []).filter((p) => p.t >= 0 && p.t < seconds),
      ums: (r.fillers ?? []).map((f) => f.t).filter((t) => t >= 0 && t <= seconds),
      loud: r.voice?.length ? r.voice.map((v) => v / 100) : undefined,
    },
    seedOf(r.id),
    r.beaten ? "gold" : skill ? skillOf(skill).hue : "cream",
  );
}

/** The last of anything, oldest first. */
const byAge = <T extends Filed>(rows: readonly T[]) => [...rows].sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0));

export interface Life {
  /** how many recordings are on it, ever */
  recordings: number;
  /** records that went gold, how many grooves are on this one, and which one it is (1 is the first) */
  gold: number;
  cut: number;
  /** the ids of the recordings on this record, the oldest first; and of each gold one */
  on: string[];
  golds: string[][];
  /** the bosses they have beaten, each cut in gold */
  beaten: ReadonlySet<string>;
  /** times round all forty five: nought until they are all done once */
  round: number;
  /** practices done this time round: a lesson's, 0 to 3, and a skill's, 0 to 9 */
  lessons: Record<string, number>;
  skills: Record<TraitId, number>;
  /** which practices of a lesson those are, because they need not be the first ones */
  practices: Record<string, number[]>;
  /** what the next recording is for, and how many more finish that skill */
  next: { lesson: Lesson; practice: number; skill: TraitId; left: number };
}

/**
 * Where somebody is.
 *
 * `focus` is the skill they said they notice first. `weakest` is the skills from
 * the one that needs most to the one that needs least (lib/trait-readings.ts),
 * and may be empty: nobody has a weakest skill before they have spoken.
 *
 * They stay on a skill until its nine are done, whether they were sent there or
 * went by themselves. Then the one they said, then the one that needs it most.
 */
export function lifeOf(filed: readonly Filed[], { focus = null, weakest = [] }: { focus?: TraitId | null; weakest?: readonly TraitId[] } = {}): Life {
  const rows = byAge(filed.filter(isOnRecord));
  const { gold, cut } = onRecord(rows.length);
  const ids = rows.map((r) => r.id);
  const golds = Array.from({ length: gold }, (_, k) => ids.slice(k * PER_RECORD, (k + 1) * PER_RECORD));

  const times = new Map<string, number>();
  for (const r of rows) {
    const p = parsePracticeId(r.lesson_id);
    if (p) times.set(`${p.lessonId}:${p.practice}`, (times.get(`${p.lessonId}:${p.practice}`) ?? 0) + 1);
  }
  const every = LESSONS.flatMap((l) => l.practices.map((_, i) => `${l.id}:${i + 1}`));
  const round = Math.min(...every.map((k) => times.get(k) ?? 0));
  const isDone = (lesson: Lesson, n: number) => (times.get(`${lesson.id}:${n}`) ?? 0) > round;

  const practices: Record<string, number[]> = {};
  const lessons: Record<string, number> = {};
  const skills = Object.fromEntries(SKILLS.map((k) => [k.id, 0])) as Record<TraitId, number>;
  for (const l of LESSONS) {
    practices[l.id] = l.practices.map((_, i) => i + 1).filter((n) => isDone(l, n));
    lessons[l.id] = practices[l.id].length;
    skills[l.trait] += lessons[l.id];
  }

  const open = (t: TraitId | null | undefined): t is TraitId => !!t && skills[t] < BAND;
  const last = rows.map((r) => skillFor(r.lesson_id)).filter((t) => t !== null).at(-1) ?? null;
  /* one they have begun and not finished is where they are; one they have not begun this time round is not */
  const skill = [last && skills[last] > 0 ? last : null, focus, ...weakest, ...SKILLS.map((k) => k.id)].find(open) ?? SKILLS[0].id;
  const lesson = LESSONS.find((l) => l.trait === skill && lessons[l.id] > 0 && lessons[l.id] < l.practices.length) ?? LESSONS.find((l) => l.trait === skill && lessons[l.id] < l.practices.length)!;
  const practice = lesson.practices.findIndex((_, i) => !practices[lesson.id].includes(i + 1)) + 1;

  return { recordings: rows.length, gold, cut, on: ids.slice(gold * PER_RECORD), golds, beaten: beatenBosses(rows), round, lessons, skills, practices, next: { lesson, practice, skill, left: BAND - skills[skill] } };
}

/** The last of the forty five closes the round, and all of it is still done until they next speak, as a full record stays on. */
export const isWhole = (life: Pick<Life, "round" | "skills">): boolean => life.round > 0 && SKILLS.every((k) => !life.skills[k.id]);

/** The grooves of some recordings, in the order asked, from whatever rows are to hand. One that has not been read yet is left out, never made up. */
export function groovesOf(ids: readonly string[], rows: readonly Said[], beaten?: ReadonlySet<string>): Groove[] {
  const by = new Map(rows.map((r) => [r.id, r]));
  return ids.flatMap((id) => { const r = by.get(id); return r ? [grooveFor(beaten?.has(id) ? { ...r, beaten: true } : r)] : []; });
}

const HUMS = new Set(["um", "uh", "er", "erm", "umm", "uhh", "ah", "hm", "hmm", "mm"]);
export const isHum = (word: string): boolean => HUMS.has(word.toLowerCase());
/**
 * What to call some of them: by the words that are in them, and by no other. "ums" where that is
 * all they are, "ums and likes" where there are both, "likes" where there is nothing else; and
 * where somebody's own word is among them (basically, you know) they are filler words, because
 * "7 ums and likes" over "3 um, 3 basically, 1 like" was a count that could not count. Which they
 * were stands beside it wherever there is room (lib/result-ums.ts `whichUms`).
 */
export function fillerWord(words: readonly string[], n: number): string {
  const rest = words.filter((w) => !isHum(w)), one = n === 1;
  if (!rest.length) return one ? "um" : "ums";
  if (rest.some((w) => w.toLowerCase() !== "like")) return one ? "filler word" : "filler words";
  if (rest.length === words.length) return one ? "like" : "likes";
  return one ? "um or like" : "ums and likes";
}
/** The same of the white marks on some recordings. */
export const markWord = (rows: readonly Pick<Said, "fillers">[], n: number): string => fillerWord(rows.flatMap((r) => (r.fillers ?? []).map((f) => f.word)), n);
