import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AI_QUESTION, questionNote } from "@/lib/hostile-view";

/*
 * Hostile Q&A says whose words are whose (#563, the register's risk 5): his
 * questions, written by a model from what the person said, carry "AI-generated
 * question" on the screen that asks them, and his verdict carries "AI-generated
 * feedback", with the way to say it is wrong, on both screens it is on.
 */
const page = readFileSync("app/hostile/page.tsx", "utf8");
const floor = readFileSync("components/hostile/Floor.tsx", "utf8");
const notes = readFileSync("components/hostile/Notes.tsx", "utf8");

describe("Hostile Q&A's AI labels", () => {
  it("labels the question on the screen that asks it, under the question and before the way to answer", () => {
    expect(AI_QUESTION).toBe("AI-generated question");
    expect(questionNote(1)).toMatch(/^AI-generated question /);
    /* it is handed over with every question, and is there for as long as the question is: while it is asked, and while they answer it */
    expect(page).toContain("whose={question ? questionNote(turn) : undefined}");
    const asked = floor.indexOf("<Question {...p.question}");
    expect(asked).toBeGreaterThan(-1);
    expect(floor.slice(asked, asked + 120)).toContain("whose={p.whose}");
    expect(floor).toMatch(/\{whose \? <p className="hq-whose">\{whose\}<\/p> : null\}/);
    expect(floor.indexOf("<RecordKey ")).toBeGreaterThan(asked);
  });

  it("labels the verdict, and his notes on it, each with the way to report it", () => {
    expect(page.slice(page.indexOf("<Verdict "), page.indexOf("<Notes "))).toMatch(/AI-generated feedback\. <AiReport /);
    expect(notes).toMatch(/AI-generated feedback\. <AiReport /);
  });
});
