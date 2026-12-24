/**
 * Hostile Q&A in words, and the little that has to be worked out to draw it
 * (app/hostile/page.tsx, components/hostile). Pure, and only that page reads it:
 * lib/hostile.ts is on Today, in the Log and in the recorder for its constants,
 * and none of those needs any of this.
 *
 * Demos says most of it, in the first person, because the whole game is him
 * across the table from you. What happened to a recording is said the way the
 * recorder says it (lib/take-outcome.ts, lib/rep-screen.ts), in the same words.
 */

import { problemMailto } from "@/content/settings-help";
import { nextRound } from "./allowance-copy";
import { BAND_WORD, bandOf, type Band } from "./dimension-rows";
import { FILLER_LEAD_S, FILLER_TAIL_S } from "./glance";
import type { HeardMoment } from "./heard";
import { ANSWER_SECONDS, HOSTILE_FREE_ROUNDS, HOSTILE_ROUNDS, TAKE_SECONDS, quoteAppears, type HostileVerdict, type HostileVerdictDimension } from "./hostile";
import type { Word } from "./metrics";
import { clock, micLostLine, type AboutMinute } from "./rep-screen";
import { hostileWon } from "./sound-recipes";
import { EMAIL_US, ONLY_HERE, RECORD_NEW, SEND_AGAIN, WAITING_FOR_NETWORK, limitWindow, reopensAt, takeOutcome, type TakeOutcome } from "./take-outcome";
import { backAt, clockTime } from "./time-label";
import { asTitle } from "./title";
import { curly } from "./typeset";

/* ------------------------------------------------------------ the sides */

/** For it or against it. It is only between the two of them: he argues with what was said, whichever it was. */
export type Side = "for" | "against";
export const SIDES: readonly { value: Side; label: string }[] = [
  { value: "for", label: "For" },
  { value: "against", label: "Against" },
];
export const otherSide = (side: Side): Side => (side === "for" ? "against" : "for");

const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
/** before there is a side */
export const TAKE_A_SIDE = "Take a side. I’ll take the other.";
/** he takes the one that is left, and says how many times he will push */
export const takesOther = (yours: Side): string => `Then I’m ${otherSide(yours)} it. I’ll push back ${times(HOSTILE_ROUNDS)}.`;
/** the one thing to do, while they open */
export const openWith = (yours: Side): string => `You’re ${yours} it. Say so, then say why.`;
/** how the two of them stand, while it is being settled */
export const standOff = (yours: Side): string => `You’re ${yours} it. I’m not.`;
/** and while they answer him: what the verdict asks of an answer, in the order it asks it */
export const ANSWER_WITH = "Answer it first. Then hold your side.";
/** Whose question it is (#563): his are written by a model from what they said. */
export const AI_QUESTION = "AI-generated question";

/** Which of theirs this is: the opening, and then an answer to each of his. */
export const turnName = (turn: number): string => (turn === 0 ? "Your opening" : `Answer ${turn} of ${HOSTILE_ROUNDS}`);
/** How long one runs. */
export const turnSeconds = (turn: number): number => (turn === 0 ? TAKE_SECONDS : ANSWER_SECONDS);
const lengthOf = (seconds: number) => (seconds === 60 ? "a minute" : `${seconds} seconds`);

/** The one line over the key, the first of these that is true. */
export function overKey(p: { waiting: boolean; blocked: boolean; /** when the next round opens, where there are none left */ next: string | null; online: boolean; turn: number; side: Side | null }): { text: string; kind: "wait" | "blocked" | "spent" | "offline" | "side" | "talk" } {
  if (p.waiting) return { kind: "wait", text: "Waiting for the mic" };
  if (p.blocked) return { kind: "blocked", text: "Press to try again" };
  if (p.next) return { kind: "spent", text: nextRound(p.next) };
  if (!p.online) return { kind: "offline", text: p.turn === 0 ? "I need the internet to argue" : "You’re offline. It’s kept here and sent when you’re back" };
  /* TAKE_A_SIDE has just said it, over the two of them */
  if (p.turn === 0 && !p.side) return { kind: "side", text: "" };
  return { kind: "talk", text: `Talk for ${lengthOf(turnSeconds(p.turn))}` };
}

/** All of a day's rounds had. He is worn out, and that is on him. */
export const WORN_OUT = `${HOSTILE_FREE_ROUNDS} rounds down.\nI need a lie down.`;
/** One was made that the server had no round for. It is not thrown away: it is on this screen, and goes to him when a round opens. */
export const turnedAway = (seconds: number): string => `I never heard your ${clock(seconds)}. Keep this screen open and I’ll hear it when I’m up.`;

/* ---------------------------------------------- a minute that came to nothing */

/** Stopped before there was anything to hear, or let go while they were being asked whether they were leaving. */
export function stoppedShort(seconds: number, turn: number): AboutMinute {
  return { title: `Stopped at ${clock(Math.max(1, Math.round(seconds)))}`, line: turn === 0 ? "Nothing was sent, and you keep the round." : "Nothing was sent. The question stands." };
}

/** Sent, and there were not enough words in it to argue with; or none at all, which is the mic and is said as the recorder says it. */
export function notEnough(p: { words: number | null; seconds: number; turn: number }): AboutMinute & { nothing: boolean } {
  if (p.words === 0) {
    const { title, body } = takeOutcome({ status: 422, data: { unheard: true }, online: true, tries: 1, now: new Date(0), seconds: p.seconds });
    return { title, line: body, nothing: true };
  }
  /* how many it was, where the server said: he is not calling anything short that he has not counted */
  const title = p.words === null ? "Too few words" : `Only ${p.words} word${p.words === 1 ? "" : "s"}`;
  return { title, line: p.turn === 0 ? "Not enough to argue with. You keep the round." : "Not enough for an answer. The question stands.", nothing: false };
}

/* ------------------------------------------------------------- he thinks */

/** Where the mic went before Stop, and why as far as a page can tell (lib/rep-screen.ts). */
export interface Lost { at: number; why: "hidden" | "mic" }

const WAITS = {
  question: { says: ["My turn", "Looking for the weak spot", "Give me a second"], long: "Still thinking" },
  verdict: { says: ["Let me weigh that up", "Your opening, then both answers", "Give me a second"], long: "Still weighing it up" },
} as const;
/** How long each stands, and when it has been long enough to say how long. */
export const WAIT_STEP_MS = 3400;
export const WAIT_LONG_MS = 15_000;

/** What he is doing with what they said, and nothing about it that is not known: no hole found before there is one. */
export function thinks(p: { about: keyof typeof WAITS; ms: number; lost?: Lost | null }): { title: string; line: string | null } {
  const { says, long } = WAITS[p.about];
  if (p.ms >= WAIT_LONG_MS) return { title: long, line: `${clock(p.ms / 1000)} so far. Keep this screen open.` };
  const at = Math.min(says.length - 1, Math.floor(p.ms / WAIT_STEP_MS));
  if (p.lost && at === 0) return { title: asTitle(micLostLine(p.lost)), line: "I have everything before that." };
  return { title: says[at], line: null };
}

/* ----------------------------------------------------- it did not come back */

/** Where the support mail says it came from. */
export const MAIL_WHERE = { send: "Hostile Q&A, not sent", verdict: "Hostile Q&A, verdict" } as const;
const mail = (where: string) => ({ kind: "email" as const, label: EMAIL_US, href: problemMailto(where) });

/**
 * A recording that did not go through. It is the recorder's own answer, for one
 * that only this screen has (lib/take-outcome.ts, `held: false`): what happened,
 * what it means for the recording, and the one thing that can work now. A new one
 * in its place is offered by name, because here it is a turn in a round and not a
 * recording to look after.
 */
export function notSent(p: { status: number; data: unknown; online: boolean; now: Date; seconds: number; clock?: (d: Date) => string; leave: { href: string; label: string } }): TakeOutcome {
  const told = takeOutcome({ ...p, tries: 1, held: false });
  /* its words are kept with a keyboard's quotes, and drawn with real ones */
  const o = { ...told, title: curly(told.title), body: curly(told.body) };
  if (!o.kept) return { ...o, links: o.links.map((l) => (l.kind === "email" ? mail(MAIL_WHERE.send) : l)) };
  /* At a limit a new one would not go either, and the way out is the mark at the top, which asks first: this is nowhere else. */
  if (o.cause === "limit-day" || o.cause === "limit-hour") return { ...o, links: [] };
  if (o.cause === "guest-full") {
    /* An account is the way on now; and it still goes from here, by itself, when there is room again. */
    const at = reopensAt((p.data as { retryAfterS?: number } | null)?.retryAfterS, p.now);
    return { ...o, links: [], body: at ? `${o.body} ${ONLY_HERE}. It sends ${backAt(at, p.now, p.clock ?? clockTime)}.` : o.body, sendsAt: at };
  }
  return { ...o, links: [{ kind: "record", label: RECORD_NEW }, ...o.links.filter((l) => l.kind === "email").map(() => mail(MAIL_WHERE.send))] };
}

/** The verdict did not come. Every recording is with him already, so it is only asked for again and nothing is ever sent twice. At a limit it says when, and it is asked for then. */
export function noVerdict(p: { online: boolean; status?: number; data?: unknown; now?: Date; clock?: (d: Date) => string }): TakeOutcome {
  const now = p.now ?? new Date();
  const at = p.online && p.status === 429 ? reopensAt((p.data as { retryAfterS?: number } | null)?.retryAfterS, now) : null;
  if (at) {
    const when = backAt(at, now, p.clock ?? clockTime);
    const day = limitWindow(p.data) === "day";
    return {
      cause: day ? "limit-day" : "limit-hour",
      kept: true,
      held: false,
      title: "The verdict didn’t come back",
      body: `${day ? "That’s today’s practice limit." : "That’s a lot of practice in one hour."} Keep this screen open and it comes ${when}.`,
      tap: { kind: "send", label: `Comes ${when}`, disabled: true },
      links: [],
      play: SEND_AGAIN,
      sendsAt: at,
    };
  }
  return {
    cause: p.online ? "server" : "offline",
    kept: true,
    held: false,
    title: "The verdict didn’t come back",
    body: p.online ? "Your opening and both answers are still on this screen. Ask him again." : "You’re offline. Your opening and both answers are still on this screen.",
    tap: { kind: "send", label: p.online ? "Get the verdict" : WAITING_FOR_NETWORK, disabled: !p.online },
    links: p.online ? [mail(MAIL_WHERE.verdict)] : [],
    play: SEND_AGAIN,
    sendsAt: null,
  };
}

/* ---------------------------------------------------------- on the way out */

/** What leaving takes with it, and what it does not. `at` is where the last recording is: being made, on its way to him, stuck on this screen, or with him. `inLog` is whether the opening is stored yet: null while it is still going. */
export function leaveRound(p: { turn: number; at: "live" | "sending" | "kept" | "his"; /** on a plan that counts rounds */ counted: boolean; inLog: boolean | null }): { title: string; line: string; stay: string } {
  const stay = p.at === "live" ? "Keep talking" : "Stay";
  if (p.turn === 0) {
    const round = !p.counted ? "" : p.at === "sending" ? "He’s reading it now, so the round is used." : "You keep the round.";
    return { title: "Leave this one?", line: [p.at === "kept" ? "It’s only on this screen, so it goes." : "This recording goes.", round].filter(Boolean).join(" "), stay };
  }
  const log = p.inLog === false ? "" : p.inLog ? "Your opening stays in your Log." : "Your opening still goes to your Log.";
  return { title: "Leave this round?", line: [p.counted ? "You’d go without a verdict, and the round is used." : "You’d go without a verdict.", log].filter(Boolean).join(" "), stay };
}

/* ------------------------------------------------------------ the verdict */

/** How it went, in the words of somebody who was pushing. Never smug: what was not held is only ground given. */
export function outcome(v: HostileVerdict): { score: number; won: boolean; title: string } {
  const score = v.held.score;
  const won = hostileWon(score);
  return { score, won, title: score >= 95 ? "You didn’t give an inch" : won ? "You held your ground" : bandOf(score) === "okay" ? "You held most of it" : "You gave some ground" };
}

/**
 * The tug of it, as how much of the ground is theirs after each move, out of a
 * hundred: he pushes and they push back, once for each question he asked, and it
 * stops where the verdict says. Only the last of them is a number anybody is told.
 */
export function tug(score: number, rounds: number = HOSTILE_ROUNDS): number[] {
  const at = (n: number) => Math.max(4, Math.min(100, Math.round(n)));
  const moves: number[] = [];
  for (let i = 0; i < rounds; i++) {
    const last = i === rounds - 1;
    moves.push(at(score - (last ? 18 : 30)));
    moves.push(last ? Math.max(0, Math.min(100, score)) : at(score + 9));
  }
  return moves;
}

/** Somebody's own words, with the recording they are in and the second they were said at where the phone knows it. */
export interface Where { turn: number; at: number | null; until: number | null }
export interface SaidTurn { transcript: string; seconds: number; /** each word and when: the opening has them, once it is stored */ words?: readonly Word[] | null }

/** What is in quote marks in a line of his: double ones first, because a single one may be an apostrophe. */
function quotes(line: string): string[] {
  const double = [...line.matchAll(/[“"]([^”"]{4,})[”"]/g)].map((m) => m[1]);
  return double.length ? double : [...line.matchAll(/[‘']([^’']{4,})[’']/g)].map((m) => m[1]);
}
const bare = (word: string) => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Where in a recording these words are, or null: the same words one after another, whatever is between them on the page. */
function spokenAt(quote: string, words: readonly Word[] | null | undefined): { at: number; until: number } | null {
  const want = quote.split(/\s+/).map(bare).filter(Boolean);
  const have = (words ?? []).map((w) => ({ ...w, key: bare(w.word) })).filter((w) => w.key);
  if (!want.length) return null;
  for (let i = 0; i + want.length <= have.length; i++) {
    if (want.every((w, k) => have[i + k].key === w)) return { at: have[i].start, until: have[i + want.length - 1].end };
  }
  return null;
}

/** Which recording a note is about, from the words in it. The opening first: it is the one that knows its seconds. */
export function whereSaid(cited: string, said: readonly SaidTurn[]): Where | null {
  for (const q of quotes(cited)) {
    for (const [turn, s] of said.entries()) {
      if (!quoteAppears(q, [s.transcript])) continue;
      const found = spokenAt(q, s.words);
      return { turn, at: found?.at ?? null, until: found?.until ?? null };
    }
  }
  return null;
}

/** That part of it, to play: from just before the words to just after, or all of the recording where nobody knows the second. */
export function noteMoment(where: Where, seconds: number): HeardMoment {
  if (where.at !== null) {
    return { kind: "word", t: where.at, clock: clock(where.at), from: Math.max(0, where.at - FILLER_LEAD_S), until: Math.min(seconds, (where.until ?? where.at) + FILLER_TAIL_S), label: `Hear it at ${clock(where.at)} in ${turnPlace(where.turn)}` };
  }
  return { kind: "all", t: 0, clock: "0:00", from: 0, until: seconds, label: `Hear ${turnPlace(where.turn)}` };
}
const NTH = ["", "first", "second", "third", "fourth"];
/** "your opening", "your second answer". */
export const turnPlace = (turn: number): string => (turn === 0 ? "your opening" : `your ${NTH[turn] ?? `${turn}th`} answer`);

export interface Note { key: "held" | "answered" | "composed"; name: string; score: number; went: { band: Band; word: string }; /** what he heard, with their words in it */ heard: string; /** the one thing to do about it */ next: string; where: Where | null }

/** The one thing to do next time: his way up from whichever of them went worst. Three would be none. */
export const nextTime = (notes: readonly Note[]): string => notes.reduce((low, n) => (n.score < low.score ? n : low)).next;

/** What held and what did not, each with the words it is about. */
export function notesOf(v: HostileVerdict, said: readonly SaidTurn[]): Note[] {
  const one = (key: Note["key"], name: string, d: HostileVerdictDimension): Note => {
    const band = bandOf(d.score);
    return { key, name, score: d.score, went: { band, word: BAND_WORD[band] }, heard: curly(d.citedMoment), next: curly(d.improve), where: whereSaid(d.citedMoment, said) };
  };
  return [one("held", "Holding your side", v.held), one("answered", "Answering the question", v.answered), one("composed", "Staying steady", v.composed)];
}

/** How big his line can be at the top of the notes: it is the coach's own, and can be anything from four letters to two hundred and forty. */
export const sayingSize = (line: string): "l" | "m" | "s" | "xs" => (line.length <= 58 ? "l" : line.length <= 104 ? "m" : line.length <= 168 ? "s" : "xs");

/** A long quote of theirs, cut between two words so that the question under it stays the biggest thing there. */
export function quoteOf(quoted: string, most = 60): string {
  const whole = quoted.trim().replace(/^["“”']+|["“”']+$/g, "").replace(/[.,;:]+$/, "");
  if (whole.length <= most) return curly(whole);
  const cut = whole.slice(0, most + 1);
  return `${curly(cut.slice(0, Math.max(cut.lastIndexOf(" "), 24)).replace(/[.,;:]+$/, ""))}…`;
}

/** What the opening came to, under its name in the row that opens it: how many fillers and in how long, on the shortest phone there is. */
export function openingLine(m: { fillerCount: number; durationS: number }, scorable: boolean): { day: string; more: string | null } {
  if (!scorable) return { day: clock(m.durationS), more: "too short to score" };
  return { day: `${m.fillerCount || "No"} filler${m.fillerCount === 1 ? "" : "s"} in ${clock(m.durationS)}`, more: null };
}
