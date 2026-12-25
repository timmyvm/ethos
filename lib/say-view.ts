/**
 * Say it better, as its screens say it (app/say, app/say/test, components/say).
 * What counts, what is due and what was said is lib/say.ts; this is the words and
 * the few sums the screens need. No reads and no React (lib/say-view.test.ts).
 */

import { dayWords } from "./log";
import { markIn, nowSays, saidBetter, saidOn, timesUsed, type LineCheck, type SayLists, type SwapView, type TestResult } from "./say";
import { curly } from "./typeset";

/* ----------------------------------------------------------- the line of them */

/** What the line says, over it: how many of them have stood up. There is no line until one has. */
export function lineSays({ n, m }: Pick<SayLists, "n" | "m">): string {
  if (n === m) return m === 1 ? "You say it on your own now" : `You say ${m === 2 ? "both" : `all ${m}`} on your own now`;
  return `You say ${n} of ${m} on your own now`;
}

export interface Place<V extends SwapView = SwapView> {
  /** whose place it is */
  v: V;
  /** how tall its bar stands, nought to one; null is a dot, for one they do not say yet */
  h: number | null;
}
/** As many places as a thumb can tell apart, and as the smallest phone has room for. */
export const PLACES = 48;
/**
 * A place for each: a bar for one they now say, as tall as the times they have said it, and a
 * dot for one they do not say yet. More than fit, and as much of the line stands as they say of
 * the list.
 */
export function placesOf<V extends SwapView>(lists: Pick<SayLists<V>, "nowSay" | "due" | "learning">): Place<V>[] {
  const top = Math.max(4, ...lists.nowSay.map((v) => timesUsed(v.uses)));
  const all: Place<V>[] = [...lists.nowSay, ...lists.due, ...lists.learning].map((v) => ({ v, h: nowSays(v) ? 0.42 + 0.58 * (Math.max(1, timesUsed(v.uses)) / top) : null }));
  return all.length <= PLACES ? all : Array.from({ length: PLACES }, (_, i) => all[Math.floor((i * all.length) / PLACES)]);
}

/** The two halves of the list. Until they say one of them there is only the one, and it says what it is for. */
export const NOW = "You say these now";
export const notYet = (n: number, m: number): string => (n > 0 ? "Not yet" : m === 1 ? "Next time, say this" : "Next time, say these");

/** The key at the foot: today's few, or where there is none left today, a recording, which is what makes one of them theirs. */
export const keySays = (due: number): string => (due === 0 ? "Talk for a minute" : due === 1 ? "Say it out loud" : `Say ${due} out loud`);

/** "yesterday", "on Monday", "on 12 Nov": the day they said something, in a sentence. */
export function onDay(at: string, now: Date = new Date()): string {
  const day = saidOn(at, now);
  return /^(today|yesterday)$/.test(day) ? day : `on ${day}`;
}

/** What a recording of theirs is called beside another of them: "You, on Sun 13 Dec", "You, yesterday". */
export function youOn(at: string, now: Date = new Date()): string {
  const day = dayWords(at, now);
  return `You, ${/^(Today|Yesterday)$/.test(day) ? day.toLowerCase() : `on ${day}`}`;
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

/** Their sentence said the better way, in the parts it is drawn in: the better words one at a time, because each has a place of its own on the rule. */
export interface Gap {
  before: string;
  /** what stands right up against the first of them and the last, and may not be parted from it: a quote, a comma */
  lead: string;
  words: string[];
  tail: string;
  after: string;
}
export function gapOf(sentence: string | null, said: string, better: string): Gap {
  /* its quotes are turned while it is whole: half of one does not know which way it faces */
  const at = sentence ? saidBetter(curly(sentence), said, curly(better)) : null;
  const words = (at?.match ?? curly(better)).trim().split(/\s+/);
  if (!at) return { before: "", lead: "", words, tail: "", after: "" };
  const { before, after } = at;
  const [lead, tail] = [/\S*$/.exec(before)![0], /^\S*/.exec(after)![0]];
  return { before: before.slice(0, before.length - lead.length), lead, words, tail, after: after.slice(tail.length) };
}
/** All of it, as it is said. */
export const wholeOf = ({ before, lead, words, tail, after }: Gap): string => `${before}${lead}${words.join(" ")}${tail}${after}`.trim();

/** How big it is set: a phrase with no sentence round it is the biggest thing on the screen, and a long sentence steps down once. */
export const sizeOf = (gap: Gap): "l" | "s" | undefined => (!gap.before && !gap.lead && !gap.tail && !gap.after ? "l" : wholeOf(gap).length > 84 ? "s" : undefined);

/** What is asked of them, over it. It is all there is to know: what they are reading is about to go. */
export const READ_IT = "Read it, then say it without looking";
export const LISTENING = "Listening back";

/* ----------------------------------------------------------- what came of it */

/** Where in their own line the better words were, in seconds. Where a line starts is Whisper's; a word is about a third of a second. */
export const betterAt = (check: Pick<LineCheck, "at">, better: string, seconds: number): { at: number; len: number } | null =>
  check.at === null || !(seconds > 0) ? null : { at: Math.min(check.at, seconds), len: Math.min(better.trim().split(/\s+/).length * 0.36, Math.max(0.2, seconds - check.at)) };

/** `own` is a better way of their own (lib/another-way.ts): what they said has gone, and it is not ours that came instead. */
export type Answer = TestResult | "own";
/** What is kept of it: their own is said as much as ours is. */
export const keptAs = (answer: Answer): TestResult => (answer === "own" ? "said" : answer);
/** It was said, ours or theirs. */
export const wasSaid = (answer: Answer | undefined): boolean => answer === "said" || answer === "own";

/** As many letters of somebody's words as a title has room for on one line. */
const TITLE_ROOM = 24;
/** What came of a line, over the sentence. A miss says what was heard, and never that it was wrong. */
export function answerSays(answer: Answer, said: string, check: Pick<LineCheck, "old" | "text"> | null): string {
  if (answer === "own") return "Said it your own way";
  if (answer !== "missed") return "Said it";
  if (check?.old) return said.length <= TITLE_ROOM ? `You said “${curly(said)}”` : "You said it the old way";
  return `I heard “${shortHeard(check?.text ?? "")}”`;
}
/** What was heard: the first few words of it, cut between two of them. */
export function shortHeard(text: string): string {
  const line = text.replace(/[“”"]/g, "").trim();
  if (line.length <= HEARD_ROOM + 3) return curly(line.replace(/[.!?,]+$/, ""));
  return `${curly(line.slice(0, HEARD_ROOM + 1).replace(/\s+\S*$/, "").replace(/[.!?,;:]+$/, ""))}…`;
}
const HEARD_ROOM = 19;

/**
 * A line that came to nothing. The screen is ready again, and trying again is pressing Record.
 * `unheard` is a mic that heard nothing, and `unclear` one that heard somebody and got no words
 * out of it: nobody who spoke is told that they did not. `cut` is a line the phone ended (a
 * call, another app, the mic pulled out), which is no answer and never a miss.
 */
export type Trouble = "unheard" | "unclear" | "cut" | "short" | "failed" | "offline" | "limited";
/** One line of it, in the place of what they were asked, on the narrowest phone too. */
export function troubleSays(t: Trouble, /** when he can hear them again: "4:12 pm" */ until: string | null = null): string {
  switch (t) {
    case "unheard": return "I heard nothing. Mic covered?";
    case "unclear": return "I missed that. Say it again.";
    case "cut": return "The mic cut out. Say it again.";
    case "short": return "That was quick. Say all of it.";
    case "failed": return "That didn’t send. Say it again.";
    case "offline": return "You’re offline. I can’t hear you.";
    case "limited": return until ? `My ears need a rest until ${until}.` : "My ears need a rest. Try later.";
  }
}
/** Whether Record could do anything about it now. */
export const canRecord = (t: Trouble | null, online: boolean): boolean => online && t !== "limited";

/* ------------------------------------------------------------- how they did */

/** Today's few are done. How many they said without looking; and where it was none, what becomes of them. */
export const endSays = (said: number, of: number): string => (said === 0 ? (of === 1 ? "It comes back tomorrow" : "They come back tomorrow") : `${said} of ${of}, without looking`);
/** The key, where there are some they have not said. */
export const againSays = (left: number, of: number): string => (left === of ? (of === 1 ? "Say it again" : "Say them again") : left === 1 ? "Say the other one again" : `Say the other ${left} again`);
