import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Key, KeyLink } from "@/components/press/Key";

/**
 * The system the whole app is made of (DESIGN.md), held where it can be read
 * from the files: its colours, its one rule, its one button. What a press does
 * under a finger is scripts/check-press.mjs, in a browser, on every page.
 */
const ROOT = path.resolve(__dirname, "..");
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "");
const css = strip(readFileSync(path.join(ROOT, "app/globals.css"), "utf8"));

/* ------------------------------------------------------------- colours */
const blockOf = (head: string, from = 0): string => {
  const at = css.indexOf(head, from);
  if (at < 0) throw new Error(`no ${head}`);
  let depth = 0;
  for (let i = css.indexOf("{", at); i < css.length; i++) {
    if (css[i] === "{") depth++;
    if (css[i] === "}" && --depth === 0) return css.slice(at, i + 1);
  }
  throw new Error(`${head} never closes`);
};
const vars = (block: string) => Object.fromEntries([...block.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [m[1], m[2].toLowerCase()]));
const LIGHT = vars(blockOf(":root {\n  color-scheme: light"));
const DARK = { ...LIGHT, ...vars(blockOf(':root[data-theme="dark"],')) };
const more = blockOf("@media (prefers-contrast: more)");
const MORE_LIGHT = { ...LIGHT, ...vars(more.slice(0, more.indexOf('[data-theme="dark"]'))) };
const MORE_DARK = { ...DARK, ...vars(more.slice(more.indexOf('[data-theme="dark"]'))) };
const THEMES = { light: LIGHT, dark: DARK, "light, more contrast": MORE_LIGHT, "dark, more contrast": MORE_DARK };

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

describe("the colours", () => {
  for (const [name, t] of Object.entries(THEMES)) {
    it(`every word can be read, ${name}`, () => {
      expect(ratio(t.ink, t.ground)).toBeGreaterThan(7);
      for (const ground of [t.ground, t.well]) expect(ratio(t["ink-2"], ground), `ink-2 on ${ground}`).toBeGreaterThanOrEqual(4.5);
      for (const set of ["go", "good", "bad", "gold", "royal", "pink", "blue", "amber", "leaf", "violet"]) {
        expect(ratio(t[`${set}-ink`], t.ground), `${set}-ink on the ground`).toBeGreaterThanOrEqual(4.5);
        if (t[`${set}-tint`]) expect(ratio(t[`${set}-ink`], t[`${set}-tint`]), `${set}-ink on its tint`).toBeGreaterThanOrEqual(4.5);
      }
      expect(ratio(t["um-ink"], t.um)).toBeGreaterThanOrEqual(4.5);
    });
    it(`white can be read on every key, ${name}`, () => {
      for (const face of ["good", "bad", "royal"]) expect(ratio("#ffffff", t[face]), face).toBeGreaterThanOrEqual(4.5);
      /* the orange is his, and carries white at 19 bold and nothing smaller */
      expect(ratio("#ffffff", t.go), "go").toBeGreaterThanOrEqual(3);
    });
  }
  it("the orange key's word is never smaller than that allows", () => {
    expect(blockOf("  .key {")).toMatch(/font: 800 19px\/24px/);
    for (const m of css.matchAll(/\.key\[data-size="s"\] \{([^}]*)\}/g)) expect(m[1]).not.toMatch(/--on: #fff/);
  });
  it("somebody who asks for more contrast gets it in every line and quiet word", () => {
    for (const [was, now] of [[LIGHT, MORE_LIGHT], [DARK, MORE_DARK]]) {
      for (const n of ["edge", "ink-2", "ink-3", "off-ink"]) expect(ratio(now[n], now.ground), n).toBeGreaterThan(ratio(was[n], was.ground));
      expect(ratio(now.edge, now.ground)).toBeGreaterThanOrEqual(3);
    }
    expect(ratio("#ffffff", MORE_LIGHT.go)).toBeGreaterThanOrEqual(4.5);
  });
  it("there is one palette: Tailwind's own colours are off, and the old names are gone", () => {
    expect(css).toContain("--color-*: initial;");
    expect(css).not.toMatch(/--color-(terracotta|sage|plum|stone|cream|rust|surface|raised)/);
  });
});

/* ------------------------------------------------------------ the rule */
function files(dir: string, ext: RegExp): string[] {
  return readdirSync(path.join(ROOT, dir)).flatMap((n) => {
    const rel = `${dir}/${n}`;
    if (statSync(path.join(ROOT, rel)).isDirectory()) return rel === "app/workbench" || rel === "app/api" ? [] : files(rel, ext);
    return ext.test(n) ? [rel] : [];
  });
}
const SHEETS = [...files("app", /\.css$/), ...files("components", /\.css$/)];
const SCREENS = [...files("app", /\.tsx$/), ...files("components", /\.tsx$/)];
const code = (f: string) => strip(readFileSync(path.join(ROOT, f), "utf8")).replace(/^\s*\/\/.*$/gm, "");

describe("everything else is flat", () => {
  it("no sheet casts a soft shadow, frosts or blurs", () => {
    const soft: string[] = [];
    for (const f of SHEETS) {
      const s = strip(readFileSync(path.join(ROOT, f), "utf8"));
      for (const m of s.matchAll(/box-shadow:\s*([^;}]+)/g)) for (const part of m[1].split(/,(?![^(]*\))/)) {
        /* x, y, blur, spread, whatever the colour is written as */
        const [, , blur] = part.replace(/calc\([^()]*(?:\([^()]*\)[^()]*)*\)/g, "0").replace(/(rgba?|color-mix|oklab|var)\([^()]*(?:\([^()]*\)[^()]*)*\)/g, "").trim().split(/\s+/).filter((t) => /^-?[\d.]+(px|em|rem)?$/.test(t));
        if (blur && parseFloat(blur) > 0) soft.push(`${f}: ${m[0]}`);
      }
      for (const m of s.matchAll(/backdrop-filter:\s*(?!none)[^;}]+/g)) soft.push(`${f}: ${m[0]}`);
    }
    expect(soft).toEqual([]);
  });
  it("no screen asks a utility for one either", () => {
    const soft = SCREENS.flatMap((f) => [...code(f).matchAll(/(?<![\w-])(shadow-(?:2xs|xs|sm|md|lg|xl|2xl)|drop-shadow(?:-[a-z]+)?|backdrop-blur(?:-[a-z0-9]+)?|bg-gradient-[a-z-]+|bg-linear-[a-z0-9-]+|elev-[1-3])(?![\w-])/g)].map((m) => `${f}: ${m[1]}`));
    expect(soft).toEqual([]);
  });
});

/* --------------------------------------------------------- the one button */
const html = (el: ReturnType<typeof createElement>) => renderToStaticMarkup(el);
describe("the key", () => {
  it("is orange unless it says otherwise, and says what it is", () => {
    expect(html(createElement(Key, null, "Continue"))).toMatch(/^<button type="button" class="key " data-tone="go">Continue/);
    expect(html(createElement(Key, { tone: "plain", size: "s", danger: true }, "Leave"))).toMatch(/data-tone="plain" data-size="s" data-danger=""/);
  });
  it("that cannot be pressed keeps the keyboard's place: it is never disabled in the browser's sense", () => {
    const off = html(createElement(Key, { disabled: true }, "Continue"));
    expect(off).toContain('aria-disabled="true"');
    expect(off).not.toMatch(/ disabled(=|>)/);
  });
  it("that is working is down, has three dots, and still says its word", () => {
    const busy = html(createElement(Key, { busy: true }, "Save"));
    expect(busy).toContain('aria-busy="true"');
    expect(busy.match(/<i aria-hidden="true"><\/i>/g)).toHaveLength(3);
    expect(busy).toContain('<span class="sr-only">Save</span>');
  });
  it("that opens a page is a real link, inside the app and out of it", () => {
    expect(html(createElement(KeyLink, { href: "/games", children: "Games" }))).toMatch(/^<a class="key " data-tone="go" href="\/games">Games<\/a>$/);
    expect(html(createElement(KeyLink, { href: "mailto:someone@example.com", children: "Email us" }))).toContain('href="mailto:');
  });
  it("goes down by exactly its own lip, and takes no time to", () => {
    expect(css).toMatch(/\.key\[data-down\] \{ opacity: 1; transform: translateY\(var\(--depth\)\); box-shadow: 0 0 0 var\(--lip\); transition: none; \}/);
    expect(css).toMatch(/--let-go-ms: 67ms/);
    /* down, busy and not ready are one height */
    for (const s of [".key:disabled", '.key[aria-busy="true"]']) expect(blockOf(s)).toMatch(/transform: translateY\(var\(--depth\)\)/);
  });
});
