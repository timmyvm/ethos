import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Sign in with Apple from the page (plan C2; design.md B1, B5, B6), with
 * the bridge, the plugin and the Supabase client stood in: the plugin
 * answers as AppleSignIn.swift does, and the auth client as GoTrue does.
 */

type Err = { message: string; code?: string; status?: number };

const fake = vi.hoisted(() => ({
  session: null as null | { access_token: string; user: Record<string, unknown> },
  /** the session is here and could not be read: its token had run out, and nobody answered */
  unread: null as null | { name: string; message: string; status: number },
  signInError: null as null | Err,
  linkError: null as null | Err,
  profileName: null as null | string,
  calls: [] as { call: string; args: unknown }[],
  fetches: [] as { url: string; init: RequestInit | undefined }[],
}));

vi.mock("./supabase-browser", () => {
  const newUser = () => ({
    id: "u-new",
    is_anonymous: false,
    email: "x7@privaterelay.appleid.com",
    created_at: new Date().toISOString(),
    identities: [{ provider: "apple", created_at: new Date().toISOString() }],
    app_metadata: { provider: "apple", providers: ["apple"] },
    user_metadata: {},
  });
  const auth = {
    getSession: async () => ({ data: { session: fake.unread ? null : fake.session }, error: fake.unread }),
    signInWithIdToken: async (args: unknown) => {
      fake.calls.push({ call: "signInWithIdToken", args });
      if (fake.signInError) return { data: { user: null, session: null }, error: fake.signInError };
      return { data: { user: newUser(), session: { access_token: "new-token" } }, error: null };
    },
    linkIdentity: async (args: unknown) => {
      fake.calls.push({ call: "linkIdentity", args });
      if (fake.linkError) return { data: { user: null, session: null }, error: fake.linkError };
      const user = { ...(fake.session?.user ?? {}), is_anonymous: false, identities: [{ provider: "apple", created_at: new Date(Date.now() - 3600_000 * 24 * 30).toISOString() }] };
      return { data: { user, session: { access_token: "linked-token" } }, error: null };
    },
    updateUser: async (attrs: unknown) => {
      fake.calls.push({ call: "updateUser", args: attrs });
      return { data: { user: null }, error: null };
    },
  };
  const from = (table: string) => ({
    select: () => ({
      maybeSingle: async () => {
        fake.calls.push({ call: `select ${table}`, args: null });
        return { data: { display_name: fake.profileName }, error: null };
      },
    }),
  });
  return {
    supabaseBrowser: () => ({ auth, from }),
    currentSession: async () => null,
    sessionToken: async () => null,
    ensureSession: async () => null,
  };
});

vi.mock("./client-data", () => ({
  updateDisplayName: async (name: string) => {
    fake.calls.push({ call: "updateDisplayName", args: name });
    return true;
  },
}));

import {
  APPLE_PLUGIN,
  appSocialSignIn,
  appleNames,
  appleSignInAvailable,
  appleSignInHere,
  googleOffered,
  pluginLine,
  pluginOffers,
  rawNonce,
  setApplePluginLoaderForTests,
  sha256Hex,
  signInWithApple,
  type AppleAnswer,
} from "./apple-auth";
import { APPLE_LINES, humanise } from "./auth";

/* ---- the bridge and the plugin, stood in ---------------------------- */

const SIGN_IN_METHODS = [{ name: "ping" }, { name: "capabilities" }, { name: "signInWithApple" }];
let pluginAnswer: () => Promise<AppleAnswer> = async () => ({});
const asked: { nonce: string }[] = [];
let capabilities: () => Promise<{ appleSignIn?: boolean }> = async () => ({ appleSignIn: true });

function inApp(methods: { name: string }[] | null = SIGN_IN_METHODS) {
  const store = new Map<string, string>();
  vi.stubGlobal("window", {
    Capacitor: {
      isNativePlatform: () => true,
      getPlatform: () => "ios",
      ...(methods === null ? {} : { PluginHeaders: [{ name: APPLE_PLUGIN, methods }] }),
    },
    location: { origin: "https://speakethos.com", pathname: "/signin", search: "" },
  });
  vi.stubGlobal("localStorage", {
    get length() {
      return store.size;
    },
    key: (i: number) => [...store.keys()][i] ?? null,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  return store;
}

beforeEach(() => {
  fake.session = null;
  fake.signInError = null;
  fake.linkError = null;
  fake.profileName = null;
  fake.calls = [];
  fake.fetches = [];
  asked.length = 0;
  capabilities = async () => ({ appleSignIn: true });
  pluginAnswer = async () => ({
    identityToken: "eyJ.token.sig",
    authorizationCode: "c0de",
    user: "001.apple",
    email: "x7@privaterelay.appleid.com",
    givenName: "Sam",
    familyName: "Rivera",
  });
  setApplePluginLoaderForTests(async () => ({
    plugin: {
      capabilities: () => capabilities(),
      signInWithApple: async (o: { nonce: string }) => {
        asked.push(o);
        return pluginAnswer();
      },
    },
  }));
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      fake.fetches.push({ url, init });
      return new Response(JSON.stringify({ stored: false }), { status: 200 });
    })
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  setApplePluginLoaderForTests(null);
});

/* ---- where the button is drawn -------------------------------------- */

describe("where Apple's button is drawn", () => {
  it("never in a browser", async () => {
    expect(appleSignInHere()).toBe(false);
    expect(await appleSignInAvailable()).toBe(false);
    expect(await signInWithApple("signin")).toEqual({ status: "unavailable" });
  });

  it("in the app, on a build whose plugin lists signInWithApple, read from the bridge without a call", async () => {
    inApp();
    expect(appleSignInHere()).toBe(true);
    capabilities = async () => {
      throw new Error("not asked");
    };
    expect(await appleSignInAvailable()).toBe(true);
  });

  it("not on the ping-only build, nor a build without the plugin", async () => {
    inApp([{ name: "ping" }]);
    expect(appleSignInHere()).toBe(false);
    expect(await appleSignInAvailable()).toBe(false);
    expect(pluginOffers({ Capacitor: { PluginHeaders: [{ name: "EthosHaptics", methods: [] }] } })).toBe("no");
  });

  it("asks the plugin where the bridge lists nothing", async () => {
    inApp(null);
    expect(appleSignInHere()).toBe(false);
    expect(await appleSignInAvailable()).toBe(true);
    capabilities = async () => {
      throw { code: "UNIMPLEMENTED" };
    };
    expect(await appleSignInAvailable()).toBe(false);
  });
});

describe("fallback A's switch (plan 3.6)", () => {
  it("is on unless it says off", () => {
    expect(appSocialSignIn(undefined)).toBe(true);
    expect(appSocialSignIn("")).toBe(true);
    expect(appSocialSignIn("on")).toBe(true);
    expect(appSocialSignIn("off")).toBe(false);
    expect(appSocialSignIn(" OFF ")).toBe(false);
  });

  it("off, takes Google out of the app and leaves it in a browser", () => {
    inApp();
    expect(googleOffered(true, "off")).toBe(false);
    expect(googleOffered(false, "off")).toBe(true);
    expect(googleOffered(true, undefined)).toBe(true);
  });

  it("never draws Google in the app on a build that can't sign in with Apple (4.8, review fix F5)", () => {
    inApp([{ name: "ping" }]);
    expect(googleOffered(true, undefined)).toBe(false);
    inApp(null);
    expect(googleOffered(true, undefined)).toBe(false);
    vi.stubGlobal("window", { Capacitor: { isNativePlatform: () => true, PluginHeaders: [{ name: "EthosHaptics", methods: [] }] } });
    expect(googleOffered(true, undefined)).toBe(false);
    // A browser keeps Google whatever the bridge says.
    expect(googleOffered(false, undefined)).toBe(true);
  });
});

/* ---- the nonce -------------------------------------------------------- */

describe("the nonce", () => {
  it("is 32 random bytes, new each time", () => {
    const a = rawNonce();
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(rawNonce()).not.toBe(a);
  });

  it("goes to Apple as its SHA-256 and to Supabase raw", async () => {
    expect(await sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    inApp();
    const r = await signInWithApple("signin");
    expect(r.status).toBe("signedIn");
    const sent = fake.calls.find((c) => c.call === "signInWithIdToken")?.args as { provider: string; token: string; nonce: string };
    expect(sent.provider).toBe("apple");
    expect(sent.token).toBe("eyJ.token.sig");
    expect(asked[0].nonce).toMatch(/^[0-9a-f]{64}$/);
    expect(createHash("sha256").update(sent.nonce).digest("hex")).toBe(asked[0].nonce);
    expect(sent.nonce).not.toBe(asked[0].nonce);
  });
});

/* ---- link or sign in ------------------------------------------------- */

describe("which door the token goes through", () => {
  it("a guest's sign-up links it to the guest, as Google's does", async () => {
    inApp();
    fake.session = { access_token: "guest-token", user: { id: "u-guest", is_anonymous: true } };
    const r = await signInWithApple("signup");
    expect(fake.calls.map((c) => c.call)).toContain("linkIdentity");
    expect(fake.calls.map((c) => c.call)).not.toContain("signInWithIdToken");
    expect(r).toMatchObject({ status: "signedIn", linked: true });
  });

  it("a guest on sign-in, and anyone else, signs in", async () => {
    inApp();
    fake.session = { access_token: "guest-token", user: { id: "u-guest", is_anonymous: true } };
    expect(await signInWithApple("signin")).toMatchObject({ status: "signedIn", linked: false, fresh: true });
    fake.calls = [];
    fake.session = null;
    expect(await signInWithApple("signup")).toMatchObject({ status: "signedIn", linked: false });
    expect(fake.calls.map((c) => c.call)).toContain("signInWithIdToken");
  });

  it("no door at all where the session cannot be read: a sign-in would be written over a guest and what they recorded", async () => {
    inApp();
    vi.stubGlobal("navigator", { userAgent: "x", onLine: false });
    fake.session = { access_token: "guest-token", user: { id: "u-guest", is_anonymous: true } };
    fake.unread = { name: "AuthRetryableFetchError", message: "Load failed", status: 0 };
    for (const mode of ["signup", "signin"] as const) expect(await signInWithApple(mode)).toEqual({ status: "failed", error: "You’re offline. Connect, then try again." });
    fake.unread = null;
    expect(fake.calls).toEqual([]);
  });

  it("sends the code to the token route with the new session, right after", async () => {
    inApp();
    await signInWithApple("signin");
    expect(fake.fetches).toHaveLength(1);
    expect(fake.fetches[0].url).toBe("/api/auth/apple/token");
    expect(JSON.parse(String(fake.fetches[0].init?.body))).toEqual({ code: "c0de" });
    expect((fake.fetches[0].init?.headers as Record<string, string>).Authorization).toBe("Bearer new-token");
  });

  it("goes on when the token route cannot be reached (T8 unset, or offline)", async () => {
    inApp();
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
    expect(await signInWithApple("signin")).toMatchObject({ status: "signedIn" });
  });
});

/* ---- the name -------------------------------------------------------- */

describe("the name Apple gives on the first authorization", () => {
  it("is saved on the account, as the display name when there is none, and as the introduction's answer", async () => {
    const store = inApp();
    const r = await signInWithApple("signin");
    expect(r).toMatchObject({ status: "signedIn" });
    expect(fake.calls.find((c) => c.call === "updateUser")?.args).toEqual({ data: { full_name: "Sam Rivera", given_name: "Sam" } });
    expect(fake.calls.filter((c) => c.call === "updateDisplayName").map((c) => c.args)).toEqual(["Sam"]);
    expect(JSON.parse(store.get("ethos.onboarding") ?? "{}").answers.name).toBe("Sam");
  });

  it("never writes over a display name or an answer already there", async () => {
    const store = inApp();
    store.set("ethos.onboarding", JSON.stringify({ walk: 3, answers: { name: "Sammy" }, step: 1, done: false }));
    fake.profileName = "Samuel";
    await signInWithApple("signin");
    expect(fake.calls.some((c) => c.call === "updateDisplayName")).toBe(false);
    expect(JSON.parse(store.get("ethos.onboarding") ?? "{}").answers.name).toBe("Sammy");
  });

  it("is saved once: a later authorization brings no name, and nothing is written", async () => {
    inApp();
    pluginAnswer = async () => ({ identityToken: "eyJ.token.sig", authorizationCode: "c0de", user: "001.apple" });
    const r = await signInWithApple("signin");
    expect(r).toMatchObject({ status: "signedIn" });
    expect(fake.calls.some((c) => c.call === "updateUser" || c.call === "updateDisplayName")).toBe(false);
  });

  it("is a given name alone where that is all there is", () => {
    expect(appleNames({ givenName: "Sam", familyName: null })).toEqual({ given: "Sam", full: "Sam" });
  });
});

/* ---- every other answer ---------------------------------------------- */

describe("the other answers, as lines", () => {
  it("a cancel says nothing and signs nothing in", async () => {
    inApp();
    pluginAnswer = async () => ({ cancelled: true });
    expect(await signInWithApple("signin")).toEqual({ status: "cancelled" });
    expect(fake.calls).toHaveLength(0);
  });

  it("the plugin's refusals each have a line, and a second tap mid-sheet says nothing", async () => {
    inApp();
    pluginAnswer = async () => Promise.reject({ code: "apple_unknown", message: "The operation couldn't be completed." });
    const r = await signInWithApple("signin");
    expect(r.status).toBe("failed");
    expect(r.status === "failed" && r.error).toMatch(/Apple Account in Settings/);
    expect(pluginLine("apple_not_interactive")).toBe("Sign in with Apple didn’t open. Try again.");
    expect(pluginLine("apple_failed")).toBe(APPLE_LINES.failed);
    expect(pluginLine("apple_busy")).toBeNull();
  });

  it("an Apple Account that has Ethos already is signed in to, with the token it has just given and no second sheet", async () => {
    inApp();
    fake.session = { access_token: "guest-token", user: { id: "u-guest", is_anonymous: true } };
    fake.linkError = { message: "Identity is already linked to another user", code: "identity_already_exists", status: 422 };
    expect(await signInWithApple("signup")).toMatchObject({ status: "signedIn", linked: false });
    const [link, sign] = [fake.calls.find((c) => c.call === "linkIdentity"), fake.calls.find((c) => c.call === "signInWithIdToken")];
    expect(sign!.args).toEqual(link!.args);
  });
  it("and one that could not be linked for any other reason is not signed in to: that would make a new account", async () => {
    inApp();
    fake.session = { access_token: "guest-token", user: { id: "u-guest", is_anonymous: true } };
    fake.linkError = { message: "Manual linking is disabled", status: 422 };
    expect(await signInWithApple("signup")).toEqual({ status: "failed", error: APPLE_LINES.manualLinking });
    expect(fake.calls.some((c) => c.call === "signInWithIdToken")).toBe(false);
  });

  it("humanise's Apple lines, and Google's left as they were", () => {
    expect(humanise("Identity is already linked to another user", "apple")).toBe(APPLE_LINES.taken);
    expect(humanise("Manual linking is disabled", "apple")).toBe(APPLE_LINES.manualLinking);
    expect(humanise("Unsupported provider: provider is not enabled", "apple")).toBe(APPLE_LINES.notSetUp);
    expect(humanise("Unacceptable audience in id_token: [com.example]", "apple")).toBe(APPLE_LINES.notSetUp);
    expect(humanise("Failed to fetch", "apple")).toBe(APPLE_LINES.offline);
    expect(humanise("Nonces mismatch", "apple")).toBe(APPLE_LINES.failed);
    expect(humanise("identity is already linked")).toBe("That Google account already belongs to another Ethos account. Sign in with it instead.");
    for (const line of Object.values(APPLE_LINES)) expect(line).not.toMatch(/—|–/);
  });

  it("never throws", async () => {
    inApp();
    setApplePluginLoaderForTests(async () => {
      throw new Error("no bridge");
    });
    expect((await signInWithApple("signin")).status).toBe("failed");
  });
});

/* ---- the plugin the page calls ---------------------------------------- */

describe("the plugin the page calls", () => {
  const swift = readFileSync("native/ethos-native/ios/Sources/EthosNativePlugin/EthosNativePlugin.swift", "utf8");

  it("is the one Ethos's Swift registers under that name, with the method the page asks for", () => {
    expect(swift).toContain(`public let jsName = "${APPLE_PLUGIN}"`);
    expect(swift).toContain('public let identifier = "EthosNativePlugin"');
    expect(swift).toContain('CAPPluginMethod(name: "signInWithApple"');
  });

  it("names the plugin class first, which is the one the CLI lists for the bridge", () => {
    // @capacitor/cli dist/util/iosplugin.js findPluginClasses: the first @objc(...) in each file.
    expect(/@objc\(([A-Za-z0-9_-]+)\)/.exec(swift)?.[1]).toBe("EthosNativePlugin");
  });

  it("rejects with the codes the page has lines for", () => {
    const swiftFail = readFileSync("native/ethos-native/ios/Sources/EthosNativePlugin/AppleSignIn.swift", "utf8");
    for (const code of ["apple_unknown", "apple_failed", "apple_not_interactive", "apple_busy", "apple_no_window"]) {
      expect(swiftFail).toContain(`"${code}"`);
    }
  });
});
