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

import { BAND_WORD, bandOf, type Band } from "./dimension-rows";
import { FILLER_LEAD_S, FILLER_TAIL_S } from "./glance";
import type { HeardMoment } from "./heard";
import { ANSWER_SECONDS, HOSTILE_ROUNDS, TAKE_SECONDS, quoteAppears, type HostileVerdict, type HostileVerdictDimension } from "./hostile";
import type { Word } from "./metrics";
import { clock, micLostLine } from "./rep-screen";
import { hostileWon } from "./sound-recipes";
import { RECORD_NEW, SEND_AGAIN, WAITING_FOR_NETWORK, limitWindow, reopensAt, takeOutcome, type TakeOutcome } from "./take-outcome";
import { backAt, clockTime, onKey } from "./time-label";
import { curly } from "./typeset";

/* ------------------------------------------------------------ the sides */

/** For it or against it. It is only between the two of them: he argues with what was said, whichever it was. */
export type Side = "for" | "against";
export const otherSide = (side: Side): Side => (side === "for" ? "against" : "for");

/** before there is a side */
export const TAKE_A_SIDE = "Take a side. I’ll take the other.";
/** what he says as he comes down on the one that is left */
export const takesOther = (yours: Side): string => `Then I’m ${otherSide(yours)} it.`;
/** the one thing to do, over the mic; and beside it the way back to the two of them */
export const openWith = (yours: Side): string => `You’re ${yours} it. Say so, then say why.`;
export const SWITCH = "Switch";
/** how the two of them stand, while it is being settled */
export const standOff = (yours: Side): string => `You’re ${yours} it. I’m not.`;
/** Whose question it is (#563): his are written by a model from what they said. And which of the two, because nothing else on the page says how many are coming. */
export const AI_WROTE = "AI-generated";
export const questionNote = (turn: number): string => `${turn} of ${HOSTILE_ROUNDS}, ${AI_WROTE}`;

/** How long one of theirs runs: the opening, and then an answer to each of his. */
export const turnSeconds = (turn: number): number => (turn === 0 ? TAKE_SECONDS : ANSWER_SECONDS);

/** Over the key, and only where there is something to say: the phone is asking about its mic, or an answer will have to wait for the network. It does send itself then: by the time there is anything to answer he has heard the opening, and that needed their yes. */
export function overKey(p: { waiting: boolean; online: boolean }): { text: string; kind?: "wait" | "offline" } {
  if (p.waiting) return { kind: "wait", text: "Waiting for the mic" };
  if (!p.online) return { kind: "offline", text: "You’re offline. It\u00a0sends\u00a0itself\u00a0when\u00a0you’re\u00a0online" };
  return { text: "" };
}
/** A day's rounds, had: what the page says to somebody who got to it all the same. `next` is "tomorrow at 7:24 am". */
export const todaysRounds = (next: string): { title: string; line: string } => ({ title: "You’ve had today’s rounds", line: `The next one is ${next}.` });
/** One was made that the server had no round for. It is on this screen and nowhere else, and it is said so there and then. */
export const turnedAway = (next: string): string => `I can’t hear this one until ${next.replace(/^at\s/, "")}, and it isn’t kept.`;

/* ------------------------------------------------------------- the lamp */

/** How far over the top of the phone the hook is that its wire hangs from. */
export const HOOK = 150;
/** From one end of the ledge to the other: a swing and a half, and it hangs still. */
export const SWING_MS = 700;

type Drawn = readonly [x: number, y: number, w: number, h: number];
export interface LampAt {
  /** where it hangs, from the middle of the page: over their end of the ledge, whichever they took, and over him in the middle */
  x: { left: number; middle: number; right: number };
  /** half of how wide the shade is, where it begins and where its rim is, from the top of the phone */
  shade: { half: number; top: number; rim: number };
  /** half of how wide its light is on the ledge, and how far down that is */
  foot: number;
  ledge: number;
  /** the light on the wall, the dark there is everywhere else, and the dark there is once it is out, all as if the lamp hung at nought; and the box each is drawn in, as an svg has it: left, top, width and height */
  wedge: string;
  dark: string;
  out: string;
  boxes: { wedge: Drawn; dark: Drawn; shade: Drawn };
}
const r1 = (n: number) => Math.round(n * 10) / 10;
/**
 * The lamp and its light, for a page `w` by `h` whose ledge is `ledge` down. It hangs beside the
 * cross, in the row that has nothing else in it (`bar`: how far down that begins), so it takes
 * no room from the words and none from him. Its light opens as far on every page of a size,
 * wherever the ledge is. `wall`: on a computer that is wider than the page.
 */
export function lampIn({ w, h, ledge, bar, wall = w }: { w: number; h: number; ledge: number; bar: number; wall?: number }): LampAt {
  const half = r1(Math.min(54, Math.max(34, w * 0.133)));
  const rim = Math.round(bar + 31), top = Math.max(3, Math.round(rim - half * 0.88));
  const from = half * 0.92, slope = (Math.max(Math.min(184, w * 0.52), w * 0.45) - from) / Math.max(120, h * 0.5 - rim);
  /* it goes on down behind the front, because it swings, and the front may be on its way up */
  const under = h + 40, opens = from + slope * (under - rim);
  const wedge = `M${r1(-from)} ${rim}L${r1(-opens)} ${under}H${r1(opens)}L${r1(from)} ${rim}Z`;
  /* and the dark is as wide as the wall is, wherever on it the lamp has got to and however far it leans */
  const wide = Math.ceil(wall * 1.12), lean = Math.ceil(wide * 0.26), end = Math.round(w * 0.22);
  const out = `M${-wide} ${-lean}H${wide}V${under}H${-wide}Z`;
  const side = Math.ceil(half + 6), reach = Math.ceil(opens);
  return {
    x: { left: -end, middle: 0, right: end }, shade: { half, top, rim }, foot: Math.round(from + slope * (ledge - rim)), ledge, wedge, dark: out + wedge, out,
    boxes: { wedge: [-reach, rim, reach * 2, under - rim], dark: [-wide, -lean, wide * 2, under + lean], shade: [-side, -HOOK, side * 2, HOOK + rim + 20] },
  };
}
/**
 * How a thing on a wire goes from one place to another: the hook is pushed along, what hangs
 * from it is left behind, comes past, and is back. Every sixtieth of a second, from `dx` to
 * nought, and how far it is turned in degrees. `leans` is how far it was turned already.
 */
export function swings(dx: number, leans = 0): { x: number; turn: number }[] {
  const N = Math.round((SWING_MS / 1000) * 60), most = Math.min(15, 5 + Math.abs(dx) * 0.07);
  return Array.from({ length: N + 1 }, (_, i) => {
    const t = i / N, p = Math.min(1, t / 0.42), still = i === N;
    return { x: still ? 0 : dx * (1 - p * p * (3 - 2 * p)), turn: still ? 0 : -Math.sign(dx) * most * Math.sin(3 * Math.PI * t) * (1 - t) ** 1.1 + leans * Math.cos(3 * Math.PI * t) * (1 - t) ** 1.5 };
  });
}

/* ------------------------------------------------ the biggest it can be said */

/** How wide each word is, and the space between two, in parts of the size it is set at. */
export interface Widths { words: readonly number[]; space: number }
/** Lines and their size: `leading` is a line's height in parts of that. */
export interface Set { size: number; lines: number; height: number }
const linesOf = ({ words, space }: Widths, across: number): { lines: number; /** one of them, after the first, is not half as long as the longest */ gap: boolean } => {
  const long: number[] = [0];
  for (const w of words) {
    const at = long[long.length - 1];
    if (w > across) return { lines: Infinity, gap: false };
    if (at && at + space + w > across) long.push(w);
    else long[long.length - 1] = at + (at ? space : 0) + w;
  }
  return { lines: long.length, gap: long.some((l, i) => i > 0 && l < Math.max(...long) / 2) };
};
/** How much smaller, in parts of it, words may be set to close such a gap. */
const CLOSES = 0.8;
/**
 * The biggest these words can be in a box, and how tall that makes them. Smaller than `least` is no
 * use to anybody, so there they are that, and take the room they need. `tidy`: how much
 * smaller they may be, in parts of that, where it saves a whole line. Three lines that fill the page
 * read better than four, and much better than four with one short word alone on the last.
 */
export function biggest(of: Widths, box: { w: number; h: number; most: number; least: number; leading: number; lines?: number; tidy?: number }): Set {
  const at = (size: number): Set => { const { lines } = linesOf(of, box.w / size); return { size, lines, height: Math.round(lines * size * box.leading) }; };
  let size = box.most;
  for (; size > box.least; size--) {
    const set = at(size);
    if (set.height <= box.h && set.lines <= (box.lines ?? Infinity)) break;
  }
  const set = at(size);
  if (!box.tidy) return set;
  const to = size * Math.min(box.tidy, linesOf(of, box.w / size).gap ? CLOSES : 1);
  for (let less = size - 1; less >= Math.max(box.least, to); less--) if (at(less).lines < set.lines) return at(less);
  return set;
}

/* ---------------------------------------------- a minute that came to nothing */

/** Stopped before there was anything to hear, or let go while they were being asked whether they were leaving. Nothing else on the page changes for it. */
export const stoppedShort = (seconds: number): string => `That was ${clock(Math.max(1, Math.round(seconds)))}. Nothing was sent.`;

/** Sent, and there were not enough words in it to argue with; or none at all, which is the mic and is said as the recorder says it (`line`). */
export function notEnough(p: { words: number | null; seconds: number }): { title: string; line: string | null } {
  if (p.words === 0) {
    const { title, body } = takeOutcome({ status: 422, data: { unheard: true }, online: true, tries: 1, now: new Date(0), seconds: p.seconds });
    return { title, line: body };
  }
  /* how many it was, where the server said: he is not calling anything short that he has not counted */
  return { title: p.words === null ? "Say more than that" : `Say more than ${p.words} word${p.words === 1 ? "" : "s"}`, line: null };
}

/* ------------------------------------------------------------- he thinks */

/** Where the mic went before Stop, and why as far as a page can tell (lib/rep-screen.ts). */
export interface Lost { at: number; why: "hidden" | "mic" }

const WAITS = {
  question: { title: "Thinking of a nasty one", long: "Still thinking" },
  verdict: { title: "Weighing it up", long: "Still weighing it up" },
} as const;
/** How long before he owns up to it. */
export const WAIT_LONG_MS = 15_000;
/** The first time, how long he is likely to take; after that, as long as he took over the last one. */
export const LIKELY_MS = 6000;

/** What he is doing with what they said, and nothing about it that is not known: no hole found before there is one. */
export function thinks(p: { about: keyof typeof WAITS; ms: number; lost?: Lost | null }): { title: string; line: string | null } {
  const { title, long } = WAITS[p.about];
  return { title: p.ms >= WAIT_LONG_MS ? long : title, line: p.lost ? `${micLostLine(p.lost)} I have everything before that.` : null };
}

/** How much of what they said he has been through, `ms` in: quick at first and slower the longer it takes, so that it is nearly all of it by the time he usually has his question, and never all of it before he does. */
export function readSoFar(ms: number, likely: number, places: number): number {
  return Math.min(places - 1, Math.floor(places * (1 - Math.exp((-2.2 * Math.max(0, ms)) / likely))));
}

/* ----------------------------------------------------- it did not come back */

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
  if (!o.kept) return o;
  /* At a limit it may be hours, and nobody is asked to hold a phone open for hours: it says when, and that this is up to them. A new one would not go either. */
  const goes = (at: Date) => `It sends ${backAt(at, p.now, p.clock ?? clockTime)}, if you’re still here.`;
  if (o.cause === "limit-day" || o.cause === "limit-hour") return { ...o, links: [], body: o.sendsAt ? o.body.replace(/It’s only on this screen.*? It sends .*?\.(?= |$)/, goes(o.sendsAt)) : o.body };
  if (o.cause === "guest-full") {
    /* An account is the way on now; and it still goes from here, by itself, when there is room again. */
    const at = reopensAt((p.data as { retryAfterS?: number } | null)?.retryAfterS, p.now);
    return { ...o, links: [], body: at ? `${o.body} ${goes(at)}` : o.body, sendsAt: at };
  }
  return { ...o, links: [{ kind: "record", label: RECORD_NEW }] };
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
      body: `${day ? "That’s today’s limit." : "That’s a lot of talking in one hour."} It comes ${when}, if you’re still here.`,
      tap: { kind: "send", label: `Comes ${onKey(when)}`, disabled: true },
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
    links: [],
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
    return { title: "Leave without this one?", line: [p.at === "kept" ? "It’s only on this screen, so it goes." : "This recording goes.", round].filter(Boolean).join(" "), stay };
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

/** Where it is so, said beside it: the most they have ever held, and what that was before. A first is not called a best, because there is nothing it is better than. */
export const bestYet = (score: number, past: number | null): string | null => (past !== null && score > past ? `Your best yet, past ${past}` : null);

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

/** Whichever of them went worst; of two alike, the first, because holding their side is what the game is. */
export const worst = (notes: readonly Note[]): Note => notes.reduce((low, n) => (n.score < low.score ? n : low));
/** The one thing to do next time: his way up from that one. Three would be none. */
export const nextTime = (notes: readonly Note[]): string => worst(notes).next;

/** What held and what did not, each with the words it is about. */
export function notesOf(v: HostileVerdict, said: readonly SaidTurn[]): Note[] {
  const one = (key: Note["key"], name: string, d: HostileVerdictDimension): Note => {
    const band = bandOf(d.score);
    return { key, name, score: d.score, went: { band, word: BAND_WORD[band] }, heard: curly(d.citedMoment), next: curly(d.improve), where: whereSaid(d.citedMoment, said) };
  };
  return [one("held", "Holding your side", v.held), one("answered", "Answering the question", v.answered), one("composed", "Staying steady", v.composed)];
}

/** A long quote of theirs, cut between two words so that the question under it stays the biggest thing there. */
export function quoteOf(quoted: string, most = 60): string {
  const whole = quoted.trim().replace(/^["“”']+|["“”']+$/g, "").replace(/[.,;:]+$/, "");
  if (whole.length <= most) return curly(whole);
  const cut = whole.slice(0, most + 1);
  return `${curly(cut.slice(0, Math.max(cut.lastIndexOf(" "), 24)).replace(/[.,;:]+$/, ""))}…`;
}

/** Under its name in the row that opens it: how long it was, and what it scored, because it is a recording like any other and took one of the day's scores: two people found that out from the Log. With no score left for it, where it lives now. */
export const openingLine = (seconds: number, score: number | null = null): string => `${clock(seconds)}, ${score === null ? "in your Log" : `scored ${score}`}`;
