import { describe, expect, it } from "vitest";
import { LESSONS } from "@/content/lessons";
import { TOPICS } from "./topics";
import { curly } from "./typeset";

describe("quotes, turned the way they were meant", () => {
  it("turns an apostrophe and both ends of a quotation", () => {
    expect(curly("A decision you nearly didn't make")).toBe("A decision you nearly didn’t make");
    expect(curly('often "basically" or "literally". The')).toBe("often “basically” or “literally”. The");
    expect(curly('Say "my new phone" once, then just "it".')).toBe("Say “my new phone” once, then just “it”.");
    expect(curly("End on what changed, not on 'so yeah'.")).toBe("End on what changed, not on ‘so yeah’.");
  });
  it("leaves none straight in any topic or lesson, and changes nothing else", () => {
    for (const t of [...TOPICS.map((x) => x.prompt), ...LESSONS.flatMap((l) => [l.title, l.blurb])]) {
      const said = curly(t);
      expect(said).not.toMatch(/['"]/);
      expect(said.replace(/[‘’]/g, "'").replace(/[“”]/g, '"')).toBe(t);
    }
  });
});
