import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sheetName } from "@/components/result/Every";

/*
 * #493, the morning tour (docs/look/tour/06-every-number-pause-320-light.png):
 * on a short phone the sheet's head, and the way out of it, scrolled away with
 * what is in it. It stays at every height, and it is the kit's long sheet that
 * keeps it there; scripts/check-sheets.mjs holds it in a browser at 320x568.
 */
describe("the head of what made a score (#493)", () => {
  const kit = readFileSync("components/ui/SheetPage.tsx", "utf8");
  const head = kit.indexOf('data-sheet-head=""');
  const scroll = kit.indexOf('data-sheet-scroll=""');

  it("is the kit's, with everything the sheet says inside what scrolls", () => {
    const src = readFileSync("components/result/Every.tsx", "utf8");
    expect(src).toMatch(/<SheetPage id="every" look="every-number" label=\{name\} title=\{name\} onClose=\{onClose\}>/);
    expect(src).not.toMatch(/foot=|cross=\{false\}/);
  });

  it("is called what the key that opens it says, and there is one place that says it", () => {
    expect(sheetName(746)).toBe("What made 746");
    expect(sheetName(null)).toBe("What I counted");
    const flow = readFileSync("components/result/ResultFlow.tsx", "utf8");
    expect(flow).toMatch(/<Door [^>]*data-glance-door=""[^>]*onClick=\{\(\) => pull\("top"\)\}>\{sheetName\(result\.ethosIndex\)\}<\/Door>/);
    expect(flow).toMatch(/<Every name=\{sheetName\(result\.ethosIndex\)\}/);
  });

  it("holds its name and its Close, outside what scrolls", () => {
    expect(head).toBeGreaterThan(-1);
    const at = kit.indexOf("<SheetHead", head);
    expect(at).toBeGreaterThan(head);
    expect(at).toBeLessThan(scroll);
    expect(kit.indexOf("<SheetHead", scroll)).toBe(-1);
    expect(readFileSync("components/ui/SheetHead.tsx", "utf8")).toMatch(/label = "Close"[\s\S]*data-look="sheet-done"/);
  });

  it("never asks the phone's height whether it may stay, and is never squeezed", () => {
    expect(kit).not.toMatch(/innerHeight|matchMedia|useMedia/);
    expect(readFileSync("app/globals.css", "utf8")).toMatch(/\.sheet-top \{ flex: none;/);
  });

  it("draws its rule once something has gone under it", () => {
    expect(kit).toMatch(/data-sheet-head="" data-ruled=\{over \? "" : undefined\}/);
  });
});
