import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/*
 * A first-time tester said of the tabs "none of the pages match really"
 * (docs/refs/feedback/2026-10-25-dark-tabs.md): each had its own colour
 * world. The stage that answered it is gone with the redesign, and so is
 * every coloured ground: the page's ground is plain on all four, a skill's
 * name is in ink, and the files that draw the tabs reach for no `tone-wash`
 * and no `tone-ink`. Since 31 Dec (#989) a skill's colour is also the pane
 * its number is held in: a flat tile, never a ground. And each tab's one
 * big thing stands in a booth, the same panel of ink on all four: You's is
 * his tail's.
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
  it("You stands on the plain ground: no stage of a colour of its own, no card, and him in no file but his own tail's, where he is only there for a moment", () => {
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

  it("a skill's colour on You is its pane and its line, and its name is said in ink", () => {
    const five = src("components/you/Five.tsx");
    /* one of the five: a pane in the skill's tint, its line in the skill's colour, and its name under them. One of the coach's four has no colour: its pane is the booth's ink */
    expect(five).toMatch(/<span className=\{row\.hue \? "pane" : "pane booth"\} data-hue=\{row\.hue \?\? undefined\} data-dark=\{row\.hue \? undefined : ""\}>/);
    expect(five).toMatch(/<span className="cap">\{row\.name\}<\/span>/);
    expect(five).toMatch(/tone=\{toneOf\(hue\)\}/);
    const look = readFileSync(path.join(root, "app/look/you.css"), "utf8");
    expect(look.match(/\.you-skill > \.cap \{([^}]*)\}/)?.[1]).toMatch(/color: var\(--ink\)/);
    /* and none of them is a row of grey words any more: the same thing is drawn one way on the page */
    expect(five).not.toMatch(/skill-words/);
    expect(readFileSync(path.join(root, "app/globals.css"), "utf8")).not.toMatch(/\.skill-words/);
  });
});
