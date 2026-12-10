import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/*
 * The cohesion pass (26 Oct; docs/refs/feedback/2026-10-25-dark-tabs.md).
 * A first-time tester said of the five tabs "none of the pages match
 * really": each had its own colour world. Practice's sky stage became
 * the house grammar, and this holds it:
 *
 *  1. Every tab but Today opens on the one stage material, `HeroStage`,
 *     which is the sky at the sheet radius and the screen's one
 *     `elev-2`. Today left it in the home round (#393, Timothy's pick of
 *     direction B, "the object"): its card is the practice in its
 *     trait's colour family with the lesson's glass object, held below.
 *  2. Under the hero nothing has a coloured fill or wash: a trait's
 *     colour is a small accent (its 8px mark, a ring's arc, a short bar)
 *     and its name is in ink, so the files that draw the tabs reach for
 *     no `tone-wash` and no `tone-ink`.
 *  3. The old colour worlds are gone from the heroes: no deep sage score
 *     card, no amber floor card.
 */
const root = path.resolve(__dirname, "..");
/* Source without its comments, so a comment naming the old material
   does not count as using it. */
const src = (file: string) =>
  readFileSync(path.join(root, file), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
    .replace(/^\s*\/\/.*$/gm, "");

describe("every tab opens on the one stage", () => {
  const heroes: [string, string][] = [
    ["Lessons", "components/lessons/LessonCard.tsx"],
    ["Practice", "app/games/page.tsx"],
    ["Log", "components/log/LogStage.tsx"],
  ];
  for (const [tab, file] of heroes) {
    it(`${tab} draws its hero with HeroStage`, () => {
      expect(src(file).match(/<HeroStage\b/g)?.length).toBe(1);
    });
  }

  /*
   * You left the stage (#485, Timothy 16 Nov: "make it all one nice card
   * ... remove demos from that card"): one neutral card holds the photo,
   * the name, the level, the XP bar and the three numbers, Imprint's Me.
   */
  it("You opens on one card, not the stage, with no Demos on it", () => {
    const you = src("app/you/page.tsx");
    expect(you).not.toMatch(/<HeroStage\b/);
    expect(you).not.toMatch(/<YouDemos\b/);
    expect(you.match(/data-look="you-card"/g)?.length).toBe(1);
    // Under Say it better's card since #507, so its top is the list's 12, not the title's 20.
    expect(you).toMatch(/<section aria-label="Your profile" data-look="you-card" className="card mt-3 p-5">/);
  });

  it("the stage is Practice's sky, at the sheet radius, the screen's one lift", () => {
    const stage = src("components/ui/HeroStage.tsx");
    expect(stage).toMatch(/intro-stage tone-sky practice-stage hero-stage elev-2/);
    expect(stage).toContain("min-h-[160px]");
    expect(stage).toContain("p-5");
    expect(stage).toContain("hero-words");
    const css = readFileSync(path.join(root, "app/globals.css"), "utf8");
    // The words keep to the left 60%, and clear of a figure's square.
    expect(css).toMatch(/\.hero-words \{\s*max-width: 60%;/);
    expect(css).toMatch(/\.hero-stage\[data-figure\] \.hero-words \{\s*max-width: min\(60%, calc\(100% \+ 10px - var\(--art\) \* var\(--art-k\)\)\);/);
  });

  it("no hero keeps its old colour world", () => {
    expect(src("components/log/LogStage.tsx")).not.toMatch(/card-score|sage-mist|sage-lit|text-cream/);
    expect(src("components/home/HomeHero.tsx")).not.toMatch(/topic-card|rec-amber|<HeroStage\b|practice-stage/);
    expect(src("app/you/page.tsx")).not.toMatch(/kind: "coin"/);
  });

  it("a trait's own tone never paints the stage (data-trait goes on the chip)", () => {
    expect(src("components/lessons/LessonCard.tsx")).not.toMatch(/<HeroStage[^>]*data-trait/);
  });
});

/*
 * Today's card (#393). The one place a trait's colour is a ground, and
 * only in its own family (`.home-hero[data-family]`), never the lessons
 * tones' washes: the card is today's practice, so it is the practice's
 * trait, and nothing under it wears a fill.
 */
describe("Today opens on the object", () => {
  const hero = src("components/home/HomeHero.tsx");
  const page = src("app/page.tsx");
  const css = readFileSync(path.join(root, "app/globals.css"), "utf8");
  const home = css.slice(css.indexOf("/* the home (#393) */"), css.indexOf("end of the home (#393)"));

  it("the page draws the card once, with no Demos anywhere on it", () => {
    expect(page.match(/<HomeHero\b/g)?.length).toBe(1);
    for (const file of [page, hero, src("components/home/ModeRows.tsx"), src("components/home/TodayFoot.tsx")]) {
      expect(file).not.toMatch(/DemosArt|DemosClip|demos-/);
    }
  });

  it("the card stands the lesson's object, its one vector file, and holds the one Start", () => {
    expect(hero).toContain("<HeroObject key={object} id={object} />");
    expect(hero).toMatch(/const src = objectSrc\(id\)/);
    expect(hero).toMatch(/<LessonGlyph\s+src=\{src\}/);
    expect(hero).not.toMatch(/srcSet/);
    // Start, and in its place while the roulette has the card, "Take this
    // one": the same pill, never both on screen, and never disabled by a
    // spin (D14).
    expect(hero.match(/className="home-start press"/g)?.length).toBe(2);
    expect(hero).toMatch(/>\s*Start\s*</);
    expect(hero).toMatch(/onClick=\{take\} className="home-start press">\s*Take this one/);
    expect(hero).not.toMatch(/disabled=\{reel\.rolling\}\s*className=\{`home-start/);
    expect(hero).toContain('aria-label="Spin a new topic"');
  });

  it("the card's colour is its family, set by data-family and never by a tone wash", () => {
    expect(hero).toMatch(/data-family=\{loading \? "none" : family\}/);
    expect(hero).not.toMatch(/\btone-wash\b|\btone-fill\b|data-trait=\{family/);
    for (const f of ["pause", "fillers", "repairs", "pace", "range"]) {
      expect(home).toContain(`.home-hero[data-family="${f}"] {`);
      expect(home).toContain(`:root[data-theme="dark"] .home-hero[data-family="${f}"] {`);
    }
  });

  /* #500 (Timothy, 18 Nov: "I don't fuck with all the cards on the
     homepage"): the card is the one box. The games' rows, the foot and
     the tester's tile stand on the ground: no fill, no edge, no shadow. */
  it("the card is the one lifted thing and the one box: nothing under it has a fill, an edge or a shadow", () => {
    for (const file of ["app/page.tsx", "components/home/ModeRows.tsx", "components/home/TodayFoot.tsx"]) {
      expect(src(file)).not.toMatch(/\belev-\d\b|className="[^"]*\bcard\b/);
    }
    const rule = (sel: string) =>
      [...home.matchAll(new RegExp(`(?:^|\\n)${sel.replace(/[.[\]()]/g, "\\$&")} \\{([^}]*)\\}`, "g"))].map((m) => m[1]).join("\n");
    for (const sel of [".home-modes", ".home-mode", ".home-mode-words", ".home-foot", ".home-fig", ".home-tile", ".home-freeze"]) {
      const body = rule(sel);
      expect(body, sel).not.toMatch(/background|box-shadow|border:|filter/);
    }
    expect(home).not.toMatch(/:root\[data-theme="dark"\] \.home-tile \{/);
  });
});

describe("under the hero, colour is an accent", () => {
  const tabs = [
    "app/page.tsx",
    "components/home/HomeHero.tsx",
    "components/home/ModeRows.tsx",
    "components/home/TodayFoot.tsx",
    "components/home/AvatarCoin.tsx",
    "app/lessons/page.tsx",
    "components/lessons/LessonCard.tsx",
    "app/history/page.tsx",
    "app/you/page.tsx",
  ];
  for (const file of tabs) {
    it(`${file} wears no trait wash and sets no name in a trait's ink`, () => {
      expect(src(file)).not.toMatch(/\btone-wash\b|\btone-ink\b|\btone-fill\b/);
    });
  }

  it("a trait's mark is 8px at most", () => {
    const css = readFileSync(path.join(root, "app/globals.css"), "utf8");
    const dot = css.match(/\.trait-dot \{([^}]*)\}/)?.[1] ?? "";
    expect(dot).toMatch(/width:\s*8px/);
    expect(dot).toMatch(/height:\s*8px/);
  });

  /*
   * The fix round: the objects stand on a transparent ground, so a row
   * shows its picture on a small tile and no square of tone fills the
   * row; the stage's picture is the glyph standing in the studio light;
   * and progress has one rule, sage on sand for what you earned. Since
   * #559 the picture is a one-colour glyph, and the tile is its trait's
   * stage with the glyph in the trait's tone: a 44px accent, the same
   * pairing the stat tiles use, and the only colour in the row.
   */
  it("Lessons' rows are quiet: the glyph on its trait's small tile, earned bars in sage", () => {
    const card = src("components/lessons/LessonCard.tsx");
    expect(card).toContain("<LessonArt lesson={lesson} size={44} />");
    expect(card).toContain("lesson-tile");
    expect(card).not.toMatch(/tone="neutral"|lesson-art-quiet|stage-art/);
    expect(card).toContain("<LessonArt lesson={lesson} size={132} stage />");
    const css = readFileSync(path.join(root, "app/globals.css"), "utf8");
    expect(css).toMatch(/\.lesson-tile \{\s*background: var\(--tone-stage, var\(--color-surface\)\);\s*color: var\(--tone, var\(--color-ink\)\);/);
  });

  it("the lesson pictures are cut out: no file paints a ground behind its object", () => {
    const names = readdirSync(path.join(root, "public/lessons"));
    expect(names.filter((n) => n.endsWith(".svg"))).toHaveLength(15);
    for (const name of names) {
      // A mask's own white field (the glyphs' cut-outs, #559) is not a ground.
      const svg = readFileSync(path.join(root, "public/lessons", name), "utf8").replace(/<mask[\s\S]*?<\/mask>/g, "");
      // A full-bleed rect or a background style would be a tile of colour behind the object.
      expect(svg, name).not.toMatch(/<rect[^>]*width="96"[^>]*height="96"|background/);
    }
  });
});
