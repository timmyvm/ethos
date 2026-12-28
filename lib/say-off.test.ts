import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { fakeDb, type FakeDb } from "./billing-fakes";

/**
 * POST /api/say/off: what an account has taken off Say it better's list, gone. The coach's
 * pair was only ever marked, and the browser may not write its table, so the privacy page's
 * "until you delete those" was something nobody could do.
 */
const OWNER = "6f1c2b9e-0d4a-4c1e-9a77-3b2f5e8d1c40";
const OTHER = "0b7d4c1a-5e2f-4a3b-8c9d-1e2f3a4b5c6d";
const pair = (n: number) => `a1a1a1a1-0000-4000-8000-00000000000${n}`;

const h = vi.hoisted(() => ({ db: null as unknown, sessions: new Map<string, { id: string; anonymous: boolean; email: string | null }>() }));
vi.mock("@/lib/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/db")>()),
  supabaseAdmin: () => h.db,
  getUserFromAuthHeader: vi.fn(async (header: string | null) => (header?.startsWith("Bearer ") ? (h.sessions.get(header.slice(7)) ?? null) : null)),
}));
import { POST } from "@/app/api/say/off/route";

let db: FakeDb;
beforeEach(() => {
  db = fakeDb([OWNER, OTHER]);
  h.db = db.asClient();
  h.sessions.clear();
  h.sessions.set("tok_owner", { id: OWNER, anonymous: false, email: "a@example.com" });
  for (const [n, who] of [[1, OWNER], [2, OWNER], [3, OTHER]] as const) db.put("lexicon", { id: pair(n), user_id: who, original: `said ${n}`, upgrade: `better ${n}` });
  db.put("say_better", { user_id: OWNER, swap: `c:${pair(1)}`, hidden: true });
  db.put("say_better", { user_id: OWNER, swap: `c:${pair(2)}`, hidden: false });
});
const off = (token: string | null, ...swaps: unknown[]) =>
  POST(new Request("http://test.local/api/say/off", { method: "POST", headers: token ? { authorization: `Bearer ${token}` } : {}, body: JSON.stringify({ swaps }) }) as unknown as NextRequest);
const left = () => db.state.tables.lexicon.map((r) => r.id).sort();

describe("taken off the list", () => {
  it("goes, and the ones still on it stay", async () => {
    expect((await off("tok_owner", `c:${pair(1)}`)).status).toBe(200);
    expect(left()).toEqual([pair(2), pair(3)]);
    /* the mark stays: an id and a date, which is how an empty list knows it had something on it */
    expect(db.state.tables.say_better).toHaveLength(2);
    expect((await off("tok_owner", `c:${pair(1)}`)).status).toBe(200);
    expect(left()).toEqual([pair(2), pair(3)]);
  });
  it("only what is both named and marked: not one put back since, and not one still being offered back", async () => {
    await off("tok_owner", `c:${pair(2)}`);
    await off("tok_owner");
    await off("tok_owner", "w:" + pair(1), pair(1), "c:*", 7, null);
    expect(left()).toEqual([pair(1), pair(2), pair(3)]);
  });
  it("cannot be somebody else's, whatever is marked", async () => {
    db.put("say_better", { user_id: OWNER, swap: `c:${pair(3)}`, hidden: true });
    await off("tok_owner", `c:${pair(3)}`);
    expect(left()).toEqual([pair(1), pair(2), pair(3)]);
  });
  it("needs a session", async () => {
    expect((await off(null, `c:${pair(1)}`)).status).toBe(401);
    expect((await off("tok_forged", `c:${pair(1)}`)).status).toBe(401);
    expect(left()).toHaveLength(3);
  });
  it("says so when it did not go through, and can be asked again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    db.state.fail.push({ table: "lexicon", op: "delete", error: { code: "XX000", message: "down" } });
    expect((await off("tok_owner", `c:${pair(1)}`)).status).toBe(502);
    expect(left()).toHaveLength(3);
    expect((await off("tok_owner", `c:${pair(1)}`)).status).toBe(200);
    expect(left()).toHaveLength(2);
  });
});
