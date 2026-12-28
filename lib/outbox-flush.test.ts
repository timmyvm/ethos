import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OutboxRep } from "./rep-outbox";

/*
 * The background flush (components/OutboxRetry.tsx) against an in-memory
 * outbox and a stubbed /api/analyze, with the session under the test's
 * control: who is signed in, and whether a flush may mint anyone.
 */
let store: OutboxRep[] = [];
let me: { userId: string; token: string } | null = null;
/** Whose session is on the phone where the auth client will not hand it over: its token ran out, and there is no signal to renew it. */
let lapsed: string | null = null;
const ensureSession = vi.fn(async () => "minted-token");

vi.mock("./supabase-browser", () => ({
  ensureSession: () => ensureSession(),
  currentSession: async () => me,
  // The device's session after any mint: the signed-in one, or the one
  // ensureSession just made.
  sessionToken: async () => me?.token ?? (ensureSession.mock.calls.length ? "minted-token" : null),
}));

/** What the phone knows of their yes to the AI services: they have said it, but where a test says otherwise. */
let unasked = false;
vi.mock("./ai-consent", async (real) => ({ ...(await real<typeof import("./ai-consent")>()), waitsForYes: async () => unasked }));
vi.mock("./phone-session", async (real) => ({ ...(await real<typeof import("./phone-session")>()), phoneAccount: () => me?.userId ?? lapsed }));
vi.mock("./rep-outbox", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./rep-outbox")>()),
  outboxAll: async () => [...store].sort((a, b) => a.createdAt - b.createdAt),
  outboxDelete: async (id: string) => {
    store = store.filter((r) => r.id !== id);
  },
  outboxPut: async (rep: OutboxRep) => {
    store = [...store.filter((r) => r.id !== rep.id), rep];
    return true;
  },
  outboxOne: async (id: string) => store.find((r) => r.id === id) ?? null,
  outboxNote: async (id: string, note: Partial<OutboxRep>) => {
    store = store.map((r) => (r.id === id ? { ...r, ...note } : r));
  },
}));

const { flushOutbox, sendWaiting, comingOfAge, MIN_AGE_MS } = await import("./outbox-flush");
const { takeLandings, markInFlight, clearInFlight, holdOnScreen, ladder, stillTheOutbox, whatCame } = await import("./rep-outbox");
const { localDayKey, readScoredLeft } = await import("./scored-left");

const calls: { auth: string | null }[] = [];
function held(id: string, owner?: string | null, ageMs = 60_000): OutboxRep {
  return {
    id,
    createdAt: Date.now() - ageMs,
    audio: new Blob(["a"], { type: "audio/webm" }),
    filename: "rep.webm",
    fields: { lessonId: "f1" },
    ...(owner === undefined ? {} : { owner }),
  };
}

beforeEach(() => {
  store = [];
  me = null;
  lapsed = null;
  unasked = false;
  calls.length = 0;
  ensureSession.mockClear();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init: RequestInit) => {
      const h = (init.headers ?? {}) as Record<string, string>;
      calls.push({ auth: h.Authorization ?? null });
      return new Response(JSON.stringify({ repId: "r1" }), { status: 200 });
    })
  );
});

describe("the outbox flush and who a recording belongs to", () => {
  it("never mints a new user to send a signed-out account's recording", async () => {
    store = [held("a", "user-a")];
    await flushOutbox();
    expect(ensureSession).not.toHaveBeenCalled();
    expect(calls).toHaveLength(0);
    expect(store.map((r) => r.id)).toEqual(["a"]);
  });

  it("never sends one account's recording under another's session", async () => {
    me = { userId: "user-b", token: "token-b" };
    store = [held("a", "user-a")];
    await flushOutbox();
    expect(calls).toHaveLength(0);
    expect(store.map((r) => r.id)).toEqual(["a"]);
  });

  it("sends a parked recording once its owner is signed in again", async () => {
    me = { userId: "user-a", token: "token-a" };
    store = [held("a", "user-a")];
    await flushOutbox();
    expect(calls).toEqual([{ auth: "Bearer token-a" }]);
    expect(store).toHaveLength(0);
  });

  it("sends a recording from before owners only into a live session", async () => {
    store = [held("old")];
    await flushOutbox();
    expect(ensureSession).not.toHaveBeenCalled();
    expect(calls).toHaveLength(0);
    me = { userId: "user-a", token: "token-a" };
    await flushOutbox();
    expect(calls).toEqual([{ auth: "Bearer token-a" }]);
  });

  it("gives a recording made with no session at all to this device's session", async () => {
    store = [held("first", null)];
    await flushOutbox();
    expect(ensureSession).toHaveBeenCalledTimes(1);
    expect(calls).toEqual([{ auth: "Bearer minted-token" }]);
    expect(store).toHaveLength(0);
  });
});

/*
 * A recording the server always refuses used to be resent four times on
 * every app open, held up every recording behind it, and spent the rate
 * limit doing it.
 */
describe("the outbox flush and a recording the server refuses", () => {
  let answers: Record<string, number> = {};
  const sent: string[] = [];

  beforeEach(() => {
    me = { userId: "user-a", token: "token-a" };
    answers = {};
    sent.length = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init: RequestInit) => {
        const id = String((init.body as FormData).get("clientId"));
        sent.push(id);
        const status = answers[id] ?? 200;
        return new Response(JSON.stringify(status === 200 ? { repId: `r-${id}` } : { error: "no" }), { status });
      })
    );
  });

  it("lets go of a recording the server will never accept, and sends the next", async () => {
    store = [held("bad", "user-a", 120_000), held("good", "user-a")];
    answers = { bad: 422 };
    await flushOutbox();
    expect(sent).toEqual(["bad", "good"]);
    expect(store).toHaveLength(0);
  });

  it("sends a failing recording once a flush, and still sends the ones behind it", async () => {
    store = [held("flaky", "user-a", 120_000), held("good", "user-a")];
    answers = { flaky: 502 };
    await flushOutbox();
    expect(sent).toEqual(["flaky", "good"]);
    expect(store.map((r) => [r.id, r.attempts])).toEqual([["flaky", 1]]);
  });

  it("waits an hour before trying a failed recording again", async () => {
    store = [{ ...held("flaky", "user-a"), attempts: 1, lastTriedAt: Date.now() - 60_000 }];
    await flushOutbox();
    expect(sent).toEqual([]);
  });

  it("stops at a rate limit, which every recording behind it would meet too", async () => {
    store = [held("first", "user-a", 120_000), held("second", "user-a")];
    answers = { first: 429 };
    await flushOutbox();
    expect(sent).toEqual(["first"]);
    expect(store).toHaveLength(2);
  });

  it("lets go of a recording that has failed all week", async () => {
    store = [{ ...held("old", "user-a", 8 * 86_400_000), attempts: 5, lastTriedAt: Date.now() - 2 * 3_600_000 }];
    answers = { old: 502 };
    await flushOutbox();
    expect(store).toHaveLength(0);
  });
});

/*
 * The review's should-fix: offline at Stop, back online 10 s later, and
 * the row on Today said "Sends itself when you’re online" while the
 * flush skipped the take for being under 20 s old and nothing tried
 * again. A skipped take now names the moment it comes of age.
 */
describe("a take too young for the flush is flushed when it comes of age", () => {
  it("skips a take under 20 s old now, and says when it is old enough", async () => {
    me = { userId: "user-a", token: "token-a" };
    const now = Date.now();
    store = [held("young", "user-a", 10_000)];
    await flushOutbox();
    expect(store.map((r) => r.id)).toEqual(["young"]);
    const waits = comingOfAge(store, now);
    expect(waits).toHaveLength(1);
    expect(waits[0]).toBeGreaterThanOrEqual(MIN_AGE_MS - 10_000 + 400);
    expect(waits[0]).toBeLessThanOrEqual(MIN_AGE_MS - 10_000 + 600);
  });

  it("names no wait for a take old enough already, or one in flight", () => {
    const now = Date.now();
    expect(comingOfAge([held("old", "user-a", 60_000)], now)).toEqual([]);
    expect(comingOfAge([held("going", "user-a", 5_000)], now, (id) => id === "going")).toEqual([]);
    const at = (id: string, ago: number) => ({ ...held(id, "user-a"), createdAt: now - ago });
    expect(comingOfAge([at("a", 15_000), at("b", 2_000)], now)).toEqual([5_500, 18_500]);
  });

  it("sends it once it is of age", async () => {
    me = { userId: "user-a", token: "token-a" };
    store = [held("young", "user-a", 10_000)];
    await flushOutbox();
    expect(store).toHaveLength(1);
    store = store.map((r) => ({ ...r, createdAt: r.createdAt - 11_000 }));
    await flushOutbox();
    expect(store).toHaveLength(0);
  });
});

describe("the outbox flush and the yes to the AI services", () => {
  /* "Nothing goes until you agree." */
  it("sends nothing at all of somebody's who has not said yes, and it goes the next time once they have", async () => {
    me = { userId: "user-a", token: "token-a" };
    unasked = true;
    store = [held("a", "user-a"), held("b", "user-a")];
    await flushOutbox();
    expect(calls).toEqual([]);
    expect(store).toHaveLength(2);
    expect(store.every((r) => r.attempts === undefined && r.lastTriedAt === undefined)).toBe(true);
    unasked = false;
    await flushOutbox();
    expect(store).toEqual([]);
  });

  it("told so only by the server, it stops at the first 428, counts no try and keeps every take, however old", async () => {
    me = { userId: "user-a", token: "token-a" };
    const old = 30 * 86_400_000;
    store = [{ ...held("a", "user-a", old), attempts: 9 }, held("b", "user-a", old)];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init: RequestInit) => {
        const h = (init.headers ?? {}) as Record<string, string>;
        calls.push({ auth: h.Authorization ?? null });
        return new Response(JSON.stringify({ error: "Ethos needs your yes before it scores this.", aiConsent: true }), { status: 428 });
      })
    );
    await flushOutbox();
    expect(calls).toHaveLength(1);
    expect(store.map((r) => r.id).sort()).toEqual(["a", "b"]);
    expect(store.find((r) => r.id === "a")?.attempts).toBe(9);
    expect(store.find((r) => r.id === "a")?.lastTriedAt).toBeUndefined();
  });
});

/*
 * A take in transit (the premium-states plan, S4): what the flush sent is
 * said, once, with what Today's toast needs, and Today's and the Log's
 * row can send a waiting take now.
 */
describe("the outbox flush says what landed", () => {
  const envelope = JSON.stringify({ rate: 20, levels: Array(680).fill(0.3) });
  beforeEach(() => {
    takeLandings();
    me = { userId: "user-a", token: "token-a" };
  });

  it("reports each landing with its recording, its length and its score", async () => {
    store = [{ ...held("a", "user-a"), fields: { lessonId: "f1", envelope } }, held("b", "user-a")];
    let n = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(n++ === 0 ? { repId: "r-a", ethosIndex: 665 } : { repId: "r-b", ethosIndex: null }), { status: 200 }))
    );
    await flushOutbox();
    expect(takeLandings()).toMatchObject([
      { id: "a", repId: "r-a", seconds: 34, ethosIndex: 665 },
      { id: "b", repId: "r-b", seconds: null, ethosIndex: null },
    ]);
    // Said once.
    expect(takeLandings()).toEqual([]);
  });

  it("knows what is left of today's scored recordings before anybody hears of it (loop-6)", async () => {
    const kept = new Map<string, string>([["ethos.scored.left", JSON.stringify({ uid: "user-a", day: localDayKey(new Date()), left: 3 })]]);
    vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
    try {
      const answer = (body: object) => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ repId: "r-a", ...body }), { status: 200 })));
      store = [held("a", "user-a")];
      answer({ judged: { ran: true, unlimited: false, remaining: 2, capped: false, counted: true } });
      await flushOutbox();
      expect(readScoredLeft()?.left).toBe(2);
      /* the server had it already, and says nothing of the day: three left would be one too many */
      store = [held("b", "user-a")];
      answer({ duplicate: true });
      await flushOutbox();
      expect(readScoredLeft()).toBeNull();
    } finally {
      vi.stubGlobal("localStorage", undefined);
    }
  });

  it("reports a take it lets go, and whether no speech was heard in it", async () => {
    store = [{ ...held("quiet", "user-a"), fields: { lessonId: "f1", envelope } }];
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "x", unheard: true }), { status: 422 })));
    await flushOutbox();
    expect(takeLandings()).toMatchObject([{ id: "quiet", repId: null, dropped: true, unheard: true, seconds: 34 }]);
  });

  it("says nothing of a take that did not land", async () => {
    store = [held("a", "user-a")];
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 502 })));
    await flushOutbox();
    expect(takeLandings()).toEqual([]);
  });
});

describe("Send it now, on a waiting take", () => {
  beforeEach(() => {
    takeLandings();
    me = { userId: "user-a", token: "token-a" };
  });

  it("sends that take at once, however young, and says it landed", async () => {
    store = [held("young", "user-a", 1_000), held("other", "user-a")];
    const out = await sendWaiting("young");
    expect(out?.kind).toBe("landed");
    expect(calls).toHaveLength(1);
    expect(store.map((r) => r.id)).toEqual(["other"]);
    expect(takeLandings()).toHaveLength(1);
  });

  it("never sends another account's take", async () => {
    store = [held("theirs", "user-b")];
    expect(await sendWaiting("theirs")).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it("a take the recording screen is still sending: ends its ladder's wait, sends nothing twice", async () => {
    store = [held("live", "user-a")];
    markInFlight("live");
    const skip = vi.spyOn(ladder, "skip");
    const out = await sendWaiting("live");
    clearInFlight("live");
    expect(out?.kind).toBe("sending");
    expect(skip).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(0);
  });

  it("with a token that ran out and no signal, their own is still theirs: the tap has an answer, and nobody else's moves", async () => {
    me = null;
    lapsed = "user-a";
    store = [held("mine", "user-a"), held("theirs", "user-b")];
    expect(await sendWaiting("mine")).toMatchObject({ kind: "stop", status: 0 });
    expect(await sendWaiting("theirs")).toBeNull();
    expect(ensureSession).not.toHaveBeenCalled();
    expect([calls, store.length]).toEqual([[], 2]);
  });

  it("a take already gone (it landed meanwhile) is nothing to send", async () => {
    expect(await sendWaiting("gone")).toBeNull();
  });
});

/* What two readers of the code found on 25 December. */
describe("the outbox flush and what is no longer to be sent", () => {
  const sent: string[] = [];
  const answers = (after?: (id: string) => void, status = 200) =>
    vi.stubGlobal("fetch", vi.fn(async (_to: string, init: RequestInit) => {
      const id = String((init.body as FormData).get("clientId"));
      sent.push(id);
      after?.(id);
      return new Response(JSON.stringify(status === 200 ? { repId: `r-${id}` } : {}), { status });
    }));
  beforeEach(() => { sent.length = 0; me = { userId: "user-a", token: "token-a" }; });

  it("never sends one that was deleted while another was on its way", async () => {
    store = [held("older", "user-a", 90_000), held("newer", "user-a", 60_000)];
    answers((id) => { if (id === "older") store = store.filter((r) => r.id !== "newer"); });
    await flushOutbox();
    expect(sent).toEqual(["older"]);
  });
  it("nor puts one back that was deleted while it failed", async () => {
    store = [held("mine", "user-a")];
    answers(() => { store = []; }, 500);
    await flushOutbox();
    expect(store).toEqual([]);
  });
  it("starts nothing more once all of them are about to be deleted, and the delete waits for the one on its way", async () => {
    store = [held("one", "user-a", 90_000), held("two", "user-a", 60_000)];
    let over: (() => void) | null = null;
    answers((id) => { if (id === "one") void stillTheOutbox().then((o) => { over = o; }); });
    await flushOutbox();
    expect(sent).toEqual(["one"]);
    expect(over).not.toBeNull();
    over!();
    await flushOutbox();
    expect(sent).toEqual(["one", "two"]);
  });
  it("leaves the one that a page is standing on to that page", async () => {
    store = [held("shown", "user-a")];
    answers();
    const letGo = holdOnScreen("shown");
    await flushOutbox();
    expect(sent).toEqual([]);
    letGo();
    await flushOutbox();
    expect(sent).toEqual(["shown"]);
  });
  it("tells who asks what came of one that was on its way already", async () => {
    vi.stubGlobal("window", new EventTarget());
    store = [held("going", "user-a")];
    let came: Promise<unknown> | null = null;
    answers(() => { came = whatCame("going"); });
    await flushOutbox();
    expect(await came).toMatchObject({ id: "going", repId: "r-going" });
    expect(await whatCame("nobody")).toBeNull();
    vi.unstubAllGlobals();
  });
  it("sends nothing at a look while a limit stands, and all of it when the app opens or the signal is back", async () => {
    store = [held("full", "user-a")];
    vi.stubGlobal("fetch", vi.fn(async () => { sent.push("full"); return new Response(JSON.stringify({ retryAfterS: 3600 }), { status: 429 }); }));
    await flushOutbox();
    await flushOutbox(true);
    await flushOutbox(true);
    expect(sent).toHaveLength(1);
    await flushOutbox();
    expect(sent).toHaveLength(2);
  });
});
