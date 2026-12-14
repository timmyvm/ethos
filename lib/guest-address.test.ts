import { describe, expect, it } from "vitest";
import {
  GUEST_LOGIN_EMAIL,
  RESERVED_LINE,
  guestAddressFor,
  isGuestAccount,
  isGuestLoginEmail,
  reservedEmail,
  withoutGuestAccounts,
} from "./guest-address";

/* The guest login's addresses (docs/guest-login.md). */

const ID = "0e5b1d3c-4a2f-4c6e-9b8a-7d1e2f3a4b01";

describe("the guest login's address", () => {
  it("is guest@speakethos.com, typed any way", () => {
    expect(GUEST_LOGIN_EMAIL).toBe("guest@speakethos.com");
    for (const typed of ["guest@speakethos.com", " Guest@SpeakEthos.com ", "GUEST@SPEAKETHOS.COM"]) {
      expect(isGuestLoginEmail(typed)).toBe(true);
    }
    for (const other of ["guest@speakethos.co", "guests@speakethos.com", "guest@guest.speakethos.com", "", null, undefined]) {
      expect(isGuestLoginEmail(other)).toBe(false);
    }
  });
});

describe("reserved addresses", () => {
  it("are the guest login and everything at guest.speakethos.com", () => {
    for (const addr of [
      "guest@speakethos.com",
      "Guest@SpeakEthos.com",
      guestAddressFor(ID),
      "anyone@guest.speakethos.com",
      "x@mail.guest.speakethos.com",
      " SOMEONE@GUEST.SPEAKETHOS.COM ",
    ]) {
      expect(reservedEmail(addr), addr).toBe(true);
    }
  });

  it("leave every other address alone, speakethos.com's own included", () => {
    for (const addr of [
      "hello@speakethos.com",
      "tim@example.com",
      "guest@example.com",
      "a@notguest.speakethos.com",
      "guest.speakethos.com@example.com",
      "",
      null,
      undefined,
    ]) {
      expect(reservedEmail(addr), String(addr)).toBe(false);
    }
  });

  it("are refused in one plain line", () => {
    expect(RESERVED_LINE).toBe("That address is reserved. Use another email.");
    expect(RESERVED_LINE).not.toMatch(/—/);
  });
});

describe("a guest account", () => {
  const made = { id: ID, email: guestAddressFor(ID), app_metadata: { provider: "email", guest_login: true } };

  it("names its own id in its address", () => {
    expect(guestAddressFor(ID)).toBe(`guest-${ID}@guest.speakethos.com`);
    expect(guestAddressFor(ID.toUpperCase())).toBe(guestAddressFor(ID));
  });

  it("is one the server flagged in app_metadata, at its own id's address", () => {
    expect(isGuestAccount(made)).toBe(true);
  });

  it("is never read from user_metadata, which a person can write", () => {
    expect(isGuestAccount({ ...made, app_metadata: {}, user_metadata: { guest_login: true } } as never)).toBe(false);
  });

  it("needs both the flag and the address", () => {
    // A real account that somehow carries the flag.
    expect(isGuestAccount({ ...made, email: "tim@example.com" })).toBe(false);
    // Another account's guest address.
    expect(isGuestAccount({ ...made, email: guestAddressFor("0e5b1d3c-4a2f-4c6e-9b8a-7d1e2f3a4b02") })).toBe(false);
    // The address with no flag, or a flag that is not true.
    expect(isGuestAccount({ ...made, app_metadata: {} })).toBe(false);
    expect(isGuestAccount({ ...made, app_metadata: { guest_login: "true" } })).toBe(false);
    expect(isGuestAccount(null)).toBe(false);
    expect(isGuestAccount({ id: ID, email: null, app_metadata: { guest_login: true } })).toBe(false);
  });
});

describe("counts that leave guest accounts out", () => {
  it("drop only the guest accounts' rows", () => {
    const rows = [{ user_id: "a" }, { user_id: "g" }, { user_id: null }, { user_id: "b" }];
    expect(withoutGuestAccounts(rows, new Set(["g"]))).toEqual([{ user_id: "a" }, { user_id: null }, { user_id: "b" }]);
  });

  it("keep everything when the list could not be read", () => {
    const rows = [{ user_id: "a" }, { user_id: "g" }];
    expect(withoutGuestAccounts(rows, null)).toBe(rows);
  });
});
