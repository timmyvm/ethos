import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * What a rule costs everybody (DECISIONS, "One rule for one sheet slowed every screen").
 * After `:has()` a browser keeps a list of what each rule might reach, so that when one
 * thing on the page changes only what could look different is worked out again. A rule
 * that reaches "anything" (`.sheet:has(> .win) > :not(.win)`) is on nobody's list, so it
 * is on everybody's: every element that came or went, anywhere in the app, restyled the
 * whole page. Name what it reaches, by a class, an attribute or its tag.
 */
const FILES = ["app/globals.css", "components/record/record.css", "components/demos/demos.css", ...readdirSync("app/look").map((f) => `app/look/${f}`)];

/** From `at`, which is an opening bracket, to the one that closes it. */
function closes(text: string, at: number): number {
  for (let i = at, depth = 0; i < text.length; i++) if (text[i] === "(") depth++; else if (text[i] === ")" && --depth === 0) return i;
  return text.length;
}
/** The simple parts of a selector, in order: what stands between its spaces, `>`, `+` and `~`. */
function parts(selector: string): string[] {
  const out: string[] = [];
  let now = "";
  for (let i = 0; i < selector.length; i++) {
    const c = selector[i];
    if (c === "(" || c === "[") { const end = c === "(" ? closes(selector, i) : selector.indexOf("]", i); now += selector.slice(i, end + 1); i = end; } else if (/[\s>+~]/.test(c)) { if (now) out.push(now); now = ""; } else now += c;
  }
  if (now) out.push(now);
  return out;
}
/** It says what it reaches: more than `*`, or what something is not, or where it stands. */
export function named(part: string): boolean {
  let rest = part;
  for (let m = /:(not|has|nth-[a-z-]+)\(/.exec(rest); m; m = /:(not|has|nth-[a-z-]+)\(/.exec(rest)) rest = rest.slice(0, m.index) + rest.slice(closes(rest, m.index + m[0].length - 1) + 1);
  return /[.#[]|^[a-z]/i.test(rest.replace(/::?[a-z-]+(?!\()/gi, ""));
}
export function reachesAnything(css: string): string[] {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const out: string[] = [];
  for (const [, prelude] of plain.matchAll(/([^{};]+)\{/g)) {
    if (/^\s*@/.test(prelude) || !prelude.includes(":has(")) continue;
    let depth = 0, from = 0;
    const each: string[] = [];
    for (let i = 0; i <= prelude.length; i++) { if (prelude[i] === "(") depth++; else if (prelude[i] === ")") depth--; else if (i === prelude.length || (prelude[i] === "," && !depth)) { each.push(prelude.slice(from, i).trim()); from = i + 1; } }
    for (const one of each) {
      const all = parts(one), at = all.findIndex((p) => p.includes(":has("));
      if (at >= 0 && all.slice(at + 1).some((p) => !named(p))) out.push(one);
    }
  }
  return out;
}

describe("a rule with :has() in it", () => {
  it("is seen for what it is", () => {
    expect(reachesAnything(".a:has(> .b) > :not(.b) { x: y }")).toEqual([".a:has(> .b) > :not(.b)"]);
    expect(reachesAnything("/* .a:has(.b) * {} */ .a:has(.b) * { x: y }")).toEqual([".a:has(.b) *"]);
    expect(reachesAnything(".a:has(.b) > :first-child, .c { x: y }")).toEqual([".a:has(.b) > :first-child"]);
    for (const fine of [".a:has(> .b) > .c", ".a:has(.b) :is(.c, .d)", ".a:has(.b) > [data-x]:not(.c)", ".a:has(.b) svg", ".a:has(.b)", ".a > :not(.b)", ".a:has(> :not(.b))"]) expect(reachesAnything(`${fine} { x: y }`), fine).toEqual([]);
  });
  it.each(FILES)("names what it reaches, in %s", (file) => {
    expect(reachesAnything(readFileSync(file, "utf8"))).toEqual([]);
  });
});
