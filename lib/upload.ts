/**
 * What Upload (app/upload/page.tsx) can take, and what it says when a file does
 * not come back scored. Every way it can go wrong is here, in the ledger's
 * register (COPY-RULES): what happened, that their file is safe where it is,
 * and one thing to do.
 *
 * Vercel refuses a request body over 4.5MB before the scoring function
 * runs (413, FUNCTION_PAYLOAD_TOO_LARGE, a body that is not JSON), so
 * the 25MB the page used to promise ended in "The scoring server didn't
 * answer." after the whole file had gone up. 4MB leaves room for the
 * form's other fields.
 */
import { ACCOUNT_WAY } from "./account-way";
import { limitWindow, reopensAt } from "./take-outcome";

export const UPLOAD_MAX_MB = 4;

/**
 * The scoring function has 60 seconds of wall time (its own maxDuration;
 * Whisper is cut off at 50, docs/scale/audit.md M7), and Whisper on a long
 * meeting blows straight through it. So a file is held to its length before it
 * is sent, with the honest reason.
 */
export const UPLOAD_MAX_MINUTES = 6;

const MB = 1024 * 1024;

export function uploadTooBig(bytes: number): boolean {
  return bytes > UPLOAD_MAX_MB * MB;
}

export function uploadTooLong(seconds: number): boolean {
  return seconds > UPLOAD_MAX_MINUTES * 60;
}

export interface UploadProblem {
  /** what happened, as a title */
  title: string;
  /** what it means for the file, and what to do about it */
  body: string;
  /** the same file can go again from here */
  again: boolean;
  /** any other file would meet the same answer, so another is not offered */
  any?: boolean;
  /** when it would not: until then the key is down and says so, and then the file goes by itself */
  at?: Date | null;
  /** the limit is the one everybody without an account shares, and making one is the way on */
  account?: boolean;
  /** which of the two limits it is over: that number turns red */
  over?: "size" | "length";
}

/** "4.3 MB", "11 MB": rounded up, so a file that is over never reads as one that is not. */
export function megabytes(bytes: number): string {
  const n = bytes / MB;
  return `${n < 10 ? Math.ceil(n * 10) / 10 : Math.ceil(n)} MB`;
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/** Over the size. `bytes` is null where the server said so and the phone had not. */
export function tooBig(bytes: number | null): UploadProblem {
  return {
    title: bytes === null ? "That one’s too big" : `That one’s ${megabytes(bytes)}`,
    body: `${UPLOAD_MAX_MB} MB is the most that can be sent. Trim it, or send only the sound.`,
    again: false,
    over: "size",
  };
}

export function tooLong(seconds: number): UploadProblem {
  return {
    title: `That one’s ${clock(seconds)} long`,
    body: `${UPLOAD_MAX_MINUTES} minutes is the most that can be scored. Trim it to the part you spoke.`,
    again: false,
    over: "length",
  };
}

const SAFE = "Your file is still on this device.";

/** With no internet: before a file is chosen, with one in hand, and once there is some again. */
export const OFFLINE: UploadProblem = { title: "You’re offline", body: "Uploading needs the internet. This comes back when you do.", again: false };
export const HELD: UploadProblem = { title: "You’re offline", body: `${SAFE} Send it when you’re back.`, again: true, any: true };
export const BACK: UploadProblem = { title: "You’re back online", body: "Your file is still here, ready to go.", again: true };

/** A send that did not come back scored, by its status and what the route said, if it said anything. */
export function sendProblem({ status, data, online, now = new Date() }: { status: number; data?: unknown; online: boolean; now?: Date }): UploadProblem {
  const said = (data ?? {}) as { error?: unknown; unheard?: unknown; guestFull?: unknown; retryAfterS?: number };
  const reason = typeof said.error === "string" && said.error ? said.error : null;
  if (status === 0 && !online) return HELD;
  /* a guest's file has its own ceiling, and the way past it is in the route's own words */
  if (status === 413) return reason && /account/i.test(reason) ? { ...tooBig(null), body: reason } : tooBig(null);
  if (said.unheard === true) return { title: "Nobody’s talking in that one", body: "Ethos couldn’t hear any words in it. Try another file.", again: false };
  if (status === 429) {
    const at = reopensAt(said.retryAfterS, now);
    if (reason && (said.guestFull === true || reason.endsWith(ACCOUNT_WAY))) return { title: "Full for now", body: reason, again: true, any: true, at, account: true };
    if (!at) return { title: "Not just yet", body: reason ?? "That’s a lot of recordings at once. Try again in a while.", again: true, any: true };
    return { title: limitWindow(data) === "day" ? "That’s today’s limit" : "That’s a lot in one hour", body: "Your file is still here. Keep this screen open and it goes by itself.", again: true, any: true, at };
  }
  if (status === 400 || status === 422) return { title: "That one won’t open", body: reason ?? "The sound in it couldn’t be read. Try another file.", again: false };
  if (status === 504 || (status === 502 && !reason)) {
    return { title: "It took too long", body: `Files under about ${UPLOAD_MAX_MINUTES} minutes work. Trim it, or send it again.`, again: true };
  }
  return { title: "It didn’t come back", body: `${reason ?? "The scoring server didn’t answer."} ${SAFE}`, again: true };
}
