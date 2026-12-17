/**
 * The daily reminder inside the iPhone app (C5): a local notification the
 * phone itself rings, through @capacitor/local-notifications. The app's
 * web view has no Web Push, so the server's reminder (app/api/push/cron)
 * cannot reach it; this keeps the same rules on the phone:
 *
 *   - one a day, in the window the person chose (the hour and the two
 *     after it, less quiet hours), at the hour inside it they most often
 *     start (#529, lib/send-time.ts: the same `sendHour` the server uses,
 *     on the same recordings);
 *   - never on a day already practised (#143): today's is left out once a
 *     recording has landed today, and every recording that lands moves it
 *     (lib/reminders.ts `armReminder`, which the recorder and Today call,
 *     comes here inside the app);
 *   - the same words (lib/reminder-copy.ts): the day's title, rotating, and
 *     the last take's number;
 *   - asked for only from a tap (STATE.md, Reminders): nothing here asks
 *     iOS for permission except `askPermission`, which Settings calls from
 *     its switch, and nothing is scheduled until iOS has said yes, because
 *     the plugin's `schedule` asks by itself when it has not been asked.
 *
 * A notification cannot check anything when it rings, so the next
 * `DAYS_AHEAD` days are booked at once and booked again whenever the app
 * opens, comes back, or a recording lands. Someone who stops opening the
 * app still gets one a day for four weeks, then none.
 *
 * Nothing about the reminder leaves the phone: the hour stays in its
 * prefs, and no account row or server learns it (Privacy says so).
 *
 * Every plugin call is a dynamic import, so a browser never downloads it,
 * and every call is caught: a build without the plugin (TestFlight 5.1
 * and 7, or a 1.0 that left it out at D2's cut-off) reads as
 * "unavailable", and the reminder is gone from that build: no Settings
 * row, no Help answer, and the page goes back to Settings
 * (`remindersOffered`, review fix F6; COPY-RULES "True or gone").
 *
 * One more notification lives here, apart from the daily ones: the free
 * trial's reminder (paywall v2, docs/paywall-v2/plan.md 5.4), id
 * `TRIAL_ID`, booked (`bookTrialReminder`) for 9 am on the cancel-by
 * date: by itself on the trial's "You're in" once the server has verified
 * the free trial (Timothy, 17 Dec; iOS asked there if it never was), or
 * from Settings, Plan's row. Nothing that clears the daily reminder touches it
 * (Off, Delete account, a guest wiped: none of them ends the Apple plan,
 * so none takes back a reminder Ethos promised); it goes only through
 * `cancelTrialReminder` (Settings, Plan's Remove) or the re-check
 * (`checkTrialReminder`), which drops it once StoreKit says the trial
 * will not renew, has gone, or has already renewed.
 */

import { fetchReps } from "./client-data";
import type { StoreTransaction } from "./native-store";
import { shortDate } from "./plan-view";
import { readPrefs } from "./prefs";
import { lastTake, reminderCopy, takeLine, TEST_COPY, type LastTake } from "./reminder-copy";
import { localDayKey } from "./scored-left";
import { firstsByDay, sendHour, windowHours } from "./send-time";
import { readSpokeHint } from "./spoke-hint";

/** What a reminder carries, so a tap on it can be told from anything else. */
export const REMINDER_KIND = "ethos-daily";
export const TEST_KIND = "ethos-test";
/** Where a tap on the reminder lands: Today, with Start on it. */
export const REMINDER_URL = "/";

/** The reminders' own ids: FIRST_ID is today's, FIRST_ID + n is n days on. */
export const FIRST_ID = 4300;
/** Days booked ahead; iOS holds up to 64 pending notifications an app. */
export const DAYS_AHEAD = 28;
/** Settings' Send a test, which replaces itself if tapped twice. */
export const TEST_ID = 4399;
export const TEST_DELAY_S = 10;

/**
 * A time this close is never handed to iOS: the plugin rings a time
 * already past at once, so a reminder booked as its minute turned would
 * ring now instead of being skipped.
 */
export const MIN_LEAD_MS = 60_000;

/**
 * iOS plays its own notification sound for a name it cannot find
 * (the plugin's `sound`; left out, the reminder would arrive silent).
 */
const SOUND = "default";

export interface Planned {
  id: number;
  at: Date;
  /** The local day it rings on, "YYYY-MM-DD". */
  day: string;
  title: string;
  body: string;
}

/**
 * The reminders to book, from now: one a day for `days` days, at the
 * window's hour for that kind of day (weekday or weekend), leaving out a
 * day already practised (only today can be) and any time already past.
 * Empty when the reminder is off or its window is all quiet hours. Pure.
 */
export function planReminders(p: {
  hour: number | null;
  quietFrom: number;
  quietTo: number;
  now: Date;
  /** The local day of the newest recording ("YYYY-MM-DD"), or null. */
  spokeOn: string | null;
  /** When recent recordings started, for the hour inside the window. */
  starts?: readonly Date[];
  last?: LastTake | null;
  days?: number;
}): Planned[] {
  if (p.hour === null) return [];
  const hours = windowHours(p.hour, p.quietFrom, p.quietTo);
  if (hours.length === 0) return [];
  const firsts = firstsByDay(p.starts ?? [], p.now.getTimezoneOffset(), p.now);
  const today = localDayKey(p.now);
  const last = p.last ?? null;
  const body = takeLine(last);
  const out: Planned[] = [];
  for (let i = 0; i < (p.days ?? DAYS_AHEAD); i++) {
    const date = new Date(p.now.getFullYear(), p.now.getMonth(), p.now.getDate() + i);
    const day = localDayKey(date);
    if (day === today && p.spokeOn === today) continue;
    const weekend = date.getDay() === 0 || date.getDay() === 6;
    const at = sendHour(hours, weekend, firsts);
    const when = new Date(date.getFullYear(), date.getMonth(), date.getDate(), at, 0, 0, 0);
    if (when.getTime() - p.now.getTime() < MIN_LEAD_MS) continue;
    const { title } = reminderCopy({ hour: at, onTime: true, last, day });
    out.push({ id: FIRST_ID + i, at: when, day, title, body });
  }
  return out;
}

/** Every id a reminder may hold, so a booking can be cleared whole. */
export const REMINDER_IDS: readonly number[] = Array.from({ length: DAYS_AHEAD }, (_, i) => FIRST_ID + i);

/** The plugin's notification, as `schedule` takes it. */
export function toNotification(r: Planned) {
  return {
    id: r.id,
    title: r.title,
    body: r.body,
    schedule: { at: r.at, allowWhileIdle: true },
    sound: SOUND,
    threadIdentifier: REMINDER_KIND,
    extra: { kind: REMINDER_KIND, url: REMINDER_URL },
  };
}

/** What a tap on a delivered notification asks of the page, or null. */
export function tapGoesTo(extra: unknown): string | null {
  const e = extra as { kind?: unknown; url?: unknown } | null | undefined;
  const home = e?.kind === REMINDER_KIND ? REMINDER_URL : e?.kind === TRIAL_KIND ? TRIAL_URL : null;
  if (!e || home === null) return null;
  return typeof e.url === "string" && e.url.startsWith("/") && !e.url.startsWith("//") ? e.url : home;
}

/* ---- the free trial's reminder (paywall v2, plan 5.4) -------------------- */

/**
 * The trial reminder's own id: outside the daily ids (`FIRST_ID` to
 * `FIRST_ID + DAYS_AHEAD - 1`, 4300 to 4327) and the test's (4399), so
 * nothing that clears the daily booking reaches it. With it (and Send a
 * test's), Ethos holds at most 30 of the 64 pending notifications iOS
 * keeps for an app.
 */
export const TRIAL_ID = 4390;
export const TRIAL_KIND = "ethos-trial";
/** Where a tap on it lands: Settings, Plan, which says whether the trial renews and how to cancel it. */
export const TRIAL_URL = "/settings/plan";
/** The local hour it rings on the cancel-by date (plan 4.1, `reminderAt`). */
export const TRIAL_REMINDER_HOUR = 9;
/** A reminder due sooner than this after the tap is not booked: the person sees the date only (plan 4.1). */
export const TRIAL_MIN_LEAD_MS = 60 * 60_000;
/** Apple asks for a cancel at least this long before a trial ends (https://support.apple.com/en-us/118428): a reminder later than that is no use. */
export const TRIAL_CANCEL_NOTICE_MS = 24 * 60 * 60_000;
/**
 * How far past the trial's end the phone's entitlement has to run before
 * it reads as renewed (plan 5.4, the re-check): only a paid month moves
 * it that far, and a clock change or the calendar-or-absolute question
 * moves it by hours at most.
 */
export const TRIAL_RENEWED_AFTER_MS = 24 * 60 * 60_000;

/**
 * The trial reminder's words (plan 3.2). The title is Demos's register,
 * seen once; the body is the ledger: one date and nothing else. No price
 * and no transaction (DPLA, Attachment 1 §4, warns against transactional
 * information in a notification), and no instruction, so it is still
 * true if it rings after a cancel, a renewal or a deleted account.
 */
export const TRIAL_COPY = {
  title: "Demos checked the calendar",
  body: (endShort: string) => `Your free trial of Ethos Premium ends ${endShort}.`,
} as const;

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

/** "Sat 19 Dec": the weekday, then `shortDate` (the year added past 300 days), on this phone's calendar. */
export function trialDayLabel(d: Date, now: Date): string {
  return `${WEEKDAYS[d.getDay()]} ${shortDate(d, now)}`;
}

/** What the booking reads: the trial's end, the cancel-by date (any instant on that local day), now, and Apple's environment when known. */
export interface TrialReminderInput {
  /** The trial's end as the sheet shows it (lib/trial.ts `shownEnd`). */
  end: Date;
  /** The cancel-by date (lib/trial.ts `cancelBy`): its local day is the one that rings. */
  cancelBy: Date;
  now: Date;
  /**
   * The verify answer's `environment` ("Production" or "Sandbox"). Kept
   * on the notification, so the re-check knows a Sandbox trial, whose
   * periods run in minutes, even once the phone holds no entitlement to
   * say so. Optional: absent reads as Production.
   */
  environment?: string;
}

/** When the reminder rings: 9 am on the cancel-by date, or null when that is under an hour from now or too close to the end to act on. Pure. */
export function trialReminderAt(p: Pick<TrialReminderInput, "end" | "cancelBy" | "now">): Date | null {
  const end = p.end.getTime();
  const now = p.now.getTime();
  if (!Number.isFinite(end) || !Number.isFinite(now) || !Number.isFinite(p.cancelBy.getTime())) return null;
  const c = p.cancelBy;
  const at = new Date(c.getFullYear(), c.getMonth(), c.getDate(), TRIAL_REMINDER_HOUR, 0, 0, 0);
  if (at.getTime() - now < TRIAL_MIN_LEAD_MS) return null;
  if (at.getTime() > end - TRIAL_CANCEL_NOTICE_MS) return null;
  return at;
}

/** The trial reminder as the plugin's `schedule` takes it, or null when there is nothing to book. Pure. */
export function trialNotification(p: TrialReminderInput) {
  const at = trialReminderAt(p);
  if (!at) return null;
  return {
    id: TRIAL_ID,
    title: TRIAL_COPY.title,
    body: TRIAL_COPY.body(trialDayLabel(p.end, p.now)),
    schedule: { at, allowWhileIdle: true },
    sound: SOUND,
    threadIdentifier: TRIAL_KIND,
    extra: {
      kind: TRIAL_KIND,
      url: TRIAL_URL,
      end: p.end.toISOString(),
      ...(typeof p.environment === "string" && p.environment ? { environment: p.environment } : {}),
    },
  };
}

/** What the trial reminder's notification carries back from iOS's pending list. */
export interface HeldTrial {
  /** The trial's end it was booked for, or null when it can't be read. */
  end: Date | null;
  environment: string | null;
}

/** Sandbox (TestFlight and App Review included) and Xcode's StoreKit testing shorten subscription time: a week there runs in minutes, or a day. */
const fastClock = (environment: string | null | undefined) => environment === "Sandbox" || environment === "Xcode";

/**
 * Whether a held trial reminder stays, from the phone's own current
 * entitlements (plan 5.4, the re-check). It goes when StoreKit says the
 * plan will not renew (`willCancel === true`); outside Sandbox, also when
 * there is no current entitlement for the product (it ended, or was
 * refunded) or when its expiry has moved more than a day past the trial's
 * end (it renewed). In Sandbox only `willCancel === true` takes it, as
 * periods there run in minutes. `willCancel` null or absent, StoreKit
 * unable to say, never takes it. Pure.
 */
export function trialReminderStays(held: HeldTrial, transactions: readonly StoreTransaction[], productId: string | readonly string[]): boolean {
  const ids: readonly string[] = typeof productId === "string" ? [productId] : productId;
  const mine = transactions.filter((t) => ids.includes(t.productId));
  if (mine.some((t) => t.willCancel === true)) return false;
  if (fastClock(held.environment) || mine.some((t) => fastClock(t.environment))) return true;
  if (mine.length === 0) return false;
  const end = held.end?.getTime() ?? NaN;
  if (!Number.isFinite(end)) return true;
  return !mine.some((t) => {
    const expires = t.expirationDate ? Date.parse(t.expirationDate) : NaN;
    return Number.isFinite(expires) && expires > end + TRIAL_RENEWED_AFTER_MS;
  });
}

/** The held trial reminder in iOS's pending list, or null with none. */
export function heldTrial(pending: unknown): HeldTrial | null {
  const list = (pending as { notifications?: unknown } | null | undefined)?.notifications;
  if (!Array.isArray(list)) return null;
  const n = list.find((x) => Number((x as { id?: unknown } | null)?.id) === TRIAL_ID) as { extra?: unknown } | undefined;
  if (!n) return null;
  const extra = (n.extra ?? null) as { end?: unknown; environment?: unknown } | null;
  const end = typeof extra?.end === "string" ? new Date(extra.end) : null;
  return {
    end: end && Number.isFinite(end.getTime()) ? end : null,
    environment: typeof extra?.environment === "string" ? extra.environment : null,
  };
}

/* ---- the phone --------------------------------------------------------- */

export type Permission = "granted" | "denied" | "prompt" | "unavailable";

type Plugin = (typeof import("@capacitor/local-notifications"))["LocalNotifications"];

/** The plugin's name on the bridge (its `jsName`). */
export const REMINDER_PLUGIN = "LocalNotifications";

/**
 * Whether this build can ring a reminder, read from the bridge's list of
 * plugins without a call, so a row can be left out before it is drawn:
 * "no" when the bridge lists its plugins and this one is not among them,
 * "unknown" when it lists nothing (never on Capacitor's own bridge, which
 * lists every plugin before the page's first script).
 */
export function remindersOffered(host?: unknown): "yes" | "no" | "unknown" {
  try {
    const w = host === undefined ? (typeof window === "undefined" ? null : window) : host;
    const headers = (w as { Capacitor?: { PluginHeaders?: { name?: string }[] } } | null)?.Capacitor?.PluginHeaders;
    if (!Array.isArray(headers)) return "unknown";
    return headers.some((h) => h?.name === REMINDER_PLUGIN) ? "yes" : "no";
  } catch {
    return "unknown";
  }
}

/*
 * Held in a box, never handed to a promise bare (nor returned from an
 * async function): a Capacitor plugin is a proxy that answers every
 * property, `then` included, so a promise resolved with it calls `then`
 * on the plugin, which no platform has, and never settles.
 */
let loading: Promise<{ plugin: Plugin } | null> | null = null;

/** The plugin's module, loaded once. Settings starts it on mount, so a tap waits on nothing. */
export function loadPlugin(): Promise<{ plugin: Plugin } | null> {
  if (!loading) {
    loading = import("@capacitor/local-notifications").then(
      (m) => ({ plugin: m.LocalNotifications }),
      () => null
    );
  }
  return loading;
}

function asPermission(display: unknown): Exclude<Permission, "unavailable"> {
  return display === "granted" ? "granted" : display === "denied" ? "denied" : "prompt";
}

/** What iOS holds for Ethos's notifications, without asking. A build without the plugin is "unavailable". */
export async function permission(): Promise<Permission> {
  const p = (await loadPlugin())?.plugin;
  if (!p) return "unavailable";
  try {
    return asPermission((await p.checkPermissions()).display);
  } catch {
    return "unavailable";
  }
}

/**
 * Ask iOS, from a tap. Already answered, iOS shows nothing and says what
 * it holds: once denied, only the phone's Settings can change it.
 */
export async function askPermission(): Promise<Permission> {
  const p = (await loadPlugin())?.plugin;
  if (!p) return "unavailable";
  try {
    return asPermission((await p.requestPermissions()).display);
  } catch {
    return "unavailable";
  }
}

export type Outcome =
  | { state: "off" }
  | { state: "unavailable" }
  /** The hour is set and iOS has not said yes: nothing is booked, nothing asked. */
  | { state: "waiting"; permission: "prompt" | "denied" }
  /** Booked; `next` is the first one, or null when every hour is quiet. */
  | { state: "set"; next: Date | null }
  | { state: "failed" };

/* One booking at a time: a cancel never lands between another call's
   clear and its schedule. */
let chain: Promise<unknown> = Promise.resolve();
function serial<T>(run: () => Promise<T>): Promise<T> {
  const next = chain.then(run, run);
  chain = next.catch(() => {});
  return next;
}

/** The recordings the booking reads, or null when the read failed or took too long. */
async function history(): Promise<{ spokeOn: string | null; starts: Date[]; last: LastTake | null } | null> {
  try {
    const reps = await Promise.race([
      fetchReps(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000)),
    ]);
    if (!reps) return null;
    let newest = -Infinity;
    for (const r of reps) newest = Math.max(newest, Date.parse(r.created_at));
    return {
      spokeOn: Number.isFinite(newest) ? localDayKey(new Date(newest)) : null,
      starts: reps.map((r) => new Date(Date.parse(r.created_at) - (Number(r.duration_s) || 0) * 1000)),
      // Handed back oldest first; the quote is the newest long enough.
      last: lastTake([...reps].reverse()),
    };
  } catch {
    return null;
  }
}

/** The daily ids only: the trial's reminder (`TRIAL_ID`) is never among them, so Off and `cancelNative` leave it. */
async function clear(p: Plugin): Promise<void> {
  await p.cancel({ notifications: REMINDER_IDS.map((id) => ({ id })) }).catch(() => {});
}

let lastBooked = 0;

/**
 * Book the reminder again from now, or clear it: off, not allowed, or a
 * build without the plugin. `didToday`, when the caller knows it (Today's
 * read, a recording that just landed), outranks the phone's own hint.
 */
export function reschedule(opts: { didToday?: boolean; now?: Date } = {}): Promise<Outcome> {
  return serial(async (): Promise<Outcome> => {
    const p = (await loadPlugin())?.plugin;
    if (!p) return { state: "unavailable" };
    let perm: Exclude<Permission, "unavailable">;
    try {
      perm = asPermission((await p.checkPermissions()).display);
    } catch {
      return { state: "unavailable" };
    }
    await clear(p);
    const prefs = readPrefs();
    if (prefs.reminderHour === null) return { state: "off" };
    if (perm !== "granted") return { state: "waiting", permission: perm };
    const now = opts.now ?? new Date();
    const today = localDayKey(now);
    const seen = await history();
    const spoke = opts.didToday ?? (seen ? seen.spokeOn === today : readSpokeHint() === today);
    const plan = planReminders({
      hour: prefs.reminderHour,
      quietFrom: prefs.quietFrom,
      quietTo: prefs.quietTo,
      now,
      spokeOn: spoke ? today : null,
      starts: seen?.starts,
      last: seen?.last ?? null,
    });
    if (plan.length > 0) {
      try {
        await p.schedule({ notifications: plan.map(toNotification) });
      } catch {
        return { state: "failed" };
      }
    }
    lastBooked = Date.now();
    return { state: "set", next: plan[0]?.at ?? null };
  });
}

/**
 * Clear the daily reminder this phone holds (Off, Delete my account, a
 * guest wiped). Never the trial's (`TRIAL_ID`): none of these ends the
 * Apple plan, so the date it names is still the trial's end.
 */
export function cancelNative(): Promise<void> {
  return serial(async () => {
    const p = (await loadPlugin())?.plugin;
    if (p) await clear(p);
  });
}

/** Settings' Send a test: one notification in ten seconds, with the app open or closed. */
export async function sendNativeTest(): Promise<boolean> {
  const p = (await loadPlugin())?.plugin;
  if (!p) return false;
  try {
    if (asPermission((await p.checkPermissions()).display) !== "granted") return false;
    await p.schedule({
      notifications: [
        {
          id: TEST_ID,
          title: TEST_COPY.title,
          body: TEST_COPY.body,
          schedule: { at: new Date(Date.now() + TEST_DELAY_S * 1000), allowWhileIdle: true },
          sound: SOUND,
          extra: { kind: TEST_KIND },
        },
      ],
    });
    return true;
  } catch {
    return false;
  }
}

/* The trial reminder's calls go one at a time on their own line, apart
   from the daily booking's: a re-check never cancels a booking made while
   it read StoreKit, and the daily reminder waits on none of it. */
let trialChain: Promise<unknown> = Promise.resolve();
function trialSerial<T>(run: () => Promise<T>): Promise<T> {
  const next = trialChain.then(run, run);
  trialChain = next.catch(() => {});
  return next;
}

/** What a tap on "Remind me on {cancelBy}" came to. */
export type TrialBooking =
  /** Booked for 9 am on the cancel-by date. */
  | "booked"
  /** iOS says no (now, or when asked from this tap): nothing booked. */
  | "denied"
  /** A build without the plugin, or iOS refused the booking: nothing booked, nothing to change on the phone. */
  | "absent"
  /** 9 am on the cancel-by date is under an hour away (or the dates don't read): nothing booked, nothing asked. */
  | "too-late";

/**
 * Book the trial's reminder: by itself on the trial's "You're in", once
 * the server has verified a free trial (components/premium/AppSheetV2.tsx),
 * or from Settings, Plan's "Remind me on {cancelBy}": granted, it books;
 * never asked, it asks iOS there, then books on a yes; denied or no
 * plugin, it books nothing. A time under an hour away is never booked
 * and never asked about. Booking again replaces it (one id).
 */
export function bookTrialReminder(p: TrialReminderInput): Promise<TrialBooking> {
  return trialSerial(async (): Promise<TrialBooking> => {
    if (remindersOffered() === "no") return "absent";
    const plugin = (await loadPlugin())?.plugin;
    if (!plugin) return "absent";
    const notification = trialNotification(p);
    if (!notification) return "too-late";
    let perm: Exclude<Permission, "unavailable">;
    try {
      perm = asPermission((await plugin.checkPermissions()).display);
      // Never `schedule` unasked: the plugin would ask iOS by itself.
      if (perm === "prompt") perm = asPermission((await plugin.requestPermissions()).display);
    } catch {
      return "absent";
    }
    if (perm !== "granted") return "denied";
    try {
      await plugin.schedule({ notifications: [notification] });
    } catch {
      return "absent";
    }
    return "booked";
  });
}

/** Take the trial's reminder off this phone (Settings, Plan's Remove). Nothing else on the phone moves. */
export function cancelTrialReminder(): Promise<void> {
  return trialSerial(async () => {
    const p = (await loadPlugin())?.plugin;
    if (p) await p.cancel({ notifications: [{ id: TRIAL_ID }] }).catch(() => {});
  });
}

/** Whether this phone holds the trial's reminder, still to ring. False without the plugin or when iOS can't say. */
export function trialReminderPending(): Promise<boolean> {
  return trialSerial(async () => {
    const p = (await loadPlugin())?.plugin;
    if (!p) return false;
    try {
      return heldTrial(await p.getPending()) !== null;
    } catch {
      return false;
    }
  });
}

/** What a re-check did: nothing held, the reminder kept, or taken off. */
export type TrialCheck = "none" | "kept" | "cancelled";

/**
 * The trial reminder's re-check (plan 5.4), at launch and on every return
 * to the app, in every shell. Its first call is iOS's pending list: with
 * no trial reminder in it, it ends there, and StoreKit is never asked.
 * With one, it reads the phone's current entitlements
 * (lib/native-store.ts `entitlements`, which asks for no password) and
 * takes the reminder off when `trialReminderStays` says so. A store that
 * can't answer keeps it.
 */
export function checkTrialReminder(): Promise<TrialCheck> {
  return trialSerial(async (): Promise<TrialCheck> => {
    const p = (await loadPlugin())?.plugin;
    if (!p) return "none";
    let held: HeldTrial | null;
    try {
      held = heldTrial(await p.getPending());
    } catch {
      return "none";
    }
    if (!held) return "none";
    try {
      const store = await import("./native-store");
      const now = await store.entitlements();
      if (now.status !== "ok") return "kept";
      if (trialReminderStays(held, now.transactions, store.PREMIUM_PRODUCT_IDS)) return "kept";
      await p.cancel({ notifications: [{ id: TRIAL_ID }] });
      return "cancelled";
    } catch {
      return "kept";
    }
  });
}

/** A return to the app books again, at most this often on the same day. */
export const RESUME_EVERY_MS = 10 * 60_000;

let started = false;

/**
 * Started once by the shell (lib/native-shell.ts): a tap on the reminder
 * opens Today (the trial's, Settings, Plan); the booking is made again at
 * launch and on each return to the app (a new day, a recording made on
 * the web meanwhile), and the trial's reminder is checked again then too.
 */
export function startNativeReminders(): void {
  if (started || typeof window === "undefined") return;
  started = true;
  void listenForTaps();
  void listenForReturns();
  void reschedule().catch(() => {});
  void checkTrialReminder().catch(() => {});
}

async function listenForTaps(): Promise<void> {
  try {
    const p = (await loadPlugin())?.plugin;
    await p?.addListener("localNotificationActionPerformed", (action) => {
      const to = tapGoesTo(action?.notification?.extra);
      if (to && window.location.pathname !== to) window.location.assign(to);
    });
  } catch {}
}

async function listenForReturns(): Promise<void> {
  try {
    const { App } = await import("@capacitor/app");
    await App.addListener("appStateChange", ({ isActive }) => {
      if (!isActive) return;
      // Every return: a trial cancelled in the phone's Settings meanwhile takes its reminder.
      void checkTrialReminder().catch(() => {});
      const sameDay = lastBooked > 0 && localDayKey(new Date(lastBooked)) === localDayKey(new Date());
      if (sameDay && Date.now() - lastBooked < RESUME_EVERY_MS) return;
      void reschedule().catch(() => {});
    });
  } catch {}
}
