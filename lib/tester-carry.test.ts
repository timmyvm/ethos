import { beforeEach, describe, expect, it } from "vitest";
import { fakeDb, type FakeDb } from "./billing-fakes";
import { carryTester } from "./tester-carry";

/**
 * A friend joins testing on the introduction, as a guest, then signs in to the account
 * they already had. The account takes the consent with it, or their answers would never
 * reach the report. Two roads come here (lib/bring-guest.ts, which moves the recordings
 * too, and /api/tester's `carry`, which leaves them); the second is held whole in
 * lib/tester-route.test.ts, and the first on Postgres in lib/bring-guest.test.ts.
 */
const [GUEST, ACCOUNT, EARLIER] = ["0b7d4c1a-5e2f-4a3b-8c9d-1e2f3a4b5c6d", "6f1c2b9e-0d4a-4c1e-9a77-3b2f5e8d1c40", "11111111-1111-4111-8111-111111111111"];
let db: FakeDb;
beforeEach(() => { db = fakeDb([GUEST, ACCOUNT]); });
const row = (user_id: string, over: object = {}) => ({ user_id, consent_version: 3, consented_at: "2026-11-02T08:00:00Z", created_at: "2026-11-02T08:00:00Z", carried_from: [], stopped_at: null, ...over });
const testers = () => db.state.tables.testers ?? [];

describe("a guest's testing, on the account they signed in to", () => {
  it("is the consent as they gave it, and the guest's row goes", async () => {
    db.put("testers", row(GUEST));
    expect(await carryTester(db.asClient(), GUEST, ACCOUNT, { remember: true })).toEqual({ consent_version: 3, consented_at: "2026-11-02T08:00:00Z" });
    expect(testers()).toMatchObject([{ user_id: ACCOUNT, consent_version: 3, consented_at: "2026-11-02T08:00:00Z", carried_from: [GUEST] }]);
  });
  it("says where the recordings are only while they stay under the guest", async () => {
    db.put("testers", row(GUEST, { carried_from: [EARLIER] }));
    await carryTester(db.asClient(), GUEST, ACCOUNT, { remember: false });
    expect(testers()).toMatchObject([{ user_id: ACCOUNT, carried_from: [EARLIER] }]);
  });
  it("never starts again what either of them had stopped", async () => {
    db.put("testers", row(GUEST));
    db.put("testers", row(ACCOUNT, { stopped_at: "2026-11-20T08:00:00Z" }));
    await carryTester(db.asClient(), GUEST, ACCOUNT, { remember: false });
    expect(testers()).toMatchObject([{ user_id: ACCOUNT, stopped_at: "2026-11-20T08:00:00Z" }]);
  });
  it("is nothing where they were not testing", async () => {
    expect(await carryTester(db.asClient(), GUEST, ACCOUNT, { remember: true })).toBeNull();
    expect(testers()).toEqual([]);
  });
  it("moves nothing where the consent could not be written, and says so to whoever asked", async () => {
    db.put("testers", row(GUEST));
    db.state.fail.push({ table: "testers", op: "upsert", error: { code: "XX000", message: "no" } });
    await expect(carryTester(db.asClient(), GUEST, ACCOUNT, { remember: false })).rejects.toMatchObject({ message: "no" });
    expect(testers()).toMatchObject([{ user_id: GUEST }]);
  });
});
