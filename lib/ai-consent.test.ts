import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BANNED_PHRASES, gymWord } from "./register";

/*
 * The AI consent (plan C4, C11; App Review 5.1.2(i)): the versioned
 * record, the page's view of it, the ask through the gate on screen, and
 * Agree and Withdraw against a stand-in Supabase client.
 */
const h = vi.hoisted(() => ({
  client: null as null | {
    auth: {
      getSession: () => Promise<{ data: { session: unknown } }>;
      updateUser: (attrs: { data: Record<string, unknown> }) => Promise<{ error: unknown }>;
      refreshSession: () => Promise<{ data: { session: unknown }; error: unknown }>;
    };
  },
}));
vi.mock("./supabase-browser", () => ({ supabaseBrowser: () => h.client }));

const {
  AI_CONSENT_COPY,
  AI_CONSENT_HEADER,
  AI_CONSENT_KEY,
  AI_CONSENT_STATUS,
  AI_CONSENT_VERSION,
  AI_PROCESSORS,
  agreeAiConsent,
  aiConsentHere,
  aiConsentMissing,
  aiConsentSaid,
  askAiConsent,
  deviceConsentHeaders,
  hasAiConsent,
  isAskingAiConsent,
  watchAsking,
  isAiConsentRefusal,
  onAiConsentAsk,
  withdrawAiConsent,
} = await import("./ai-consent");

/** A Storage in memory, for localStorage and sessionStorage. */
function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => (m.has(k) ? m.get(k)! : null),
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, String(v)),
  };
}

/** A signed-in session whose metadata is `meta`, and the writes made to it. */
function signedIn(meta: Record<string, unknown> = {}, fail: { update?: boolean; refresh?: boolean } = {}) {
  const user = { id: "u1", user_metadata: { ...meta } };
  const writes: Record<string, unknown>[] = [];
  let refreshes = 0;
  h.client = {
    auth: {
      getSession: async () => ({ data: { session: { access_token: "t", user } } }),
      updateUser: async ({ data }) => {
        if (fail.update) return { error: new Error("offline") };
        writes.push(data);
        Object.assign(user.user_metadata, data);
        return { error: null };
      },
      refreshSession: async () => {
        refreshes++;
        return fail.refresh ? { data: { session: null }, error: new Error("offline") } : { data: { session: { user } }, error: null };
      },
    },
  };
  return { user, writes, refreshes: () => refreshes };
}

beforeEach(() => {
  h.client = null;
  const [localStorage, sessionStorage] = [memoryStorage(), memoryStorage()];
  vi.stubGlobal("window", { localStorage, sessionStorage });
  vi.stubGlobal("localStorage", localStorage);
  vi.stubGlobal("sessionStorage", sessionStorage);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/* The AI consent's contract (plan 3.1, Wave 0; C4). */
describe("hasAiConsent", () => {
  const at = "2026-12-15T09:00:00.000Z";

  it("is yes for a record of the current version", () => {
    expect(AI_CONSENT_VERSION).toBe(1);
    expect(hasAiConsent({ [AI_CONSENT_KEY]: { v: AI_CONSENT_VERSION, at } })).toBe(true);
    expect(hasAiConsent({ full_name: "Sam", ai_consent: { v: 1, at } })).toBe(true);
  });

  it("is no for anything else: none, an older or newer version, a malformed record", () => {
    for (const meta of [
      undefined,
      null,
      "ai_consent",
      {},
      { ai_consent: true },
      { ai_consent: null },
      { ai_consent: { at } },
      { ai_consent: { v: 0, at } },
      { ai_consent: { v: 2, at } },
      { ai_consent: { v: "1", at } },
    ]) {
      expect(hasAiConsent(meta), JSON.stringify(meta)).toBe(false);
    }
  });
});

describe("AI_PROCESSORS", () => {
  it("names OpenAI for the words and Anthropic for the feedback, in that order", () => {
    expect(AI_PROCESSORS.map((p) => p.name)).toEqual(["OpenAI", "Anthropic"]);
    expect(AI_PROCESSORS.map((p) => p.does)).toEqual(["speech to words", "feedback"]);
  });

  it("names the two Privacy names", () => {
    const privacy = readFileSync("app/(marketing)/privacy/page.tsx", "utf8");
    for (const p of AI_PROCESSORS) expect(privacy).toContain(p.name);
  });

  it("keeps the copy rules: one sentence each, no em dash, nothing banned", () => {
    for (const { name, line } of AI_PROCESSORS) {
      expect(line.startsWith(name), line).toBe(true);
      expect(line).toMatch(/[^.]\.$/);
      expect(line).not.toMatch(/—/);
      expect(gymWord(line), line).toBeNull();
      for (const w of BANNED_PHRASES) expect(line.toLowerCase(), line).not.toContain(w);
    }
  });
});

describe("isAiConsentRefusal", () => {
  it("is a 428 that says so, and nothing else", () => {
    expect(AI_CONSENT_STATUS).toBe(428);
    expect(isAiConsentRefusal(428, { aiConsent: true, error: "x" })).toBe(true);
    expect(isAiConsentRefusal(428, { error: "x" })).toBe(false);
    expect(isAiConsentRefusal(429, { aiConsent: true })).toBe(false);
    expect(isAiConsentRefusal(428, null)).toBe(false);
  });
});

describe("the page's view of the yes", () => {
  it("reads a session's metadata, and this device's yes only with no session", async () => {
    expect(await aiConsentHere()).toBe(false);
    signedIn({ [AI_CONSENT_KEY]: { v: AI_CONSENT_VERSION, at: "t" } });
    expect(await aiConsentHere()).toBe(true);
    signedIn({});
    window.localStorage.setItem("ethos.aiConsent", String(AI_CONSENT_VERSION));
    expect(await aiConsentHere()).toBe(false);
    h.client = null;
    expect(await aiConsentHere()).toBe(true);
    expect(deviceConsentHeaders()).toEqual({ [AI_CONSENT_HEADER]: String(AI_CONSENT_VERSION) });
  });

  it("says back what they said and when, from the account's record and nowhere else", async () => {
    const at = "2026-12-03T09:00:00.000Z";
    signedIn({ [AI_CONSENT_KEY]: { v: AI_CONSENT_VERSION, at } });
    expect(await aiConsentSaid()).toEqual({ yes: true, at: Date.parse(at) });
    signedIn({});
    expect(await aiConsentSaid()).toEqual({ yes: false, at: null });
    h.client = null;
    window.localStorage.setItem("ethos.aiConsent", String(AI_CONSENT_VERSION));
    expect(await aiConsentSaid()).toEqual({ yes: true, at: null });
  });

  it("asks the server whether a yes is missing, and reads unknown as no", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ required: true, consent: false })));
    vi.stubGlobal("fetch", fetchMock);
    expect(await aiConsentMissing()).toBe(true);
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ required: false, consent: true })));
    expect(await aiConsentMissing()).toBe(false);
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 503 }));
    expect(await aiConsentMissing()).toBe(false);
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    expect(await aiConsentMissing()).toBe(false);
  });
});

describe("asking", () => {
  it("asks through the gate on screen, and no gate is no", async () => {
    expect(await askAiConsent("recorder")).toBe(false);
    const seen: string[] = [];
    const off = onAiConsentAsk(async (where) => {
      seen.push(where);
      return true;
    });
    expect(await askAiConsent("hostile")).toBe(true);
    off();
    expect(await askAiConsent("hostile")).toBe(false);
    expect(seen).toEqual(["hostile"]);
  });

  /* The wait behind the question said "Still sending" fifteen seconds in, over "Nothing goes until you agree" (25 Dec, on the phone). */
  it("says that the question is up until it is answered, for a wait behind it that is sending nothing", async () => {
    const heard: boolean[] = [];
    const stop = watchAsking(() => heard.push(isAskingAiConsent()));
    let answer: (yes: boolean) => void = () => {};
    const off = onAiConsentAsk(() => new Promise((r) => { answer = r; }));
    const asked = askAiConsent("recorder");
    expect(isAskingAiConsent()).toBe(true);
    answer(true);
    await asked;
    expect(isAskingAiConsent()).toBe(false);
    expect(heard).toEqual([true, false]);
    off();
    stop();
  });

  it("a sheet that asks in its own place has the question while it is up, and the page's gate has it back after", async () => {
    const seen: string[] = [];
    const gate = onAiConsentAsk(async () => { seen.push("gate"); return true; });
    const sheet = onAiConsentAsk(async () => { seen.push("sheet"); return true; });
    await askAiConsent("words");
    sheet();
    await askAiConsent("recorder");
    gate();
    expect(seen).toEqual(["sheet", "gate"]);
    expect(await askAiConsent("recorder")).toBe(false);
  });
});

describe("Agree and Withdraw", () => {
  it("Agree writes the versioned record and refreshes the session, so the next token carries it", async () => {
    const s = signedIn();
    expect(await agreeAiConsent()).toBe(true);
    expect(s.writes).toHaveLength(1);
    const record = s.writes[0][AI_CONSENT_KEY] as { v: number; at: string };
    expect(record.v).toBe(AI_CONSENT_VERSION);
    expect(Number.isNaN(Date.parse(record.at))).toBe(false);
    expect(s.refreshes()).toBe(1);
    expect(hasAiConsent(s.user.user_metadata)).toBe(true);
    // A session's yes is the account's, never this device's.
    expect(deviceConsentHeaders()).toEqual({});
  });

  it("Agree that did not save says so, written or not refreshed", async () => {
    signedIn({}, { update: true });
    expect(await agreeAiConsent()).toBe(false);
    signedIn({}, { refresh: true });
    expect(await agreeAiConsent()).toBe(false);
  });

  it("Agree with no session is this device's yes", async () => {
    expect(await agreeAiConsent()).toBe(true);
    expect(deviceConsentHeaders()).toEqual({ [AI_CONSENT_HEADER]: String(AI_CONSENT_VERSION) });
  });

  it("Withdraw takes the record off the account and the device, and refreshes", async () => {
    window.localStorage.setItem("ethos.aiConsent", String(AI_CONSENT_VERSION));
    const s = signedIn({ [AI_CONSENT_KEY]: { v: AI_CONSENT_VERSION, at: "t" } });
    expect(await withdrawAiConsent()).toBe(true);
    expect(s.writes).toEqual([{ [AI_CONSENT_KEY]: null }]);
    expect(s.refreshes()).toBe(1);
    expect(hasAiConsent(s.user.user_metadata)).toBe(false);
    expect(deviceConsentHeaders()).toEqual({});
  });
});

describe("the sheet's words (COPY-RULES)", () => {
  const all = [
    ...Object.values(AI_CONSENT_COPY.title),
    ...AI_PROCESSORS.map((p) => p.line),
    AI_CONSENT_COPY.word,
    AI_CONSENT_COPY.wordToo,
    AI_CONSENT_COPY.wordNo,
    AI_CONSENT_COPY.first,
    AI_CONSENT_COPY.close,
    AI_CONSENT_COPY.privacy,
    AI_CONSENT_COPY.agree,
    AI_CONSENT_COPY.notNow,
    AI_CONSENT_COPY.failed,
    AI_CONSENT_COPY.retry,
    AI_CONSENT_COPY.refused,
  ];

  it("has no em dash, no banned word, and never says Allow", () => {
    for (const line of all) {
      expect(line).not.toMatch(/—/);
      expect(gymWord(line), line).toBeNull();
      for (const w of BANNED_PHRASES) expect(line.toLowerCase(), line).not.toContain(w);
      expect(line, line).not.toMatch(/\ballow\b/i);
    }
  });

  /* Lighter, never vaguer (25 Dec): it lost a sentence and a heading's worth of height, and not one thing that anybody is agreeing to. */
  it("puts no full stop on a title, and says who gets what, what comes of it, and that nothing goes before the yes", () => {
    for (const title of Object.values(AI_CONSENT_COPY.title)) expect(title).not.toMatch(/\.$/);
    const [openai, anthropic] = AI_PROCESSORS.map((p) => p.line);
    expect(openai).toMatch(/^OpenAI gets your voice\b.*words\.$/);
    expect(anthropic).toMatch(/^Anthropic gets those words and your numbers\b.*feedback\.$/);
    expect(AI_CONSENT_COPY.first).toBe("Nothing goes until you agree.");
    // The one negation, in Help's own words (content/help.ts).
    const help = readFileSync("content/help.ts", "utf8");
    expect(help).toContain(AI_CONSENT_COPY.close);
  });

  /* There is one yes, kept once: agreeing to a sentence is agreeing to be scored, and the sheet a word is in says so. */
  it("before a better word says what that one sends, and that it is the same yes", () => {
    expect(AI_CONSENT_COPY.word).toMatch(/this sentence to Anthropic\.$/);
    for (const { name } of AI_PROCESSORS) expect(AI_CONSENT_COPY.wordToo).toContain(name);
    expect(AI_CONSENT_COPY.wordToo).toMatch(/^The same yes/);
  });
});
