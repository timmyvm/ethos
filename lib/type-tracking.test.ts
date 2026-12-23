import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Heavy type is tracked in as far as its letters allow and no further. Lexend's
 * "ry" and "yw" touch at -0.015em at 700 and 800, so the ceiling is -0.012em at
 * every size; its figures, kerned close, touch from -0.01em ("22", "23", "25"),
 * so a number stops at -0.005em. `scripts/look-kerning.mjs` draws every pair of
 * the app's own headings in the real face and counts the ones whose ink joins.
 */
const css = ["app/globals.css", "components/record/record.css"].map((f) => readFileSync(f, "utf8")).join("\n").replace(/\/\*[\s\S]*?\*\//g, "");
const LETTERS = -0.012;
const FIGURES = -0.005;

/** Every rule that sets a tracking: its selector, the tracking in em, and the weight it names, in either spelling. */
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*letter-spacing:\s*(-?[0-9.]+)em[^{}]*)\}/g)].map((m) => ({
  selector: m[1].trim().split("\n").pop()!.trim(),
  em: Number(m[3]),
  weight: Number(/font:\s*(\d{3})\s/.exec(m[2])?.[1] ?? /font-weight:\s*(\d+)/.exec(m[2])?.[1] ?? 0) || null,
}));
/** Figures, named, so a new one is a decision. */
const NUMBERS = /^\.(huge|clock|fact > b|stair-price|rc-label > b)/;

describe("heavy type is tracked in no further than its letters allow", () => {
  it("no rule is past -0.012em", () => {
    expect(rules.length).toBeGreaterThan(10);
    expect(rules.filter((r) => r.em < LETTERS - 1e-9 && !NUMBERS.test(r.selector)).map((r) => `${r.selector} ${r.em}em`)).toEqual([]);
  });

  it("and no number is past -0.005em", () => {
    expect(rules.filter((r) => NUMBERS.test(r.selector) && r.em < FIGURES - 1e-9).map((r) => `${r.selector} ${r.em}em`)).toEqual([]);
    const nums = [...css.matchAll(/--text-(num-[a-z]+)--letter-spacing:\s*(-?[0-9.]+)em/g)];
    expect(nums.map((m) => m[1]).sort()).toEqual(["num-hero", "num-l", "num-m", "num-s", "num-xl"]);
    for (const m of nums) expect(Number(m[2]), m[1]).toBeGreaterThanOrEqual(FIGURES);
  });

  it("the copy sizes stay inside it too", () => {
    for (const m of css.matchAll(/--text-(?!num)([a-z]+)--letter-spacing:\s*(-?[0-9.]+)em/g)) expect(Number(m[2]), m[1]).toBeGreaterThanOrEqual(LETTERS);
  });
});
