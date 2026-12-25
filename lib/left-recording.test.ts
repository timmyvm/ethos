import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { KeptTake } from "./kept-take";
import type { Left } from "./left-guest";
import type { OutboxRep } from "./rep-outbox";
import { fakeIndexedDb, fakeStorage } from "./test-stubs/indexed-db";

/** What "Was this you?" has to answer by (components/auth/FromBefore.tsx): anything of the guest's, wherever it is, and never the sound of it. */
vi.mock("./supabase-browser", () => ({ supabaseBrowser: () => null, currentSession: async () => null, sessionToken: async () => null, ensureSession: async () => null }));

const { leftRecording } = await import("./left-recording");
const { keepTake } = await import("./kept-take");
const { outboxPut } = await import("./rep-outbox");

const guest: Left = { id: "guest", access: "a", refresh: "r", to: "me", sure: false };
const rep = (id: string, owner: string, createdAt: number): OutboxRep => ({ id, createdAt, audio: new Blob(["voice"]), filename: "rep.webm", fields: { lessonId: "topic:t2" }, owner });
const left = (id: string, owner: string, createdAt: number): KeptTake => ({ id, href: "/rep", name: "Today’s practice", seconds: 34, keptOn: "2026-12-25", rep: rep(id, owner, createdAt) });
let rows: object[] | "down";
beforeEach(() => {
  rows = [];
  vi.stubGlobal("localStorage", fakeStorage({}));
  vi.stubGlobal("indexedDB", fakeIndexedDb());
  vi.stubGlobal("fetch", vi.fn(async () => (rows === "down" ? new Response("{}", { status: 500 }) : new Response(JSON.stringify(rows)))));
});
afterEach(() => vi.unstubAllGlobals());

describe("what a guest left on this phone", () => {
  it("is found where they stopped part way and nothing was ever sent", async () => {
    await keepTake(left("part", "guest", 5_000));
    await keepTake(left("mine", "me", 9_000));
    expect(await leftRecording(guest)).toMatchObject({ seconds: 34, at: new Date(5_000).toISOString(), more: 0 });
  });
  it("counts what is on the server, what waits to be sent and what was left part way as one lot", async () => {
    rows = [{ id: "r1", lesson_id: "topic:t2", created_at: "2026-12-24T09:00:00Z", duration_s: 58, mode: "daily", round: null }];
    await outboxPut(rep("waits", "guest", 1));
    await keepTake(left("part", "guest", 2));
    const was = await leftRecording(guest);
    expect(was).toMatchObject({ seconds: 58, more: 2 });
    /* nobody's voice is handed to somebody who has not said that it is theirs */
    expect(Object.keys(was!).sort()).toEqual(["at", "more", "seconds", "topic"]);
  });
  it("is nothing where there is nothing, and unknown where nobody could say", async () => {
    await keepTake(left("mine", "me", 9_000));
    expect(await leftRecording(guest)).toBeNull();
    rows = "down";
    expect(await leftRecording(guest)).toBeUndefined();
  });
});
