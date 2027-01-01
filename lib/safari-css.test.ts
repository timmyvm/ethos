import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * What Safari does with a rule that every other browser is happy with (31 Dec, read out of WebKit's own source,
 * release by release). Nobody who works on this has one in front of them, and these were on every phone in use:
 * a page that is right in Chrome says nothing about it (STATE.md, trap 15).
 */
const read = (file: string) => readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const rule = (css: string, of: string): string => { const at = css.indexOf(`${of} {`); return at < 0 ? "" : css.slice(at, css.indexOf("}", at)); };

describe("on an iPhone", () => {
  it("what fills the room a column shares out is laid on it, and not given 100% of its height: up to iOS 26 that is none of it, and the booth in Appearance was not there", () => {
    const css = read("app/look/settings.css");
    expect(rule(css, ".shows")).toMatch(/position: relative; flex: 1 1 0;/);
    expect(rule(css, ".shows-room")).toMatch(/position: absolute; inset: 0;/);
    expect(rule(css, ".shows-room")).not.toMatch(/height: 100%/);
  });
  it("no angle is asked of a window's width where that is not worked out yet: up to iOS 18.1 it came to infinity, and the man, Demos and the office were gone", () => {
    for (const file of ["app/globals.css", "app/look/say.css", "app/look/games.css", "app/look/recorder.css", "app/look/result.css", "app/look/you.css", "app/look/today.css", "app/look/log.css", "app/look/front.css", "app/look/lessons.css", "app/look/settings.css", "app/look/shop.css"]) {
      const css = read(file);
      for (const m of css.matchAll(/atan2\([^;]*(?:vw|vh|cqw|cqh|cqi|cqb)/g)) {
        const before = css.slice(0, m.index), guard = before.lastIndexOf("@supports (scrollbar-width: none) {");
        expect(guard, `${file}: ${m[0].slice(0, 60)}`).toBeGreaterThan(-1);
        const between = before.slice(guard);
        expect(between.split("{").length - between.split("}").length, `${file}: it is outside the block that waits for it`).toBeGreaterThan(1);
      }
    }
  });
  it("a list that is over its room begins at its top: up to iOS 18.1 what cannot be shared out goes in the middle, and half of it was over the edge", () => {
    expect(read("app/look/games.css")).toMatch(/\.boss-reads\[data-step="7"\] \.facts \{ align-content: start; \}/);
  });
  it("and where the first screen of Games ends is measured with Safari's bars there, so nothing jumps as they go", () => {
    const css = read("app/look/games.css"), at = css.indexOf("--at: calc(");
    expect(css.slice(at, css.indexOf(";", at))).toMatch(/100svh/);
    expect(css.slice(css.lastIndexOf("--row:", at), at)).toMatch(/100svh/);
  });
});
