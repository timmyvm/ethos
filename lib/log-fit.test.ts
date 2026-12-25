import { describe, expect, it } from "vitest";
import { fitted } from "./log-fit";

/* every letter ten wide, so a line of 200 holds twenty of them */
const wide = (t: string) => t.length * 10;
const fit = (words: string, over = {}) => fitted({ before: "Mon 21 Dec.", words, after: "Open it", width: 200, lines: 2, wide, ...over });

describe("a sentence that stays on two lines", () => {
  it("is left alone where it fits", () => {
    expect(fit("A rule you live by.")).toBe("A rule you live by.");
  });
  it("gives up its last words, whole ones, for what comes after it", () => {
    const all = "Explain how interest works to someone.";
    /* "Mon 21 Dec. Explain" is the first line, and the second has to end in "Open it" */
    expect([200, 220, 260].map((width) => fit(all, { width }))).toEqual(["Explain how…", "Explain how interest…", "Explain how interest works to…"]);
    expect(fit(all, { width: 400 })).toBe(all);
  });
  it("takes off the stop it was cut at", () => {
    expect(fit("One two three, four five six seven eight nine ten.", { width: 170 })).not.toMatch(/[,.]…$/);
  });
  it("always has one word of it, however little room there is", () => {
    expect(fit("Extraordinarily long words everywhere.", { width: 60 })).toBe("Extraordinarily…");
  });
});
