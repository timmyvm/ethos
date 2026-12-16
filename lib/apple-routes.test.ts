import { generateKeyPairSync } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { fakeDb, type FakeDb } from "./billing-fakes";
import { notification, signJws, testChain, transaction } from "./apple-fakes";

/**
 * The three Apple routes as the app and Apple call them (plan 3.2 S):
 * statuses and bodies per each route's contract, against the in-memory
 * Supabase of lib/billing-fakes.ts and a local chain shaped like Apple's.
 * The session, the database client, the rate limiter, the verifier's root
 * and Apple's REST API are swapped; everything else is real.
 */

const ME = "6f1c2b9e-0d4a-4c1e-9a77-3b2f5e8d1c40";
const ANON = "0b7d4c1a-5e2f-4a3b-8c9d-1e2f3a4b5c6d";
const OTHER = "9d8c7b6a-5e4f-4a3b-8c2d-1e0f9a8b7c6d";
const T0 = Date.now();

const h = vi.hoisted(() => ({
  db: null as unknown,
  verifier: null as unknown,
  sessions: new Map<string, { id: string; anonymous: boolean; email: string | null }>(),
  limited: new Set<string>(),
}));

vi.mock("@/lib/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/db")>()),
  supabaseAdmin: () => h.db,
  getUserFromAuthHeader: vi.fn(async (header: string | null) =>
    header?.startsWith("Bearer ") ? (h.sessions.get(header.slice(7)) ?? null) : null
  ),
}));
vi.mock("@/lib/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/rate-limit")>()),
  consumeRateLimit: vi.fn(async (subject: string) =>
    h.limited.has(subject)
      ? { allowed: false, window: "hour", retryAfterS: 1200 }
      : { allowed: true, window: null, retryAfterS: 0 }
  ),
}));
vi.mock("@/lib/apple-billing", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/apple-billing")>()),
  defaultAppleVerifier: () => h.verifier,
}));

import { GET as tokenKey, POST as token } from "@/app/api/auth/apple/token/route";
import { POST as notify } from "@/app/api/billing/apple/notify/route";
import { POST as verify } from "@/app/api/billing/apple/verify/route";
import { appleVerifier } from "./apple-billing";

const chain = testChain();
let db: FakeDb;
let identities: Record<string, unknown[]>;

beforeEach(() => {
  db = fakeDb([ME, ANON, OTHER]);
  identities = { [ME]: [{ provider: "apple", id: "001234.me", identity_data: { sub: "001234.me" } }] };
  const emails: Record<string, string> = { [ME]: "me@example.com", [OTHER]: "tim@gmail.com" };
  (db.client.auth.admin as unknown as { getUserById: (id: string) => Promise<unknown> }).getUserById = async (
    id: string
  ) =>
    db.state.users.has(id)
      ? { data: { user: { id, email: emails[id] ?? null, app_metadata: {}, identities: identities[id] ?? [] } }, error: null }
      : { data: { user: null }, error: { message: "User not found", status: 404 } };
  h.db = db.asClient();
  h.verifier = appleVerifier([chain.root], false);
  h.sessions.clear();
  h.sessions.set("tok_me", { id: ME, anonymous: false, email: "me@example.com" });
  h.sessions.set("tok_anon", { id: ANON, anonymous: true, email: null });
  h.sessions.set("tok_other", { id: OTHER, anonymous: false, email: "tim@gmail.com" });
  h.limited.clear();
  for (const k of ["APPLE_IAP_KEY_ID", "APPLE_IAP_ISSUER_ID", "APPLE_IAP_KEY_P8", "APPLE_TEAM_ID", "APPLE_SIWA_KEY_ID", "APPLE_SIWA_KEY_P8"]) {
    vi.stubEnv(k, "");
  }
  // Both real accounts test with sandbox purchases (lib/apple-sandbox.ts).
  vi.stubEnv("APPLE_SANDBOX_ACCOUNTS", "me@example.com tim@gmail.com");
  vi.stubEnv("APPLE_SANDBOX_OPEN", "");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

type Handler = (req: NextRequest) => Promise<Response>;

async function call(
  handler: Handler,
  opts: { token?: string | null; body?: unknown; raw?: string; ua?: string } = {}
): Promise<{ status: number; body: Record<string, unknown> }> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  const t = opts.token === undefined ? "tok_me" : opts.token;
  if (t) headers.authorization = `Bearer ${t}`;
  if (opts.ua) headers["user-agent"] = opts.ua;
  const req = new Request("https://speakethos.com/api/x", {
    method: "POST",
    headers,
    body: opts.raw ?? JSON.stringify(opts.body ?? {}),
  });
  const res = await handler(req as unknown as NextRequest);
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

const purchase = (token: string | null) =>
  signJws(chain, transaction({ signedDate: T0, appAccountToken: token }));

describe("POST /api/billing/apple/verify", () => {
  it("binds a purchase and answers the plan", async () => {
    const out = await call(verify, { body: { transactions: [purchase(ME)] } });
    expect(out.status).toBe(200);
    expect(out.body).toMatchObject({ premium: true, plan: { status: 1, autoRenew: true, environment: "Sandbox" } });
    expect(db.row("profiles", ME)).toMatchObject({ premium: true, premium_source: "apple" });
  });

  it("answers the trial facts Apple signed: a free trial with its period, a paid month as none (paywall v2)", async () => {
    const trial = signJws(chain, transaction({ signedDate: T0, appAccountToken: ME, freeTrial: true }));
    const out = await call(verify, { body: { transactions: [trial] } });
    expect(out.status).toBe(200);
    expect(out.body.trial).toEqual({
      offer: "free_trial",
      expiresAt: new Date(T0 + 7 * 86_400_000).toISOString(),
      purchasedAt: new Date(T0).toISOString(),
      offerPeriod: "P1W",
      environment: "Sandbox",
    });
    const paid = await call(verify, { token: "tok_other", body: { transactions: [signJws(chain, transaction({ signedDate: T0, appAccountToken: OTHER, originalTransactionId: "2000000050" }))] } });
    expect(paid.body).toMatchObject({ premium: true, trial: { offer: "none", offerPeriod: null } });
  });

  it("leaves `trial` out when nothing sent was kept", async () => {
    const coins = signJws(chain, transaction({ signedDate: T0, appAccountToken: ME, productId: "com.speakethos.app.coins" }));
    const out = await call(verify, { body: { transactions: [coins] } });
    expect(out).toEqual({ status: 200, body: { premium: false, plan: null } });
  });

  it("401 with no session, 403 for an anonymous one, 429 past the limit", async () => {
    expect((await call(verify, { token: null, body: { transactions: [purchase(ME)] } })).status).toBe(401);
    const anon = await call(verify, { token: "tok_anon", body: { transactions: [purchase(ANON)] } });
    expect(anon).toMatchObject({ status: 403, body: { needsAccount: true } });
    h.limited.add(`apple-verify:u:${ME}`);
    expect((await call(verify, { body: { transactions: [purchase(ME)] } })).status).toBe(429);
  });

  it("400 for a body that holds no transactions", async () => {
    for (const body of [{}, { transactions: [] }, { transactions: [1] }, { transactions: Array(11).fill("x") }]) {
      expect((await call(verify, { body })).status).toBe(400);
    }
  });

  it("409 with the other account masked when the plan is someone else's", async () => {
    await call(verify, { token: "tok_other", body: { transactions: [purchase(OTHER)] } });
    const out = await call(verify, { body: { transactions: [purchase(OTHER)] } });
    expect(out).toEqual({
      status: 409,
      body: {
        error: "This plan is on another Ethos account, t•••@gmail.com.",
        otherAccount: "t•••@gmail.com",
      },
    });
  });

  it("422 when nothing sent verifies", async () => {
    const forged = signJws(testChain(), transaction({ signedDate: T0, appAccountToken: ME }));
    expect((await call(verify, { body: { transactions: [forged] } })).status).toBe(422);
  });

  it("422 testOnly for a sandbox purchase on an account not meant to test with (security F2)", async () => {
    vi.stubEnv("APPLE_SANDBOX_ACCOUNTS", "tim@gmail.com");
    const out = await call(verify, { body: { transactions: [purchase(ME)] } });
    expect(out.status).toBe(422);
    expect(out.body).toEqual({ error: "Test purchases unlock Premium on test accounts only.", testOnly: true });
    expect(db.row("profiles", ME)).toBeUndefined();
  });

  it("503 when the database can't be read, so the app keeps the transaction", async () => {
    db.state.fail.push({ table: "apple_subscriptions", op: "select", error: { code: "08006", message: "down" } });
    expect((await call(verify, { body: { transactions: [purchase(ME)] } })).status).toBe(503);
  });
});

describe("POST /api/billing/apple/notify", () => {
  const payload = (n: Record<string, unknown>) => ({ signedPayload: signJws(chain, n) });

  it("answers TEST with 200", async () => {
    const out = await call(notify, { token: null, body: payload(notification(chain, { type: "TEST", signedDate: T0 })) });
    expect(out).toEqual({ status: 200, body: { received: true, outcome: "test" } });
  });

  it("syncs a purchase it hears of first", async () => {
    const n = notification(chain, { type: "SUBSCRIBED", signedDate: T0, transaction: transaction({ signedDate: T0, appAccountToken: ME }) });
    expect((await call(notify, { token: null, body: payload(n) })).body).toMatchObject({ outcome: "synced" });
    expect(db.row("profiles", ME)).toMatchObject({ premium: true });
  });

  it("400 for what Apple didn't sign, and for no payload; 413 for a huge one", async () => {
    const stranger = testChain();
    const forged = { signedPayload: signJws(stranger, notification(stranger, { type: "TEST", signedDate: T0 })) };
    expect((await call(notify, { token: null, body: forged })).status).toBe(400);
    expect((await call(notify, { token: null, body: {} })).status).toBe(400);
    expect((await call(notify, { token: null, raw: "not json" })).status).toBe(400);
    expect((await call(notify, { token: null, raw: JSON.stringify({ signedPayload: "x".repeat(70_000) }) })).status).toBe(413);
  });

  it("500 when it can't be synced now, so Apple sends it again", async () => {
    db.state.fail.push({ table: "apple_subscriptions", op: "select", error: { code: "08006", message: "down" } });
    const n = notification(chain, { type: "SUBSCRIBED", signedDate: T0, transaction: transaction({ signedDate: T0, appAccountToken: ME }) });
    expect((await call(notify, { token: null, body: payload(n) })).status).toBe(500);
  });
});

describe("POST /api/auth/apple/token", () => {
  const pem = generateKeyPairSync("ec", { namedCurve: "prime256v1" })
    .privateKey.export({ type: "pkcs8", format: "pem" })
    .toString();
  function configured() {
    vi.stubEnv("APPLE_TEAM_ID", "TEAM123456");
    vi.stubEnv("APPLE_SIWA_KEY_ID", "KEY1234567");
    vi.stubEnv("APPLE_SIWA_KEY_P8", pem);
  }
  function appleAnswers(sub: string, status = 200, body?: unknown) {
    const b = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const idToken = `${b({ alg: "RS256" })}.${b({ iss: "https://appleid.apple.com", aud: "com.speakethos.app", sub })}.c2ln`;
    const fetch = vi.fn(async () =>
      new Response(JSON.stringify(body ?? { refresh_token: "r.kept", id_token: idToken }), { status })
    );
    vi.stubGlobal("fetch", fetch);
    return fetch;
  }

  it("GET says whether the key is set, so the submission check can read it (F7)", async () => {
    const before = await tokenKey();
    expect(before.headers.get("cache-control")).toBe("no-store");
    expect(await before.json()).toEqual({ configured: false });
    configured();
    const after = await tokenKey();
    const text = await after.text();
    expect(JSON.parse(text)).toEqual({ configured: true });
    expect(text).not.toContain("TEAM");
  });

  it("keeps nothing, says so in the log, and answers 200 while the key isn't set (T8)", async () => {
    const fetch = appleAnswers("001234.me");
    const out = await call(token, { body: { code: "c.abc" } });
    expect(out).toEqual({ status: 200, body: { stored: false } });
    expect(fetch).not.toHaveBeenCalled();
    expect(JSON.stringify((console.info as unknown as { mock: { calls: unknown[] } }).mock.calls)).toContain(
      "apple.siwa_unconfigured"
    );
  });

  it("swaps the code and keeps the refresh token", async () => {
    configured();
    const fetch = appleAnswers("001234.me");
    expect(await call(token, { body: { code: "c.abc" } })).toEqual({ status: 200, body: { stored: true } });
    expect(fetch).toHaveBeenCalledOnce();
    expect(db.row("apple_tokens", ME)).toMatchObject({ refresh_token: "r.kept" });
  });

  it("409 and keeps nothing when the code is another Apple Account's", async () => {
    configured();
    appleAnswers("009999.someone");
    expect((await call(token, { body: { code: "c.abc" } })).status).toBe(409);
    expect(db.row("apple_tokens", ME)).toBeUndefined();
  });

  it("400 for no code or a used one; 401 with no session; 502 when Apple is down", async () => {
    configured();
    expect((await call(token, { body: {} })).status).toBe(400);
    expect((await call(token, { body: { code: "has spaces" } })).status).toBe(400);
    expect((await call(token, { token: null, body: { code: "c" } })).status).toBe(401);
    appleAnswers("x", 400, { error: "invalid_grant" });
    expect((await call(token, { body: { code: "c.used" } })).status).toBe(400);
    appleAnswers("x", 503, {});
    expect((await call(token, { body: { code: "c.abc" } })).status).toBe(502);
  });
});
