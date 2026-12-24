import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { fakeDb, type FakeDb } from "./billing-fakes";

/*
 * POST /api/guest (docs/guest-login.md), against the in-memory Supabase
 * of lib/billing-fakes.ts: the guest_login row, the admin API, a signer
 * that signs the new account in, and a limiter that keeps each bucket's
 * own room. The password is this test's own.
 */

const PASSWORD = "the fixture's guest phrase";

const h = vi.hoisted(() => ({
  db: null as unknown,
  signer: null as unknown,
  signIns: 0,
  signInFails: false,
  sessions: new Map<string, { id: string; anonymous: boolean; email: string | null }>(),
  slots: new Map<string, number>(),
  asked: [] as { subject: string; tier: string; limits?: { hour: number; day: number } }[],
}));

vi.mock("@/lib/stripe", () => ({
  stripeClient: () => null,
  webhookSecret: () => null,
  billingConfigured: () => false,
  stripeLivemode: () => false,
}));
vi.mock("@/lib/db", async (importOriginal) => {
  const resolve = async (header: string | null) => {
    if (!header?.startsWith("Bearer ")) return { kind: "none" as const };
    const user = h.sessions.get(header.slice(7));
    return user ? { kind: "user" as const, user } : { kind: "rejected" as const };
  };
  return {
    ...(await importOriginal<typeof import("@/lib/db")>()),
    supabaseAdmin: () => h.db,
    supabaseServerAnon: () => h.signer,
    resolveAuthHeader: vi.fn(resolve),
    getUserFromAuthHeader: vi.fn(async (header: string | null) => {
      const r = await resolve(header);
      return r.kind === "user" ? r.user : null;
    }),
  };
});
vi.mock("@/lib/rate-limit", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/rate-limit")>();
  return {
    ...real,
    /* 0006's limiter, inside one hour: a bucket holds the smaller of its two rooms. */
    consumeRateLimit: vi.fn(
      async (subject: string, tier: keyof typeof real.LIMITS, opts: { limits?: { hour: number; day: number } } = {}) => {
        h.asked.push({ subject, tier, limits: opts.limits });
        const room = opts.limits ?? real.LIMITS[tier];
        const used = h.slots.get(subject) ?? 0;
        if (used >= room.hour || used >= room.day) {
          const day = used >= room.day;
          return { allowed: false, window: day ? "day" : "hour", retryAfterS: day ? 9 * 3600 : 2400 };
        }
        h.slots.set(subject, used + 1);
        return { allowed: true, window: null, retryAfterS: 0 };
      }
    ),
    refundRateLimit: vi.fn(async (subject: string) => {
      h.slots.set(subject, Math.max(0, (h.slots.get(subject) ?? 0) - 1));
    }),
  };
});

import { DELETE, POST } from "@/app/api/guest/route";
import { GUEST_COPY, hashGuestPassword } from "./guest-login";
import { guestAddressFor, isGuestAccount } from "./guest-address";

const REAL = "6f1c2b9e-0d4a-4c1e-9a77-3b2f5e8d1c40";
let db: FakeDb;

async function setRow(over: Record<string, unknown> = {}) {
  db.state.tables.guest_login = [
    { email: "guest@speakethos.com", pass_hash: await hashGuestPassword(PASSWORD), daily_cap: 40, enabled: true, ...over },
  ];
}

function post(body: unknown, { ip = "203.0.113.7", token }: { ip?: string; token?: string } = {}) {
  const req = new Request("http://test.local/api/guest", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": ip,
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  return POST(req as unknown as NextRequest);
}

const signIn = (password = PASSWORD, opts?: { ip?: string; token?: string }) =>
  post({ email: "guest@speakethos.com", password }, opts);

/** A guest's sign-out: DELETE /api/guest with this session, or none. */
function signOut(token?: string) {
  const req = new Request("http://test.local/api/guest", {
    method: "DELETE",
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
  return DELETE(req as unknown as NextRequest);
}

/** The i-th /64 inside one IPv6 /48. */
const inSite = (i: number, site = "2001:db8:7") => `${site}:${i.toString(16)}::1`;

/** The guest accounts that exist now. */
function guests(): string[] {
  return [...db.state.accounts.entries()]
    .filter(([id, a]) => isGuestAccount({ id, email: a.email ?? null, app_metadata: a.app_metadata ?? null }))
    .map(([id]) => id);
}

beforeEach(async () => {
  db = fakeDb([REAL]);
  db.state.accounts.set(REAL, { email: "tim@example.com", app_metadata: { provider: "email" }, user_metadata: { guest_login: true } });
  db.put("reps", { id: "take-real", user_id: REAL, audio_path: `${REAL}/take.webm` });
  h.db = db.asClient();
  h.signIns = 0;
  h.signInFails = false;
  h.signer = {
    auth: {
      async signInWithPassword() {
        h.signIns++;
        if (h.signInFails) return { data: { session: null }, error: { message: "Invalid login credentials" } };
        return {
          data: { session: { access_token: `at-${h.signIns}`, refresh_token: `rt-${h.signIns}`, expires_in: 3600, expires_at: 2e9, token_type: "bearer" } },
          error: null,
        };
      },
    },
  };
  h.sessions.clear();
  h.sessions.set("tok_real", { id: REAL, anonymous: false, email: "tim@example.com" });
  h.slots.clear();
  h.asked.length = 0;
  await setRow();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the guest login's right password", () => {
  it("makes a brand-new account, flagged in app_metadata, and returns its session", async () => {
    const res = await signIn();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.json();
    expect(body).toMatchObject({ ok: true, replaced: false, session: { access_token: "at-1", refresh_token: "rt-1", token_type: "bearer" } });
    const made = guests();
    expect(made).toHaveLength(1);
    const asked = db.state.created[0] as Record<string, unknown>;
    expect(asked).toMatchObject({ id: made[0], email: guestAddressFor(made[0]), email_confirm: true, app_metadata: { guest_login: true } });
    // The throwaway password never leaves the server.
    expect(JSON.stringify(body)).not.toContain(String(asked.password));
  });

  it("makes another account for every sign-in, so no two devices share one", async () => {
    await signIn(PASSWORD, { ip: "198.51.100.1" });
    await signIn(PASSWORD, { ip: "198.51.100.2" });
    expect(guests()).toHaveLength(2);
  });

  it("takes the address in any case", async () => {
    expect((await post({ email: " Guest@SpeakEthos.com ", password: PASSWORD })).status).toBe(200);
  });
});

describe("a wrong password", () => {
  it("is refused in the app's words, and makes nothing", async () => {
    const res = await signIn("a guess");
    expect(res.status).toBe(401);
    expect((await res.json()).error).toBe(GUEST_COPY.wrong);
    expect(db.state.created).toEqual([]);
    expect(h.signIns).toBe(0);
  });

  it("stops at ten an hour on one address, the right password included, and not on another", async () => {
    for (let i = 0; i < 10; i++) expect((await signIn(`guess ${i}`)).status).toBe(401);
    const stopped = await signIn();
    expect(stopped.status).toBe(429);
    expect(stopped.headers.get("retry-after")).toBe("2400");
    expect((await stopped.json()).error).toBe("Too many tries in a row. Try again in about 40 minutes.");
    expect(db.state.created).toEqual([]);
    expect((await signIn(PASSWORD, { ip: "198.51.100.9" })).status).toBe(200);
  });

  it("is all the guess bucket counts: a right password gives its slot back", async () => {
    expect((await signIn()).status).toBe(200);
    for (let i = 0; i < 10; i++) expect((await signIn(`guess ${i}`)).status, `guess ${i}`).toBe(401);
    expect((await signIn("one more")).status).toBe(429);
  });
});

describe("guesses from one IPv6 /48", () => {
  it("stop at twenty an hour however many /64s they spread over, and not on another /48", async () => {
    for (let i = 0; i < 20; i++) expect((await signIn(`guess ${i}`, { ip: inSite(i) })).status, `guess ${i}`).toBe(401);
    const stopped = await signIn(PASSWORD, { ip: inSite(20) });
    expect(stopped.status).toBe(429);
    expect((await stopped.json()).error).toBe("Too many tries in a row. Try again in about 40 minutes.");
    expect(db.state.created).toEqual([]);
    // A refused guess counts nowhere: the /64 it came from keeps its room.
    expect(h.slots.get("guestguess:ip:2001:db8:7:14::/64") ?? 0).toBe(0);
    expect((await signIn(PASSWORD, { ip: inSite(0, "2001:db8:8") })).status).toBe(200);
  });

  it("are counted on the /64 and the /48 both, and a right one gives both back", async () => {
    expect((await signIn(PASSWORD, { ip: inSite(1) })).status).toBe(200);
    expect(h.slots.get("guestguess:ip:2001:db8:7:1::/64")).toBe(0);
    expect(h.slots.get("guestguess:site:2001:db8:7::/48")).toBe(0);
    expect((await signIn("a guess", { ip: inSite(1) })).status).toBe(401);
    expect(h.slots.get("guestguess:ip:2001:db8:7:1::/64")).toBe(1);
    expect(h.slots.get("guestguess:site:2001:db8:7::/48")).toBe(1);
  });

  it("leave an IPv4 address on its own bucket alone", async () => {
    await signIn("a guess", { ip: "198.51.100.4" });
    expect([...h.slots.keys()].filter((k) => k.includes(":site:"))).toEqual([]);
  });
});

describe("the ceilings on making accounts", () => {
  it("allow fifty a day on one IPv6 /48, however many /64s, then say so (plan S2: one network, as App Review is)", async () => {
    await setRow({ daily_cap: 100 });
    for (let i = 0; i < 50; i++) expect((await signIn(PASSWORD, { ip: inSite(i) })).status, `account ${i}`).toBe(200);
    const next = await signIn(PASSWORD, { ip: inSite(50) });
    expect(next.status).toBe(429);
    expect((await next.json()).error).toBe("That’s 50 guest accounts today on this network. It resets in about 9 hours.");
    expect(guests()).toHaveLength(50);
    // The refused one took no slot from the /64 it came from, or from everyone's ceiling.
    expect(h.slots.get("guestmade:ip:2001:db8:7:32::/64") ?? 0).toBe(0);
    expect(h.slots.get("guestlogin:all")).toBe(50);
    expect((await signIn(PASSWORD, { ip: inSite(0, "2001:db8:8") })).status).toBe(200);
  });

  it("log one line, with nothing personal in it, each time daily_cap turns someone away", async () => {
    await setRow({ daily_cap: 1 });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect((await signIn(PASSWORD, { ip: "198.51.100.1" })).status).toBe(200);
    expect(warn).not.toHaveBeenCalled();
    expect((await signIn(PASSWORD, { ip: "198.51.100.2" })).status).toBe(429);
    expect(warn).toHaveBeenCalledTimes(1);
    const line = JSON.parse(String(warn.mock.calls[0][0]));
    expect(line).toEqual({ evt: "limit.guestlogin", cap: 1, window: "day", retry_after_s: 9 * 3600 });
    expect(String(warn.mock.calls[0][0])).not.toContain("198.51.100");
  });

  it("allow fifty a day on one address, the fiftieth too, then say so (plan S2: App Review shares one network)", async () => {
    await setRow({ daily_cap: 100 });
    for (let i = 0; i < 50; i++) expect((await signIn()).status, `account ${i + 1}`).toBe(200);
    const fiftyFirst = await signIn();
    expect(fiftyFirst.status).toBe(429);
    expect((await fiftyFirst.json()).error).toBe("That’s 50 guest accounts today on this network. It resets in about 9 hours.");
    expect(guests()).toHaveLength(50);
    expect((await signIn(PASSWORD, { ip: "198.51.100.3" })).status).toBe(200);
  });

  it("let a review sign in, out and in again past the old five on one network", async () => {
    for (let i = 0; i < 6; i++) {
      const res = await signIn();
      expect(res.status, `sign-in ${i + 1}`).toBe(200);
      const { session } = (await res.json()) as { session: { access_token: string } };
      const [id] = guests();
      h.sessions.set(session.access_token, { id, anonymous: false, email: guestAddressFor(id) });
      expect((await signOut(session.access_token)).status, `sign-out ${i + 1}`).toBe(200);
    }
    expect(guests()).toEqual([]);
    expect(h.slots.get("guestmade:ip:203.0.113.7")).toBe(6);
  });

  it("allow daily_cap across everyone, and give the address its slot back when full", async () => {
    await setRow({ daily_cap: 2 });
    expect((await signIn(PASSWORD, { ip: "198.51.100.1" })).status).toBe(200);
    expect((await signIn(PASSWORD, { ip: "198.51.100.2" })).status).toBe(200);
    const full = await signIn(PASSWORD, { ip: "198.51.100.3" });
    expect(full.status).toBe(429);
    expect((await full.json()).error).toBe("The guest login is full for today. It resets in about 9 hours.");
    expect(guests()).toHaveLength(2);
    expect(h.slots.get("guestmade:ip:198.51.100.3")).toBe(0);
    expect(h.asked.find((a) => a.subject === "guestlogin:all")?.limits).toEqual({ hour: 2, day: 2 });
  });

  it("make nothing at all with a cap of 0", async () => {
    await setRow({ daily_cap: 0 });
    expect((await signIn()).status).toBe(429);
    expect(db.state.created).toEqual([]);
  });

  it("hand every slot back when the account cannot be signed in", async () => {
    h.signInFails = true;
    const res = await signIn();
    expect(res.status).toBe(502);
    expect((await res.json()).error).toBe(GUEST_COPY.failed);
    expect(h.slots.get("guestmade:ip:203.0.113.7")).toBe(0);
    expect(h.slots.get("guestlogin:all")).toBe(0);
    expect(guests()).toEqual([]);
  });
});

describe("turned off", () => {
  it("says so before any guess is taken, when enabled is false", async () => {
    await setRow({ enabled: false });
    const res = await signIn();
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe("The guest login is off.");
    expect(h.asked).toEqual([]);
    expect(db.state.created).toEqual([]);
  });

  it("is off with no row, or with a hash in no known format", async () => {
    db.state.tables.guest_login = [];
    expect((await signIn()).status).toBe(403);
    await setRow({ pass_hash: "plain text" });
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await signIn();
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe(GUEST_COPY.off);
    expect(err).toHaveBeenCalled();
    expect(db.state.created).toEqual([]);
  });

  it("answers nothing but the guest login's address", async () => {
    const res = await post({ email: "tim@example.com", password: PASSWORD });
    expect(res.status).toBe(400);
    expect((await post("not json")).status).toBe(400);
    expect((await post({ email: "guest@speakethos.com" })).status).toBe(400);
    expect(h.asked).toEqual([]);
  });
});

describe("a device already in an account", () => {
  it("in a guest account: that one is deleted first, everything in it", async () => {
    await signIn();
    const [first] = guests();
    db.put("reps", { id: "take-guest", user_id: first, audio_path: `${first}/take.webm` });
    h.sessions.set("tok_guest", { id: first, anonymous: false, email: guestAddressFor(first) });
    const res = await signIn(PASSWORD, { token: "tok_guest" });
    expect(res.status).toBe(200);
    expect((await res.json()).replaced).toBe(true);
    expect(db.state.deletedUsers).toEqual([first]);
    expect(db.state.removedAudio).toEqual([`${first}/take.webm`]);
    const now = guests();
    expect(now).toHaveLength(1);
    expect(now[0]).not.toBe(first);
  });

  it("in a real account: it is never touched, even when its user_metadata claims to be a guest", async () => {
    const res = await signIn(PASSWORD, { token: "tok_real" });
    expect(res.status).toBe(200);
    expect((await res.json()).replaced).toBe(false);
    expect(db.state.deletedUsers).toEqual([]);
    expect(db.state.users.has(REAL)).toBe(true);
    expect(db.row("reps", REAL)).toBeDefined();
  });

  it("is never wiped by a wrong password", async () => {
    await signIn();
    const [first] = guests();
    h.sessions.set("tok_guest", { id: first, anonymous: false, email: guestAddressFor(first) });
    expect((await signIn("a guess", { token: "tok_guest" })).status).toBe(401);
    expect(db.state.deletedUsers).toEqual([]);
  });
});

describe("signing out of a guest account (DELETE)", () => {
  async function aGuest(): Promise<string> {
    await signIn(PASSWORD, { ip: "198.51.100.20" });
    const [id] = guests();
    db.put("reps", { id: "take-guest", user_id: id, audio_path: `${id}/take.webm` });
    h.sessions.set("tok_guest", { id, anonymous: false, email: guestAddressFor(id) });
    return id;
  }

  it("deletes the session's guest account and everything in it", async () => {
    const id = await aGuest();
    const res = await signOut("tok_guest");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(db.state.deletedUsers).toEqual([id]);
    expect(db.state.removedAudio).toEqual([`${id}/take.webm`]);
    expect(db.row("reps", id)).toBeUndefined();
  });

  it("answers 409 for a real account, deleting nothing, even when its user_metadata claims to be a guest", async () => {
    const res = await signOut("tok_real");
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe(GUEST_COPY.notGuest);
    expect(db.state.deletedUsers).toEqual([]);
    expect(db.state.removedAudio).toEqual([]);
    expect(db.state.users.has(REAL)).toBe(true);
    expect(db.row("reps", REAL)).toBeDefined();
  });

  it("asks for a session, and deletes nothing without one", async () => {
    expect((await signOut()).status).toBe(401);
    expect((await signOut("tok_forged")).status).toBe(401);
    expect(db.state.deletedUsers).toEqual([]);
  });

  it("calls an account already gone done", async () => {
    const id = await aGuest();
    expect((await signOut("tok_guest")).status).toBe(200);
    expect((await signOut("tok_guest")).status).toBe(200);
    expect(db.state.deletedUsers).toEqual([id]);
  });

  it("says so when the deletion stops part way, the account still there", async () => {
    const id = await aGuest();
    db.state.fail.push({ table: "storage:audio", op: "remove", error: { code: "XX000", message: "storage down" } });
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await signOut("tok_guest");
    expect(res.status).toBe(502);
    expect((await res.json()).error).toBe(GUEST_COPY.failed);
    expect(err).toHaveBeenCalled();
    expect(db.state.users.has(id)).toBe(true);
  });
});
