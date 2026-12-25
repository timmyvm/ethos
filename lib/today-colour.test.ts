import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PRESSED } from "./groove";
import { SKILLS } from "./life";

/*
 * The record's own colours (components/record/). Vinyl is the same in the light and in
 * the dark, so they are not the palette's, and the palette's test (lib/kit.test.ts)
 * does not hold them. Everything on a record is something somebody said, so all of it
 * has to be seen: on black, and on every colour a later record is pressed in.
 */
const read = (file: string) => readFileSync(path.resolve(__dirname, "..", file), "utf8");
const css = read("components/record/record.css").replace(/\/\*[\s\S]*?\*\//g, "");
const cuts = Object.fromEntries([...css.matchAll(/--cut-([a-z-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]));
const root = read("app/globals.css");
const token = (name: string) => root.match(new RegExp(`--${name}: (#[0-9a-f]{6})`))![1];

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const HUES = [...SKILLS.map((k) => k.hue), "cream", "gold"];
/** Midnight vinyl, from the Shop, and the grooves on it that nobody has cut */
const MIDNIGHT = ["#16224f", "#2c3b78"] as const;

describe("the record can be read", () => {
  it("has a colour for every skill, one for no skill, gold for a boss they beat, and a quieter one of each for the grooves that are done", () => {
    expect(Object.keys(cuts).sort()).toEqual(HUES.flatMap((h) => [h, `${h}-lo`]).sort());
    expect(new Set(Object.values(cuts)).size).toBe(HUES.length * 2);
  });
  for (const [i, [vinyl]] of [...PRESSED, MIDNIGHT].entries()) {
    it(`every groove on the ${i ? `record pressed in ${vinyl}` : "black one"}, new and old, at 3:1 or better`, () => {
      for (const h of HUES) for (const c of [h, `${h}-lo`]) expect(ratio(cuts[c], vinyl), c).toBeGreaterThanOrEqual(3);
      /* an um, and where the next one goes */
      expect(ratio("#ffffff", vinyl)).toBeGreaterThanOrEqual(10);
      expect(ratio(token("go"), vinyl)).toBeGreaterThanOrEqual(3);
    });
  }
  it("the newest skill is the brighter one", () => {
    for (const h of HUES) expect(lum(cuts[h]), h).toBeGreaterThan(lum(cuts[`${h}-lo`]));
  });
  it("none is so near the Shop’s blue that somebody could buy what they have", () => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(MIDNIGHT[0].slice(i, i + 2), 16));
    for (const [vinyl] of PRESSED) expect(Math.hypot(...[r, g, b].map((c, i) => c - parseInt(vinyl.slice(1 + i * 2, 3 + i * 2), 16))), vinyl).toBeGreaterThan(20);
  });
  it("a ring that is done, on the small records in the lessons, is told from one that is not", () => {
    const mini = read("components/record/Mini.tsx");
    const [vinyl] = PRESSED[0];
    const off = mini.match(/"var\(--cut\)" : "var\(--ghost, (#[0-9a-f]{6})\)"/)![1];
    expect(mini).toContain(`r="21.6" fill="var(--vinyl, ${vinyl})"`);
    for (const k of SKILLS) for (const [disc, ring] of [[vinyl, off], MIDNIGHT]) {
      expect(ratio(token(`dot-${k.hue}`), disc), `${k.name} on ${disc}`).toBeGreaterThanOrEqual(4);
      expect(ratio(token(`dot-${k.hue}`), ring), `${k.name} beside ${ring}`).toBeGreaterThanOrEqual(2.5);
    }
    /* and never by colour alone: every one of them says how many it is out of */
    expect(read("components/lessons/LessonsSheet.tsx")).toMatch(/aria-label=\{`\$\{k\.name\}, \$\{doneOf\(k\.id\)\} of \$\{BAND\} done`\}/);
  });
});
