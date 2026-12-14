import { generateKeyPairSync } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { fakeDb, type FakeDb } from "./billing-fakes";

/*
 * DELETE /api/account and Sign in with Apple (plan S2, C10; design.md B7
 * step 4): the account's kept refresh token is revoked at Apple before
 * the auth user goes, and nothing Apple answers, or fails to answer, ever
 * stops the deletion. Apple's REST API is a stand-in fetch; the key is a
 * fresh P-256 pair in the three variables Timothy's T8 sets. No call
 * leaves the process.
 */

const USER = "6f1c2b9e-0d4a-4c1e-9a77-3b2f5e8d1c40";
const TOKEN = "r.kept.for.revoke";

const h = vi.hoisted(() => ({ db: null as unknown }));

vi.mock("@/lib/stripe", () => ({
  stripeClient: () => null,
  webhookSecret: () => null,
  billingConfigured: () => false,
  stripeLivemode: () => false,
}));
vi.mock("@/lib/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/db")>()),
  supabaseAdmin: () => h.db,
  getUserFromAuthHeader: vi.fn(async (header: string | null) =>
    header === "Bearer tok_user" ? { id: USER, anonymous: false, email: "tim@example.com" } : null
  ),
}));

import { DELETE } from "@/app/api/account/route";

const PEM = generateKeyPairSync("ec", { namedCurve: "prime256v1" })
  .privateKey.export({ type: "pkcs8", format: "pem" })
  .toString();

let db: FakeDb;
let logs: string[];

/** Apple's two endpoints, answering in turn; each call notes whether the account still stood. */
function apple(answers: (Response | Error)[]) {
  const calls: { url: string; form: Record<string, string>; accountStood: boolean }[] = [];
  const fetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(url),
      form: Object.fromEntries(new URLSearchParams(String(init?.body ?? ""))),
      accountStood: db.state.users.has(USER),
    });
    const next = answers.shift() ?? new Response("", { status: 200 });
    if (next instanceof Error) throw next;
    return next;
  });
  vi.stubGlobal("fetch", fetch);
  return calls;
}

function withKey() {
  vi.stubEnv("APPLE_TEAM_ID", "TEAM123456");
  vi.stubEnv("APPLE_SIWA_KEY_ID", "KEY1234567");
  vi.stubEnv("APPLE_SIWA_KEY_P8", PEM);
}

function keptToken() {
  db.put("apple_tokens", { user_id: USER, refresh_token: TOKEN });
}

async function deleteAccount(): Promise<{ status: number; body: Record<string, unknown> }> {
  const req = new Request("https://preview.speakethos.test/api/account", {
    method: "DELETE",
    headers: { authorization: "Bearer tok_user" },
  });
  const res = await DELETE(req as unknown as NextRequest);
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

const events = () =>
  logs.map((l) => {
    try {
      return (JSON.parse(l) as { evt?: string }).evt ?? null;
    } catch {
      return null;
    }
  });

beforeEach(() => {
  db = fakeDb([USER]);
  h.db = db.asClient();
  logs = [];
  const keep = (...args: unknown[]) => void logs.push(args.map(String).join(" "));
  vi.spyOn(console, "error").mockImplementation(keep);
  vi.spyOn(console, "info").mockImplementation(keep);
  vi.stubEnv("APPLE_TEAM_ID", "");
  vi.stubEnv("APPLE_SIWA_KEY_ID", "");
  vi.stubEnv("APPLE_SIWA_KEY_P8", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("DELETE /api/account revokes Sign in with Apple, and never waits on Apple", () => {
  it("revokes the kept token at Apple while the account still stands, then deletes it", async () => {
    withKey();
    keptToken();
    const calls = apple([new Response("", { status: 200 })]);

    expect(await deleteAccount()).toEqual({ status: 200, body: { ok: true } });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://appleid.apple.com/auth/revoke");
    expect(calls[0].form).toMatchObject({
      client_id: "com.speakethos.app",
      token: TOKEN,
      token_type_hint: "refresh_token",
    });
    expect(calls[0].form.client_secret.split(".")).toHaveLength(3);
    expect(calls[0].accountStood).toBe(true);
    expect(db.state.deletedUsers).toEqual([USER]);
    expect(events()).toContain("apple.revoked");
    expect(events()).not.toContain("apple.revoke_failed");
  });

  it("deletes the account when Apple refuses the revoke (400), after one retry and a log line", async () => {
    withKey();
    keptToken();
    const calls = apple([new Response('{"error":"invalid_client"}', { status: 400 }), new Response("", { status: 400 })]);

    expect(await deleteAccount()).toEqual({ status: 200, body: { ok: true } });
    expect(calls).toHaveLength(2);
    expect(db.state.deletedUsers).toEqual([USER]);
    expect(events()).toContain("apple.revoke_failed");
  });

  it("deletes the account when Apple cannot be reached at all", async () => {
    withKey();
    keptToken();
    const calls = apple([new TypeError("fetch failed"), new TypeError("fetch failed")]);

    expect(await deleteAccount()).toEqual({ status: 200, body: { ok: true } });
    expect(calls).toHaveLength(2);
    expect(db.state.deletedUsers).toEqual([USER]);
    expect(events()).toContain("apple.revoke_failed");
  });

  it("takes Apple's second answer when the first was a 5xx", async () => {
    withKey();
    keptToken();
    const calls = apple([new Response("", { status: 503 }), new Response("", { status: 200 })]);

    expect((await deleteAccount()).status).toBe(200);
    expect(calls).toHaveLength(2);
    expect(events()).toContain("apple.revoked");
    expect(events()).not.toContain("apple.revoke_failed");
  });

  it("deletes the account without the server's key (T8 not set yet), and says so in the log", async () => {
    keptToken();
    const calls = apple([]);

    expect(await deleteAccount()).toEqual({ status: 200, body: { ok: true } });
    expect(calls).toHaveLength(0);
    expect(db.state.deletedUsers).toEqual([USER]);
    expect(events()).toContain("apple.revoke_unconfigured");
  });

  it("logs an Apple account with no token kept, the gap a missing key leaves, and still deletes it", async () => {
    db.state.accounts.set(USER, { app_metadata: { provider: "apple", providers: ["apple"] } });
    const calls = apple([]);

    expect(await deleteAccount()).toEqual({ status: 200, body: { ok: true } });
    expect(calls).toHaveLength(0);
    expect(db.state.deletedUsers).toEqual([USER]);
    const line = logs.find((l) => l.includes("apple.revoke_no_token"));
    expect(line && JSON.parse(line)).toEqual({ evt: "apple.revoke_no_token", key: "missing" });
  });

  it("reads an Apple identity as an Apple account too, and names the key as set when it is", async () => {
    withKey();
    db.state.accounts.set(USER, {
      app_metadata: { provider: "email", providers: ["email"] },
      identities: [{ provider: "apple", id: "001234.abcd", identity_data: { sub: "001234.abcd" } }],
    } as never);
    apple([]);

    expect((await deleteAccount()).status).toBe(200);
    const line = logs.find((l) => l.includes("apple.revoke_no_token"));
    expect(line && JSON.parse(line)).toEqual({ evt: "apple.revoke_no_token", key: "set" });
  });

  it("logs apple.revoke_unknown when the account can't be read to tell, and still deletes it (security F4)", async () => {
    withKey();
    db.state.fail.push({ table: "auth.users", op: "get", error: { code: "500", message: "auth down" } });
    const calls = apple([]);

    expect(await deleteAccount()).toEqual({ status: 200, body: { ok: true } });
    expect(calls).toHaveLength(0);
    expect(db.state.deletedUsers).toEqual([USER]);
    const line = logs.find((l) => l.includes("apple.revoke_unknown"));
    expect(line && JSON.parse(line)).toEqual({ evt: "apple.revoke_unknown", key: "set" });
  });

  it("logs apple.revoke_unknown when the read throws", async () => {
    const admin = (db.client.auth as unknown as { admin: { getUserById: (id: string) => Promise<unknown> } }).admin;
    admin.getUserById = async () => {
      throw new Error("socket hang up");
    };
    apple([]);

    expect((await deleteAccount()).status).toBe(200);
    expect(db.state.deletedUsers).toEqual([USER]);
    expect(events()).toContain("apple.revoke_unknown");
  });

  it("says nothing about Apple for an account that never used it", async () => {
    withKey();
    const calls = apple([]);

    expect(await deleteAccount()).toEqual({ status: 200, body: { ok: true } });
    expect(calls).toHaveLength(0);
    expect(events().filter((e) => e?.startsWith("apple."))).toEqual([]);
  });

  it("revokes nothing when an earlier step stops the deletion, so the account keeps its Apple sign-in", async () => {
    withKey();
    keptToken();
    db.put("reps", { user_id: USER, audio_path: "reps/1-a.webm" });
    db.state.fail.push({ table: "storage:audio", op: "remove", error: { code: "XX000", message: "storage down" } });
    const calls = apple([]);

    const res = await deleteAccount();
    expect(res.status).toBe(502);
    expect(calls).toHaveLength(0);
    expect(db.state.deletedUsers).toEqual([]);
  });

  it("puts no token, key, id or address in any log line", async () => {
    withKey();
    keptToken();
    apple([new TypeError("fetch failed"), new Response("", { status: 400 })]);

    await deleteAccount();
    const all = logs.join("\n");
    expect(all).not.toContain(TOKEN);
    expect(all).not.toContain(USER);
    expect(all).not.toContain("BEGIN PRIVATE KEY");
    expect(all).not.toContain("tim@example.com");
  });
});
