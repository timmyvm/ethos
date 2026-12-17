import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The iPhone app's reminder (C5): what is booked, when, and that iOS is
 * asked only from a tap. The plugin and the recordings read are stood
 * in; the planning, the copy and the window are the real ones.
 */

const h = vi.hoisted(() => ({
  perm: "granted" as string,
  /** What iOS's own prompt is answered with. */
  answer: "granted" as string,
  calls: [] as { method: string; options?: unknown }[],
  scheduleFails: false,
  checkFails: false,
  pendingFails: false,
  /** What iOS holds to ring, by id, as `getPending` hands it back (dates as strings). */
  pending: new Map<number, { id: number; title: string; body: string; schedule?: { at?: string }; extra?: unknown }>(),
  reps: async (): Promise<{ created_at: string; duration_s: number; filler_count: number }[]> => [],
  /** StoreKit's current entitlements, as lib/native-store.ts answers them. */
  storeCalls: 0,
  entitlements: async (): Promise<unknown> => ({ status: "ok", transactions: [] }),
  appListeners: {} as Record<string, (state: { isActive: boolean }) => void>,
}));

/* Like Capacitor's own plugin object, a proxy that answers every property,
   `then` included, with a call the platform does not have: a promise
   resolved with it bare would never settle (lib/native-reminders.ts). */
const capacitorProxy = <T extends object>(methods: T): T =>
  new Proxy(methods, {
    get: (t, prop) =>
      prop in t
        ? (t as Record<PropertyKey, unknown>)[prop]
        : () => Promise.reject(new Error(`"LocalNotifications.${String(prop)}()" is not implemented on ios`)),
  });

vi.mock("@capacitor/local-notifications", () => ({
  LocalNotifications: capacitorProxy({
    checkPermissions: async () => {
      h.calls.push({ method: "checkPermissions" });
      if (h.checkFails) throw new Error('"LocalNotifications" plugin is not implemented on ios');
      return { display: h.perm };
    },
    requestPermissions: async () => {
      h.calls.push({ method: "requestPermissions" });
      if (h.perm === "prompt") h.perm = h.answer;
      return { display: h.perm };
    },
    schedule: async (options: { notifications: { id: number; title: string; body: string; schedule?: { at?: Date }; extra?: unknown }[] }) => {
      h.calls.push({ method: "schedule", options });
      if (h.scheduleFails) throw new Error("no");
      // iOS replaces a pending request with the same id.
      for (const n of options.notifications) {
        h.pending.set(n.id, { id: n.id, title: n.title, body: n.body, schedule: { at: n.schedule?.at?.toISOString() }, extra: n.extra });
      }
      return { notifications: options.notifications.map((n) => ({ id: n.id })) };
    },
    cancel: async (options: { notifications: { id: number }[] }) => {
      h.calls.push({ method: "cancel", options });
      for (const n of options.notifications) h.pending.delete(n.id);
    },
    getPending: async () => {
      h.calls.push({ method: "getPending" });
      if (h.pendingFails) throw new Error("no");
      return { notifications: [...h.pending.values()] };
    },
    addListener: async () => ({ remove: async () => {} }),
  }),
}));
vi.mock("./client-data", () => ({ fetchReps: () => h.reps() }));
vi.mock("./native-store", () => ({
  PREMIUM_PRODUCT_ID: "com.speakethos.app.premium.monthly",
  PREMIUM_PRODUCT_IDS: ["com.speakethos.app.premium.yearly", "com.speakethos.app.premium.monthly", "com.speakethos.app.premium.weekly"],
  entitlements: () => {
    h.storeCalls++;
    return h.entitlements();
  },
}));
vi.mock("@capacitor/app", () => ({
  App: {
    addListener: async (event: string, cb: (state: { isActive: boolean }) => void) => {
      h.appListeners[event] = cb;
      return { remove: async () => {} };
    },
  },
}));

import { titleFor, takeLine, FIRST_BODY } from "./reminder-copy";
import {
  DAYS_AHEAD,
  FIRST_ID,
  MIN_LEAD_MS,
  REMINDER_IDS,
  REMINDER_KIND,
  TEST_ID,
  TRIAL_COPY,
  TRIAL_ID,
  TRIAL_KIND,
  TRIAL_URL,
  askPermission,
  bookTrialReminder,
  cancelNative,
  cancelTrialReminder,
  checkTrialReminder,
  heldTrial,
  permission,
  planReminders,
  remindersOffered,
  reschedule,
  sendNativeTest,
  startNativeReminders,
  tapGoesTo,
  toNotification,
  trialDayLabel,
  trialNotification,
  trialReminderAt,
  trialReminderPending,
  trialReminderStays,
} from "./native-reminders";
import type { StoreTransaction } from "./native-store";

const QUIET = { quietFrom: 22, quietTo: 7 };
const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Each case in Melbourne, as Ethos's people are; Node reads TZ as it changes. */
const was = process.env.TZ;
beforeEach(() => {
  process.env.TZ = "Australia/Melbourne";
});
afterEach(() => {
  if (was === undefined) delete process.env.TZ;
  else process.env.TZ = was;
});

describe("whether this build can ring one (review fix F6)", () => {
  it("reads the bridge's list without a call", () => {
    const bridge = (names: string[]) => ({ Capacitor: { PluginHeaders: names.map((name) => ({ name, methods: [] })) } });
    expect(remindersOffered(bridge(["EthosNative", "LocalNotifications"]))).toBe("yes");
    // TestFlight 5.1 and 7, or a 1.0 cut without it at D2: the row, the answer and the page go.
    expect(remindersOffered(bridge(["EthosNative", "NativePurchases"]))).toBe("no");
    expect(remindersOffered(bridge([]))).toBe("no");
    expect(remindersOffered({ Capacitor: {} })).toBe("unknown");
    expect(remindersOffered(null)).toBe("unknown");
  });
});

describe("what is booked", () => {
  // A Tuesday morning.
  const now = () => new Date(2026, 11, 15, 10, 0, 0);

  it("nothing while the reminder is off, or when every hour of its window is quiet", () => {
    expect(planReminders({ hour: null, ...QUIET, now: now(), spokeOn: null })).toEqual([]);
    expect(planReminders({ hour: 23, ...QUIET, now: now(), spokeOn: null })).toEqual([]);
  });

  it("one a day for four weeks, from today, at the window's hour, each on its own day", () => {
    const plan = planReminders({ hour: 9 + 3, ...QUIET, now: now(), spokeOn: null });
    expect(plan).toHaveLength(DAYS_AHEAD);
    expect(plan.map((p) => p.id)).toEqual(REMINDER_IDS);
    expect(new Set(plan.map((p) => p.day)).size).toBe(DAYS_AHEAD);
    expect(plan[0].day).toBe("2026-12-15");
    expect(plan[DAYS_AHEAD - 1].day).toBe("2027-01-11");
    for (const p of plan) {
      expect(p.at.getHours()).toBe(12);
      expect(p.at.getMinutes()).toBe(0);
      expect(key(p.at)).toBe(p.day);
    }
  });

  it("rings where most people are home inside an evening window with no history of their own (#529)", () => {
    // 6 to 8 pm: 8 pm has the most people at home on a weekday and a weekend.
    const plan = planReminders({ hour: 18, ...QUIET, now: now(), spokeOn: null });
    expect(plan[0].at.getHours()).toBe(20);
  });

  it("follows the person's own start inside the window, as the server does (#529)", () => {
    // Twelve days of first recordings at 6:40 pm: rung at 6, before it.
    const starts = Array.from({ length: 12 }, (_, i) => new Date(2026, 11, 14 - i, 18, 40));
    const plan = planReminders({ hour: 18, ...QUIET, now: now(), spokeOn: null, starts });
    expect(plan[0].at.getHours()).toBe(18);
  });

  it("never on a day already practised: today's goes once a recording has landed", () => {
    const plan = planReminders({ hour: 12, ...QUIET, now: now(), spokeOn: "2026-12-15" });
    expect(plan[0].day).toBe("2026-12-16");
    expect(plan).toHaveLength(DAYS_AHEAD - 1);
    // Yesterday's recording leaves today's in.
    expect(planReminders({ hour: 12, ...QUIET, now: now(), spokeOn: "2026-12-14" })[0].day).toBe("2026-12-15");
  });

  it("never a time already past, or so close that iOS would ring it at once", () => {
    const late = planReminders({ hour: 9, ...QUIET, now: now(), spokeOn: null });
    expect(late[0].day).toBe("2026-12-16");
    const close = new Date(2026, 11, 15, 11, 59, 30);
    expect(planReminders({ hour: 12, ...QUIET, now: close, spokeOn: null })[0].day).toBe("2026-12-16");
    for (const p of planReminders({ hour: 12, ...QUIET, now: now(), spokeOn: null })) {
      expect(p.at.getTime() - now().getTime()).toBeGreaterThanOrEqual(MIN_LEAD_MS);
    }
  });

  it("keeps out of quiet hours: a 9 pm window is 9 pm alone", () => {
    const plan = planReminders({ hour: 21, ...QUIET, now: now(), spokeOn: null });
    expect(plan.every((p) => p.at.getHours() === 21)).toBe(true);
  });

  it("holds its local hour across a clock change (Melbourne, 4 October 2026)", () => {
    const plan = planReminders({ hour: 9, ...QUIET, now: new Date(2026, 9, 1, 12, 0), spokeOn: null });
    expect(plan.every((p) => p.at.getHours() === 9)).toBe(true);
    expect(plan.map((p) => p.day)).toContain("2026-10-04");
    expect(plan.map((p) => p.day)).toContain("2026-10-05");
  });

  it("says the server's words: the day's title naming the hour, and the last take's number", () => {
    const last = { fillers: 4, seconds: 62 };
    const plan = planReminders({ hour: 12, ...QUIET, now: now(), spokeOn: null, last });
    for (const p of plan) {
      expect(p.title).toBe(titleFor(12, p.day));
      expect(p.body).toBe(takeLine(last));
      expect(`${p.title} ${p.body}`).not.toMatch(/—|–|streak|don't lose|tonight/i);
    }
    expect(planReminders({ hour: 12, ...QUIET, now: now(), spokeOn: null })[0].body).toBe(FIRST_BODY);
    // A title is seen once a day, so the days rotate it.
    expect(new Set(plan.map((p) => p.title)).size).toBeGreaterThan(1);
  });

  it("hands iOS a notification that sounds, groups and opens Today", () => {
    const [p] = planReminders({ hour: 12, ...QUIET, now: now(), spokeOn: null });
    const n = toNotification(p);
    expect(n.id).toBe(FIRST_ID);
    expect(n.schedule.at).toBe(p.at);
    expect(n.sound).toBeTruthy();
    expect(n.extra).toEqual({ kind: REMINDER_KIND, url: "/" });
    expect(tapGoesTo(n.extra)).toBe("/");
    expect(tapGoesTo({ kind: "ethos-test" })).toBeNull();
    expect(tapGoesTo(null)).toBeNull();
    expect(tapGoesTo({ kind: REMINDER_KIND, url: "//elsewhere.example" })).toBe("/");
  });
});

describe("the phone's booking", () => {
  let store: Map<string, string>;
  beforeEach(() => {
    h.perm = "granted";
    h.calls = [];
    h.scheduleFails = false;
    h.checkFails = false;
    h.reps = async () => [];
    store = new Map();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
  });
  afterEach(() => vi.unstubAllGlobals());
  const setHour = (hour: number | null) => store.set("ethos.prefs", JSON.stringify({ reminderHour: hour }));
  const methods = () => h.calls.map((c) => c.method);
  const booked = () =>
    (h.calls.filter((c) => c.method === "schedule").at(-1)?.options as { notifications: { id: number; schedule: { at: Date } }[] } | undefined)
      ?.notifications ?? [];

  it("books nothing and asks nothing while iOS has not been asked: the ask comes from a tap", async () => {
    h.perm = "prompt";
    setHour(18);
    expect(await reschedule()).toEqual({ state: "waiting", permission: "prompt" });
    expect(methods()).not.toContain("requestPermissions");
    expect(methods()).not.toContain("schedule");
    // The tap's ask, then the booking.
    expect(await askPermission()).toBe("granted");
    expect((await reschedule()).state).toBe("set");
    expect(methods().indexOf("requestPermissions")).toBeLessThan(methods().indexOf("schedule"));
  });

  it("books nothing when iOS said no, and clears what was booked", async () => {
    h.perm = "denied";
    setHour(18);
    expect(await reschedule()).toEqual({ state: "waiting", permission: "denied" });
    expect(methods()).toEqual(["checkPermissions", "cancel"]);
  });

  it("off clears every reminder id and books none", async () => {
    setHour(null);
    expect(await reschedule()).toEqual({ state: "off" });
    const cancel = h.calls.find((c) => c.method === "cancel")?.options as { notifications: { id: number }[] };
    expect(cancel.notifications.map((n) => n.id)).toEqual(REMINDER_IDS);
    expect(methods()).not.toContain("schedule");
  });

  it("clears before it books, so a booking never stacks on the last", async () => {
    setHour(12);
    await reschedule({ now: new Date(2026, 11, 15, 10, 0) });
    expect(methods()).toEqual(["checkPermissions", "cancel", "schedule"]);
    expect(booked()).toHaveLength(DAYS_AHEAD);
  });

  it("leaves today out once today has a recording: the caller's word, else the account's recordings", async () => {
    setHour(12);
    const now = new Date(2026, 11, 15, 10, 0);
    await reschedule({ now, didToday: true });
    expect(key(booked()[0].schedule.at)).toBe("2026-12-16");
    h.reps = async () => [{ created_at: new Date(2026, 11, 15, 8, 30).toISOString(), duration_s: 60, filler_count: 3 }];
    await reschedule({ now });
    expect(key(booked()[0].schedule.at)).toBe("2026-12-16");
    // Today's read says not yet (a recording deleted): today is back.
    await reschedule({ now, didToday: false });
    expect(key(booked()[0].schedule.at)).toBe("2026-12-15");
  });

  it("quotes the newest take long enough to quote", async () => {
    setHour(12);
    h.reps = async () => [
      { created_at: new Date(2026, 11, 13, 18).toISOString(), duration_s: 62, filler_count: 4 },
      { created_at: new Date(2026, 11, 14, 18).toISOString(), duration_s: 12, filler_count: 0 },
    ];
    await reschedule({ now: new Date(2026, 11, 15, 10, 0) });
    const n = booked()[0] as unknown as { body: string };
    expect(n.body).toBe("Last time: 4 fillers in 62 seconds. Fancy 3?");
  });

  it("falls back to the phone's hint when the read fails", async () => {
    setHour(12);
    store.set("ethos.spoke", "2026-12-15");
    h.reps = async () => {
      throw new Error("offline");
    };
    await reschedule({ now: new Date(2026, 11, 15, 10, 0) });
    expect(key(booked()[0].schedule.at)).toBe("2026-12-16");
  });

  it("a build without the plugin is unavailable: nothing booked, nothing asked", async () => {
    h.checkFails = true;
    setHour(12);
    expect(await reschedule()).toEqual({ state: "unavailable" });
    expect(await permission()).toBe("unavailable");
    expect(methods()).not.toContain("schedule");
  });

  it("says when iOS refused the booking", async () => {
    setHour(12);
    h.scheduleFails = true;
    expect(await reschedule({ now: new Date(2026, 11, 15, 10, 0) })).toEqual({ state: "failed" });
  });

  it("a cancel asked during a booking lands after it", async () => {
    setHour(12);
    const booking = reschedule({ now: new Date(2026, 11, 15, 10, 0) });
    const cancelling = cancelNative();
    await Promise.all([booking, cancelling]);
    expect(methods().at(-1)).toBe("cancel");
  });

  it("Send a test books one, ten seconds out, only once iOS has said yes", async () => {
    expect(await sendNativeTest()).toBe(true);
    const t = (h.calls.at(-1)?.options as { notifications: { id: number; schedule: { at: Date } }[] }).notifications[0];
    expect(t.id).toBe(TEST_ID);
    expect(t.schedule.at.getTime() - Date.now()).toBeGreaterThan(8000);
    h.perm = "prompt";
    h.calls = [];
    expect(await sendNativeTest()).toBe(false);
    expect(methods()).not.toContain("schedule");
    expect(methods()).not.toContain("requestPermissions");
  });
});

describe("lib/reminders.ts inside the app", () => {
  let store: Map<string, string>;
  beforeEach(() => {
    h.perm = "granted";
    h.calls = [];
    h.reps = async () => [];
    store = new Map([["ethos.prefs", JSON.stringify({ reminderHour: 12 })]]);
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
    vi.stubGlobal("window", { Capacitor: { isNativePlatform: () => true, getPlatform: () => "ios" } });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("armReminder books on the phone, with the caller's day, and never touches Web Push", async () => {
    const { armReminder } = await import("./reminders");
    expect(await armReminder({ didToday: true }, new Date(2026, 11, 15, 10, 0))).toBe("scheduled");
    const n = (h.calls.find((c) => c.method === "schedule")?.options as { notifications: { schedule: { at: Date } }[] }).notifications;
    expect(key(n[0].schedule.at)).toBe("2026-12-16");
  });

  it("cancelReminder clears the phone's booking (an account deleted, a guest wiped)", async () => {
    const { cancelReminder } = await import("./reminders");
    cancelReminder();
    await vi.waitFor(() => expect(h.calls.map((c) => c.method)).toContain("cancel"));
    expect(h.calls.map((c) => c.method)).not.toContain("schedule");
  });
});

/* ---- the free trial's reminder (paywall v2, plan 5.4) -------------------- */

const PRODUCT = "com.speakethos.app.premium.monthly";
/** A trial bought Sat 19 Dec 2026, 10:00 in Melbourne: it ends Sat 26 Dec, 10:00; the cancel-by date is Thu 24 Dec. */
const END = () => new Date(2026, 11, 26, 10, 0);
const CANCEL_BY = () => new Date(2026, 11, 24, 0, 0);
const BOUGHT = () => new Date(2026, 11, 19, 10, 0);
const tx = (over: Partial<StoreTransaction> = {}): StoreTransaction => ({
  transactionId: "2000000999000002",
  productId: PRODUCT,
  jws: "eyJ.test.jws",
  appAccountToken: null,
  expirationDate: END().toISOString(),
  purchaseDate: BOUGHT().toISOString(),
  willCancel: false,
  environment: "Production",
  ...over,
});

describe("the trial reminder's date and words", () => {
  it("rings at 9 am on the cancel-by date, whatever instant of that day is handed in", () => {
    const at = trialReminderAt({ end: END(), cancelBy: CANCEL_BY(), now: BOUGHT() });
    expect(at).toEqual(new Date(2026, 11, 24, 9, 0));
    expect(trialReminderAt({ end: END(), cancelBy: new Date(2026, 11, 24, 15, 30), now: BOUGHT() })).toEqual(new Date(2026, 11, 24, 9, 0));
  });

  it("is not booked under an hour ahead: the person sees the date only", () => {
    expect(trialReminderAt({ end: END(), cancelBy: CANCEL_BY(), now: new Date(2026, 11, 24, 8, 30) })).toBeNull();
    expect(trialReminderAt({ end: END(), cancelBy: CANCEL_BY(), now: new Date(2026, 11, 24, 8, 0, 1) })).toBeNull();
    expect(trialReminderAt({ end: END(), cancelBy: CANCEL_BY(), now: new Date(2026, 11, 24, 8, 0) })).toEqual(new Date(2026, 11, 24, 9, 0));
    expect(trialReminderAt({ end: END(), cancelBy: CANCEL_BY(), now: new Date(2026, 11, 24, 11, 0) })).toBeNull();
  });

  it("never rings inside the last 24 hours, when cancelling is already late, nor on dates that don't read", () => {
    expect(trialReminderAt({ end: new Date(2026, 11, 25, 9, 0), cancelBy: CANCEL_BY(), now: BOUGHT() })).toEqual(new Date(2026, 11, 24, 9, 0));
    expect(trialReminderAt({ end: new Date(2026, 11, 25, 8, 59), cancelBy: CANCEL_BY(), now: BOUGHT() })).toBeNull();
    expect(trialReminderAt({ end: new Date(NaN), cancelBy: CANCEL_BY(), now: BOUGHT() })).toBeNull();
    expect(trialReminderAt({ end: END(), cancelBy: new Date(NaN), now: BOUGHT() })).toBeNull();
  });

  it("holds 9 am across a clock change (Melbourne's spring forward, Sun 4 Oct 2026)", () => {
    const at = trialReminderAt({ end: new Date(2026, 9, 6, 10, 0), cancelBy: new Date(2026, 9, 4), now: new Date(2026, 8, 29, 10, 0) });
    expect(at?.getHours()).toBe(9);
    expect(key(at as Date)).toBe("2026-10-04");
  });

  it("names the trial's end the way the sheet does: weekday, then the short date", () => {
    expect(trialDayLabel(END(), BOUGHT())).toBe("Sat 26 Dec");
    // A trial bought on 28 Dec ends in January, without a year.
    expect(trialDayLabel(new Date(2027, 0, 4, 10, 0), new Date(2026, 11, 28, 10, 0))).toBe("Mon 4 Jan");
  });

  it("hands iOS one notification: its id, the date, a sound, and a way back to Settings, Plan", () => {
    const n = trialNotification({ end: END(), cancelBy: CANCEL_BY(), now: BOUGHT() });
    expect(n).not.toBeNull();
    expect(n?.id).toBe(TRIAL_ID);
    expect(n?.title).toBe("Demos checked the calendar");
    expect(n?.body).toBe("Your free trial of Ethos Premium ends Sat 26 Dec.");
    expect(n?.schedule.at).toEqual(new Date(2026, 11, 24, 9, 0));
    expect(n?.sound).toBeTruthy();
    expect(n?.threadIdentifier).toBe(TRIAL_KIND);
    expect(n?.extra).toEqual({ kind: TRIAL_KIND, url: TRIAL_URL, end: END().toISOString() });
    expect(tapGoesTo(n?.extra)).toBe("/settings/plan");
    // Sandbox goes with it, for the re-check.
    expect(trialNotification({ end: END(), cancelBy: CANCEL_BY(), now: BOUGHT(), environment: "Sandbox" })?.extra).toMatchObject({ environment: "Sandbox" });
    expect(trialNotification({ end: END(), cancelBy: CANCEL_BY(), now: new Date(2026, 11, 24, 8, 30) })).toBeNull();
  });

  it("says one date and nothing financial: no price, no payment, no instruction (DPLA, Attachment 1 §4)", () => {
    const body = TRIAL_COPY.body(trialDayLabel(END(), BOUGHT()));
    const both = `${TRIAL_COPY.title} ${body}`;
    expect(both).not.toMatch(/\$|€|£|\bA\$|\d+[.,]\d{2}\b|0\.00|price|pay|paid|charge|bill|renew|subscri|cost|money|refund/i);
    expect(both).not.toMatch(/cancel|today|tonight|now\b|before|tap|open/i);
    expect(both).not.toMatch(/—|–/);
    expect(both).not.toMatch(/\bgym\b|workout|\bdrill|\breps?\b|training|confidence/i);
    // The title is a title: no full stop. The body is the ledger: a sentence.
    expect(TRIAL_COPY.title).not.toMatch(/\.$/);
    expect(body).toMatch(/^Your free trial of Ethos Premium ends \w{3} \d{1,2} \w{3}\.$/);
  });

  it("keeps its id clear of every daily id and the test's", () => {
    expect(REMINDER_IDS).not.toContain(TRIAL_ID);
    expect(TRIAL_ID).not.toBe(TEST_ID);
    expect(TRIAL_ID).toBeGreaterThan(FIRST_ID + DAYS_AHEAD - 1);
  });

  it("routes a tap by its kind: the daily one to Today, the trial's to Settings, Plan", () => {
    expect(tapGoesTo({ kind: REMINDER_KIND, url: "/" })).toBe("/");
    expect(tapGoesTo({ kind: TRIAL_KIND, url: TRIAL_URL })).toBe("/settings/plan");
    expect(tapGoesTo({ kind: TRIAL_KIND })).toBe("/settings/plan");
    expect(tapGoesTo({ kind: TRIAL_KIND, url: "//elsewhere.example" })).toBe("/settings/plan");
    expect(tapGoesTo({ kind: "ethos-test" })).toBeNull();
  });
});

describe("whether the trial reminder stays (the re-check)", () => {
  const held = { end: END(), environment: null };
  const sandbox = { end: END(), environment: "Sandbox" };

  it("stays while the trial runs and will renew, or StoreKit can't say", () => {
    expect(trialReminderStays(held, [tx()], PRODUCT)).toBe(true);
    expect(trialReminderStays(held, [tx({ willCancel: null })], PRODUCT)).toBe(true);
    // A build whose transactions carry none of the phone's fields: unknown never cancels.
    expect(trialReminderStays(held, [tx({ willCancel: undefined, expirationDate: undefined, environment: undefined })], PRODUCT)).toBe(true);
    // A clock change moves the expiry by hours, never a day.
    expect(trialReminderStays(held, [tx({ expirationDate: new Date(END().getTime() + 2 * 3_600_000).toISOString() })], PRODUCT)).toBe(true);
  });

  it("goes when the plan will not renew (willCancel true)", () => {
    expect(trialReminderStays(held, [tx({ willCancel: true })], PRODUCT)).toBe(false);
  });

  it("goes when there is no current entitlement for the product (ended, refunded)", () => {
    expect(trialReminderStays(held, [], PRODUCT)).toBe(false);
    expect(trialReminderStays(held, [tx({ productId: "com.example.other" })], PRODUCT)).toBe(false);
  });

  it("goes when the expiry has moved past the trial's end: it renewed", () => {
    expect(trialReminderStays(held, [tx({ expirationDate: new Date(2027, 0, 26, 10, 0).toISOString() })], PRODUCT)).toBe(false);
  });

  it("in Sandbox, where periods run in minutes, only willCancel true takes it", () => {
    expect(trialReminderStays(sandbox, [], PRODUCT)).toBe(true);
    expect(trialReminderStays(held, [tx({ environment: "Sandbox", expirationDate: new Date(2027, 0, 26).toISOString() })], PRODUCT)).toBe(true);
    expect(trialReminderStays(held, [tx({ environment: "Xcode", expirationDate: new Date(2027, 0, 26).toISOString() })], PRODUCT)).toBe(true);
    expect(trialReminderStays(sandbox, [tx({ environment: "Sandbox", willCancel: true })], PRODUCT)).toBe(false);
    expect(trialReminderStays(sandbox, [tx({ environment: "Sandbox", willCancel: null })], PRODUCT)).toBe(true);
  });

  it("stays when the end it was booked for can't be read and the plan runs", () => {
    expect(trialReminderStays({ end: null, environment: null }, [tx({ expirationDate: new Date(2027, 0, 26).toISOString() })], PRODUCT)).toBe(true);
  });

  it("reads the reminder out of iOS's pending list, its id a number and its dates strings", () => {
    const list = { notifications: [{ id: 4301, title: "", body: "" }, { id: TRIAL_ID, title: "", body: "", extra: { kind: TRIAL_KIND, end: END().toISOString(), environment: "Sandbox" } }] };
    expect(heldTrial(list)).toEqual({ end: END(), environment: "Sandbox" });
    expect(heldTrial({ notifications: [{ id: TRIAL_ID }] })).toEqual({ end: null, environment: null });
    expect(heldTrial({ notifications: [{ id: 4301 }] })).toBeNull();
    expect(heldTrial({})).toBeNull();
    expect(heldTrial(null)).toBeNull();
  });
});

describe("the trial reminder on the phone", () => {
  let store: Map<string, string>;
  beforeEach(() => {
    h.perm = "granted";
    h.answer = "granted";
    h.calls = [];
    h.scheduleFails = false;
    h.checkFails = false;
    h.pendingFails = false;
    h.pending = new Map();
    h.storeCalls = 0;
    h.entitlements = async () => ({ status: "ok", transactions: [tx()] });
    h.reps = async () => [];
    store = new Map();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
  });
  afterEach(() => vi.unstubAllGlobals());
  const methods = () => h.calls.map((c) => c.method);
  const input = (now = BOUGHT()) => ({ end: END(), cancelBy: CANCEL_BY(), now });
  const cancelled = () => h.calls.filter((c) => c.method === "cancel").map((c) => (c.options as { notifications: { id: number }[] }).notifications.map((n) => n.id));
  const bookTrial = async () => {
    expect(await bookTrialReminder(input())).toBe("booked");
    h.calls = [];
  };

  it("permission granted: books it, asking nothing", async () => {
    expect(await bookTrialReminder(input())).toBe("booked");
    expect(methods()).toEqual(["checkPermissions", "schedule"]);
    expect(h.pending.get(TRIAL_ID)?.schedule?.at).toBe(new Date(2026, 11, 24, 9, 0).toISOString());
    expect(h.pending.get(TRIAL_ID)?.body).toBe("Your free trial of Ethos Premium ends Sat 26 Dec.");
  });

  it("never asked: asks iOS from the tap, then books on a yes", async () => {
    h.perm = "prompt";
    expect(await bookTrialReminder(input())).toBe("booked");
    expect(methods()).toEqual(["checkPermissions", "requestPermissions", "schedule"]);
  });

  it("never asked, then a no from the prompt: denied, nothing booked", async () => {
    h.perm = "prompt";
    h.answer = "denied";
    expect(await bookTrialReminder(input())).toBe("denied");
    expect(methods()).not.toContain("schedule");
  });

  it("denied before: says so, books nothing and asks nothing", async () => {
    h.perm = "denied";
    expect(await bookTrialReminder(input())).toBe("denied");
    expect(methods()).toEqual(["checkPermissions"]);
  });

  it("a build without the plugin: absent, nothing booked", async () => {
    h.checkFails = true;
    expect(await bookTrialReminder(input())).toBe("absent");
    expect(methods()).not.toContain("schedule");
    // The bridge lists its plugins without this one: no call at all.
    h.calls = [];
    vi.stubGlobal("window", { Capacitor: { PluginHeaders: [{ name: "NativePurchases" }] } });
    expect(await bookTrialReminder(input())).toBe("absent");
    expect(methods()).toEqual([]);
  });

  it("iOS refused the booking: absent, which shows the line with no reminder in it", async () => {
    h.scheduleFails = true;
    expect(await bookTrialReminder(input())).toBe("absent");
  });

  it("under an hour ahead: too late, nothing booked and iOS never asked", async () => {
    h.perm = "prompt";
    expect(await bookTrialReminder(input(new Date(2026, 11, 24, 8, 30)))).toBe("too-late");
    expect(methods()).toEqual([]);
  });

  it("a second tap replaces the first: one reminder, one id", async () => {
    await bookTrial();
    expect(await bookTrialReminder({ ...input(), end: new Date(2026, 11, 27, 10, 0), cancelBy: new Date(2026, 11, 25) })).toBe("booked");
    expect([...h.pending.keys()]).toEqual([TRIAL_ID]);
    expect(h.pending.get(TRIAL_ID)?.schedule?.at).toBe(new Date(2026, 11, 25, 9, 0).toISOString());
  });

  it("says whether it is held, and Remove takes it and nothing else", async () => {
    expect(await trialReminderPending()).toBe(false);
    await bookTrial();
    expect(await trialReminderPending()).toBe(true);
    await cancelTrialReminder();
    expect(cancelled()).toEqual([[TRIAL_ID]]);
    expect(await trialReminderPending()).toBe(false);
    h.pendingFails = true;
    expect(await trialReminderPending()).toBe(false);
  });

  it("the daily booking keeps it: a reschedule clears and books only the daily ids", async () => {
    await bookTrial();
    store.set("ethos.prefs", JSON.stringify({ reminderHour: 12 }));
    expect((await reschedule({ now: new Date(2026, 11, 19, 10, 0) })).state).toBe("set");
    expect(cancelled()).toEqual([REMINDER_IDS]);
    expect(h.pending.has(TRIAL_ID)).toBe(true);
    expect(h.pending.size).toBe(DAYS_AHEAD + 1);
  });

  it("the daily reminder Off keeps it", async () => {
    await bookTrial();
    store.set("ethos.prefs", JSON.stringify({ reminderHour: null }));
    expect(await reschedule()).toEqual({ state: "off" });
    expect(h.pending.has(TRIAL_ID)).toBe(true);
    // Permission taken away since: the daily goes, the trial's stays for iOS to hold.
    h.perm = "denied";
    store.set("ethos.prefs", JSON.stringify({ reminderHour: 12 }));
    await reschedule();
    expect(h.pending.has(TRIAL_ID)).toBe(true);
  });

  it("cancelNative keeps it (Delete account, a guest wiped)", async () => {
    await bookTrial();
    await cancelNative();
    expect(cancelled()).toEqual([REMINDER_IDS]);
    expect(h.pending.has(TRIAL_ID)).toBe(true);
  });

  it("the re-check: nothing held, StoreKit never asked", async () => {
    expect(await checkTrialReminder()).toBe("none");
    expect(methods()).toEqual(["getPending"]);
    expect(h.storeCalls).toBe(0);
    // iOS can't list: nothing asked either.
    h.pendingFails = true;
    expect(await checkTrialReminder()).toBe("none");
    expect(h.storeCalls).toBe(0);
  });

  it("the re-check keeps it while the trial will renew, and while StoreKit can't say", async () => {
    await bookTrial();
    expect(await checkTrialReminder()).toBe("kept");
    expect(h.storeCalls).toBe(1);
    h.entitlements = async () => ({ status: "ok", transactions: [tx({ willCancel: null })] });
    expect(await checkTrialReminder()).toBe("kept");
    h.entitlements = async () => ({ status: "failed", message: "offline" });
    expect(await checkTrialReminder()).toBe("kept");
    h.entitlements = async () => ({ status: "unavailable" });
    expect(await checkTrialReminder()).toBe("kept");
    h.entitlements = async () => {
      throw new Error("no");
    };
    expect(await checkTrialReminder()).toBe("kept");
    expect(h.pending.has(TRIAL_ID)).toBe(true);
    expect(methods()).not.toContain("cancel");
  });

  it("the re-check takes it once the trial is cancelled (willCancel true), and only it", async () => {
    await bookTrial();
    store.set("ethos.prefs", JSON.stringify({ reminderHour: 12 }));
    await reschedule({ now: new Date(2026, 11, 19, 10, 0) });
    h.calls = [];
    h.entitlements = async () => ({ status: "ok", transactions: [tx({ willCancel: true })] });
    expect(await checkTrialReminder()).toBe("cancelled");
    expect(cancelled()).toEqual([[TRIAL_ID]]);
    expect(h.pending.has(TRIAL_ID)).toBe(false);
    expect(h.pending.size).toBe(DAYS_AHEAD);
  });

  it("the re-check takes it when the entitlement is gone, or has renewed", async () => {
    await bookTrial();
    h.entitlements = async () => ({ status: "ok", transactions: [] });
    expect(await checkTrialReminder()).toBe("cancelled");
    await bookTrial();
    h.entitlements = async () => ({ status: "ok", transactions: [tx({ expirationDate: new Date(2027, 0, 26, 10, 0).toISOString() })] });
    expect(await checkTrialReminder()).toBe("cancelled");
  });

  it("in Sandbox the re-check takes it only on willCancel true", async () => {
    expect(await bookTrialReminder({ ...input(), environment: "Sandbox" })).toBe("booked");
    h.entitlements = async () => ({ status: "ok", transactions: [] });
    expect(await checkTrialReminder()).toBe("kept");
    h.entitlements = async () => ({ status: "ok", transactions: [tx({ environment: "Sandbox", expirationDate: new Date(2027, 0, 26).toISOString() })] });
    expect(await checkTrialReminder()).toBe("kept");
    h.entitlements = async () => ({ status: "ok", transactions: [tx({ environment: "Sandbox", willCancel: true })] });
    expect(await checkTrialReminder()).toBe("cancelled");
  });
});

describe("the trial reminder beside the rest of the app", () => {
  let store: Map<string, string>;
  beforeEach(() => {
    h.perm = "granted";
    h.calls = [];
    h.pendingFails = false;
    h.scheduleFails = false;
    h.checkFails = false;
    h.pending = new Map();
    h.storeCalls = 0;
    h.entitlements = async () => ({ status: "ok", transactions: [tx()] });
    h.reps = async () => [];
    store = new Map([["ethos.prefs", JSON.stringify({ reminderHour: 12 })]]);
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
    vi.stubGlobal("window", { Capacitor: { isNativePlatform: () => true, getPlatform: () => "ios" }, location: { pathname: "/", assign: () => {} } });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("emptyDevice (Delete account, a guest wiped) keeps it", async () => {
    expect(await bookTrialReminder({ end: END(), cancelBy: CANCEL_BY(), now: BOUGHT() })).toBe("booked");
    const { emptyDevice } = await import("./device-empty");
    emptyDevice();
    await vi.waitFor(() => expect(h.calls.map((c) => c.method)).toContain("cancel"));
    expect(h.pending.has(TRIAL_ID)).toBe(true);
  });

  it("the shell re-checks at launch and on every return; StoreKit only once a trial reminder is held; the daily booking keeps its ten minutes", async () => {
    startNativeReminders();
    await vi.waitFor(() => expect(h.calls.map((c) => c.method)).toContain("getPending"));
    await vi.waitFor(() => expect(h.calls.map((c) => c.method)).toContain("schedule"));
    await vi.waitFor(() => expect(typeof h.appListeners.appStateChange).toBe("function"));
    expect(h.storeCalls).toBe(0);
    const dailyBookings = () => h.calls.filter((c) => c.method === "schedule").length;
    const booked = dailyBookings();

    // A return with nothing held: one look at the list, no StoreKit, and the daily booking waits its ten minutes.
    const looks = () => h.calls.filter((c) => c.method === "getPending").length;
    const before = looks();
    h.appListeners.appStateChange({ isActive: true });
    await vi.waitFor(() => expect(looks()).toBe(before + 1));
    expect(h.storeCalls).toBe(0);
    expect(dailyBookings()).toBe(booked);
    // Going to the background does nothing.
    h.appListeners.appStateChange({ isActive: false });
    await new Promise((r) => setTimeout(r, 20));
    expect(looks()).toBe(before + 1);

    // A trial reminder held, then cancelled in the phone's Settings meanwhile: the return takes it.
    expect(await bookTrialReminder({ end: END(), cancelBy: CANCEL_BY(), now: BOUGHT() })).toBe("booked");
    h.entitlements = async () => ({ status: "ok", transactions: [tx({ willCancel: true })] });
    h.appListeners.appStateChange({ isActive: true });
    await vi.waitFor(() => expect(h.pending.has(TRIAL_ID)).toBe(false));
    expect(h.storeCalls).toBe(1);
    expect(dailyBookings()).toBe(booked + 1);
  });
});

/* The three plans (lib/premium-plans.ts): the re-check reads every Premium plan the phone holds. */
describe("the trial reminder's re-check across the three plans", () => {
  const held = { end: new Date("2026-12-31T09:00:00Z"), environment: "Production" };
  const t = (productId: string, extra: Record<string, unknown> = {}) => ({ transactionId: "1", productId, jws: "j", appAccountToken: null, ...extra });
  const IDS = ["com.speakethos.app.premium.yearly", "com.speakethos.app.premium.monthly", "com.speakethos.app.premium.weekly"];

  it("a yearly or weekly trial still running keeps it; cancelled in any plan takes it", () => {
    for (const id of [IDS[0], IDS[2]]) {
      expect(trialReminderStays(held, [t(id, { expirationDate: "2026-12-31T09:00:00Z", willCancel: false })], IDS)).toBe(true);
      expect(trialReminderStays(held, [t(id, { willCancel: true })], IDS)).toBe(false);
    }
  });

  it("an entitlement for another product only is no Premium: it goes", () => {
    expect(trialReminderStays(held, [t("com.other.app.thing", { willCancel: false })], IDS)).toBe(false);
  });

  it("one id still reads as before", () => {
    expect(trialReminderStays(held, [t(IDS[1], { expirationDate: "2026-12-31T09:00:00Z" })], IDS[1])).toBe(true);
  });
});
