import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* The phone's half of "Delete my recordings" (#479): the route is asked
   with the session's token, and only a yes empties what the visit held. */

const h = vi.hoisted(() => ({ session: { access_token: "tok", user: { id: "me" } } as null | { access_token: string; user?: { id: string } } }));
vi.mock("./supabase-browser", () => ({
  supabaseBrowser: () => ({ auth: { getSession: async () => ({ data: { session: h.session } }), onAuthStateChange: () => {} } }),
  currentSession: async () => null,
  sessionToken: async () => null,
}));

import { going } from "./going";
import { heldFor, held, hold, resetHeld } from "./held";
import { keepTake, keptTakes } from "./kept-take";
import { outboxAll, outboxPut } from "./rep-outbox";
import { deleteAllRecordings } from "./recordings-delete";
import { fakeIndexedDb, fakeStorage } from "./test-stubs/indexed-db";

const rep = (id: string, owner: string | null) => ({ id, createdAt: 1, audio: new Blob(["voice"]), filename: "rep.webm", fields: {}, owner });
const waiting = async () => (await outboxAll()).map((r) => r.id).sort();
let phone: Storage;

const answer = (status: number, body: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));

beforeEach(async () => {
  h.session = { access_token: "tok", user: { id: "me" } };
  phone = fakeStorage({ "ethos.spoke": "2026-12-23", "ethos.count": "{}", "ethos.going": JSON.stringify([{ id: "r1", sent: null, of: "me", at: 1, offered: false }, { id: "r2", sent: null, of: "someone-else", at: 1, offered: false }]) });
  vi.stubGlobal("localStorage", phone);
  vi.stubGlobal("indexedDB", fakeIndexedDb());
  resetHeld();
  heldFor("me");
  hold("spine", [{ id: "r1" }]);
  for (const [id, owner] of [["a", "me"], ["b", null], ["c", "someone-else"]] as const) await outboxPut(rep(id, owner));
  await keepTake({ id: "part", href: "/rep", name: "", seconds: 34, keptOn: "2026-12-23", rep: rep("part", "me") });
  await keepTake({ id: "theirs", href: "/rep", name: "", seconds: 34, keptOn: "2026-12-23", rep: rep("theirs", "someone-else") });
});
afterEach(() => vi.unstubAllGlobals());

describe("deleting every recording from the phone", () => {
  it("asks the route with the session's token and lets go of what the phone held", async () => {
    const fetch = answer(200, { ok: true, deleted: 12 });
    vi.stubGlobal("fetch", fetch);
    expect(await deleteAllRecordings()).toEqual({ ok: true, deleted: 12 });
    expect(fetch).toHaveBeenCalledWith("/api/recordings", { method: "DELETE", headers: { Authorization: "Bearer tok" } });
    expect(held("spine")).toBeUndefined();
    expect(phone.getItem("ethos.spoke")).toBeNull();
    expect(phone.getItem("ethos.count")).toBeNull();
  });

  it("drops this account's still waiting to send and the one left part way, and keeps another account's (review)", async () => {
    vi.stubGlobal("fetch", answer(200, { ok: true, deleted: 3 }));
    expect((await deleteAllRecordings()).ok).toBe(true);
    expect(await waiting()).toEqual(["c"]);
    expect((await keptTakes()).map((t) => t.id)).toEqual(["theirs"]);
    expect(going().map((g) => g.id)).toEqual(["r2"]);
  });

  it("keeps every one of them when the server did not delete", async () => {
    vi.stubGlobal("fetch", answer(502, { error: "Your recordings didn’t load, so nothing was deleted. Try again in a minute." }));
    expect((await deleteAllRecordings()).ok).toBe(false);
    expect(await waiting()).toEqual(["a", "b", "c"]);
    expect(await keptTakes()).toHaveLength(2);
  });

  it("says the server's own sentence and keeps what is held when it fails", async () => {
    vi.stubGlobal("fetch", answer(502, { error: "Your audio didn’t delete, so your recordings are all still here. Try again." }));
    expect(await deleteAllRecordings()).toEqual({ ok: false, error: "Your audio didn’t delete, so your recordings are all still here. Try again." });
    expect(held("spine")).toEqual([{ id: "r1" }]);
    expect(phone.getItem("ethos.spoke")).toBe("2026-12-23");
  });

  it("never says nothing happened when the server did not answer", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("offline"))));
    const r = await deleteAllRecordings();
    expect(r).toEqual({ ok: false, error: "That didn’t go through. Try again." });
    expect(held("spine")).toEqual([{ id: "r1" }]);
  });

  it("asks nothing without a session", async () => {
    h.session = null;
    const fetch = answer(200, {});
    vi.stubGlobal("fetch", fetch);
    expect((await deleteAllRecordings()).ok).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("has a line for a failure with no sentence", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("Bad gateway", { status: 502 })));
    expect(await deleteAllRecordings()).toEqual({ ok: false, error: "That didn’t go through. Try again." });
  });
});
