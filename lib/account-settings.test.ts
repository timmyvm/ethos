import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Settings' account page (#479), with the Supabase client faked the way
 * lib/auth-existing.test.ts fakes it: each call answers as GoTrue does,
 * and every action is driven through its success and its failures.
 */

type Err = { message: string; status?: number };

const fake = vi.hoisted(() => ({
  session: null as null | { access_token: string; user: Record<string, unknown> },
  user: null as null | Record<string, unknown>,
  getUserError: null as null | { message: string },
  updateError: null as null | Err,
  signInError: null as null | Err,
  linkError: null as null | Err,
  signOutError: null as null | Err,
  throwOnLink: false,
  calls: [] as { call: string; args: unknown }[],
}));

vi.mock("./supabase-browser", () => {
  const auth = {
    getSession: async () => ({ data: { session: fake.session } }),
    getUser: async () => ({ data: { user: fake.getUserError ? null : fake.user }, error: fake.getUserError }),
    updateUser: async (attrs: unknown, o?: unknown) => {
      fake.calls.push({ call: "updateUser", args: { attrs, o } });
      return { data: { user: null }, error: fake.updateError };
    },
    signInWithPassword: async (args: unknown) => {
      fake.calls.push({ call: "signInWithPassword", args });
      return { data: {}, error: fake.signInError };
    },
    linkIdentity: async (args: unknown) => {
      fake.calls.push({ call: "linkIdentity", args });
      if (fake.throwOnLink) throw new Error("network");
      return { data: {}, error: fake.linkError };
    },
    signOut: async (args: unknown) => {
      fake.calls.push({ call: "signOut", args });
      return { error: fake.signOutError };
    },
  };
  return {
    supabaseBrowser: () => ({ auth }),
    currentSession: async () => null,
    sessionToken: async () => null,
    ensureSession: async () => null,
  };
});

import {
  accountView,
  appleStillBills,
  setPasswordLine,
  changeEmail,
  changePassword,
  linkGoogle,
  readAccount,
  signOutEverywhere,
} from "./account-settings";
import { OAUTH_KEY, settingsLanding } from "./auth";
import { planView, settledPlan } from "./plan-view";
import type { AppleRow, ProfileRow } from "./client-data";

const store = new Map<string, string>();
beforeEach(() => {
  fake.session = null;
  fake.user = null;
  fake.getUserError = null;
  fake.updateError = null;
  fake.signInError = null;
  fake.linkError = null;
  fake.signOutError = null;
  fake.throwOnLink = false;
  fake.calls = [];
  store.clear();
  vi.stubGlobal("window", { location: { origin: "https://speakethos.com", pathname: "/settings/account", search: "" } });
  vi.stubGlobal("sessionStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
});
afterEach(() => vi.unstubAllGlobals());

const EMAIL_USER = {
  email: "tim@example.com",
  is_anonymous: false,
  identities: [{ provider: "email" }],
  app_metadata: { provider: "email", providers: ["email"] },
  user_metadata: {},
};
const GOOGLE_USER = {
  email: "tim@example.com",
  is_anonymous: false,
  identities: [{ provider: "google" }],
  app_metadata: { provider: "google", providers: ["google"] },
  user_metadata: {},
};

describe("what the account holds", () => {
  it("reads an email account: a password, no Google", () => {
    expect(accountView(EMAIL_USER)).toEqual({ kind: "account", email: "tim@example.com", pendingEmail: null, google: false, apple: false, password: true, guestLogin: false });
  });

  it("reads an account made with Apple as having no password until one is set (plan C2)", () => {
    const apple = { email: "x7@privaterelay.appleid.com", is_anonymous: false, identities: [{ provider: "apple" }], app_metadata: { provider: "apple", providers: ["apple"] }, user_metadata: {} };
    expect(accountView(apple)).toMatchObject({ kind: "account", apple: true, google: false, password: false });
    expect(accountView({ ...apple, user_metadata: { password_set: true } })).toMatchObject({ apple: true, password: true });
    // Apple linked to an email account: both ways in.
    expect(accountView({ ...EMAIL_USER, identities: [{ provider: "email" }, { provider: "apple" }] })).toMatchObject({ apple: true, password: true });
    // Known from the provider list alone, as Google is.
    expect(accountView({ email: "a@b.co", is_anonymous: false, identities: [], app_metadata: { providers: ["apple"] } })).toMatchObject({ apple: true, password: false });
  });

  it("names the ways in on the set-a-password line", () => {
    expect(setPasswordLine({ google: true, apple: false })).toBe("Set a password to sign in with your email as well as Google.");
    expect(setPasswordLine({ google: false, apple: true })).toBe("Set a password to sign in with your email as well as Apple.");
    expect(setPasswordLine({ google: true, apple: true })).toBe("Set a password to sign in with your email as well as Apple and Google.");
  });

  it("knows an account the guest login made, by the server's flag and its own address (docs/guest-login.md)", () => {
    const id = "0e5b1d3c-4a2f-4c6e-9b8a-7d1e2f3a4b01";
    const guest = { ...EMAIL_USER, id, email: `guest-${id}@guest.speakethos.com`, app_metadata: { provider: "email", guest_login: true } };
    expect(accountView(guest)).toMatchObject({ kind: "account", guestLogin: true });
    // user_metadata is the person's to write: it never makes an account a guest.
    expect(accountView({ ...EMAIL_USER, id, user_metadata: { guest_login: true } }).guestLogin).toBe(false);
    expect(accountView({ is_anonymous: true }).guestLogin).toBe(false);
  });

  it("reads a Google-only account as having no password until one is set", () => {
    expect(accountView(GOOGLE_USER)).toMatchObject({ google: true, password: false });
    expect(accountView({ ...GOOGLE_USER, user_metadata: { password_set: true } })).toMatchObject({ google: true, password: true });
  });

  it("reads both ways in when Google is linked to an email account", () => {
    expect(accountView({ ...EMAIL_USER, identities: [{ provider: "email" }, { provider: "google" }] })).toMatchObject({ google: true, password: true });
  });

  it("counts a password on an account with no Google, whatever its identities say", () => {
    // A guest who saved with an email may list no email identity: a password is still its only way in.
    expect(accountView({ email: "a@b.co", is_anonymous: false, identities: [], app_metadata: {} })).toMatchObject({ password: true, google: false });
  });

  it("names an email change still waiting on its link", () => {
    expect(accountView({ ...EMAIL_USER, new_email: "new@example.com" }).pendingEmail).toBe("new@example.com");
    expect(accountView({ ...EMAIL_USER, new_email: "tim@example.com" }).pendingEmail).toBeNull();
  });

  it("tells a guest and no session apart, and offers neither anything", () => {
    expect(accountView({ is_anonymous: true })).toMatchObject({ kind: "guest", google: false, password: false });
    expect(accountView(null).kind).toBe("none");
  });

  it("reads the server's user, and keeps the session's when the server cannot answer", async () => {
    fake.session = { access_token: "t", user: { ...EMAIL_USER, email: "old@example.com" } };
    fake.user = { ...EMAIL_USER, new_email: "new@example.com" };
    expect(await readAccount()).toMatchObject({ email: "tim@example.com", pendingEmail: "new@example.com" });
    fake.getUserError = { message: "fetch failed" };
    expect(await readAccount()).toMatchObject({ email: "old@example.com", pendingEmail: null });
    fake.session = null;
    expect((await readAccount())?.kind).toBe("none");
  });
});

describe("changing the email", () => {
  it("sends the link and says to check the inbox, coming back to the account page", async () => {
    const r = await changeEmail(" new@example.com ", "tim@example.com");
    expect(r).toEqual({ ok: true, checkInbox: true });
    const sent = fake.calls.find((c) => c.call === "updateUser")!.args as { attrs: { email: string }; o: { emailRedirectTo: string } };
    expect(sent.attrs).toEqual({ email: "new@example.com" });
    expect(sent.o.emailRedirectTo).toBe("https://speakethos.com/auth/callback?changed=email&next=%2Fsettings%2Faccount");
  });

  it("checks the address before the server sees it", async () => {
    expect(await changeEmail("not an email", "tim@example.com")).toMatchObject({ ok: false, field: "email" });
    expect(await changeEmail("TIM@example.com", "tim@example.com")).toEqual({ ok: false, error: "That's the email you have now.", field: "email" });
    expect(fake.calls).toEqual([]);
  });

  it("says when another account has the address", async () => {
    fake.updateError = { message: "A user with this email address has already been registered", status: 422 };
    expect(await changeEmail("taken@example.com", "tim@example.com")).toEqual({ ok: false, error: "Another Ethos account has that email.", field: "email" });
  });

  it("says a slow email server's link may still come", async () => {
    fake.updateError = { message: "Error sending email change email: context deadline exceeded" };
    expect(await changeEmail("new@example.com", "tim@example.com")).toMatchObject({ ok: true, checkInbox: true, note: expect.stringMatching(/slow/) });
  });

  it("puts any other failure in plain words", async () => {
    fake.updateError = { message: "For security purposes, you can only request this after 30 seconds. Too many requests" };
    expect(await changeEmail("new@example.com", "tim@example.com")).toEqual({ ok: false, error: "Too many tries in a row. Give it a minute." });
  });
});

describe("changing the password", () => {
  const change = { email: "tim@example.com", current: "old horse battery", next: "a new long phrase" };

  it("checks the password now, then sets the new one and marks the account as holding one", async () => {
    expect(await changePassword(change)).toEqual({ ok: true });
    expect(fake.calls.map((c) => c.call)).toEqual(["signInWithPassword", "updateUser"]);
    expect(fake.calls[0].args).toEqual({ email: "tim@example.com", password: "old horse battery" });
    expect((fake.calls[1].args as { attrs: unknown }).attrs).toEqual({ password: "a new long phrase", data: { password_set: true } });
  });

  it("refuses a wrong password now without touching the password", async () => {
    fake.signInError = { message: "Invalid login credentials", status: 400 };
    expect(await changePassword(change)).toEqual({ ok: false, error: "That isn't the password you have now.", field: "current" });
    expect(fake.calls.map((c) => c.call)).toEqual(["signInWithPassword"]);
  });

  it("asks for the password now, a long enough new one, and a different one, before the server", async () => {
    expect(await changePassword({ ...change, current: "" })).toMatchObject({ ok: false, field: "current" });
    expect(await changePassword({ ...change, next: "short" })).toMatchObject({ ok: false, field: "password" });
    expect(await changePassword({ ...change, next: change.current })).toMatchObject({ ok: false, field: "password" });
    expect(fake.calls).toEqual([]);
  });

  it("gives a Google-only account its first password with no password to check", async () => {
    expect(await changePassword({ email: "tim@example.com", next: "a new long phrase" })).toEqual({ ok: true });
    expect(fake.calls.map((c) => c.call)).toEqual(["updateUser"]);
  });

  it("says the server's refusal in plain words", async () => {
    fake.updateError = { message: "New password should be different from the old password.", status: 422 };
    expect(await changePassword(change)).toEqual({ ok: false, error: "That's the password you have now. Pick a new one." });
    fake.updateError = { message: "Password update requires reauthentication", status: 401 };
    expect(await changePassword(change)).toEqual({ ok: false, error: "Sign out and back in, then change it." });
  });
});

describe("linking Google", () => {
  it("goes to Google and comes back to the account page, the attempt remembered", async () => {
    expect(await linkGoogle()).toEqual({ ok: true });
    const sent = fake.calls[0].args as { provider: string; options: { redirectTo: string } };
    expect(sent.provider).toBe("google");
    expect(sent.options.redirectTo).toBe("https://speakethos.com/auth/callback?linked=google&next=%2Fsettings%2Faccount");
    expect(JSON.parse(store.get(OAUTH_KEY)!)).toMatchObject({ from: "/settings/account", mode: "signin" });
  });

  it("forgets the attempt when the server refuses or the call throws", async () => {
    fake.linkError = { message: "Manual linking is disabled" };
    expect(await linkGoogle()).toEqual({ ok: false, error: "Ethos can't link Google yet." });
    expect(store.has(OAUTH_KEY)).toBe(false);
    fake.linkError = null;
    fake.throwOnLink = true;
    expect(await linkGoogle()).toEqual({ ok: false, error: "Google didn't open. Try again." });
    expect(store.has(OAUTH_KEY)).toBe(false);
  });
});

describe("signing out everywhere", () => {
  it("signs every session out, this one included", async () => {
    expect(await signOutEverywhere()).toEqual({ ok: true });
    expect(fake.calls[0]).toEqual({ call: "signOut", args: { scope: "global" } });
  });

  it("says this phone is still signed in when it fails", async () => {
    fake.signOutError = { message: "Internal Server Error", status: 500 };
    expect(await signOutEverywhere()).toEqual({ ok: false, error: "That didn't go through, so you're still signed in. Try again." });
  });

  /* #508 review: a plain sign-out cleared these and this one did not, and
     the page leaves for /signin, where nothing else would. */
  describe("what this phone kept for the account", () => {
    const disk = new Map<string, string>();
    const kept = () => {
      disk.clear();
      disk.set("ethos.held", JSON.stringify({ v: 1, owner: "user-a", items: { profile: { display_name: "Tim" } } }));
      disk.set("ethos.cue", JSON.stringify({ text: "a sentence of their own words" }));
      disk.set("ethos.cue.skipped", "1");
      disk.set("ethos.say.v1", JSON.stringify({ uid: "user-a", states: { "c:1": { step: 1, due: "2026-11-20", at: "2026-11-18T08:00:00.000Z" } } }));
      disk.set("ethos.theme", "dark");
      vi.stubGlobal("localStorage", {
        getItem: (k: string) => disk.get(k) ?? null,
        setItem: (k: string, v: string) => void disk.set(k, v),
        removeItem: (k: string) => void disk.delete(k),
      });
    };

    it("goes with it: the numbers kept between opens, the carried cue and Say it better's test", async () => {
      kept();
      expect(await signOutEverywhere()).toEqual({ ok: true });
      expect(disk.has("ethos.held")).toBe(false);
      expect(disk.has("ethos.cue")).toBe(false);
      expect(disk.has("ethos.cue.skipped")).toBe(false);
      expect(disk.has("ethos.say.v1")).toBe(false);
      // The phone's own settings are not the account's.
      expect(disk.get("ethos.theme")).toBe("dark");
    });

    it("stays when the sign-out failed, since this phone is still signed in", async () => {
      kept();
      fake.signOutError = { message: "Internal Server Error", status: 500 };
      await signOutEverywhere();
      expect(disk.has("ethos.held")).toBe(true);
      expect(disk.has("ethos.cue")).toBe(true);
      expect(disk.has("ethos.say.v1")).toBe(true);
    });
  });
});

describe("where a Settings round trip lands", () => {
  it("reads an email change's first link and its last", () => {
    const half = "https://speakethos.com/auth/callback?changed=email&next=%2Fsettings%2Faccount#message=Confirmation+link+accepted.+Please+proceed+to+confirm+link+sent+to+the+other+email";
    expect(settingsLanding(half)).toEqual({ kind: "email", step: "half" });
    expect(settingsLanding("https://speakethos.com/auth/callback?changed=email#access_token=x")).toEqual({ kind: "email", step: "done" });
  });

  it("reads Google's return from linking, and nothing else", () => {
    expect(settingsLanding("https://speakethos.com/auth/callback?linked=google")).toEqual({ kind: "google" });
    expect(settingsLanding("https://speakethos.com/auth/callback?resent=1")).toBeNull();
    expect(settingsLanding("not a url")).toBeNull();
  });
});

describe("an App Store plan that still bills (plan C2, C10)", () => {
  const now = new Date("2026-12-20T00:00:00Z");
  const day = 86400_000;
  const row = (patch: Record<string, unknown> = {}) => ({
    expires_at: new Date(now.getTime() + 10 * day).toISOString(),
    grace_until: null,
    billing_retry: false,
    revoked_at: null,
    auto_renew: true,
    ...patch,
  });

  it("bills while it renews: running, in its grace period, or retrying a declined renewal", () => {
    expect(appleStillBills([row()], now)).toBe(true);
    const lapsed = new Date(now.getTime() - day).toISOString();
    expect(appleStillBills([row({ expires_at: lapsed, billing_retry: true, grace_until: new Date(now.getTime() + 5 * day).toISOString() })], now)).toBe(true);
    expect(appleStillBills([row({ expires_at: lapsed, billing_retry: true })], now)).toBe(true);
  });

  it("bills no more once it is set not to renew, refunded or expired", () => {
    expect(appleStillBills([row({ auto_renew: false })], now)).toBe(false);
    expect(appleStillBills([row({ revoked_at: now.toISOString() })], now)).toBe(false);
    // Expired: past its end and past the backstop's 3 days (lib/apple-plan.ts PREMIUM_BACKSTOP_MS) with no retry.
    expect(appleStillBills([row({ expires_at: new Date(now.getTime() - 3 * day - 3_600_000).toISOString() })], now)).toBe(false);
    expect(appleStillBills([row({ expires_at: new Date(now.getTime() - 30 * day).toISOString() })], now)).toBe(false);
    expect(appleStillBills([], now)).toBe(false);
  });

  /*
   * #809's row (app-store-stub's `lapsedRenews`): an hour past its end
   * with auto-renew on and no retry, because the notice saying Apple
   * renewed it, or is retrying the charge, has not landed. Settings, Plan
   * says Billed by Apple and Help says cancel with Apple, so it still
   * bills here too (#811), for as long as its backstop runs.
   */
  it("bills an hour past its end with auto-renew on, while the renewal's notice is on its way", () => {
    const hour = 3_600_000;
    expect(appleStillBills([row({ expires_at: new Date(now.getTime() - hour).toISOString() })], now)).toBe(true);
    expect(appleStillBills([row({ expires_at: new Date(now.getTime() - day).toISOString() })], now)).toBe(true);
    expect(appleStillBills([row({ expires_at: new Date(now.getTime() - 3 * day + hour).toISOString() })], now)).toBe(true);
    // Not once it is set to end, or refunded, in the same hour.
    expect(appleStillBills([row({ expires_at: new Date(now.getTime() - hour).toISOString(), auto_renew: false })], now)).toBe(false);
    expect(appleStillBills([row({ expires_at: new Date(now.getTime() - hour).toISOString(), revoked_at: now.toISOString() })], now)).toBe(false);
  });

  /*
   * Privacy and data's line and Manage subscription (C10) against Settings,
   * Plan's and Help's plan (lib/plan-view.ts `settledPlan`, #809, #810),
   * for the account each row belongs to: Premium the App Store wrote, to
   * the row's end plus the backstop. Wherever those two name Apple as
   * billing (an App Store plan that is not set to end), the delete
   * confirm says it keeps billing, and nowhere else.
   */
  it("says it keeps billing exactly where Settings, Plan and Help name a plan Apple bills", () => {
    const hour = 3_600_000;
    const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();
    const rows: [string, Partial<AppleRow>][] = [
      ["running", {}],
      ["set to end", { auto_renew: false }],
      ["in its grace period", { expires_at: ago(2 * day), billing_retry: true, grace_until: new Date(now.getTime() + 5 * day).toISOString() }],
      ["retried without grace", { expires_at: ago(20 * day), billing_retry: true, grace_until: ago(4 * day) }],
      ["an hour past its end, renewing", { expires_at: ago(hour) }],
      ["a day past its end, renewing", { expires_at: ago(day) }],
      ["past its backstop, renewing", { expires_at: ago(3 * day + hour) }],
      ["an hour past its end, set to end", { expires_at: ago(hour), auto_renew: false }],
      ["refunded", { revoked_at: ago(hour) }],
      ["refunded past its end", { expires_at: ago(hour), revoked_at: ago(hour) }],
    ];
    let billed = 0;
    for (const [name, patch] of rows) {
      const r = { ...row(), ...patch } as AppleRow;
      const end = Date.parse(r.expires_at as string);
      const profile: ProfileRow = { display_name: "Tim", premium: true, premium_until: new Date(end + 3 * day).toISOString(), equipped_pose: null };
      const plan = settledPlan(planView(profile, null, now, r), profile, r, now);
      const apple = plan.kind === "apple" && plan.apple !== null && plan.apple.state !== "ending";
      expect(appleStillBills([r], now), name).toBe(apple);
      billed += apple ? 1 : 0;
    }
    // Both sides were reached.
    expect(billed).toBeGreaterThan(0);
    expect(billed).toBeLessThan(rows.length);
  });

  it("is one plan among several: an expired one beside a running one still bills", () => {
    expect(appleStillBills([row({ expires_at: new Date(now.getTime() - 30 * day).toISOString(), auto_renew: false }), row()], now)).toBe(true);
  });
});
