import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AI_REPORT_COPY, aiReportMailto } from "@/components/AiReport";

/*
 * Report this (App Review 1.2, plan P2a and 3.4): every "AI-generated
 * feedback" label on the results and on Hostile Q&A's verdict carries
 * the line that reports what the model wrote, on the line under it.
 * Hostile's "AI-generated question" is covered by its verdict's line.
 * The Weekly boss's Accuracy card wears its own: its verdicts are a model's.
 */
const SURFACES: [string, number][] = [
  ["components/RepResult.tsx", 3],
  ["app/hostile/page.tsx", 1],
  ["components/AccuracyCard.tsx", 1],
];

describe("Report this under each AI-generated feedback label", () => {
  for (const [file, labels] of SURFACES) {
    it(`${file}: ${labels} label${labels === 1 ? "" : "s"}, each with Report this under it`, () => {
      const src = readFileSync(file, "utf8");
      const found = src.match(/AI-generated feedback\s*<br \/>\s*<AiReport where="[^"]+"/g) ?? [];
      expect(found).toHaveLength(labels);
      expect(src.match(/>\s*AI-generated feedback\s*</g) ?? []).toHaveLength(labels);
    });
  }

  it("mails Ethos with the place and the recording, never a broken-app subject", () => {
    const href = aiReportMailto("Results, Tomorrow", "abc");
    expect(href.startsWith("mailto:hello@speakethos.com?")).toBe(true);
    expect(decodeURIComponent(href)).toContain(AI_REPORT_COPY.subject);
    expect(decodeURIComponent(href)).toContain("Recording abc, Results, Tomorrow");
  });
});
