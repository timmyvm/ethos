import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The iPhone app's reminder (C5): what is booked, when, and that iOS is
 * asked only from a tap. The plugin and the recordings read are stood
 * in; the planning, the copy and the window are the real ones.
 */

const h = vi.hoisted(() => ({
  perm: "granted" as string,
  calls: [] as { method: string; options?: unknown }[],
  scheduleFails: false,
  checkFails: false,
  reps: async (): Promise<{ created_at: string; duration_s: number; filler_count: number }[]> => [],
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
      if (h.perm === "prompt") h.perm = "granted";
      return { display: h.perm };
    },
    schedule: async (options: unknown) => {
      h.calls.push({ method: "schedule", options });
      if (h.scheduleFails) throw new Error("no");
      return { notifications: [] };
    },
    cancel: async (options: unknown) => {
      h.calls.push({ method: "cancel", options });
    },
    addListener: async () => ({ remove: async () => {} }),
  }),
}));
vi.mock("./client-data", () => ({ fetchReps: () => h.reps() }));

import { titleFor, takeLine, FIRST_BODY } from "./reminder-copy";
import {
  DAYS_AHEAD,
  FIRST_ID,
  MIN_LEAD_MS,
  REMINDER_IDS,
  REMINDER_KIND,
  TEST_ID,
  askPermission,
  cancelNative,
  permission,
  planReminders,
  remindersOffered,
  reschedule,
  sendNativeTest,
  tapGoesTo,
  toNotification,
} from "./native-reminders";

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
