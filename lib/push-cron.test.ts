import { ON_TIME_TITLES } from "@/lib/reminder-copy";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

/*
 * GET /api/push/cron against a Supabase stand-in that answers the way
 * PostgREST does: at most 1000 rows a response (max_rows) with no error,
 * and a failed count as { count: null, error } rather than a throw.
 */
type Sub = {
  endpoint: string;
  user_id: string;
  p256dh: string;
  auth: string;
  reminder_hour: number | null;
  tz_offset: number;
  tz?: string | null;
  quiet_from: number;
  quiet_to: number;
  last_sent_on: string | null;
};
let subs: Sub[] = [];
let countError: { message: string } | null = null;
let repsToday = 0;
/** When set, the done-today count is these rows at or after the route's own gte, as PostgREST counts them. */
let repRows: { user_id: string; created_at: string }[] | null = null;
/** Each send's options (TTL, urgency, topic). */
const sendOptions: unknown[] = [];
/** The tick notes the route wrote to rate_limits. */
let notes: { subject: string; at: string }[] = [];
/** The newest takes, newest first, as the body's read gets them. */
let recent: { filler_count: number; duration_s: number; created_at?: string }[] = [];
/** The body's read of the newest takes fails with this, or answers. */
let recentError: { message: string } | null = null;
/** A push service error's statusCode for the next sends, or null. */
let sendFails: number | null = null;
/** How long each send takes, in turns of the event loop; and how many were in flight at once. */
let sendTurns = 0;
let inFlight = 0;
let mostInFlight = 0;
const stamped: string[] = [];
const sent: string[] = [];
const payloads: { title: string; body: string; url: string }[] = [];
/** A title a reminder on time can have. Which of them is the day’s to say (lib/reminder-copy.ts). */
const ONE_OF_HIS = expect.stringMatching(new RegExp(`^(${ON_TIME_TITLES.map((t) => t.replace("?", "\\?")).join("|")})$`));
/** What the account's carried_cue read answers (0034), and whose rows it was asked for. */
let cueRead: { data: { carried_cue: unknown } | null; error: { code?: string; message: string } | null } = { data: null, error: null };
const cueAsked: string[] = [];
/** The token the database's Vault holds (0028), or null for none; and each token it was asked about. */
let vaultToken: string | null = null;
let rpcError: { message: string } | null = null;
const asked: string[] = [];

/* An update's filters, as PostgREST applies them: eq, and the claim's
   `or(last_sent_on.is.null,last_sent_on.neq.<day>)`. */
type Filter = (r: Sub) => boolean;
function orFilter(expr: string): Filter {
  const parts = expr.split(",").map((p) => {
    const [col, op, ...rest] = p.split(".");
    const v = rest.join(".");
    return (r: Sub) => {
      const x = r[col as keyof Sub];
      if (op === "is" && v === "null") return x === null;
      if (op === "neq") return x !== null && String(x) !== v;
      if (op === "eq") return String(x) === v;
      throw new Error(`no ${op}`);
    };
  });
  return (r) => parts.some((f) => f(r));
}

function updateQuery(patch: Partial<Sub>) {
  const filters: Filter[] = [];
  let returning = false;
  const u = {
    eq: (col: keyof Sub, v: unknown) => {
      filters.push((r) => r[col] === v);
      return u;
    },
    or: (expr: string) => {
      filters.push(orFilter(expr));
      return u;
    },
    select: () => {
      returning = true;
      return u;
    },
    then: (ok: (v: unknown) => unknown) => {
      // One statement: the filter and the write together, as a row lock makes them.
      const hit = subs.filter((r) => filters.every((f) => f(r)));
      for (const r of hit) {
        Object.assign(r, patch);
        stamped.push(`${r.endpoint}:${patch.last_sent_on}`);
      }
      return Promise.resolve({ data: returning ? hit.map((r) => ({ endpoint: r.endpoint })) : null, error: null }).then(ok);
    },
  };
  return u;
}

function subsQuery() {
  // A read hands back copies, as PostgREST does: a later write to the
  // table does not change a row the loop already holds.
  let rows = subs.map((r) => ({ ...r }));
  let cap = 1000;
  const q = {
    select: () => q,
    not: (col: keyof Sub) => {
      rows = rows.filter((r) => r[col] !== null);
      return q;
    },
    order: (col: keyof Sub, { ascending }: { ascending: boolean }) => {
      rows.sort((a, b) => (String(a[col]) < String(b[col]) ? -1 : 1) * (ascending ? 1 : -1));
      return q;
    },
    gt: (col: keyof Sub, v: string) => {
      rows = rows.filter((r) => String(r[col]) > v);
      return q;
    },
    limit: (n: number) => {
      cap = Math.min(n, 1000);
      return q;
    },
    then: (ok: (v: unknown) => unknown) =>
      Promise.resolve({ data: rows.slice(0, Math.min(cap, 1000)), error: null }).then(ok),
    update: updateQuery,
    delete: () => ({
      eq: async (col: keyof Sub, v: unknown) => {
        subs = subs.filter((r) => r[col] !== v);
        return { error: null };
      },
    }),
  };
  return q;
}

function repsQuery() {
  let head = false;
  let cols = "";
  let user = "";
  let from = "";
  const q = {
    select: (c: string, opts?: { head?: boolean }) => {
      head = !!opts?.head;
      cols = c;
      return q;
    },
    eq: (_c: string, v: string) => {
      user = v;
      return q;
    },
    gte: (_c: string, v: string) => {
      from = v;
      return q;
    },
    order: () => q,
    // The address's reads (#431: every recording, a page at a time, and what
    // the newest measured) find none here, so the reminder opens Today; the
    // address itself is lib/push-cron-url.test.ts's subject.
    range: () => Promise.resolve({ data: [], error: null }),
    limit: () =>
      Promise.resolve(
        cols.includes("dimensions") ? { data: [], error: null } : recentError ? { data: null, error: recentError } : { data: recent, error: null }
      ),
    then: (ok: (v: unknown) => unknown) =>
      Promise.resolve(
        head
          ? countError
            ? { count: null, error: countError }
            : {
                count: repRows
                  ? repRows.filter((r) => r.user_id === user && Date.parse(r.created_at) >= Date.parse(from)).length
                  : repsToday,
                error: null,
              }
          : { data: [], error: null }
      ).then(ok),
  };
  return q;
}

/* rate_limits, where each tick is noted (#430 review). */
function notesQuery() {
  return {
    insert: async (row: { subject: string; at: string }) => {
      notes.push(row);
      return { error: null };
    },
    delete: () => {
      const d = {
        like: () => d,
        lt: (_c: string, v: string) => {
          notes = notes.filter((n) => n.at >= v);
          return Promise.resolve({ error: null });
        },
      };
      return d;
    },
  };
}

/* The account's row the reminder reads its cue from (0034, the reel's build 3). */
function profilesQuery() {
  let user = "";
  let cols = "";
  const q = {
    select: (c: string) => {
      cols = c;
      return q;
    },
    eq: (_c: string, v: string) => {
      user = v;
      return q;
    },
    maybeSingle: async () => {
      if (cols !== "carried_cue") throw new Error(`profiles read ${cols}`);
      cueAsked.push(user);
      return cueRead;
    },
  };
  return q;
}

/* The introduction's row the reminder reads its pool from (#489): none here. */
function onboardingQuery() {
  const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: null, error: null }) };
  return q;
}

vi.mock("@/lib/db", () => ({
  supabaseAdmin: () => ({
    from: (t: string) =>
      t === "push_subscriptions"
        ? subsQuery()
        : t === "rate_limits"
          ? notesQuery()
          : t === "onboarding"
            ? onboardingQuery()
            : t === "profiles"
              ? profilesQuery()
              : repsQuery(),
    rpc: async (fn: string, args: { token: string }) => {
      if (fn !== "push_tick_ok") return { data: null, error: { message: "no such function" } };
      asked.push(args.token);
      if (rpcError) return { data: null, error: rpcError };
      return { data: vaultToken !== null && args.token === vaultToken, error: null };
    },
  }),
}));

/* Which hour inside the window rings (#529) is lib/send-time.test.ts's
   subject; here the window rings at its first hour, the chosen one, so
   these tests stay about claims, batches and clocks. One test below puts
   the real rule back. */
vi.mock("@/lib/send-time", async (orig) => {
  const real = await orig<typeof import("@/lib/send-time")>();
  return { ...real, sendHour: vi.fn((hours: readonly number[]) => hours[0]) };
});

vi.mock("web-push", () => ({
  default: {
    setVapidDetails: () => {},
    sendNotification: async (s: { endpoint: string }, body: string, options?: unknown) => {
      inFlight++;
      mostInFlight = Math.max(mostInFlight, inFlight);
      try {
        // A real send takes a moment: two ticks at once interleave here.
        await Promise.resolve();
        for (let i = 0; i < sendTurns; i++) await Promise.resolve();
        sendOptions.push(options);
        if (sendFails !== null) throw Object.assign(new Error("push service"), { statusCode: sendFails });
        sent.push(s.endpoint);
        payloads.push(JSON.parse(body));
      } finally {
        inFlight--;
      }
    },
  },
}));

/* The guest login's 7-day sweep (lib/guest-accounts.ts, its own tests): here, only whether a tick runs it. */
const sweep = vi.hoisted(() => ({ calls: 0 }));
vi.mock("@/lib/guest-accounts", () => ({
  sweepGuestAccounts: async () => {
    sweep.calls++;
    return { read: true, swept: 2, failed: 0 };
  },
}));

/* Secrets of the length the sender takes (32 or more, lib/cron-auth.ts). */
const GH = "s".repeat(40);
const DB = "t0k".repeat(12);
process.env.CRON_SECRET = GH;
process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = "pub";
process.env.VAPID_PRIVATE_KEY = "priv";

const { GET } = await import("@/app/api/push/cron/route");

function tick(secret = GH, userAgent = "github-actions push-cron") {
  const req = new Request("http://test.local/api/push/cron", {
    headers: { authorization: `Bearer ${secret}`, "user-agent": userAgent },
  });
  return GET(req as unknown as NextRequest);
}

/** A subscriber whose chosen hour is the current UTC hour (offset 0). */
function due(i: number): Sub {
  return {
    endpoint: `https://web.push.apple.com/${String(i).padStart(5, "0")}`,
    user_id: `u${i}`,
    p256dh: "k",
    auth: "a",
    reminder_hour: new Date().getUTCHours(),
    tz_offset: 0,
    quiet_from: 7,
    quiet_to: 7,
    last_sent_on: null,
  };
}

beforeEach(() => {
  subs = [];
  countError = null;
  repsToday = 0;
  repRows = null;
  sendOptions.length = 0;
  notes = [];
  recent = [];
  recentError = null;
  sendFails = null;
  sendTurns = 0;
  inFlight = 0;
  mostInFlight = 0;
  stamped.length = 0;
  sent.length = 0;
  payloads.length = 0;
  delete process.env.PUSH_TICK_SECRET;
  vaultToken = null;
  rpcError = null;
  asked.length = 0;
  cueRead = { data: null, error: null };
  cueAsked.length = 0;
  sweep.calls = 0;
});

describe("the guest login's sweep on the tick", () => {
  it("runs on every authorised tick, and the answer says what it swept", async () => {
    const res = await tick();
    expect(res.status).toBe(200);
    expect(sweep.calls).toBe(1);
    expect((await res.json()).guests).toEqual({ swept: 2, failed: 0 });
  });

  it("runs on a deployment without the push keys, which sends no reminder", async () => {
    const keys = { pub: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, priv: process.env.VAPID_PRIVATE_KEY };
    delete process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    delete process.env.VAPID_PRIVATE_KEY;
    try {
      subs = [due(1)];
      const res = await tick();
      expect(res.status).toBe(503);
      expect(sweep.calls).toBe(1);
      expect(await res.json()).toEqual({ error: "VAPID keys aren’t configured.", guests: { swept: 2, failed: 0 } });
      expect(sent).toEqual([]);
    } finally {
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = keys.pub;
      process.env.VAPID_PRIVATE_KEY = keys.priv;
    }
  });

  it("never runs for a caller without the secret", async () => {
    expect((await tick("x".repeat(40))).status).toBe(401);
    expect(sweep.calls).toBe(0);
  });
});

describe("the reminder cron", () => {
  it("sends to a subscriber whose day is still open", async () => {
    subs = [due(1)];
    const body = await (await tick()).json();
    expect(body.sent).toBe(1);
  });

  it("waits inside the window for the hour the rule picks (#529)", async () => {
    const { sendHour } = await import("@/lib/send-time");
    /* A fixed noon (#813): from 23:00 UTC the window is that hour alone
       (it never runs past midnight), so its last hour is its first and
       rings at once. The rule's pick is put back however this ends: left
       on the last hour, it held every later test in the file. */
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date(Date.UTC(2026, 10, 16, 12, 5)));
      vi.mocked(sendHour).mockImplementation((hours) => hours[hours.length - 1]);
      subs = [due(1)];
      expect((await (await tick()).json()).sent).toBe(0);
      // An hour the rule picks now rings now.
      vi.mocked(sendHour).mockImplementation((hours) => hours[0]);
      expect((await (await tick()).json()).sent).toBe(1);
    } finally {
      vi.mocked(sendHour).mockImplementation((hours) => hours[0]);
      vi.useRealTimers();
    }
  });

  it("does not ring when the done-today check fails (#143)", async () => {
    subs = [due(1)];
    countError = { message: "statement timeout" };
    const body = await (await tick()).json();
    expect(body.sent).toBe(0);
    expect(sent).toEqual([]);
    expect(stamped).toEqual([]);
  });

  it("sends sixteen at a time, each person once (scale audit DB-4)", async () => {
    // One at a time, a minute served about 240 and pg_net gave up at 30 s.
    subs = Array.from({ length: 40 }, (_, i) => due(i));
    sendTurns = 20;
    const body = await (await tick()).json();
    expect(body.sent).toBe(40);
    expect(new Set(sent).size).toBe(40);
    expect(mostInFlight).toBe(16);
    // Each day claimed once, so no lane rang anyone twice.
    expect(stamped).toHaveLength(40);
  });

  it("reaches every subscriber, past the 1000 rows one read returns", async () => {
    subs = Array.from({ length: 1500 }, (_, i) => due(i));
    const body = await (await tick()).json();
    expect(body.sent).toBe(1500);
  });

  it("rings at the chosen hour after a daylight-saving change, from the stored zone", async () => {
    vi.useFakeTimers();
    try {
      // Armed in New York in October (EDT, offset 240), hour 18, and not
      // opened since. On 2 Nov (EST) 22:00 UTC is 17:00 there, 23:00 is 18:00.
      subs = [{ ...due(1), reminder_hour: 18, tz_offset: 240, tz: "America/New_York" }];
      vi.setSystemTime(new Date(Date.UTC(2026, 10, 2, 22, 5)));
      expect((await (await tick()).json()).sent).toBe(0);
      vi.setSystemTime(new Date(Date.UTC(2026, 10, 2, 23, 5)));
      expect((await (await tick()).json()).sent).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps the stored offset for a row that never sent its zone", async () => {
    vi.useFakeTimers();
    try {
      subs = [{ ...due(1), reminder_hour: 18, tz_offset: 240, tz: null }];
      vi.setSystemTime(new Date(Date.UTC(2026, 10, 2, 22, 5)));
      expect((await (await tick()).json()).sent).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("the reminder cron, #430", () => {
  it("claims the day before sending, so two ticks at once ring once", async () => {
    subs = [due(1), due(2)];
    const [a, b] = await Promise.all([tick(), tick()]);
    const [ja, jb] = [await a.json(), await b.json()];
    expect(ja.sent + jb.sent).toBe(2);
    expect(ja.taken + jb.taken).toBe(2);
    expect([...sent].sort()).toEqual([due(1).endpoint, due(2).endpoint]);
  });

  it("does not ring again later the same day once a tick sent", async () => {
    subs = [due(1)];
    expect((await (await tick()).json()).sent).toBe(1);
    const again = await (await tick()).json();
    expect(again.sent).toBe(0);
    expect(again.due).toBe(0);
  });

  it("hands the day back when the push service fails, so a later tick retries", async () => {
    subs = [due(1)];
    sendFails = 500;
    const first = await (await tick()).json();
    expect(first).toMatchObject({ due: 1, sent: 0, failed: 1 });
    expect(subs[0].last_sent_on).toBeNull();
    sendFails = null;
    expect((await (await tick()).json()).sent).toBe(1);
  });

  it("drops a revoked endpoint instead of retrying it", async () => {
    subs = [due(1)];
    sendFails = 410;
    const body = await (await tick()).json();
    expect(body).toMatchObject({ sent: 0, dropped: 1 });
    expect(subs).toEqual([]);
  });

  it("says why nothing went: due, already practised, check failed", async () => {
    /* A fixed noon: from 23:00 UTC the next hour wraps to 0, which is
       earlier the same day and so due, and the second row counted too. */
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date(Date.UTC(2026, 10, 16, 12, 5)));
      subs = [due(1), { ...due(2), reminder_hour: (new Date().getUTCHours() + 1) % 24 }];
      repsToday = 1;
      const done = await (await tick()).json();
      expect(done).toMatchObject({ ok: true, subs: 2, due: 1, done: 1, sent: 0 });
      repsToday = 0;
      countError = { message: "statement timeout" };
      const unsure = await (await tick()).json();
      expect(unsure).toMatchObject({ due: 1, unsure: 1, sent: 0 });
    } finally {
      vi.useRealTimers();
    }
  });

  it("accepts the database's own secret beside GitHub's, and nothing else", async () => {
    subs = [due(1)];
    expect((await tick(DB)).status).toBe(401);
    process.env.PUSH_TICK_SECRET = DB;
    expect((await tick(DB)).status).toBe(200);
    expect((await tick(GH)).status).toBe(200);
    expect((await tick("wrong")).status).toBe(401);
  });

  it("takes the secret the database holds, with no hosting setting (0028)", async () => {
    subs = [due(1)];
    vaultToken = DB;
    const res = await tick(DB, "pg_net push-tick");
    expect(res.status).toBe(200);
    expect((await res.json()).sent).toBe(1);
    expect(notes.map((n) => n.subject)).toEqual(["push-tick:PUSH_TICK_SECRET:database"]);
    // GitHub's secret matches on the server and never reaches the database.
    asked.length = 0;
    expect((await tick(GH)).status).toBe(200);
    expect(asked).toEqual([]);
  });

  it("refuses what the database refuses, and refuses when the database cannot answer", async () => {
    subs = [due(1)];
    vaultToken = DB;
    expect((await tick("x".repeat(40))).status).toBe(401);
    rpcError = { message: "function public.push_tick_ok does not exist" };
    expect((await tick(DB)).status).toBe(401);
    // A token too short to be the secret is never sent to the database.
    rpcError = null;
    asked.length = 0;
    expect((await tick("short")).status).toBe(401);
    expect(asked).toEqual([]);
    expect(sent).toEqual([]);
  });

  it("refuses a secret under 32 characters, so a weak one fails closed", async () => {
    subs = [due(1)];
    process.env.PUSH_TICK_SECRET = "short-but-set";
    expect((await tick("short-but-set")).status).toBe(401);
    expect(sent).toEqual([]);
  });

  it("names the hour they chose and one number from their last take", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      // 18:01 in Melbourne on 9 Nov (AEDT, UTC+11).
      vi.setSystemTime(new Date(Date.UTC(2026, 10, 9, 7, 1)));
      subs = [{ ...due(1), reminder_hour: 18, tz: "Australia/Melbourne", quiet_from: 22, quiet_to: 7 }];
      recent = [
        { filler_count: 1, duration_s: 8 },
        { filler_count: 4, duration_s: 61.6 },
      ];
      expect((await (await tick()).json()).sent).toBe(1);
      expect(payloads[0]).toEqual({ title: ONE_OF_HIS, body: "Last time: 4 ums and likes in 62 seconds. Fancy 3?", url: "/" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("a late send does not name an hour that has passed", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      // 21:16 in Melbourne on 8 Nov, the tick after 13:27, for a 12 pm pick.
      vi.setSystemTime(new Date("2026-11-08T10:16:26Z"));
      subs = [{ ...due(1), reminder_hour: 12, tz: "Australia/Melbourne", quiet_from: 22, quiet_to: 7 }];
      expect((await (await tick()).json()).sent).toBe(1);
      expect(payloads[0]).toEqual({ title: "Demos saved you a topic", body: "About a minute. Demos does the counting.", url: "/" });
    } finally {
      vi.useRealTimers();
    }
  });
});

/*
 * The #430 review. The done-today check's midnight on the days the clocks
 * change, through the real route with a reps table that honours the
 * route's own gte(created_at, dayStart); the push's lifetime at the push
 * service; and the note each tick leaves for /active.
 */
describe("the reminder cron, #430 review", () => {
  async function at(iso: string) {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(iso));
    try {
      return await (await tick()).json();
    } finally {
      vi.useRealTimers();
    }
  }
  const six = (tz: string): Sub => ({ ...due(1), user_id: "u1", reminder_hour: 18, tz, quiet_from: 22, quiet_to: 7 });

  it("an ordinary Melbourne day: practised at 00:30, the 6 pm reminder stays silent", async () => {
    subs = [six("Australia/Melbourne")];
    repRows = [{ user_id: "u1", created_at: "2026-11-08T13:30:00.000Z" }]; // 9 Nov 00:30 AEDT
    expect(await at("2026-11-09T07:01:00Z")).toMatchObject({ due: 1, done: 1, sent: 0 });
  });

  it("Melbourne, Sun 5 Apr 2026: practised at 00:30 AEDT, no ring at 18:01 AEST", async () => {
    subs = [six("Australia/Melbourne")];
    repRows = [{ user_id: "u1", created_at: "2026-04-04T13:30:00.000Z" }];
    expect(await at("2026-04-05T08:01:00Z")).toMatchObject({ due: 1, done: 1, sent: 0 });
  });

  it("New York, Sun 1 Nov 2026: practised at 00:30 EDT, no ring at 18:01 EST", async () => {
    subs = [six("America/New_York")];
    repRows = [{ user_id: "u1", created_at: "2026-11-01T04:30:00.000Z" }];
    expect(await at("2026-11-01T23:01:00Z")).toMatchObject({ due: 1, done: 1, sent: 0 });
  });

  it("Melbourne, Sun 4 Oct 2026: last practised 23:30 AEST the night before, it rings at 18:01 AEDT", async () => {
    subs = [six("Australia/Melbourne")];
    repRows = [{ user_id: "u1", created_at: "2026-10-03T13:30:00.000Z" }];
    expect(await at("2026-10-04T07:01:00Z")).toMatchObject({ due: 1, done: 0, sent: 1 });
  });

  it("a push lives until quiet hours begin, at normal urgency, under one topic", async () => {
    subs = [six("Australia/Melbourne")];
    expect((await at("2026-11-09T07:01:00Z")).sent).toBe(1); // 18:01 AEDT
    expect(sendOptions).toEqual([{ TTL: (22 * 60 - (18 * 60 + 1)) * 60, urgency: "normal", topic: "ethos-daily", timeout: 8000 }]);
  });

  it("a late push lives at least a minute", async () => {
    subs = [six("Australia/Melbourne")];
    expect((await at("2026-11-09T10:59:30Z")).sent).toBe(1); // 21:59:30 AEDT
    expect(sendOptions).toEqual([expect.objectContaining({ TTL: 60 })]);
  });

  it("notes each tick it lets in, with the secret and the caller, and nothing it refuses", async () => {
    process.env.PUSH_TICK_SECRET = DB;
    await tick(DB, "pg_net push-tick");
    await tick(GH, "github-actions push-cron");
    await tick("wrong", "github-actions push-cron");
    expect(notes.map((n) => n.subject)).toEqual(["push-tick:PUSH_TICK_SECRET:database", "push-tick:CRON_SECRET:github"]);
  });

  it("sweeps notes older than two days", async () => {
    notes = [{ subject: "push-tick:CRON_SECRET:github", at: new Date(Date.now() - 49 * 3_600_000).toISOString() }];
    await tick();
    expect(notes).toHaveLength(1);
    expect(Date.now() - Date.parse(notes[0].at)).toBeLessThan(60_000);
  });
});

/*
 * The reel's build 3 (26 Nov): the body is the cue today's warm-up
 * rehearses, read from the account (profiles.carried_cue, 0034) through
 * the warm-up's own rule (lib/carried-cue.ts warmsUp), on the
 * subscriber's calendar. Anything else keeps the last take's line, and the
 * title never changes.
 */
describe("the reminder cron, the carried cue", () => {
  // 18:01 in Melbourne on Mon 9 Nov 2026 (AEDT, UTC+11): today is 2026-11-09 there, 07:01 UTC.
  const AT = new Date(Date.UTC(2026, 10, 9, 7, 1));
  const six = (): Sub => ({ ...due(1), reminder_hour: 18, tz: "Australia/Melbourne", quiet_from: 22, quiet_to: 7 });
  const state = (cue: Record<string, unknown> | null) => ({
    carried_cue: { v: 1, cue, aside: [], at: "2026-11-08T08:00:00.000Z" },
  });
  const like = (over: Record<string, unknown> = {}) => ({
    kind: "filler",
    word: "like",
    from: 9,
    last: 9,
    givenOn: "2026-11-08",
    answeredOn: null,
    tries: 0,
    line: { text: "The best part ‖ was the people.", at: 12.4 },
    ...over,
  });
  async function ring(takes?: typeof recent) {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(AT);
    try {
      subs = [six()];
      // The take that set the cue, a minute before the cue was written (`at`).
      recent = takes ?? [{ filler_count: 4, duration_s: 61.6, created_at: "2026-11-08T07:59:00.000Z" }];
      return await (await tick()).json();
    } finally {
      vi.useRealTimers();
    }
  }
  const TODAY_BODY = "Last time: 4 ums and likes in 62 seconds. Fancy 3?";

  it("a cue carried in from yesterday is the body, the warm-up's two lines word for word", async () => {
    cueRead = { data: state(like()), error: null };
    expect((await ring()).sent).toBe(1);
    expect(payloads[0]).toEqual({ title: ONE_OF_HIS, body: "Last time, “like” 9 times. Pause where the “like” was.", url: "/" });
    // The subscriber's own row, and only once the day is claimed.
    expect(cueAsked).toEqual(["u1"]);
  });

  it("says the newest number a carried cue was measured at", async () => {
    cueRead = { data: state(like({ kind: "fast", word: null, from: 190, last: 184, answeredOn: "2026-11-07", tries: 1, line: null })), error: null };
    await ring();
    expect(payloads[0].body).toBe("Last time, 184 words a minute. Pause at every full stop.");
  });

  it("a cue given today keeps today's body: the warm-up answers it tomorrow", async () => {
    cueRead = { data: state(like({ givenOn: "2026-11-09" })), error: null };
    await ring();
    expect(payloads[0]).toEqual({ title: ONE_OF_HIS, body: TODAY_BODY, url: "/" });
  });

  it("a cue already answered today keeps today's body", async () => {
    cueRead = { data: state(like({ givenOn: "2026-11-07", answeredOn: "2026-11-09" })), error: null };
    await ring();
    expect(payloads[0].body).toBe(TODAY_BODY);
  });

  it("no cue, no row, or a row that does not parse keeps today's body", async () => {
    for (const data of [state(null), null, { carried_cue: null }, { carried_cue: { v: 2, cue: like() } }, { carried_cue: "like" }]) {
      cueRead = { data: data as never, error: null };
      payloads.length = 0;
      await ring();
      expect(payloads[0].body).toBe(TODAY_BODY);
    }
  });

  it("a database without 0034's column (42703) keeps today's body and still sends", async () => {
    cueRead = { data: null, error: { code: "42703", message: "column profiles.carried_cue does not exist" } };
    const body = await ring();
    expect(body).toMatchObject({ sent: 1, failed: 0 });
    expect(payloads[0]).toEqual({ title: ONE_OF_HIS, body: TODAY_BODY, url: "/" });
  });

  it("a cue read that fails keeps today's body and still sends", async () => {
    cueRead = { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
    const body = await ring();
    expect(body).toMatchObject({ sent: 1, failed: 0 });
    expect(payloads[0].body).toBe(TODAY_BODY);
  });

  it("a cue too long for a push keeps today's body", async () => {
    cueRead = { data: state(like({ kind: "repeat", word: "z".repeat(40), from: 12, last: 12, line: null })), error: null };
    await ring();
    expect(payloads[0].body).toBe(TODAY_BODY);
  });

  it("a late send keeps the late title over the cue's body", async () => {
    cueRead = { data: state(like()), error: null };
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(Date.UTC(2026, 10, 9, 10, 16))); // 21:16 there
    try {
      subs = [six()];
      recent = [{ filler_count: 4, duration_s: 61.6, created_at: "2026-11-08T07:59:00.000Z" }];
      expect((await (await tick()).json()).sent).toBe(1);
    } finally {
      vi.useRealTimers();
    }
    expect(payloads[0]).toEqual({ title: "Demos saved you a topic", body: "Last time, “like” 9 times. Pause where the “like” was.", url: "/" });
  });

  it("reads 'today' on the subscriber's calendar, not the server's (lib/push.ts localDayKey)", async () => {
    // 07:01 on Mon 9 Nov in Melbourne is 20:01 on Sun 8 Nov in UTC: a cue
    // given on the 8th is yesterday's there, so the morning reminder says it.
    cueRead = { data: state(like({ givenOn: "2026-11-08" })), error: null };
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(Date.UTC(2026, 10, 8, 20, 1)));
    try {
      subs = [{ ...six(), reminder_hour: 7, quiet_from: 23, quiet_to: 5 }];
      recent = [{ filler_count: 4, duration_s: 61.6, created_at: "2026-11-08T07:59:00.000Z" }];
      expect((await (await tick()).json()).sent).toBe(1);
    } finally {
      vi.useRealTimers();
    }
    expect(payloads[0]).toEqual({ title: ONE_OF_HIS, body: "Last time, “like” 9 times. Pause where the “like” was.", url: "/" });
  });

  /*
   * The cue's number is the number of the take that set or answered it,
   * and `at` is when that take landed: the only writer is the take's own
   * results (lib/carried-cue.ts carryCue). A take after it never touches
   * the cue (a second take that day, One more, a lesson, a game, the
   * boss), so "Last time" would quote an older take than the last one.
   * Then the body is the newest take's own line (the psych review, 26 Nov).
   */
  it("a take after the one that set the cue keeps today's body: its number is no longer the last time", async () => {
    cueRead = { data: state(like({ kind: "filler", word: "um", from: 5, last: 5 })), error: null };
    // 18:00 the cue's take, "um" 5 times; 18:05 One more, "um" once: the cue stays as it was.
    await ring([
      { filler_count: 1, duration_s: 40, created_at: "2026-11-08T08:05:00.000Z" },
      { filler_count: 5, duration_s: 61.6, created_at: "2026-11-08T07:59:00.000Z" },
    ]);
    expect(payloads[0]).toEqual({ title: ONE_OF_HIS, body: "Last time: 1 um or like in 40 seconds. Fancy none?", url: "/" });
  });

  it("a lesson, game or boss take on a later day keeps today's body too", async () => {
    cueRead = {
      data: { carried_cue: { v: 1, cue: like({ givenOn: "2026-11-07" }), aside: [], at: "2026-11-07T08:00:00.000Z" } },
      error: null,
    };
    await ring([
      { filler_count: 2, duration_s: 70, created_at: "2026-11-08T09:30:00.000Z" },
      { filler_count: 9, duration_s: 61.6, created_at: "2026-11-07T07:59:00.000Z" },
    ]);
    expect(payloads[0].body).toBe("Last time: 2 ums and likes in 70 seconds. Fancy 1?");
  });

  it("a short take after the cue's take still counts as newer: the cue is not said", async () => {
    cueRead = { data: state(like()), error: null };
    await ring([
      { filler_count: 0, duration_s: 9, created_at: "2026-11-08T08:03:00.000Z" },
      { filler_count: 4, duration_s: 61.6, created_at: "2026-11-08T07:59:00.000Z" },
    ]);
    expect(payloads[0].body).toBe(TODAY_BODY);
  });

  it("no take left to have said it (recordings deleted), or a takes read that fails, is no cue", async () => {
    cueRead = { data: state(like()), error: null };
    await ring([]);
    expect(payloads[0].body).toBe("About a minute. Demos does the counting.");
    payloads.length = 0;
    recentError = { message: "canceling statement due to statement timeout" };
    expect((await ring()).sent).toBe(1);
    expect(payloads[0].body).toBe("About a minute. Demos does the counting.");
  });

  it("a take whose time cannot be read is not proof the cue is the newest", async () => {
    cueRead = { data: state(like()), error: null };
    await ring([{ filler_count: 4, duration_s: 61.6 }]);
    expect(payloads[0].body).toBe(TODAY_BODY);
  });

  it("never reads the cue on a day already practised", async () => {
    cueRead = { data: state(like()), error: null };
    repsToday = 1;
    expect(await ring()).toMatchObject({ done: 1, sent: 0 });
    expect(cueAsked).toEqual([]);
  });
});
