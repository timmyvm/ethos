import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { STORED_RECORDING, TAB_CHILDREN, TAB_HREFS, tabIndexFor } from "./tabs";

/**
 * One tab bar, two files, and the bug that was waiting (#275).
 *
 * `components/Nav.tsx` draws the bar. `components/PageTransition.tsx`
 * decides which way a page slides in, and it used to hold its own
 * hardcoded copy of the same list. A tab in the first and not the
 * second reads as `depth() === 1` instead of 0, so it pushes in from
 * the right like a deeper screen and reverses on the way back. Nothing
 * in review catches that; it only shows up in the hand.
 *
 * The hrefs now live in lib/tabs.ts. These tests hold the two consumers
 * to it, in order, because the ORDER is the thing PageTransition reads.
 */
describe("the tab bar is one list", () => {
  it("draws Nav's tabs in the order lib/tabs.ts declares", () => {
    const nav = readFileSync("components/Nav.tsx", "utf8");
    const block = nav.slice(nav.indexOf("const TABS"), nav.indexOf("const BARE"));
    const hrefs = [...block.matchAll(/href:\s*"([^"]+)"/g)].map((m) => m[1]);
    expect(hrefs).toEqual([...TAB_HREFS]);
  });

  it("leaves PageTransition no second copy to drift", () => {
    const pt = readFileSync("components/PageTransition.tsx", "utf8");
    expect(pt).toContain("TAB_HREFS");
    /* A literal array of routes in this file is the old bug spelled
       out: anything of the shape ["/", "/games", …] is a second list. */
    expect(pt).not.toMatch(/\[\s*"\/"\s*,/);
  });

  it("never puts a tab route in the list of screens that hide the bar", () => {
    const nav = readFileSync("components/Nav.tsx", "utf8");
    const bare = nav.slice(nav.indexOf("const BARE"), nav.indexOf("const DETAIL"));
    expect(bare.length, "Nav's BARE list moved").toBeGreaterThan(0);
    for (const href of TAB_HREFS) {
      if (href === "/") continue;
      expect(bare, `${href} is both a tab and BARE`).not.toContain(`"${href}"`);
    }
  });

  /**
   * Depth decides the push's side off the tabs. One lesson is one step
   * in from Lessons and the recording two, so leaving the recording for
   * the lesson must read as a step back (from the left). A bare prefix
   * matched `/lessons/<id>` as `/lesson` and put both at depth 2.
   */
  it("puts one lesson one step in, not at the recording's depth", () => {
    const pt = readFileSync("components/PageTransition.tsx", "utf8");
    const m = /if \((\/\^.*?\/)\.test\(path\)\) return 2;/.exec(pt);
    expect(m, "PageTransition's depth-2 pattern moved").not.toBeNull();
    const deep = new RegExp(m![1].slice(1, -1));
    expect(deep.test("/rep")).toBe(true);
    expect(deep.test("/lesson/pausing-1")).toBe(true);
    expect(deep.test("/boss")).toBe(true);
    expect(deep.test("/lessons/the-cold-open")).toBe(false);
    expect(deep.test("/lessons")).toBe(false);
  });

  /**
   * Round 2: a detail screen beneath a tab (one lesson, under Lessons)
   * hides the bar, and the tab itself keeps it. DETAIL holds tab routes
   * and matches them only with a slash after, so `/lessons` shows the
   * bar and `/lessons/the-cold-open` does not.
   */
  it("hides the bar beneath a tab, never on the tab itself", () => {
    const nav = readFileSync("components/Nav.tsx", "utf8");
    const block = nav.slice(nav.indexOf("const DETAIL"), nav.indexOf("export function Nav"));
    const detail = [...block.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    expect(detail).toContain("/lessons");
    /* A tab, or a screen that belongs to one (TAB_CHILDREN): Say it
       better keeps the bar with You lit, and its test beneath it does not
       (#507). */
    for (const d of detail) expect([...TAB_HREFS, ...Object.keys(TAB_CHILDREN)]).toContain(d);
    expect(nav).toContain("DETAIL.some((d) => path.startsWith(`${d}/`))");
  });

  /**
   * `/lesson` is in BARE and `/lessons` is a tab. BARE matches on
   * `path === b || path.startsWith(b + "/")`, which is what keeps the
   * two apart; a plain `startsWith` would hide the bar on the whole
   * Lessons section.
   */
  it("does not let /lesson swallow /lessons", () => {
    const nav = readFileSync("components/Nav.tsx", "utf8");
    expect(nav).toContain('path === b || path.startsWith(`${b}/`)');
  });

  /**
   * D16: the Shop and Settings open from You, and the bar lit nothing
   * on either, so it stopped saying where you were.
   */
  it("lights You on its children and each tab on its own routes", () => {
    const you = TAB_HREFS.indexOf("/you");
    expect(tabIndexFor("/shop")).toBe(you);
    expect(tabIndexFor("/settings")).toBe(you);
    expect(tabIndexFor("/settings/anything")).toBe(you);
    expect(tabIndexFor("/shopping")).toBe(-1);
    expect(tabIndexFor("/")).toBe(0);
    expect(tabIndexFor("/history")).toBe(TAB_HREFS.indexOf("/history"));
    expect(tabIndexFor("/games")).toBe(TAB_HREFS.indexOf("/games"));
    const nav = readFileSync("components/Nav.tsx", "utf8");
    expect(nav.match(/tabIndexFor\(path\)/g)?.length, "Nav resolves the lit tab in one place").toBe(1);
    /* the built 404 is one page: lighting the tab of the address that missed it is a hydration error */
    expect(nav).toMatch(/data-nowhere/);
    expect(readFileSync("app/not-found.tsx", "utf8")).toMatch(/data-nowhere/);
    /* all fifteen lessons are under the record on Today */
    expect(tabIndexFor("/lessons")).toBe(0);
  });

  /**
   * #442: Your words and Upload drew the bar with no tab lit, and a
   * stored recording drew no bar at all. The bar says where you are on
   * every screen that shows it.
   */
  it("lights a tab on every screen that shows the bar", () => {
    expect(tabIndexFor("/words")).toBe(TAB_HREFS.indexOf("/you"));
    expect(tabIndexFor("/upload")).toBe(TAB_HREFS.indexOf("/games"));
    expect(tabIndexFor("/rep/8b1f0c1e-22aa-4c11-9d6e-0a1b2c3d4e5f")).toBe(TAB_HREFS.indexOf("/history"));
    expect(tabIndexFor("/rep/rep-22")).toBe(TAB_HREFS.indexOf("/history"));
    // The recorder itself is a task: no tab, and no bar.
    expect(tabIndexFor("/rep")).toBe(-1);
    expect(STORED_RECORDING.test("/rep")).toBe(false);
    expect(STORED_RECORDING.test("/rep/a/b")).toBe(false);
  });

  it("keeps the bar on a stored recording and off the recorder", () => {
    const nav = readFileSync("components/Nav.tsx", "utf8");
    expect(nav).toContain("&& !STORED_RECORDING.test(path)");
  });
});
