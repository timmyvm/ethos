import { describe, expect, it } from "vitest";
import { sandboxGrant, sandboxOpen } from "./apple-sandbox";

/** Who a sandbox purchase gives Premium to (review fix, security F2). */

const ID = "6f1c2b9e-0d4a-4c1e-9a77-3b2f5e8d1c40";
const GUEST = "a1a1a1a1-1111-4111-8111-111111111111";
const me = { id: ID, email: "Me@Example.com", app_metadata: {} };
const guest = { id: GUEST, email: `guest-${GUEST}@guest.speakethos.com`, app_metadata: { guest_login: true } };

describe("sandboxGrant", () => {
  it("gives nothing with nothing set, except to a guest login account", () => {
    expect(sandboxGrant(me, {})).toBeNull();
    expect(sandboxGrant(guest, {})).toBe("guest");
  });

  it("never reads a forged guest flag as a guest", () => {
    expect(sandboxGrant({ ...me, app_metadata: { guest_login: true } }, {})).toBeNull();
  });

  it("lists by address or account id, in any case, split by commas or spaces", () => {
    expect(sandboxGrant(me, { APPLE_SANDBOX_ACCOUNTS: "someone@x.com, me@example.com" })).toBe("listed");
    expect(sandboxGrant(me, { APPLE_SANDBOX_ACCOUNTS: `x@y.z ${ID.toUpperCase()}` })).toBe("listed");
    expect(sandboxGrant(me, { APPLE_SANDBOX_ACCOUNTS: "me@example.co" })).toBeNull();
  });

  it("opens for every account while APPLE_SANDBOX_OPEN is on", () => {
    expect(sandboxGrant(me, { APPLE_SANDBOX_OPEN: "1" })).toBe("open");
    expect(sandboxOpen({ APPLE_SANDBOX_OPEN: "on" })).toBe(true);
    expect(sandboxOpen({ APPLE_SANDBOX_OPEN: "0" })).toBe(false);
    expect(sandboxOpen({})).toBe(false);
  });
});
