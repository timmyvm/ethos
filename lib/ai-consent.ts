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

/** Who gets what, in the order a recording reaches them (Privacy names the same two). */
export const AI_PROCESSORS = [
  {
    name: "OpenAI",
    does: "speech to words",
    line: "OpenAI turns your voice into words.",
  },
  {
    name: "Anthropic",
    does: "feedback",
    line: "Anthropic writes Demos's feedback from those words and your numbers.",
  },
] as const;

/**
 * Where the yes is asked, which names the sheet: the recorder, a round's
 * first question, an upload, or a word looked up in a stored recording.
 */
export type AiConsentPlace = "recorder" | "hostile" | "say" | "upload" | "words";

/** What the four routes answer without the yes: 428, Precondition Required. */
export const AI_CONSENT_STATUS = 428;

/** A take sent with no session carries this device's yes here: the version agreed to. */
export const AI_CONSENT_HEADER = "x-ethos-ai-consent";

/** This device's yes, for a take sent with no session (localStorage). */
const DEVICE_KEY = "ethos.aiConsent";

/** Today's one line after Not now on the recorder (sessionStorage, read once). */
export const KEPT_MARK_KEY = "ethos.aiConsent.kept";

/**
 * Every word the yes is asked in (COPY-RULES: the ledger's register, one
 * negation, no em dash, no full stop on a title). The four sentences of
 * the body are Help's own facts (content/settings-help.ts, "Who hears my
 * recordings?"), the last in its words.
 */
export const AI_CONSENT_COPY = {
  title: {
    recorder: "Before Ethos scores this",
    upload: "Before Ethos scores this",
    hostile: "Before your first round",
    say: "Before your first round",
    words: "Before Ethos looks this up",
  } satisfies Record<AiConsentPlace, string>,
  lead: "To score a recording, Ethos sends it to two services.",
  close: "Neither may use it to build their AI.",
  privacy: "Privacy",
  agree: "Agree",
  notNow: "Not now",
  failed: "Your answer didn't save.",
  retry: "Try again",
  /** Today, after Not now on the recorder: the take is in the outbox, waiting (one toast line, 320 wide). */
  kept: "Recording kept until you agree",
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

function storage(kind: "local" | "session"): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

/** This device said yes to the current version (used only for a send with no session). */
export function deviceAiConsent(): boolean {
  try {
    return storage("local")?.getItem(DEVICE_KEY) === String(AI_CONSENT_VERSION);
  } catch {
    return false;
  }
}

function setDeviceConsent(yes: boolean): void {
  try {
    const s = storage("local");
    if (!s) return;
    if (yes) s.setItem(DEVICE_KEY, String(AI_CONSENT_VERSION));
    else s.removeItem(DEVICE_KEY);
  } catch {
    // Private mode: the account's record is the one that counts.
  }
}

/** The header a send with no session carries, once this device said yes; empty otherwise. */
export function deviceConsentHeaders(): Record<string, string> {
  return deviceAiConsent() ? { [AI_CONSENT_HEADER]: String(AI_CONSENT_VERSION) } : {};
}

/** Marks Today's one line, for the screen the recorder hands back to. */
export function markKeptForConsent(): void {
  try {
    storage("session")?.setItem(KEPT_MARK_KEY, "1");
  } catch {
    // No line, and the take is still kept.
  }
}

/** Today's line, once: true if the recorder just kept a take for want of a yes. */
export function takeKeptMark(): boolean {
  try {
    const s = storage("session");
    if (s?.getItem(KEPT_MARK_KEY) !== "1") return false;
    s.removeItem(KEPT_MARK_KEY);
    return true;
  } catch {
    return false;
  }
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

let asker: AiConsentAsker | null = null;

/**
 * The gate on screen registers here (components/AiConsentGate.tsx); the
 * returned function takes it off again. One at a time: the latest wins.
 */
export function onAiConsentAsk(next: AiConsentAsker): () => void {
  asker = next;
  return () => {
    if (asker === next) asker = null;
  };
}

/** Ask now, through the gate on screen. No gate is no: nothing is sent unasked. */
export async function askAiConsent(where: AiConsentPlace): Promise<boolean> {
  const ask = asker;
  if (!ask) return false;
  try {
    return await ask(where);
  } catch {
    return false;
  }
}

/**
 * Before something leaves for the AI services: true once the yes is held
 * (or the server does not ask for one), otherwise the gate asks now,
 * unless `ask: false`, when the answer is simply no and nothing is shown.
 */
export async function ensureAiConsent(
  where: AiConsentPlace = "recorder",
  opts: { ask?: boolean } = {}
): Promise<boolean> {
  if (await aiConsentHere()) return true;
  if (!(await aiConsentMissing())) return true;
  if (opts.ask === false) return false;
  return askAiConsent(where);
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
