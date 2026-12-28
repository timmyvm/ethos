import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authServer } from "./test-stubs/auth-server";
import { fakeIndexedDb, fakeStorage } from "./test-stubs/indexed-db";

/**
 * What somebody recorded as a guest follows them to the account they sign in to, by
 * whichever road. The auth client is the real one, on a phone that keeps what is written
 * on it, so what is held here is what a sign-in really does to a guest's session. The
 * server's half is lib/bring-guest.test.ts.
 */
const here = vi.hoisted(() => ({ db: null as unknown as SupabaseClient }));
vi.mock("./supabase-browser", () => ({
  supabaseBrowser: () => here.db,
  currentSession: async () => { const s = (await here.db.auth.getSession()).data.session; return s ? { userId: s.user.id, token: s.access_token } : null; },
  sessionToken: async () => (await here.db.auth.getSession()).data.session?.access_token ?? null,
  ensureSession: async () => null,
}));

const flushed = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("./outbox-flush", () => ({ flushOutbox: flushed }));

const { bring, bringNow, cameWithin, letGo } = await import("./bring");
const { LEFT_KEY, WENT_KEY, leftBehind, noteAddress, sessionStore } = await import("./left-guest");
const { OAUTH_KEY, deleteAccount, signIn } = await import("./auth");
const { ONLY_IF_GUEST } = await import("./age-gate");
const { clearPhone } = await import("./clear-phone");
const { emptyDevice } = await import("./device-empty");
const { beginGoing, going, resetGoing } = await import("./going");
const { keepTake, keptTakes } = await import("./kept-take");
const { clearInFlight, markInFlight, outboxAll, outboxPut } = await import("./rep-outbox");
const { takeAuthNote } = await import("./auth-landing");

type Server = ReturnType<typeof authServer>;
let auth: Server, phone: Storage, hash = "";
/** what the server holds: a recording is named by its score, under whoever has it */
let rows: Record<string, number[]>;
/** what /api/bring was asked, and how it is feeling */
let asked: { to: string; from: string }[], mood: "well" | "down" | "login stays";

const who = async (token: string): Promise<{ id: string; is_anonymous: boolean } | null> => {
  const res = await auth.fetch("http://supabase.local/auth/v1/user", { headers: { Authorization: `Bearer ${token}` } });
  return res.ok ? await res.json() : null;
};
/** app/api/bring and app/api/account, as much as this phone hears of them. */
async function ethos(url: string, init: RequestInit): Promise<Response> {
  const me = await who(new Headers(init.headers).get("Authorization")!.slice(7));
  const say = (status: number, body: object = {}) => new Response(JSON.stringify(body), { status });
  if (!me) return say(401);
  if (url === "/api/account") {
    if (new Headers(init.headers).has(ONLY_IF_GUEST) && !me.is_anonymous) return say(409);
    delete rows[me.id];
    auth.users.delete(me.id);
    return say(200);
  }
  const guest = await who((JSON.parse(String(init.body)) as { guest: string }).guest);
  asked.push({ to: me.id, from: guest?.id ?? "nobody" });
  if (mood === "down") return say(503);
  if (!guest) return say(410);
  if (!guest.is_anonymous) return say(409);
  const came = rows[guest.id] ?? [];
  rows[me.id] = [...(rows[me.id] ?? []), ...came];
  delete rows[guest.id];
  if (mood === "well") auth.users.delete(guest.id);
  return say(200, { recordings: came.length, score: came[0] ?? null, emptied: mood === "well" });
}
const account = (id: string) => auth.users.set(id, { id, email: `${id}@example.com`, is_anonymous: false, password: "a long password", providers: ["email"] });
const token = async (id: string) => (await (await auth.fetch("http://supabase.local/auth/v1/token?grant_type=password", { method: "POST", body: JSON.stringify({ email: `${id}@example.com`, password: "a long password" }) })).json()) as { access_token: string; refresh_token: string };
/** This phone is a guest's, with these on the server. */
async function guest(scores: number[], id = "guest", seconds = 3600) {
  const b = { db: here.db, disk: new Map<string, string>() };
  await auth.signIn(b, { id }, seconds);
  phone.setItem(auth.key, b.disk.get(auth.key)!);
  rows[id] = scores;
}
const rep = (id: string, owner: string | null, createdAt = 1) => ({ id, createdAt, audio: new Blob(["voice"]), filename: "rep.webm", fields: {}, owner });
const part = (id: string, owner: string, createdAt = 1) => ({ id, href: "/rep", name: "Today’s practice", seconds: 34, keptOn: "2026-12-24", rep: rep(id, owner, createdAt) });

beforeEach(() => {
  auth = authServer();
  /* a session ends with its user, as the auth server's own cascade has it: the stand-in has nobody to answer for */
  const plain = auth.fetch;
  auth.fetch = (input, init) => plain(input, init).catch((e: Error) => {
    if (!String(input).includes("refresh_token")) throw e;
    return new Response(JSON.stringify({ code: "refresh_token_not_found", message: "Invalid Refresh Token: Refresh Token Not Found" }), { status: 400 });
  });
  rows = {};
  asked = [];
  mood = "well";
  hash = "";
  resetGoing();
  phone = fakeStorage();
  vi.stubGlobal("localStorage", phone);
  vi.stubGlobal("sessionStorage", fakeStorage());
  vi.stubGlobal("indexedDB", fakeIndexedDb());
  vi.stubGlobal("window", { localStorage: phone, dispatchEvent: () => true, get location() { return { hash, href: `https://speakethos.com/${hash}`, origin: "https://speakethos.com", pathname: "/" }; } });
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://supabase.local");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
  vi.stubGlobal("fetch", (input: string, init: RequestInit = {}) => (input.startsWith("/api/") ? ethos(input, init) : auth.fetch(input, init)));
  noteAddress();
  here.db = createClient("http://supabase.local", "anon", { auth: { storageKey: auth.key, storage: sessionStore, autoRefreshToken: false, detectSessionInUrl: false }, global: { fetch: (i, o) => auth.fetch(i as string, o) } });
  account("sam");
  account("kim");
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("a guest's session, as an account's is written over it", () => {
  /** Every road there is ends in one of these. */
  const roads: Record<string, () => Promise<unknown>> = {
    "a password": () => signIn("sam@example.com", "a long password"),
    /* the guest login, and what the app's own Google client does with its code */
    "a session handed over": async () => { const t = await token("sam"); await here.db.auth.setSession(t); },
    "Apple's token": async () => { const t = await token("sam"); vi.spyOn(auth, "fetch").mockImplementationOnce(async () => new Response(JSON.stringify(t), { status: 200, headers: { "Content-Type": "application/json" } })); await here.db.auth.signInWithIdToken({ provider: "apple", token: "it", nonce: "n" }); },
    "Google's answer, in the address": async () => {
      const t = await token("sam");
      sessionStorage.setItem(OAUTH_KEY, JSON.stringify({ from: "/signin", mode: "signin", at: Date.now() - 60_000 }));
      hash = `#access_token=${t.access_token}&refresh_token=${t.refresh_token}`;
      noteAddress();
      sessionStore.setItem(auth.key, JSON.stringify(t));
    },
  };
  for (const [road, go] of Object.entries(roads)) {
    it(`is kept aside by ${road}, for that account, and what is on it follows`, async () => {
      await guest([612]);
      await go();
      expect(leftBehind()).toMatchObject([{ id: "guest", to: "sam", sure: true }]);
      expect(await bring()).toEqual({ recordings: 1, score: 612 });
      expect([rows, leftBehind(), phone.getItem(LEFT_KEY)]).toEqual([{ sam: [612] }, [], null]);
    });
  }

  it("is not kept where it goes on being theirs: a token renewed, or a guest who is an account now", async () => {
    await guest([612], "guest", -10);
    await here.db.auth.getSession();
    auth.users.get("guest")!.is_anonymous = false;
    await here.db.auth.refreshSession();
    expect(JSON.parse(phone.getItem(auth.key)!)).toMatchObject({ user: { id: "guest", is_anonymous: false } });
    expect(leftBehind()).toEqual([]);
  });
  it("nor is an account's, whoever signs in over it", async () => {
    await signIn("sam@example.com", "a long password");
    await signIn("kim@example.com", "a long password");
    expect(leftBehind()).toEqual([]);
  });
  it("knows Google's attempt by the name lib/auth.ts keeps it under", () => expect(WENT_KEY).toBe(OAUTH_KEY));
});

/* A link with a session in it can be sent by anybody. One that signed this phone in to a stranger's account would have handed them what had been said here. */
describe("an account that came in a link", () => {
  const link = async () => {
    await guest([612]);
    const t = await token("kim");
    hash = `#access_token=${t.access_token}&refresh_token=${t.refresh_token}&type=recovery`;
    noteAddress();
    sessionStore.setItem(auth.key, JSON.stringify(t));
  };
  it("is given nothing until they are asked", async () => {
    await link();
    expect(leftBehind()).toMatchObject([{ id: "guest", to: "kim", sure: false }]);
    expect(await cameWithin()).toBeNull();
    expect([asked, rows]).toEqual([[], { guest: [612] }]);
  });
  it("nor by an attempt at Google that is long over", async () => {
    sessionStorage.setItem(OAUTH_KEY, JSON.stringify({ from: "/signin", mode: "signin", at: Date.now() - 31 * 60_000 }));
    await link();
    expect(leftBehind()[0].sure).toBe(false);
  });
  it("and where they say it was not them, it goes from the server and from here", async () => {
    await link();
    await outboxPut(rep("k-guest", "guest"));
    await outboxPut(rep("k-kim", "kim"));
    await keepTake(part("p-guest", "guest"));
    expect(await letGo(leftBehind()[0])).toBe(true);
    expect([rows, leftBehind(), (await outboxAll()).map((r) => r.id), await keptTakes()]).toEqual([{}, [], ["k-kim"], []]);
  });
  it("but not where whoever it was has made an account of it since: that one is theirs, and stays", async () => {
    await link();
    await outboxPut(rep("k-guest", "guest"));
    auth.users.get("guest")!.is_anonymous = false;
    expect(await letGo(leftBehind()[0])).toBe(true);
    expect([rows, leftBehind(), (await outboxAll()).map((r) => r.id), auth.users.has("guest")]).toEqual([{ guest: [612] }, [], ["k-guest"], true]);
  });
});

describe("what this phone holds itself", () => {
  it("goes to the same account: one not sent, one left part way, and one they had deleted", async () => {
    await guest([612, 640]);
    phone.setItem("sb-supabase-auth-token", phone.getItem(auth.key)!);
    await outboxPut(rep("k-guest", "guest"));
    await outboxPut(rep("k-kim", "kim"));
    await outboxPut(rep("k-nobody", null));
    await keepTake(part("p-guest", "guest"));
    beginGoing("r-1");
    expect(going()).toMatchObject([{ id: "r-1", of: "guest" }]);
    await signIn("sam@example.com", "a long password");
    await bring();
    expect((await outboxAll()).map((r) => [r.id, r.owner]).sort()).toEqual([["k-guest", "sam"], ["k-kim", "kim"], ["k-nobody", null]]);
    expect((await keptTakes()).map((t) => [t.id, t.rep.owner])).toEqual([["p-guest", "sam"]]);
    /* owed under the guest it would have come along, and been back in the Log */
    expect(going()).toMatchObject([{ id: "r-1", of: "sam" }]);
  });
  it("one part way is still one a day, and the newer of the two", async () => {
    for (const [mine, theirs, stays] of [[2, 1, "p-sam"], [1, 2, "p-guest"]] as const) {
      vi.stubGlobal("indexedDB", fakeIndexedDb());
      await keepTake(part("p-sam", "sam", mine));
      await keepTake(part("p-guest", "guest", theirs));
      await guest([]);
      await signIn("sam@example.com", "a long password");
      await bring();
      expect((await keptTakes()).map((t) => [t.id, t.rep.owner])).toEqual([[stays, "sam"]]);
    }
  });
  it("comes even where nothing of theirs had reached the server", async () => {
    await guest([]);
    await outboxPut(rep("k-guest", "guest"));
    await signIn("sam@example.com", "a long password");
    expect(await bring()).toBeNull();
    expect((await outboxAll())[0].owner).toBe("sam");
  });
});

describe("when it does not go through", () => {
  it("is all still here, and is asked for again until it does", async () => {
    await guest([612]);
    await outboxPut(rep("k-guest", "guest"));
    await signIn("sam@example.com", "a long password");
    mood = "down";
    expect(await cameWithin()).toBeNull();
    expect([rows, leftBehind().length, (await outboxAll())[0].owner]).toEqual([{ guest: [612] }, 1, "guest"]);
    mood = "well";
    flushed.mockClear();
    expect(await bringNow()).toBe(true);
    /* and what was waiting here goes at once, under its new name */
    expect([flushed.mock.calls.length, (await outboxAll())[0].owner]).toEqual([1, "sam"]);
    /* it is said on the page that is up, and once */
    expect([takeAuthNote(), takeAuthNote(), rows]).toEqual([{ title: "Your recording came with you" }, null, { sam: [612] }]);
    expect(await bringNow()).toBe(false);
  });
  it("nobody waits for it for long as they sign in", async () => {
    vi.useFakeTimers();
    await guest([612]);
    await signIn("sam@example.com", "a long password");
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    const came = cameWithin();
    await vi.advanceTimersByTimeAsync(6000);
    expect(await came).toBeNull();
    /* and a connection that has died does not stop it being asked again */
    await vi.advanceTimersByTimeAsync(25_000);
    vi.useRealTimers();
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 503 }));
    expect(await cameWithin()).toBeNull();
    expect(leftBehind()).toHaveLength(1);
  });
  it("a day later, with the guest's token long gone, asks for another and is let in", async () => {
    await guest([612]);
    await signIn("sam@example.com", "a long password");
    const [l] = leftBehind();
    phone.setItem(LEFT_KEY, JSON.stringify([{ ...l, access: "a.stale.one" }]));
    expect(await bring()).toEqual({ recordings: 1, score: 612 });
    expect([asked.map((a) => a.from), leftBehind()]).toEqual([["nobody", "guest"], []]);
  });
  it("keeps the new token where the second question got no answer: the one before it is spent", async () => {
    await guest([612]);
    await signIn("sam@example.com", "a long password");
    const [l] = leftBehind();
    phone.setItem(LEFT_KEY, JSON.stringify([{ ...l, access: "a.stale.one" }]));
    const plain = globalThis.fetch;
    let n = 0;
    vi.stubGlobal("fetch", async (i: string, o: RequestInit) => { if (i === "/api/bring" && ++n === 2) throw new TypeError("Failed to fetch"); return plain(i, o); });
    expect(await bring()).toBeNull();
    expect(leftBehind()[0].refresh).not.toBe(l.refresh);
    vi.stubGlobal("fetch", plain);
    expect(await bring()).toEqual({ recordings: 1, score: 612 });
  });
  it("is over where the answer was lost and it had all come: nobody is told twice, and what waited here is the account's", async () => {
    await guest([612]);
    await outboxPut(rep("k-guest", "guest"));
    await signIn("sam@example.com", "a long password");
    const plain = globalThis.fetch;
    vi.stubGlobal("fetch", async (i: string, o: RequestInit) => { await plain(i, o); throw new TypeError("Failed to fetch"); });
    expect(await bring()).toBeNull();
    vi.stubGlobal("fetch", plain);
    expect(await bring()).toBeNull();
    expect([rows, leftBehind(), (await outboxAll())[0].owner]).toEqual([{ sam: [612] }, [], "sam"]);
  });
  it("where only the guest's login is left, says what came and goes on asking until that has gone", async () => {
    await guest([612]);
    await signIn("sam@example.com", "a long password");
    mood = "login stays";
    expect(await bring()).toEqual({ recordings: 1, score: 612 });
    expect(leftBehind()).toHaveLength(1);
    mood = "well";
    expect(await bring()).toBeNull();
    expect(leftBehind()).toEqual([]);
  });
  it("leaves alone what a guest had who turned out to have an account of their own: it waits for that one", async () => {
    await guest([612]);
    await outboxPut(rep("k-guest", "guest"));
    await signIn("sam@example.com", "a long password");
    auth.users.get("guest")!.is_anonymous = false;
    expect(await bring()).toBeNull();
    expect([leftBehind(), rows, (await outboxAll())[0].owner]).toEqual([[], { guest: [612] }, "guest"]);
  });
  it("waits while one of theirs is on its way to the server this minute", async () => {
    await guest([612]);
    await outboxPut(rep("k-guest", "guest"));
    await signIn("sam@example.com", "a long password");
    markInFlight("k-guest");
    expect(await bring()).toBeNull();
    expect([asked, leftBehind().length]).toEqual([[], 1]);
    clearInFlight("k-guest");
    expect(await bring()).toEqual({ recordings: 1, score: 612 });
  });
});

describe("an account that is deleted", () => {
  it("takes with it what had not followed them there, and leaves what waits for somebody else's", async () => {
    /* Kim's is still to come, and Sam's cannot now */
    await guest([555], "guest-2");
    await signIn("kim@example.com", "a long password");
    mood = "down";
    await bring();
    await here.db.auth.signOut({ scope: "local" });
    clearPhone("signOut");
    await guest([612]);
    await signIn("sam@example.com", "a long password");
    rows.sam = [700];
    expect((await deleteAccount()).ok).toBe(true);
    expect([rows, auth.users.has("guest"), auth.users.has("sam")]).toEqual([{ "guest-2": [555] }, false, false]);
    expect(leftBehind()).toMatchObject([{ id: "guest-2", to: "kim" }]);
    /* and Kim's still comes */
    mood = "well";
    await signIn("kim@example.com", "a long password");
    expect(await bring()).toEqual({ recordings: 1, score: 555 });
  });
});

describe("two people on one phone", () => {
  it("what one left goes to nobody but them, whoever is here when it is asked for", async () => {
    await guest([612]);
    mood = "down";
    await signIn("sam@example.com", "a long password");
    await bring();
    asked.length = 0;
    mood = "well";
    /* Sam signs out, and Kim, who had recorded here too, signs in */
    await here.db.auth.signOut({ scope: "local" });
    clearPhone("signOut");
    await guest([555], "guest-2");
    await signIn("kim@example.com", "a long password");
    expect(await bring()).toEqual({ recordings: 1, score: 555 });
    expect([asked, rows]).toEqual([[{ to: "kim", from: "guest-2" }], { guest: [612], kim: [555] }]);
    /* a phone emptied for the guest login keeps it as well, and Sam is back */
    emptyDevice({ keepParked: true });
    await signIn("sam@example.com", "a long password");
    expect(await bring()).toEqual({ recordings: 1, score: 612 });
    expect(rows).toEqual({ sam: [612], kim: [555] });
  });
});
