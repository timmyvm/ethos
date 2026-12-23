import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { IconSwap } from "@/components/ui/IconSwap";

/** Icons, in the kit's one hand (DESIGN.md): round ends, drawn at the weight of the words beside them. */
const root = path.resolve(__dirname, "..");
const css = readFileSync(path.join(root, "app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const block = (selector: string) => {
  const at = css.indexOf(`${selector} {`);
  if (at < 0) throw new Error(`no ${selector}`);
  return css.slice(at, css.indexOf("}", at) + 1);
};
const walk = (dir: string): string[] =>
  readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? (e.name === "workbench" ? [] : walk(path.join(dir, e.name))) : /\.tsx$/.test(e.name) && !/\.test\./.test(e.name) ? [path.join(dir, e.name)] : []
  );

describe("an icon has round ends and corners, everywhere one is drawn", () => {
  it("in the old set and the new one", () => {
    for (const f of ["components/Icon.tsx", "components/press/icons.tsx"]) {
      const s = readFileSync(path.join(root, f), "utf8");
      expect(s, f).toMatch(/strokeLinecap[=:]\s*"round"/);
      expect(s, f).toMatch(/strokeLinejoin[=:]\s*"round"/);
    }
  });
  it("and none is a picture from another set", () => {
    const others = [...walk("app"), ...walk("components")].filter((f) => /from "(?:lucide-react|react-icons|@heroicons|@phosphor|@radix-ui\/react-icons)/.test(readFileSync(path.join(root, f), "utf8")));
    expect(others).toEqual([]);
  });
});

describe("one mark becoming another", () => {
  const html = (swapped: boolean) =>
    renderToStaticMarkup(createElement(IconSwap, { swapped, from: createElement("i", null, "a"), to: createElement("i", null, "b") }));

  it("draws both, hides the one not showing, and is a picture", () => {
    expect(html(false)).toBe('<span aria-hidden="true" class="icon-swap"><span><i>a</i></span><span data-off=""><i>b</i></span></span>');
    expect(html(true)).toBe('<span aria-hidden="true" class="icon-swap"><span data-off=""><i>a</i></span><span><i>b</i></span></span>');
  });
  it("the one leaving is gone before the one arriving has popped, and nothing blurs", () => {
    const off = block(".icon-swap > [data-off]");
    expect(off).toContain("opacity: 0;");
    expect(off).toMatch(/transition: opacity 60ms linear/);
    expect(block(".icon-swap > span")).toMatch(/transform 200ms var\(--pop\)/);
    expect(css.match(/\.icon-swap[^{]*\{[^}]*blur/)).toBeNull();
  });
  it("only fades for somebody who asked for less motion", () => {
    expect(block(':root[data-motion="reduce"] .icon-swap > span')).toMatch(/transform: none; transition: opacity 80ms linear;/);
  });
});
