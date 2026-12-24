/**
 * Say it better, as its screens say it (app/say, app/say/test, components/say).
 * What counts, what is due and what was said is lib/say.ts; this is the words and
 * the few sums the screens need. No reads and no React (lib/say-view.test.ts).
 */

import { SAY_LIMITED, dayAhead, markIn, saidBetter, saidOn, timesUsed, type LineCheck, type SayLists, type SwapView, type TestResult } from "./say";
import { curly } from "./typeset";
import { MIN_TAKE_MS } from "./unheard";

/* ----------------------------------------------------------- the top of the page */

interface Count {
  /** the number that is the screen */
  n: number;
  /** it is theirs: they have said this many by themselves */
  earned: boolean;
  /** after it, in one sentence */
  words: string;
}

/**
 * The one number. How many they now say on their own, of all there are; and before
 * there is one of those, how many there are to say, because a nought would only be
 * telling them what they have not done.
 */
export function countOf({ n, m }: Pick<SayLists, "n" | "m">): Count {
  if (n === 0) return { n: m, earned: false, words: `better ${m === 1 ? "way" : "ways"} to say what you said. Say ${m === 1 ? "it" : "one"} in a recording and it counts.` };
  if (n === m) return { n, earned: true, words: `and you say ${m === 1 ? "it" : "every one"} on your own now. The next one comes from a recording.` };
  return { n, earned: true, words: `of ${m} you now say on your own` };
}

/** "yesterday", "on Monday", "on 12 Nov": the day they said something, in a sentence. */
export function onDay(at: string, now: Date = new Date()): string {
  const day = saidOn(at, now);
  return /^(today|yesterday)$/.test(day) ? day : `on ${day}`;
}

/** "Said it 6 times, last on Monday". Whatever it says, they said it. */
export function whenSaid(v: SwapView, now: Date = new Date()): string {
  const times = timesUsed(v.uses);
  const last = v.uses[0]?.createdAt;
  if (!last) return "Said it on your own";
  return times > 1 ? `Said it ${times} times, last ${onDay(last, now)}` : `Said it ${onDay(last, now)}`;
}

/** "tomorrow", "Saturday", "on 2 Dec" */
const comes = (due: string, today: string) => dayAhead(due, today).replace(/^(?=\d)/, "on ");
/** Under one they do not say yet: what there is to do about it, or when it comes round again. */
export const whenBack = (due: string, today: string): string => (due <= today ? "Try it today" : `Comes back ${comes(due, today)}`);

/** Today's few, beginning with the one they pressed. */
export function beginning<T extends { swap: { key: string } }>(few: readonly T[], key: string | null): T[] {
  const at = few.findIndex((v) => v.swap.key === key);
  return at < 1 ? [...few] : [few[at], ...few.slice(0, at), ...few.slice(at + 1)];
}

/* ------------------------------------------------------------- the line to say */

/** As much of a sentence as somebody can say in a breath, and read at the size of a heading. */
export const ROOM = 104;

/**
 * The part of a sentence that is worth saying again: all of it, or where people ran
 * on, the clause the phrase is in, cut between two words and marked where it was
 * cut. The phrase is always whole. What was said is never changed, only left out.
 */
export function around(sentence: string, phrase: string, room = ROOM): string {
  const text = sentence.trim();
  if (text.length <= room) return text;
  const at = markIn(text, phrase);
  if (!at) return `${text.slice(0, room).replace(/\s+\S*$/, "")}…`;
  const spare = Math.max(0, room - at.match.length);
  const before = at.before.length > spare * 0.4 ? lastWords(at.before, Math.max(spare * 0.4, spare - at.after.length)) : at.before;
  const after = at.after.length > spare - before.length ? firstWords(at.after, spare - before.length) : at.after;
  return `${before}${at.match}${after}`;
}
const firstWords = (s: string, room: number) => `${s.slice(0, room).replace(/\s+\S*$/, "").replace(/[,;:]$/, "")}…`;
/** from the start of a clause where there is one near enough, so it reads as a sentence */
function lastWords(s: string, room: number): string {
  const tail = s.slice(-Math.floor(room));
  const clause = tail.match(/[,;:]\s+(.*)$/s)?.[1];
  return `…${clause && clause.length > 12 ? clause : tail.replace(/^\S*\s+/, "")}`;
}

/** The sentence said the better way, as Demos says a line (components/press/Bubble.tsx): the better words are the ones to look at. */
export function hisLine(sentence: string | null, said: string, better: string): string {
  const at = sentence ? saidBetter(sentence, said, better) : null;
  return curly(at ? `${at.before}##${at.match}##${at.after}` : `##${better}##`);
}

/** How big it is set: the biggest words on the screen are still a few of them. */
export const sizeOf = (line: string): "s" | "m" | undefined => (line.length > 74 ? "s" : line.length > 42 ? "m" : undefined);

/** Over the mic: what is listened for, which is that what they said has gone. A long one is already on the screen, struck. */
export const askOver = (said: string): string => (said.length <= 16 ? `Say it without “${curly(said)}”` : "Say it without those words");

/* ----------------------------------------------------------- what came of it */

/** Where in their own line the better words were: the first slot of it, and the last. */
export function slotsOf(check: Pick<LineCheck, "at">, better: string, seconds: number, slots: number): [number, number] | null {
  if (check.at === null || !(seconds > 0)) return null;
  /* where it starts is Whisper's; a word is about a third of a second */
  const len = better.trim().split(/\s+/).length * 0.36;
  const from = Math.min(slots - 1, Math.floor((check.at / seconds) * slots));
  return [from, Math.min(slots - 1, Math.max(from, Math.ceil(((check.at + len) / seconds) * slots) - 1))];
}

/** What was heard, as a miss says it: the first few words. */
export function shortHeard(text: string): string {
  const words = text.replace(/[“”"]/g, "").trim().split(/\s+/);
  return words.length > 7 ? `${words.slice(0, 7).join(" ")}…` : words.join(" ").replace(/[.!?,]+$/, "");
}

/** `own` is a better way of their own (lib/another-way.ts): what they said has gone, and it is not ours that came instead. */
export type Answer = TestResult | "own";
/** What is kept of it: their own is said as much as ours is. */
export const keptAs = (answer: Answer): TestResult => (answer === "own" ? "said" : answer);
/** Over an answer, between that and the sentence said better, and under the sentence. */
export function answerWords(answer: Answer, p: { said: string; check: LineCheck | null; due: string; today: string }): { title: string; lead?: string; line: string } {
  const back = whenBack(p.due, p.today);
  /* short enough for one line on the smallest phone, where he stands right under it */
  const stuck = `Back ${comes(p.due, p.today)}, to see if it stuck.`;
  if (answer === "said") return { title: "Said it", line: stuck };
  if (answer === "own") return { title: `No “${p.said}”`, lead: "Another way:", line: stuck };
  if (answer === "shown") return { title: "It goes like this:", line: `${back}.` };
  return { title: p.check?.old ? `You said “${p.said}”` : `I heard “${shortHeard(p.check?.text ?? "")}”`, lead: "It goes like this:", line: `${back}.` };
}

/**
 * What can be said about a line that came to nothing, in the clock's place. The
 * screen is ready again; trying again is pressing Record. `unheard` is a mic that
 * heard nothing, and `unclear` one that heard somebody and got no words out of it:
 * nobody who spoke is told that they did not. `cut` is a line the phone ended (a
 * call, another app, the mic pulled out), which is no answer and never a miss.
 */
export type Trouble = "unheard" | "unclear" | "cut" | "short" | "failed" | "offline" | "limited";
export function troubleWords(t: Trouble, seconds: number): { title: string; line: string } {
  switch (t) {
    case "unheard": return { title: `${Math.max(1, Math.round(seconds))} second${Math.round(seconds) > 1 ? "s" : ""} of nothing`, line: "Is something covering the mic?" };
    case "unclear": return { title: "That didn’t come through", line: "Say it again, a little closer." };
    case "cut": return { title: "The mic cut out", line: "That one doesn’t count. Say it again." };
    case "short": return { title: "That was quick", line: `Under ${MIN_TAKE_MS / 1000} seconds is too short to hear.` };
    case "failed": return { title: "That didn’t go through", line: "Say it once more." };
    case "offline": return { title: "You’re offline", line: "I can’t hear you without a connection. You can still press Show me." };
    case "limited": return { title: curly(SAY_LIMITED.split(". ")[0]), line: "Try again later. You can still press Show me." };
  }
}
/** Whether Record could do anything about it now. */
export const canRecord = (t: Trouble | null, online: boolean): boolean => online && t !== "limited";

/* ---------------------------------------------------------------- the marks */

interface Mark { /** how tall, nought to one; null for one they do not say yet */ h: number | null }
/** As many marks as the row has room for on the smallest phone. */
export const MARKS = 48;
/**
 * A mark for each: a bar for one they now say, as tall as the times they have said it,
 * and the line's dot for one they do not say yet (components/press/Line.tsx).
 */
export function marksOf(lists: Pick<SayLists, "nowSay" | "due" | "learning">): Mark[] {
  const times = lists.nowSay.map((v) => Math.max(1, timesUsed(v.uses)));
  const top = Math.max(4, ...times);
  const bars = times.map((t) => ({ h: 0.4 + 0.6 * (t / top) }));
  const dots = Array.from({ length: lists.due.length + lists.learning.length }, () => ({ h: null }));
  const all = [...bars, ...dots];
  if (all.length <= MARKS) return all;
  /* more than fit: as much of the row stands as they say of the list */
  return Array.from({ length: MARKS }, (_, i) => all[Math.floor((i * all.length) / MARKS)]);
}
