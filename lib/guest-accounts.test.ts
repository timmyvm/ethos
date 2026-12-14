import { describe, expect, it, vi } from "vitest";
import { fakeDb, type FakeDb } from "./billing-fakes";
import { guestAddressFor } from "./guest-address";

vi.mock("@/lib/stripe", () => ({
  stripeClient: () => null,
  webhookSecret: () => null,
  billingConfigured: () => false,
  stripeLivemode: () => false,
}));

import { GUEST_KEEP_DAYS, guestAccountIds, sweepGuestAccounts, wipeGuestAccount } from "./guest-accounts";

/*
 * The guest login's accounts, removed (docs/guest-login.md): the wipe a
 * sign-out or a second guest sign-in asks for, and the 7-day sweep. Both
 * go through Delete my account's path, and both touch only an account
 * the auth server says the guest login made.
 */

const GUEST = "0e5b1d3c-4a2f-4c6e-9b8a-7d1e2f3a4b01";
const OLD_GUEST = "0e5b1d3c-4a2f-4c6e-9b8a-7d1e2f3a4b02";
const REAL = "0e5b1d3c-4a2f-4c6e-9b8a-7d1e2f3a4b03";
const CLAIMS = "0e5b1d3c-4a2f-4c6e-9b8a-7d1e2f3a4b04";
const NOW = new Date("2026-12-14T10:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString();

function world(): FakeDb {
  const db = fakeDb([GUEST, OLD_GUEST, REAL, CLAIMS]);
  db.state.accounts.set(GUEST, {
    email: guestAddressFor(GUEST),
    app_metadata: { provider: "email", guest_login: true },
    created_at: daysAgo(1),
  });
  db.state.accounts.set(OLD_GUEST, {
    email: guestAddressFor(OLD_GUEST),
    app_metadata: { provider: "email", guest_login: true },
    created_at: daysAgo(8),
  });
  db.state.accounts.set(REAL, { email: "tim@example.com", app_metadata: { provider: "email" }, created_at: daysAgo(60) });
  // A real account whose own metadata says it is a guest: user_metadata is the person's to write.
  db.state.accounts.set(CLAIMS, {
    email: "someone@example.com",
    app_metadata: { provider: "email" },
    user_metadata: { guest_login: true },
    created_at: daysAgo(60),
  });
  for (const id of [GUEST, OLD_GUEST, REAL, CLAIMS]) {
    db.put("reps", { id: `take-${id}`, user_id: id, audio_path: `${id}/take.webm` });
    db.put("profiles", { user_id: id });
  }
  return db;
}

describe("the wipe", () => {
  it("deletes a guest account and everything in it: rows, audio, the account", async () => {
    const db = world();
    expect(await wipeGuestAccount(db.asClient(), GUEST)).toBe("wiped");
    expect(db.state.deletedUsers).toEqual([GUEST]);
    expect(db.state.removedAudio).toEqual([`${GUEST}/take.webm`]);
    expect(db.row("reps", GUEST)).toBeUndefined();
    expect(db.row("profiles", GUEST)).toBeUndefined();
    // Nobody else's.
    for (const id of [OLD_GUEST, REAL, CLAIMS]) expect(db.row("reps", id)).toBeDefined();
  });

  it("never touches a real account, even one whose user_metadata claims to be a guest", async () => {
    const db = world();
    expect(await wipeGuestAccount(db.asClient(), REAL)).toBe("not-guest");
    expect(await wipeGuestAccount(db.asClient(), CLAIMS)).toBe("not-guest");
    expect(db.state.deletedUsers).toEqual([]);
    expect(db.state.removedAudio).toEqual([]);
    expect(db.row("reps", REAL)).toBeDefined();
    expect(db.row("reps", CLAIMS)).toBeDefined();
  });

  it("needs the flag and the address both", async () => {
    const db = world();
    // The flag on an ordinary address (only the service role could have set it, and still no).
    db.state.accounts.set(REAL, { email: "tim@example.com", app_metadata: { guest_login: true }, created_at: daysAgo(60) });
    expect(await wipeGuestAccount(db.asClient(), REAL)).toBe("not-guest");
    // A guest address with no flag.
    db.state.accounts.set(CLAIMS, { email: guestAddressFor(CLAIMS), app_metadata: {}, created_at: daysAgo(60) });
    expect(await wipeGuestAccount(db.asClient(), CLAIMS)).toBe("not-guest");
    expect(db.state.deletedUsers).toEqual([]);
  });

  it("calls an account already gone gone, and a read that failed failed", async () => {
    const db = world();
    expect(await wipeGuestAccount(db.asClient(), "0e5b1d3c-4a2f-4c6e-9b8a-7d1e2f3a4b99")).toBe("gone");
    db.state.fail.push({ table: "auth.users", op: "get", error: { code: "XX000", message: "upstream timeout", status: 503 } as never });
    expect(await wipeGuestAccount(db.asClient(), GUEST)).toBe("failed");
    expect(db.state.deletedUsers).toEqual([]);
  });

  it("stops with the account still there when Delete my account's path stops", async () => {
    const db = world();
    db.state.fail.push({ table: "storage:audio", op: "remove", error: { code: "XX000", message: "storage down" } });
    expect(await wipeGuestAccount(db.asClient(), GUEST)).toBe("failed");
    expect(db.state.users.has(GUEST)).toBe(true);
  });
});

describe("the sweep", () => {
  it("deletes guest accounts past 7 days, and only those", async () => {
    const db = world();
    // The list as the database might hand it: every id is checked again,
    // so a young guest, a real account and a claimant in it are left be.
    db.state.rpc.guest_accounts = [{ id: OLD_GUEST }, { id: GUEST }, { id: REAL }, { id: CLAIMS }];
    const report = await sweepGuestAccounts(db.asClient(), NOW);
    expect(report).toEqual({ read: true, swept: 1, failed: 0 });
    expect(db.state.deletedUsers).toEqual([OLD_GUEST]);
    expect(db.row("reps", OLD_GUEST)).toBeUndefined();
    for (const id of [GUEST, REAL, CLAIMS]) expect(db.state.users.has(id)).toBe(true);
  });

  it("asks the database for accounts older than 7 days, ten at a time", async () => {
    const db = world();
    const asked: unknown[] = [];
    const client = db.asClient();
    const rpc = client.rpc.bind(client);
    (client as unknown as { rpc: (n: string, a: unknown) => unknown }).rpc = (name: string, args: unknown) => {
      asked.push([name, args]);
      return rpc(name as never, args as never);
    };
    db.state.rpc.guest_accounts = [];
    await sweepGuestAccounts(client, NOW);
    expect(asked).toEqual([["guest_accounts", { p_older_than_hours: GUEST_KEEP_DAYS * 24, p_limit: 10 }]]);
  });

  it("keeps an account made exactly 7 days ago, and takes one a minute older", async () => {
    const db = world();
    db.state.accounts.set(OLD_GUEST, { ...db.state.accounts.get(OLD_GUEST), created_at: daysAgo(7) });
    db.state.rpc.guest_accounts = [{ id: OLD_GUEST }];
    expect((await sweepGuestAccounts(db.asClient(), NOW)).swept).toBe(0);
    db.state.accounts.set(OLD_GUEST, {
      ...db.state.accounts.get(OLD_GUEST),
      created_at: new Date(NOW.getTime() - 7 * 86_400_000 - 60_000).toISOString(),
    });
    expect((await sweepGuestAccounts(db.asClient(), NOW)).swept).toBe(1);
  });

  it("sweeps nothing and says so when the list cannot be read (0041 not applied)", async () => {
    const db = world();
    expect(await sweepGuestAccounts(db.asClient(), NOW)).toEqual({ read: false, swept: 0, failed: 0 });
    db.state.rpc.guest_accounts = [{ id: OLD_GUEST }];
    db.state.fail.push({ table: "rpc:guest_accounts", op: "call", error: { code: "42883", message: "function does not exist" } });
    expect(await sweepGuestAccounts(db.asClient(), NOW)).toEqual({ read: false, swept: 0, failed: 0 });
    expect(db.state.deletedUsers).toEqual([]);
  });

  it("counts one that would not go, and carries on", async () => {
    const db = world();
    const OTHER_OLD = "0e5b1d3c-4a2f-4c6e-9b8a-7d1e2f3a4b05";
    db.state.users.add(OTHER_OLD);
    db.state.accounts.set(OTHER_OLD, {
      email: guestAddressFor(OTHER_OLD),
      app_metadata: { guest_login: true },
      created_at: daysAgo(9),
    });
    db.state.rpc.guest_accounts = [{ id: OLD_GUEST }, { id: OTHER_OLD }];
    db.state.fail.push({ table: "auth.users", op: "delete", error: { code: "XX000", message: "auth down" } });
    expect(await sweepGuestAccounts(db.asClient(), NOW)).toEqual({ read: true, swept: 1, failed: 1 });
    expect(db.state.deletedUsers).toEqual([OTHER_OLD]);
  });
});

describe("the guest ids /active leaves out", () => {
  it("come from the database's list, or null when it cannot be read", async () => {
    const db = world();
    expect(await guestAccountIds(db.asClient())).toBeNull();
    db.state.rpc.guest_accounts = [{ id: GUEST }, { id: OLD_GUEST }];
    expect(await guestAccountIds(db.asClient())).toEqual(new Set([GUEST, OLD_GUEST]));
  });
});
