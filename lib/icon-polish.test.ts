import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** Icons, in the kit's one hand (DESIGN.md): round ends, drawn at the weight of the words beside them. */
const root = path.resolve(__dirname, "..");
const walk = (dir: string): string[] =>
  readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? (e.name === "workbench" ? [] : walk(path.join(dir, e.name))) : /\.tsx$/.test(e.name) && !/\.test\./.test(e.name) ? [path.join(dir, e.name)] : []
  );

describe("an icon has round ends and corners, everywhere one is drawn", () => {
  it("in the one set there is", () => {
    for (const f of ["components/press/icons.tsx"]) {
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
