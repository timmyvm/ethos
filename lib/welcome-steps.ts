/**
 * The first run, as data: what comes after what, where somebody who comes back
 * lands, and what each thing they said does next. The screen is
 * app/welcome/FirstRun.tsx and the stage is components/press/Walk.tsx; nothing
 * is drawn here and nothing here needs a browser, so all of it is held by
 * lib/welcome-steps.test.ts.
 *
 * A hello, six short questions that answer back, and their own voice: fourteen
 * presses from the first page to the microphone. Every page asks for something. The
 * ones that only wanted Continue are gone, and what was good on them is on the page
 * either side.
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
export const WALK = ["landing", "hello", "goal", "level", "pains", "age", "daily", "remind", "start"] as const;
export type WalkId = (typeof WALK)[number];
export const stepNo = (id: WalkId): number => WALK.indexOf(id);

/** The ones that ask something. */
export const ASKED = ["goal", "level", "pains", "age", "daily", "start"] as const satisfies readonly WalkId[];
const NUMBERS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];
/** Under his hello: what is about to happen, all of it. The number comes from the list, never typed. */
export const QUICK = `${NUMBERS[ASKED.length]} questions, then you talk and I\u00a0count.`;

/** The questions, by the words over their answers. A screen reader hears the same ones. */
export const ASKS: Record<(typeof ASKED)[number], string> = {
  goal: "What do you want to be able to do?",
  level: "Talked to a room before?",
  pains: "What do you notice when you talk?",
  age: "How old are you?",
  daily: "How long will you talk each day?",
  start: "An easy one first,\nor a real one?",
};

/** Whichever of the two they pick. The next thing is the microphone. */
export const PICKED = "The first one’s never perfect. It’s the one to beat.";

/** The line at the top opens with two bars up, and seven or eight more stand up with each answer, as it is given. The last few stay dots: talking is the end of it. */
const FIRST = 0.04, EACH = 0.15;
export const barAt = (id: WalkId, answered = false): number | undefined => (stepNo(id) < stepNo("goal") ? undefined : FIRST + EACH * (ASKED.filter((q) => stepNo(q) < stepNo(id)).length + (answered ? 1 : 0)));

/** The screen after this one. `knock` is whether a reminder could ring on this phone and has not been settled: where it cannot, that screen is not there. */
export function onward(id: WalkId, knock: boolean): WalkId {
  const next = WALK[Math.min(WALK.length - 1, stepNo(id) + 1)];
  return next === "remind" && !knock ? "start" : next;
}
/** And the one before it. */
export function backward(id: WalkId, knock: boolean): WalkId {
  const last = WALK[Math.max(0, stepNo(id) - 1)];
  return last === "remind" && !knock ? "daily" : last;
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
 * age, and was never asked for minutes. One that has answered all of it opens on
 * the two topics, which are the door to the microphone. Nobody is ever past the
 * age without having given one.
 */
export function openAt(k: Kept, knock = false): WalkId {
  if (k.done) return !k.answers.ageBand ? "age" : !k.daily ? "daily" : "start";
  const id = WALK[Math.min(k.step, WALK.length - 1)];
  if (stepNo(id) > stepNo("age") && !k.answers.ageBand) return "age";
  return id === "remind" && !knock ? "start" : id;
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

/** Three months of it, from today: a minute is a groove, and forty five of them fill a record (lib/record.ts PER_RECORD, held by the test). */
const MONTHS_3 = 90, A_RECORD = 45;
export function inThreeMonths(minutes: Daily, now: Date): { minutes: number; records: number; say: string } {
  const all = minutes * MONTHS_3, records = all / A_RECORD;
  const by = new Date(now.getFullYear(), now.getMonth(), now.getDate() + MONTHS_3).toLocaleDateString("en-AU", { day: "numeric", month: "long" });
  return { minutes: all, records, say: `${minutes} minute${minutes > 1 ? "s" : ""} a day.\nThat’s ${records} records of you by ${by.replace(" ", "\u00a0")}.` };
}
