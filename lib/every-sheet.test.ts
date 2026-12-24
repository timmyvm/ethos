import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Overlay } from "@/components/ui/Overlay";
// @ts-expect-error: the cameras' scripts are plain JavaScript.
import { DOORS } from "../scripts/check-every-sheet.mjs";

/*
 * A sheet is over the whole phone, whatever it was opened from. A word pressed in what
 * he heard opened inside the card it was in, because the card had risen in and kept its
 * transform, and that holds what is `fixed` as the window would. So a sheet is drawn in
 * the body, and scripts/check-every-sheet.mjs opens every one there is in a browser and
 * measures its dim against the window. These hold that the part does it, that nothing
 * goes round the part, and that no sheet is missing from what the script opens.
 */
const overlay = readFileSync("components/ui/Overlay.tsx", "utf8");
const drawn = execSync("grep -rlE '<(Overlay|SheetPage|Confirm|PremiumSheet)\\b' app components --include=*.tsx", { encoding: "utf8" }).trim().split("\n").sort();

/** What a sheet is made of, and the pages of the Premium sheet, which is one sheet whatever it says. */
const PARTS = ["components/ui/Confirm.tsx", "components/ui/SheetPage.tsx", "components/Paywall.tsx", "components/premium/AppPages.tsx", "components/premium/WebPages.tsx"];

describe("a sheet is over the whole phone", () => {
  it("is drawn in the body, from its first frame in a browser", () => {
    expect(overlay).toMatch(/useBrowser\(\) \? createPortal\(sheet, document\.body\) : sheet/);
  });

  it("is in the server's markup all the same, where there is no body to put it in", () => {
    expect(renderToStaticMarkup(createElement(Overlay, { label: "Your test", onClose: () => {}, children: "one line" }))).toMatch(/^<div class="sheet-scrim[^>]*role="dialog"[^>]*aria-label="Your test"[^>]*>.*one line/);
  });

  it("is the only thing that says it is a dialog", () => {
    const says = execSync("grep -rlE 'aria-modal=\"|role=\"(alert)?dialog\"|<dialog' app components --include=*.tsx", { encoding: "utf8" }).trim().split("\n");
    expect(says).toEqual(["components/ui/Overlay.tsx"]);
  });

  it("puts all that is behind it out of reach, and gives back only that", () => {
    expect(overlay).toMatch(/setAttribute\("inert", ""\)/);
    expect(overlay).toMatch(/useLayoutEffect\(\(\) => \{\s+const me = panel\.current;[\s\S]*?openSheets\.push\(me\);\s+reach\(\);\s+return \(\) => stepOff\(me\);/);
  });

  it("is off it before the page hears that it has gone, so the page can put the keyboard where it likes", () => {
    expect(overlay).toMatch(/stepOff\(panel\.current\);\s+closeRef\.current\(\);/);
  });

  it("nothing that rises in keeps a transform to trap anything with", () => {
    expect(readFileSync("app/globals.css", "utf8")).toMatch(/\.rise \{ animation: rise [^;]* backwards;/);
  });
});

describe("the script that opens every sheet", () => {
  const files = Object.values(DOORS as Record<string, { file: string }>).map((d) => d.file);

  it("opens every one the app draws", () => {
    expect(drawn.filter((f) => !PARTS.includes(f) && !files.includes(f)), "a sheet with no door in scripts/check-every-sheet.mjs").toEqual([]);
  });

  it("and none that is gone", () => {
    expect([...new Set(files)].filter((f) => !drawn.includes(f))).toEqual([]);
  });
});
