import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Broken } from "@/components/Broken";
import { codeMissing, tryAgain } from "./broke";

/* What each browser says when a piece of the app's code would not come. */
const MISSING = [
  Object.assign(new Error("Loading chunk 7120 failed.\n(error: https://speakethos.com/_next/static/chunks/7120.js)"), { name: "ChunkLoadError" }),
  new Error("Loading CSS chunk 12 failed."),
  new Error("Failed to fetch dynamically imported module: https://speakethos.com/a.js"),
  new Error("error loading dynamically imported module"),
  new Error("Importing a module script failed."),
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
  it("comes back by itself with the signal, if that was all it needed", () => {
    const page = readFileSync("components/Broken.tsx", "utf8");
    expect(page).toMatch(/if \(!codeMissing\(error\)\) return;\s*const back = \(\) => setGoing\(tryAgain\(error, reset\)\);\s*window\.addEventListener\("online", back\);/);
  });
});

describe("the page a broken screen becomes", () => {
  const drawn = (over: object = {}) => renderToStaticMarkup(createElement(Broken, { error: Object.assign(new Error("Cannot read properties of null"), { digest: "3417720098" }), reset: () => {}, ...over }));
  const words = (html: string) => html.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, "|").split("|").map((w) => w.trim()).filter(Boolean);

  it("says what happened, that what they said is safe, and one thing to do, and never a code", () => {
    expect(words(drawn())).toEqual(["That screen didn’t load", "It lost its place mid-sentence.", "Your recordings are safe.", "Email us about it", "Try again", "Back to Today"]);
    expect(words(drawn()).join(" ")).not.toMatch(/3417720098|null/);
    /* the code goes in the mail, for whoever reads it */
    expect(drawn()).toMatch(/data-look="error-email" href="mailto:[^"]*3417720098/);
    expect(drawn({ error: new Error("x") })).not.toMatch(/error-email/);
  });
  it("is the same page when everything around it broke, and its way back is then a fresh load", () => {
    expect(words(drawn({ whole: true }))).toEqual(words(drawn()));
    expect(drawn({ whole: true })).toMatch(/<main class="whole-page" data-no-tabs="">/);
    expect(drawn({ whole: true })).toMatch(/<a href="\/" class="key/);
    for (const f of ["app/error.tsx", "app/global-error.tsx"]) expect(readFileSync(f, "utf8"), f).toMatch(/<Broken error=\{error\} reset=\{reset\}( whole)? \/>/);
  });
  it("one piece that is loaded after the page never takes the page with it: a sign-in's note is nothing without its code", () => {
    expect(readFileSync("components/LazyAuthNote.tsx", "utf8")).toMatch(/import\("@\/components\/AuthNote"\)\.then\(\(m\) => m\.AuthNote, \(\) => Nothing\)/);
  });
});
