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

  /** Parts that only wear what a screen hands them, and the screen that does. It is the screen that has to say the word. */
  const PARTS: Record<string, string[]> = {
    "components/press/Key.tsx": [],
    "components/press/PictureKey.tsx": ["lib/games-menu.ts"],
    "components/rep/Minute.tsx": ["app/rep/page.tsx"],
    "components/result/Under.tsx": ["app/boss/page.tsx", "components/result/ResultFlow.tsx"],
  };
  /** A file that wears it is about Premium, and says so in words: the colour is never the only sign. */
  it("is worn only where the word Premium, or a price, is on the same screen", () => {
    const silent = FILES.filter((f) => !(f in PARTS) && /\broyal\b|royal-(?:ink|tint|edge)/.test(source(f)) && !/Premium|price/i.test(source(f)));
    expect(silent).toEqual([]);
    for (const f of Object.values(PARTS).flat()) expect(source(f), f).toMatch(/Premium/);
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

  /** What costs money is in full colour and says so. It is never a padlock (#200), and never greyed for looks. */
  it("is never drawn as a lock", () => {
    for (const f of FILES) expect(source(f), f).not.toMatch(/\bart\.lock\b|\bIcon(?:Lock|Padlock)\b|\bLockIcon\b/);
  });
});
