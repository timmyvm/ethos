import { afterEach, describe, expect, it, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";
import {
  APP_SCHEME,
  NATIVE_AUTH_OPTIONS,
  NATIVE_CALLBACK,
  NATIVE_RETURN_KEY,
  keepNativeReturn,
  landingHref,
  oauthOptions,
  parseNativeReturn,
  takeNativeReturn,
  webCallbackPath,
} from "./native-oauth";
import { callbackProblem } from "./auth";

/*
 * Google inside the iPhone app (#570): Supabase's address opens in the
 * system browser's sheet and comes back to com.speakethos.app. These are
 * the pure pieces: the options a call takes, reading the address iOS
 * hands back, and where the web view lands.
 */
const ACCESS = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.c2lnbmF0dXJl";
const REFRESH = "v1.Mr5ZpQk3";

describe("oauthOptions", () => {
  it("gives a browser exactly the options it always had", () => {
    expect(oauthOptions("https://speakethos.com/auth/callback?next=%2Fyou", false)).toEqual({
      redirectTo: "https://speakethos.com/auth/callback?next=%2Fyou",
    });
  });

  it("sends the app back to its own scheme, and keeps Supabase from navigating the web view", () => {
    expect(oauthOptions("https://speakethos.com/auth/callback", true)).toEqual({
      redirectTo: "com.speakethos.app://auth/callback",
      skipBrowserRedirect: true,
    });
    expect(NATIVE_CALLBACK).toBe(`${APP_SCHEME}://auth/callback`);
  });
});

describe("webCallbackPath", () => {
  it("keeps the web callback's path and query, and nothing else", () => {
    expect(webCallbackPath("https://speakethos.com/auth/callback?next=%2Fyou%3Fpaywall%3D1")).toBe(
      "/auth/callback?next=%2Fyou%3Fpaywall%3D1"
    );
    expect(webCallbackPath("http://localhost:4191/auth/callback?linked=google&next=%2Fsettings%2Faccount")).toBe(
      "/auth/callback?linked=google&next=%2Fsettings%2Faccount"
    );
    expect(webCallbackPath("/auth/callback")).toBe("/auth/callback");
    expect(webCallbackPath("https://speakethos.com/you")).toBeNull();
    expect(webCallbackPath("https://speakethos.com/auth/callbackx")).toBeNull();
  });
});

describe("parseNativeReturn", () => {
  const CODE = "5f0c2b8e-8a8e-4c55-9d3f-0c7f6a1e2b3c";

  it("takes the PKCE code from the query", () => {
    expect(parseNativeReturn(`com.speakethos.app://auth/callback?code=${CODE}`)).toEqual({ code: CODE, error: null });
  });

  it("reads the fragment too, the query winning, as Supabase does", () => {
    expect(parseNativeReturn(`com.speakethos.app://auth/callback/?code=${CODE}#code=old`)?.code).toBe(CODE);
    expect(parseNativeReturn(`com.speakethos.app://auth/callback#code=${CODE}`)?.code).toBe(CODE);
  });

  it("never reads tokens: the app signs in on PKCE, so tokens came from somewhere else (review, #570)", () => {
    const r = parseNativeReturn(
      `com.speakethos.app://auth/callback#access_token=${ACCESS}&expires_in=3600&refresh_token=${REFRESH}&token_type=bearer`
    );
    expect(r).toEqual({ code: null, error: null });
    expect(JSON.stringify(r)).not.toContain(ACCESS);
  });

  it("carries Supabase's error and no code: a cancel at Google, a Google account that is taken", () => {
    const denied = parseNativeReturn(
      "com.speakethos.app://auth/callback?error=access_denied&error_code=access_denied&error_description=The+user+denied"
    );
    expect(denied).toEqual({
      code: null,
      error: { error: "access_denied", error_code: "access_denied", error_description: "The user denied" },
    });
    const taken = parseNativeReturn(
      "com.speakethos.app://auth/callback#error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked+to+another+user"
    );
    expect(taken?.code).toBeNull();
    expect(taken?.error?.error_code).toBe("identity_already_exists");
    // An error beside a code is still an error: nothing is exchanged on it.
    expect(parseNativeReturn(`com.speakethos.app://auth/callback?code=${CODE}&error=x`)?.code).toBeNull();
  });

  it("holds a code that is not one as no code", () => {
    expect(parseNativeReturn("com.speakethos.app://auth/callback?code=a%20b")?.code).toBeNull();
    expect(parseNativeReturn(`com.speakethos.app://auth/callback?code=${"a".repeat(300)}`)?.code).toBeNull();
    expect(parseNativeReturn("com.speakethos.app://auth/callback?code=")?.code).toBeNull();
  });

  it("leaves every other address alone", () => {
    expect(parseNativeReturn(`https://speakethos.com/auth/callback?code=${CODE}`)).toBeNull();
    expect(parseNativeReturn(`com.speakethos.app://auth/other?code=${CODE}`)).toBeNull();
    expect(parseNativeReturn(`com.speakethos.app://evil/callback?code=${CODE}`)).toBeNull();
    expect(parseNativeReturn(`com.speakethos.app://auth@evil/callback?code=${CODE}`)).toBeNull();
    expect(parseNativeReturn(`com.evil.app://auth/callback?code=${CODE}`)).toBeNull();
    expect(parseNativeReturn("not a url")).toBeNull();
    expect(parseNativeReturn("")).toBeNull();
  });
});

describe("landingHref", () => {
  const ok = { code: "5f0c2b8e-8a8e-4c55-9d3f-0c7f6a1e2b3c", error: null };

  it("lands where the web flow lands, with its query, and never puts the code in the address", () => {
    expect(landingHref(ok, "/auth/callback?next=%2Fyou%3Fpaywall%3D1")).toBe("/auth/callback?next=%2Fyou%3Fpaywall%3D1");
    expect(landingHref(ok, "/auth/callback?linked=google&next=%2Fsettings%2Faccount")).toBe(
      "/auth/callback?linked=google&next=%2Fsettings%2Faccount"
    );
    expect(landingHref(ok, "/auth/callback")).not.toContain(ok.code);
  });

  it("falls back to the bare callback when nothing was kept, or something odd was", () => {
    expect(landingHref(ok, null)).toBe("/auth/callback");
    expect(landingHref(ok, "https://evil.test/steal")).toBe("/auth/callback");
    expect(landingHref(ok, "/you")).toBe("/auth/callback");
  });

  it("hands Supabase's error to the callback, which reads it as the web's own", () => {
    const denied = parseNativeReturn("com.speakethos.app://auth/callback?error=access_denied&error_description=denied")!;
    const href = landingHref(denied, "/auth/callback?next=%2Fyou");
    expect(href).toBe("/auth/callback?next=%2Fyou&error=access_denied&error_description=denied");
    expect(callbackProblem(`https://speakethos.com${href}`)).toEqual({ kind: "google" });
    const taken = parseNativeReturn(
      "com.speakethos.app://auth/callback#error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked"
    )!;
    expect(callbackProblem(`https://speakethos.com${landingHref(taken, null)}`).kind).toBe("taken");
  });
});

describe("keepNativeReturn and takeNativeReturn", () => {
  afterEach(() => vi.unstubAllGlobals());

  function stubStorage() {
    const m = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
    });
    return m;
  }

  it("keeps the web callback for one landing, then forgets it", () => {
    const m = stubStorage();
    keepNativeReturn("https://speakethos.com/auth/callback?next=%2Fyou");
    expect(m.get(NATIVE_RETURN_KEY)).toBe("/auth/callback?next=%2Fyou");
    expect(takeNativeReturn()).toBe("/auth/callback?next=%2Fyou");
    expect(takeNativeReturn()).toBeNull();
  });

  it("keeps nothing for an address that is not the callback; and where storage is blocked it holds while the page stands, which is behind the sheet", () => {
    const m = stubStorage();
    m.set(NATIVE_RETURN_KEY, "/auth/callback?stale=1");
    keepNativeReturn("https://speakethos.com/you");
    expect(m.has(NATIVE_RETURN_KEY)).toBe(false);
    vi.stubGlobal("sessionStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    });
    expect(() => keepNativeReturn("https://speakethos.com/auth/callback")).not.toThrow();
    expect(takeNativeReturn()).toBe("/auth/callback");
    expect(takeNativeReturn()).toBeNull();
  });
});

describe("the app's sign-in client, on PKCE (review, #570)", () => {
  /** supabase-js with the app's options, a store standing in for the web view's, and the network recorded. */
  function client(store = new Map<string, string>()) {
    const calls: string[] = [];
    const db = createClient("http://supabase.local", "anon", {
      auth: {
        ...NATIVE_AUTH_OPTIONS,
        storageKey: "sb-test-auth-token",
        storage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => void store.set(k, v),
          removeItem: (k: string) => void store.delete(k),
        },
      },
      global: {
        fetch: (async (input: RequestInfo | URL) => {
          calls.push(String(input));
          return new Response(JSON.stringify({ url: "https://accounts.google.com/o/oauth2/v2/auth?x=1" }), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }) as typeof fetch,
      },
    });
    return { db, calls, store };
  }

  it("asks Google with a code challenge, sends the person back to the scheme exactly, and keeps the verifier here", async () => {
    const { db, store } = client();
    const { data, error } = await db.auth.signInWithOAuth({
      provider: "google",
      options: oauthOptions("https://speakethos.com/auth/callback?next=%2Fyou", true),
    });
    expect(error).toBeNull();
    const url = new URL(data.url!);
    expect(url.searchParams.get("redirect_to")).toBe(NATIVE_CALLBACK);
    expect(url.searchParams.get("code_challenge")).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(url.searchParams.get("code_challenge_method")).toBe("s256");
    expect([...store.keys()].some((k) => k.endsWith("-code-verifier"))).toBe(true);
  });

  it("links a guest's Google on PKCE too, reading the guest's session the page stored", async () => {
    const store = new Map<string, string>();
    const user = { id: "guest-1", aud: "authenticated", role: "authenticated", is_anonymous: true, app_metadata: {}, user_metadata: {}, created_at: "2026-12-14T00:00:00Z" };
    store.set(
      "sb-test-auth-token",
      JSON.stringify({ access_token: ACCESS, refresh_token: REFRESH, token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user })
    );
    const { db, calls } = client(store);
    const { error } = await db.auth.linkIdentity({
      provider: "google",
      options: oauthOptions("https://speakethos.com/auth/callback?next=%2Fyou", true),
    });
    expect(error).toBeNull();
    const asked = new URL(calls.find((c) => c.includes("/user/identities/authorize"))!);
    expect(asked.searchParams.get("redirect_to")).toBe(NATIVE_CALLBACK);
    expect(asked.searchParams.get("code_challenge")).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it("refuses a code this web view holds no verifier for, before asking the server", async () => {
    const { db, calls } = client();
    const { data, error } = await db.auth.exchangeCodeForSession("5f0c2b8e-8a8e-4c55-9d3f-0c7f6a1e2b3c");
    expect(error).not.toBeNull();
    expect(data.session).toBeNull();
    expect(calls.filter((c) => c.includes("/token"))).toEqual([]);
  });

  it("never reads a session from the web view's own address", () => {
    expect(NATIVE_AUTH_OPTIONS.flowType).toBe("pkce");
    expect(NATIVE_AUTH_OPTIONS.detectSessionInUrl).toBe(false);
  });
});
