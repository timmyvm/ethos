import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AI_QUESTION } from "@/lib/hostile-view";

/*
 * Hostile Q&A says whose words are whose (#563, the register's risk 5): his
 * questions, written by a model from what the person said, carry "AI-generated
 * question" on the screen that asks them, and his verdict carries "AI-generated
 * feedback", with the way to say it is wrong, on both screens it is on.
 */
const page = readFileSync("app/hostile/page.tsx", "utf8");
const notes = readFileSync("components/hostile/Notes.tsx", "utf8");

describe("Hostile Q&A's AI labels", () => {
  it("labels the question on the screen that asks it, under the question and before the way to answer", () => {
    expect(AI_QUESTION).toBe("AI-generated question");
    /* the line under his question, until they are answering it: then it is what to do */
    expect(page).toContain("const tip = turn > 0 ? (hot ? ANSWER_WITH : AI_QUESTION) :");
    const asked = page.indexOf("<Bubble key={speaks} say={speaks}");
    const label = page.indexOf("{tip === AI_QUESTION ?");
    expect(asked).toBeGreaterThan(-1);
    expect(label).toBeGreaterThan(asked);
    expect(page.indexOf("<RecordKey ")).toBeGreaterThan(label);
  });

  it("labels the verdict, and his notes on it, each with the way to report it", () => {
    expect(page.slice(page.indexOf("<Verdict "), page.indexOf("<Notes "))).toMatch(/AI-generated feedback\. <AiReport /);
    expect(notes).toMatch(/AI-generated feedback\. <AiReport /);
  });
});
