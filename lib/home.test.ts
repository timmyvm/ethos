import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LESSONS, lessonById } from "@/content/lessons";
import { PATH } from "@/content/path";
import { TRAIT, TRAITS, type TraitId } from "@/content/traits";
import type { Challenge } from "./challenge";
import type { RepRow } from "./client-data";
import {
  HOUSE_OBJECT,
  LINE_NAME,
  LINE_WORDS,
  RUN_NAME,
  TACTIC_OBJECT,
  TRAIT_OBJECT,
  TRAIT_OBJECTS,
  dayTurned,
  greetingName,
  heroObject,
  initialOf,
  fmtLine,
  lineFigure,
  objectSrc,
  runFigure,
} from "./home";

/*
 * Today, "the object" (#393). The card stands the glass object of the
 * tactic it leads with, every trait and every lesson has one, and every
 * number the foot prints (#500) is one of the person's own or a dash,
 * never a zero for something unknown.
 */
const root = path.resolve(__dirname, "..");

describe("every practice has its object", () => {
  it("each trait's three tactics map to a lesson of its own trait, by what the lesson teaches", () => {
    for (const t of TRAITS) {
      const ids = TACTIC_OBJECT[t.id];
      expect(ids).toHaveLength(t.howTo.length);
      for (const id of ids) expect(lessonById(id)?.trait, id).toBe(t.id);
    }
    // Where a tactic names its lesson, the lesson's object stands beside it.
    expect(TACTIC_OBJECT.pause).toEqual(["inside-or-after", "the-long-one", "the-landing"]);
    expect(TACTIC_OBJECT.repairs).toEqual(["finish-it", "or-rather", "know-the-landing"]);
    expect(TACTIC_OBJECT.range[0]).toBe("name-it-once");
    expect(TACTIC_OBJECT.range[2]).toBe("short-and-concrete");
    // "Stay quiet instead of saying um" (once "Let the gap sit", #483) is
    // a shut mouth holding a silence: the zip, not the overused-word
    // magnifier it once took by its place in the list.
    expect(TRAIT.fillers.howTo[2]).toMatch(/Stay quiet instead of saying "um"/);
    expect(TACTIC_OBJECT.fillers[2]).toBe("closed-mouth");
    expect(TACTIC_OBJECT.fillers).not.toContain("the-crutch");
  });

  it("each trait's own object is one of its lessons, and Pausing's is the hourglass", () => {
    for (const t of TRAITS) {
      expect(lessonById(TRAIT_OBJECT[t.id])?.trait).toBe(t.id);
      // The tile's order is the trait's three lessons, every one of them.
      expect([...TRAIT_OBJECTS[t.id]].sort()).toEqual(
        LESSONS.filter((l) => l.trait === t.id).map((l) => l.id).sort()
      );
    }
    expect(TRAIT_OBJECT.pause).toBe("the-long-one");
    expect(HOUSE_OBJECT).toBe("the-long-one");
  });

  it("every practice on the path resolves to an object of its own trait, its file on disk", () => {
    for (const p of PATH) {
      const id = heroObject(p.trait, p.tips[0]);
      expect(lessonById(id)?.trait, p.id).toBe(p.trait);
      expect(existsSync(path.join(root, "public", objectSrc(id))), id).toBe(true);
    }
  });

  it("the tactic picks the object; an unknown tip falls back to the trait's; no trait is the house's", () => {
    expect(heroObject("pause", TRAIT.pause.howTo[1])).toBe("the-long-one");
    expect(heroObject("pause", TRAIT.pause.howTo[0])).toBe("inside-or-after");
    expect(heroObject("fillers", TRAIT.fillers.howTo[0])).toBe("closed-mouth");
    expect(heroObject("pace", "Say which side you're on in your first sentence.")).toBe(TRAIT_OBJECT.pace);
    expect(heroObject(null)).toBe(HOUSE_OBJECT);
  });

  /* #478, #500: under the card only the games' two marks stand, and
     they are the stat icons' drawings (components/StatIcon.tsx), never a
     lesson's object. The card keeps its own. */
  it("only the card stands a lesson's object: the games' rows wear their stat marks, the foot none", () => {
    const rows = readFileSync(path.join(root, "components", "home", "ModeRows.tsx"), "utf8");
    expect(rows).not.toMatch(/objectSrc|LessonGlyph|\/lessons\//);
    expect(rows).toContain("<StatIcon kind={t.id} size={72} />");
    const foot = readFileSync(path.join(root, "components", "home", "TodayFoot.tsx"), "utf8");
    expect(foot).not.toMatch(/<img|StatIcon|objectSrc/);
    for (const gone of ["HomeTiles", "WeekTiles", "ModeTiles"]) {
      expect(existsSync(path.join(root, "components", "home", `${gone}.tsx`)), gone).toBe(false);
    }
    expect(existsSync(path.join(root, "components", "TraitGlyph.tsx"))).toBe(false);
  });

  it("each object is a vector on its own square: the file is an SVG with the 96u viewBox", () => {
    for (const l of LESSONS) {
      const svg = readFileSync(path.join(root, "public", objectSrc(l.id)), "utf8");
      expect(svg, l.id).toMatch(/^<svg [^>]*viewBox="0 0 96 96"/);
    }
  });
});

/*
 * The object's placement (#559): the lesson's glyph stands inside the
 * card, 16px in from its top and right, `--art-d` square: 20px less than
 * the card's object zone is tall (`--zone-b`), 56 to 120. The zone and
 * the square are read from the CSS and evaluated at each width, on a day
 * not yet spoken (`[data-spin="link"]`) and a day spoken: the glyph ends
 * above the topic, stands 6px or more right of the lead, the trait's chip
 * and the tactic, and never leaves the card. Until #559 the object stood
 * in a pale disc that rose 52px out of the card's top, and the greeting
 * stopped short to make room for it; Timothy, 10 Dec: "that circle
 * around the large icon kinda sucks".
 */
describe("the lesson's glyph stands inside the card's corner", () => {
  const css = readFileSync(path.join(root, "app", "globals.css"), "utf8");
  const home = css.slice(css.indexOf("/* the home (#393) */"), css.indexOf("end of the home (#393)"));
  const heroSrc = readFileSync(path.join(root, "components", "home", "HomeHero.tsx"), "utf8");
  /** The rule that starts at `head`, from `from` on. */
  const ruleAt = (head: string, from = 0) => {
    const at = home.indexOf(head, from);
    if (at < 0) throw new Error(`no ${head.trim()}`);
    return home.slice(at, home.indexOf("}", at));
  };
  /** Every custom property a rule sets. */
  const props = (rule: string) =>
    Object.fromEntries([...rule.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()])) as Record<string, string>;
  const hero = props(ruleAt("\n.home-hero {"));
  /* A day not yet spoken, from 360 up: its zone's foot 40px higher. */
  const openWide = props(ruleAt('.home-hero[data-spin="link"] {', home.indexOf('@media (min-width: 360px) {\n  .home-hero[data-spin="link"] {')));
  /* Under 360 (D22) the words take 56% and the zone is 98 tall. */
  const narrowAt = home.indexOf("@media (max-width: 359px) {\n  .home-hero {");
  const narrow = home.slice(narrowAt, home.indexOf("\n}\n", narrowAt));
  const narrowHero = props(ruleAt(".home-hero {", narrowAt));
  /* A short phone (320x568, the final pass of 19 Nov): the zone 78 tall, the topic a step down. */
  const shortAt = home.indexOf("@media (max-width: 359px) and (max-height: 640px) {");
  const short = home.slice(shortAt, home.indexOf("\n}\n", shortAt));
  const shortHero = props(ruleAt(".home-hero {", shortAt));
  const clamp = (lo: number, v: number, hi: number) => Math.min(Math.max(lo, v), hi);
  /* calc(), clamp(), min(), max(), px and cqw, each var() read from the same scope. */
  const evaluate = (expr: string, scope: Record<string, string>, content: number, seen: string[] = []): number => {
    const js = expr
      .replace(/var\(--([\w-]+)\)/g, (_, n: string) => {
        if (seen.includes(n) || scope[n] === undefined) throw new Error(`--${n} unset or circular in ${expr}`);
        return `(${evaluate(scope[n], scope, content, [...seen, n])})`;
      })
      .replace(/calc\(/g, "(")
      .replace(/([\d.]+)cqw/g, (_, n) => `(${n}*${content}/100)`)
      .replace(/([\d.]+)px/g, "$1");
    return Function("clamp", "max", "min", `return ${js};`)(clamp, Math.max, Math.min) as number;
  };
  const artRule = ruleAt("\n.home-hero-art {");
  const TOP = Number(artRule.match(/\n  top: (\d+)px;/)?.[1]);
  const RIGHT = Number(artRule.match(/\n  right: (\d+)px;/)?.[1]);
  const wordsMin = home.match(/\.home-hero-words \{[^}]*min-height: calc\(var\(--zone-b\) - (\d+)px\)/);
  const wordsWide = Number(home.match(/\n\.home-hero-words \{\s*max-width: (\d+)%;/)?.[1]) / 100;
  const wordsNarrow = Number(narrow.match(/\.home-hero-words \{\s*max-width: (\d+)%;/)?.[1]) / 100;
  const greetGuard = css.slice(css.indexOf("\n.home .large-title {"), css.indexOf("}", css.indexOf("\n.home .large-title {")));
  /*
   * The words beside the glyph, in the card's box, measured in the face at
   * 390 (lib/home.test.ts has no fonts; scripts/look-icons-flat-a.mjs
   * shoots them): the lead (18) and what the take costs under it (18,
   * 2px further down), or day one's "Your first recording", 113px at
   * most; on a day spoken the trait's chip 8 under the lead, 22 tall,
   * "Sentence restarts" the longest at 138, and the tactic's two lines
   * 8 under that, as wide as the words' column.
   */
  const PAD = 20;
  const LEAD = { l: PAD, r: PAD + 114, t: PAD, b: PAD + 18 + 2 + 18 };
  const CHIP = { l: PAD, r: PAD + 138, t: PAD + 18 + 8, b: PAD + 18 + 8 + 22 };
  const TACTIC_TOP = CHIP.b + 8;
  /** How far apart two boxes stand: negative where they overlap. */
  const gap = (a: { l: number; r: number; t: number; b: number }, b: { l: number; r: number; t: number; b: number }) =>
    Math.max(b.l - a.r, a.l - b.r, b.t - a.b, a.t - b.b);

  it("reads the zone and the glyph's square from the CSS; no disc, nothing rising out of the card", () => {
    expect(wordsMin).not.toBeNull();
    expect(hero["zone-b"]).toBe("clamp(140px, calc(71.4px + 28.57cqw), 160px)");
    expect(hero["art-d"]).toBe("clamp(56px, calc(var(--zone-b) - 20px), 120px)");
    expect(openWide["zone-b"]).toBe("clamp(100px, calc(31.4px + 28.57cqw), 120px)");
    expect(narrowAt).toBeGreaterThan(0);
    expect(narrowHero["zone-b"]).toBe("98px");
    expect(TOP).toBe(16);
    expect(RIGHT).toBe(16);
    expect(artRule).toMatch(/width: var\(--art-d\);/);
    expect(artRule).toMatch(/height: var\(--art-d\);/);
    expect(artRule).toMatch(/color: var\(--stage-ink\);/);
    expect(artRule).not.toMatch(/background|border-radius/);
    expect(wordsWide).toBe(0.48);
    expect(wordsNarrow).toBe(0.56);
    expect(css).not.toMatch(/--zone-t|--disc\b|object-disc|family-disc|--home-disc/);
    // The greeting keeps its whole row: nothing narrows it for the corner.
    expect(css).not.toMatch(/\.home \.large-title \{\s*max-width/);
    // A name too long even at the fit's floor ends in an ellipsis.
    expect(greetGuard).toMatch(/overflow: hidden;/);
    expect(greetGuard).toMatch(/white-space: nowrap;/);
    expect(greetGuard).toMatch(/text-overflow: ellipsis;/);
  });

  it("is the lesson's glyph, a mask in the card's ink, the same element that flies to the recording", () => {
    expect(heroSrc).toMatch(/<LessonGlyph[\s\S]*?className="home-hero-art vt-shared"/);
    expect(heroSrc).toMatch(/viewTransitionName: "practice-object"/);
    expect(heroSrc).not.toMatch(/<img/);
    const glyph = css.slice(css.indexOf("\n.lesson-glyph {"), css.indexOf("}", css.indexOf("\n.lesson-glyph {")));
    expect(glyph).toMatch(/background-color: currentColor;/);
    expect(glyph).toMatch(/\n  mask: var\(--glyph\) center \/ contain no-repeat;/);
    expect(glyph).toMatch(/-webkit-mask: var\(--glyph\) center \/ contain no-repeat;/);
  });

  it("on a short phone the zone is 78 tall and the topic takes the size a step down", () => {
    expect(shortAt).toBeGreaterThan(narrowAt);
    expect(shortHero["zone-b"]).toBe("78px");
    expect(short).toMatch(/\.home-display \{\s*font-size: 8\.8vw;/);
    expect(short).toMatch(/\.home-display\[data-long\] \{\s*font-size: 7\.4vw;/);
    // The roulette's reel in the same card, a step down too.
    expect(short).toMatch(/\.home-display\.home-reel \{\s*--reel-fs: min\(1\.75rem, 9\.4cqw\);/);
    // A day already spoken: under the trait and the tactic, the topic takes 16, not 24.
    expect(short).toMatch(/\.home-hero\[data-spin="glyph"\] \.home-hero-words:has\(\.tip-glyph\) ~ \.home-display \{\s*padding-top: 16px;/);
    // The sizes are the scale's own steps (34's and 28's at 320), never a new one.
    expect(home).toMatch(/\.home-display\[data-long\] \{\s*font-size: min\(2\.125rem, 8\.8vw\);/);
    expect(home).toMatch(/\.home-display\[data-longer\] \{\s*font-size: min\(1\.75rem, 7\.4vw\);/);
  });

  /* [width, short phone, a day spoken, the glyph's square] */
  for (const [width, shortPhone, spoken, size] of [
    [320, false, true, 78],
    [320, false, false, 78],
    [320, true, true, 58],
    [320, true, false, 58],
    [360, false, true, 120],
    [360, false, false, 91.4],
    [375, false, false, 95.7],
    [390, false, true, 120],
    [390, false, false, 100],
    [393, false, false, 100],
    [430, false, true, 120],
    [440, false, false, 100],
  ] as const) {
    it(`at ${width}${shortPhone ? " on a short phone" : ""}, a day ${spoken ? "spoken" : "not yet spoken"}: a ${size}px glyph 16px inside the card's corner, clear of the lead${spoken ? ", the chip and the tactic" : ""}, above the topic`, () => {
      const content = width - 40 - 40; // the column's gutters, then the card's padding
      const card = content + 40;
      const small = width < 360;
      const scope = {
        ...hero,
        ...(small ? narrowHero : {}),
        ...(!small && !spoken ? openWide : {}),
        ...(shortPhone ? shortHero : {}),
      };
      const d = evaluate(scope["art-d"], scope, content);
      const zoneB = evaluate(scope["zone-b"], scope, content);
      expect(d, "the glyph's square").toBeCloseTo(size, 0);
      const glyph = { l: card - RIGHT - d, r: card - RIGHT, t: TOP, b: TOP + d };
      expect(glyph.t, "inside the card").toBeGreaterThanOrEqual(0);
      expect(gap(glyph, LEAD), "clear of the lead").toBeGreaterThanOrEqual(6);
      if (spoken) {
        expect(gap(glyph, CHIP), "clear of the trait's chip").toBeGreaterThanOrEqual(6);
        const tactic = { l: PAD, r: PAD + (small ? wordsNarrow : wordsWide) * content, t: TACTIC_TOP, b: Infinity };
        expect(gap(glyph, tactic), "clear of the tactic").toBeGreaterThanOrEqual(6);
      }
      // The topic starts 24px under the words, which hold the zone's height.
      const topic = PAD + (zoneB - Number(wordsMin![1])) + 24;
      expect(glyph.b - 1e-6, "above the topic").toBeLessThanOrEqual(topic - 6);
      /* A day already spoken on a short phone: the words hold at least the
         lead (18), the trait's chip (22) and one line of the tactic (18),
         8 apart, and the topic stands 16 under them. */
      if (shortPhone && spoken) expect(glyph.b - 1e-6, "above One more's topic").toBeLessThanOrEqual(PAD + (18 + 8 + 22 + 8 + 18) + 16 - 6);
    });
  }
});

/*
 * Under the card (#500 review). The games' words hang from the row's
 * top: a one-line topic centred in the two lines a row holds stood the
 * name as far from its own topic as from the row above, and the boss's
 * topic is one line nearly every week. And the two expressions that
 * place things against the tab bar count the status bar's inset, since
 * the header starts under it: a bare 734 put the foot half under the
 * glass at 430x932 with a 59 inset, and a bare 160 put Another topic on
 * the bar's edge on an installed SE.
 */
describe("under the card: the rows hang from their top, and the bar's sums count the status bar", () => {
  const css = readFileSync(path.join(root, "app", "globals.css"), "utf8");
  const rule = (sel: string, from = 0) => {
    const at = css.indexOf(`${sel} {`, from);
    expect(at, sel).toBeGreaterThan(-1);
    return css.slice(at, css.indexOf("\n}", at));
  };
  it("each row's words, mark and chevron stand from its top, and the subject holds no lines of its own", () => {
    expect(rule("\n.home-mode")).toMatch(/align-items: flex-start;/);
    expect(rule("\n.home-mode")).toMatch(/min-height: 81px;/);
    const subject = rule("\n.home-mode-subject");
    expect(subject).not.toMatch(/min-height|align-items|display: flex/);
    expect(rule(".home-mode > svg:last-child")).toContain("margin-top: calc((var(--mark) - 14px) / 2);");
  });
  it("the foot's --rows-end and the card's short-screen height both take the top inset", () => {
    const ends = [...css.matchAll(/--rows-end: ([^;]+);/g)].map((m) => m[1]);
    expect(ends).toEqual(["calc(734px + env(safe-area-inset-top))", "calc(730px + env(safe-area-inset-top))"]);
    const hero = rule("\n.home-hero");
    const min = hero.slice(hero.indexOf("min-height: min("), hero.indexOf(");\n", hero.indexOf("min-height: min(")));
    expect(min).toContain("376px");
    expect(min).toMatch(/100svh - 160px - env\(safe-area-inset-top\) - var\(--nav-h\)/);
  });
});

/*
 * The foot (#500): the two numbers only Today holds, each a figure over
 * one plain line (#483's two seconds). Timothy could not read "Restarts";
 * "Clean run 46s" and a bare "Today's line 1.0" were the same kind of
 * label.
 */
describe("the foot's words are the traits' own units, split where the number stands", () => {
  it("noun and rate join to the unit Lessons and the results print", () => {
    for (const t of TRAITS) {
      const w = LINE_WORDS[t.id];
      expect(`${w.noun} ${w.rate}`, t.id).toBe(t.unit);
      expect(`${w.noun} ${w.rate}`).not.toMatch(/\/|wpm|per hundred|per minute/);
    }
  });
});

describe("today's line at the foot", () => {
  const line = (over: Partial<Challenge>): Challenge => ({
    trait: "pause",
    line: 1.8,
    direction: "higher",
    value: 0,
    closed: false,
    today: null,
    cleared: { n: 4, of: 5 },
    week: "2026-10-26",
    q: 0.3,
    ...over,
  });

  it("an open line is the number to beat over what to do, in words", () => {
    expect(lineFigure(line({}))).toEqual({
      state: "open",
      figure: "1.8",
      rate: "a minute",
      label: "Today's line: more pauses between sentences",
      said: "Today's line: over 1.8 pauses between sentences a minute.",
    });
    expect(lineFigure(line({ trait: "fillers", direction: "lower", line: 0.9 }))).toMatchObject({
      figure: "0.9",
      rate: "in 100 words",
      label: "Today's line: fewer um or uh",
    });
    expect(lineFigure(line({ trait: "repairs", direction: "lower", line: 1.2 })).label).toBe("Today's line: fewer sentence restarts");
    expect(lineFigure(line({ trait: "range", direction: "higher", line: 62 })).label).toBe(
      "Today's line: more different words"
    );
  });

  it("a day short of it reads the same; a cleared one shows the number that cleared it, and says so", () => {
    expect(lineFigure(line({ today: 0.9 }))).toMatchObject({ state: "open", figure: "1.8" });
    expect(lineFigure(line({ today: 2.6, closed: true, value: 1 }))).toEqual({
      state: "closed",
      figure: "2.6",
      rate: "a minute",
      label: "Today's line, cleared",
      said: "Today's line, cleared with 2.6 pauses between sentences a minute.",
    });
  });

  it("a line of 1.0 prints 1.0, at the line's precision, never 1", () => {
    expect(fmtLine(1)).toBe("1.0");
    expect(fmtLine(0.96)).toBe("1.0");
    expect(fmtLine(1.84)).toBe("1.8");
    expect(fmtLine(9.96)).toBe("10.0");
    expect(fmtLine(145.4)).toBe("145");
    expect(fmtLine(62)).toBe("62");
    expect(lineFigure(line({ line: 1 })).figure).toBe("1.0");
    expect(lineFigure(line({ line: 1, today: 1, closed: true })).figure).toBe("1.0");
  });

  /* Pace's line is a distance from its zone (progress-2, lib/challenge.ts):
     never "Over 104". The figure is the zone; the words name the line. */
  it("a pace line prints the zone and names the line, never over or under one number", () => {
    const pace = (over: Partial<Challenge>) =>
      line({ trait: "pace", direction: "band", line: 100, cleared: { n: 3, of: 4 }, ...over });
    expect(lineFigure(pace({}))).toMatchObject({
      figure: "130 to 160",
      rate: "words a minute",
      label: "Today's line: closer than 100",
    });
    expect(lineFigure(pace({ line: 145 })).label).toBe("Today's line: stay inside it");
    expect(lineFigure(pace({ today: 178, closed: true }))).toMatchObject({ state: "closed", figure: "178" });
    for (const today of [null, 178, 145, 190]) {
      const f = lineFigure(pace({ today, closed: today !== null }));
      expect(`${f.label} ${f.said}`).not.toMatch(/\b(over|under) \d/i);
      expect(`${f.label} ${f.said}`).not.toMatch(/[\u2013\u2014]/);
    }
  });

  it("under three readings it is a dash and what sets it, never a zero", () => {
    expect(lineFigure(null)).toEqual({
      state: "none",
      figure: null,
      rate: "",
      label: "Today's line: three recordings set it",
      said: "Today's line: three recordings set it.",
    });
  });

  it("every label is one line of words, no full stop, no em dash, and starts with the line's name", () => {
    const all = [
      lineFigure(null),
      lineFigure(line({})),
      lineFigure(line({ today: 2, closed: true })),
      lineFigure(line({ trait: "pace", direction: "band", line: 100 })),
    ];
    for (const f of all) {
      expect(f.label.startsWith(LINE_NAME)).toBe(true);
      expect(f.label).not.toMatch(/\.$|\u2014/);
      expect(f.said).toMatch(/\.$/);
    }
  });
});

describe("the longest stretch with no filler at the foot", () => {
  /** Enough words to score (`measured`). */
  const SAID =
    "The best part of my week was a long walk by the river with my sister after work on Friday, talking about nothing much.";
  const rep = (fillers: number[], duration = 60, transcript = SAID): RepRow =>
    ({ fillers: fillers.map((t) => ({ word: "um", t })), duration_s: duration, transcript }) as RepRow;

  it("reads the newest scored recording's longest stretch in whole seconds, and says what it is", () => {
    expect(runFigure([rep([30])])).toEqual({
      state: "open",
      figure: "30",
      rate: "s",
      label: "Longest with no filler, in your last recording",
      said: "Longest with no filler, in your last recording: 30 seconds.",
    });
    expect(runFigure([rep([50]), rep([20], 65)])).toMatchObject({ figure: "45", label: "Longest with no filler, in your last recording" });
    expect(runFigure([rep([20]), rep([])])).toMatchObject({ figure: "60", label: "Longest with no filler, a new best" });
  });

  it("is named for what it is, apart from You's Clean run badge", () => {
    expect(RUN_NAME).toBe("Longest with no filler");
    expect(RUN_NAME).not.toMatch(/run/i);
  });

  /* A one-word 8s take read "Clean run 8s, of 8s". */
  it("skips a take too short to score, and is a dash until one scores", () => {
    const word = rep([], 8.3, "Hello.");
    expect(runFigure([rep([30]), word])).toMatchObject({ figure: "30" });
    expect(runFigure([word])).toMatchObject({ state: "none", figure: null, label: "Longest with no filler: your first recording sets it" });
    expect(runFigure([])).toMatchObject({ state: "none", figure: null });
  });
});

/*
 * Today left open across midnight kept yesterday's date, a lit streak
 * and "One more" (progress-5): a return on a new local day reads again.
 */
describe("the day turning over", () => {
  it("turns at local midnight, and never before the first read", () => {
    const night = new Date(2026, 10, 5, 23, 50);
    expect(dayTurned(night, new Date(2026, 10, 5, 23, 59))).toBe(false);
    expect(dayTurned(night, new Date(2026, 10, 6, 0, 10))).toBe(true);
    expect(dayTurned(new Date(2026, 10, 6, 0, 1), new Date(2026, 10, 6, 8, 20))).toBe(false);
    expect(dayTurned(null, new Date(2026, 10, 6, 0, 10))).toBe(false);
  });
});

describe("the greeting", () => {
  it("greets the first word of the name, and nobody without one", () => {
    expect(greetingName("Timothy")).toBe("Timothy");
    expect(greetingName("  Timothy Mota ")).toBe("Timothy");
    expect(greetingName("")).toBeNull();
    expect(greetingName("   ")).toBeNull();
    expect(greetingName(null)).toBeNull();
  });

  it("the coin takes the initial, or nothing for the neutral glyph", () => {
    expect(initialOf("timothy")).toBe("T");
    expect(initialOf("Émile")).toBe("É");
    expect(initialOf(null)).toBeNull();
  });
});
