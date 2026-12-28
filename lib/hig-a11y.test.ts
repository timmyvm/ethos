import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LATE_S } from "./rep-screen";

/*
 * Three promises from the Apple HIG pass that live in files, not in
 * behaviour (#448), read from the files themselves.
 */
const css = readFileSync("app/globals.css", "utf8");

describe("Increase Contrast firms the neutrals (#448)", () => {
  const at = css.indexOf("@media (prefers-contrast: more) {\n  :root {");
  const block = css.slice(at, css.indexOf("\n}\n", at));
  const more = { light: block.slice(block.indexOf(":root {"), block.indexOf(':root[data-theme="dark"]')), dark: block.slice(block.indexOf(':root[data-theme="dark"]')) };
  const rest = { light: css.slice(css.indexOf("\n:root {"), css.indexOf("\n}", css.indexOf("\n:root {"))), dark: css.slice(css.indexOf('\n:root[data-theme="dark"]'), css.indexOf("\n}", css.indexOf('\n:root[data-theme="dark"]'))) };
  const token = (part: string, name: string) => new RegExp(`${name}: (#[0-9a-f]{6})`).exec(part)?.[1] ?? null;
  const light = (hex: string) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, k) => n + v * [0.2126, 0.7152, 0.0722][k], 0);
  const off = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

  for (const theme of ["light", "dark"] as const) {
    const ground = token(rest[theme], "--ground")!;
    it(`${theme}: every edge can be seen by itself, and every word is firmer than it stands`, () => {
      for (const [name, floor] of [["--edge", 3], ["--ink-2", 7], ["--ink-3", 4.5], ["--off-ink", 4.5]] as const) {
        const [was, is] = [token(rest[theme], name), token(more[theme], name)];
        expect(is, name).not.toBeNull();
        expect(off(is!, ground), name).toBeGreaterThanOrEqual(floor);
        if (was) expect(off(is!, ground), name).toBeGreaterThan(off(was, ground));
      }
    });
    it(`${theme}: and they still stand in the same order`, () => {
      const [ink, second, third] = ["--ink", "--ink-2", "--ink-3"].map((n) => off(token(more[theme], n)!, ground));
      expect(ink).toBeGreaterThan(second);
      expect(second).toBeGreaterThan(third);
    });
  }

  it("firms what there is, and gives nothing another colour", () => {
    expect(block).not.toMatch(/--(good|bad|gold|blue|pink|teal|violet|royal)\b/);
  });
});

describe("terracotta is the tap's (#448)", () => {
  it("the recorder's last ten seconds warn in red, never in the colour of a key", () => {
    expect(LATE_S).toBe(10);
    expect(readFileSync("app/rep/page.tsx", "utf8")).toMatch(/late=\{live && config\.maxSeconds - seconds <= LATE_S\}/);
    expect(readFileSync("components/rep/Stage.tsx", "utf8")).toContain('data-late={late ? "" : undefined}');
    expect(readFileSync("app/globals.css", "utf8")).toMatch(/\.clock\[data-late\] \{ color: var\(--bad-ink\); \}/);
  });

  it("Hostile's do too: it is the recorder's clock and the recorder's red key", () => {
    expect(readFileSync("app/hostile/page.tsx", "utf8")).toContain("late={live && turnSeconds(turn) - take.seconds <= LATE_S}");
    const floor = readFileSync("components/hostile/Floor.tsx", "utf8");
    expect(floor).toMatch(/<p className="clock [^"]*"[^>]* data-late=\{p\.late \? "" : undefined\}/);
    expect(floor).toMatch(/<RecordKey [^>]*state=\{at === "thinks" \? "off" : p\.mic\.state\}/);
    /* on the lit wall of its room the red of the figures is a paler one, or it would be a brown on a brown */
    expect(readFileSync("app/globals.css", "utf8")).toMatch(/\.hq-clock\[data-late\] \{ color: #ffb0a2; \}/);
    expect(floor).not.toMatch(/terracotta/);
  });
});

/** The declarations of the one rule whose selector is exactly `selector`. */
const rule = (selector: string): string => {
  const at = css.search(new RegExp(`\\n[ \\t]*${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{`));
  if (at === -1) throw new Error(`no rule for ${selector}`);
  return css.slice(at, css.indexOf("}", at));
};

describe("the marks on their words are shapes, not only colours (#453)", () => {
  /* A filler's and a vague word's underline were both a 3px bar once, told
     apart by rose against violet alone. */
  it("a filler is a filled chip, and a word with a better one has a line under it", () => {
    expect(rule(".um")).toMatch(/background: var\(--um\);/);
    const line = rule(".words [data-better] > u");
    /* the long way: an older iPhone throws the short one away for having a thickness in it */
    expect(line).toMatch(/text-decoration-line: underline; text-decoration-color: var\(--ink-3\); text-decoration-thickness: 2px;/);
    expect(line).not.toMatch(/background/);
  });

  it("a pause is a chip with its seconds in it", () => {
    expect(rule(".chip[data-pause]")).toMatch(/background: var\(--blue-tint\);/);
    expect(readFileSync("components/press/Player.tsx", "utf8")).toContain('{len.toFixed(1)}s<span className="sr-only"> of quiet</span>');
  });

  it("a screen reader is told which, in words", () => {
    const words = readFileSync("components/result/Words.tsx", "utf8");
    expect(words).toContain('<span className="sr-only">, counted</span>');
    expect(words).toContain('<span className="sr-only">, has a better one</span>');
    expect(words).toContain("<PauseChip len={w.len}");
  });
});
