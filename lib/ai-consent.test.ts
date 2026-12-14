import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AI_CONSENT_KEY, AI_CONSENT_VERSION, AI_PROCESSORS, ensureAiConsent, hasAiConsent } from "./ai-consent";
import { BANNED_PHRASES, gymWord } from "./register";

/* The AI consent's contract (plan 3.1, Wave 0; C4). P2a builds the sheet on it. */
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

describe("ensureAiConsent, before P2a", () => {
  it("lets every take through, asking nothing", async () => {
    expect(await ensureAiConsent()).toBe(true);
    expect(await ensureAiConsent("recorder")).toBe(true);
    expect(await ensureAiConsent("hostile")).toBe(true);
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
