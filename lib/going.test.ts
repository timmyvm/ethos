import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * "Deleted" is a promise (lib/recording-delete.ts). From the press, no screen lists it
 * (lib/going.ts, lib/client-data.ts), whatever the server still says; until the server has
 * done it, it is owed, by the account that asked and no other; and the server saying no is
 * the one thing that brings it back, and then somebody says so.
 */

type Row = { id: string; created_at: string; lesson_id: string | null; stars: number; ethos_index: number | null; mode: "daily"; scorable: boolean };
const h = vi.hoisted(() => ({ rows: [] as Row[], session: null as null | { access_token: string; expires_at: number; user: { id: string } }, reads: 0 }));
vi.mock("./supabase-browser", () => {
  const table = () => {
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "order", "limit", "range", "like", "lt", "gte", "lte", "in", "maybeSingle"]) q[m] = () => q;
    q.then = (ok: (v: unknown) => unknown) => { h.reads++; return Promise.resolve({ data: [...h.rows], error: null }).then(ok); };
    return q;
  };
  const db = { auth: { getSession: async () => ({ data: { session: h.session } }), onAuthStateChange: () => {} }, from: table };
  return { supabaseBrowser: () => db, currentSession: async () => (h.session ? { userId: h.session.user.id } : null), sessionToken: async () => h.session?.access_token ?? null };
});

import { fetchRepSpine, heldSpine } from "./client-data";
import { GOING_EVENT, beginGoing, going, isDeleted, letGo, resetGoing, stillOffering, stopGoing, takeRefused } from "./going";
import { resetHeld } from "./held";
import { outboxAll, outboxPut } from "./rep-outbox";
import { deleteRecording, finishOwed } from "./recording-delete";
import { fakeIndexedDb, fakeStorage } from "./test-stubs/indexed-db";

const row = (id: string): Row => ({ id, created_at: "2026-12-22T09:00:00Z", lesson_id: null, stars: 2, ethos_index: 600, mode: "daily", scorable: true });
const KEY = "sb-project-auth-token";
let phone: Storage;
let asked: { url: string; auth: string | null; keepalive?: boolean }[];
let answer: () => Promise<Response>;
const json = (status: number, body: unknown) => async () => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const signIn = (id: string | null) => {
  h.session = id ? { access_token: `tok-${id}`, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id } } : null;
  if (h.session) phone.setItem(KEY, JSON.stringify(h.session));
  else phone.removeItem(KEY);
};
const listed = async () => (await fetchRepSpine()).map((r) => r.id);
/** The app killed and opened again: what is in memory has gone, and what is on the phone has not. */
const reopened = () => { resetGoing(); resetHeld(); };

beforeEach(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://project.local";
  h.rows = [row("a"), row("b"), row("c")];
  phone = fakeStorage();
  asked = [];
  answer = json(200, { ok: true, deleted: 1 });
  vi.stubGlobal("localStorage", phone);
  vi.stubGlobal("indexedDB", fakeIndexedDb());
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("fetch", (url: string, init: RequestInit) => { asked.push({ url, auth: new Headers(init.headers).get("Authorization"), keepalive: init.keepalive }); return answer(); });
  signIn("me");
  reopened();
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); delete process.env.NEXT_PUBLIC_SUPABASE_URL; });

describe("from the press, no screen has it", () => {
  it("not one that reads, not one that draws what was read before, and an undo has it back at once", async () => {
    expect(await listed()).toEqual(["a", "b", "c"]);
    beginGoing("b", "k-b");
    expect(heldSpine()?.map((r) => r.id)).toEqual(["a", "c"]);
    expect(await listed()).toEqual(["a", "c"]);
    expect(asked).toEqual([]);
    stopGoing("b");
    expect(heldSpine()?.map((r) => r.id)).toEqual(["a", "b", "c"]);
  });

  it("nor one that read it before the server had finished, and heard after", async () => {
    beginGoing("b");
    await deleteRecording("b");
    /* the read went out first, and the row is still in it */
    expect(h.rows).toHaveLength(3);
    expect(await listed()).toEqual(["a", "c"]);
    expect(isDeleted("b")).toBe(true);
    expect(going()).toEqual([]);
  });

  it("says so where something is listening", async () => {
    const heard = vi.fn();
    window.addEventListener(GOING_EVENT, heard);
    beginGoing("b");
    await deleteRecording("b");
    expect(heard).toHaveBeenCalledTimes(2);
  });
});

describe("it is owed until the server has done it", () => {
  it("a phone put away before anything was sent sends it when Ethos is next open", async () => {
    beginGoing("b", "k-b");
    reopened();
    expect(await listed()).toEqual(["a", "c"]);
    /* another tab may still be offering it back */
    await finishOwed();
    expect(asked).toEqual([]);
    expect(going()).toHaveLength(1);
    await finishOwed(Date.now() + 61_000);
    expect(asked).toEqual([{ url: "/api/recordings/b", auth: "Bearer tok-me", keepalive: true }]);
    expect(going()).toEqual([]);
  });

  it("no network is not an answer: it stays off the screen, and goes when there is one", async () => {
    answer = async () => { throw new TypeError("offline"); };
    beginGoing("b");
    expect(await deleteRecording("b")).toEqual({ ok: false, owed: true });
    reopened();
    expect(await listed()).toEqual(["a", "c"]);
    answer = json(200, { ok: true, deleted: 1 });
    await finishOwed();
    expect(going()).toEqual([]);
    expect(takeRefused()).toEqual([]);
  });

  it.each([["a gateway with nothing to say", 504, "<html>"], ["a sign-in that ran out", 401, JSON.stringify({ error: "You’re signed out." })]])("nor is %s", async (_, status, body) => {
    answer = async () => new Response(body, { status });
    beginGoing("b");
    expect(await deleteRecording("b")).toEqual({ ok: false, owed: true });
    expect(going()).toHaveLength(1);
  });

  it("asks as the account that deleted it, never as whoever is here now: the server says yes to a recording that isn't theirs", async () => {
    answer = async () => { throw new TypeError("offline"); };
    beginGoing("b");
    await deleteRecording("b");
    asked = [];
    answer = json(200, { ok: true, deleted: 0 });
    signIn("somebody-else");
    reopened();
    await finishOwed();
    expect(asked).toEqual([]);
    signIn(null);
    await finishOwed();
    expect(asked).toEqual([]);
    expect(going()).toHaveLength(1);
    signIn("me");
    await finishOwed();
    expect(asked.map((x) => x.auth)).toEqual(["Bearer tok-me"]);
    expect(going()).toEqual([]);
  });

  it("not while this page is still offering it back, however long somebody rests on the offer", async () => {
    beginGoing("b");
    await finishOwed(Date.now() + 600_000);
    expect(asked).toEqual([]);
    letGo("b");
    await finishOwed();
    expect(asked).toHaveLength(1);
  });

  it("asked twice, by the offer lapsing as they leave, it is asked once", async () => {
    beginGoing("b");
    await Promise.all([deleteRecording("b"), deleteRecording("b")]);
    expect(asked).toHaveLength(1);
  });

  it("is on its way before anything is waited for, so a page that is being left has asked", () => {
    beginGoing("b");
    void deleteRecording("b");
    expect(asked).toHaveLength(1);
  });
});

describe("the server can say no", () => {
  it("then it is back, with the server's own words for a page that is still there", async () => {
    answer = json(502, { error: "The audio didn’t delete, so all of it is still here. Try again." });
    beginGoing("b");
    expect(await deleteRecording("b")).toEqual({ ok: false, error: "The audio didn’t delete, so all of it is still here. Try again." });
    expect(await listed()).toEqual(["a", "b", "c"]);
    expect(isDeleted("b")).toBe(false);
  });

  it("and with a word on the strip for one nobody was waiting on, once", async () => {
    beginGoing("b");
    reopened();
    answer = json(502, { error: "That didn’t delete. Try again." });
    await finishOwed(Date.now() + 61_000);
    expect(await listed()).toEqual(["a", "b", "c"]);
    expect(takeRefused()).toEqual(["b"]);
    expect(takeRefused()).toEqual([]);
  });

  it("one that is already gone is a yes", async () => {
    answer = json(200, { ok: true, deleted: 0 });
    beginGoing("b");
    expect(await deleteRecording("b")).toEqual({ ok: true });
  });
});

/** Seen running: stored, its answer never heard, deleted from its page, and then sent again and stored as new. */
it("a copy still waiting on the phone goes with it, or the phone would put it back", async () => {
  const rep = (id: string) => ({ id, createdAt: 1, audio: new Blob(["voice"]), filename: "rep.webm", fields: {}, owner: "me" });
  await outboxPut(rep("k-b"));
  await outboxPut(rep("k-other"));
  beginGoing("b", "k-b");
  await deleteRecording("b");
  await vi.waitFor(async () => expect((await outboxAll()).map((r) => r.id)).toEqual(["k-other"]));
});

describe("while it is still being offered back", () => {
  it("is offered a while longer, and stays whose it was: somebody else may have signed in beside it since", () => {
    signIn("u1");
    beginGoing("r-1");
    const was = going()[0];
    signIn("u2");
    vi.useFakeTimers({ now: was.at + 25_000 });
    stillOffering();
    vi.useRealTimers();
    expect(going()).toEqual([{ ...was, at: was.at + 25_000 }]);
    letGo("r-1");
    const then = going();
    stillOffering();
    expect(going()).toEqual(then);
  });
});
