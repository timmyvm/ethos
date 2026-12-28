/**
 * The introduction's answers (DECISIONS #232), on this device.
 *
 * Given before any session exists, so they live in localStorage first,
 * with the step the walk reached, so a refresh resumes where it was.
 * `lib/answers-sync.ts` moves them to the account once one exists.
 * Every field is validated against `content/portfolio.ts` on read, so
 * an edited or stale value can never reach a screen.
 */

import {
  AGE_BANDS,
  CONTEXTS,
  GOALS,
  LEVELS,
  PAINS,
  TIMES,
} from "@/content/portfolio";
import { phoneStore } from "./store";

type AgeBandId = (typeof AGE_BANDS)[number]["id"];
export type GoalId = (typeof GOALS)[number]["id"];
export type PainId = (typeof PAINS)[number]["id"];
type LevelId = (typeof LEVELS)[number]["id"];
type ContextId = (typeof CONTEXTS)[number]["id"];
type TimeId = (typeof TIMES)[number]["id"];

/** Up to three: more than that is a list, not a focus. */
export const MAX_PAINS = 3;

/** The two first recordings he offers (lib/welcome-steps.ts STARTS). */
export type StartId = "easy" | "real";

/**
 * The cap on what they call themselves. One number, here rather than in
 * `lib/client-data.ts`, because the same string is now an introduction
 * answer AND `profiles.display_name`, and two caps on one string is a
 * bug waiting for a 25-character name.
 */
export const MAX_NAME = 24;
/** Under the name, on You and in Settings, while there is no network to save it on. */
export const NAME_OFFLINE = "You’re offline, so this can’t be saved yet.";

export interface Answers {
  /** What Demos calls them. Given before any account exists. */
  name: string | null;
  ageBand: AgeBandId | null;
  goal: GoalId | null;
  pains: PainId[];
  level: LevelId | null;
  context: ContextId | null;
  /**
   * When the daily nudge fires. Kept HERE as well as in prefs, because
   * prefs only knows the hour and "no reminder" and "not asked yet" are
   * both a null hour — and a walk has to know whether its seventh
   * question was answered.
   */
  time: TimeId | null;
}

export interface OnboardingState {
  answers: Answers;
  /** The walk's step, so a refresh lands where it left off (lib/welcome-steps.ts WALK). */
  step: number;
  /** Everything has been asked: the walk is finished, and what is left is to talk. */
  done: boolean;
  /**
   * "Not sure yet" to what they notice. It is an answer and not a pain, so it
   * is kept here, on this phone, only so going back shows it ticked.
   */
  unsure: boolean;
  /** The first recording they picked, until they have made it. */
  start: StartId | null;
  /**
   * The answers as they stand have gone up since they last changed: a
   * change made here waits for the account signed in to hear it.
   */
  synced: boolean;
  /**
   * Every account this device's finished walk has been settled with
   * (#499), by user id: the answers went up to it, or it had finished
   * the introduction itself and kept its own. One mark per account, not
   * one per device, so each account this device signs into gets the
   * walk once (lib/answers-sync.ts).
   */
  syncedTo: string[];
  /** Whose answers these are, by user id. Null until an account has heard them, and on a phone from before this was kept. */
  whose: string | null;
  /** What was changed here since an account last heard all of it. Only that goes up to one with answers of its own. */
  owed: Owed[];
}
/** An answer, or the minutes a day, which are kept beside them (lib/daily-goal.ts). */
export type Owed = keyof Answers | "daily";

export const EMPTY_ANSWERS: Answers = {
  name: null,
  ageBand: null,
  goal: null,
  pains: [],
  level: null,
  context: null,
  time: null,
};

export const EMPTY_STATE: OnboardingState = {
  answers: EMPTY_ANSWERS,
  step: 0,
  done: false,
  unsure: false,
  start: null,
  synced: false,
  syncedTo: [],
  whose: null,
  owed: [],
};

/**
 * The most accounts one device remembers settling with. A phone shared
 * by a household is a handful; past this the oldest is dropped, and an
 * account dropped and met again is read again, never written over.
 */
export const MAX_SYNCED_TO = 24;

/** User ids, deduplicated, newest last, capped. Anything else is dropped. */
function cleanSyncedTo(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const ids = raw.filter((id): id is string => typeof id === "string" && id.length > 0 && id.length <= 64);
  return ids.filter((id, i) => ids.lastIndexOf(id) === i).slice(-MAX_SYNCED_TO);
}

const has = (list: readonly { id: string }[], v: unknown) =>
  typeof v === "string" && list.some((x) => x.id === v);

export const isAgeBand = (v: unknown): v is AgeBandId => has(AGE_BANDS, v);
export const isGoal = (v: unknown): v is GoalId => has(GOALS, v);
export const isPain = (v: unknown): v is PainId => has(PAINS, v);
export const isLevel = (v: unknown): v is LevelId => has(LEVELS, v);
const isContext = (v: unknown): v is ContextId => has(CONTEXTS, v);
const isTime = (v: unknown): v is TimeId => has(TIMES, v);

/** Trimmed, capped, and blank is the same as never answered. */
export function cleanName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const clean = raw.trim().slice(0, MAX_NAME).trim();
  return clean.length > 0 ? clean : null;
}

/** Anything unknown becomes null; pains are deduplicated and capped. */
export function cleanAnswers(raw: Partial<Answers> | null | undefined): Answers {
  const pains = Array.isArray(raw?.pains)
    ? raw!.pains.filter(isPain).filter((p, i, all) => all.indexOf(p) === i).slice(0, MAX_PAINS)
    : [];
  return {
    name: cleanName(raw?.name),
    ageBand: isAgeBand(raw?.ageBand) ? raw!.ageBand : null,
    goal: isGoal(raw?.goal) ? raw!.goal : null,
    pains,
    level: isLevel(raw?.level) ? raw!.level : null,
    context: isContext(raw?.context) ? raw!.context : null,
    time: isTime(raw?.time) ? raw!.time : null,
  };
}

const KEYS = Object.keys(EMPTY_ANSWERS) as (keyof Answers)[];
const isOwed = (v: unknown): v is Owed => v === "daily" || KEYS.some((k) => k === v);
/** Which answers are not the same in both. */
export const changedIn = (a: Answers, b: Answers): (keyof Answers)[] => KEYS.filter((k) => String(a[k]) !== String(b[k]));

export function answered(a: Answers): boolean {
  return (
    a.name !== null ||
    a.ageBand !== null ||
    a.goal !== null ||
    a.pains.length > 0 ||
    a.level !== null ||
    a.context !== null ||
    a.time !== null
  );
}

const KEY = "ethos.onboarding";

/**
 * The walk the stored step counts in. Layout 5 is today's (lib/welcome-steps.ts
 * WALK, whose order this counts in). Layout 4 had five pages more, which asked for
 * nothing. Layout 3 (#501) opened on the room: the room 0, the name 1, the age 2,
 * what you notice 3, how much you've practised 4, the hour or the plan being made 5,
 * the plan 6, the account ask 7. Layout 2 had seven questions and a beat, and a step
 * with no mark is older still, when three pitch screens stood where the room did.
 */
export const WALK_LAYOUT = 5;

/**
 * Layout 2's steps in layout 3 (#501).
 *
 *   room name age goal pains level place beat hour plan ask
 *    0    1    2   3    4     5     6     7    8    9    10
 *    0    1    2   3    3     4     5     5    5    6    7
 */
const FROM_LAYOUT_2 = [0, 1, 2, 3, 3, 4, 5, 5, 5, 6, 7] as const;

/**
 * Layout 4's steps in today's walk. Whoever was on one of the five that have gone
 * lands on the page that took it up: "Six questions" is under his hello, the topics
 * going by led to the level, what a minute a day comes to is on the page that asks for
 * the minutes, and the two topics are the last page before the microphone.
 *
 *   landing hello quick goal building level pains age routine daily remind months start ready
 *      0      1     2    3      4       5     6    7     8      9     10     11    12    13
 *      0      1     1    2      3       3     4    5     6      6      7      6     8     8
 */
const FROM_LAYOUT_4 = [0, 1, 1, 2, 3, 3, 4, 5, 6, 6, 7, 6, 8, 8] as const;

/**
 * Layout 3's steps in layout 4. Its door is the landing. Somebody part way
 * through its questions starts at the first of the new ones (3, what they want to be
 * able to do), which it never asked; what they did answer is still ticked when
 * they come to it. Somebody who had got to its plan has answered everything it
 * had, and goes on at "Let's find you a minute" (8), which it never asked
 * either.
 *
 *   room name age pains level hour plan ask
 *    0    1    2    3     4    5    6    7
 *    0    3    3    3     3    3    8    8
 */
const FROM_LAYOUT_3 = [0, 3, 3, 3, 3, 3, 8, 8] as const;

/** A stored step in today's walk: somebody who left an older one part way lands on the screen that took its place. */
export function stepFromStore(step: number, layout: unknown): number {
  if (layout === WALK_LAYOUT) return step;
  const from = (map: readonly number[], n: number) => map[Math.min(n, map.length - 1)];
  if (layout === 4) return from(FROM_LAYOUT_4, step);
  const three = layout === 3 ? step : from(FROM_LAYOUT_2, layout === 2 ? step : step <= 2 ? 0 : step - 2);
  return from(FROM_LAYOUT_4, from(FROM_LAYOUT_3, three));
}

const isStart = (v: unknown): v is StartId => v === "easy" || v === "real";

export function readOnboarding(): OnboardingState {
  try {
    const raw = phoneStore.getItem(KEY);
    if (!raw) return EMPTY_STATE;
    const p = JSON.parse(raw) as Partial<OnboardingState> & { walk?: unknown };
    return {
      answers: cleanAnswers(p.answers),
      step: Number.isInteger(p.step) && (p.step as number) >= 0 ? stepFromStore(p.step as number, p.walk) : 0,
      done: p.done === true,
      unsure: p.unsure === true,
      start: isStart(p.start) ? p.start : null,
      synced: p.synced === true,
      syncedTo: cleanSyncedTo(p.syncedTo),
      whose: typeof p.whose === "string" && p.whose ? p.whose : null,
      owed: Array.isArray(p.owed) ? p.owed.filter(isOwed) : [],
    };
  } catch {
    return EMPTY_STATE;
  }
}

/**
 * A changed answer is unsynced, and owed, until the account hears it; a
 * caller that only moves the step, or marks the sync, says so explicitly,
 * and so does one that has told the account itself (a name saved in
 * Settings). The accounts already settled with stay settled: a change goes
 * up to the account it was made under, never to every account this device
 * met. A walk no account has heard owes nothing: all of it goes.
 */
export function writeOnboarding(patch: Partial<OnboardingState>): OnboardingState {
  const current = readOnboarding();
  const answers = patch.answers ? cleanAnswers(patch.answers) : current.answers;
  const synced = patch.synced ?? (patch.answers ? false : current.synced);
  const syncedTo = patch.syncedTo ? cleanSyncedTo(patch.syncedTo) : current.syncedTo;
  const moved = patch.synced === undefined ? changedIn(answers, current.answers) : [];
  const next: OnboardingState = {
    ...current,
    ...patch,
    answers,
    synced,
    syncedTo,
    owed: synced || !syncedTo.length ? [] : [...new Set([...(patch.owed ?? current.owed), ...moved])],
  };
  /* Marked with today's walk, so the step is never moved twice. */
  phoneStore.setItem(KEY, JSON.stringify({ ...next, walk: WALK_LAYOUT }));
  return next;
}

/** The name on this phone, for whoever is signed in (`who`, lib/held.ts `phoneAccount`): their own, or one no account has heard yet. Never the last person's. */
export function nameHere(who: string | null): string | null {
  const { answers, whose } = readOnboarding();
  return whose === null || whose === who ? answers.name : null;
}

/**
 * Nothing of the walk is left on this phone. Somebody who says they are under
 * 16 has answered three questions by then, and none of it is kept
 * (lib/age-gate.ts).
 */
export const forgetWalk = (): void => phoneStore.removeItem(KEY);
