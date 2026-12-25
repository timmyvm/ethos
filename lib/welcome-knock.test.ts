import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The reminder in the first run is asked for in the iPhone app, where the phone rings it
 * itself, and nowhere else; a yes is booked there and then; and the question is the
 * phone's own.
 */
const phone = { app: true, offered: "yes" as "yes" | "no" | "unknown", permission: "prompt" as string, asked: 0, answers: "granted" as string, booked: 0, booking: "set" as string, meanwhile: () => {} };
vi.mock("./native", async (real) => ({ ...(await real<object>()), isNativeApp: () => phone.app }));
vi.mock("./native-reminders", () => ({
  remindersOffered: () => phone.offered,
  permission: async () => phone.permission,
  askPermission: async () => { phone.asked++; phone.meanwhile(); return phone.answers; },
  reschedule: async () => { phone.booked++; return { state: phone.booking }; },
}));
const said = { asked: [] as string[] };
vi.mock("./reminder-ask", () => ({ markAsked: (d: string) => said.asked.push(d), markSwitchedOff: () => {} }));

import { KNOCK_WAIT_MS, canKnock, sayYes } from "./welcome-knock";
import { readPrefs } from "./prefs";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  const disk = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k), key: () => null, length: 0 };
  vi.stubGlobal("localStorage", disk);
  vi.stubGlobal("window", { localStorage: disk, dispatchEvent: () => true, addEventListener: () => {} });
  Object.assign(phone, { app: true, offered: "yes", permission: "prompt", asked: 0, answers: "granted", booked: 0, booking: "set", meanwhile: () => {} });
  said.asked = [];
});
afterEach(() => vi.unstubAllGlobals());

describe("where he may ask to knock", () => {
  it("in the app, while it is not settled", async () => {
    for (const held of ["prompt", "granted"]) { phone.permission = held; expect(await canKnock(), held).toBe(true); }
    for (const held of ["denied", "unavailable"]) { phone.permission = held; expect(await canKnock(), held).toBe(false); }
    Object.assign(phone, { permission: "prompt", offered: "no" });
    expect(await canKnock()).toBe(false);
  });
  it("never in a browser: there it is asked once they have talked", async () => {
    phone.app = false;
    expect(await canKnock()).toBe(false);
  });
});

describe("a yes", () => {
  it("opens the phone's own question and books it on the phone, and the ask after the score rests for the day", async () => {
    expect(await sayYes(18)).toBe(true);
    expect([phone.asked, phone.booked, said.asked.length]).toEqual([1, 1, 1]);
    expect(readPrefs().reminderHour).toBe(18);
  });
  it("the phone's no is a no: nothing is booked, and no hour is kept", async () => {
    phone.answers = "denied";
    expect(await sayYes(18)).toBe(false);
    expect([phone.booked, readPrefs().reminderHour]).toEqual([0, null]);
  });
  it("comes to nothing on a phone that has said meanwhile that it is under 16", async () => {
    let wanted = true;
    phone.meanwhile = () => { wanted = false; };
    expect(await sayYes(18, () => wanted)).toBe(false);
    expect([phone.booked, readPrefs().reminderHour]).toEqual([0, null]);
  });
  it("is waited for only so long, less than somebody takes to give up on a screen", () => {
    expect(KNOCK_WAIT_MS).toBeGreaterThanOrEqual(5000);
    expect(KNOCK_WAIT_MS).toBeLessThanOrEqual(10_000);
  });
});
