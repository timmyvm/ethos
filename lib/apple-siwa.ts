/**
 * Sign in with Apple, the server half: the one token kept so it can be
 * revoked (plan 3.2 S; design.md B7 steps 1 to 3).
 *
 * The app signs in natively (lib/apple-auth.ts): Apple's sheet gives the
 * page an identity token, which Supabase checks against the bundle id,
 * and an authorization code. Supabase needs no key for that. Apple asks
 * that deleting an account also revokes its Sign in with Apple tokens
 * (developer.apple.com/support/offering-account-deletion-in-your-app/),
 * and revoking needs a refresh token, which only the code can be swapped
 * for. So the page posts the code to /api/auth/apple/token at once (it is
 * single-use and lasts five minutes), the server swaps it at Apple and
 * keeps the refresh token in `apple_tokens` (migration 0042, the server's
 * alone), and account deletion calls `revokeAppleTokens` before the
 * account goes.
 *
 * Both calls are signed with a client secret: an ES256 JWT made with the
 * Sign in with Apple key (developer.apple.com/documentation/
 * accountorganizationaldatasharing/creating-a-client-secret), signed here
 * with node:crypto, so there is no new dependency. The key is Timothy's
 * T8: APPLE_TEAM_ID, APPLE_SIWA_KEY_ID and APPLE_SIWA_KEY_P8 in Vercel.
 * Until they are set the route keeps nothing and deletion revokes
 * nothing, and each says so in the log (`apple.siwa_unconfigured`,
 * `apple.revoke_unconfigured`). Sign-in itself never waits on any of it.
 *
 * Revoking never blocks deleting (plan C10): one retry, then
 * `apple.revoke_failed` in the log, and the deletion goes on; the row
 * goes with the account.
 */

import "server-only";
import { createPrivateKey, sign, type KeyObject } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { APPLE_BUNDLE_ID } from "./apple-plan";

/** A native-only Sign in with Apple's client id is the bundle id (design.md B2). */
export const SIWA_CLIENT_ID = APPLE_BUNDLE_ID;
export const APPLE_ID_ORIGIN = "https://appleid.apple.com";
/** Apple's longest client secret: six months, in seconds. */
export const CLIENT_SECRET_MAX_S = 15_777_000;
/** Ours is made for one call, so it lives five minutes. */
const CLIENT_SECRET_TTL_S = 300;
/** How long one call to Apple may take. */
const APPLE_TIMEOUT_MS = 10_000;

export interface SiwaConfig {
  teamId: string;
  keyId: string;
  key: KeyObject;
}

/** A PEM pasted into Vercel, with its line breaks as they were or written as \n. */
export function pemFromEnv(raw: string | undefined): string | null {
  const v = raw?.trim();
  if (!v) return null;
  return v.includes("\\n") ? v.replace(/\\n/g, "\n") : v;
}

function note(evt: string, fields: Record<string, unknown> = {}, level: "info" | "error" = "info"): void {
  (level === "error" ? console.error : console.info)(JSON.stringify({ evt, ...fields }));
}

/** The Sign in with Apple key from the environment, or null until T8 has set all three. */
export function siwaConfig(env: Record<string, string | undefined> = process.env): SiwaConfig | null {
  const teamId = env.APPLE_TEAM_ID?.trim();
  const keyId = env.APPLE_SIWA_KEY_ID?.trim();
  const pem = pemFromEnv(env.APPLE_SIWA_KEY_P8);
  if (!teamId || !keyId || !pem) return null;
  try {
    return { teamId, keyId, key: createPrivateKey(pem) };
  } catch {
    // Never the key itself, nor its error, which can quote it.
    note("apple.siwa_key_unreadable", {}, "error");
    return null;
  }
}

const b64url = (b: Buffer | string) => Buffer.from(b).toString("base64url");

/**
 * The client secret: header `alg` ES256 and `kid`, claims `iss` the team,
 * `sub` the client id, `aud` Apple, `iat` now and `exp` five minutes on
 * (Apple allows up to six months).
 */
export function clientSecret(config: SiwaConfig, now: Date = new Date()): string {
  const iat = Math.floor(now.getTime() / 1000);
  const header = { alg: "ES256", kid: config.keyId };
  const claims = {
    iss: config.teamId,
    iat,
    exp: iat + CLIENT_SECRET_TTL_S,
    aud: APPLE_ID_ORIGIN,
    sub: SIWA_CLIENT_ID,
  };
  const input = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(claims))}`;
  const signature = sign("sha256", Buffer.from(input), { key: config.key, dsaEncoding: "ieee-p1363" });
  return `${input}.${b64url(signature)}`;
}

export interface SiwaDeps {
  fetch?: typeof fetch;
  now?: () => Date;
}

export class SiwaError extends Error {
  constructor(
    message: string,
    /** invalid_grant: the code was used, expired or not ours. apple_down: Apple didn't answer. */
    readonly kind: "invalid_grant" | "apple_down" | "bad_answer"
  ) {
    super(message);
    this.name = "SiwaError";
  }
}

async function post(path: string, form: Record<string, string>, deps: SiwaDeps): Promise<Response> {
  const run = deps.fetch ?? fetch;
  try {
    return await run(`${APPLE_ID_ORIGIN}${path}`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(form).toString(),
      signal: AbortSignal.timeout(APPLE_TIMEOUT_MS),
    });
  } catch (e) {
    throw new SiwaError(`Apple ${path} didn't answer: ${e instanceof Error ? e.name : "error"}`, "apple_down");
  }
}

/** The claims of a JWT, unchecked: only for one Apple handed us itself, over TLS. */
function claimsOf(jwt: unknown): Record<string, unknown> | null {
  if (typeof jwt !== "string") return null;
  const part = jwt.split(".")[1];
  if (!part) return null;
  try {
    return JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Swap the authorization code for a refresh token
 * (developer.apple.com/documentation/signinwithapplerestapi/generate-and-validate-tokens).
 * Returns the refresh token and the Apple user (`sub`) the code was for.
 */
export async function exchangeCode(
  config: SiwaConfig,
  code: string,
  deps: SiwaDeps = {}
): Promise<{ refreshToken: string; sub: string }> {
  const now = deps.now?.() ?? new Date();
  const res = await post(
    "/auth/token",
    {
      client_id: SIWA_CLIENT_ID,
      client_secret: clientSecret(config, now),
      code,
      grant_type: "authorization_code",
    },
    deps
  );
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok) {
    if (body?.error === "invalid_grant") throw new SiwaError("Apple refused the code", "invalid_grant");
    throw new SiwaError(
      `Apple's token endpoint answered ${res.status}`,
      res.status >= 500 ? "apple_down" : "bad_answer"
    );
  }
  const refreshToken = typeof body?.refresh_token === "string" ? body.refresh_token : "";
  const claims = claimsOf(body?.id_token);
  const sub = typeof claims?.sub === "string" ? claims.sub : "";
  if (!refreshToken || !sub || claims?.aud !== SIWA_CLIENT_ID || claims?.iss !== APPLE_ID_ORIGIN) {
    throw new SiwaError("Apple's token answer was missing its token or its user", "bad_answer");
  }
  return { refreshToken, sub };
}

/**
 * Revoke a refresh token (developer.apple.com/documentation/
 * signinwithapplerestapi/revoke-tokens; Apple answers 200 for one already
 * invalid). One retry, then `apple.revoke_failed`; never throws.
 */
export async function revokeRefreshToken(
  config: SiwaConfig,
  token: string,
  deps: SiwaDeps = {}
): Promise<boolean> {
  let last = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await post(
        "/auth/revoke",
        {
          client_id: SIWA_CLIENT_ID,
          client_secret: clientSecret(config, deps.now?.() ?? new Date()),
          token,
          token_type_hint: "refresh_token",
        },
        deps
      );
      if (res.ok) return true;
      last = `status ${res.status}`;
    } catch (e) {
      last = e instanceof SiwaError ? e.kind : "error";
    }
  }
  note("apple.revoke_failed", { why: last }, "error");
  return false;
}

/** The Apple user ids (`sub`) on an account's identities. */
export function appleSubsOf(user: {
  identities?: { provider?: string; id?: string; identity_data?: Record<string, unknown> }[] | null;
}): string[] {
  const subs = new Set<string>();
  for (const identity of user.identities ?? []) {
    if (identity.provider !== "apple") continue;
    const data = identity.identity_data ?? {};
    for (const v of [data.sub, data.provider_id, identity.id]) if (typeof v === "string" && v) subs.add(v);
  }
  return [...subs];
}

/** Keep the account's refresh token, replacing an older one. */
export async function storeAppleToken(
  db: SupabaseClient,
  userId: string,
  refreshToken: string,
  now: Date = new Date()
): Promise<void> {
  const { error } = await db
    .from("apple_tokens")
    .upsert(
      { user_id: userId, refresh_token: refreshToken, updated_at: now.toISOString() },
      { onConflict: "user_id" }
    );
  if (error) throw new Error(`apple token write failed: ${error.message}`);
}

export type RevokeOutcome = "revoked" | "none" | "failed" | "unconfigured";

/**
 * Account deletion's Apple step, before the account goes (design.md B7
 * step 4): revoke the account's Sign in with Apple token at Apple. Never
 * throws and never blocks the deletion (C10); the row itself goes with
 * the account. `config` is for tests; the server reads the environment.
 */
export async function revokeAppleTokens(
  db: SupabaseClient,
  userId: string,
  deps: SiwaDeps & { config?: SiwaConfig | null } = {}
): Promise<RevokeOutcome> {
  try {
    const { data, error } = await db
      .from("apple_tokens")
      .select("refresh_token")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) {
      // No table yet (migration 0042 not applied) is no token.
      if (error.code === "42P01" || error.code === "PGRST205") return "none";
      note("apple.revoke_failed", { why: "read" }, "error");
      return "failed";
    }
    const token = (data as { refresh_token?: string } | null)?.refresh_token;
    if (!token) return "none";
    const config = deps.config === undefined ? siwaConfig() : deps.config;
    if (!config) {
      note("apple.revoke_unconfigured", {}, "error");
      return "unconfigured";
    }
    return (await revokeRefreshToken(config, token, deps)) ? "revoked" : "failed";
  } catch {
    note("apple.revoke_failed", { why: "threw" }, "error");
    return "failed";
  }
}
