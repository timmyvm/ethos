/**
 * The first run, as data: what comes after what, what he counts, where somebody
 * who comes back lands, and what each thing they said does next. The screen is
 * app/welcome/FirstRun.tsx and the stage is components/press/Walk.tsx; nothing
 * is drawn here and nothing here needs a browser, so all of it is held by
 * lib/welcome-steps.test.ts.
 *
 * The order and the pace are Duolingo's on purpose (docs/duo/plan.md, section
 * 4): two lines of his own, questions with a flat beat between every one or two,
 * then the first thing they came to do, before anybody asks for an account.
 */

import type { TraitId } from "@/content/traits";
import { PAINS } from "@/content/portfolio";
import type { Answers, GoalId, StartId } from "./answers";
import type { Daily } from "./daily-goal";
import { reminderCopy } from "./reminder-copy";
import { localDayKey } from "./scored-left";
import { sendHour, windowHours } from "./send-time";

/**
 * Every screen, in order. A stored step is a place in this list
 * (lib/answers.ts WALK_LAYOUT): change the order and the layout goes up, with a
 * row that says where each old step went.
 */
export const WALK = ["landing", "hello", "quick", "goal", "building", "level", "pains", "age", "routine", "daily", "remind", "months", "start", "ready"] as const;
export type WalkId = (typeof WALK)[number];
export const stepNo = (id: WalkId): number => WALK.indexOf(id);

/** The ones that ask something. He says how many there are, and his counter goes up once for each. */
export const ASKED = ["goal", "level", "pains", "age", "daily", "start"] as const satisfies readonly WalkId[];
const NUMBERS = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];
/** The number comes from the list, never typed. */
export const QUICK = `**${NUMBERS[ASKED.length]} questions.**\nThen you talk and I count.`;

/** The questions, by the words over their answers. A screen reader hears the same ones. */
export const ASKS: Record<(typeof ASKED)[number], string> = {
  goal: "What do you want to be able to do?",
  level: "Talked to a room before?",
  pains: "What do you notice when you talk?",
  age: "How old are you?",
  daily: "How long will you talk each day?",
  start: "An easy one first,\nor a real one?",
};

/** The line opens with a few bars up and takes the rest in equal steps. It never says how many are left, and it is never full: talking is the end of it. */
const BARRED: readonly WalkId[] = ["goal", "level", "pains", "age", "routine", "daily", "remind", "months", "start"];
export const barAt = (id: WalkId): number | undefined => (BARRED.includes(id) ? 0.1 + (BARRED.indexOf(id) * 0.86) / BARRED.length : undefined);

/** What his counter says: a click for every question behind them, and one for this one once it has an answer. */
export const countAt = (id: WalkId, answered: boolean): number => ASKED.filter((q) => stepNo(q) < stepNo(id)).length + (answered ? 1 : 0);

/** The one screen that moves on by itself: going back goes past it. */
const WAITS: readonly WalkId[] = ["building"];

/** The screen after this one. `knock` is whether a reminder could ring on this phone and has not been settled: where it cannot, that screen is not there. */
export function onward(id: WalkId, knock: boolean): WalkId {
  const next = WALK[Math.min(WALK.length - 1, stepNo(id) + 1)];
  return next === "remind" && !knock ? onward(next, knock) : next;
}
/** And the one before it. */
export function backward(id: WalkId, knock: boolean): WalkId {
  const last = WALK[Math.max(0, stepNo(id) - 1)];
  return WAITS.includes(last) || (last === "remind" && !knock) ? backward(last, knock) : last;
}

export interface Kept {
  step: number;
  done: boolean;
  answers: Pick<Answers, "ageBand">;
  daily: Daily | null;
  start: StartId | null;
}
/**
 * Where a stored walk opens.
 *
 * One part way through opens where it was left. A finished one opens on what it
 * was never asked: somebody who finished an older walk may have skipped their
 * age, and was never asked for minutes. Nobody is ever past the age without
 * having given one.
 */
export function openAt(k: Kept): WalkId {
  if (k.done) return !k.answers.ageBand ? "age" : !k.daily ? "routine" : !k.start ? "start" : "ready";
  const id = WALK[Math.min(k.step, WALK.length - 1)];
  return stepNo(id) > stepNo("age") && !k.answers.ageBand ? "age" : id;
}

/* --------------------------------------------------------- the first recording */

interface Start { topic: string; seconds: 30 | 60; label: string; note: string }
/** The easy one is everybody's. */
export const EASY: Start = { topic: "t95", seconds: 30, label: "Your morning routine", note: "Easy. Breakfast counts." };
/** The real one is for what they said they want to be able to do, and nobody has to know a thing to answer it. The last is for somebody an older walk never asked. */
export const REAL: Record<GoalId | "unsaid", Start> = {
  sharper: { topic: "t25", seconds: 60, label: "Talent or effort?", note: "Real. You have to pick a side." },
  present: { topic: "t52", seconds: 60, label: "Pitch a four-day week", note: "Real. Sell it to the whole room." },
  feet: { topic: "t97", seconds: 60, label: "Right or kind?", note: "Real. You can’t say both." },
  anyone: { topic: "t161", seconds: 60, label: "Is small talk a waste?", note: "Real. Pretend we just met." },
  unsaid: { topic: "t77", seconds: 60, label: "Respected or liked?", note: "Real. You have to pick a side." },
};
/** The two he offers. All of them are among the 365 (lib/topics.ts), and each is asked for as long as it says. */
export const startsFor = (goal: Answers["goal"]): Record<StartId, Start> => ({ easy: EASY, real: REAL[goal ?? "unsaid"] });
/** The one he would pick: the harder one only for somebody who talks to rooms for a living. */
export const hisPick = (level: Answers["level"]): StartId => (level === "often" ? "real" : "easy");

/** The skill a record starts on: the first thing they said they notice, or the one the app teaches first. */
export const firstSkill = (pains: Answers["pains"]): TraitId => PAINS.find((p) => p.id === pains[0])?.trait ?? "fillers";
/** The first lesson of each skill (content/lessons.ts, held by the test), spelt here so this screen does not carry all fifteen. */
export const FIRST_LESSON: Record<TraitId, string> = { fillers: "the-cold-open", pause: "the-landing", repairs: "finish-it", pace: "room-to-land", range: "name-it-once" };

/**
 * Where "Let's hear it" goes: the first practice of the skill they named, on the
 * topic they picked, for as long as they picked. `first=1` tells the recorder
 * it is their first: no meter, no video switch, and Not now goes home.
 */
export function firstRecordingHref({ goal, pains }: Pick<Answers, "goal" | "pains">, start: StartId | null): string {
  const { topic, seconds } = startsFor(goal)[start ?? "easy"];
  return `/rep?${new URLSearchParams({ lesson: FIRST_LESSON[firstSkill(pains)], q: "1", topic, goal: String(seconds), first: "1" })}`;
}

/* ------------------------------------------------------------- the topics going by */

/** All of them, one for every day of a year (lib/topics.ts, held by the test). */
export const TOPIC_COUNT = 365;
/** Real ones, that go past while he picks, each short enough to be read whole on the smallest phone. */
const PASSING: readonly { id: string; text: string }[] = [
  { id: "t193", text: "The best place to think" },
  { id: "t349", text: "The best decade for music" },
  { id: "t233", text: "The most underrated animal" },
  { id: "t237", text: "The best age to be" },
  { id: "t162", text: "The night before a big day" },
  { id: "t293", text: "The best smell in the world" },
  { id: "t24", text: "Pitch a new public holiday" },
  { id: "t254", text: "The fairest person you know" },
  { id: "t41", text: "A trend you hope disappears" },
  { id: "t32", text: "Pitch a habit you swear by" },
  { id: "t128", text: "Pitch a fairer way to queue" },
  { id: "t56", text: "Pitch your favourite season" },
];
/** He says he is picking two, so it stops twice: on the easy one, and then on theirs, which are the two they are about to be offered. */
export function reelFor(goal: Answers["goal"]): { topics: readonly { id: string; text: string }[]; stops: readonly [easy: number, real: number] } {
  const { easy, real } = startsFor(goal);
  const it = ({ topic, label }: Start) => ({ id: topic, text: label });
  return { topics: [...PASSING.slice(0, 7), it(easy), ...PASSING.slice(7, 10), it(real), ...PASSING.slice(10)], stops: [7, 11] };
}

/* ------------------------------------------------------------------ the reminder */

/** The hour a yes sets, and Settings shows as "6 to 8 pm" (lib/time-label.ts). */
export const KNOCK_HOUR = 18;
const twelve = (h: number) => (h % 12 === 0 ? 12 : h % 12);
/**
 * What he asks, and the message exactly as it will arrive.
 *
 * A reminder comes inside a window, at the hour somebody is likeliest to be at
 * home and talking (lib/send-time.ts), so he asks for the window and the
 * message says the hour: "6 o'clock" would have been a promise the reminder
 * does not keep. The message is tomorrow's, because today they are about to
 * talk, and it is worded by the same function that words the real one.
 */
export function knock({ hour = KNOCK_HOUR, quietFrom, quietTo, now }: { hour?: number; quietFrom: number; quietTo: number; now: Date }): { say: string; title: string; body: string } | null {
  const hours = windowHours(hour, quietFrom, quietTo);
  if (!hours.length) return null;
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const at = sendHour(hours, day.getDay() === 0 || day.getDay() === 6, []);
  const when = hours.length > 1 ? `between ${twelve(hours[0])} and ${twelve(hours[hours.length - 1])}` : `at ${twelve(hours[0])}`;
  return { say: `Can I knock ${when}?\nOnce a day, tops.`, ...reminderCopy({ hour: at, onTime: true, last: null, day: localDayKey(day) }) };
}

/* ---------------------------------------------------------------------- the sums */

const WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** Seven days of what they just said they would do, counting today. */
export const inAWeek = (minutes: Daily, now: Date) => ({
  say: `##${minutes * 7} minutes## out loud by ${WEEK[(now.getDay() + 6) % 7]}.`,
  days: WEEK.map((_, i) => WEEK[(now.getDay() + i) % 7]),
});
/** Three months of it: a minute is a groove, and forty five fill a record (lib/record.ts). */
export const inThreeMonths = (minutes: Daily) => ({ minutes: minutes * 90, records: { 1: "two", 2: "four", 3: "six" }[minutes] });
