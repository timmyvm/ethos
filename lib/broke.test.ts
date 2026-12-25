import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Broken } from "@/components/Broken";
import { codeMissing, tryAgain } from "./broke";
import { noSignal } from "./load";

/* What each browser says when a piece of the app's code would not come. */
const MISSING = [
  Object.assign(new Error("Loading chunk 7120 failed.\n(error: https://speakethos.com/_next/static/chunks/7120.js)"), { name: "ChunkLoadError" }),
  new Error("Loading CSS chunk 12 failed."),
  /* what this build of Next says, which was taken for a screen that had broken (25 Dec) */
  new Error("Failed to load chunk /_next/static/chunks/app_rep_page_tsx_82cba889._.js from module [project]/node_modules/next/dist/compiled/react-server-dom-turbopack-client.browser.js"),
  new Error("Failed to fetch dynamically imported module: https://speakethos.com/a.js"),
  new Error("error loading dynamically imported module"),
  new Error("Importing a module script failed."),
  /* the browser's own event for a script that did not load: nothing in it says so but what it is */
  { type: "error" } as unknown as Error,
];
const at = (onLine: boolean) => { const reload = vi.fn(); return { reload, w: { navigator: { onLine }, location: { reload } } as unknown as Pick<Window, "navigator" | "location"> }; };

describe("Try again", () => {
  it("draws the screen again when the drawing of it broke", () => {
    const { w, reload } = at(true);
    const reset = vi.fn();
    expect(tryAgain(new TypeError("Cannot read properties of undefined (reading 'level')"), reset, w)).toBe(false);
    expect(reset).toHaveBeenCalledTimes(1);
    expect(reload).not.toHaveBeenCalled();
  });
  it("opens a fresh page when its code never came: drawing it again would ask for nothing", () => {
    for (const error of MISSING) {
      expect(codeMissing(error), error.message).toBe(true);
      const { w, reload } = at(true);
      const reset = vi.fn();
      expect(tryAgain(error, reset, w)).toBe(true);
      expect(reload).toHaveBeenCalledTimes(1);
      expect(reset).not.toHaveBeenCalled();
    }
  });
  it("never trades this page for a browser's own when there is no network to open one with", () => {
    const { w, reload } = at(false);
    expect(tryAgain(MISSING[0], () => {}, w)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
  it("comes back by itself with the signal, as every page that did not load does", () => {
    expect(readFileSync("components/Broken.tsx", "utf8")).toMatch(/<ErrorState\s+page[\s\S]*?onRetry=\{again\}/);
    expect(readFileSync("components/ui/ErrorState.tsx", "utf8")).toMatch(/const back = \(\) => void again\(\);\s*window\.addEventListener\("online", back\);/);
  });
});

/* "That one’s on me" over a recorder whose code had not come because the signal went as Talk was pressed (on the phone, 25 Dec) */
describe("the signal went as the screen was opened", () => {
  it("nothing broke, so it says what every page does that needs a signal, and nobody takes the blame", () => {
    const src = readFileSync("components/Broken.tsx", "utf8");
    expect(src).toMatch(/const \[noSignal\] = useState\(\(\) => codeMissing\(error\) && navigator\.onLine === false\);/);
    expect(src).toContain('title={noSignal ? "This page didn’t load" : "That one’s on me"}');
    /* which with no signal is said as the rest of them say it (components/ui/ErrorState.tsx) */
    expect(noSignal("This page")).toEqual({ title: "This page needs a signal", body: "It opens by itself when you’re online." });
  });
});

describe("the page a broken screen becomes", () => {
  const drawn = (over: object = {}) => renderToStaticMarkup(createElement(Broken, { error: Object.assign(new Error("Cannot read properties of null"), { digest: "3417720098" }), reset: () => {}, ...over }));
  /* the bar that comes in over a page that is scrolled has its title too, for the eye only */
  const words = (html: string) => html.replace(/<svg[\s\S]*?<\/svg>|<div class="screen-bar-title" aria-hidden="true">.*?<\/div>/g, "").replace(/<[^>]+>/g, "|").split("|").map((w) => w.trim()).filter(Boolean);

  it("says whose fault it was, that what they said is safe, and one thing to do, and never a code", () => {
    /* somebody to write to is in the page from the first, shut, and comes in when it has failed twice */
    expect(words(drawn())).toEqual(["That one’s on me", "Your recordings are safe.", "Try again", "Write to me"]);
    expect(drawn()).toMatch(/class="stands-says" inert=""/);
    expect(words(drawn()).join(" ")).not.toMatch(/3417720098|null/);
    /* the code goes in the mail, for whoever reads it */
    expect(drawn()).toMatch(/href="mailto:[^"]*3417720098[^"]*"[^>]*data-error-email/);
  });
  it("is the same page when everything around it broke, and its way back is then a fresh load", () => {
    expect(words(drawn({ whole: true }))).toEqual(["That one’s on me", "Your recordings are safe.", "Try again", "Back to Today"]);
    expect(drawn({ whole: true })).toMatch(/<a href="\/" class="key"/);
    for (const f of ["app/error.tsx", "app/global-error.tsx"]) expect(readFileSync(f, "utf8"), f).toMatch(/<Broken error=\{error\} reset=\{reset\}( whole)? \/>/);
  });
  it("has him with the plug in his hand and awake: asleep is for nothing yet, and never for a fault", () => {
    expect(drawn()).toMatch(/data-pose="unplugged"/);
    for (const f of ["app/not-found.tsx", "components/Broken.tsx", "components/ui/ErrorState.tsx", "native/www/index.html"]) expect(readFileSync(f, "utf8"), f).not.toMatch(/asleep/);
  });
  it("one piece that is loaded after the page never takes the page with it: a sign-in's note is nothing without its code", () => {
    expect(readFileSync("components/LazyAuthNote.tsx", "utf8")).toMatch(/import\("@\/components\/AuthNote"\)\.then\(\(m\) => m\.AuthNote, \(\) => Nothing\)/);
  });
});
