/**
 * Hostile Q&A — the shared half (DECISIONS #183). You give a 60-second
 * take; Demos comes back at your ACTUAL argument with a skeptical
 * question, twice; a verdict scores how the position held up under
 * opposition.
 *
 * This module is imported by the CLIENT page as well as the server, so
 * it holds only prompts, shapes and pure validation. The Claude calls
 * live in lib/hostile-server.ts — importing the SDK from here would
 * bundle node built-ins into the browser build. So do the zod schemas
 * that check the model's answers (#508): zod is 90 KB on the wire and
 * Today, the Log, the recorder and the introduction all reach this file
 * for its constants. The browser reads a stored verdict with the
 * hand-written guard below, which keeps the schema's bounds.
 *
 * Adversarial is not abusive (mechanics.md): Demos challenges the
 * argument, never the person, and every question must quote the speaker
 * verbatim — the same no-horoscope contract the coach call runs under
 * (DECISIONS #19).
 */

export interface HostilePrompt {
  id: string;
  /** The claim to take a side on, out loud. */
  claim: string;
}

/** Takes worth defending: arguable both ways, nothing partisan-hot. */
export const HOSTILE_PROMPTS: HostilePrompt[] = [
  { id: "remote-work", claim: "Remote work makes teams worse" },
  { id: "uni-debt", claim: "University is worth the debt" },
  { id: "social-good", claim: "Social media does more good than harm" },
  { id: "cash-gone", claim: "Cash should disappear" },
  { id: "zoos", claim: "Zoos should exist" },
  { id: "homework", claim: "Homework should be abolished" },
  { id: "ai-jobs", claim: "AI will create more jobs than it destroys" },
  { id: "fast-fashion", claim: "Fast fashion should be taxed like tobacco" },
  { id: "space-money", claim: "Space exploration is worth the money" },
  { id: "forty-hours", claim: "The 40-hour work week is obsolete" },
  { id: "tourists", claim: "Mass tourism does more harm than good" },
  { id: "cars-cities", claim: "Cars should be banned from city centres" },
];

export function promptById(id: string): HostilePrompt | undefined {
  return HOSTILE_PROMPTS.find((p) => p.id === id);
}

/** What Hostile Q&A is, in one line: its own screen's title, and its
 *  row on Practice's Premium card (D31). A title takes no full stop
 *  (#454); the row's line is a sentence and adds its own. */
export const HOSTILE_LINE = "Hold a claim while Demos comes at it";

/** The lesson id a Hostile take is banked under (/api/analyze), and counted by. */
export const HOSTILE_TAKE_ID = "hostile-take";

/* ------------------------------------------------------------------ */
/* The free plan's rounds (#478)                                        */
/* ------------------------------------------------------------------ */

/**
 * Hostile Q&A is free (#478, docs/plan-next.md section 4), and every
 * round pays for model calls: the take and two answers are three Whisper
 * calls, two of them each followed by a question from the model, then a
 * verdict from the model (/api/hostile), and the take banks through
 * /api/analyze as a recording. So a free account starts at most this
 * many rounds in any 24 hours, held on the server by the limiter
 * (`hostileRound` in lib/rate-limit.ts, claimed when a round's take is
 * sent). Premium is not capped.
 */
export const HOSTILE_FREE_ROUNDS = 3;

/** The window the cap counts in: the limiter's day, the last 24 hours. */
export const HOSTILE_DAY_MS = 86_400_000;

/** What a free account has left, as the screen says it before the take. */
export interface HostileAllowance {
  /** Rounds left in the window, 0 at the cap. */
  left: number;
  /** When the next round opens; null while one is left. */
  nextAt: Date | null;
}

/**
 * A free account's rounds left, counted as the limiter counts them: the
 * takes it banked (`HOSTILE_TAKE_ID`) in the 24 hours before `now`. At
 * the cap the next round opens when the take that put it there turns 24
 * hours old. The server holds the real count; this is the phone saying
 * it before the take, from the rows it already read.
 */
export function hostileAllowance(
  rows: readonly { lesson_id: string | null; created_at: string }[],
  now: Date = new Date(),
  cap: number = HOSTILE_FREE_ROUNDS
): HostileAllowance {
  const since = now.getTime() - HOSTILE_DAY_MS;
  const times = rows
    .filter((r) => r.lesson_id === HOSTILE_TAKE_ID)
    .map((r) => Date.parse(r.created_at))
    .filter((t) => Number.isFinite(t) && t > since)
    .sort((a, b) => a - b);
  const left = Math.max(0, cap - times.length);
  return {
    left,
    nextAt: left > 0 ? null : new Date(times[times.length - cap] + HOSTILE_DAY_MS),
  };
}

/** A wait in words, rounded up so the line is never early: "15 hours", "an hour", "40 minutes", "a minute". */
export function withinWait(seconds: number): string {
  const mins = Math.max(1, Math.ceil(seconds / 60));
  if (mins > 60) return `${Math.ceil(mins / 60)} hours`;
  if (mins === 60) return "an hour";
  return mins > 1 ? `${mins} minutes` : "a minute";
}

/**
 * The cap, said whole by the server's refusal (app/api/hostile), which
 * cannot know the device's clock or its day. The screen says its own
 * from the same count (the allowance meter: "3 of 3 rounds used", "Next
 * round tomorrow at 4:12 pm"); this line names no day, since the window
 * is the last 24 hours, and no "about".
 */
export function hostileCapLine(seconds: number, cap: number = HOSTILE_FREE_ROUNDS): string {
  return `All ${cap} free rounds are used. The next one opens within ${withinWait(seconds)}.`;
}

/* ------------------------------------------------------------------ */
/* The failures (the premium-states plan, P4)                           */
/* ------------------------------------------------------------------ */

/**
 * Where a round stopped: a take or an answer that didn't send (`send`),
 * or the verdict that didn't come back (`verdict`). The screen keeps it,
 * so the one tap does the one thing that can work: a send is sent again
 * from the recording it holds, and a verdict is asked for again, never
 * the round (which would count it twice).
 */
export type HostileFailedAt = "send" | "verdict";

/** What a failed step says, and which doors it opens. */
export interface HostileFailure {
  /** The state, as a title: no full stop. */
  title: string;
  /** What happened and what is safe, one or two sentences. */
  body: string;
  /** The panel's label for what the screen still holds. */
  held: string;
  /** The one tap. */
  tap: string;
  /** The tap's name while it can't work yet (offline): it stands aria-disabled. */
  waiting: string | null;
  /** The quiet way round it: a new recording in place of the one that didn't send. */
  again: string | null;
  /** problemMailto's `where` for Email us, or null where the cause is the phone's (offline). */
  help: string | null;
}

/**
 * The failure's words (the ledger's register: what happened, what is
 * safe, what to do). Never the network's own words: "Failed to fetch" is
 * a browser's, not Ethos's. Offline is the phone's to know
 * (`navigator.onLine`); then the server that answered with a failure (a
 * 5xx: `failed`, "Ethos's server failed") or never answered at all
 * ("The server didn't answer"), unless the server answered in words
 * written to be shown (`said`: a limit, a take too long), which are said
 * as they came.
 */
export function hostileFailure(p: { at: HostileFailedAt; answer: boolean; offline: boolean; said?: string | null; failed?: boolean }): HostileFailure {
  const waiting = p.offline ? "Waiting for a connection" : null;
  if (p.at === "verdict") {
    return {
      title: "The verdict didn't come back",
      body: "Your answers are still on this screen.",
      held: "Your answers",
      tap: "Get the verdict",
      waiting,
      again: null,
      help: p.offline ? null : "Hostile Q&A, verdict",
    };
  }
  const what = p.answer ? "answer" : "take";
  return {
    title: "Not sent",
    body: p.offline
      ? `You're offline. Your ${what} is still on this screen, so send it again once you're back.`
      : (p.said ?? `${p.failed ? "Ethos's server failed." : "The server didn't answer."} Send it again, or record a new ${what}.`),
    held: `Your ${what}`,
    tap: "Send it again",
    waiting,
    again: `Record a new ${what}`,
    help: p.offline ? null : "Hostile Q&A, not sent",
  };
}

/**
 * The claim of the day, Today's reason to come back to Hostile (#478,
 * section 10): one of `HOSTILE_PROMPTS` per local day, every claim once
 * before any comes round again. `dayKey` is the device's YYYY-MM-DD
 * (lib/challenge.ts `dayKey`), so the tile and the screen it opens agree.
 */
export function claimOfTheDay(dayKey: string): HostilePrompt {
  const [y, m, d] = dayKey.split("-").map(Number);
  const n = Math.floor(Date.UTC(y, (m || 1) - 1, d || 1) / 86_400_000);
  const i = ((Number.isFinite(n) ? n : 0) % HOSTILE_PROMPTS.length + HOSTILE_PROMPTS.length) % HOSTILE_PROMPTS.length;
  return HOSTILE_PROMPTS[i];
}

/** Questions Demos asks after the take. Two rounds is the boss. */
export const HOSTILE_ROUNDS = 2;
export const TAKE_SECONDS = 60;
export const ANSWER_SECONDS = 45;

/** One completed round of the interrogation. */
export interface HostileRound {
  question: string;
  /** What Demos quoted to justify the question ("" for a fallback). */
  quoted: string;
  answer: string;
  /** Deterministic numbers for the answer, computed server-side. */
  fillersPerMin: number;
  midSentencePauses: number;
}

/**
 * The model's question, as lib/hostile-server.ts `QuestionSchema` checks
 * it: `quoted` 4 to 160 characters, `question` 8 to 200.
 */
export interface HostileQuestion {
  quoted: string;
  question: string;
}

/** The bounds the verdict is held to, here and in `HostileVerdictSchema` (lib/hostile-server.ts). */
export const VERDICT_BOUNDS = {
  citedMoment: [4, 240],
  improve: [4, 200],
  coachLine: [4, 240],
} as const;

/** One judged dimension: a score out of 100, the quote it cites, one way up. */
export interface HostileVerdictDimension {
  score: number;
  citedMoment: string;
  improve: string;
}

export interface HostileVerdict {
  held: HostileVerdictDimension;
  answered: HostileVerdictDimension;
  composed: HostileVerdictDimension;
  coachLine: string;
}

/** Where the interrogation stands, for prompt building. */
export interface HostileContext {
  claim: string;
  take: string;
  rounds: { question: string; answer: string }[];
}

/** Is `quoted` a verbatim fragment of any of these texts? */
export function quoteAppears(quoted: string, texts: string[]): boolean {
  const clean = quoted.replace(/["“”']/g, "").toLowerCase().trim();
  if (clean.length < 4) return false;
  return texts.some((t) => t.toLowerCase().includes(clean));
}

/** The question when generation fails: generic but honest, quotes nothing. */
export const FALLBACK_QUESTIONS = [
  "If you had to defend only one of your points, which one survives?",
  "What would change your mind on this?",
];

/** Pure, so it's testable: the no-horoscope contract for the verdict. */
export function validateHostileVerdict(
  v: HostileVerdict,
  sessionTexts: string[]
): string[] {
  const problems: string[] = [];
  for (const [name, dim] of Object.entries({
    held: v.held,
    answered: v.answered,
    composed: v.composed,
  })) {
    const quotes = dim.citedMoment.match(/["“”']([^"“”']{4,})["“”']/g) ?? [];
    const cited = quotes.some((q) => quoteAppears(q, sessionTexts));
    if (!cited) {
      problems.push(
        `${name}.citedMoment has no verbatim quote from the session`
      );
    }
  }
  const copy = [
    v.held.improve,
    v.answered.improve,
    v.composed.improve,
    v.coachLine,
  ].join(" ");
  if (copy.includes("—")) problems.push("copy contains an em dash");
  return problems;
}

/**
 * The verdict as it is stored, on the take it judged (`reps.round`,
 * migration 0026; /api/hostile writes it). `game: "hostile"` tells it
 * apart from a measured game round (lib/round.ts): a reader of
 * `reps.round` checks `game` first. Its three scores are a model's read
 * out of 100, kept beside the quotes they cite, never a measurement and
 * never a rung.
 */
export interface HostileRecord {
  v: 1;
  game: "hostile";
  /** The claim argued (`HOSTILE_PROMPTS`). */
  claimId: string;
  verdict: HostileVerdict;
  /** What Demos asked, and the words of yours he quoted ("" for a fallback). */
  questions: { question: string; quoted: string }[];
}

/** The stored record, from the server's own verdict; questions trimmed to the schema's sizes. */
export function hostileRecord(
  claimId: string,
  verdict: HostileVerdict,
  questions: readonly { question: string; quoted?: string }[]
): HostileRecord {
  return {
    v: 1,
    game: "hostile",
    claimId,
    verdict: {
      held: verdict.held,
      answered: verdict.answered,
      composed: verdict.composed,
      coachLine: verdict.coachLine,
    },
    questions: questions.slice(0, HOSTILE_ROUNDS).map((q) => ({
      question: String(q.question ?? "").slice(0, 200),
      quoted: String(q.quoted ?? "").slice(0, 160),
    })),
  };
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const sized = (v: unknown, [min, max]: readonly [number, number]): v is string =>
  typeof v === "string" && v.length >= min && v.length <= max;

/** A judged dimension within the schema's bounds, copied field by field (nothing else rides along). */
function dimensionOf(v: unknown): HostileVerdictDimension | null {
  if (!isObject(v)) return null;
  const { score, citedMoment, improve } = v;
  if (typeof score !== "number" || !Number.isInteger(score) || score < 0 || score > 100) return null;
  if (!sized(citedMoment, VERDICT_BOUNDS.citedMoment) || !sized(improve, VERDICT_BOUNDS.improve)) return null;
  return { score, citedMoment, improve };
}

/** A verdict within the schema's bounds, or null. */
export function hostileVerdictOf(v: unknown): HostileVerdict | null {
  if (!isObject(v)) return null;
  const held = dimensionOf(v.held);
  const answered = dimensionOf(v.answered);
  const composed = dimensionOf(v.composed);
  if (!held || !answered || !composed || !sized(v.coachLine, VERDICT_BOUNDS.coachLine)) return null;
  return { held, answered, composed, coachLine: v.coachLine };
}

/**
 * A stored `reps.round` read back as Hostile's verdict, or null when it
 * is anything else. A plain guard, not zod (#508): it answers what the
 * schema it replaced answered (lib/hostile-record.test.ts holds the two
 * side by side), and returns only the record's own fields.
 */
export function hostileRecordOf(round: unknown): HostileRecord | null {
  if (!isObject(round) || round.v !== 1 || round.game !== "hostile") return null;
  if (typeof round.claimId !== "string" || !Array.isArray(round.questions)) return null;
  const verdict = hostileVerdictOf(round.verdict);
  if (!verdict) return null;
  const questions: HostileRecord["questions"] = [];
  for (const q of round.questions) {
    if (!isObject(q) || typeof q.question !== "string" || typeof q.quoted !== "string") return null;
    questions.push({ question: q.question, quoted: q.quoted });
  }
  return { v: 1, game: "hostile", claimId: round.claimId, verdict, questions };
}

/** A recording's id as the client sends it back: a uuid, or anything short and plain. */
export function isRepId(id: unknown): id is string {
  return typeof id === "string" && /^[A-Za-z0-9-]{1,64}$/.test(id);
}
