import { createElement, type FunctionComponent } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { Figured, MinuteRings, Setting, SkillRecord, Watch } from "@/components/settings/Practice";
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
    const html = draw(Rows.KeyRow, { label: "A copy to keep", note: "Every recording.", action: "Download", name: "Download your data", onClick: () => {} });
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
    // The words are shared with where somebody signs in (lib/auth.ts), and end in what the key beside them says here: it is said once.
    expect(draw(Rows.KeyRow, { label: "Google", action: "Link", name: "Link Google", wrong: "Google didn’t open. Try again.", onClick: () => {} })).toMatch(/role="alert"[^>]*>Google didn’t open\.</);
  });
});

/* What somebody said about their practice, a key each on the front page (components/settings/Practice.tsx). */
describe("a key with what somebody set", () => {
  const key = (over: Partial<Parameters<typeof Setting>[0]> = {}) => draw(Setting, { href: "/settings/practice/daily", name: "Each day", says: "1 minute", look: "x", ...over });

  it("is a link, and is called what it is and what it is set to, in one sentence", () => {
    expect(key()).toMatch(/^<a [^>]*href="\/settings\/practice\/daily"/);
    expect(key()).toMatch(/aria-label="Each day, 1 minute"/);
    // The figure is the same words, drawn: nothing on the key says another thing than its name does.
    expect(key({ children: createElement(Figured, null, "1 minute") }).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()).toBe("Each day 1 minute");
    expect(draw(Figured, { children: "6 pm" })).toMatch(/<b class="fig">6<\/b>/);
    expect(draw(Figured, { children: "18" })).toBe('<b class="fig">18</b>');
    expect(draw(Figured, { children: "Off" })).not.toMatch(/fig/);
  });

  it("that has not been read yet is dots, and says its name and no more", () => {
    const html = key({ says: null, children: "1 minute" });
    expect(html).toMatch(/aria-label="Each day"/);
    expect(html).toMatch(/skeleton/);
    expect(html).not.toMatch(/minute/);
  });

  it("has a picture nobody is told about, and which says nothing that is not known", () => {
    expect(key({ picture: createElement(MinuteRings, { minutes: 2 }) })).toMatch(/<span class="setting-pic" aria-hidden="true">/);
    expect(draw(MinuteRings, { minutes: 2 }).match(/data-on=""/g)).toHaveLength(2);
    // The skill's nine: as many lit as are done, and none drawn at all where nobody has read them, because a record with none on it would be a count.
    const lit = (done: number | null) => draw(SkillRecord, { skill: "fillers", done }).match(/<circle/g)!.length;
    expect(lit(2)).toBe(lit(0));
    expect(lit(null)).toBeLessThan(lit(0) - 8);
    // With no skill there is a record nobody has begun, and no skill's colour is claimed for it.
    expect(draw(SkillRecord, { skill: null, done: null })).not.toMatch(/--cut|--dot-/);
    // Off has no hour on it.
    expect(draw(Watch, { hour: 18 })).toMatch(/setting-watch-hands/);
    expect(draw(Watch, { hour: null })).not.toMatch(/setting-watch-hands/);
  });
});

describe("Settings' own pages", () => {
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : e.name.endsWith(".tsx") ? [`${dir}/${e.name}`] : []));
  const mine = [...files("app/settings"), ...files("components/settings")];

  it("cut no name and no value short, and have one way of holding a group", () => {
    for (const f of mine) {
      const src = readFileSync(f, "utf8");
      expect(src, f).not.toMatch(/\btruncate\b|line-clamp|text-overflow/);
      /* the old boxes round a list; a key cut from white on a booth is `tone="card"`, and no box */
      expect(src, f).not.toMatch(/inset-group|group-row|group-head|group-foot|press-row|(?<!tone=)"card\b/);
      /* every list on these pages is held (app/look/settings.css), and it is `Section` that holds it */
      if (f !== "components/settings/Rows.tsx") expect(src, f).not.toMatch(/<Section(?! held)|data-rows=/);
    }
  });

  it("are held there and nowhere else: a list anywhere else in the app stands straight on the ground", () => {
    const held = draw(Rows.Section, { held: true, title: "Feel", children: "Sounds" }), bare = draw(Rows.Section, { title: "Feel", children: "Sounds" });
    expect(held).toMatch(/<h2 id="[^"]*" class="held-name">Feel<\/h2><div class="held" data-rows="">Sounds<\/div>/);
    expect(bare).toMatch(/<h2 id="[^"]*" class="go-head">Feel<\/h2><div data-rows="">Sounds<\/div>/);
    /* a group with no name has no heading made up for it, and a named one is a region by that name */
    expect(draw(Rows.Section, { held: true, children: "Sounds" })).not.toMatch(/<h2|aria-labelledby/);
    expect(held).toMatch(/aria-labelledby="/);
    for (const f of [...files("app"), ...files("components")].filter((f) => !mine.includes(f))) expect(readFileSync(f, "utf8"), f).not.toMatch(/<Section held/);
  });

  it("save a choice as it is pressed, and a name as it is left: there is no Save anywhere", () => {
    expect(mine.filter((f) => />\s*Save\s*</.test(readFileSync(f, "utf8")))).toEqual([]);
    expect(readFileSync("components/settings/AnswerPicker.tsx", "utf8")).toMatch(/onPick\(id\);[\s\S]{0,120}void push\(\);/);
  });
});
