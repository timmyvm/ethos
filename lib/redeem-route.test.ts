import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

/**
 * POST /api/redeem from the iPhone app (plan P1, App Review 3.1.1): the
 * shell's user agent is refused before the session is read or a guess is
 * spent; a browser still redeems. The route's limits and writes are held
 * by lib/billing-routes.test.ts.
 */
const USER = "6f1c2b9e-0d4a-4c1e-9a77-3b2f5e8d1c40";

const h = vi.hoisted(() => ({
  writes: [] as Record<string, unknown>[],
  limits: [] as string[],
}));

vi.mock("@/lib/db", () => ({
  getUserFromAuthHeader: vi.fn(async (header: string | null) => (header === "Bearer tok_user" ? { id: USER } : null)),
  supabaseAdmin: () => ({
    from: () => ({
      upsert: async (row: Record<string, unknown>) => {
        h.writes.push(row);
        return { error: null };
      },
    }),
  }),
}));
vi.mock("@/lib/rate-limit", () => ({
  clientIp: () => "203.0.113.9",
  consumeRateLimit: vi.fn(async (subject: string) => {
    h.limits.push(subject);
    return { allowed: true, window: null, retryAfterS: 0 };
  }),
}));

import { getUserFromAuthHeader } from "@/lib/db";
import { POST as redeem } from "@/app/api/redeem/route";

const SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const SHELL =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0";

async function call(agent: string) {
  const req = new Request("https://preview.speakethos.test/api/redeem", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer tok_user", "user-agent": agent },
    body: JSON.stringify({ code: "ETHOS-INVITE" }),
  });
  const res = await redeem(req as unknown as NextRequest);
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

beforeEach(() => {
  h.writes = [];
  h.limits = [];
  vi.mocked(getUserFromAuthHeader).mockClear();
  vi.stubEnv("PREMIUM_UNLOCK_CODE", "ETHOS-INVITE");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/redeem from the app", () => {
  it("refuses the shell's agent first: no session read, no guess spent, nothing written", async () => {
    const out = await call(SHELL);
    expect(out.status).toBe(403);
    expect(out.body.error).toBe("Codes can’t be used in the app.");
    expect(getUserFromAuthHeader).not.toHaveBeenCalled();
    expect(h.limits).toEqual([]);
    expect(h.writes).toEqual([]);
  });

  it("still takes the right code from a browser", async () => {
    const out = await call(SAFARI);
    expect(out).toEqual({ status: 200, body: { ok: true } });
    expect(h.writes).toEqual([{ user_id: USER, premium: true, premium_source: "code", premium_until: null }]);
  });
});
