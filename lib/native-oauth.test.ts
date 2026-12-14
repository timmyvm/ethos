import { afterEach, describe, expect, it, vi } from "vitest";
import {
  APP_SCHEME,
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
  it("takes both tokens from the fragment (the implicit flow)", () => {
    const r = parseNativeReturn(
      `com.speakethos.app://auth/callback#access_token=${ACCESS}&expires_at=1765700000&expires_in=3600&provider_token=ya29.x&refresh_token=${REFRESH}&token_type=bearer`
    );
    expect(r).toEqual({ tokens: { access_token: ACCESS, refresh_token: REFRESH }, error: null });
  });

  it("reads the query too, the query winning, as Supabase does", () => {
    const r = parseNativeReturn(`com.speakethos.app://auth/callback/?refresh_token=${REFRESH}#access_token=${ACCESS}&refresh_token=old`);
    expect(r?.tokens).toEqual({ access_token: ACCESS, refresh_token: REFRESH });
  });

  it("carries Supabase's error and no tokens: a cancel at Google, a Google account that is taken", () => {
    const denied = parseNativeReturn(
      "com.speakethos.app://auth/callback?error=access_denied&error_code=access_denied&error_description=The+user+denied"
    );
    expect(denied).toEqual({
      tokens: null,
      error: { error: "access_denied", error_code: "access_denied", error_description: "The user denied" },
    });
    const taken = parseNativeReturn(
      "com.speakethos.app://auth/callback#error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked+to+another+user"
    );
    expect(taken?.tokens).toBeNull();
    expect(taken?.error?.error_code).toBe("identity_already_exists");
    // An error beside tokens is still an error: nothing is signed in on it.
    expect(parseNativeReturn(`com.speakethos.app://auth/callback#access_token=${ACCESS}&refresh_token=${REFRESH}&error=x`)?.tokens).toBeNull();
  });

  it("holds half a pair, or a token that is not one, as no tokens", () => {
    expect(parseNativeReturn(`com.speakethos.app://auth/callback#access_token=${ACCESS}`)).toEqual({ tokens: null, error: null });
    expect(parseNativeReturn(`com.speakethos.app://auth/callback#access_token=a%20b&refresh_token=${REFRESH}`)?.tokens).toBeNull();
    expect(parseNativeReturn(`com.speakethos.app://auth/callback#access_token=${"a".repeat(9000)}&refresh_token=${REFRESH}`)?.tokens).toBeNull();
  });

  it("leaves every other address alone", () => {
    expect(parseNativeReturn(`https://speakethos.com/auth/callback#access_token=${ACCESS}&refresh_token=${REFRESH}`)).toBeNull();
    expect(parseNativeReturn(`com.speakethos.app://auth/other#access_token=${ACCESS}&refresh_token=${REFRESH}`)).toBeNull();
    expect(parseNativeReturn(`com.speakethos.app://evil/callback#access_token=${ACCESS}&refresh_token=${REFRESH}`)).toBeNull();
    expect(parseNativeReturn(`com.speakethos.app://auth@evil/callback#access_token=${ACCESS}&refresh_token=${REFRESH}`)).toBeNull();
    expect(parseNativeReturn(`com.evil.app://auth/callback#access_token=${ACCESS}&refresh_token=${REFRESH}`)).toBeNull();
    expect(parseNativeReturn("not a url")).toBeNull();
    expect(parseNativeReturn("")).toBeNull();
  });
});

describe("landingHref", () => {
  const ok = { tokens: { access_token: ACCESS, refresh_token: REFRESH }, error: null };

  it("lands where the web flow lands, with its query, and never puts the tokens in the address", () => {
    expect(landingHref(ok, "/auth/callback?next=%2Fyou%3Fpaywall%3D1")).toBe("/auth/callback?next=%2Fyou%3Fpaywall%3D1");
    expect(landingHref(ok, "/auth/callback?linked=google&next=%2Fsettings%2Faccount")).toBe(
      "/auth/callback?linked=google&next=%2Fsettings%2Faccount"
    );
    expect(landingHref(ok, "/auth/callback")).not.toContain(ACCESS);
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

  it("keeps nothing for an address that is not the callback, and never throws without storage", () => {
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
    expect(takeNativeReturn()).toBeNull();
  });
});
