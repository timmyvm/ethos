import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

/*
 * GET /api/active (#431): the founder's page, and only theirs. The gate
 * runs before any table is read; nobody else learns the route exists;
 * and the reads ask for who and when, never a transcript, a file or a
 * score.
 */

type User = { id: string; email?: string; is_anonymous?: boolean; email_confirmed_at?: string | null };
let user: User | null = null;
const reads: { table: string; columns: string }[] = [];
/* The database's founder list (0028), as is_founder_email answers it. */
let dbFounders: string[] = [];
const rpcs: [string, Record<string, unknown>][] = [];
const T1 = "0b5e7a21-6c3d-4f8e-8a1b-2d9c4e6f7a10";
/* The guest login's accounts (docs/guest-login.md), as guest_account_page() lists them. */
let guestIds: string[] = [];
/* What guest_account_page() fails with, or null: PGRST202 is a database before 0041. */
let guestError: { code: string; message: string } | null = null;
const ME = "c0a013e2-0000-4000-8000-000000000000";

const TABLES: Record<string, unknown[]> = {
  testers: [
    { user_id: ME, created_at: "2026-10-29T03:00:00Z", stopped_at: null, carried_from: [] },
    { user_id: T1, created_at: "2026-10-30T03:00:00Z", stopped_at: null, carried_from: [] },
  ],
  reps: [{ user_id: T1, created_at: new Date(Date.now() - 86_400_000).toISOString() }],
  tester_events: [{ user_id: T1, at: new Date().toISOString() }],
  push_subscriptions: [{ user_id: T1, reminder_hour: 18, tz: "Australia/Melbourne", created_at: "2026-11-01T00:00:00Z" }],
  streak_freezes: [],
  // The reminder clock's notes (#430 review): when, which secret, who called.
  rate_limits: [{ subject: "push-tick:PUSH_TICK_SECRET:database", at: new Date(Date.now() - 10 * 60_000).toISOString() }],
};

function query(table: string) {
  const q = {
    select: (columns: string) => {
      reads.push({ table, columns });
      return q;
    },
    in: () => q,
    like: () => q,
    not: () => q,
    gte: () => q,
    or: () => q,
    order: () => q,
    range: () => Promise.resolve({ data: TABLES[table] ?? [], error: null }),
  };
  return q;
}

vi.mock("@/lib/db", () => ({
  supabaseAdmin: () => ({
    auth: {
      getUser: async () => (user ? { data: { user }, error: null } : { data: { user: null }, error: { status: 401 } }),
    },
    from: (t: string) => query(t),
    rpc: async (fn: string, args: Record<string, unknown>) => {
      rpcs.push([fn, args]);
      if (fn === "is_founder_email") return { data: dbFounders.includes(String(args.addr)), error: null };
      if (fn === "guest_account_page") {
        if (guestError) return { data: null, error: guestError };
        return { data: guestIds.map((id) => ({ id, created_at: "2026-10-31T03:00:00Z" })), error: null };
      }
      return { data: null, error: { message: "no such function" } };
    },
  }),
}));

const { GET } = await import("@/app/api/active/route");

function get(token: string | null = "t") {
  const req = new Request("http://test.local/api/active", {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
  return GET(req as unknown as NextRequest);
}

beforeEach(() => {
  user = null;
  reads.length = 0;
  rpcs.length = 0;
  dbFounders = [];
  guestError = null;
  process.env.ADMIN_EMAILS = "timothy@example.com";
});

describe("GET /api/active", () => {
  it("asks for a session, and reads nothing without one", async () => {
    expect((await get(null)).status).toBe(401);
    expect((await get("bad")).status).toBe(401);
    expect(reads).toEqual([]);
  });

  it("answers anyone but the founder as if there were no such route, and reads nothing", async () => {
    user = { id: T1, email: "friend@example.com", email_confirmed_at: "2026-10-30T00:00:00Z" };
    expect((await get()).status).toBe(404);
    user = { id: ME, email: "timothy@example.com", email_confirmed_at: null };
    expect((await get()).status).toBe(404);
    user = { id: ME, is_anonymous: true, email_confirmed_at: null };
    expect((await get()).status).toBe(404);
    expect(reads).toEqual([]);
  });

  it("lets nobody in while ADMIN_EMAILS is unset", async () => {
    delete process.env.ADMIN_EMAILS;
    user = { id: ME, email: "timothy@example.com", email_confirmed_at: "2026-10-01T00:00:00Z" };
    expect((await get()).status).toBe(404);
    expect(reads).toEqual([]);
  });

  it("lets in a confirmed email on the database's founder list, with no ADMIN_EMAILS (0028)", async () => {
    delete process.env.ADMIN_EMAILS;
    dbFounders = ["timothy@example.com"];
    user = { id: ME, email: "Timothy@Example.com", email_confirmed_at: "2026-10-01T00:00:00Z" };
    expect((await get()).status).toBe(200);
    // The gate's one question, then, once in, the guest accounts the counts leave out.
    expect(rpcs).toEqual([
      ["is_founder_email", { addr: "timothy@example.com" }],
      ["guest_account_page", {}],
    ]);
  });

  it("never asks the database for an anonymous or unconfirmed account, and a listed stranger stays out", async () => {
    delete process.env.ADMIN_EMAILS;
    dbFounders = ["timothy@example.com"];
    user = { id: ME, email: "timothy@example.com", email_confirmed_at: null };
    expect((await get()).status).toBe(404);
    user = { id: ME, is_anonymous: true, email_confirmed_at: null };
    expect((await get()).status).toBe(404);
    expect(rpcs).toEqual([]);
    user = { id: T1, email: "friend@example.com", email_confirmed_at: "2026-10-30T00:00:00Z" };
    expect((await get()).status).toBe(404);
    expect(reads).toEqual([]);
  });

  it("gives the founder the aggregate, uncached", async () => {
    user = { id: ME, email: "Timothy@Example.com", email_confirmed_at: "2026-10-01T00:00:00Z" };
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const { view } = (await res.json()) as {
      view: { rows: { label: string; reminder: number | null; days: string[] }[]; totals: unknown[] };
    };
    expect(view.rows.map((r) => r.label)).toEqual(["Tester 1", "You"]);
    expect(view.rows[0].reminder).toBe(18);
    expect(view.rows[0].days[13]).toBe("opened");
    expect(view.totals).toHaveLength(14);
  });

  it("leaves the guest login's accounts out of the testers and the north star", async () => {
    user = { id: ME, email: "Timothy@Example.com", email_confirmed_at: "2026-10-01T00:00:00Z" };
    const G = "0e5b1d3c-4a2f-4c6e-9b8a-7d1e2f3a4b01";
    const before = (await (await get()).json()) as { star: { started: number }[] };
    const startedBefore = before.star.reduce((n, w) => n + w.started, 0);
    TABLES.testers.push({ user_id: G, created_at: "2026-10-31T03:00:00Z", stopped_at: null, carried_from: [] });
    TABLES.reps.push({ user_id: G, created_at: new Date(Date.now() - 3 * 86_400_000).toISOString() });
    guestIds = [G];
    try {
      const { view, star } = (await (await get()).json()) as {
        view: { rows: { label: string }[] };
        star: { started: number }[];
      };
      expect(view.rows.map((r) => r.label)).toEqual(["Tester 1", "You"]);
      expect(star.reduce((n, w) => n + w.started, 0)).toBe(startedBefore);
    } finally {
      TABLES.testers.pop();
      TABLES.reps.pop();
      guestIds = [];
    }
  });

  it("says the guest accounts were left out, and says so when their list did not load", async () => {
    user = { id: ME, email: "Timothy@Example.com", email_confirmed_at: "2026-10-01T00:00:00Z" };
    expect(((await (await get()).json()) as { guests: string }).guests).toBe("left-out");
    // A database before 0041 holds no guest account to leave out.
    guestError = { code: "PGRST202", message: "Could not find the function" };
    expect(((await (await get()).json()) as { guests: string }).guests).toBe("left-out");
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    guestError = { code: "57014", message: "statement timeout" };
    const res = await get();
    expect(res.status).toBe(200);
    expect(((await res.json()) as { guests: string }).guests).toBe("unread");
    err.mockRestore();
  });

  it("shows whether the reminder clock is ticking, and which secret it carries", async () => {
    user = { id: ME, email: "timothy@example.com", email_confirmed_at: "2026-10-01T00:00:00Z" };
    const { clock } = (await (await get()).json()) as {
      clock: { alive: boolean; sources: { secret: string; caller: string; hours: number }[] };
    };
    expect(clock.alive).toBe(true);
    expect(clock.sources).toEqual([expect.objectContaining({ secret: "PUSH_TICK_SECRET", caller: "database", hours: 1 })]);
  });

  it("reads who and when, and each take's numbers, never a transcript, a file, a name or an address", async () => {
    user = { id: ME, email: "timothy@example.com", email_confirmed_at: "2026-10-01T00:00:00Z" };
    await get();
    expect(reads.map((r) => r.table).sort()).toEqual(
      ["push_subscriptions", "rate_limits", "reps", "reps", "streak_freezes", "take_log", "tester_events", "testers"].sort()
    );
    for (const r of reads) {
      /* The take log (#546) holds no one: no user id, client id, words or address in its columns. */
      if (r.table === "take_log") {
        expect(r.columns).not.toMatch(/\*|user_id|client_id|transcript|audio_path|email|ip\b|address/);
        continue;
      }
      /* The takes carry their numbers for the outcome classes (#540), exactly these, and only the anchors of the dimensions. */
      /* The north star's read (#550): who and when, nothing else. */
      if (r.table === "reps" && r.columns === "user_id, created_at") continue;
      if (r.table === "reps") {
        expect(r.columns.split(/,\s*/).sort()).toEqual(
          ["user_id", "created_at", "ethos_index", "stars", "mode", "duration_s", "filler_count", "fillers", "pauses", "anchors:dimensions->anchors"].sort()
        );
        continue;
      }
      expect(r.columns, r.table).not.toMatch(
        /\*|transcript|audio|ethos_index|stars|dimensions|score|display_name|email|endpoint|p256dh|auth|ip|data|label|screen/
      );
    }
  });
});

/* #430 review: the shell anyone gets says nothing about the page. */
describe("/active's shell", () => {
  it("carries the app's own title, and stays out of search", async () => {
    const { metadata } = await import("@/app/active/layout");
    expect(metadata.title).toBeUndefined();
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});
