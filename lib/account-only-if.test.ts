import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { fakeDb, type FakeDb } from "./billing-fakes";

/**
 * Two things ask for an account to go that are not the person pressing Delete: the first
 * run's stop, for somebody who has just said they are under 16 (lib/age-stop.ts), and what a
 * guest left on a phone, once nobody could open it any more (lib/bring.ts). Each says so, and
 * the server is the one to say whether it is that. Anybody else's stays as it was.
 */
const ID = "6f1c2b9e-0d4a-4c1e-9a77-3b2f5e8d1c40";
const h = vi.hoisted(() => ({ db: null as unknown, anonymous: false }));
vi.mock("@/lib/stripe", () => ({ stripeClient: () => null, webhookSecret: () => null, billingConfigured: () => false, stripeLivemode: () => false }));
vi.mock("@/lib/db", async (real) => ({
  ...(await real<typeof import("@/lib/db")>()),
  supabaseAdmin: () => h.db,
  getUserFromAuthHeader: async (header: string | null) => (header === "Bearer t" ? { id: ID, anonymous: h.anonymous, email: null } : null),
}));
const { DELETE } = await import("@/app/api/account/route");
const { ONLY_IF_GUEST, ONLY_IF_NEW } = await import("./age-gate");

let db: FakeDb;
/** Somebody made this long ago, with these recordings, and what becomes of them. */
async function ask(header: string | null, who: { guest?: boolean; minutes?: number; scorable?: boolean[] }) {
  db = fakeDb([ID]);
  h.db = db.asClient();
  h.anonymous = who.guest === true;
  if (who.guest) db.state.anonymous.add(ID);
  const made = new Date(Date.now() - (who.minutes ?? 60 * 24 * 90) * 60_000).toISOString();
  db.state.accounts.set(ID, { email: who.guest ? undefined : "sam@example.com", created_at: made });
  for (const [i, scorable] of (who.scorable ?? []).entries()) db.put("reps", { id: `r${i}`, user_id: ID, scorable });
  const res = await DELETE(new Request("https://speakethos.test/api/account", { method: "DELETE", headers: { authorization: "Bearer t", ...(header ? { [header]: "1" } : {}) } }) as unknown as NextRequest);
  return [res.status, db.state.users.has(ID) ? "stays" : "gone"];
}
beforeEach(() => { vi.spyOn(console, "error").mockImplementation(() => {}); vi.spyOn(console, "info").mockImplementation(() => {}); });

describe("DELETE /api/account, when it is not the person who asks", () => {
  it("the person's own press takes whoever they are", async () => {
    for (const who of [{}, { minutes: 5 }, { guest: true, scorable: [true] }]) expect(await ask(null, who)).toEqual([200, "gone"]);
  });
  it("the stop takes an account made in this sitting with nothing on it, and no other", async () => {
    expect(await ask(ONLY_IF_NEW, { minutes: 5 })).toEqual([200, "gone"]);
    expect(await ask(ONLY_IF_NEW, { minutes: 5, scorable: [true] })).toEqual([409, "stays"]);
    expect(await ask(ONLY_IF_NEW, { minutes: 90 })).toEqual([409, "stays"]);
    expect(await ask(ONLY_IF_NEW, {})).toEqual([409, "stays"]);
  });
  it("what a guest left goes while it is a guest's, and never an account they have made of it since", async () => {
    expect(await ask(ONLY_IF_GUEST, { guest: true, scorable: [true, false] })).toEqual([200, "gone"]);
    expect(await ask(ONLY_IF_GUEST, { minutes: 5, scorable: [true] })).toEqual([409, "stays"]);
    expect(await ask(ONLY_IF_GUEST, {})).toEqual([409, "stays"]);
  });
});
