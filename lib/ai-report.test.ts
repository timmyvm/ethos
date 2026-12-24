import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AI_REPORT_COPY, aiReportMailto } from "@/components/AiReport";

/*
 * Report this (App Review 1.2, plan P2a and 3.4): wherever something a model
 * wrote is on a screen it says "AI-generated feedback", and the way to say it is
 * wrong is right beside it. On a recording that is the better way to say it (What
 * he heard), what the coach made of it (Every number, and a stored recording) and
 * the boss's facts (which points they covered, and what was wrong); and Hostile
 * Q&A's verdict and his notes on it.
 */
const SURFACES: [string, number][] = [
  /* a shorter way to say it, and after a boss what they said that was wrong */
  ["components/result/Heard.tsx", 2],
  ["components/result/Points.tsx", 1],
  ["components/result/Numbers.tsx", 1],
  ["components/AccuracyCard.tsx", 1],
  ["app/hostile/page.tsx", 1],
  ["components/hostile/Notes.tsx", 1],
  ["components/hostile/StoredVerdict.tsx", 1],
];
const drawn = (file: string) => readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

describe("Report this beside each AI-generated feedback label", () => {
  for (const [file, labels] of SURFACES) {
    it(`${file}: ${labels} label${labels === 1 ? "" : "s"}, each with Report this right after it`, () => {
      const src = drawn(file);
      expect(src.match(/AI-generated feedback\.?\s*(?:<br \/>\s*)?<AiReport where=(?:"[^"]+"|\{[^}]+\})/g) ?? []).toHaveLength(labels);
      expect(src.match(/>\s*AI-generated feedback/g) ?? []).toHaveLength(labels);
    });
  }

  it("is on every place the coach's words are drawn: nothing a model wrote is on a screen without it", () => {
    /* the coach's supply, strength and judged rows, and the boss's claims, are drawn by these parts and no others */
    const parts = ["components/result/Heard.tsx", "components/result/Points.tsx", "components/result/Numbers.tsx", "components/AccuracyCard.tsx"];
    for (const file of ["components/result/ResultFlow.tsx", "components/RepResult.tsx", "app/rep/[id]/page.tsx"]) expect(drawn(file), file).not.toMatch(/coach\.(strength|focus|coachLine)|citedMoment|\.improve|\.quote/);
    for (const file of parts) expect(drawn(file), file).toMatch(/<AiReport /);
  });

  it("mails Ethos with the place and the recording, never a broken-app subject", () => {
    const href = aiReportMailto("Results, Tomorrow", "abc");
    expect(href.startsWith("mailto:hello@speakethos.com?")).toBe(true);
    expect(decodeURIComponent(href)).toContain(AI_REPORT_COPY.subject);
    expect(decodeURIComponent(href)).toContain("Recording abc, Results, Tomorrow");
  });
});
