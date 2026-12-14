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
 */

import { fetchReps } from "./client-data";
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
  if (e?.kind !== REMINDER_KIND) return null;
  return typeof e.url === "string" && e.url.startsWith("/") && !e.url.startsWith("//") ? e.url : REMINDER_URL;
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

/** Clear every reminder this phone holds (Delete my account, a guest wiped). */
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

/** A return to the app books again, at most this often on the same day. */
export const RESUME_EVERY_MS = 10 * 60_000;

let started = false;

/**
 * Started once by the shell (lib/native-shell.ts): a tap on the reminder
 * opens Today; the booking is made again at launch and on each return to
 * the app (a new day, a recording made on the web meanwhile).
 */
export function startNativeReminders(): void {
  if (started || typeof window === "undefined") return;
  started = true;
  void listenForTaps();
  void listenForReturns();
  void reschedule().catch(() => {});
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
      const sameDay = lastBooked > 0 && localDayKey(new Date(lastBooked)) === localDayKey(new Date());
      if (sameDay && Date.now() - lastBooked < RESUME_EVERY_MS) return;
      void reschedule().catch(() => {});
    });
  } catch {}
}
