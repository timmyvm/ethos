import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * What "Under 16" takes with it besides the answers: whoever this phone is on,
 * what they said, and the reminder (lib/age-stop.ts).
 */
const phone = { app: false, cancelled: 0 };
vi.mock("./native", async (real) => ({ ...(await real<object>()), isNativeApp: () => phone.app }));
vi.mock("./native-reminders", () => ({ cancelNative: async () => { phone.cancelled++; } }));
const did: string[] = [];
const web = { worker: true };
vi.mock("./reminders", () => ({ readyRegistration: async () => (web.worker ? {} : null), disarmPush: async () => { did.push("disarmed"); } }));
vi.mock("./clear-phone", () => ({ clearTakes: async ({ of }: { of: string | null }) => { did.push(`cleared ${of}`); } }));
vi.mock("./auth", () => ({ signOut: async () => { did.push("signed out"); } }));
const who: { session: null | { access_token: string; user: { id: string; is_anonymous: boolean } } } = { session: null };
vi.mock("./supabase-browser", () => ({ supabaseBrowser: () => ({ auth: { getSession: async () => ({ data: who }) } }) }));

import { ONLY_IF_NEW } from "./age-gate";
import { keepNothing } from "./age-stop";
import { readPrefs, writePrefs } from "./prefs";

const store = new Map<string, string>();
const server = { ok: true };
beforeEach(() => {
  store.clear();
  did.length = 0;
  const disk = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k), key: () => null, length: 0 };
  vi.stubGlobal("localStorage", disk);
  vi.stubGlobal("window", { localStorage: disk, dispatchEvent: () => true, addEventListener: () => {} });
  vi.stubGlobal("fetch", async (url: string, how: { method: string; headers: Record<string, string> }) => { did.push(`${how.method} ${url}${how.headers[ONLY_IF_NEW] ? " if new" : ""}`); return server; });
  Object.assign(phone, { app: false, cancelled: 0 });
  web.worker = true;
  server.ok = true;
  who.session = null;
});
afterEach(() => vi.unstubAllGlobals());

const GUEST = { access_token: "t", user: { id: "g1", is_anonymous: true } };

describe("Under 16", () => {
  it("turns off a reminder they had said yes to, while there is still the session that set it", async () => {
    who.session = GUEST;
    writePrefs({ reminderHour: 19 });
    await keepNothing();
    expect(readPrefs().reminderHour).toBeNull();
    expect(did).toEqual(["disarmed", "cleared g1", "DELETE /api/account if new", "cleared g1", "signed out"]);
  });
  it("in the iPhone app too, which books them on the phone itself and would go on ringing", async () => {
    phone.app = true;
    writePrefs({ reminderHour: 19 });
    await keepNothing();
    expect(readPrefs().reminderHour).toBeNull();
    expect([phone.cancelled, did]).toEqual([1, ["cleared null"]]);
  });
  it("touches no reminder where there is none, and waits for no worker that never came", async () => {
    await keepNothing();
    expect(did).toEqual(["cleared null"]);
    web.worker = false;
    writePrefs({ reminderHour: 19 });
    await keepNothing();
    expect(readPrefs().reminderHour).toBeNull();
    expect(did).not.toContain("disarmed");
  });
  it("goes with an account they made on the way here", async () => {
    who.session = { access_token: "t", user: { id: "u1", is_anonymous: false } };
    writePrefs({ reminderHour: 19 });
    await keepNothing();
    expect(readPrefs().reminderHour).toBeNull();
    expect(did).toEqual(["DELETE /api/account if new", "disarmed", "cleared u1", "signed out"]);
  });
  it("leaves somebody else's account where it is, with what they said and their reminder", async () => {
    who.session = { access_token: "t", user: { id: "u1", is_anonymous: false } };
    server.ok = false;
    writePrefs({ reminderHour: 19 });
    await keepNothing();
    expect(readPrefs().reminderHour).toBe(19);
    expect(did).toEqual(["DELETE /api/account if new"]);
  });
});
