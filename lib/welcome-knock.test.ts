import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The reminder in the first run is asked for where one can ring, and nowhere
 * else; a yes is armed there and then; and in the iPhone app the question is the
 * phone's own.
 */
const phone = { app: false, offered: "yes" as "yes" | "no" | "unknown", permission: "prompt" as string, asked: 0, answers: "granted" as string, booked: 0, booking: "set" as string };
vi.mock("./native", async (real) => ({ ...(await real<object>()), isNativeApp: () => phone.app }));
vi.mock("./native-reminders", () => ({
  remindersOffered: () => phone.offered,
  permission: async () => phone.permission,
  askPermission: async () => { phone.asked++; return phone.answers; },
  reschedule: async () => { phone.booked++; return { state: phone.booking }; },
}));
const web = { armed: false, arm: { ok: true } as { ok: boolean; why?: string }, armedAt: null as number | null, onAccount: 0, disarmed: 0, meanwhile: () => {} };
vi.mock("./reminders", () => ({
  armedHere: () => web.armed, readyRegistration: async () => null,
  /* as the real one does it: the hour is this phone's, and then the account's */
  armInTap: async (hour: number, _worker: null, account: (hour: number) => Promise<unknown>) => { web.armedAt = hour; web.meanwhile(); if (web.arm.ok) { writePrefs({ reminderHour: hour }); if (await account(hour)) web.onAccount++; } return web.arm; },
  disarmPush: async () => { web.disarmed++; },
}));
const at = { ios: false, standalone: false, push: true };
const said = { permission: "default" as string, asked: [] as string[], notNow: [] as string[] };
vi.mock("./reminder-ask", () => ({
  askPlatform: () => at, notificationState: () => said.permission,
  markAsked: (d: string) => said.asked.push(d), markNotNow: (d: string) => said.notNow.push(d), clearNotNow: () => {}, markSwitchedOff: () => {},
}));
vi.mock("./reminder-account", () => ({ saveAccountHour: async () => true }));

import { KNOCK_WAIT_MS, canKnock, sayNotNow, sayYes } from "./welcome-knock";
import { readPrefs, writePrefs } from "./prefs";

const store = new Map<string, string>();
const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const INSTAGRAM = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 Instagram 357.0.0.29.95";
beforeEach(() => {
  store.clear();
  const disk = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k), key: () => null, length: 0 };
  vi.stubGlobal("localStorage", disk);
  vi.stubGlobal("window", { localStorage: disk, dispatchEvent: () => true, addEventListener: () => {} });
  vi.stubGlobal("navigator", { userAgent: SAFARI });
  Object.assign(phone, { app: false, offered: "yes", permission: "prompt", asked: 0, answers: "granted", booked: 0, booking: "set" });
  Object.assign(web, { armed: false, arm: { ok: true }, armedAt: null, onAccount: 0, disarmed: 0, meanwhile: () => {} });
  Object.assign(at, { ios: false, standalone: false, push: true });
  Object.assign(said, { permission: "default", asked: [], notNow: [] });
});
afterEach(() => vi.unstubAllGlobals());

describe("where he may ask to knock", () => {
  it("a phone or a computer that can be pushed to, an iPhone with Ethos on its Home Screen, and the app", async () => {
    expect(await canKnock()).toBe(true);
    Object.assign(at, { ios: true, standalone: true });
    expect(await canKnock()).toBe(true);
    phone.app = true;
    for (const held of ["prompt", "granted"]) { phone.permission = held; expect(await canKnock(), held).toBe(true); }
  });
  it("not in an iPhone's Safari, not inside another app's browser, not where push is missing", async () => {
    Object.assign(at, { ios: true, standalone: false });
    expect(await canKnock()).toBe(false);
    Object.assign(at, { ios: false, push: false });
    expect(await canKnock()).toBe(false);
    Object.assign(at, { push: true });
    vi.stubGlobal("navigator", { userAgent: INSTAGRAM });
    expect(await canKnock()).toBe(false);
  });
  it("not once it is settled: refused, or on already", async () => {
    said.permission = "denied";
    expect(await canKnock()).toBe(false);
    said.permission = "granted";
    web.armed = true;
    expect(await canKnock()).toBe(false);
    phone.app = true;
    for (const held of ["denied", "unavailable"]) { phone.permission = held; expect(await canKnock(), held).toBe(false); }
    Object.assign(phone, { permission: "prompt", offered: "no" });
    expect(await canKnock()).toBe(false);
  });
});

describe("a yes", () => {
  it("on the web is armed in the press, and the asks after the score rest for the day", async () => {
    expect(await sayYes(18, null)).toBe(true);
    expect(web.armedAt).toBe(18);
    expect(said.asked).toHaveLength(1);
    expect(said.notNow).toHaveLength(0);
  });
  it("in the app opens the phone's own question and books it on the phone", async () => {
    phone.app = true;
    expect(await sayYes(18, null)).toBe(true);
    expect([phone.asked, phone.booked]).toEqual([1, 1]);
    expect(readPrefs().reminderHour).toBe(18);
    expect(web.armedAt).toBeNull();
  });
  it("the phone's no is a no: nothing is booked, and no hour is kept", async () => {
    phone.app = true;
    phone.answers = "denied";
    expect(await sayYes(18, null)).toBe(false);
    expect(phone.booked).toBe(0);
    expect(readPrefs().reminderHour).toBeNull();
    phone.app = false;
    Object.assign(web, { arm: { ok: false, why: "denied" } });
    expect(await sayYes(18, null)).toBe(false);
    expect(readPrefs().reminderHour).toBeNull();
  });
  it("is taken back if they pressed Not now while it was on its way", async () => {
    let wanted = true;
    web.meanwhile = () => { wanted = false; sayNotNow(); };
    expect(await sayYes(18, null, () => wanted)).toBe(false);
    expect([web.disarmed, web.onAccount, readPrefs().reminderHour]).toEqual([1, 0, null]);
    expect(said.notNow).toHaveLength(1);
    /* and one the server never heard is not kept for Today to arm */
    wanted = true;
    Object.assign(web, { arm: { ok: false, why: "server" } });
    said.permission = "granted";
    expect(await sayYes(18, null, () => wanted)).toBe(false);
    expect([web.disarmed, readPrefs().reminderHour]).toEqual([1, null]);
    /* in the app nothing is booked */
    wanted = false;
    phone.app = true;
    expect(await sayYes(18, null, () => wanted)).toBe(false);
    expect(phone.booked).toBe(0);
  });
  it("is waited for only so long, less than somebody takes to give up on a screen", () => {
    expect(KNOCK_WAIT_MS).toBeGreaterThanOrEqual(5000);
    expect(KNOCK_WAIT_MS).toBeLessThanOrEqual(10_000);
  });
  it("a yes the server never heard keeps the hour, for Today to arm", async () => {
    Object.assign(web, { arm: { ok: false, why: "server" } });
    said.permission = "granted";
    expect(await sayYes(18, null)).toBe(false);
    expect(readPrefs().reminderHour).toBe(18);
  });
});

it("Not now is remembered as one, and asks the phone nothing", () => {
  sayNotNow();
  expect(said.asked).toHaveLength(1);
  expect(said.notNow).toHaveLength(1);
  expect(phone.asked).toBe(0);
  expect(web.armedAt).toBeNull();
});
