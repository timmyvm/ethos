import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AI_WROTE, questionNote } from "@/lib/hostile-view";

/*
 * Hostile Q&A says whose words are whose (#563, the register's risk 5): his
 * questions, written by a model from what the person said, say "AI-generated"
 * on the screen that asks them, and his verdict carries "AI-generated
 * feedback", with the way to say it is wrong, on the page it is on and in the Log.
 *
 * It stood right under his words, and tapped somebody on the shoulder in the
 * middle of an argument. It is at the foot of the same page now, shorter, and
 * there for exactly as long as the question is. Never gone.
 */
const page = readFileSync("app/hostile/page.tsx", "utf8");
const floor = readFileSync("components/hostile/Floor.tsx", "utf8");
const verdict = readFileSync("components/hostile/Verdict.tsx", "utf8");
const stored = readFileSync("components/hostile/StoredVerdict.tsx", "utf8");

describe("Hostile Q&A's AI labels", () => {
  it("labels the question on the screen that asks it, at its foot, for as long as it is there", () => {
    expect(AI_WROTE).toBe("AI-generated");
    expect([1, 2].map(questionNote)).toEqual(["1 of 2, AI-generated", "2 of 2, AI-generated"]);
    /* it is handed over with every question, and is there for as long as the question is: while it is asked, and while they answer it */
    expect(page).toContain("whose={question ? questionNote(turn) : undefined}");
    expect(floor).toMatch(/\{p\.question && p\.whose \? <p className="hq-whose hq-last-line">\{p\.whose\}<\/p> : null\}/);
    /* words that are read, at the size the smallest of them are, and not only for a screen reader */
    expect(floor).not.toMatch(/sr-only[^\n]*p\.whose/);
  });

  it("labels the verdict, his notes with it, and the same in the Log, each with the way to report it", () => {
    expect(verdict).toMatch(/AI-generated feedback\. <AiReport /);
    expect(stored).toMatch(/AI-generated feedback\. <AiReport /);
  });
});
