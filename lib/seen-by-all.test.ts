import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AS_IT_COMES } from "./topic-lines";

/*
 * What a picture cannot show anybody who looks at it on an ordinary phone (31 Dec, the last reading of the branch):
 * the same page with the phone on its side, with its words turned up, with less motion, with more contrast, with a
 * keyboard, in a theme with two colours, or read aloud.
 */
const read = (file: string) => readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const all = read("app/globals.css");
/** the whole of a block, from its own opening bracket to the one that closes it */
const block = (css: string, opens: string): string => {
  const at = css.indexOf(opens);
  if (at < 0) return "";
  let depth = 0;
  for (let i = css.indexOf("{", at); i < css.length; i++) { if (css[i] === "{") depth++; else if (css[i] === "}" && --depth === 0) return css.slice(at, i + 1); }
  return "";
};

describe("everybody has it", () => {
  it("a window lower than a phone held up has the score whole, and the page goes under a finger: the booth was what was left, and there was nothing left", () => {
    const low = block(read("app/look/result.css"), "@media (max-width: 899.98px) { @container (max-height: 520px)");
    expect(low).toMatch(/\.score \{ overflow-y: auto; \}/);
    expect(low).toMatch(/\.score-booth \{ flex: 1 0 200px; \}/);
    expect(read("app/look/recorder.css")).toMatch(/\.rec-booth > \.stage \{ --clock: max\(30px, /);
  });
  it("what is measured as it is set has no transition, which with less motion everything has: the boss's points were the smallest there is for whoever asked for less", () => {
    expect(read("app/look/games.css")).toMatch(/\.facts, \.facts \* \{ transition: none; \}/);
    expect(read("app/look/today.css")).toMatch(/\.boss-key > \.pk-words, \.boss-key > \.pk-words > \* \{ transition: none; \}/);
    for (const file of ["components/say/parts.tsx", "components/you/Who.tsx", "lib/topic-lines.ts"]) expect(readFileSync(file, "utf8"), file).toMatch(/setProperty\("transition", "none", "important"\)/);
  });
  it("a day that was missed is another shape and not only another colour, and the week says of each day what was done with it", () => {
    expect(read("app/look/today.css")).toMatch(/\.today-seven \.today-week:not\(\[data-unread\]\) i:not\(\[data-spoken\], \[data-saved\], \[data-today\]\) \{ height: 8px;/);
    expect(readFileSync("components/home/Today.tsx", "utf8")).toContain('{d.spoken ? ", talked" : d.saved ? ", a day off" : d.today ? ", not yet" : ", nothing"}');
  });
  it("where the keyboard is can be seen on a booth that is a key itself, on the thing that is chosen in the Shop, and on the day that is lit in the Log", () => {
    expect(all).toMatch(/\.booth\[data-dark\]:focus-visible \{ outline-offset: -6px; \}/);
    expect(read("app/look/shop.css")).toMatch(/\.tiles > \.tile:focus-visible \{ outline-offset: -9px; \}/);
    expect(read("app/look/log.css")).toMatch(/\.key\.log-day\[data-lit\]:focus-visible \{ outline-width: 4px; \}/);
  });
  it("and is never behind the tabs, on a phone with one as on a computer", () => {
    const rule = "html:has(nav.tabs) { scroll-padding:", at = all.indexOf(rule), before = all.slice(0, at);
    expect(at).toBeGreaterThan(-1);
    expect(before.split("{").length, "it is in no media query").toBe(before.split("}").length);
  });
  it("more contrast reaches the lines in a booth, which has its own steps", () => {
    const more = block(all, "@media (prefers-contrast: more)");
    expect(more).toMatch(/\.booth\[data-dark\] \{ --edge: #8c8681; \}/);
    /* and not the step it is cut from, which is the face of a key in one */
    expect(more).not.toMatch(/--booth-edge:/);
  });
  it("with the phone's text turned up a topic is as big on the glass as it was: it took a step down there that it does not take on a wider page (scripts/check-text-size.mjs)", () => {
    const [base, long, more] = AS_IT_COMES.map(([size, line]) => `font-size: ${size}px; line-height: ${line}px;`);
    expect(all).toContain(`.today-ask .head { ${base}`);
    expect(all).toContain(`.today-topic .head[data-long] { ${long} }`);
    expect(all).toContain(`.today-topic .head[data-long="more"] { ${more} }`);
    expect(all).toMatch(/\.today-topic \.head\[data-glass\]\[data-glass\] \{ font-size: calc\(var\(--size\) \* 1px\);/);
  });
  it("in a theme that takes every fill off, what is pressed has a line and what is drawn with a fill keeps one", () => {
    const forced = block(all, "@media (forced-colors: active)");
    for (const of of [/\.key, \.rec, \.switch \{ border: 2px solid ButtonText; \}/, /\.rec > \.square/, /\.line > i\[data-up\]/, /\.today-week i\[data-spoken\]/, /\.streak-meter > i\[data-day="spoken"\]/, /\.switch\[data-on\]/]) expect(forced).toMatch(of);
  });
  it("a share of the score is heard as points, and not as a second bare number", () => {
    expect(readFileSync("components/result/Rows.tsx", "utf8")).toContain('of {share.of}<span className="sr-only"> points</span>');
  });
});
