import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SkillScene, himIn } from "@/components/demos/SkillScene";
import { TRAITS } from "@/content/traits";

const FIVE = TRAITS.map((t) => t.id);

/** Everything in it that is placed, and how big it is: [left, top, width, height] */
const placed = (html: string) =>
  [...html.matchAll(/<i[^>]*style="([^"]*)"/g)].map(([, style]) => {
    const n = (re: RegExp) => Number(style.match(re)?.[1]);
    return [n(/translate\((-?[\d.]+)px/), n(/translate\(-?[\d.]+px, (-?[\d.]+)px/), n(/width:([\d.]+)px/), n(/height:([\d.]+)px/)];
  });

describe("what a skill is, as a picture (components/demos/SkillScene.tsx)", () => {
  it("there is one for each of the five, made of the line and him, and nothing in it is read out", () => {
    for (const skill of FIVE) {
      const html = renderToStaticMarkup(createElement(SkillScene, { skill }));
      expect(html, skill).toContain(`data-scene="${skill}"`);
      expect(html, skill).toContain('aria-hidden="true"');
      expect(placed(html).length, skill).toBeGreaterThan(8);
      expect(html, `${skill} has no words in it`).not.toMatch(/<text|<h\d|<p[ >]/);
    }
  });

  it("nothing of it is outside its 361 by 240, so it never comes over the words above it or the key under it", () => {
    for (const skill of FIVE) for (const [x, y, w, h] of placed(renderToStaticMarkup(createElement(SkillScene, { skill })))) {
      expect(x, skill).toBeGreaterThanOrEqual(0);
      expect(x + w, skill).toBeLessThanOrEqual(361);
      expect(y, skill).toBeGreaterThanOrEqual(0);
      expect(y + h, skill).toBeLessThanOrEqual(240);
    }
  });

  it("where he is when it is over is inside any room it is drawn in, on its foot, and as much smaller as the room is", () => {
    for (const skill of FIVE) {
      const big = himIn(skill, 361, 400), small = himIn(skill, 288, 150);
      for (const [at, w, h] of [[big, 361, 400], [small, 288, 150]] as const) {
        expect(at.x, skill).toBeGreaterThanOrEqual(-12);
        expect(at.x + at.size, skill).toBeLessThanOrEqual(w + 12);
        expect(at.y, skill).toBeGreaterThanOrEqual(h - 240);
        expect(at.y + at.size, skill).toBeLessThanOrEqual(h);
      }
      expect(big.size, skill).toBeGreaterThanOrEqual(120);
      expect(small.size / big.size, skill).toBeCloseTo(150 / 240, 3);
    }
  });
});
