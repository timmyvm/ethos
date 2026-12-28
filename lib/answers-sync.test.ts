import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Whose answers a phone holds, and what goes up from it. A family has one
 * tablet, and one person has two phones: nobody's name, age or answers are
 * written over by another person's, or by an old copy of their own.
 * Where a sign-in lands with them is lib/auth-landing.test.ts.
 *
 * The host is a fake that keeps an account's row and its name as the database
 * does. `hold` stands still at the next read or write until the test lets go.
 */
interface Row { age_band: string | null; goal: string | null; pains: string[]; level: string | null; context: string | null; reminder_hour: number | null; portfolio: unknown; rules_version: number }
const host = vi.hoisted(() => ({
  user: null as string | null,
  rows: {} as Record<string, unknown>,
  names: {} as Record<string, string | null>,
  down: false,
  profileDown: false,
  sent: [] as { to: string; row: Record<string, unknown> }[],
  named: [] as { to: string; name: string }[],
  gate: null as null | Promise<void>,
}));
const wait = async () => { const g = host.gate; host.gate = null; if (g) await g; };
vi.mock("./supabase-browser", () => ({ currentSession: async () => (host.user ? { userId: host.user, token: "t" } : null) }));
vi.mock("./client-data", () => ({
  fetchOnboarding: async () => { await wait(); if (host.down) throw new Error("offline"); return (host.rows[host.user!] as Row) ?? null; },
  fetchProfile: async () => { if (host.down || host.profileDown) throw new Error("offline"); return { display_name: host.names[host.user!] ?? null }; },
  fetchRepSpine: async () => [],
  updateDisplayName: async (name: string) => { if (host.down) return false; host.named.push({ to: host.user!, name }); host.names[host.user!] = name || null; return true; },
  upsertOnboarding: async (row: Record<string, unknown>) => { await wait(); if (host.down) return false; host.sent.push({ to: host.user!, row }); host.rows[host.user!] = row; return true; },
}));

import { EMPTY_ANSWERS, nameHere, readOnboarding, writeOnboarding, type Answers } from "./answers";
import { syncOnboarding } from "./answers-sync";
import { chosenDaily, readDaily, saveDaily, writeDaily } from "./daily-goal";
import { poolHere } from "./pool";
import { readPrefs, writePrefs } from "./prefs";

const MAYA: Answers = { ...EMPTY_ANSWERS, name: "Maya", ageBand: "u18", goal: "present", pains: ["rushing"], level: "some", context: "class" };
const DANIEL: Row = { age_band: "25_34", goal: "sharper", pains: ["fillers"], level: "never", context: "work", reminder_hour: 18, portfolio: { daily: 1 }, rules_version: 1 };
const row = (who: string) => host.rows[who] as Row & { portfolio: { daily?: number } };
/** Maya does the first run here, and makes her account. */
const mayaMoves = async () => {
  writeDaily(1);
  writeOnboarding({ answers: MAYA, step: 14, done: true });
  host.user = "maya";
  await syncOnboarding();
};
const danielSignsIn = async (his: Row | null = DANIEL, name: string | null = "Daniel") => {
  host.user = "daniel";
  if (his) host.rows.daniel = his;
  host.names.daniel = name;
  return syncOnboarding();
};
/** What Settings' pickers do. */
const pick = (patch: Partial<Answers>) => void writeOnboarding({ answers: { ...readOnboarding().answers, ...patch } });

beforeEach(() => {
  const m = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) });
  Object.assign(host, { user: null, rows: {}, names: {}, down: false, profileDown: false, sent: [], named: [], gate: null });
});

describe("a change in Settings goes up by itself", () => {
  it("Each day changes the minutes, on whatever the account says now, and nothing else", async () => {
    await mayaMoves();
    /* on her laptop, since */
    host.names.maya = "May R.";
    host.rows.maya = { ...row("maya"), goal: "feet", reminder_hour: 7 };
    saveDaily(2);
    expect((await syncOnboarding()).synced).toBe(true);
    expect(row("maya")).toMatchObject({ age_band: "u18", goal: "feet", pains: ["rushing"], level: "some", context: "class", reminder_hour: 7 });
    expect(row("maya").portfolio.daily).toBe(2);
    expect(host.names.maya).toBe("May R.");
    expect(host.named).toEqual([{ to: "maya", name: "Maya" }]);
    /* and this phone has caught up with the laptop */
    expect(readOnboarding().answers.goal).toBe("feet");
    expect(readDaily()).toBe(2);
  });

  it.each([["goal", { goal: "anyone" }], ["pains", { pains: ["flat", "rushing"] }], ["ageBand", { ageBand: "18_24" }]] as [string, Partial<Answers>][])("so does %s", async (key, patch) => {
    await mayaMoves();
    host.rows.maya = { ...row("maya"), goal: "feet", pains: ["fillers"], age_band: "25_34", portfolio: { daily: 3 } };
    pick(patch);
    await syncOnboarding();
    expect(row("maya")).toMatchObject({ goal: "feet", pains: ["fillers"], age_band: "25_34", ...(key === "ageBand" ? { age_band: "18_24" } : patch) });
    expect(row("maya").portfolio.daily).toBe(3);
  });

  it("one that did not go waits here, and goes with the next", async () => {
    await mayaMoves();
    host.down = true;
    pick({ goal: "feet" });
    expect((await syncOnboarding()).synced).toBe(false);
    host.down = false;
    saveDaily(3);
    expect((await syncOnboarding()).synced).toBe(true);
    expect(row("maya")).toMatchObject({ goal: "feet", age_band: "u18" });
    expect(row("maya").portfolio.daily).toBe(3);
  });

  it("picked twice while the first is on its way, the second is what is kept, here and there", async () => {
    await mayaMoves();
    let go!: () => void;
    host.gate = new Promise((r) => (go = r));
    saveDaily(2);
    const first = syncOnboarding();
    await Promise.resolve();
    saveDaily(3);
    const second = syncOnboarding();
    go();
    expect((await first).synced).toBe(true);
    expect((await second).synced).toBe(true);
    expect(chosenDaily()).toBe(3);
    expect(row("maya").portfolio.daily).toBe(3);
  });

  it("does not move the hour this phone rings at", async () => {
    await mayaMoves();
    writePrefs({ reminderHour: 21 });
    host.rows.maya = { ...row("maya"), reminder_hour: 7 };
    saveDaily(2);
    await syncOnboarding();
    expect(readPrefs().reminderHour).toBe(21);
  });
});

describe("the name", () => {
  /* components/account/PutYourName.tsx: the answers go up as the page opens, and the name after it, when they write it on the label. */
  it("written on the label after the answers have gone up reaches the account", async () => {
    writeOnboarding({ answers: { ...MAYA, name: null }, done: true });
    host.user = "maya";
    await syncOnboarding();
    pick({ name: "Maya" });
    await syncOnboarding();
    expect(host.names.maya).toBe("Maya");
    expect(host.sent).toHaveLength(1);
  });

  it("written while they are still going up is not lost under them", async () => {
    writeOnboarding({ answers: { ...MAYA, name: null }, done: true });
    host.user = "maya";
    let go!: () => void;
    host.gate = new Promise((r) => (go = r));
    const first = syncOnboarding();
    await Promise.resolve();
    pick({ name: "Maya" });
    const second = syncOnboarding();
    go();
    await Promise.all([first, second]);
    expect(host.names.maya).toBe("Maya");
    expect(readOnboarding()).toMatchObject({ synced: true, answers: { name: "Maya" } });
  });

  it("an account's own is never written over by the one typed here, nor by one it could not read", async () => {
    writeOnboarding({ answers: MAYA, done: true });
    await danielSignsIn(null, "Daniel");
    expect(host.names.daniel).toBe("Daniel");
    expect(readOnboarding().answers.name).toBe("Daniel");
    host.user = "other";
    host.profileDown = true;
    writeOnboarding({ answers: MAYA, synced: false, syncedTo: [], whose: null });
    await syncOnboarding();
    expect(host.named).toEqual([]);
  });

  it("nobody is called by the last person's name while their own is on its way, or where they have none", async () => {
    await mayaMoves();
    expect(nameHere("maya")).toBe("Maya");
    expect(nameHere("daniel")).toBeNull();
    await danielSignsIn(DANIEL, null);
    expect(nameHere("daniel")).toBeNull();
  });
});

describe("somebody else signs in on her phone", () => {
  it("his answers come down, hers stay hers, and what he changes is his alone", async () => {
    await mayaMoves();
    const hers = structuredClone(row("maya"));
    expect((await danielSignsIn()).answers).toMatchObject({ name: "Daniel", ageBand: "25_34", goal: "sharper", pains: ["fillers"], context: "work" });
    expect(host.sent.filter((s) => s.to === "daniel")).toEqual([]);
    saveDaily(2);
    await syncOnboarding();
    expect(row("daniel")).toMatchObject({ age_band: "25_34", goal: "sharper", pains: ["fillers"], level: "never", context: "work", reminder_hour: 18 });
    expect(row("daniel").portfolio.daily).toBe(2);
    expect(host.names).toEqual({ maya: "Maya", daniel: "Daniel" });
    expect(row("maya")).toEqual(hers);
    /* and back to her */
    host.user = "maya";
    expect((await syncOnboarding()).answers).toMatchObject({ name: "Maya", ageBand: "u18", goal: "present", pains: ["rushing"] });
    expect(readDaily()).toBe(1);
  });

  it("nobody under 18 is dealt a grown-up's topics because of whose phone it is", async () => {
    writeOnboarding({ answers: { ...MAYA, name: "Ruth", ageBand: "25_34", context: null }, done: true });
    host.user = "ruth";
    await syncOnboarding();
    expect(poolHere()).toBe("all");
    host.user = "maya";
    host.rows.maya = { ...DANIEL, age_band: "u18", context: null };
    await syncOnboarding();
    expect(poolHere()).toBe("school");
  });

  it("a change she had not sent is not given to him, and one he makes before his are read is his", async () => {
    await mayaMoves();
    host.down = true;
    pick({ goal: "feet" });
    await syncOnboarding();
    /* his first read here fails too */
    expect((await danielSignsIn()).synced).toBe(false);
    saveDaily(3);
    await syncOnboarding();
    host.down = false;
    await syncOnboarding();
    expect(row("daniel")).toMatchObject({ goal: "sharper", age_band: "25_34" });
    expect(row("daniel").portfolio.daily).toBe(3);
    expect(readOnboarding().answers.goal).toBe("sharper");
  });

  /* #499: an account from before the questions gets the walk that is here. Who somebody is goes to the first only. */
  it("an account with no answers gets the walk, and not her name, her age or her school", async () => {
    await mayaMoves();
    await danielSignsIn(null, null);
    expect(row("daniel")).toMatchObject({ goal: "present", pains: ["rushing"], level: "some", age_band: null, context: null });
    expect(host.names.daniel).toBeNull();
    expect(readOnboarding().answers).toMatchObject({ name: null, ageBand: null, context: null });
    host.user = "maya";
    expect((await syncOnboarding()).answers).toMatchObject({ name: "Maya", ageBand: "u18", context: "class" });
  });

  it("a phone from before this was kept finds out whose they are, once", async () => {
    /* as the old app left it: her walk, settled with both, and him signed in */
    localStorage.setItem("ethos.onboarding", JSON.stringify({ answers: MAYA, step: 14, done: true, synced: true, syncedTo: ["maya", "daniel"], walk: 4 }));
    expect((await danielSignsIn()).answers).toMatchObject({ name: "Daniel", ageBand: "25_34" });
    expect(host.sent).toEqual([]);
    const again = vi.fn();
    host.gate = { then: again } as never;
    await syncOnboarding();
    expect(again).not.toHaveBeenCalled();
  });
});

describe("a new phone", () => {
  it("takes everything down, the hour with it", async () => {
    await danielSignsIn();
    expect(readOnboarding()).toMatchObject({ done: true, synced: true, whose: "daniel", answers: { name: "Daniel", goal: "sharper", time: "evening" } });
    expect(readPrefs().reminderHour).toBe(18);
  });

  it("where a first run has just been done, an account of theirs from before Each day was asked keeps the minutes they picked", async () => {
    writeDaily(2);
    writeOnboarding({ answers: MAYA, done: true });
    host.rows.maya = { ...DANIEL, portfolio: {} };
    host.user = "maya";
    await syncOnboarding();
    expect(readDaily()).toBe(2);
    expect(host.sent).toEqual([]);
  });
});
