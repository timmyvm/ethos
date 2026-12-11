import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LONG_TOPIC, LONGER_TOPIC } from "@/lib/topics";

/*
 * Hostile Q&A's question screen gives its height to the question and to
 * Demos, never to a band between them (#564, DESIGN 7). The camera that
 * measured it is in DECISIONS #564; these pin the rules it found.
 */
const page = readFileSync(join(process.cwd(), "app/hostile/page.tsx"), "utf8");
const css = readFileSync(join(process.cwd(), "app/globals.css"), "utf8");
const question = page.slice(
  page.indexOf('{phase === "question" && pending && ('),
  page.indexOf('{phase === "verdict" && verdict && ('),
);

describe("Hostile Q&A's question room", () => {
  it("sizes the question by Today's topic steps", () => {
    expect(LONG_TOPIC).toBe(40);
    expect(LONGER_TOPIC).toBe(60);
    expect(question).toContain("pending.question.length > LONGER_TOPIC");
    expect(question).toContain("pending.question.length > LONG_TOPIC");
  });

  it("uses the display sizes only on a phone with the height for them", () => {
    const block = css.slice(css.indexOf("@media (min-height: 740px)"), css.indexOf("@container (max-height: 103px)"));
    expect(block).toContain(".hostile-question {");
    expect(block).toContain("min(var(--text-display), 10.2vw)");
    expect(block).toContain(".hostile-question.hostile-question-long");
    expect(block).toContain(".hostile-question.hostile-question-longer");
  });

  it("grows Demos's room first and sends what he cannot take above the question", () => {
    const spacer = question.indexOf('className="flex-[1_1_0%]"');
    const eyebrow = question.indexOf('className="eyebrow mt-4"');
    expect(spacer).toBeGreaterThan(-1);
    expect(spacer).toBeLessThan(eyebrow);
    expect(question).toContain("flex-[1000_1_0%]");
    expect(question).toContain("max-h-[calc((min(100vw,430px)-40px)*1.06)]");
    expect(question).toContain("110cqw");
  });

  it("lets Demos step out of a room too small for him, so Record stays on screen", () => {
    expect(css).toMatch(/@container \(max-height: 103px\) \{\s*\.hostile-q-room \.topic-demos \{\s*display: none;/);
  });
});
