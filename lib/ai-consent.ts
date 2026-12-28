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
 *  - the first run: on the way from the topic to the microphone, so that nothing
 *    stands between Stop and somebody's first score;
 *  - the recorder: after Stop, of whoever said Not now to that. The take is already
 *    safe in the outbox; the server's 428 raises the sheet over the scoring screen,
 *    Agree sends the take again, Not now keeps it on the phone (lib/rep-outbox.ts);
 *  - Hostile Q&A, Say it better's test and Upload: on entry, once the
 *    server has said the yes is missing (`/api/ai-consent`), and in the app
 *    only after iOS's mic prompt has been answered, so nothing of ours
 *    stands right before it (C11);
 *  - a word in a recording, the first time one is pressed that may have a better
 *    one (components/result/Words.tsx), and never by a page that is only looked at;
 *  - Settings, where somebody who took it back can give it again.
 * A session holds the yes in its token, so Agree refreshes the session.
 *
 * Said where there is no session to keep it, or no signal to keep it with, the yes
 * waits on this device and goes on the account the first time it can (`aiConsentHere`).
 * With no session at all (anonymous sign-in failed) it is sent as a header, which the
 * server reads only then.
 */

import { sessionKey } from "./phone-session";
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
 * Where the yes is asked, which names the sheet: the first run, on the way
 * from the topic to the microphone, the recorder, a round's first question,
 * an upload, a word looked up in a stored recording, or Settings, where
 * somebody who took it back can give it again.
 */
export type AiConsentPlace = "first" | "recorder" | "hostile" | "say" | "upload" | "words" | "settings";

/** What the four routes answer without the yes: 428, Precondition Required. */
export const AI_CONSENT_STATUS = 428;

/** A take sent with no session carries this device's yes here: the version agreed to. */
export const AI_CONSENT_HEADER = "x-ethos-ai-consent";

/** The yes that waits on this device (localStorage). */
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
    first: "Before you talk",
    recorder: "Before I score this",
    upload: "Before I score this",
    hostile: "Before your first round",
    say: "Before you say one",
    words: "Before I look this up",
    settings: "Before I score anything",
  } satisfies Record<AiConsentPlace, string>,
  /** Before a better word: what this one sends, and to whom. */
  word: "To find a better one, Ethos sends this sentence to Anthropic.",
  /** And, because there is one yes for all of it, what else it is a yes to. */
  wordToo: "The same yes lets me score you: OpenAI gets your voice, Anthropic gets the words and your numbers.",
  first: "Nothing goes until you agree.",
  close: "Neither may use it to build their AI.",
  /** To somebody with no account, over what they agree to by recording (components/TermsLine.tsx). */
  machine: "A machine scores it, not a person. You can delete it.",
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

/**
 * A yes that waits here, and whose it is: the account they were in as they said it, or nobody's where
 * there was none. That one is the guest's who is made next, by the very recording it was said for, and
 * never an account's that somebody signs in to later.
 */
interface OnDevice {
  at: string | null;
  who: string | null;
}
type Someone = { id?: unknown; is_anonymous?: unknown; user_metadata?: unknown };

function onDevice(): OnDevice | null {
  const raw = phoneStore.getItem(DEVICE_KEY);
  /* as it was kept when it could only be nobody's */
  if (raw === String(AI_CONSENT_VERSION)) return { at: null, who: null };
  try {
    const it = JSON.parse(raw ?? "null") as { v?: unknown; at?: unknown; who?: unknown } | null;
    if (it?.v !== AI_CONSENT_VERSION) return null;
    return { at: typeof it.at === "string" ? it.at : null, who: typeof it.who === "string" ? it.who : null };
  } catch {
    return null;
  }
}
const keepOnDevice = (record: AiConsentRecord, who: string | null): void => phoneStore.setItem(DEVICE_KEY, JSON.stringify({ ...record, who }));

/** The one that waits here for whoever is in. */
function waitsFor(user: Someone): OnDevice | null {
  const it = onDevice();
  return it && (it.who === null ? user.is_anonymous === true : it.who === user.id) ? it : null;
}

/** This device said yes to the current version with nobody in (used only for a send with no session). */
export function deviceAiConsent(): boolean {
  return onDevice()?.who === null;
}

/** The header a send with no session carries, once this device said yes; empty otherwise. */
export function deviceConsentHeaders(): Record<string, string> {
  return deviceAiConsent() ? { [AI_CONSENT_HEADER]: String(AI_CONSENT_VERSION) } : {};
}

const noSignal = (): boolean => typeof navigator !== "undefined" && navigator.onLine === false;
/** Who the phone's own copy of the session says is in: no network and no wait (lib/phone-session.ts). */
function someoneHere(): Someone | null {
  try {
    const user = (JSON.parse(phoneStore.getItem(sessionKey() ?? "") ?? "null") as { user?: Someone } | null)?.user;
    return user && typeof user.id === "string" ? user : null;
  } catch {
    return null;
  }
}

/**
 * Whether they have said yes, as far as this phone knows, at once and with no signal. It is what may be
 * said of a recording while there is none: "It sends itself" is only true of somebody who has.
 */
export function saidYes(): boolean {
  const user = someoneHere();
  return user ? hasAiConsent(user.user_metadata) || waitsFor(user) !== null : deviceAiConsent();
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

type Db = NonNullable<ReturnType<typeof supabaseBrowser>>;

/** On the account, and in a session whose token says so: the routes read the account, and the page its session. */
async function put(db: Db, record: AiConsentRecord): Promise<boolean> {
  try {
    const { error } = await db.auth.updateUser({ data: { [AI_CONSENT_KEY]: record } });
    if (error) return false;
    const refreshed = await db.auth.refreshSession();
    return !refreshed.error && !!refreshed.data.session;
  } catch {
    return false;
  }
}

/** One at a time: an open, the outbox and a page may all ask in the same second. */
let putting: Promise<boolean> | null = null;
/** The yes that waits here for them goes on their account and off this device. With no signal it goes on waiting, and is a yes all the same. */
async function settles(db: Db, user: Someone): Promise<boolean> {
  const it = waitsFor(user);
  if (!it) return false;
  if (noSignal()) return true;
  putting ??= put(db, { v: AI_CONSENT_VERSION, at: it.at ?? new Date().toISOString() }).finally(() => { putting = null; });
  const kept = await putting;
  if (kept) phoneStore.removeItem(DEVICE_KEY);
  return kept;
}

/**
 * The yes as this page holds it: the session's metadata when there is a
 * session (refreshed by Agree), this device's own when there is none. One that
 * waited here for a signal, or for a guest to be made, is put where it belongs. A
 * fast path only: the server decides, and a no here is asked of it.
 */
export async function aiConsentHere(): Promise<boolean> {
  const db = client();
  if (db) {
    try {
      const user = (await db.auth.getSession()).data.session?.user;
      if (user) return hasAiConsent(user.user_metadata) || (await settles(db, user));
    } catch {
      // Unreadable: as the phone's own copy has it.
    }
    /* Nobody the sign-in service can vouch for, which with that service down is not nobody: somebody who said yes months ago was asked again, and that yes was kept as nobody's. */
    if (someoneHere()) return saidYes();
  }
  return deviceAiConsent();
}

/**
 * What they have said, and when, as this page holds it: Settings says it back
 * to them. `at` is null where nobody was ever asked, and where nobody was in when
 * they said it.
 */
export async function aiConsentSaid(): Promise<{ yes: boolean; at: number | null }> {
  const db = client();
  if (db) {
    try {
      const { data } = await db.auth.getSession();
      if (data.session) {
        const meta = data.session.user?.user_metadata, waits = waitsFor(data.session.user);
        const at = Date.parse((hasAiConsent(meta) ? (meta as Record<string, AiConsentRecord>)[AI_CONSENT_KEY].at : waits?.at) ?? "");
        return { yes: hasAiConsent(meta) || waits !== null, at: Number.isFinite(at) ? at : null };
      }
    } catch {
      // Unreadable: as no session.
    }
  }
  return { yes: deviceAiConsent(), at: null };
}

/** When the server last said that it wants a yes and has none of theirs. Not for long: they may have said it on another phone by then. */
let missedAt = -Infinity;
const MISSED_MS = 10 * 60_000;
const knownMissing = (): boolean => Date.now() - missedAt < MISSED_MS;

/**
 * Whether the server would refuse this caller for want of the yes
 * (`GET /api/ai-consent`, the same check the four routes run). Unknown
 * (offline, an error) is no: the routes still guard, and a sheet that
 * cannot save is worse than the route's own answer.
 */
export const aiConsentMissing = async (): Promise<boolean> => (await serverMisses()) === true;

/** The same, and null where the server could not say. */
async function serverMisses(): Promise<boolean | null> {
  try {
    const db = client();
    const token = db ? (await db.auth.getSession()).data.session?.access_token ?? null : null;
    const res = await fetch("/api/ai-consent", {
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : deviceConsentHeaders()) },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const body = (await res.json().catch(() => null)) as { required?: unknown; consent?: unknown } | null;
    if (!body) return null;
    const missing = body.required === true && body.consent === false;
    missedAt = missing ? Date.now() : -Infinity;
    return missing;
  } catch {
    return null;
  }
}

/** A question of a service that does not answer is not waited for: a line that hangs would hold somebody's recording behind it. */
const ANSWERS_MS = 5000;
const inTime = <T,>(answer: Promise<T>, or: () => T): Promise<T> => new Promise((done) => {
  const t = setTimeout(() => done(or()), ANSWERS_MS);
  void answer.then(done, () => done(or())).finally(() => clearTimeout(t));
});

/** A yes that waits on this device is put on their account, if there is a signal and an account to put it on. Asked as the app opens and as the signal comes back (components/OutboxRetry.tsx): with no recording waiting for it, nobody else would. */
export async function settleYes(): Promise<void> {
  if (onDevice()) await aiConsentHere();
}

/**
 * Whether what is on this phone and has not gone is waiting for them to say yes. With no signal nobody
 * can be asked, and what this phone holds is what is known: a recording that waited for a yes used to
 * say that it sends itself, for as long as they were offline. And a server that could not say has not
 * said that there is a yes: "Nothing goes until you agree" holds on the day it is down as well.
 */
export async function waitsForYes(): Promise<boolean> {
  if (noSignal()) return !saidYes();
  if (await inTime(aiConsentHere(), saidYes)) return false;
  return knownMissing() || (await inTime<boolean | null>(serverMisses(), () => null)) !== false;
}

/**
 * Whether they will be asked before the next thing goes, as far as this phone knows at once. The page
 * they stop on makes room for the question by its first frame then, and not on its way to somewhere else.
 */
export const asksNext = (): boolean => knownMissing() && !noSignal() && !saidYes();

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
 * token carries it (the routes read the token). With no session, or no
 * signal to reach the account with, it is kept on this device until it can
 * be. False when it did not save, so the sheet stays and says so.
 */
export async function agreeAiConsent(): Promise<boolean> {
  const record: AiConsentRecord = { v: AI_CONSENT_VERSION, at: new Date().toISOString() };
  if (noSignal()) {
    const id = someoneHere()?.id;
    keepOnDevice(record, typeof id === "string" ? id : null);
    return true;
  }
  const db = client();
  let user: Someone | null = null;
  if (db) {
    try {
      user = (await db.auth.getSession()).data.session?.user ?? null;
    } catch {
      user = null;
    }
  }
  if (!db || !user) {
    /* nobody's, or theirs whom the sign-in service cannot vouch for just now: then it waits for them, as one said with no signal does */
    const id = someoneHere()?.id;
    keepOnDevice(record, typeof id === "string" ? id : null);
    return true;
  }
  const kept = await put(db, record);
  if (kept && waitsFor(user)) phoneStore.removeItem(DEVICE_KEY);
  return kept;
}

/**
 * Withdraw (Settings, Privacy and data, plan P2b): the record goes from
 * the account and from this device, and the session is refreshed so the
 * routes see it at once. The next recording asks again.
 */
export async function withdrawAiConsent(): Promise<boolean> {
  phoneStore.removeItem(DEVICE_KEY);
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
