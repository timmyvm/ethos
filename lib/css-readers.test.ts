import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/*
 * A class in app/globals.css with nothing left to wear it. A deleted
 * component's rule stays standing unless something asks. A class is worn when
 * a string in app, components, lib or content says it, whole, or as the start
 * of one that is finished in code (`tone-${name}`). A word in a comment, or a
 * variable of the same name, wears nothing.
 */
function sources(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) sources(path, out);
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\./.test(name)) out.push(path);
  }
  return out;
}

/** Every word in every string, and the words a template leaves for code to finish. */
function said(): { whole: Set<string>; begun: string[] } {
  const whole = new Set<string>();
  const begun = new Set<string>();
  const words = (text: string) => text.split(/[^A-Za-z0-9_-]+/).forEach((w) => w && whole.add(w));
  const walk = (n: ts.Node) => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateTail(n)) words(n.text);
    else if (ts.isTemplateHead(n) || ts.isTemplateMiddle(n)) {
      words(n.text);
      const last = /[A-Za-z][A-Za-z0-9_]*-$/.exec(n.text);
      if (last) begun.add(last[0]);
    }
    ts.forEachChild(n, walk);
  };
  for (const f of ["app", "components", "lib", "content"].flatMap((d) => sources(d))) {
    walk(ts.createSourceFile(f, readFileSync(f, "utf8"), ts.ScriptTarget.Latest, false, f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS));
  }
  return { whole, begun: [...begun] };
}

describe("every class the stylesheet defines has a reader", () => {
  it("leaves no deleted component's rule standing", () => {
    const css = readFileSync("app/globals.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const defined = new Set([...css.matchAll(/\.([a-zA-Z][a-zA-Z0-9_-]*)/g)].map((m) => m[1]).filter((c) => !/^[0-9a-z]{1,2}$/.test(c)));
    const { whole, begun } = said();
    const unread = [...defined].filter((c) => !whole.has(c) && !begun.some((b) => c.startsWith(b)));
    expect(unread).toEqual([]);
  });
});
