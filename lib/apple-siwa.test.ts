import { createPublicKey, generateKeyPairSync, verify } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  APPLE_ID_ORIGIN,
  CLIENT_SECRET_MAX_S,
  SIWA_CLIENT_ID,
  SiwaError,
  appleSubsOf,
  clientSecret,
  exchangeCode,
  pemFromEnv,
  revokeAppleTokens,
  revokeRefreshToken,
  siwaConfig,
  storeAppleToken,
  type SiwaConfig,
} from "./apple-siwa";
import { fakeDb } from "./billing-fakes";

/**
 * Sign in with Apple's server half (plan 3.2 S; design.md B7 steps 1 to
 * 3): the client secret, the code swap and the revoke, against a fetch
 * that answers as Apple's REST API does. No call leaves the process.
 */

const ME = "6f1c2b9e-0d4a-4c1e-9a77-3b2f5e8d1c40";
const NOW = new Date("2026-12-15T00:00:00Z");

const pair = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
const PEM = pair.privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const config: SiwaConfig = { teamId: "TEAM123456", keyId: "KEY1234567", key: pair.privateKey };

const decode = (part: string) => JSON.parse(Buffer.from(part, "base64url").toString("utf8"));

/** An id_token as Apple's token endpoint returns it (its signature is never read here). */
function idToken(claims: Record<string, unknown>) {
  const b = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${b({ alg: "RS256", kid: "apple" })}.${b(claims)}.c2ln`;
}

interface Call {
  url: string;
  form: Record<string, string>;
}

function apple(answers: (Response | Error)[]) {
  const calls: Call[] = [];
  const fetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(url),
      form: Object.fromEntries(new URLSearchParams(String(init?.body ?? ""))),
    });
    const next = answers.shift() ?? new Response("{}", { status: 200 });
    if (next instanceof Error) throw next;
    return next;
  }) as unknown as typeof globalThis.fetch;
  return { fetch, calls };
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

let errors: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  errors = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

function logged(evt: string) {
  return errors.mock.calls.some((c) => String(c[0]).includes(`"evt":"${evt}"`));
}

describe("the key (T8)", () => {
  it("is null until all three variables are set, and reads a PEM pasted with \\n", () => {
    expect(siwaConfig({})).toBeNull();
    expect(siwaConfig({ APPLE_TEAM_ID: "T", APPLE_SIWA_KEY_ID: "K" })).toBeNull();
    const escaped = PEM.trim().replace(/\n/g, "\\n");
    const read = siwaConfig({ APPLE_TEAM_ID: " T ", APPLE_SIWA_KEY_ID: "K", APPLE_SIWA_KEY_P8: escaped });
    expect(read).toMatchObject({ teamId: "T", keyId: "K" });
    expect(pemFromEnv(escaped)).toBe(PEM.trim());
  });

  it("says a key it can't read is unreadable, without the key", () => {
    expect(siwaConfig({ APPLE_TEAM_ID: "T", APPLE_SIWA_KEY_ID: "K", APPLE_SIWA_KEY_P8: "not a key" })).toBeNull();
    expect(logged("apple.siwa_key_unreadable")).toBe(true);
    expect(JSON.stringify(errors.mock.calls)).not.toContain("not a key");
  });
});

describe("the client secret", () => {
  it("is an ES256 JWT with Apple's header and claims, short-lived, that verifies with the key", () => {
    const jwt = clientSecret(config, NOW);
    const [h, c, s] = jwt.split(".");
    expect(decode(h)).toEqual({ alg: "ES256", kid: "KEY1234567" });
    const claims = decode(c);
    const iat = Math.floor(NOW.getTime() / 1000);
    expect(claims).toEqual({
      iss: "TEAM123456",
      iat,
      exp: iat + 300,
      aud: "https://appleid.apple.com",
      sub: "com.speakethos.app",
    });
    expect(claims.exp - claims.iat).toBeLessThanOrEqual(CLIENT_SECRET_MAX_S);
    const ok = verify(
      "sha256",
      Buffer.from(`${h}.${c}`),
      { key: createPublicKey(pair.privateKey), dsaEncoding: "ieee-p1363" },
      Buffer.from(s, "base64url")
    );
    expect(ok).toBe(true);
    expect(Buffer.from(s, "base64url")).toHaveLength(64);
  });
});

describe("swapping the code", () => {
  it("posts Apple's form and keeps the refresh token and the Apple user", async () => {
    const a = apple([
      json({
        access_token: "a",
        token_type: "Bearer",
        expires_in: 3600,
        refresh_token: "r.123",
        id_token: idToken({ iss: APPLE_ID_ORIGIN, aud: SIWA_CLIENT_ID, sub: "001234.abcd" }),
      }),
    ]);
    const out = await exchangeCode(config, "c.code", { fetch: a.fetch, now: () => NOW });
    expect(out).toEqual({ refreshToken: "r.123", sub: "001234.abcd" });
    expect(a.calls[0].url).toBe("https://appleid.apple.com/auth/token");
    expect(a.calls[0].form).toMatchObject({
      client_id: "com.speakethos.app",
      code: "c.code",
      grant_type: "authorization_code",
    });
    expect(a.calls[0].form.client_secret.split(".")).toHaveLength(3);
  });

  it("tells a used or expired code from Apple being down", async () => {
    const used = apple([json({ error: "invalid_grant" }, 400)]);
    await expect(exchangeCode(config, "c", { fetch: used.fetch })).rejects.toMatchObject({ kind: "invalid_grant" });
    const down = apple([new Error("socket hang up")]);
    await expect(exchangeCode(config, "c", { fetch: down.fetch })).rejects.toMatchObject({ kind: "apple_down" });
    const five = apple([json({}, 503)]);
    await expect(exchangeCode(config, "c", { fetch: five.fetch })).rejects.toBeInstanceOf(SiwaError);
  });

  it("refuses an answer for another app", async () => {
    const a = apple([
      json({ refresh_token: "r", id_token: idToken({ iss: APPLE_ID_ORIGIN, aud: "com.example", sub: "x" }) }),
    ]);
    await expect(exchangeCode(config, "c", { fetch: a.fetch })).rejects.toMatchObject({ kind: "bad_answer" });
  });
});

describe("revoking", () => {
  it("posts the refresh token to Apple's revoke", async () => {
    const a = apple([new Response("", { status: 200 })]);
    expect(await revokeRefreshToken(config, "r.123", { fetch: a.fetch })).toBe(true);
    expect(a.calls[0].url).toBe("https://appleid.apple.com/auth/revoke");
    expect(a.calls[0].form).toMatchObject({
      client_id: "com.speakethos.app",
      token: "r.123",
      token_type_hint: "refresh_token",
    });
  });

  it("retries once, then logs apple.revoke_failed and returns, never throwing", async () => {
    const a = apple([new Error("down"), json({}, 500)]);
    expect(await revokeRefreshToken(config, "r", { fetch: a.fetch })).toBe(false);
    expect(a.calls).toHaveLength(2);
    expect(logged("apple.revoke_failed")).toBe(true);
    expect(JSON.stringify(errors.mock.calls)).not.toContain('"r"');
  });

  it("succeeds on the retry", async () => {
    const a = apple([json({}, 502), new Response("", { status: 200 })]);
    expect(await revokeRefreshToken(config, "r", { fetch: a.fetch })).toBe(true);
    expect(logged("apple.revoke_failed")).toBe(false);
  });

  it("at deletion: revokes the account's kept token, or says why not, and never throws", async () => {
    const db = fakeDb([ME]);
    expect(await revokeAppleTokens(db.asClient(), ME, { config })).toBe("none");

    await storeAppleToken(db.asClient(), ME, "r.kept", NOW);
    expect(db.row("apple_tokens", ME)).toMatchObject({ refresh_token: "r.kept" });

    expect(await revokeAppleTokens(db.asClient(), ME, { config: null })).toBe("unconfigured");
    expect(logged("apple.revoke_unconfigured")).toBe(true);

    const ok = apple([new Response("", { status: 200 })]);
    expect(await revokeAppleTokens(db.asClient(), ME, { config, fetch: ok.fetch })).toBe("revoked");
    expect(ok.calls[0].form.token).toBe("r.kept");

    const down = apple([new Error("a"), new Error("b")]);
    expect(await revokeAppleTokens(db.asClient(), ME, { config, fetch: down.fetch })).toBe("failed");

    db.state.fail.push({ table: "apple_tokens", op: "select", error: { code: "PGRST205", message: "no table" } });
    expect(await revokeAppleTokens(db.asClient(), ME, { config })).toBe("none");
    db.state.fail.push({ table: "apple_tokens", op: "select", error: { code: "08006", message: "gone" } });
    expect(await revokeAppleTokens(db.asClient(), ME, { config })).toBe("failed");
  });

  it("a newer token replaces the older one", async () => {
    const db = fakeDb([ME]);
    await storeAppleToken(db.asClient(), ME, "r.one", NOW);
    await storeAppleToken(db.asClient(), ME, "r.two", NOW);
    expect(db.state.tables.apple_tokens).toHaveLength(1);
    expect(db.row("apple_tokens", ME)).toMatchObject({ refresh_token: "r.two" });
  });
});

describe("the account's Apple identity", () => {
  it("reads the Apple user ids off an account's identities, and nothing else's", () => {
    expect(
      appleSubsOf({
        identities: [
          { provider: "google", id: "g-1", identity_data: { sub: "g-1" } },
          { provider: "apple", id: "001234.abcd", identity_data: { sub: "001234.abcd", email: "x@privaterelay.appleid.com" } },
        ],
      })
    ).toEqual(["001234.abcd"]);
    expect(appleSubsOf({ identities: null })).toEqual([]);
  });
});
