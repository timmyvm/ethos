import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * One tier, one colour, one word (DECISIONS #280, DESIGN.md section 3).
 *
 * Royal means it costs money, and nothing else may wear it. Orange is a press
 * and green is earned, so a thing you pay for wears neither: money buys
 * cosmetics and more practice, never a score, a streak or a star, and that is
 * the distinction the whole product rests on.
 */
const ROOTS = ["app", "components"];

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return full === "app/workbench" ? [] : tsxFiles(full);
    return full.endsWith(".tsx") ? [full] : [];
  });
}
const FILES = ROOTS.flatMap(tsxFiles);
const noComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const source = (f: string) => noComments(readFileSync(f, "utf8"));

describe("royal means it costs money", () => {
  it("has files to check (so a bad glob can't pass silently)", () => {
    expect(FILES.length).toBeGreaterThan(60);
  });

  /** A file that wears it is about Premium, and says so in words: the colour is never the only sign. */
  it("is worn only where the word Premium, or a price, is on the same screen", () => {
    const silent = FILES.filter((f) => f !== "components/press/Key.tsx" && /\broyal\b|royal-(?:ink|tint|edge)/.test(source(f)) && !/Premium|price/i.test(source(f)));
    expect(silent).toEqual([]);
  });

  it("is never on the same thing as orange or green", () => {
    const offences = FILES.flatMap((f) =>
      source(f)
        .split("\n")
        .filter((l) => /\b(?:text|bg|border)-royal/.test(l) && /\b(?:text|bg|border)-(?:go|good)\b/.test(l))
        /* one thing that is a press for somebody who has it and a door for somebody who does not is one or the other, never both */
        .filter((l) => !/\?[^:]*:[^:]*$/.test(l.trim()))
        .map((l) => `${f}: ${l.trim().slice(0, 120)}`)
    );
    expect(offences).toEqual([]);
  });

  it("and the tier's own name never renders in one of them", () => {
    const offences = FILES.flatMap((f) =>
      source(f)
        .split("\n")
        .filter((l) => />\s*Premium|Premium\s*</.test(l) && /\btext-(?:go|good)(?:-ink)?\b/.test(l))
        .map((l) => `${f}: ${l.trim().slice(0, 120)}`)
    );
    expect(offences).toEqual([]);
  });

  it("has one name for the tier", () => {
    for (const f of FILES) {
      expect(source(f), `${f} still says "Ethos Premium"`).not.toContain("Ethos Premium");
      expect(/>\s*Pro\s*</.test(source(f)), `${f} still renders "Pro" as the tier`).toBe(false);
    }
  });

  /** The glyph is a door, and it stays two strokes so it cannot grow into the padlock #200 forbids. */
  it("draws the premium glyph as two paths inside Glyph", () => {
    const icon = readFileSync("components/Icon.tsx", "utf8");
    const at = icon.indexOf("export function IconPremium");
    const body = icon.slice(at, at + 700);
    const fn = body.slice(0, body.indexOf("\n}\n"));
    expect(fn).toContain("<Glyph");
    expect(fn).not.toMatch(/fill=|#[0-9a-fA-F]{3,6}/);
    expect([...fn.matchAll(/<path /g)].length).toBe(2);
  });
});
