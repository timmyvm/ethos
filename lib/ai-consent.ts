/**
 * The yes to the two AI services that score a recording (plan C4, C11;
 * App Review 5.1.2(i)).
 *
 * To score a recording Ethos sends its audio to OpenAI, which turns it
 * into words (lib/transcribe.ts), and the words with the numbers to
 * Anthropic, which writes the feedback (lib/coach.ts). Before the first
 * of those leaves our server, the person says yes once, and the account
 * keeps it: one versioned record in the account's `user_metadata`,
 * `{ ai_consent: { v, at } }`, the same place `password_set` lives
 * (lib/account-settings.ts). The version rises when a processor changes
 * (whisper-1's replacement), and an account on an older version is asked
 * again.
 *
 * The server is the guard (lib/ai-consent-server.ts): /api/analyze,
 * /api/hostile, /api/say and /api/words answer 428 to a caller without
 * the current version, before Whisper or Claude is asked anything. The
 * page asks at the moment something would go (components/AiConsentGate.tsx):
 *  - the recorder: after Stop. The take is already safe in the outbox; the
 *    server's 428 raises the sheet over the scoring screen, Agree sends the
 *    take again, Not now keeps it on the phone (lib/rep-outbox.ts);
 *  - Hostile Q&A, Say it better's test and Upload: on entry, once the
 *    server has said the yes is missing (`/api/ai-consent`), and in the app
 *    only after iOS's mic prompt has been answered, so nothing of ours
 *    stands right before it (C11);
 *  - a word tapped in a stored recording: when /api/words says 428.
 * A session holds the yes in its token, so Agree refreshes the session.
 * With no session at all (anonymous sign-in failed), the yes is this
 * device's, sent as a header the server reads only then.
 */

import { phoneStore } from "./store";
import { supabaseBrowser } from "./supabase-browser";

/** The consent's version. Raise it, and Privacy, in the same commit as a processor changes. */
export const AI_CONSENT_VERSION = 1;

/** Where the record lives in `user_metadata`. */
export const AI_CONSENT_KEY = "ai_consent";

/** The record Agree stores. `at` is when, as an ISO time. */
export interface AiConsentRecord {
  v: number;
  at: string;
}

/** Who gets what, in the order a recording reaches them (Privacy names the same two): what goes to them, and what comes of it. */
export const AI_PROCESSORS = [
  {
    name: "OpenAI",
    does: "speech to words",
    line: "OpenAI gets your voice and turns it into words.",
  },
  {
    name: "Anthropic",
    does: "feedback",
    line: "Anthropic gets those words and your numbers and writes my feedback.",
  },
] as const;

/**
 * Where the yes is asked, which names the sheet: the recorder, a round's
 * first question, an upload, a word looked up in a stored recording, or
 * Settings, where somebody who took it back can give it again.
 */
export type AiConsentPlace = "recorder" | "hostile" | "say" | "upload" | "words" | "settings";

/** What the four routes answer without the yes: 428, Precondition Required. */
export const AI_CONSENT_STATUS = 428;

/** A take sent with no session carries this device's yes here: the version agreed to. */
export const AI_CONSENT_HEADER = "x-ethos-ai-consent";

/** This device's yes, for a take sent with no session (localStorage). */
const DEVICE_KEY = "ethos.aiConsent";

/**
 * Every word the yes is asked in (COPY-RULES: no em dash, no full stop on a
 * title). It is a real question at the worst moment there is: they have just
 * talked for the first time and want one thing, their number. So it is as short
 * as it can be with every fact in it: both companies by name, what goes to each
 * and what comes back, that nothing goes before the yes, what neither may do
 * with it (Help's own sentence, content/settings-help.ts), and where the rest is.
 */
export const AI_CONSENT_COPY = {
  title: {
    recorder: "Before I score this",
    upload: "Before I score this",
    hostile: "Before your first round",
    say: "Before you say one",
    words: "Before I look this up",
    settings: "Before I score anything",
  } satisfies Record<AiConsentPlace, string>,
  /** Before a better word, in the word's own sheet, where the better words will be: what this one is for. */
  word: "To find a better one, Ethos sends this sentence to Anthropic.",
  /** And, because there is one yes for all of it, what else it is a yes to. */
  wordToo: "The same yes lets me score you: OpenAI gets your voice, Anthropic gets the words and your numbers.",
  /** where the better words would be, after Not now */
  wordNo: "No better words without your yes.",
  first: "Nothing goes until you agree.",
  close: "Neither may use it to build their AI.",
  privacy: "Privacy",
  agree: "Agree",
  notNow: "Not now",
  failed: "Your answer didn’t save.",
  retry: "Try again",
  /** The 428's own words, for a screen that shows a route's error as it is. */
  refused: "Ethos needs your yes before it scores this.",
} as const;

/**
 * Whether an account's metadata holds a yes to the current version. Pure,
 * so the page and the server read it the same way (the server from the
 * account's record as GoTrue holds it now, never a token's claims).
 * Anything else, a missing record, an older or
 * newer version, a malformed one, is no.
 */
export function hasAiConsent(meta: unknown): boolean {
  if (!meta || typeof meta !== "object") return false;
  const record = (meta as Record<string, unknown>)[AI_CONSENT_KEY];
  if (!record || typeof record !== "object") return false;
  return (record as Partial<AiConsentRecord>).v === AI_CONSENT_VERSION;
}

/** A route's answer that means "ask for the yes": 428 with `aiConsent: true`. */
export function isAiConsentRefusal(status: number, data: unknown): boolean {
  return (
    status === AI_CONSENT_STATUS &&
    !!data &&
    typeof data === "object" &&
    (data as { aiConsent?: unknown }).aiConsent === true
  );
}

// ---- This device ----------------------------------------------------------

/** This device said yes to the current version (used only for a send with no session). */
export function deviceAiConsent(): boolean {
  return phoneStore.getItem(DEVICE_KEY) === String(AI_CONSENT_VERSION);
}

function setDeviceConsent(yes: boolean): void {
  if (yes) phoneStore.setItem(DEVICE_KEY, String(AI_CONSENT_VERSION));
  else phoneStore.removeItem(DEVICE_KEY);
}

/** The header a send with no session carries, once this device said yes; empty otherwise. */
export function deviceConsentHeaders(): Record<string, string> {
  return deviceAiConsent() ? { [AI_CONSENT_HEADER]: String(AI_CONSENT_VERSION) } : {};
}

// ---- What the page knows --------------------------------------------------

/** The page's Supabase client, or null (local mode, or none to be had). */
function client(): ReturnType<typeof supabaseBrowser> {
  try {
    return supabaseBrowser();
  } catch {
    return null;
  }
}

/**
 * The yes as this page holds it: the session's metadata when there is a
 * session (refreshed by Agree), this device's own when there is none. A
 * fast path only: the server decides, and a no here is asked of it.
 */
export async function aiConsentHere(): Promise<boolean> {
  const db = client();
  if (db) {
    try {
      const { data } = await db.auth.getSession();
      if (data.session) return hasAiConsent(data.session.user?.user_metadata);
    } catch {
      // Unreadable: as no session.
    }
  }
  return deviceAiConsent();
}

/**
 * What they have said, and when, as this page holds it: Settings says it back
 * to them. `at` is null where nobody was ever asked, and where the yes is only
 * this device's, which has no day on it.
 */
export async function aiConsentSaid(): Promise<{ yes: boolean; at: number | null }> {
  const db = client();
  if (db) {
    try {
      const { data } = await db.auth.getSession();
      if (data.session) {
        const meta = data.session.user?.user_metadata;
        const at = hasAiConsent(meta) ? Date.parse((meta as Record<string, AiConsentRecord>)[AI_CONSENT_KEY].at) : NaN;
        return { yes: hasAiConsent(meta), at: Number.isFinite(at) ? at : null };
      }
    } catch {
      // Unreadable: as no session.
    }
  }
  return { yes: deviceAiConsent(), at: null };
}

/**
 * Whether the server would refuse this caller for want of the yes
 * (`GET /api/ai-consent`, the same check the four routes run). Unknown
 * (offline, an error) is no: the routes still guard, and a sheet that
 * cannot save is worse than the route's own answer.
 */
export async function aiConsentMissing(): Promise<boolean> {
  try {
    const db = client();
    const token = db ? (await db.auth.getSession()).data.session?.access_token ?? null : null;
    const res = await fetch("/api/ai-consent", {
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : deviceConsentHeaders()) },
      cache: "no-store",
    });
    if (!res.ok) return false;
    const body = (await res.json().catch(() => null)) as { required?: unknown; consent?: unknown } | null;
    return body?.required === true && body.consent === false;
  } catch {
    return false;
  }
}

// ---- Asking ---------------------------------------------------------------

/** The mounted gate's way to ask: resolves true on Agree, false on Not now. */
export type AiConsentAsker = (where: AiConsentPlace) => Promise<boolean>;

const askers: AiConsentAsker[] = [];

/**
 * The gate on screen registers here (components/AiConsentGate.tsx), and so does
 * a sheet that asks in its own place while it is up; the returned function takes
 * it off again. The latest is asked, and when it has gone the one before it is
 * again: a word's sheet that has been shut leaves the page its gate.
 */
export function onAiConsentAsk(next: AiConsentAsker): () => void {
  askers.push(next);
  return () => {
    const at = askers.lastIndexOf(next);
    if (at >= 0) askers.splice(at, 1);
  };
}

let asking = 0;
const watching = new Set<() => void>();
const count = (by: number): void => { asking += by; for (const hear of watching) hear(); };
/** Whether the question is up and nobody has answered it. What waits behind it is not being sent, and does not say that it is. */
export const isAskingAiConsent = (): boolean => asking > 0;
export function watchAsking(hear: () => void): () => void { watching.add(hear); return () => { watching.delete(hear); }; }

/** Ask now, through the gate on screen. No gate is no: nothing is sent unasked. */
export async function askAiConsent(where: AiConsentPlace): Promise<boolean> {
  const ask = askers[askers.length - 1];
  if (!ask) return false;
  count(1);
  try {
    return await ask(where);
  } catch {
    return false;
  } finally {
    count(-1);
  }
}

// ---- Saying it ------------------------------------------------------------

/**
 * Agree: the record on the account, then a refreshed session so the next
 * token carries it (the routes read the token). With no session, the
 * device's yes is the record. False when it did not save, so the sheet
 * stays and says so.
 */
export async function agreeAiConsent(): Promise<boolean> {
  const record: AiConsentRecord = { v: AI_CONSENT_VERSION, at: new Date().toISOString() };
  const db = client();
  let session = null;
  if (db) {
    try {
      session = (await db.auth.getSession()).data.session;
    } catch {
      session = null;
    }
  }
  if (!db || !session) {
    setDeviceConsent(true);
    return true;
  }
  try {
    const { error } = await db.auth.updateUser({ data: { [AI_CONSENT_KEY]: record } });
    if (error) return false;
    const refreshed = await db.auth.refreshSession();
    return !refreshed.error && !!refreshed.data.session;
  } catch {
    return false;
  }
}

/**
 * Withdraw (Settings, Privacy and data, plan P2b): the record goes from
 * the account and from this device, and the session is refreshed so the
 * routes see it at once. The next recording asks again.
 */
export async function withdrawAiConsent(): Promise<boolean> {
  setDeviceConsent(false);
  const db = client();
  if (!db) return true;
  try {
    const { data } = await db.auth.getSession();
    if (!data.session) return true;
    const { error } = await db.auth.updateUser({ data: { [AI_CONSENT_KEY]: null } });
    if (error) return false;
    const refreshed = await db.auth.refreshSession();
    return !refreshed.error;
  } catch {
    return false;
  }
}
