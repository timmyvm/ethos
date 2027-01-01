/**
 * The outbox: finished recordings, held on the device until the server
 * confirms it stored them.
 *
 * Losing ninety seconds of speaking to one bad minute of wifi is the
 * worst failure in the product. The in-memory retry (the `pendingRef`
 * on the recording screen) survives a failed request but not a closed
 * tab, so the blob goes into IndexedDB the moment recording stops,
 * BEFORE the first upload attempt, and leaves only when /api/analyze
 * answers with a stored recording id. Anything still here on the next visit
 * is re-sent quietly in the background (components/OutboxRetry.tsx).
 *
 * Native IndexedDB only, no wrapper library. Every call degrades to a
 * no-op where IndexedDB is missing (SSR, some private windows): the
 * product's floor is the old behavior, never a crash.
 */

import { letRest, lineUpSince, markScored } from "./account-gate";
import { AI_CONSENT_STATUS, aiConsentHere, askAiConsent, deviceConsentHeaders, isAiConsentRefusal, waitsForYes } from "./ai-consent";
import { STREAM_TYPE, readAnalyze, type AnalyzeEvent } from "./analyze-stream";
import { parseEnvelope } from "./envelope";
import { forgetRecordings } from "./held";
import { phoneToken, phoneUser } from "./phone-session";
import { openStore } from "./store";
import { supabaseBrowser } from "./supabase-browser";
import { needsSupport } from "./support-line";

export interface OutboxRep {
  /** Client-generated: `<timestamp>-<lessonId>-<random>`. */
  id: string;
  createdAt: number;
  audio: Blob;
  filename: string;
  /** Every non-audio field of the /api/analyze form, ready to replay. */
  fields: Record<string, string>;
  /**
   * Who recorded it: the session's user id when it was held, null when
   * no session existed or could be made (offline on a first recording,
   * local mode). Missing on recordings held before this field existed.
   */
  owner?: string | null;
  /** Background sends that failed, and when the last one was tried. */
  attempts?: number;
  lastTriedAt?: number;
}

/**
 * Answers no resend can change: an empty or unreadable file (400, 422)
 * or one over the size limit (413). The outbox lets these go rather than
 * sending them on every visit for ever. A 428 is never one: it means the
 * yes to the AI services is missing (lib/ai-consent.ts), and the take
 * waits on the phone until it is given, however long that is. Nor is a
 * guest's 413 (`tooBig`, over the 4 MB a recording without an account
 * may be): an account changes that answer, so the take waits for one.
 */
export function isFinalReject(status: number, data?: unknown): boolean {
  if (status === 413 && (data as { tooBig?: unknown } | null | undefined)?.tooBig === true) return false;
  return status === 400 || status === 413 || status === 422;
}

/**
 * The held recordings the signed-in account (`me`, null when signed
 * out) may send now. Another account's stay parked until it is back:
 * signing out leaves them on the device, never sends them as whoever
 * signs in next. A recording made with no session goes to whoever this
 * device is, since no one else ever held it; one from before owners were
 * kept goes only into a live session.
 */
export function ownedBy(reps: OutboxRep[], me: string | null): OutboxRep[] {
  return reps.filter((r) =>
    r.owner === undefined ? me !== null : r.owner === null ? true : r.owner === me
  );
}

/** Waits between attempts. Three retries: patient, not stubborn. */
export const RETRY_DELAYS_MS = [2_000, 8_000, 30_000];

/**
 * A watched send (the recorder's) that has heard nothing from the route
 * this long is cut and counted as a failed try (L1-10): the request was
 * left hanging on a dead connection, and the ladder sends the same take
 * again under the same key, so the server stores it once. Once the route
 * has said anything (`received` and on) it is streaming the take's own
 * answer and is never cut, however long Demos takes.
 */
export const SILENT_SEND_MS = 90_000;

// ---- The ladder the wait reads (the premium-states plan, S4) -------------

/** Where a watched send is on its ladder: what the scoring wait says. */
interface Ladder {
  /** The try on now, or the last one made, from 0. */
  attempt: number;
  /** How many tries this send has in all. */
  tries: number;
  /** When the next try goes, while the ladder waits for it; null otherwise. */
  nextAt: number | null;
  /** What the last try came to: the server's own answer, or 0 where nobody answered, which may as well have been their signal. */
  status: number;
  /** A request is out now. */
  sending: boolean;
}

const LADDER_IDLE: Ladder = { attempt: 0, tries: RETRY_DELAYS_MS.length + 1, nextAt: null, status: 0, sending: false };
let ladderNow: Ladder = LADDER_IDLE;
const ladderHeard = new Set<() => void>();
/** Ends the wait for the next try, while one runs. */
let ladderSkip: (() => void) | null = null;
/** Screens showing the ladder now (the scoring wait). */
let ladderWatchers = 0;

function setLadder(next: Partial<Ladder>): void {
  ladderNow = { ...ladderNow, ...next };
  for (const fn of [...ladderHeard]) fn();
}

/**
 * The recorder's ladder, as a store a screen can read
 * (`useSyncExternalStore(ladder.subscribe, ladder.get)`): the try on
 * now, how many there are, when the next goes, and whether one is out.
 * Only a watched send (one that reads the stages: the recorder's and an
 * upload's) moves it: the background flush and a Hostile round leave it be.
 * `skip` is Send now: the wait ends and the next try goes at once.
 */
export const ladder = {
  subscribe(fn: () => void): () => void {
    ladderHeard.add(fn);
    return () => {
      ladderHeard.delete(fn);
    };
  },
  get(): Ladder {
    return ladderNow;
  },
  skip(): void {
    const go = ladderSkip;
    ladderSkip = null;
    go?.();
  },
  /**
   * A screen that shows the ladder says so while it stands; with none
   * standing when a watched take lands, the screen was left, and the
   * landing is said where the person is (`reportLanded`).
   */
  watch(): () => void {
    ladderWatchers += 1;
    let on = true;
    return () => {
      if (!on) return;
      on = false;
      ladderWatchers -= 1;
    };
  },
};

/** The wait before try `i + 1`, ended early by `ladder.skip()` when the ladder is the recorder's. */
function waitForNext(ms: number, watched: boolean): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(done, ms);
    function done() {
      clearTimeout(timer);
      if (watched && ladderSkip === done) ladderSkip = null;
      resolve();
    }
    if (watched) ladderSkip = done;
  });
}

// ---- A landing, said where the person is ----------------------------------

/** Said on the window when a held take lands (Today and the Log answer it). */
export const LANDED_EVENT = "ethos:outbox-landed";
/** Said when a held take is let go for good (the server will never take it). */
export const DROPPED_EVENT = "ethos:outbox-dropped";

/** A held take that landed, or was let go, as the strip says it (lib/landed.ts). */
export interface Landing {
  /** The outbox id (the take's key). */
  id: string | null;
  /** The stored recording; null for a take let go. */
  repId: string | null;
  /** What it was filed as (lib/lesson-progress.ts), which is what it was about. */
  lessonId?: string | null;
  /** The take's length from its envelope (samples over rate); null when it carried none. */
  seconds: number | null;
  /** When it was spoken (ms), or null for one that never said. */
  recordedAt: number | null;
  /** Its Ethos score; null when it has none (too short, capped, or let go). */
  ethosIndex: number | null;
  /** How many words were heard in it, which is why a short one has no score; null where the answer does not say. */
  words: number | null;
  /** Let go: the route will never take it. */
  dropped?: boolean;
  /** Let go because no speech was heard in it. */
  unheard?: boolean;
  /** Its words sound like somebody thinking of harming themselves, and nobody was there when they came back: the support line comes up wherever this is said, before it is (components/OutboxRetry.tsx). In memory and nowhere else (#562). */
  heavy?: boolean;
  at: number;
}

/** How long an unsaid landing waits for Today or the Log to say it. */
const LANDING_KEEP_MS = 10 * 60_000;
let landings: Landing[] = [];

/**
 * The take's length, from the envelope it was sent with: samples over rate, whole seconds, as the
 * recorder's clock had them when it stopped (0:10 until it is 0:11, so one recording is as long on
 * every screen). Two samples may still have been on their way, and a full minute is a minute.
 */
export function envelopeSeconds(raw: string | null | undefined): number | null {
  const env = parseEnvelope(raw ?? null);
  if (!env || env.rate <= 0) return null;
  return Math.floor((env.levels.length + 2) / env.rate);
}

/** When it was spoken: its own `recordedAt`, which every send carries (`replayForm`). */
function spokenAt(form: FormData): number | null {
  const at = Number(form.get("recordedAt"));
  return Number.isFinite(at) && at > 0 ? at : null;
}

function announce(name: string, landing: Landing): void {
  landings = [...landings.filter((l) => l.heavy || Date.now() - l.at < LANDING_KEEP_MS), landing].slice(-3);
  try {
    if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
      window.dispatchEvent(new CustomEvent(name, { detail: landing }));
    }
  } catch {
    // No window to say it on: it waits in the list for the next screen.
  }
}

/** A held take landed: the toast says so once, on the screen the person is on or the next Today or Log. */
export function reportLanded(form: FormData, data: unknown): void {
  const body = (data ?? {}) as { repId?: unknown; ethosIndex?: unknown; transcript?: unknown; metrics?: { wordCount?: unknown } | null };
  const words = body.metrics?.wordCount;
  /* The wait and the results read the words for this, and nobody is on either: they had left, or there was no signal. Before it is announced, so whatever reads it again finds a quiet visit. */
  const heavy = typeof body.transcript === "string" && needsSupport(body.transcript);
  if (heavy) letRest();
  announce(LANDED_EVENT, {
    ...(heavy && !lineUpSince(spokenAt(form)) ? { heavy } : null),
    id: typeof form.get("clientId") === "string" ? (form.get("clientId") as string) : null,
    repId: typeof body.repId === "string" ? body.repId : null,
    lessonId: form.get("lessonId") as string | null,
    seconds: envelopeSeconds(form.get("envelope") as string | null),
    recordedAt: spokenAt(form),
    ethosIndex: typeof body.ethosIndex === "number" ? body.ethosIndex : null,
    words: typeof words === "number" ? words : null,
    at: Date.now(),
  });
}

/** A held take the server will never take, let go: said once, as a landing is. */
export function reportDropped(form: FormData, data: unknown): void {
  announce(DROPPED_EVENT, {
    id: typeof form.get("clientId") === "string" ? (form.get("clientId") as string) : null,
    repId: null,
    lessonId: form.get("lessonId") as string | null,
    seconds: envelopeSeconds(form.get("envelope") as string | null),
    recordedAt: spokenAt(form),
    ethosIndex: null,
    words: null,
    dropped: true,
    unheard: (data as { unheard?: unknown } | null)?.unheard === true,
    at: Date.now(),
  });
}

/** Every landing not yet said (the newest last), taken: each is said once. */
export function takeLandings(): Landing[] {
  const fresh = landings.filter((l) => l.heavy || Date.now() - l.at < LANDING_KEEP_MS);
  landings = [];
  return fresh;
}

const DB_NAME = "ethos-outbox";
const STORE = "reps";

export function newOutboxId(lessonId: string): string {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${Date.now()}-${lessonId.replace(/[^\w-]/g, "_")}-${rand}`;
}

const openDb = () => openStore(DB_NAME, STORE);

function done(tx: IDBTransaction): Promise<boolean> {
  return new Promise((resolve) => {
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
    tx.onabort = () => resolve(false);
  });
}

export async function outboxPut(rep: OutboxRep): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  try {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(rep);
    const ok = await done(tx);
    db.close();
    return ok;
  } catch {
    db.close();
    return false;
  }
}

export async function outboxAll(): Promise<OutboxRep[]> {
  const db = await openDb();
  if (!db) return [];
  try {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).getAll();
    const rows = await new Promise<OutboxRep[]>((resolve) => {
      req.onsuccess = () => resolve((req.result as OutboxRep[]) ?? []);
      req.onerror = () => resolve([]);
    });
    db.close();
    return rows.sort((a, b) => a.createdAt - b.createdAt);
  } catch {
    db.close();
    return [];
  }
}

/** One of them as it is now, or null where it has gone: sent, or deleted. */
export async function outboxOne(id: string): Promise<OutboxRep | null> {
  const db = await openDb();
  if (!db) return null;
  try {
    const req = db.transaction(STORE, "readonly").objectStore(STORE).get(id);
    const row = await new Promise<OutboxRep | null>((resolve) => {
      req.onsuccess = () => resolve((req.result as OutboxRep | undefined) ?? null);
      req.onerror = () => resolve(null);
    });
    db.close();
    return row;
  } catch {
    db.close();
    return null;
  }
}

/** A try that came to nothing, written on one that is still here, in one go: one somebody deleted while it was on its way is never put back by it. */
export async function outboxNote(id: string, note: Pick<OutboxRep, "attempts" | "lastTriedAt">): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE, "readwrite"), store = tx.objectStore(STORE), req = store.get(id);
    req.onsuccess = () => { if (req.result) store.put({ ...(req.result as OutboxRep), ...note }); };
    await done(tx);
  } catch {
    // Not noted: it is tried again a little sooner.
  }
  db.close();
}

export async function outboxDelete(id: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    await done(tx);
  } catch {
    // Deletion failing just means one extra re-send later.
  }
  db.close();
}

/**
 * Rebuild the /api/analyze form from a stored record. It carries when
 * the recording was spoken (`recordedAt`), so a take the outbox sends
 * hours later still lands on its own day. Added here rather than to
 * `fields`, so recordings already held on a device carry it too.
 */
export function replayForm(rep: OutboxRep): FormData {
  const form = new FormData();
  form.append("audio", rep.audio, rep.filename);
  for (const [k, v] of Object.entries(rep.fields)) form.append(k, v);
  if (!("recordedAt" in rep.fields)) {
    form.append("recordedAt", String(rep.createdAt));
  }
  // The recording's key: every resend of this take carries the same one,
  // so the server stores it once however many times it arrives.
  if (!("clientId" in rep.fields)) form.append("clientId", rep.id);
  return form;
}

/**
 * Ids currently being uploaded in this tab, so the background flush
 * and the recording screen never send the same recording twice at once.
 */
const inFlight = new Set<string>();

/** Tells the ladder's listeners a take started or stopped going, so a waiting row reads it again. */
function heardInFlight(): void {
  for (const fn of [...ladderHeard]) fn();
}

export function markInFlight(id: string): void {
  inFlight.add(id);
  heardInFlight();
}

export function clearInFlight(id: string): void {
  inFlight.delete(id);
  heardInFlight();
}

export function isInFlight(id: string): boolean {
  return inFlight.has(id);
}

/**
 * The ones a page is standing on: the recorder with its own on the screen, which it tries
 * again itself, so that when it goes it has its words, its count and its stars. Behind it
 * nothing is sent (lib/outbox-flush.ts), or the page went on saying that it had not gone.
 */
const onScreen = new Set<string>();
export function holdOnScreen(id: string): () => void {
  onScreen.add(id);
  return () => { onScreen.delete(id); };
}
export const isOnScreen = (id: string): boolean => onScreen.has(id);

/** What became of one that is on its way already, once nobody is sending it any more: where it landed, or null where it did not. */
export function whatCame(id: string): Promise<Landing | null> {
  return new Promise((resolve) => {
    let came: Landing | null = null, off = () => {};
    const hear = (e: Event) => { const l = (e as CustomEvent<Landing>).detail; if (l?.id === id) came = l; };
    const look = () => {
      if (inFlight.has(id)) return;
      window.removeEventListener(LANDED_EVENT, hear);
      off();
      resolve(came);
    };
    window.addEventListener(LANDED_EVENT, hear);
    off = ladder.subscribe(look);
    look();
  });
}

let stills = 0;
/** All of theirs is about to be deleted: nothing more sets off, and this is there once nothing is on its way, or after `most`. One that landed after the delete would be back. Call what it answers with when the delete is over. */
export async function stillTheOutbox(most = 20_000): Promise<() => void> {
  stills++;
  if (inFlight.size) await new Promise<void>((resolve) => {
    let off = () => {};
    const over = () => { off(); clearTimeout(t); resolve(); };
    const t = setTimeout(over, most);
    off = ladder.subscribe(() => { if (!inFlight.size) over(); });
  });
  let on = true;
  return () => { if (on) stills--; on = false; };
}
export const isOutboxStill = (): boolean => stills > 0;

/**
 * One send, read to its answer. A caller that watches the stages
 * (`onEvent`: the recorder, an upload) asks for the answer in parts (#472) and is
 * handed each as it lands; the status and body are the answer's either
 * way (lib/analyze-stream.ts `readAnalyze`).
 */
async function post(
  form: FormData,
  token: string | null,
  onEvent?: (event: AnalyzeEvent) => void
): Promise<{ status: number; ok: boolean; data: unknown }> {
  // With no session, this device's yes to the AI services rides along (lib/ai-consent.ts).
  const headers: Record<string, string> = token ? {} : deviceConsentHeaders();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (onEvent) headers.Accept = `${STREAM_TYPE}, application/json`;
  /* A watched send that hears nothing for SILENT_SEND_MS is cut (L1-10);
     the first stage the route says (`received`) disarms the cut for good. */
  const cut = onEvent && typeof AbortController !== "undefined" ? new AbortController() : null;
  let timer: ReturnType<typeof setTimeout> | null = cut ? setTimeout(() => cut.abort(), SILENT_SEND_MS) : null;
  const disarm = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  const heard = onEvent
    ? (event: AnalyzeEvent) => {
        disarm();
        onEvent(event);
      }
    : undefined;
  try {
    const res = await fetch("/api/analyze", {
      method: "POST",
      body: form,
      headers: Object.keys(headers).length ? headers : undefined,
      ...(cut ? { signal: cut.signal } : {}),
    });
    const { status, data } = await readAnalyze(res, heard);
    return { status, ok: status >= 200 && status < 300, data };
  } finally {
    disarm();
  }
}

interface SendOutcome {
  /** The request round-tripped and the body parsed. */
  ok: boolean;
  status: number;
  /** True when the server confirmed a stored recording (or there are no
   *  accounts here at all, so nothing was ever going to store it). */
  settled: boolean;
  data: unknown;
}

/**
 * Where an upload's token comes from: asked for on every try, so a
 * ladder that runs for minutes never sends one that lapsed meanwhile.
 * `force` asks for a refreshed one, after the server said it lapsed.
 */
type TokenSource = (force?: boolean) => Promise<string | null>;

/**
 * One upload attempt with the retry ladder. Retries only what waiting
 * can fix: network failures and gateway 5xx. A 4xx (including the rate
 * limiter's 429) is an answer, not an outage, except a 401 for a lapsed
 * sign-in, which is refreshed once and sent again, and a 428 for the
 * missing yes to the AI services (lib/ai-consent.ts), answered once:
 *  - the page already holds the yes (agreed on another screen, a token
 *    from before Agree): a refreshed token, and the take goes again;
 *  - whoever watches the stages (`onEvent`: the recorder after Stop, an
 *    upload): the gate asks. Agree sends it again; Not now leaves the
 *    428 as the answer, which keeps the take in the outbox, never final;
 *  - anyone else (the background flush, a round's banking): no sheet of
 *    their own; the 428 is the answer, and the take waits.
 *
 * With no session to keep it under, nothing is sent. The server would score it
 * and store nothing, and the copy here was then let go of: somebody whose guest's
 * session could not be made (thirty an hour is the auth server's own limit for one
 * address) saw their first number and had no recording behind it. So that is a try
 * with no answer, and it waits here for the next.
 */
export async function sendWithRetry(
  form: FormData,
  token: string | null | TokenSource,
  onAttempt?: (attempt: number) => void,
  /** How many sends at most. The background flush sends once: the next
   *  app open or return to the network is its retry. */
  tries: number = RETRY_DELAYS_MS.length + 1,
  /** Each stage the route reaches, as it reaches it (#472): what the wait says he is doing. */
  onEvent?: (event: AnalyzeEvent) => void
): Promise<SendOutcome> {
  const attempts = Math.max(1, tries);
  const source: TokenSource =
    typeof token === "function" ? token : async () => token;
  /* A send whose stages are watched is the ladder the wait on the screen
     reads; nobody else's moves it. */
  const watched = onEvent !== undefined;
  const step = (next: Partial<Ladder>) => {
    if (watched) setLadder(next);
  };
  if (watched) {
    ladderSkip = null;
    setLadder({ ...LADDER_IDLE, tries: attempts });
  }
  try {
    return await ladderRun();
  } finally {
    step({ sending: false, nextAt: null });
  }

  async function ladderRun(): Promise<SendOutcome> {
    let refreshed = false;
    let consentAsked = false;
    let last: SendOutcome = { ok: false, status: 0, settled: false, data: null };
    /* "Nothing goes until you agree." So it is asked before the first byte, and not once the whole recording has been up to be turned away: on a poor signal that was a minute of waiting for a question. Behind their back nothing is asked and nothing is sent (lib/outbox-flush.ts), and the server refuses one that comes without. */
    step({ attempt: 0, sending: true, nextAt: null });
    if (watched && !(typeof navigator !== "undefined" && navigator.onLine === false) && (await waitsForYes())) {
      consentAsked = true;
      if (!(await askAiConsent("recorder"))) return { ok: false, status: AI_CONSENT_STATUS, settled: false, data: { aiConsent: true } };
    }
    for (let i = 0; i < attempts; i++) {
      onAttempt?.(i);
      step({ attempt: i, sending: true, nextAt: null });
      try {
        /* With no signal and a token that has run out: the auth client tries for half a minute to renew it, and the wait said Sending all that time. One that is still good is sent with, whatever the browser says of the network. */
        if (typeof navigator !== "undefined" && navigator.onLine === false && !phoneToken()) throw new Error("offline");
        let sent = await source();
        if (!sent && supabaseBrowser()) throw new Error("no session");
        let res = await post(form, sent, onEvent);
        // The sign-in lapsed between the token and the server (a long
        // ladder, a queue of flushes): refresh once and send again.
        if (res.status === 401 && !refreshed && typeof token === "function") {
          refreshed = true;
          const fresh = await source(true);
          if (fresh) {
            sent = fresh;
            res = await post(form, sent, onEvent);
          }
        }
        // The yes to the AI services is missing on the server (428): once.
        if (isAiConsentRefusal(res.status, res.data) && !consentAsked) {
          consentAsked = true;
          const held = await aiConsentHere();
          const yes = held || (onEvent !== undefined && (await askAiConsent("recorder")));
          if (yes) {
            // Held already: the token predates it, so a fresh one. Just
            // agreed: Agree refreshed the session, and the source reads it.
            const next = await source(held);
            if (next || !sent) {
              sent = next;
              res = await post(form, sent, onEvent);
            }
          }
        }
        const data = res.data;
        if (res.ok && data) {
          // A recording landed: no tab opens on the numbers from before it.
          forgetRecordings();
          const { repId = null, scorable } = data as { repId?: string | null; scorable?: boolean };
          const settled = repId !== null || !sent;
          /* A guest's first with a score: the next one needs an account, and the gate knows it from here on without asking. */
          if (repId !== null && scorable && phoneUser()?.is_anonymous) markScored();
          /* The recorder's take landing after its screen was left (Back to
             Today mid-ladder): said where the person is now. */
          if (watched && ladderWatchers === 0 && repId !== null) reportLanded(form, data);
          return { ok: true, status: res.status, settled, data };
        }
        last = { ok: false, status: res.status, settled: false, data };
        // 5xx from a gateway is weather; anything else is a verdict.
        if (res.status < 500) return last;
      } catch {
        // No answer, or cut after SILENT_SEND_MS with nothing heard: a failed try.
        last = { ok: false, status: 0, settled: false, data: null };
      }
      // Waiting out a retry while offline is theatre; stop and let the
      // `online` event trigger the next try.
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        return last;
      }
      if (i < attempts - 1 && i < RETRY_DELAYS_MS.length) {
        step({ sending: false, nextAt: Date.now() + RETRY_DELAYS_MS[i], status: last.status });
        await waitForNext(RETRY_DELAYS_MS[i], watched);
      }
    }
    return last;
  }
}
