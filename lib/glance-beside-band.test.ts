import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * #567: the band camera (scripts/look-bands.mjs) on the results at four
 * phones and three line lengths. Where Demos stands beside his line (a
 * phone under 700pt with the proof token or a question under it), all
 * the spare height sat under his row: 70pt of bare ground over the door
 * at 375x667 on a one-line line (DESIGN 7: none over 64). It now splits
 * over and under the row as the room's bands split it, 46 there.
 */
const src = readFileSync("components/RepResult.tsx", "utf8");
const beside = src.slice(src.indexOf(") : beside ? ("), src.indexOf(") : (", src.indexOf(") : beside ? (")));

describe("the glance beside Demos (#567)", () => {
  it("splits the spare height over and under his row", () => {
    const bands = beside.match(/data-glance-band className="[^"]+"/g) ?? [];
    expect(bands).toHaveLength(2);
    const [over = "", under = ""] = bands;
    expect(over).toContain("min-h-3 max-h-14 flex-1 basis-0");
    expect(under).toContain("max-h-12 flex-1 basis-0");
    // The row keeps its height: the bands give, never his line.
    expect(beside).toContain('className="flex w-full shrink-0 flex-col"');
    expect(beside.indexOf("{demos(112, false)}")).toBeGreaterThan(beside.indexOf(over));
    expect(beside.indexOf("{under}")).toBeLessThan(beside.indexOf(under));
  });

  it("measures the three new screens in the band camera", () => {
    const cam = readFileSync("scripts/look-bands.mjs", "utf8");
    for (const scene of ["boss", "lessons", "results"]) expect(cam).toContain(`ONLY.includes("${scene}")`);
    // A card's words column, without the figure that covers every row.
    expect(cam).toContain('!el.closest(".hero-figure")');
    // The glance's stars are drawn in SVG.
    expect(cam).toContain('document.querySelectorAll("svg")');
  });
});
