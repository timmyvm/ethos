import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LESSONS } from "@/content/lessons";
// @ts-expect-error: the glyphs' drawing script is plain JavaScript.
import { glyphSvg, LESSON_GLYPHS, SECONDARY, TERTIARY } from "../scripts/draw-lesson-glyphs.mjs";

/*
 * The lessons' glyphs (#559): one colour in two or three strengths, painted
 * by the app as a mask in whatever ink its ground asks for. These hold the
 * committed files to the script that draws them, one per lesson, and keep
 * colour out of them: a hue in a file would be thrown away by the mask and
 * the glyph would read as a different weight than it was drawn.
 */

const root = path.resolve(__dirname, "..");
const dir = path.join(root, "public/lessons");
const file = (id: string) => readFileSync(path.join(dir, `${id}.svg`), "utf8");

describe("the lessons' glyphs", () => {
  it("one per lesson, and nothing else in the folder", () => {
    const ids = LESSONS.map((l) => l.id).sort();
    expect(Object.keys(LESSON_GLYPHS).sort()).toEqual(ids);
    expect(readdirSync(dir).filter((f) => f.endsWith(".svg")).sort()).toEqual(ids.map((id) => `${id}.svg`));
    for (const l of LESSONS) expect(l.art, l.id).toBe(`/lessons/${l.id}.svg`);
  });

  it("every file is what scripts/draw-lesson-glyphs.mjs writes", () => {
    for (const { id } of LESSONS) expect(file(id), `${id}: run node scripts/draw-lesson-glyphs.mjs`).toBe(glyphSvg(id));
  });

  it("stand on the 96 grid, drawn in black", () => {
    for (const { id } of LESSONS) {
      const svg = file(id);
      expect(svg, id).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 96 96" width="96" height="96" fill="#000">/);
    }
  });

  it("take no colour: black, a mask's white, and only the two lesser strengths", () => {
    expect(SECONDARY).toBeLessThan(TERTIARY);
    for (const { id } of LESSONS) {
      const svg = file(id);
      for (const [, c] of svg.matchAll(/(?:fill|stroke)="([^"]+)"/g)) {
        expect(["#000", "#fff", "none"].includes(c) || /^url\(#/.test(c), `${id} ${c}`).toBe(true);
      }
      expect(svg, id).not.toMatch(/rgb|hsl|currentColor|style=/);
      for (const [, o] of svg.matchAll(/opacity="([^"]+)"/g)) expect([SECONDARY, TERTIARY], `${id} opacity ${o}`).toContain(Number(o));
      // A mask's white lives inside its <mask>, never on the glyph.
      expect(svg.replace(/<mask[\s\S]*?<\/mask>/g, ""), id).not.toContain('"#fff"');
    }
  });

  it("namespace their mask ids by the lesson, so two glyphs on one page never share one", () => {
    for (const { id } of LESSONS) {
      for (const [, mid] of file(id).matchAll(/ id="([^"]+)"/g)) expect(mid.startsWith(`${id}-`), `${id} #${mid}`).toBe(true);
    }
  });

  it("are painted through LessonGlyph, never as an <img>", () => {
    const glyph = readFileSync(path.join(root, "components/lessons/LessonGlyph.tsx"), "utf8");
    expect(glyph).toMatch(/lesson-glyph/);
    const css = readFileSync(path.join(root, "app/globals.css"), "utf8");
    expect(css).toMatch(/\.lesson-glyph\s*\{[^}]*background-color:\s*currentColor[^}]*mask:\s*var\(--glyph\)/);
    for (const f of ["components/home/HomeHero.tsx", "components/lessons/LessonCard.tsx", "components/rep/TopicCard.tsx", "app/welcome/page.tsx", "app/rep/[id]/page.tsx", "app/lessons/[id]/page.tsx"]) {
      expect(existsSync(path.join(root, f)), f).toBe(true);
      const src = readFileSync(path.join(root, f), "utf8");
      expect(src, f).toContain("LessonGlyph");
      expect(src, f).not.toMatch(/<img[^>]*(objectSrc|lesson\.art|\/lessons\/)/);
    }
  });
});
