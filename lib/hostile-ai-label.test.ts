import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/*
 * Hostile Q&A says whose words are whose (#563, the register's risk 5):
 * the verdict carries "AI-generated feedback", and Demos's questions,
 * written by a model from the person's own take, carry "AI-generated
 * question" on the screen that asks them.
 */
const page = readFileSync(join(process.cwd(), "app/hostile/page.tsx"), "utf8");
const block = (from: string, to: string) => page.slice(page.indexOf(from), page.indexOf(to, page.indexOf(from)));

describe("Hostile Q&A's AI labels", () => {
  const question = block('{phase === "question" && pending && (', '{phase === "verdict" && verdict && (');
  const verdict = block('{phase === "verdict" && verdict && (', "Your take, measured");

  it("labels the question on the screen that asks it", () => {
    expect(question.length).toBeGreaterThan(0);
    expect(question).toContain("AI-generated question");
  });

  it("puts the label under the question, before the way to answer", () => {
    expect(question.indexOf("AI-generated question")).toBeGreaterThan(question.indexOf("text={pending.question}"));
    expect(question.indexOf("AI-generated question")).toBeLessThan(question.indexOf("Record my answer"));
  });

  it("keeps the verdict's own label", () => {
    expect(verdict).toContain("AI-generated feedback");
  });
});
