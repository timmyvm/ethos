import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/*
 * A first-time tester said of the tabs "none of the pages match really"
 * (docs/refs/feedback/2026-10-25-dark-tabs.md): each had its own colour
 * world. The stage that answered it is gone with the redesign, and so is
 * every coloured ground: a trait's colour is a small accent and its name
 * is in ink, so the files that draw the tabs reach for no `tone-wash` and
 * no `tone-ink`.
 */
const root = path.resolve(__dirname, "..");
/* Source without its comments, so a comment naming the old material
   does not count as using it. */
const src = (file: string) =>
  readFileSync(path.join(root, file), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
    .replace(/^\s*\/\/.*$/gm, "");

describe("no tab has a colour world of its own", () => {
  it("You stands on the ground: no stage, no card, and one Demos on it, at the front of his own tail", () => {
    for (const f of ["app/you/page.tsx", "components/you/Who.tsx", "components/you/Tail.tsx", "components/you/Five.tsx", "components/you/Earned.tsx"]) {
      expect(src(f), f).not.toMatch(/<HeroStage\b|<YouDemos\b|className="[^"]*\bcard\b/);
      if (f !== "components/you/Tail.tsx") expect(src(f), f).not.toMatch(/<Demos\b/);
    }
  });

  it("no hero keeps its old colour world", () => {
    expect(src("app/you/page.tsx")).not.toMatch(/kind: "coin"/);
  });
});

describe("under the hero, colour is an accent", () => {
  const tabs = [
    "components/home/Today.tsx",
    "components/home/Row.tsx",
    "components/lessons/LessonsSheet.tsx",
    "components/lessons/OneLesson.tsx",
    "components/lessons/SkillWalk.tsx",
    "app/say/page.tsx",
    "components/home/ShelfSheet.tsx",
    "app/games/page.tsx",
    "components/games/BossKey.tsx",
    "app/history/page.tsx",
    "app/you/page.tsx",
  ];
  for (const file of tabs) {
    it(`${file} wears no trait wash and sets no name in a trait's ink`, () => {
      expect(src(file)).not.toMatch(/\btone-wash\b|\btone-ink\b|\btone-fill\b/);
    });
  }

  it("a skill's colour on You is its line, and its name is said in ink", () => {
    const five = src("components/you/Five.tsx");
    expect(five).toMatch(/<span className="skill-name">\{row\.name\}<small>/);
    expect(five).toMatch(/tone=\{toneOf\(hue\)\}/);
    const css = readFileSync(path.join(root, "app/globals.css"), "utf8");
    expect(css.match(/\.skill-name \{([^}]*)\}/)?.[1]).not.toMatch(/color/);
    /* beside its name on a lesson it is a dot, no bigger than a letter */
    expect(css.match(/\.skill-dot \{([^}]*)\}/)?.[1]).toMatch(/width: 12px; height: 12px; border-radius: 50%/);
  });
});
