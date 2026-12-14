import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

/**
 * The server's half of the AI consent (lib/ai-consent-server.ts, plan C4):
 * each of the four routes that reach OpenAI or Anthropic answers 428
 * without the current version, before a limiter slot or Whisper; with it,
 * the route goes on (here to its limiter, set to refuse, so nothing past
 * the gate needs faking). A session's yes is read from the account's
 * record as GoTrue holds it now, never from the token's claims; a caller
 * with no session needs the device's header. Local mode (no service key)
 * asks for nothing.
 */

const h = vi.hoisted(() => ({
  limited: 0,
  transcribed: 0,
  /** GoTrue's current user_metadata by account, where it differs from what the token was minted with. */
  records: new Map<string, Record<string, unknown>>(),
}));

vi.mock("@/lib/db", () => {
  /* A JWT's subject is the verified user, as GoTrue would answer for it:
     its current record, which is what the token was minted with unless
     the account changed since (h.records). */
  const userOf = (header: string | null) => {
    if (!header?.startsWith("Bearer ")) return null;
    try {
      const claims = JSON.parse(Buffer.from(header.slice(7).split(".")[1], "base64url").toString("utf8"));
      if (typeof claims.sub !== "string") return null;
      const metadata = h.records.get(claims.sub) ?? claims.user_metadata ?? null;
      return { id: claims.sub, anonymous: false, email: null, metadata };
    } catch {
      return null;
    }
  };
  return {
    resolveAuthHeader: vi.fn(async (header: string | null) => {
      if (!header) return { kind: "none" };
      const user = userOf(header);
      return user ? { kind: "user", user } : { kind: "rejected" };
    }),
    getUserFromAuthHeader: vi.fn(async (header: string | null) => userOf(header)),
    findRepByClientId: vi.fn(async () => null),
    isPremium: vi.fn(async () => false),
    supabaseAdmin: vi.fn(() => null),
    saveRep: vi.fn(async () => null),
    uploadRepAudio: vi.fn(async () => null),
    removeRepAudio: vi.fn(async () => {}),
    previousEthosIndex: vi.fn(async () => null),
    bossIndexBetween: vi.fn(async () => null),
    gameRoundsBetween: vi.fn(async () => 0),
    previousPresence: vi.fn(async () => null),
    readMeterState: vi.fn(async () => ({ balance: 3, accruedOn: null, usedAt: null })),
    swapMeterState: vi.fn(async () => "swapped"),
  };
});
vi.mock("@/lib/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/rate-limit")>()),
  consumeRateLimit: vi.fn(async () => {
    h.limited++;
    return { allowed: false, window: "hour", retryAfterS: 60 };
  }),
  refundRateLimit: vi.fn(async () => {}),
}));
vi.mock("@/lib/transcribe", () => ({
  transcribe: vi.fn(async () => {
    h.transcribed++;
    throw new Error("never reached in these tests");
  }),
}));
vi.mock("@/lib/words-server", () => ({
  recallAnswer: vi.fn(() => null),
  rememberAnswer: vi.fn(),
  suggestAnswer: vi.fn(async () => null),
}));
vi.mock("@/lib/guest-minutes", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/guest-minutes")>()),
  guestMinutesRoom: vi.fn(async () => ({ allowed: true, full: null })),
  chargeGuestMinutes: vi.fn(async () => {}),
}));

import { POST as analyze } from "@/app/api/analyze/route";
import { POST as hostile } from "@/app/api/hostile/route";
import { POST as say } from "@/app/api/say/route";
import { POST as words } from "@/app/api/words/route";
import { GET as status } from "@/app/api/ai-consent/route";
import { AI_CONSENT_COPY, AI_CONSENT_HEADER, AI_CONSENT_VERSION, isAiConsentRefusal } from "@/lib/ai-consent";
import { aiConsentEnforced, aiConsentGiven } from "@/lib/ai-consent-server";
import { HOSTILE_PROMPTS } from "@/lib/hostile";

const ME = "6f1c2b9e-0d4a-4c1e-9a77-3b2f5e8d1c40";
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
/** A token whose claims say what the account's metadata held when it was issued. */
function token(meta: Record<string, unknown> = {}, sub = ME): string {
  return `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub, role: "authenticated", user_metadata: meta })}.sig`;
}
const AGREED = { ai_consent: { v: AI_CONSENT_VERSION, at: "2026-12-15T09:00:00.000Z" } };

type Caller = { bearer?: string | null; device?: boolean };
function headers({ bearer, device }: Caller, extra: Record<string, string> = {}): Record<string, string> {
  return {
    "x-forwarded-for": "203.0.113.7",
    ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
    ...(device ? { [AI_CONSENT_HEADER]: String(AI_CONSENT_VERSION) } : {}),
    ...extra,
  };
}
const audio = () => new Blob([new Uint8Array(2400)], { type: "audio/webm;codecs=opus" });

const ROUTES: Record<string, { sessionless: boolean; call: (c: Caller) => Promise<Response> }> = {
  analyze: {
    sessionless: true,
    call: (c) => {
      const form = new FormData();
      form.append("audio", audio(), "rep.webm");
      form.append("lessonId", "f1");
      const req = new Request("http://test.local/api/analyze", { method: "POST", headers: headers(c), body: form });
      return analyze(req as unknown as NextRequest);
    },
  },
  hostile: {
    sessionless: true,
    call: (c) => {
      const form = new FormData();
      form.append("phase", "question");
      form.append("promptId", HOSTILE_PROMPTS[0].id);
      form.append("audio", audio(), "hostile.webm");
      const req = new Request("http://test.local/api/hostile", { method: "POST", headers: headers(c), body: form });
      return hostile(req as unknown as NextRequest);
    },
  },
  say: {
    sessionless: false,
    call: (c) => {
      const form = new FormData();
      form.append("audio", audio(), "line.webm");
      form.append("better", "the point is");
      form.append("said", "the thing is");
      const req = new Request("http://test.local/api/say", { method: "POST", headers: headers(c), body: form });
      return say(req as unknown as NextRequest);
    },
  },
  words: {
    sessionless: false,
    call: (c) => {
      const body = JSON.stringify({ word: "stuff", sentence: "I did some stuff at work.", at: 12 });
      const req = new Request("http://test.local/api/words", {
        method: "POST",
        headers: headers(c, { "Content-Type": "application/json" }),
        body,
      });
      return words(req as unknown as NextRequest);
    },
  },
};

function enforce() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://supabase.test");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role");
}

beforeEach(() => {
  h.limited = 0;
  h.transcribed = 0;
  h.records.clear();
  vi.spyOn(console, "info").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("the four AI routes and the yes", () => {
  for (const [name, route] of Object.entries(ROUTES)) {
    describe(`/api/${name}`, () => {
      it("answers 428 to a session without the yes, before the limiter and Whisper", async () => {
        enforce();
        const res = await route.call({ bearer: token() });
        expect(res.status).toBe(428);
        const body = await res.json();
        expect(isAiConsentRefusal(res.status, body)).toBe(true);
        expect(body.error).toBe(AI_CONSENT_COPY.refused);
        expect(h.limited).toBe(0);
        expect(h.transcribed).toBe(0);
      });

      it("answers 428 to a yes for another version", async () => {
        enforce();
        const res = await route.call({ bearer: token({ ai_consent: { v: AI_CONSENT_VERSION + 1, at: "x" } }) });
        expect(res.status).toBe(428);
      });

      it("goes on with the yes in the token (to its limiter, here refusing)", async () => {
        enforce();
        const res = await route.call({ bearer: token(AGREED) });
        expect(res.status).toBe(429);
        expect(h.limited).toBeGreaterThan(0);
      });

      it("answers 428 to a token minted with the yes after the account withdrew it on another device (security F1)", async () => {
        enforce();
        const minted = token(AGREED);
        h.records.set(ME, { ai_consent: null });
        const res = await route.call({ bearer: minted });
        expect(res.status).toBe(428);
        expect(h.limited).toBe(0);
        expect(h.transcribed).toBe(0);
      });

      it("goes on with a token minted before the yes, once the account holds it", async () => {
        enforce();
        const minted = token();
        h.records.set(ME, AGREED);
        expect((await route.call({ bearer: minted })).status).toBe(429);
      });

      it("never takes the device's header for a session's own record", async () => {
        enforce();
        const res = await route.call({ bearer: token(), device: true });
        expect(res.status).toBe(428);
      });

      if (route.sessionless) {
        it("refuses a call with no session and no header, and takes the device's header", async () => {
          enforce();
          expect((await route.call({})).status).toBe(428);
          expect(h.limited).toBe(0);
          const res = await route.call({ device: true });
          expect(res.status).toBe(429);
        });
      }

      it("asks for nothing in local mode, where no account can hold a yes", async () => {
        const res = await route.call({ bearer: token() });
        expect(res.status).not.toBe(428);
      });
    });
  }
});

describe("GET /api/ai-consent", () => {
  const ask = (c: Caller) =>
    status(new Request("http://test.local/api/ai-consent", { headers: headers(c) }) as unknown as NextRequest);

  it("says nothing is required in local mode", async () => {
    expect(await (await ask({ bearer: token() })).json()).toMatchObject({ required: false, consent: true });
  });

  it("answers the same check the routes run, on the same token", async () => {
    enforce();
    expect(await (await ask({ bearer: token() })).json()).toMatchObject({ required: true, consent: false });
    expect(await (await ask({ bearer: token(AGREED) })).json()).toMatchObject({ required: true, consent: true });
    expect(await (await ask({})).json()).toMatchObject({ required: true, consent: false });
    expect(await (await ask({ device: true })).json()).toMatchObject({ required: true, consent: true });
    expect((await ask({ bearer: "not-a-jwt" })).status).toBe(401);
  });
});

describe("lib/ai-consent-server", () => {
  it("is enforced only where accounts exist", () => {
    expect(aiConsentEnforced()).toBe(false);
    enforce();
    expect(aiConsentEnforced()).toBe(true);
  });

  it("reads a session's current record and a sessionless device's header, never one for the other", () => {
    const req = (c: Caller) => new Request("http://test.local/x", { headers: headers(c) });
    expect(aiConsentGiven(req({ bearer: token() }), { id: ME, metadata: AGREED })).toBe(true);
    // The token's claims never count: only the record GoTrue answered with.
    expect(aiConsentGiven(req({ bearer: token(AGREED) }), { id: ME, metadata: {} })).toBe(false);
    expect(aiConsentGiven(req({ bearer: token(AGREED) }), { id: ME })).toBe(false);
    expect(aiConsentGiven(req({ bearer: token(), device: true }), { id: ME, metadata: {} })).toBe(false);
    expect(aiConsentGiven(req({ device: true }), null)).toBe(true);
    expect(aiConsentGiven(req({}), null)).toBe(false);
  });
});
