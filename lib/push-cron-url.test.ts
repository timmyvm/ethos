import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import type { RepRow } from "./client-data";
import { substance } from "./metrics";
import { substanceColumns } from "./rep-substance";

/*
 * The reminder opens the recording the record on Today would start, ready to go
 * (#431): the next practice of the skill they are on. It used to send bare /rep, a
 * rotation of its own, so every reminder opened something else and filed it there.
 */

const words = (distinct: number) =>
  Array.from({ length: 150 }, (_, i) => `word${i % distinct}`).join(" ");

let nextId = 0;
/** A stored recording: 0037's columns filled from its words, and filed under a lesson's practice. */
const stored = (at: Date, lesson_id: string | null = "lesson:the-landing:1"): Partial<RepRow> => ({
  id: `r${++nextId}`,
  lesson_id,
  ...substanceColumns(substance(words(90)))!,
  created_at: at.toISOString(),
  duration_s: 60,
  transcript: words(90),
  wpm: 145,
  filler_count: 2,
  fillers: [
    { word: "um", t: 3 },
    { word: "like", t: 9 },
  ],
  pauses: [{ t: 2, len: 1.2, kind: "pre" }],
  dimensions: { tier1: { repairs: 80 }, anchors: {}, tier2: null } as unknown as RepRow["dimensions"],
});

let history: Partial<RepRow>[] = [];
let historyError: { message: string } | null = null;
/** Which read fails: every one, or only the one of what the newest recordings measured. */
let historyFails: "all" | "measured" = "all";
/** The table has 0037's columns; false answers a select naming one with 42703, as production before it. */
let has0037 = true;
/** Every select the read of what the newest recordings measured made, in order; and the read of every one of them. */
let practiceSelects: string[] = [];
let filedSelects: string[] = [];
/** The server's own max_rows: a page is never longer than this. */
let maxRows = 1000;
/** The ids a transcript read asked for. */
let transcriptReads: string[][] = [];
const payloads: { url: string; body: string }[] = [];

function subsQuery() {
  const now = new Date();
  const row = {
    endpoint: "https://web.push.apple.com/1",
    user_id: "u1",
    p256dh: "k",
    auth: "a",
    reminder_hour: now.getUTCHours(),
    tz_offset: 0,
    quiet_from: 7,
    quiet_to: 7,
    last_sent_on: null,
  };
  const q = {
    select: () => q,
    not: () => q,
    order: () => q,
    gt: () => q,
    limit: () => q,
    then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: [row], error: null }).then(ok),
    // The day's claim (#430): update, eq, or, select, answered with the row.
    update: () => {
      const u = {
        eq: () => u,
        or: () => u,
        select: () => u,
        then: (ok: (v: unknown) => unknown) =>
          Promise.resolve({ data: [{ endpoint: row.endpoint }], error: null }).then(ok),
      };
      return u;
    },
    delete: () => ({ eq: async () => ({ error: null }) }),
  };
  return q;
}

/** Only the columns asked for, as PostgREST answers. */
const pick = (r: Partial<RepRow>, cols: string) =>
  Object.fromEntries(
    cols
      .split(",")
      .map((c) => c.trim())
      .filter((c) => c in r)
      .map((c) => [c, (r as Record<string, unknown>)[c]])
  );

function repsQuery() {
  let head = false;
  let cols = "";
  let ascending = true;
  const late = () => !has0037 && /\b(scorable|word_count|distinct_words)\b/.test(cols);
  const q = {
    select: (c: string, opts?: { head?: boolean }) => {
      head = !!opts?.head;
      cols = c;
      return q;
    },
    eq: () => q,
    gte: () => q,
    order: (_c: string, o: { ascending: boolean }) => {
      ascending = o.ascending;
      return q;
    },
    /* Every recording, a page at a time (lib/life.ts reads them all). */
    range: (from: number, to: number) => {
      filedSelects.push(cols);
      if (late()) return Promise.resolve({ data: null, error: { code: "42703", message: "column reps.scorable does not exist" } });
      if (historyError && historyFails === "all") return Promise.resolve({ data: null, error: historyError });
      const rows = ascending ? history : [...history].reverse();
      return Promise.resolve({ data: rows.slice(from, Math.min(to + 1, from + maxRows)).map((r) => pick(r, cols)), error: null });
    },
    /* What the newest ones measured (#431): it names the dimensions; the last take's read does not. */
    limit: () => {
      if (!cols.includes("dimensions")) return Promise.resolve({ data: history.map((r) => ({ created_at: r.created_at })), error: null });
      practiceSelects.push(cols);
      if (late()) {
        return Promise.resolve({ data: null, error: { code: "42703", message: "column reps.scorable does not exist" } });
      }
      if (historyError) return Promise.resolve({ data: null, error: historyError });
      return Promise.resolve({ data: [...history].reverse().map((r) => pick(r, cols)), error: null });
    },
    /* A row 0037 has not filled: its transcript, read on its own. */
    in: (_c: string, ids: string[]) => {
      transcriptReads.push(ids);
      return Promise.resolve({ data: history.filter((r) => ids.includes(r.id!)).map((r) => pick(r, cols)), error: null });
    },
    then: (ok: (v: unknown) => unknown) =>
      Promise.resolve(head ? { count: 0, error: null } : { data: [], error: null }).then(ok),
  };
  return q;
}

/* The account's introduction row (#489): what the reminder reads the pool and the first skill from. */
let answers: { data: { age_band: string | null; context: string | null; pains?: unknown } | null; error: { message: string } | null } = {
  data: { age_band: "18_24", context: null },
  error: null,
};
function onboardingQuery() {
  const q = {
    select: () => q,
    eq: () => q,
    maybeSingle: async () => answers,
  };
  return q;
}

/* The account's carried cue (0034): none here; the body is lib/push-cron.test.ts's subject. */
function noCueQuery() {
  const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: null, error: null }) };
  return q;
}

vi.mock("@/lib/db", () => ({
  supabaseAdmin: () => ({
    from: (t: string) =>
      t === "push_subscriptions"
        ? subsQuery()
        : t === "onboarding"
          ? onboardingQuery()
          : t === "profiles"
            ? noCueQuery()
            : repsQuery(),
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
    sendNotification: async (_s: unknown, body: string) => {
      const p = JSON.parse(body) as { url: string };
      payloads.push({ url: p.url, body });
    },
  },
}));

/* A secret of the length the sender takes (32 or more, lib/cron-auth.ts). */
const SECRET = "s".repeat(40);
process.env.CRON_SECRET = SECRET;
process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = "pub";
process.env.VAPID_PRIVATE_KEY = "priv";

const { GET } = await import("@/app/api/push/cron/route");
const { todayHref, todayHrefOn } = await import("@/lib/home");
const { weakestOf } = await import("@/lib/kept-grooves");
const { focusOf } = await import("@/lib/next-practice");
const { poolFor } = await import("@/lib/pool");
const { resolveRepConfig } = await import("@/lib/rep-config");
const { topicById } = await import("@/lib/topics");
const { EMPTY_ANSWERS } = await import("@/lib/answers");

function tick() {
  const req = new Request("http://test.local/api/push/cron", { headers: { authorization: `Bearer ${SECRET}` } });
  return GET(req as unknown as NextRequest);
}

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);
const params = (url: string) => new URL(url, "http://ethos.local").searchParams;
/** What the record on this person's phone would open, from the same rows and the same answers. */
const phone = (given: Partial<typeof EMPTY_ANSWERS> = {}) => {
  const a = { ...EMPTY_ANSWERS, ...given };
  return todayHref(history as RepRow[], new Date(), { pool: poolFor(a), focus: focusOf(a.pains), weakest: weakestOf(history as RepRow[]) });
};

beforeEach(() => {
  history = [];
  historyError = null;
  historyFails = "all";
  has0037 = true;
  practiceSelects = [];
  filedSelects = [];
  transcriptReads = [];
  maxRows = 1000;
  payloads.length = 0;
  answers = { data: { age_band: "18_24", context: null }, error: null };
});

/*
 * The reminder in the person's pool (#489). The third practice of The closed mouth
 * asks about the worst job you've ever done, which is no question for somebody who
 * may be under 18: they are asked for a time they were wrong instead (#492).
 */
describe("the reminder's pool", () => {
  const JOB = ["t10", "t11", "t18"].map((id) => topicById(id)!.prompt);
  /** Everything up to a lesson that asks about a job, and the next one is it. */
  const upToTheJob = () => [stored(daysAgo(3), "lesson:the-cold-open:1"), stored(daysAgo(2), "lesson:closed-mouth:1"), stored(daysAgo(1), "lesson:closed-mouth:2")];
  const asks = (url: string, pool: "all" | "school") => {
    const q = params(url);
    return resolveRepConfig({ lesson: q.get("lesson"), q: q.get("q"), topic: q.get("topic"), pool }).prompt;
  };

  it("never asks somebody under 18 about a job, and opens what their own phone would", async () => {
    history = [...upToTheJob(), stored(daysAgo(0.5), "lesson:closed-mouth:2")];
    answers = { data: { age_band: "u18", context: null }, error: null };
    await tick();
    expect([params(payloads[0].url).get("lesson"), params(payloads[0].url).get("q")]).toEqual(["the-cold-open", "2"]);
    history = [stored(daysAgo(3), "lesson:closed-mouth:1"), stored(daysAgo(1), "lesson:closed-mouth:2")];
    payloads.length = 0;
    await tick();
    expect([params(payloads[0].url).get("lesson"), params(payloads[0].url).get("q")]).toEqual(["closed-mouth", "3"]);
    expect(JOB).not.toContain(asks(payloads[0].url, "school"));
    /* which is what it would have asked a grown-up */
    expect(JOB).toContain(asks(payloads[0].url, "all"));
    expect(payloads[0].url).toBe(phone({ ageBand: "u18" }));
  });

  it("treats no answers, and a read of them that failed, as an age never given: the school pool, on the server and on the phone", async () => {
    /* the last thing they said was the school pool's own topic for that practice, so what is next must not be it */
    history = [stored(daysAgo(3), "lesson:closed-mouth:1"), stored(daysAgo(2), "lesson:closed-mouth:2"), stored(daysAgo(1), "topic:t262")];
    for (const a of [{ data: null, error: null }, { data: { age_band: null, context: null }, error: null }, { data: null, error: { message: "boom" } }]) {
      payloads.length = 0;
      answers = a;
      await tick();
      expect(payloads[0].url).toBe(phone());
      /* asked something else, because in the school pool that practice is what they have just talked about */
      expect(params(payloads[0].url).get("topic")).toBeTruthy();
      expect(JOB).not.toContain(asks(payloads[0].url, "school"));
    }
    payloads.length = 0;
    answers = { data: { age_band: "25_34", context: null }, error: null };
    await tick();
    expect(params(payloads[0].url).get("topic")).toBeNull();
    expect(payloads[0].url).toBe(phone({ ageBand: "25_34" }));
  });
});

describe("the reminder's address", () => {
  it("is what the record on Today would start, ready to go, never bare /rep", async () => {
    history = [stored(daysAgo(3), "lesson:the-landing:1"), stored(daysAgo(2), "lesson:the-landing:2"), stored(daysAgo(1), "topic:t40")];
    await tick();
    expect(payloads).toHaveLength(1);
    expect(Object.fromEntries(params(payloads[0].url))).toEqual({ lesson: "the-landing", q: "3", ready: "1", back: "/" });
    expect(payloads[0].url).toBe(phone({ ageBand: "18_24" }));
  });

  it("starts somebody who has only spoken freely on the skill they said they notice first", async () => {
    history = [stored(daysAgo(1), "topic:t40")];
    for (const pain of ["rushing", "freezing"]) {
      payloads.length = 0;
      answers = { data: { age_band: "18_24", context: null, pains: [pain, "fillers"] }, error: null };
      await tick();
      expect(payloads[0].url).toBe(phone({ ageBand: "18_24", pains: [pain, "fillers"] as never }));
    }
    /* a column that holds anything else is no answer */
    for (const pains of [null, "rushing", [7], {}]) {
      payloads.length = 0;
      answers = { data: { age_band: "18_24", context: null, pains }, error: null };
      await tick();
      expect(params(payloads[0].url).get("lesson")).toBe(params(phone({ ageBand: "18_24" })).get("lesson"));
    }
  });

  it("goes on, after a skill is finished, to the one their newest recording says needs most, as the phone does", async () => {
    const nine = ["the-landing", "inside-or-after", "the-long-one"].flatMap((l) => [1, 2, 3].map((q) => `lesson:${l}:${q}`));
    history = nine.map((id, i) => stored(daysAgo(12 - i), id));
    await tick();
    const next = params(payloads[0].url).get("lesson");
    expect(next).not.toBe("the-landing");
    expect(payloads[0].url).toBe(phone({ ageBand: "18_24" }));
    /* one that was part done before counts for nothing against it: the server has to ask, whatever is part done */
    history = [stored(daysAgo(20), "lesson:the-cold-open:1"), ...history];
    payloads.length = 0;
    await tick();
    expect(payloads[0].url).toBe(phone({ ageBand: "18_24" }));
  });

  it("reads every recording there is, however many pages of them", async () => {
    maxRows = 1000;
    history = Array.from({ length: 2300 }, (_, i) => stored(daysAgo(2300 - i), i % 2 ? "topic:t40" : null));
    history.push(stored(daysAgo(0.6), "lesson:the-landing:1"));
    await tick();
    expect(filedSelects).toHaveLength(3);
    expect(params(payloads[0].url).get("lesson")).toBe("the-landing");
    expect(params(payloads[0].url).get("q")).toBe("2");
  });

  it("opens Today for someone with no recording yet, and when their recordings cannot be read", async () => {
    await tick();
    expect(payloads[0].url).toBe("/");
    payloads.length = 0;
    history = [stored(daysAgo(1))];
    historyError = { message: "boom" };
    await tick();
    expect(payloads[0].url).toBe("/");
    /* not knowing what they measured is not knowing nothing: they stay on what they are on */
    payloads.length = 0;
    historyFails = "measured";
    await tick();
    expect(params(payloads[0].url).get("lesson")).toBe("the-landing");
  });

  it("still rings, opening Today, when the address cannot be worked out", async () => {
    // The day is claimed before the address is read (#430): a row the
    // selector cannot read must not cost the person their reminder.
    history = [{ ...stored(daysAgo(1)), created_at: "not a date" }];
    const res = await (await tick()).json();
    expect(res).toMatchObject({ sent: 1, failed: 0 });
    expect(payloads[0].url).toBe("/");
    expect(JSON.parse(payloads[0].body)).toMatchObject({ title: expect.any(String), body: expect.any(String) });
  });
});

/*
 * #511: the address reads 0037's columns, not thirty transcripts, and
 * opens the same practice from either. Before 0037 it reads what it
 * always read; a row 0037 has not filled has its transcript read alone.
 */
describe("the reminder's address and migration 0037", () => {
  const three = () => [stored(daysAgo(3)), stored(daysAgo(2)), stored(daysAgo(1), "lesson:the-landing:2")];

  it("names the three columns and never the transcript", async () => {
    history = three();
    await tick();
    expect(practiceSelects).toHaveLength(1);
    expect(practiceSelects[0]).toMatch(/\bscorable, word_count, distinct_words\b/);
    expect(filedSelects).toEqual(["id, created_at, lesson_id, scorable"]);
    for (const read of [...practiceSelects, ...filedSelects]) expect(read).not.toMatch(/\btranscript\b/);
    expect(transcriptReads).toEqual([]);
    expect(payloads[0].url).toBe(phone({ ageBand: "18_24" }));
  });

  it("before 0037, goes back to the reads it always made, and opens the same practice", async () => {
    history = three();
    await tick();
    const after = payloads[0].url;
    payloads.length = 0;
    practiceSelects = [];
    filedSelects = [];
    has0037 = false;
    await tick();
    expect(practiceSelects).toHaveLength(2);
    expect(practiceSelects[1]).toMatch(/\btranscript\b/);
    expect(practiceSelects[1]).not.toMatch(/\bscorable\b/);
    expect(filedSelects[1]).toBe("id, created_at, lesson_id");
    expect(payloads[0].url).toBe(after);
    expect(params(payloads[0].url).get("ready")).toBe("1");
  });

  it("reads the transcript of a row 0037 has not filled, and only that row's", async () => {
    history = three();
    history[1] = { ...history[1], scorable: null, word_count: null, distinct_words: null };
    await tick();
    expect(transcriptReads).toEqual([[history[1].id]]);
    expect(payloads[0].url).toBe(phone({ ageBand: "18_24" }));
  });
});

/* The address is worked out on the subscriber's calendar, not the server's (lib/home-open.test.ts holds the wall clock itself). */
describe("the reminder's day", () => {
  afterEach(() => vi.useRealTimers());
  it("is ready to go only where nobody has spoken yet that day", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-20T09:00:00Z"));
    history = [stored(new Date("2026-11-19T21:00:00Z"))];
    await tick();
    /* tz_offset 0: they spoke yesterday evening */
    expect(params(payloads[0].url).get("ready")).toBe("1");
    expect(params(todayHrefOn(history as RepRow[], new Date(), -660, { pool: "all", focus: null })).get("ready")).toBeNull();
  });
});
