import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OutboxRep } from "./rep-outbox";

/**
 * A first recording on a phone whose guest's session could not be made: the auth
 * server gives one address thirty an hour, and a class on one Wi-Fi is past that. It
 * was sent all the same, scored, stored nowhere and taken off the phone, and somebody
 * saw a number with no recording behind it. What cannot be kept is not sent.
 */
let session: { userId: string; token: string } | null = null;
let accounts: object | null = {};
let store: OutboxRep[] = [];
vi.mock("./supabase-browser", () => ({
  ensureSession: async () => session?.token ?? null,
  currentSession: async () => session,
  sessionToken: async () => session?.token ?? null,
  supabaseBrowser: () => accounts,
}));
/* They have said yes to the two services; what is asked here is only whose recording it is. */
vi.mock("./ai-consent", async (real) => ({ ...(await real<typeof import("./ai-consent")>()), waitsForYes: async () => false }));
vi.mock("./rep-outbox", async (real) => ({
  ...(await real<typeof import("./rep-outbox")>()),
  outboxAll: async () => [...store],
  outboxOne: async (id: string) => store.find((r) => r.id === id) ?? null,
  outboxNote: async (id: string, note: Partial<OutboxRep>) => { store = store.map((r) => (r.id === id ? { ...r, ...note } : r)); },
  outboxDelete: async (id: string) => { store = store.filter((r) => r.id !== id); },
  outboxPut: async (r: OutboxRep) => { store = [...store.filter((x) => x.id !== r.id), r]; return true; },
}));

const { flushOutbox } = await import("./outbox-flush");
const { RETRY_DELAYS_MS, replayForm, sendWithRetry, takeLandings } = await import("./rep-outbox");
const { ensureSession } = await import("./supabase-browser");
const { SCORED_KEY } = await import("./account-gate");

const said = { repId: "r1", ethosIndex: 612, scorable: true, metrics: {} };
const sent: (string | null)[] = [];
const phone = new Map<string, string>();
const one = (): OutboxRep => ({ id: "a", createdAt: Date.now() - 60_000, audio: new Blob(["a"], { type: "audio/webm" }), filename: "rep.webm", fields: { lessonId: "lesson:the-cold-open:1" }, owner: null });

beforeEach(() => {
  session = null;
  accounts = {};
  store = [one()];
  sent.length = 0;
  phone.clear();
  takeLandings();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://supabase.local");
  vi.stubGlobal("localStorage", { getItem: (k: string) => phone.get(k) ?? null, setItem: (k: string, v: string) => void phone.set(k, v), removeItem: (k: string) => void phone.delete(k) });
  vi.stubGlobal("fetch", vi.fn(async (_: string, init: RequestInit) => {
    const auth = ((init.headers ?? {}) as Record<string, string>).Authorization ?? null;
    sent.push(auth);
    /* as app/api/analyze answers: with nobody to keep it for, it is scored and stored nowhere */
    return new Response(JSON.stringify(auth ? said : { ...said, repId: null }), { status: 200 });
  }));
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.useRealTimers(); });

/** This phone is `id`'s, a guest's or an account's. */
const be = (id: string, anonymous: boolean) => {
  session = { userId: id, token: `t-${id}` };
  phone.set("sb-supabase-auth-token", JSON.stringify({ user: { id, is_anonymous: anonymous } }));
};

describe("a recording with no session to keep it under", () => {
  it("is not sent, and is a try with no answer, so the recorder's four go by and it stands as saved here", async () => {
    vi.useFakeTimers();
    let tries = 0;
    const out = sendWithRetry(replayForm(one()), () => ensureSession(), () => { tries += 1; });
    for (const ms of RETRY_DELAYS_MS) await vi.advanceTimersByTimeAsync(ms);
    expect(await out).toEqual({ ok: false, status: 0, settled: false, data: null });
    expect([tries, sent]).toEqual([4, []]);
  });
  it("goes on the first try that has one", async () => {
    vi.useFakeTimers();
    const out = sendWithRetry(replayForm(one()), () => ensureSession());
    await vi.advanceTimersByTimeAsync(500);
    be("guest", true);
    await vi.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0]);
    expect(await out).toMatchObject({ ok: true, settled: true });
    expect(sent).toEqual(["Bearer t-guest"]);
  });
  it("with no signal says so at once, and never waits for a token that nobody can renew", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    const waited = await Promise.race([sendWithRetry(replayForm(one()), () => new Promise<never>(() => {})), new Promise((r) => setTimeout(() => r("still asking"), 60))]);
    expect(waited).toEqual({ ok: false, status: 0, settled: false, data: null });
    expect(sent).toEqual([]);
  });
  it("goes with a token that is still good, on a phone that only says it has no signal", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    phone.set("sb-supabase-auth-token", JSON.stringify({ user: { id: "u1" }, access_token: "t-u1", expires_at: Date.now() / 1000 + 3000 }));
    expect(await sendWithRetry(replayForm(one()), async () => "t-u1")).toMatchObject({ ok: true, settled: true });
    expect(sent).toEqual(["Bearer t-u1"]);
  });
  it("stays on the phone when it is sent again later, and nobody is told that it landed", async () => {
    await flushOutbox();
    expect([store.length, sent, takeLandings()]).toEqual([1, [], []]);
    be("guest", true);
    await flushOutbox();
    expect([store.length, sent]).toEqual([0, ["Bearer t-guest"]]);
    expect(takeLandings()).toMatchObject([{ repId: "r1" }]);
  });
  it("is scored and let go of where there are no accounts at all, as ever", async () => {
    accounts = null;
    expect(await sendWithRetry(replayForm(one()), null)).toMatchObject({ ok: true, settled: true });
    expect(sent).toEqual([null]);
  });
});

describe("a guest's first one with a score", () => {
  it("tells the gate as it lands, wherever it was sent from, so nothing is asked while they talk", async () => {
    be("guest", true);
    await flushOutbox();
    expect(phone.has(SCORED_KEY)).toBe(true);
  });
  it("and one with none does not, nor does an account's", async () => {
    be("guest", true);
    said.scorable = false;
    await flushOutbox();
    said.scorable = true;
    expect(phone.has(SCORED_KEY)).toBe(false);
    be("u1", false);
    store = [{ ...one(), owner: "u1" }];
    await flushOutbox();
    expect(phone.has(SCORED_KEY)).toBe(false);
  });
});
