import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SkillScene, himIn } from "@/components/demos/SkillScene";
import { TRAITS } from "@/content/traits";

const FIVE = TRAITS.map((t) => t.id);
const drawn = (skill: (typeof FIVE)[number]) => renderToStaticMarkup(createElement(SkillScene, { skill }));

/** Everything in it that is placed, and how big it is: [left, top, width, height] */
const placed = (html: string) =>
  [...html.matchAll(/<i[^>]*style="([^"]*)"/g)].map(([, style]) => {
    const n = (re: RegExp) => Number(style.match(re)?.[1]);
    return [n(/translate\((-?[\d.]+)px/), n(/translate\(-?[\d.]+px, (-?[\d.]+)px/), n(/width:([\d.]+)px/), n(/height:([\d.]+)px/)];
  });

/** The booths there are: on a phone of 320 by 568, of 375 by 667, of 393 by 852 and of 440 by 956, on a computer, and one with hardly any room in it. */
const BOOTHS = [[288, 335], [343, 390], [361, 490], [408, 560], [528, 500], [288, 150]] as const;

describe("what a skill is, as a picture (components/demos/SkillScene.tsx)", () => {
  it("there is one for each of the five, made of the line and him, and nothing in it is read out", () => {
    for (const skill of FIVE) {
      const html = drawn(skill);
      expect(html, skill).toContain(`data-scene="${skill}"`);
      expect(html, skill).toContain('aria-hidden="true"');
      expect(placed(html).length, skill).toBeGreaterThan(8);
      expect(html, `${skill} has no words in it`).not.toMatch(/<text|<h\d|<p[ >]/);
    }
  });

  /* On the empty page it was 361 by 240 and no more, so that it never came over the words above it or the key under it. In a booth the line runs past both sides, and the booth is what keeps it. */
  it("is in a booth, which cuts what runs past its sides, and nothing of it is higher or lower than the 240 it is laid out in", () => {
    expect(readFileSync("app/look/lessons.css", "utf8")).toMatch(/\.scene\.booth \{ overflow: hidden; \}/);
    for (const skill of FIVE) {
      const html = drawn(skill);
      expect(html, skill).toMatch(/^<div class="scene booth" data-dark=""/);
      for (const [, y, , h] of placed(html)) {
        expect(y, skill).toBeGreaterThanOrEqual(0);
        expect(y + h, skill).toBeLessThanOrEqual(240);
      }
    }
  });

  it("has a line that goes right across the booth, and never ends in the middle of it", () => {
    for (const skill of FIVE) {
      const html = drawn(skill), n = (re: RegExp) => Number(html.match(re)?.[1]);
      const mid = -n(/translateX\((-?[\d.]+)px\)/), half = 361 / n(/scale\(([\d.]+)\)"/) / 2;
      const all = placed(html), from = Math.min(...all.map(([x]) => x)), to = Math.max(...all.map(([x, , w]) => x + w));
      expect(to, `${skill}, at its right`).toBeGreaterThanOrEqual(mid + half);
      /* a line that is begun, and begun again, begins at the booth's left side: a bar's width in from it */
      if (skill === "repairs" || skill === "pace") expect(Math.abs(from - (mid - half)), `${skill}, where it begins`).toBeLessThanOrEqual(12);
      else expect(from, `${skill}, at its left`).toBeLessThanOrEqual(mid - half);
    }
  });

  it("where he is when it is over is inside any booth it is drawn in, and he is as big as the booth lets him be", () => {
    for (const skill of FIVE) for (const [w, h] of BOOTHS) {
      const at = himIn(skill, w, h), what = `${skill} in ${w} by ${h}`;
      expect(at.x, what).toBeGreaterThanOrEqual(-12);
      expect(at.x + at.size, what).toBeLessThanOrEqual(w + 12);
      expect(at.y, what).toBeGreaterThanOrEqual(0);
      expect(at.y + at.size, what).toBeLessThanOrEqual(h);
      /* He is large or he is not there (DESIGN.md, section 6). He is drawn in a box 420 by 450. */
      if (h > 300) expect((at.size * 450) / 420, `${what}, how tall he is`).toBeGreaterThanOrEqual(w < 361 ? 130 : 160);
    }
  });
});
