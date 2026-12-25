import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The guest login in the browser (docs/guest-login.md): typed into the
 * sign-in or sign-up form it goes to /api/guest and never to the auth
 * server, the session that comes back is set as the auth client's own,
 * a guest account's sign-out is Delete my account, and no reserved
 * address is ever sent a sign-up, a link or a reset.
 */

const GUEST_ID = "0e5b1d3c-4a2f-4c6e-9b8a-7d1e2f3a4b01";

const fake = vi.hoisted(() => ({
  session: null as null | { access_token: string; user: Record<string, unknown> },
  anonymous: false,
  calls: [] as string[],
  setSessionArgs: [] as unknown[],
}));

vi.mock("./supabase-browser", () => ({
  supabaseBrowser: () => ({
    auth: {
      getSession: async () => ({ data: { session: fake.session } }),
      getUser: async () => ({ data: { user: { id: "u", is_anonymous: fake.anonymous } } }),
      signInWithPassword: async () => {
        fake.calls.push("signInWithPassword");
        return { data: {}, error: null };
      },
      signUp: async () => {
        fake.calls.push("signUp");
        return { data: {}, error: null };
      },
      updateUser: async () => {
        fake.calls.push("updateUser");
        return { data: {}, error: null };
      },
      resetPasswordForEmail: async () => {
        fake.calls.push("resetPasswordForEmail");
        return { data: {}, error: null };
      },
      resend: async () => {
        fake.calls.push("resend");
        return { data: {}, error: null };
      },
      setSession: async (s: unknown) => {
        fake.calls.push("setSession");
        fake.setSessionArgs.push(s);
        return { data: { session: { ...(s as object), user: { id: "new" } } }, error: null };
      },
      signOut: async () => {
        fake.calls.push("signOut");
        return { error: null };
      },
    },
  }),
}));

import { createAccount, GUEST_SIGN_OUT_LINE, sendReset, signIn, signInExisting, signOutGuest } from "./auth";
import { changeEmail } from "./account-settings";
import { AUTH_NOTE, noteFor } from "./auth-landing";
import { RESERVED_LINE, guestAddressFor } from "./guest-address";

type Sent = { url: string; method: string; headers: Record<string, string>; body: unknown };
let sent: Sent[];
let store: Map<string, string>;
let answers: Record<string, { status: number; body: unknown }>;

beforeEach(() => {
  fake.session = null;
  fake.anonymous = false;
  fake.calls.length = 0;
  fake.setSessionArgs.length = 0;
  sent = [];
  answers = {
    "/api/guest": { status: 200, body: { ok: true, replaced: false, session: { access_token: "at-new", refresh_token: "rt-new" } } },
    "/api/account": { status: 200, body: { ok: true } },
  };
  store = new Map([
    ["ethos.prefs", "{}"],
    ["ethos.onboarding", "{}"],
    ["sb-supabase-auth-token", "kept"],
  ]);
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() {
      return store.size;
    },
  });
  // Object.keys(localStorage) reads own keys: give the stub them.
  vi.stubGlobal(
    "localStorage",
    new Proxy(globalThis.localStorage as object, {
      ownKeys: () => [...store.keys()],
      getOwnPropertyDescriptor: (_t, k) => (store.has(String(k)) ? { enumerable: true, configurable: true, value: store.get(String(k)) } : undefined),
    })
  );
  vi.stubGlobal("sessionStorage", { getItem: () => null, setItem: () => {}, removeItem: () => {} });
  vi.stubGlobal("indexedDB", { deleteDatabase: (name: string) => fake.calls.push(`deleteDatabase:${name}`) });
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    const headers = Object.fromEntries(Object.entries((init.headers ?? {}) as Record<string, string>));
    sent.push({ url, method: init.method ?? "GET", headers, body: init.body ? JSON.parse(String(init.body)) : null });
    const a = answers[url] ?? { status: 404, body: {} };
    return new Response(JSON.stringify(a.body), { status: a.status, headers: { "Content-Type": "application/json" } });
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const guestSession = () => ({
  access_token: "at-guest",
  user: { id: GUEST_ID, email: guestAddressFor(GUEST_ID), app_metadata: { guest_login: true } },
});

/** A real account; its own user_metadata claims to be a guest, which the person can write. */
const realSession = () => ({
  access_token: "at-real",
  user: { id: "real", email: "tim@example.com", app_metadata: {}, user_metadata: { guest_login: true } },
});

describe("signing in with the guest login", () => {
  it("goes to /api/guest, never the auth server, and sets the session it is given", async () => {
    const r = await signIn("Guest@SpeakEthos.com", "the phrase");
    expect(r).toEqual({ ok: true, account: "guest" });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ url: "/api/guest", method: "POST", body: { email: "guest@speakethos.com", password: "the phrase" } });
    expect(sent[0].headers.Authorization).toBeUndefined();
    expect(fake.calls).not.toContain("signInWithPassword");
    expect(fake.setSessionArgs).toEqual([{ access_token: "at-new", refresh_token: "rt-new" }]);
  });

  it("lands with the guest note", () => {
    expect(noteFor("signin", "guest")).toBe("guest");
    expect(noteFor("signup", "guest")).toBe("guest");
    expect(AUTH_NOTE.guest).toEqual({ title: "You’re signed in", line: "This is a new guest account" });
  });

  it("from a guest account: sends that session so the server deletes it, then empties the phone", async () => {
    fake.session = guestSession();
    answers["/api/guest"].body = { ok: true, replaced: true, session: { access_token: "at-new", refresh_token: "rt-new" } };
    expect((await signIn("guest@speakethos.com", "the phrase")).ok).toBe(true);
    expect(sent[0].headers.Authorization).toBe("Bearer at-guest");
    expect([...store.keys()]).toEqual(["sb-supabase-auth-token"]);
    expect(fake.calls).toContain("deleteDatabase:ethos-outbox");
  });

  it("from a real account: sends no session, and empties the phone of it, its held recordings kept for it", async () => {
    fake.session = realSession();
    store.set("ethos.held", '{"numbers":"the last person\'s"}');
    store.set("ethos.cue", '{"cue":"a sentence of their own words"}');
    expect((await signIn("guest@speakethos.com", "the phrase")).ok).toBe(true);
    expect(sent[0].headers.Authorization).toBeUndefined();
    // Nothing of the last account is the new guest account's to show.
    expect([...store.keys()]).toEqual(["sb-supabase-auth-token"]);
    // Its recordings still waiting to send are parked for it (rep-outbox `ownedBy`), never sent as the guest.
    expect(fake.calls).not.toContain("deleteDatabase:ethos-outbox");
    expect(fake.calls.indexOf("setSession")).toBeGreaterThan(-1);
  });

  it("from an anonymous session: the same, before the new session is set", async () => {
    fake.session = { access_token: "at-anon", user: { id: "anon", email: null, is_anonymous: true, app_metadata: {} } };
    store.set("ethos.scored.left", "2");
    const removeItem = globalThis.localStorage.removeItem.bind(globalThis.localStorage);
    globalThis.localStorage.removeItem = (k: string) => {
      fake.calls.push(`remove:${k}`);
      removeItem(k);
    };
    expect((await signIn("guest@speakethos.com", "the phrase")).ok).toBe(true);
    expect(sent[0].headers.Authorization).toBeUndefined();
    expect([...store.keys()]).toEqual(["sb-supabase-auth-token"]);
    const lastRemoved = fake.calls.findLastIndex((c) => c.startsWith("remove:"));
    expect(lastRemoved).toBeGreaterThan(-1);
    expect(lastRemoved).toBeLessThan(fake.calls.indexOf("setSession"));
  });

  it("from no session: leaves the phone as a sign-in does", async () => {
    expect((await signIn("guest@speakethos.com", "the phrase")).ok).toBe(true);
    expect(store.has("ethos.prefs")).toBe(true);
  });

  it("says the server's line on a refusal, and sets nothing", async () => {
    answers["/api/guest"] = { status: 401, body: { error: "That email and password don’t match. Try again." } };
    expect(await signIn("guest@speakethos.com", "nope")).toEqual({
      ok: false,
      error: "That email and password don’t match. Try again.",
      field: "password",
    });
    answers["/api/guest"] = { status: 429, body: { error: "Too many tries in a row. Try again in about 40 minutes." } };
    expect(await signIn("guest@speakethos.com", "nope")).toEqual({
      ok: false,
      error: "Too many tries in a row. Try again in about 40 minutes.",
    });
    expect(fake.calls).not.toContain("setSession");
  });

  it("asks for the password before anything is sent", async () => {
    expect(await signIn("guest@speakethos.com", "")).toMatchObject({ ok: false, field: "password" });
    expect(sent).toEqual([]);
  });
});

describe("nobody signs up with a reserved address", () => {
  it("a sign-up with the guest login signs in with it instead", async () => {
    const r = await createAccount("guest@speakethos.com", "the phrase");
    expect(r).toEqual({ ok: true, account: "guest" });
    expect(fake.calls).not.toContain("signUp");
    expect(sent[0].url).toBe("/api/guest");
  });

  it("a guest's email-only save asks for the guest login's password, and that signs in with it", async () => {
    /* who it is comes from the session this phone holds (lib/auth.ts createAccount) */
    fake.session = { access_token: "at-guest", user: { id: "u", is_anonymous: true } };
    expect(await createAccount("guest@speakethos.com", "")).toEqual({ ok: false, existing: true, field: "password" });
    expect(fake.calls).not.toContain("updateUser");
    expect(await signInExisting("guest@speakethos.com", "the phrase")).toEqual({ ok: true, account: "guest" });
    expect(fake.calls).not.toContain("signInWithPassword");
    expect(fake.calls).not.toContain("resend");
  });

  it("any address at guest.speakethos.com is refused, before the auth server is asked", async () => {
    for (const anonymous of [false, true]) {
      fake.anonymous = anonymous;
      expect(await createAccount(guestAddressFor(GUEST_ID), "a long enough phrase")).toEqual({
        ok: false,
        error: RESERVED_LINE,
        field: "email",
      });
      expect(await createAccount("someone@guest.speakethos.com", "a long enough phrase")).toMatchObject({ error: RESERVED_LINE });
    }
    expect(fake.calls).toEqual([]);
    expect(sent).toEqual([]);
  });

  it("no reset goes to one", async () => {
    for (const addr of ["guest@speakethos.com", guestAddressFor(GUEST_ID), "x@guest.speakethos.com"]) {
      expect(await sendReset(addr)).toEqual({ ok: false, error: RESERVED_LINE, field: "email" });
    }
    expect(fake.calls).not.toContain("resetPasswordForEmail");
    expect((await sendReset("tim@example.com")).ok).toBe(true);
    expect(fake.calls).toContain("resetPasswordForEmail");
  });

  it("no account moves to one", async () => {
    for (const addr of ["guest@speakethos.com", "x@guest.speakethos.com"]) {
      expect(await changeEmail(addr, "tim@example.com")).toEqual({ ok: false, error: RESERVED_LINE, field: "email" });
    }
    expect(fake.calls).not.toContain("updateUser");
  });
});

describe("signing out of a guest account", () => {
  it("is said first, in one line", () => {
    expect(GUEST_SIGN_OUT_LINE).toBe("Signing out deletes this guest account and its recordings.");
    expect(GUEST_SIGN_OUT_LINE).not.toMatch(/—/);
  });

  it("asks the guest-only route to delete the session's account, then empties the phone", async () => {
    fake.session = guestSession();
    await signOutGuest();
    expect(sent).toEqual([{ url: "/api/guest", method: "DELETE", headers: { Authorization: "Bearer at-guest" }, body: null }]);
    expect(fake.calls).toContain("signOut");
    expect([...store.keys()]).toEqual(["sb-supabase-auth-token"]);
    expect(fake.calls).toContain("deleteDatabase:ethos-outbox");
  });

  it("only signs out a real account the session holds at the tap: nothing is asked to be deleted", async () => {
    // Settings drew a guest account; another tab has since signed in to a real one.
    fake.session = realSession();
    await signOutGuest();
    expect(sent).toEqual([]);
    expect(sent.some((r) => r.url === "/api/account")).toBe(false);
    expect(fake.calls).toContain("signOut");
    expect(store.has("ethos.prefs")).toBe(true);
    expect(fake.calls).not.toContain("deleteDatabase:ethos-outbox");
  });

  it("only signs out when the server says the account is not a guest (409), the phone kept", async () => {
    fake.session = guestSession();
    answers["/api/guest"] = { status: 409, body: { error: "That isn’t a guest account, so nothing was deleted." } };
    await signOutGuest();
    expect(sent.map((r) => `${r.method} ${r.url}`)).toEqual(["DELETE /api/guest"]);
    expect(fake.calls).toContain("signOut");
    expect(store.has("ethos.prefs")).toBe(true);
    expect(fake.calls).not.toContain("deleteDatabase:ethos-outbox");
  });

  it("still signs out when the delete does not go through, leaving the account to the sweep", async () => {
    fake.session = guestSession();
    answers["/api/guest"] = { status: 502, body: { error: "That didn’t go through. Try again." } };
    await signOutGuest();
    expect(fake.calls).toContain("signOut");
    expect([...store.keys()]).toEqual(["sb-supabase-auth-token"]);
  });

  it("never calls Delete my account's route, whose session check is the only one it has", async () => {
    for (const session of [guestSession(), realSession(), null]) {
      fake.session = session;
      await signOutGuest();
    }
    expect(sent.some((r) => r.url === "/api/account")).toBe(false);
  });
});
