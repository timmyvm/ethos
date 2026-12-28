import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { fakeDb, type FakeDb } from "./billing-fakes";

/**
 * DELETE /api/recordings/:id, from a recording's own page: that one and its audio,
 * the audio first, and nobody else's whatever id is asked for.
 */
const OWNER = "6f1c2b9e-0d4a-4c1e-9a77-3b2f5e8d1c40";
const OTHER = "0b7d4c1a-5e2f-4a3b-8c9d-1e2f3a4b5c6d";
const [MINE, KEPT, THEIRS] = ["a1a1a1a1-0000-4000-8000-000000000001", "a1a1a1a1-0000-4000-8000-000000000002", "b2b2b2b2-0000-4000-8000-000000000003"];

const h = vi.hoisted(() => ({ db: null as unknown, sessions: new Map<string, { id: string; anonymous: boolean; email: string | null }>() }));
vi.mock("@/lib/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/db")>()),
  supabaseAdmin: () => h.db,
  getUserFromAuthHeader: vi.fn(async (header: string | null) => (header?.startsWith("Bearer ") ? (h.sessions.get(header.slice(7)) ?? null) : null)),
}));
import { DELETE } from "@/app/api/recordings/[id]/route";

let db: FakeDb;
beforeEach(() => {
  db = fakeDb([OWNER, OTHER]);
  h.db = db.asClient();
  h.sessions.clear();
  h.sessions.set("tok_owner", { id: OWNER, anonymous: false, email: "a@example.com" });
  h.sessions.set("tok_guest", { id: OTHER, anonymous: true, email: null });
  db.put("reps", { id: MINE, user_id: OWNER, audio_path: "reps/1-rep.webm" });
  db.put("reps", { id: KEPT, user_id: OWNER, audio_path: "reps/2-rep.webm" });
  db.put("reps", { id: THEIRS, user_id: OTHER, audio_path: null });
});
const del = (id: string, token?: string) => DELETE({ headers: new Headers(token ? { authorization: `Bearer ${token}` } : {}) } as unknown as NextRequest, { params: Promise.resolve({ id }) });
const left = () => db.state.tables.reps.map((r) => r.id).sort();

describe("deleting one recording", () => {
  it("takes that one and its audio, the audio first, and nothing else", async () => {
    const res = await del(MINE, "tok_owner");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, deleted: 1 });
    expect(left()).toEqual([KEPT, THEIRS].sort());
    expect(db.state.removedAudio).toEqual(["reps/1-rep.webm"]);
    expect(db.state.log.filter((l) => l.table === "reps").map((l) => l.op)).toEqual(["select", "delete"]);
  });
  it("cannot touch somebody else's, and does not say whether it is there", async () => {
    const res = await del(THEIRS, "tok_owner");
    expect(await res.json()).toEqual({ ok: true, deleted: 0 });
    expect(left()).toEqual([MINE, KEPT, THEIRS].sort());
    expect(db.state.removedAudio).toEqual([]);
  });
  it("works for a guest on their own, and for one with no audio", async () => {
    expect((await del(THEIRS, "tok_guest")).status).toBe(200);
    expect(left()).toEqual([MINE, KEPT]);
  });
  it("needs a session, and an id that could be one", async () => {
    expect((await del(MINE)).status).toBe(401);
    expect((await del(MINE, "tok_forged")).status).toBe(401);
    expect((await del("../account", "tok_owner")).status).toBe(404);
    expect(left()).toHaveLength(3);
  });
  it("keeps all of it when the audio does not go, so it can be tried again", async () => {
    db.state.fail.push({ table: "storage:audio", op: "remove", error: { code: "500", message: "storage down" } });
    const res = await del(MINE, "tok_owner");
    expect(res.status).toBe(502);
    expect((await res.json()).error).toMatch(/still here/);
    expect(left()).toHaveLength(3);
    expect((await del(MINE, "tok_owner")).status).toBe(200);
    expect(left()).toHaveLength(2);
  });
  it("is safe to ask for twice", async () => {
    await del(MINE, "tok_owner");
    expect(await (await del(MINE, "tok_owner")).json()).toEqual({ ok: true, deleted: 0 });
  });
});

/** What each of these is, and that the phone's side goes too: lib/what-is-kept.test.ts and lib/clear-phone.test.ts. */
describe("what was said in it, wherever else that is", () => {
  const LINE = { text: "I told my doctor ‖ I had stopped", at: 12 };
  const cue = { v: 1, cue: { kind: "filler", word: "um", from: 4, last: 4, givenOn: "2026-12-22", answeredOn: null, tries: 0, line: LINE }, aside: [], at: "2026-12-22T09:00:00.000Z" };
  beforeEach(() => {
    for (const [id, who] of [[MINE, OWNER], [KEPT, OWNER], [THEIRS, OTHER]] as const) {
      db.put("lexicon", { id: `l-${id}`, user_id: who, rep_id: id, original: "kind of froze" });
      db.put("saved_words", { id: `w-${id}`, user_id: who, rep_id: id, word: "froze", sentence: "I kind of froze." });
    }
    db.put("profiles", { user_id: OWNER, carried_cue: cue });
  });
  it("goes with it: the coach's phrase, the sentence round a word they saved, and the one tomorrow would open on", async () => {
    await del(MINE, "tok_owner");
    expect(db.state.tables.lexicon.map((r) => r.rep_id)).toEqual([KEPT, THEIRS]);
    expect(db.state.tables.saved_words.map((r) => [r.word, r.sentence])).toEqual([["froze", null], ["froze", "I kind of froze."], ["froze", "I kind of froze."]]);
    expect(JSON.stringify(db.row("profiles", OWNER))).not.toContain("doctor");
    /* the rest of it stands: tomorrow still opens on the um they are working on */
    expect(db.row("profiles", OWNER)?.carried_cue).toMatchObject({ cue: { word: "um", last: 4, line: null } });
  });
  it("goes before the row, which is all that says which of them were its own; one that will not go keeps the row, and says so", async () => {
    db.state.fail.push({ table: "lexicon", op: "delete", error: { code: "XX000", message: "down" } });
    const res = await del(MINE, "tok_owner");
    expect(res.status).toBe(502);
    expect((await res.json()).error).toBe("The audio is deleted, but its words and numbers didn’t. Try again.");
    expect(left()).toHaveLength(3);
    expect((await del(MINE, "tok_owner")).status).toBe(200);
    expect(db.state.tables.lexicon.map((r) => r.rep_id)).toEqual([KEPT, THEIRS]);
  });
});
