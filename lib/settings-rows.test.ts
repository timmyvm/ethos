import { createElement, type FunctionComponent } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import * as Rows from "@/components/settings/Rows";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push() {}, prefetch() {} }), usePathname: () => "/settings", useSearchParams: () => new URLSearchParams() }));

/*
 * A list, as Ethos draws one (DESIGN.md, section 5; components/settings/Rows.tsx).
 * What is at the right end of a row says what pressing it does, a thing that is not
 * known yet is never guessed at, and nothing in a list is cut short.
 */
const draw = <P extends object>(part: FunctionComponent<P>, props: P) => renderToStaticMarkup(createElement(part, props)).replace(/&#x27;/g, "'");
const CHEVRON = /<svg[^>]*>/;

describe("a row", () => {
  it("that goes somewhere is a link with a chevron, and says what is there", () => {
    const html = draw(Rows.LinkRow, { href: "/settings/plan", label: "Plan", value: "Free" });
    expect(html).toMatch(/^<a [^>]*href="\/settings\/plan"/);
    expect(html).toMatch(CHEVRON);
    expect(html).toContain("Free");
  });

  it("holds a place for what it has not read, and never a guess", () => {
    const html = draw(Rows.LinkRow, { href: "/settings/plan", label: "Plan", value: null });
    expect(html).toMatch(/class="aside">(?:<span[^>]*>)*<[^>]*skeleton/);
    expect(draw(Rows.LinkRow, { href: "/x", label: "Help" })).not.toMatch(/skeleton|aside/);
  });

  it("that is a switch says its state on the thing that has the focus, and is a rail with no knob until it is read", () => {
    const base = { label: "Sound", onChange: () => {} };
    expect(draw(Rows.Toggle, { ...base, on: true })).toMatch(/^<button[^>]*role="switch"[^>]*aria-checked="true"/);
    const unread = draw(Rows.Toggle, { ...base, on: null });
    expect(unread).toMatch(/aria-checked="false"/);
    expect(unread).toMatch(/aria-busy="true"/);
    expect(unread).toMatch(/data-unread=""/);
  });

  it("that is a switch which cannot be thrown is off, says so, and does not tick", () => {
    const html = draw(Rows.Toggle, { label: "Daily reminder", on: true, onChange: () => {}, disabled: true });
    expect(html).toMatch(/aria-checked="false"/);
    expect(html).toMatch(/aria-disabled="true"/);
    expect(html).not.toMatch(/data-on=""/);
    expect(html).not.toMatch(/tap-tick/);
  });

  it("that acts has a small key with the verb on it, whose whole sentence is its name", () => {
    const html = draw(Rows.KeyRow, { label: "Everything, as one file", note: "Every recording.", action: "Download", name: "Download your data", onClick: () => {} });
    expect(html).toMatch(/<button[^>]*aria-label="Download your data"[^>]*>(?:<span[^>]*>)*Download/);
    expect(html).not.toMatch(CHEVRON);
    // The row is not a button round a button.
    expect(html).toMatch(/^<div class="go-row"/);
  });

  it("that is only read has nothing at its end", () => {
    const html = draw(Rows.InfoRow, { label: "Your plan", value: "Free" });
    expect(html).not.toMatch(/<button|<a |<svg/);
  });

  it("that unfolds keeps its answer shut, and out of reach, until it is asked", () => {
    const html = draw(Rows.FoldRow, { label: "What’s a day off?", children: "It covers one missed day." });
    expect(html).toMatch(/aria-expanded="false"/);
    // It is on the page, so somebody can search for it, and nothing in it can be tabbed to or heard.
    expect(html).toMatch(/<div id="[^"]*" class="folds" inert="">.*one missed day/);
  });

  it("that unfolds may say what it comes to, which is in view all along", () => {
    const html = draw(Rows.FoldRow, { label: "Your voice", says: "The audio.", children: "More." });
    expect(html.indexOf("The audio.")).toBeLessThan(html.indexOf('class="folds"'));
  });

  it("whose key did not work says why in red where its note was, and the key says to try again", () => {
    const html = draw(Rows.KeyRow, { label: "Apple", note: "Not linked", action: "Link", name: "Link Apple", wrong: "Apple didn’t answer.", onClick: () => {} });
    expect(html).toMatch(/role="alert"[^>]*>Apple didn’t answer\./);
    expect(html).not.toContain("Not linked");
    expect(html).toMatch(/aria-label="Link Apple, try again"/);
  });
});

describe("Settings' pages are lists and nothing else", () => {
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : e.name.endsWith(".tsx") ? [`${dir}/${e.name}`] : []));
  const mine = [...files("app/settings"), ...files("components/settings")];

  it("cut no name and no value short, and draw no box round a row", () => {
    for (const f of mine) {
      const src = readFileSync(f, "utf8");
      expect(src, f).not.toMatch(/\btruncate\b|line-clamp|text-overflow/);
      expect(src, f).not.toMatch(/inset-group|group-row|group-head|group-foot|press-row|"card\b/);
    }
  });

  it("save a choice as it is pressed, and a name as it is left: there is no Save anywhere", () => {
    expect(mine.filter((f) => />\s*Save\s*</.test(readFileSync(f, "utf8")))).toEqual([]);
    expect(readFileSync("components/settings/AnswerPicker.tsx", "utf8")).toMatch(/onPick\(id\);[\s\S]{0,120}void push\(\);/);
  });
});
