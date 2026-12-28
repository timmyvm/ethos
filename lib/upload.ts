/**
 * What Upload (app/upload/page.tsx) can take, and what it says when a file does
 * not come back scored. Every way it can go wrong is here: what happened, as the
 * title, and one line of what it means and what to do. Who he is about it, and the
 * one thing on the key that would help, are with the words, so no two of them can
 * say the same thing and offer another.
 *
 * Vercel refuses a request body over 4.5MB before the scoring function
 * runs (413, FUNCTION_PAYLOAD_TOO_LARGE, a body that is not JSON), so
 * the 25MB the page used to promise ended in no answer at all after the
 * whole file had gone up. 4MB leaves room for the form's other fields.
 */
import { ACCOUNT_WAY } from "./account-way";
import { limitWindow, reopensAt } from "./take-outcome";
import { backAt, clockTime } from "./time-label";

export const UPLOAD_MAX_MB = 4;

/**
 * The scoring function has 60 seconds of wall time (its own maxDuration;
 * Whisper is cut off at 50, docs/scale/audit.md M7), and a long meeting takes
 * Whisper longer than that. So a file is held to its length before it is sent,
 * with the honest reason.
 */
export const UPLOAD_MAX_MINUTES = 6;

const MB = 1024 * 1024;

export function uploadTooBig(bytes: number): boolean {
  return bytes > UPLOAD_MAX_MB * MB;
}

export function uploadTooLong(seconds: number): boolean {
  return seconds > UPLOAD_MAX_MINUTES * 60;
}

/** What it asks for, before a file is chosen. */
export const UPLOAD_ASK = { title: "One you made earlier", body: `A voice memo, a run-through, a bit of a meeting. Up to ${UPLOAD_MAX_MINUTES}\u00a0minutes and ${UPLOAD_MAX_MB}\u00a0MB.` };

export interface UploadProblem {
  /** what happened, as a title */
  title: string;
  /** what it means, and what to do about it */
  body: string;
  /** neutral: it is about the file. asleep: he has had enough for now. unplugged: it never got to him. */
  pose: "neutral" | "asleep" | "unplugged";
  /** The one thing that would help: another file, this one again, or an account. Where nothing would until later, the way back is all there is. */
  helps: "another" | "again" | "account" | "later";
}

/** "4.3 MB", "11 MB": rounded up, so a file that is over never reads as one that is not. */
export function megabytes(bytes: number): string {
  const n = bytes / MB;
  return `${n < 10 ? Math.ceil(n * 10) / 10 : Math.ceil(n)}\u00a0MB`;
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/** Over the size. `bytes` is null where the server said so and the phone had not. */
export function tooBig(bytes: number | null): UploadProblem {
  return {
    title: bytes === null ? "That one’s too big" : `That one’s ${megabytes(bytes)}`,
    body: `${bytes === null ? `${UPLOAD_MAX_MB}\u00a0MB` : UPLOAD_MAX_MB} is the most. Trim it, or send only the sound.`,
    pose: "neutral",
    helps: "another",
  };
}

export function tooLong(seconds: number): UploadProblem {
  return { title: `That one’s ${clock(seconds)}\u00a0long`, body: `${UPLOAD_MAX_MINUTES}\u00a0minutes is the most. Trim it to the part you spoke.`, pose: "neutral", helps: "another" };
}

/** True on a phone and on a laptop. */
const STILL_THERE = "It’s still where you left it.";

/** The network went with a file in hand: it can go the moment there is one again. */
export const HELD: UploadProblem = { title: "It didn’t get to me", body: `${STILL_THERE} Send it again once you’re online.`, pose: "unplugged", helps: "again" };

/** "after 3:41 pm", "tomorrow after 7:24 am", "after midnight" */
const after = (at: Date, now: Date, say: (d: Date) => string) => backAt(at, now, say).replace(/\bat /, "after ");

/** A send that did not come back scored, by its status and what the route said, if it said anything. */
export function sendProblem({ status, data, online, now = new Date(), say = clockTime }: { status: number; data?: unknown; online: boolean; now?: Date; /** the time, as this phone says it */ say?: (d: Date) => string }): UploadProblem {
  const said = (data ?? {}) as { error?: unknown; unheard?: unknown; guestFull?: unknown; retryAfterS?: number };
  const reason = typeof said.error === "string" && said.error ? said.error : null;
  if (status === 0 && !online) return HELD;
  /* a guest's file has its own ceiling, and the way past it is in the route's own words */
  if (status === 413) return reason && /account/i.test(reason) ? { ...tooBig(null), body: reason, helps: "account" } : tooBig(null);
  if (said.unheard === true) return { title: "Nobody’s talking in that one", body: "I went through all of it and never heard a word.", pose: "neutral", helps: "another" };
  if (status === 429) {
    if (reason && (said.guestFull === true || reason.endsWith(ACCOUNT_WAY))) return { title: "Full for now", body: reason, pose: "neutral", helps: "account" };
    const at = reopensAt(said.retryAfterS, now);
    return {
      title: !at ? "Not just yet" : limitWindow(data) === "day" ? "That’s today’s limit" : "That’s a lot in one hour",
      body: `Choose it again ${at ? after(at, now, say) : "in a while"}. ${STILL_THERE}`,
      pose: "asleep",
      helps: "later",
    };
  }
  if (status === 400 || status === 422) return { title: "That one won’t open", body: "I couldn’t read the sound in it.", pose: "neutral", helps: "another" };
  if (status === 504 || (status === 502 && !reason)) return { title: "It took too long", body: `Under about ${UPLOAD_MAX_MINUTES}\u00a0minutes works best. ${STILL_THERE}`, pose: "unplugged", helps: "again" };
  return { title: "It didn’t come back", body: STILL_THERE, pose: "unplugged", helps: "again" };
}
