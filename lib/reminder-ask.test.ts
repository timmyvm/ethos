import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  addDays,
  ASK_COPY,
  ASKED_KEY,
  askedOn,
  askHour,
  askHours,
  declined,
  deniedLine,
  firstScoredToday,
  markAnswered,
  markAsked,
  markNotNow,
  markSwitchedOff,
  markUnanswered,
  notificationState,
  reminderAsk,
  restUntil,
  settleUnanswered,
} from "./reminder-ask";
import { BANNED_PHRASES, saysGym } from "./register";

/*
 * The reminder ask (#430). It moved from #427's leaving exit to the
 * glance, so the exit's own expectations ("never on an exit that stays")
 * became the glance's ("never on a later take the same day"). One
 * expectation flips, and that is the point: an hour already set no longer
 * silences the ask. It asks while the server holds no reminder for this
 * phone, offering that hour in one tap.
 */
const ask = (over: Partial<Parameters<typeof reminderAsk>[0]> = {}) =>
  reminderAsk({
    scored: true,
    firstToday: true,
    armed: false,
    declined: false,
    notifications: "default",
    push: true,
    askedOn: null,
    today: "2026-11-09",
    restUntil: null,
    ...over,
  });

describe("reminderAsk", () => {
  it("asks on the day's first scored take where a reminder can be armed and is not", () => {
    expect(ask()).toBe(true);
    expect(ask({ notifications: "granted" })).toBe(true);
  });

  it("asks with an hour already set but never armed (the flipped expectation: #427 went quiet once any hour was set)", () => {
    // The hour is not an input at all now; only the server's acknowledgement silences it.
    expect(ask({ armed: false })).toBe(true);
    expect(ask({ armed: true })).toBe(false);
  });

  it("never on a take too short to score, a later take today, or after an Off", () => {
    expect(ask({ scored: false })).toBe(false);
    expect(ask({ firstToday: false })).toBe(false);
    expect(ask({ declined: true })).toBe(false);
  });

  it("once a day on this phone, and resting a week after two Not nows", () => {
    expect(ask({ askedOn: "2026-11-09" })).toBe(false);
    expect(ask({ askedOn: "2026-11-08" })).toBe(true);
    expect(ask({ restUntil: "2026-11-16" })).toBe(false);
    expect(ask({ restUntil: "2026-11-09" })).toBe(true);
  });

  /* It was a page of its own that told an iPhone's Safari how to put Ethos on the Home Screen, with nothing on it to press but Continue. */
  it("never where it could not ring: a tab with no notifications in it, on an iPhone or a computer, or another app's browser", () => {
    const tab = { notifications: "unsupported" as const, push: false };
    expect(ask(tab)).toBe(false);
    expect(ask({ push: false })).toBe(false);
    expect(ask({ ...tab, inApp: true })).toBe(false);
    expect(ask({ inApp: true })).toBe(false);
    /* and it has no words for it either */
    expect(readFileSync(new URL("../components/rep/ReminderAsk.tsx", import.meta.url), "utf8")).not.toMatch(/Home Screen|homeScreenSteps/);
  });

  it("never inside the iPhone app, whose reminder is the phone's own (#570, C5)", () => {
    // The app's web view: an iPhone, no Notification API, no PushManager.
    expect(ask({ native: true, notifications: "unsupported", push: false })).toBe(false);
    expect(ask({ native: true })).toBe(false);
    expect(ask({ native: true, notifications: "denied" })).toBe(false);
    // 2.1(a): the app's "later update" line is gone with the reminder it stood in for.
    expect(Object.values(ASK_COPY).filter((v) => typeof v === "string").join(" ")).not.toMatch(/later update/);
  });

  it("where notifications are blocked, never asks and never stops anybody for it: nothing there could change it, and Settings says where to", () => {
    expect(ask({ notifications: "denied" })).toBe(false);
    /* the way to turn them back on is one press from the switch that needs it */
    expect(readFileSync(new URL("../app/settings/notifications/page.tsx", import.meta.url), "utf8")).toMatch(/denied/);
  });
});

describe("firstScoredToday", () => {
  const now = new Date(2026, 10, 9, 18, 30);
  const at = new Date(2026, 10, 9, 18, 0);
  it("is true with no take today that had an Index", () => {
    expect(firstScoredToday({ reps: [], at }, now)).toBe(true);
    expect(firstScoredToday({ reps: [{ created_at: new Date(2026, 10, 8, 20).toISOString(), ethos_index: 640 }], at }, now)).toBe(true);
    expect(firstScoredToday({ reps: [{ created_at: new Date(2026, 10, 9, 9).toISOString(), ethos_index: null }], at }, now)).toBe(true);
  });
  it("is false once a take earlier today was scored", () => {
    expect(firstScoredToday({ reps: [{ created_at: new Date(2026, 10, 9, 9).toISOString(), ethos_index: 655 }], at }, now)).toBe(false);
  });
  it("reads a baseline it never got, or one from before midnight, as the first", () => {
    expect(firstScoredToday(null, now)).toBe(true);
    const yesterday = new Date(2026, 10, 8, 23, 50);
    expect(firstScoredToday({ reps: [{ created_at: yesterday.toISOString(), ethos_index: 655 }], at: yesterday }, now)).toBe(true);
  });
});

describe("askHour", () => {
  const quiet = { quietFrom: 22, quietTo: 7 };
  it("offers the hour this take started, rounded down", () => {
    expect(askHour(new Date(2026, 10, 9, 18, 47), null, quiet)).toBe(18);
    expect(askHour(new Date(2026, 10, 9, 7, 5), null, quiet)).toBe(7);
  });
  it("offers the hour already chosen first", () => {
    expect(askHour(new Date(2026, 10, 9, 8, 0), 21, quiet)).toBe(21);
  });
  it("moves a quiet-hours take to the nearer edge: 9 pm late at night, 7 am early", () => {
    expect(askHour(new Date(2026, 10, 9, 22, 30), null, quiet)).toBe(21);
    expect(askHour(new Date(2026, 10, 9, 23, 59), null, quiet)).toBe(21);
    expect(askHour(new Date(2026, 10, 10, 1, 0), null, quiet)).toBe(21);
    expect(askHour(new Date(2026, 10, 10, 3, 0), null, quiet)).toBe(7);
    expect(askHour(new Date(2026, 10, 10, 6, 40), null, quiet)).toBe(7);
  });
  it("never offers a quiet hour, chosen or picked", () => {
    expect(askHour(new Date(2026, 10, 9, 12, 0), 23, quiet)).toBe(12);
    expect(askHours(quiet)).toEqual([7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21]);
  });
});

describe("the ask's words", () => {
  it("are short, calm, plain, and never a dash", () => {
    const all = [ASK_COPY.title, ASK_COPY.line, ASK_COPY.remind, ASK_COPY.notNow, ASK_COPY.failed, ASK_COPY.retry, ASK_COPY.picker, deniedLine(true), deniedLine(false)];
    for (const s of all) {
      expect(s).not.toMatch(/—|–/);
      expect(saysGym(s)).toBe(false);
      for (const p of BANNED_PHRASES) expect(s.toLowerCase()).not.toContain(p);
      expect(s).not.toMatch(/streak|don't lose|before it's gone|tonight/i);
    }
    expect(deniedLine(true)).toMatch(/Settings, Notifications, Ethos/);
  });
});

describe("the reminder's own page (app/settings/notifications)", () => {
  const src = readFileSync(new URL("../app/settings/notifications/page.tsx", import.meta.url), "utf8");
  it("has its hour only while it is on, or while the phone is asked about one it holds", () => {
    expect(src).toMatch(/const up = on === null \? prefs\.reminderHour !== null && awake : on;/);
    expect(src.match(/\{up \? <div className="ring-hour"[^>]*><HourKeys /g)).toHaveLength(1);
    // The hours are the ones that can be asked for, so nobody is led to one quiet hours cover (askHours).
    expect(src.match(/hours=\{askHours\(prefs\)\}/g)).toHaveLength(1);
  });
  it("keeps an hour once they have stopped on it, or as they leave, and never each one that goes by", () => {
    expect(src).toMatch(/onOver=\{setOver\} onHour=\{\(h\) => \{ if \(off\.current\) return; setOver\(null\); if \(h !== prefs\.reminderHour\) onHour\(h\); \}\}/);
    /* switched off while an hour was settling, it is off: the keys handed the hour over on their way out, and had it on again */
    expect(src).toMatch(/onChange=\{\(v\) => \{ off\.current = !v; onHour\(v \? hour : null\); \}\}/);
    const keys = readFileSync(new URL("../components/settings/Hours.tsx", import.meta.url), "utf8");
    expect(keys).toMatch(/settles\.current = window\.setTimeout\(keep, SETTLES_MS\);/);
    expect(keys).toMatch(/return \(\) => \{ document\.removeEventListener\("visibilitychange", away\); stop\(\); keep\(\); \};/);
  });
  it("has a minus and a plus a thumb can hold, flat at the ends of the day, and says no there", () => {
    const keys = readFileSync(new URL("../components/settings/Hours.tsx", import.meta.url), "utf8");
    expect(keys).toMatch(/aria-disabled=\{on \? undefined : true\} data-no=\{on \? undefined : ""\}/);
    expect(keys).toMatch(/window\.setInterval\(/);
    expect(keys).toMatch(/role="spinbutton"/);
  });
  it("says the hour once on the message, and under the switch when it really comes (lib/settings-index.ts ringsWords)", () => {
    expect(src).toMatch(/title=\{notice\.title\} body=\{notice\.body\} when=\{comes\(hour\)\.length \? say\(hour\) : ""\}/);
    expect(src).toMatch(/ringsWords\(rings, hour, comes\(hour\), say\)/);
    expect(src).toMatch(/rings="phone"/);
  });
  it("is the way to letting one in where the phone says no, and is not there where nothing could ring", () => {
    expect(src.match(/<Blocked at=/g)).toHaveLength(2);
    expect(src.match(/return <NoReminder \/>;/g)).toHaveLength(2);
    expect(src).toMatch(/router\.replace\("\/settings"\)/);
  });
});

describe("the ask on the screen (components/rep/ReminderAsk.tsx)", () => {
  const src = readFileSync(new URL("../components/rep/ReminderAsk.tsx", import.meta.url), "utf8");
  it("shows tomorrow's own message, worked out by the code that will send it", () => {
    expect(src).toMatch(/const \{ title, body \} = reminderCopy\(\{ hour, onTime: true, last, cue, day: dayKey/);
    /* as it will look when it comes. When that is is said once, in the row that changes it (it was on the page four times). */
    expect(src).toMatch(/<Notice title=\{title\} body=\{body\} \/>/);
    const asks = src.slice(src.indexOf('<div key="asks"'));
    expect(asks.match(/\{label\}/g)).toHaveLength(1);
    expect(`${ASK_COPY.title} ${ASK_COPY.line}`).not.toMatch(/\d|\bam\b|\bpm\b/);
  });
  it("has him on the key, asking and answered", () => {
    expect([...src.matchAll(/<StandsOn pose=(\{[^}]*\}|"\w+")/g)].map((m) => m[1])).toEqual(['{status === "saved" ? "pleased" : UNPLUGGED}', '"clock"']);
    expect(src).not.toMatch(/<Foot>/);
  });
  it("is spent when it is seen, and Not now is remembered as one", () => {
    expect(src).toMatch(/markAsked\(today\);/);
    expect(src).toMatch(/markUnanswered\(today\);/);
    expect(src).toMatch(/if \(status !== "saving"\) \{ markNotNow\(dayKey\(new Date\(\)\)\);/);
  });
  /* A browser that asks from a bell in its address bar can be left standing for ever, and so can a network. There is no cross here, no back and no tab. */
  it("can always be left: while it is being saved too, and then it is not a refusal", () => {
    const later = src.slice(src.lastIndexOf('<Key tone="quiet"'));
    /* busy is the page's word for "you have pressed it, and what comes next is still being read"; never the saving's */
    expect(later).toMatch(/^<Key tone="quiet" busy=\{busy\} onClick=\{goOn\}>/);
    expect(later.slice(0, later.indexOf("</Key>"))).not.toMatch(/disabled|status/);
  });
  it("raises the phone's own prompt inside the tap: nothing is awaited before it", () => {
    const remind = src.slice(src.indexOf("const remind = () => {"), src.indexOf("const goOn"));
    expect(remind).toContain("armInTap(hour, due.reg,");
    expect(remind.slice(0, remind.indexOf("armInTap"))).not.toMatch(/await|\.then\(/);
  });
});

describe("the ask's storage", () => {
  afterEach(() => vi.unstubAllGlobals());
  const memory = () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
    return store;
  };

  it("reads what it wrote", () => {
    const store = memory();
    expect(askedOn()).toBeNull();
    markAsked("2026-11-07");
    expect(store.get(ASKED_KEY)).toBe("2026-11-07");
    expect(askedOn()).toBe("2026-11-07");
  });

  it("rests a week after the second Not now, then a month after each one, never daily again", () => {
    memory();
    markNotNow("2026-11-09");
    expect(restUntil()).toBeNull();
    markNotNow("2026-11-10");
    expect(restUntil()).toBe("2026-11-17");
    expect(addDays("2026-11-28", 7)).toBe("2026-12-05");
    // The #430 review's change, and the point: the count no longer starts
    // again after the week (it asked daily again), each decline rests 30 days.
    markNotNow("2026-11-17");
    expect(restUntil()).toBe("2026-12-17");
    markNotNow("2026-12-17");
    expect(restUntil()).toBe("2027-01-16");
  });

  /* One double tap was two of them, and the ask that should have come back the next day rested a week, or a month. */
  it("is one Not now a day, however many times it is pressed", () => {
    const store = memory();
    markNotNow("2026-12-23");
    const once = store.get("ethos.reminder.notnow");
    markNotNow("2026-12-23");
    expect(store.get("ethos.reminder.notnow")).toBe(once);
    expect(restUntil()).toBeNull();
    markNotNow("2026-12-24");
    markNotNow("2026-12-24");
    expect(restUntil()).toBe("2026-12-31");
    markNotNow("2026-12-31");
    markNotNow("2026-12-31");
    expect(restUntil()).toBe("2027-01-30");
    /* one written before the day was kept with it still counts */
    store.set("ethos.reminder.notnow", JSON.stringify({ count: 1, rests: 0, until: null }));
    markNotNow("2026-12-23");
    expect(restUntil()).toBe("2026-12-30");
  });

  it("a showing left with no tap is a Not now: shown, ignored, shown the next day, ignored, then a week of nothing", () => {
    memory();
    /* One glance a day: settle yesterday's, decide, and mark what showed,
       as useGlanceReminder does. The person swipes away each time. */
    const glance = (today: string) => {
      settleUnanswered(today);
      const asked = ask({ today, askedOn: askedOn(), restUntil: restUntil() });
      if (asked) {
        markAsked(today);
        markUnanswered(today);
      }
      return asked;
    };
    expect(glance("2026-11-09")).toBe(true);
    expect(glance("2026-11-10")).toBe(true);
    for (const d of ["2026-11-11", "2026-11-12", "2026-11-13", "2026-11-14", "2026-11-15", "2026-11-16"]) {
      expect(glance(d), d).toBe(false);
    }
    expect(glance("2026-11-17")).toBe(true);
    // Ignored once more after the rest: a month.
    expect(glance("2026-11-18")).toBe(false);
    expect(restUntil()).toBe("2026-12-17");
  });

  it("a tapped showing is not a decline", () => {
    memory();
    markAsked("2026-11-09");
    markUnanswered("2026-11-09");
    markAnswered();
    settleUnanswered("2026-11-10");
    expect(restUntil()).toBeNull();
    markUnanswered("2026-11-10");
    settleUnanswered("2026-11-10");
    // The same day is still open: it is only settled on a later one.
    expect(restUntil()).toBeNull();
  });

  it("treats Off in Settings or in the introduction as an answer", () => {
    const store = memory();
    expect(declined()).toBe(false);
    markSwitchedOff(true);
    expect(declined()).toBe(true);
    markSwitchedOff(false);
    expect(declined()).toBe(false);
    store.set("ethos.onboarding", JSON.stringify({ answers: { time: "off" }, done: true }));
    expect(declined()).toBe(true);
  });

  it("reads storage that throws as never asked, and never throws", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    });
    expect(askedOn()).toBeNull();
    expect(() => markAsked("2026-11-07")).not.toThrow();
    expect(() => markNotNow("2026-11-07")).not.toThrow();
    expect(declined()).toBe(false);
    expect(ask({ askedOn: askedOn() })).toBe(true);
  });

  it("reads no Notification API as unsupported, and a blocked one as denied", () => {
    expect(notificationState()).toBe("unsupported");
    vi.stubGlobal("Notification", { permission: "denied" });
    expect(notificationState()).toBe("denied");
    vi.stubGlobal("Notification", { permission: "default" });
    expect(notificationState()).toBe("default");
  });
});

/*
 * #430 review: a page that only told somebody about it saved the take's hour to
 * the account, and another phone read it back as "You picked 4 pm." and as on.
 * The hour goes on the account only through the arm, which a tap runs.
 */
describe("the account's hour", () => {
  it("is written only by the arm", () => {
    const src = readFileSync(new URL("../components/rep/ReminderAsk.tsx", import.meta.url), "utf8");
    expect(src.match(/saveAccountHour\([^)]*\)/g)).toEqual(["saveAccountHour(x)"]);
    expect(src).toMatch(/armInTap\(hour, due\.reg, \(x\) => saveAccountHour\(x\)\)/);
    expect(src).not.toMatch(/onlyIfUnset/);
  });
});
