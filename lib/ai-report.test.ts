import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AI_REPORT_COPY, aiReportMailto } from "@/components/AiReport";

/*
 * Report this (App Review 1.2, plan P2a and 3.4): wherever something a model
 * wrote is on a screen it says "AI-generated feedback", and the way to say it is
 * wrong is right beside it. On a recording that is what the coach judged (its own page,
 * and the same page over the score) and the boss's facts (which points they covered,
 * and what was wrong); and Hostile Q&A's verdict and his notes on it.
 */
const SURFACES: [string, number][] = [
  /* a boss's points, with what was wrong under the one it was about, and everything a model judged on a recording's own page */
  ["components/result/Round.tsx", 1],
  ["components/RepResult.tsx", 1],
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
    /* the judged rows (lib/numbers.ts foldedRows) and the boss's claims (PointList) are drawn by these two and no others, and what he read of it as a whole is drawn by nobody */
    for (const file of ["components/result/Round.tsx", "components/RepResult.tsx"]) expect(drawn(file), file).toMatch(/<PointList |foldedRows\(/);
    for (const file of ["components/result/ResultFlow.tsx", "components/result/Heard.tsx", "components/result/Score.tsx", "components/result/Groove.tsx", "app/rep/[id]/page.tsx"]) expect(drawn(file), file).not.toMatch(/<PointList |foldedRows\(|coach\.(strength|focus|coachLine)/);
    expect(drawn("components/RepResult.tsx")).not.toMatch(/coach\??\.(strength|focus|coachLine)/);
    /* the better way to put something is his too: it is the answer in the word sheet, which says whose it is */
    expect(drawn("components/WordSheet.tsx")).toMatch(/AI|model/);
  });

  it("mails Ethos with the place and the recording, never a broken-app subject", () => {
    const href = aiReportMailto("Results, Tomorrow", "abc");
    expect(href.startsWith("mailto:hello@speakethos.com?")).toBe(true);
    expect(decodeURIComponent(href)).toContain(AI_REPORT_COPY.subject);
    expect(decodeURIComponent(href)).toContain("Recording abc, Results, Tomorrow");
    expect(decodeURIComponent(aiReportMailto("Results, Tomorrow", null, "I never said that"))).toContain("What’s wrong with it: I never said that.");
  });

  it("is one sheet everywhere: three things that can be wrong, and one key, which writes the email and sends nothing itself", () => {
    const src = drawn("components/AiReport.tsx");
    expect(src.match(/\{ id: "[a-z]+", label: "/g)).toHaveLength(3);
    expect(src).toMatch(/<Key wants="Pick one" disabled=\{!up\}/);
    expect(src).not.toMatch(/fetch\(|sendBeacon/);
  });
});
