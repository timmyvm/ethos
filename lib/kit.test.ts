import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { FlowBar } from "@/components/press/Flow";
import { Choices } from "@/components/press/Choices";
import { Key, KeyLink } from "@/components/press/Key";
import { PictureKey } from "@/components/press/PictureKey";
import { RED_MS, isSecond } from "@/components/press/second-tap";

/**
 * The system the whole app is made of (DESIGN.md), held where it can be read
 * from the files: its colours, its one rule, its one button. What a press does
 * under a finger is scripts/check-press.mjs, in a browser, on every page.
 */
const ROOT = path.resolve(__dirname, "..");
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "");
const css = strip(readFileSync(path.join(ROOT, "app/globals.css"), "utf8"));

/* ------------------------------------------------------------- colours */
const blockOf = (head: string, from = 0): string => {
  const at = css.indexOf(head, from);
  if (at < 0) throw new Error(`no ${head}`);
  let depth = 0;
  for (let i = css.indexOf("{", at); i < css.length; i++) {
    if (css[i] === "{") depth++;
    if (css[i] === "}" && --depth === 0) return css.slice(at, i + 1);
  }
  throw new Error(`${head} never closes`);
};
const vars = (block: string) => Object.fromEntries([...block.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [m[1], m[2].toLowerCase()]));
const LIGHT = vars(blockOf(":root {\n  color-scheme: light"));
const DARK = { ...LIGHT, ...vars(blockOf(':root[data-theme="dark"],')) };
const more = blockOf("@media (prefers-contrast: more)");
const MORE_LIGHT = { ...LIGHT, ...vars(more.slice(0, more.indexOf('[data-theme="dark"]'))) };
const MORE_DARK = { ...DARK, ...vars(more.slice(more.indexOf('[data-theme="dark"]'))) };
const THEMES = { light: LIGHT, dark: DARK, "light, more contrast": MORE_LIGHT, "dark, more contrast": MORE_DARK };

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** where a colour is on the wheel (OKLab), and how far round it another one is */
const hue = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt);
  return (Math.atan2(0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s) * 180) / Math.PI;
};
const turn = (a: string, b: string) => { const d = Math.abs(hue(a) - hue(b)) % 360; return Math.min(d, 360 - d); };

describe("the stylesheet", () => {
  /* A browser drops a pseudo-element from inside one of these and says nothing, and the rest of the rule goes on without it: "less motion" missed every ::before and ::after in the app. */
  it("never names a pseudo-element inside :is, :where, :not or :has, where it is thrown away", () => {
    const files = ["app/globals.css", "components/demos/demos.css", "components/room/art/room.module.css"];
    for (const f of files) expect(strip(readFileSync(path.join(ROOT, f), "utf8")).match(/:(?:is|where|not|has)\([^()]*::[a-z-]+/g), f).toBeNull();
    expect(css).toMatch(/:root\[data-motion="reduce"\] \*, :root\[data-motion="reduce"\] \*::before, :root\[data-motion="reduce"\] \*::after \{ animation-duration: 1ms !important/);
  });
});

describe("the colours", () => {
  for (const [name, t] of Object.entries(THEMES)) {
    it(`every word can be read, ${name}`, () => {
      expect(ratio(t.ink, t.ground)).toBeGreaterThan(7);
      for (const ground of [t.ground, t.well]) expect(ratio(t["ink-2"], ground), `ink-2 on ${ground}`).toBeGreaterThanOrEqual(4.5);
      for (const set of ["good", "bad", "gold", "royal", "pink", "blue", "amber", "teal", "violet"]) {
        expect(ratio(t[`${set}-ink`], t.ground), `${set}-ink on the ground`).toBeGreaterThanOrEqual(4.5);
        if (t[`${set}-tint`]) expect(ratio(t[`${set}-ink`], t[`${set}-tint`]), `${set}-ink on its tint`).toBeGreaterThanOrEqual(4.5);
      }
      expect(ratio(t["um-ink"], t.um)).toBeGreaterThanOrEqual(4.5);
      /* what can be pressed and is not orange: its words, its second line, and the fact at its right in whatever colour that is */
      for (const word of ["ink", "ink-2", "good-ink", "bad-ink", "gold-ink", "royal-ink"]) expect(ratio(t[word], t.sleeve), `${word} on paper`).toBeGreaterThanOrEqual(4.5);
    });
    it(`no skill is the green of what went right, ${name}`, () => {
      /* Pace was, to the digit: somebody who talked far too fast had a big green 212 */
      for (const skill of ["pink", "blue", "amber", "teal", "violet"]) for (const [is, right] of [[skill, "good"], [`${skill}-ink`, "good-ink"], [`dot-${skill}`, "good"]]) expect(turn(t[is], t[right]), `${is} and ${right}`).toBeGreaterThan(40);
    });
    it(`white can be read on every key, ${name}`, () => {
      for (const face of ["good", "bad", "royal"]) expect(ratio("#ffffff", t[face]), face).toBeGreaterThanOrEqual(4.5);
      /* the orange is his, and carries white at 19 bold and nothing smaller */
      expect(ratio("#ffffff", t.go), "go").toBeGreaterThanOrEqual(3);
    });
  }
  /* in dark, what somebody had got right was the dullest thing on the line, beside the orange of what they had only said. (The tick on a lesson that is done is grey: done is not better than before, and green is for that.) */
  it("what was won is in the green words have, which is the brighter one in dark", () => {
    for (const rule of [".say-verdict[data-good] {", ".say-pair > b { color", ".say-word {"]) expect(blockOf(rule), rule).toContain("var(--good-ink)");
    /* how far a number has come since day 1, on a skill's sheet and on Since day one (components/press/SoFar.tsx) */
    expect(readFileSync(path.join(ROOT, "app/look/lessons.css"), "utf8")).toMatch(/\.so-far-top > \.fig\[data-gain\] \{[^}]*color: var\(--good-ink\)/);
    expect(ratio(DARK["good-ink"], DARK.ground)).toBeGreaterThan(ratio(DARK.go, DARK.ground));
  });
  /* "some buttons looks shit if as the accent colour" (Timothy, 24 Dec). The words on them were a second, darker orange, because the real one cannot be read that small: a rust beside every orange key, and beside the red of Delete */
  it("there is one orange, and it is a fill: the words on every other button are the page's own", () => {
    expect(blockOf('  .key[data-tone="plain"] {')).toContain("--on: var(--ink);");
    expect(blockOf('  .key[data-tone="quiet"] {')).toContain("--on: var(--ink-2);");
    expect(css).not.toMatch(/--go-ink/);
    for (const f of [...SHEETS, ...SCREENS]) expect(code(f), f).not.toMatch(/go-ink/);
  });
  /* "Orange only means 'press me'. Then the big orange 662 on the Log and its bars aren't following that rule." (Timothy, 25 Dec) */
  it("orange means press me, and nothing else wears it: not a number, a bar, what is chosen, or where they are", () => {
    for (const chosen of ['  .choice[aria-checked="true"], ', '  .segmented-option[aria-checked="true"] {', '  .key[data-tone="plain"][data-lit]', "  .switch[data-on] {", "  .line > i[data-up] {", "  .tabs > i::before {", "  .huge {"]) expect(blockOf(chosen), chosen).not.toMatch(/var\(--go/);
    /* what is left of it in the stylesheets: keys, Record, the record (and a recording's own, which plays), the line under words that are pressed, where the keyboard is, the moves those make, and the splash, which is the icon opening */
    const PRESSED = /\.key\b|\.rec\b|\.rc-(disc|paper)|\.tr-disc|\.text-link|focus-visible|focus-within|\.splash|\.last-key|\.way-hear|\.royal|@keyframes|--color-go|^\s*--go/;
    for (const f of SHEETS) for (const m of strip(readFileSync(path.join(ROOT, f), "utf8")).matchAll(/([^{}]*)\{([^{}]*var\(--go(?:-tint|-edge|-lip)?\)[^{}]*)\}/g)) {
      const at = m[1].trim().split("\n").pop() ?? "";
      if (/^(\d|from|to|@theme|:root)/.test(at) && !/data-/.test(at)) continue;
      expect(at, `${f}: ${at}`).toMatch(PRESSED);
    }
    for (const f of SCREENS) expect(code(f), f).not.toMatch(/\b(text|bg|border)-go\b/);
  });
  /* "The white card with a grey outline is the first thing I recognised" (a designer from Duolingo, 25 Dec). Timothy asked that nobody could say so. */
  it("a card and a second key are paper: a face, a lip in its own shade, and no line round it", () => {
    for (const [part, face, lip] of [['  .key[data-tone="plain"] {', "--face: var(--sleeve)", "--lip: var(--sleeve-lip)"], ["  .choice {\n", "--fill: var(--sleeve)", "--lip: var(--sleeve-lip)"], ["  .segmented-option {", "background: var(--sleeve)", "0 var(--depth) 0 var(--sleeve-lip)"]]) {
      const rule = blockOf(part);
      expect(rule, part).toContain(face);
      expect(rule, part).toContain(lip);
      expect(rule, part).not.toMatch(/var\(--edge\)|var\(--ground\)/);
      /* the edge is the face's own colour, but where there is a line to draw */
      expect(rule, part).toMatch(/border: 1px solid var\(--line, var\(--(face|fill|sleeve)\)\)/);
    }
    for (const t of [LIGHT, DARK]) expect(ratio(t["sleeve-lip"], t.sleeve), "the lip is another shade of it").toBeGreaterThan(1.2);
  });
  it("on a coloured ground they are that ground's own with a line, and so they are for somebody who asks for more contrast", () => {
    expect(blockOf(".royal, [data-room] {")).toMatch(/--sleeve: var\(--ground\); --sleeve-lip: var\(--edge\); --sleeve-line: var\(--edge\)/);
    expect(more.match(/--sleeve-line: var\(--ink-3\);/g), "light and dark").toHaveLength(2);
    /* and nowhere else is there one */
    expect(css.match(/--sleeve-line:/g)).toHaveLength(3);
  });
  it("what is chosen has one ring of 3 round the same paper", () => {
    expect(css).toMatch(/\.segmented-option\[aria-checked="true"\], \.pair > \.key\[data-chosen\]\)::before \{ content: ""; position: absolute; inset: -2px; border: 3px solid var\(--line\); border-radius: inherit; pointer-events: none; \}/);
    expect(blockOf('  .choice[aria-checked="true"], ')).toMatch(/--line: var\(--ink\); \}/);
  });
  it("the orange key's word is never smaller than that allows", () => {
    /* 19 bold is what 3.2 to 1 is enough for (#853). It was 17 for a day (30 Dec), and it is the most pressed word in the app. */
    expect(blockOf("  .key {")).toMatch(/font: 800 19px\/24px/);
    for (const m of css.matchAll(/\.key\[data-size="s"\] \{([^}]*)\}/g)) expect(m[1]).not.toMatch(/--on: #fff/);
  });
  it("somebody who asks for more contrast gets it in every line and quiet word", () => {
    for (const [was, now] of [[LIGHT, MORE_LIGHT], [DARK, MORE_DARK]]) {
      for (const n of ["edge", "ink-2", "ink-3", "off-ink"]) expect(ratio(now[n], now.ground), n).toBeGreaterThan(ratio(was[n], was.ground));
      expect(ratio(now.edge, now.ground)).toBeGreaterThanOrEqual(3);
    }
    expect(ratio("#ffffff", MORE_LIGHT.go)).toBeGreaterThanOrEqual(4.5);
  });
  it("there is one palette: Tailwind's own colours are off, and the old names are gone", () => {
    expect(css).toContain("--color-*: initial;");
    expect(css).not.toMatch(/--color-(terracotta|sage|plum|stone|cream|rust|surface|raised)/);
  });
});

/* ------------------------------------------------------------ the rule */
function files(dir: string, ext: RegExp): string[] {
  return readdirSync(path.join(ROOT, dir)).flatMap((n) => {
    const rel = `${dir}/${n}`;
    if (statSync(path.join(ROOT, rel)).isDirectory()) return rel === "app/workbench" || rel === "app/api" ? [] : files(rel, ext);
    return ext.test(n) ? [rel] : [];
  });
}
const SHEETS = [...files("app", /\.css$/), ...files("components", /\.css$/)];
const SCREENS = [...files("app", /\.tsx$/), ...files("components", /\.tsx$/)];
const code = (f: string) => strip(readFileSync(path.join(ROOT, f), "utf8")).replace(/^\s*\/\/.*$/gm, "");

/* On a computer the app was a phone in the middle of a white page, and the front door before it was not. */
it("on a computer the tabs are a rail down the left, the page has the whole height, and a sheet is a dialog in the middle", () => {
  const desk = css.slice(css.indexOf(".rail-name { display: none; }"));
  /* 30 and a shelf's own 16 and a lip of 4: a page's key stands 50 from the bottom of the window, as it does on a phone */
  expect(desk).toMatch(/^\.rail-name \{ display: none; \}\s*@media \(min-width: 900px\) \{\s*:root \{ --nav-h: 0px; --rail: 232px; --foot: 30px; \}/);
  expect(desk).toMatch(/\.tabs \{ top: 0; bottom: 0; left: 0; right: auto; width: var\(--rail\);[^}]*margin: 0; flex-direction: column;/);
  expect(desk).toMatch(/\.sheet-scrim \{ align-items: center; \}/);
  /* what is in a dialog is no taller than the dialog, or its last key is cut off */
  expect(desk).toMatch(/\.sheet-panel \{ max-height: calc\(100dvh - 48px\);/);
  expect(desk).toMatch(/\.sheet-panel > \* \{ max-height: calc\(100dvh - 52px\) !important; \}/);
  /* a page is in the middle of what the rail leaves, and there is room for it beside the narrowest */
  expect(desk).toMatch(/:root:has\(> body > nav\.tabs\):not\(:has\(\.flow\[data-look="auth"\], \.whole-page\[data-no-tabs\]\)\) \{ --beside: var\(--rail\); \}\s*body > div:has\(> \.swipe-root\) \{ max-width: none; margin-inline: var\(--beside\) 0; \}/);
  expect(900 - 232 - 430).toBeGreaterThanOrEqual(64);
  expect(1000 - 232 - 560).toBeGreaterThanOrEqual(64);
  expect(desk).toMatch(/@media \(min-width: 1000px\) and \(min-height: 700px\) \{ :root \{ --app: 560px; \} \}/);
  /* and an iPad held upright, which has the phone's bar and no rail, has as much of its own width: not a phone's column in the middle of it */
  expect(css).toMatch(/@media \(min-width: 700px\) and \(max-width: 899\.98px\) and \(min-height: 700px\) \{\s*:root \{ --app: 600px; \}/);
});

/* "Each page is a phone-wide strip with white on both sides. I'd think the laptop version was left for later" (a judge, 25 Dec). scripts/check-computer.mjs `halves` measures it. */
it("from 1080 wide the tabs and the Shop are two halves of all the room beside the rail, and the rest is a column of 560", () => {
  const wide = css.slice(css.indexOf("@media (min-width: 1080px) {\n  :root { --app: 560px;"));
  expect(wide).toMatch(/^@media \(min-width: 1080px\) \{\s*:root \{ --app: 560px; --room: min\(1096px, 100vw - var\(--rail\) - 64px\); \}/);
  /* a dialog is not as wide as a page */
  expect(wide).toMatch(/\.sheet-scrim \{ --app: 500px; \}/);
  /* On the narrowest there is, what is left beside 400 of words is still a record nobody has to look for. A laptop of 1366 with everything on it a quarter bigger is 1092, and an iPad on its side is 1080 to 1210: beside 232 of rail that was 328, less than a phone has, so up to 1240 the rail is its four pictures, with their names still in them. */
  expect(css).toMatch(/@media \(min-width: 1080px\) and \(max-width: 1239\.98px\) \{\s*:root \{ --rail: 76px; \}/);
  expect(css).toMatch(/\.tab small, \.tab\[data-lit\] small \{ position: absolute; [^}]*opacity: 0; pointer-events: none; \}\s*\.tab:focus-visible small \{ opacity: 1; \}/);
  for (const [window, rail] of [[1080, 76], [1240, 232]]) expect(window - rail - 64 - 400 - 56).toBeGreaterThanOrEqual(480);
  for (const halves of [/\.today \{[^}]*grid-template: [^}]* \/ 400px calc\(var\(--room\) - 456px\); column-gap: 56px;/, /main\[data-page="games"\] \{[^}]*grid-template-columns: 400px minmax\(0, 1fr\); column-gap: 56px;/, /\.log-page:has\(\.log-top\) \{[^}]*grid-template-columns: min\(440px, 45%\) minmax\(0, 1fr\); column-gap: 56px;/, /\.you-halves \{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); column-gap: 56px;/, /\.shop > \.shop-try \{[^}]*var\(--glass\) minmax\(0, 1fr\); column-gap: 56px;/]) expect(wide).toMatch(halves);
  /* a recording from the Log is one step in from it, and begins and ends where the Log does: it was 16 further in at either side */
  expect(css).toMatch(/> main\[data-stored\] \{ --wide: calc\(var\(--room\) \+ 2 \* var\(--gutter\)\); --app: var\(--room\); \}/);
  expect(css).toMatch(/> \.flow\[data-boss\]:not\(\[data-wide\]\) \{ --wide: var\(--room\); --app: var\(--room\); \}/);
  /* The topic is as big on the recorder as on Today, on lines as wide and as many of them, so it breaks in the same places and goes over as one block. Most of them are 52 on four lines, and there is no topic that is not under 40 on four. */
  const size = (rule: RegExp) => Number(wide.match(rule)?.[1]);
  expect(size(/\.today-ask \.head \{ font-size: (\d+)px;/)).toBe(size(/\.says-top\[data-fits\] \{ --size: (\d+);/));
  expect(size(/\.today-topic \.head\[data-long\] \{ font-size: (\d+)px;/)).toBe(size(/\.says-top\[data-fits\]\[data-long\] \{ --size: (\d+);/));
  expect(size(/\.today-topic \.head\[data-long="more"\] \{ font-size: (\d+)px;/)).toBe(size(/\.says-top\[data-fits\]\[data-long="more"\] \{ --size: (\d+);/));
  expect(wide).toMatch(/\.keeps > span:not\(\.cut-words\) \{ max-width: calc\(400px \* var\(--k\)\); \}/);
  expect(wide).toMatch(/\.today-topic, \.flow:not\(\[data-room\]\) \.says-top\[data-fits\] \{ --lines: 4; \}/);
  expect(readFileSync(path.join(ROOT, "lib/topic-lines.ts"), "utf8")).toMatch(/\(Number\(is\.getPropertyValue\("--lines"\)\) \|\| 3\)/);
  /* four places, all of them in the rail: there is no box to look for them in */
  expect(css).not.toMatch(/\.command-hint/);
  expect(code("components/CommandMenu.tsx")).not.toMatch(/Search|<Key\b/);
});

/* Each page after Talk began somewhere else, by up to 268, and at Stop the booth came in twice as wide as the page it was on, cut square at both sides with its clock in half (31 Dec). scripts/check-computer.mjs `talk` measures it. */
it("on a computer Today's two halves are kept from Talk to home, and under 1080 all of it is one column", () => {
  const rec = strip(readFileSync(path.join(ROOT, "app/look/recorder.css"), "utf8"));
  const each = String.raw`:is\(:has\(> \.rec-booth\), :has\(> \.wait\), :has\(> \[data-take-outcome\]\), :has\(> \[data-look="mic-help"\]\)\):not\(\[data-wide\], \[data-room\], \[data-column\]\)`;
  /* the recorder, the wait and one that is kept are as wide as one another, at every width: what goes from the one to the other is never cut by the page it is on */
  expect(rec).toMatch(new RegExp(`@media \\(min-width: 900px\\) \\{[^@]*> \\.flow${each} \\{ --wide: 592px; \\}`));
  expect(rec).toMatch(new RegExp(`@media \\(min-width: 1080px\\) \\{[^@]*> \\.flow${each} \\{ --wide: var\\(--room\\); --app: var\\(--room\\); \\}`));
  /* what a page says and its key in 400, and the booth in all the rest */
  expect(rec).toMatch(/:has\(> \.wait\), :has\(> \.flow-stands:is\([^)]*\)\)\):not\(\[data-room\], \[data-wide\], \[data-column\]\) \{[^}]*grid-template: [^}]* \/ 400px minmax\(0, 1fr\); column-gap: 56px; padding-inline: 16px; \}/);
  /* and so does all that comes after it, the score the other way round, because its number is what the page is about */
  const res = strip(readFileSync(path.join(ROOT, "app/look/result.css"), "utf8"));
  const after = String.raw`> \.flow:is\(\[data-results\], \[data-streak-moment\]\):not\(\[data-wide\]\)`;
  expect(res).toMatch(new RegExp(`@media \\(min-width: 900px\\) \\{[^@]*${after} \\{ --wide: 592px; \\}`));
  expect(res).toMatch(new RegExp(`@media \\(min-width: 1080px\\) \\{[^@]*${after} \\{ --wide: var\\(--room\\); --app: var\\(--room\\); \\}`));
  expect(res).toMatch(/:has\(> \.days-booth\)\) \{ --gutter: 0px; --key: 174px; display: grid; grid-template: minmax\(0, 1fr\) var\(--key\) \/ 400px minmax\(0, 1fr\); column-gap: 56px; padding: 0 16px; \}/);
  expect(res).toMatch(/:has\(> \.score:not\(\.round, \[data-kind="none"\], \[data-plain\]\)\) \{ grid-template-columns: minmax\(0, 1fr\) 400px; \}/);
});
/* On the way home the topic was cut at the rail's line, "eadline you", and the record hung out of the side of its booth both ways (31 Dec). scripts/check-computer.mjs `across` measures it. */
it("on a computer nothing is cut at the rail while one page turns into another, and what is in the booth goes over with it", () => {
  const today = strip(readFileSync(path.join(ROOT, "app/look/today.css"), "utf8"));
  const desk = /@media \(min-width: 900px\) \{\s*:root \{ --nav-h[\s\S]*?\n\}/.exec(css)![0];
  expect(desk).toContain(":is(.flow, [data-page]):has(> .last-page), [data-page]:has(> .last-page) > .flow { overflow: visible clip; }");
  expect(desk).toContain(".swipe-root:has(.last-page) { overflow: visible; }");
  /* the rail goes, so a page that is in the middle of what it leaves goes over by half of it */
  expect(today).toContain(':root[data-crossing="in"] .last-page > .today { animation: goes-over var(--move-ms) var(--move) forwards !important; }');
  for (const over of ["goes-over { to", "comes-over { from", "comes-along { to"]) expect(today).toMatch(new RegExp(`@keyframes ${over} \\{ translate: calc\\(var\\(--rail\\) / -?2\\); \\} \\}`));
});

/* Not now, pressed twice at the speed of a thumb, came home and opened the tab under it (24 Dec). */
it("the second half of a double tap is never a press on the page that came", () => {
  const rule = readFileSync(path.join(ROOT, "components/press/second-tap.ts"), "utf8");
  /* a keyboard's click has no detail */
  expect(rule).toMatch(/e\.detail > 0 && isSecond\(last, before, came\.current, rose\.current, least\)/);
  const tap = (at: number, x = 200, y = 700) => ({ x, y, at });
  expect(isSecond(tap(200), tap(0), 60), "as quick as a thumb").toBe(true);
  /* What cannot be taken back is held to longer (31 Dec): the question's red key came up under the finger that had asked it, and a slow double press threw a recording away */
  expect(isSecond(tap(480), tap(0), 60, 60, RED_MS), "the red key of a question that has just come").toBe(true);
  expect(isSecond(tap(480), tap(0), 60), "which any other key would have taken").toBe(false);
  expect(isSecond(tap(1100), tap(0), 60, 60, RED_MS), "read, and meant").toBe(false);
  expect(code("components/press/Key.tsx")).toMatch(/useSecondTap\(true, !disabled, danger \|\| tone === "bad" \? RED_MS : undefined\)/);
  expect(isSecond(tap(900), tap(0), 800), "pressed for again, just as a slow page came").toBe(true);
  expect(isSecond(tap(900), tap(0), 300), "there long enough to be seen").toBe(false);
  expect(isSecond(tap(200, 200, 300), tap(0), 60), "somebody quick, on something else").toBe(false);
  expect(isSecond(tap(200), tap(0), -900), "there all along").toBe(false);
  expect(isSecond(tap(5000), tap(0), 4900), "a swipe there, long after").toBe(false);
  expect(isSecond(tap(100), { x: 0, y: 0, at: -Infinity }, 60), "the first of a visit").toBe(false);
  /* Continue, twice in a hurry, went clean past the advice (25 Dec): its key was on the page at 200 and came up at 580 */
  expect(isSecond(tap(650), tap(0), 200, 580), "a key that has only just come up").toBe(true);
  expect(isSecond(tap(650), tap(400), 200, 580), "the third of three, the second of them on it while it was down").toBe(true);
  expect(isSecond(tap(960), tap(0), 200, 580), "up long enough to be seen").toBe(false);
  expect(isSecond(tap(650, 200, 300), tap(0), 200, 580), "somebody quick, on something else").toBe(false);
  expect(isSecond(tap(4100), tap(3900), 200, 4000), "down until they had done something, and pressed as it comes up").toBe(false);
  expect(code("components/press/PressRoot.tsx")).toMatch(/watchTaps\(\)/);
  for (const f of ["components/press/Key.tsx", "components/press/PictureKey.tsx", "components/auth/Way.tsx", "components/Nav.tsx", "components/home/Row.tsx", "components/settings/Rows.tsx", "components/log/LogRow.tsx"]) {
    const src = code(f), name = src.match(/const (\w+) = useSecondTap\(/)?.[1];
    expect(name, f).toBeTruthy();
    expect(src, f).toMatch(new RegExp(`\\b${name}\\(e\\)`));
  }
  expect(code("components/Nav.tsx")).toMatch(/useSecondTap\(!hidden\)/);
});

/* "Back to Today", pressed twice on the page that is not there, opened the week's boss: a link with no rule of its own, and only on a real build, where the page is there before the thumb has come up (1 Jan). */
it("and nothing at all on a page that has only just come, whether or not it has a rule of its own", async () => {
  vi.resetModules();
  let hear = (_: unknown) => {};
  vi.stubGlobal("window", { addEventListener: (_: string, on: (e: unknown) => void) => { hear = on; }, removeEventListener: () => {} });
  const now = vi.spyOn(performance, "now");
  const { pageCame, watchTaps } = await import("@/components/press/second-tap");
  watchTaps();
  /* is it kept from whatever is under it */
  const kept = (at: number, { y = 700, on = "page", detail = 1 } = {}) => {
    now.mockReturnValue(at);
    const e = { detail, clientX: 200, clientY: y, target: { closest: () => (on === "page" ? {} : null) }, preventDefault: vi.fn(), stopImmediatePropagation: vi.fn() };
    hear(e);
    return e.preventDefault.mock.calls.length === 1 && e.stopImmediatePropagation.mock.calls.length === 1;
  };
  expect(kept(1000), "the press that brings the page").toBe(false);
  now.mockReturnValue(1100); pageCame();
  expect(kept(1180), "the second half of it").toBe(true);
  expect(kept(1260), "and the third").toBe(true);
  expect(kept(1280, { detail: 0 }), "a keyboard").toBe(false);
  expect(kept(1300, { on: "tabs" }), "a tab, which was there all along").toBe(false);
  now.mockReturnValue(5000); pageCame();
  expect(kept(5100), "the first for a long time").toBe(false);
  now.mockReturnValue(5150); pageCame();
  expect(kept(5250, { y: 300 }), "somebody quick, on something else").toBe(false);
  now.mockReturnValue(9000); kept(9000); now.mockReturnValue(9100); pageCame();
  expect(kept(9500), "there long enough to be seen").toBe(false);
  now.mockRestore(); vi.unstubAllGlobals();
  expect(readFileSync(path.join(ROOT, "components/PageTransition.tsx"), "utf8")).toMatch(/page\.current = el;\s*pageCame\(\);/);
});

/* On an iPad and on a laptop a line, his office and what is earned stopped at the sides of a column, in the middle of a white page: "a phone left lying there" (the review of 31 Dec). */
it("what runs off the sides of a phone runs off the sides of the window on anything wider", () => {
  const look = (file: string) => strip(readFileSync(path.join(ROOT, file), "utf8"));
  /* the rule under a page's bar and over its foot, what he stands on, and the one under what scrolls */
  expect(css).toMatch(/@media \(min-width: 481px\) and \(max-width: 899\.98px\) \{\s*body > div:has\(> \.swipe-root\) \{ max-width: none; \}/);
  expect(css).toMatch(/@media \(min-width: 481px\) \{\s*\.screen-bar\[data-edge\], \[data-footer-shelf\] \{ border-color: transparent !important; \}/);
  expect(css).toMatch(/\.flow-stands:has\(> \.flow-stands-words\[data-under\]\)::before \{[^}]*margin: -1px calc\(50% - 50vw\) 0;/);
  expect(look("app/look/say.css")).toMatch(/\.say-foot\[data-under\]::before \{ left: -100vw; right: -100vw; \}/);
  /* the pen game's office, which is drawn as far as that only where there is somewhere to see it from */
  expect(look("app/look/say.css")).toMatch(/@media \(min-width: 481px\) \{\s*\.flow\.room \{ overflow: visible clip; \}[^@]*\.room:not\(\[data-stage="door"\]\) \.room-window \{ left: calc\(50% - 50vw\); right: calc\(50% - 50vw\); \}/);
  expect(look("components/room/art/room.module.css")).toMatch(/\.wide \{\s*display: none;\s*\}\s*@media \(min-width: 481px\) \{\s*\.wide \{\s*display: inline;/);
  /* and a shelf that goes on past the edge of a phone turns where there is none */
  expect(look("app/look/you.css")).toMatch(/@media \(min-width: 481px\) \{\s*\.you-shelf \{ flex-wrap: wrap;/);
});

/* The column was 430, the biggest iPhone there was. A Pro Max is 440 now, and had a strip of page down each side of it. */
it("the app is as wide as the phone it is on, and a phone's column on anything wider", () => {
  expect(css).toMatch(/--app: 100vw;/);
  expect(css).toMatch(/@media \(min-width: 481px\) \{\s*:root \{ --app: 430px; \}/);
  expect(SCREENS.filter((f) => /max-w-\[430px\]/.test(code(f))), "nobody writes the old width again").toEqual([]);
});

describe("everything else is flat", () => {
  it("no sheet casts a soft shadow, frosts or blurs", () => {
    const soft: string[] = [];
    for (const f of SHEETS) {
      const s = strip(readFileSync(path.join(ROOT, f), "utf8"));
      for (const m of s.matchAll(/box-shadow:\s*([^;}]+)/g)) for (const part of m[1].split(/,(?![^(]*\))/)) {
        /* x, y, blur, spread, whatever the colour is written as */
        const [, , blur] = part.replace(/calc\([^()]*(?:\([^()]*\)[^()]*)*\)/g, "0").replace(/(rgba?|color-mix|oklab|var)\([^()]*(?:\([^()]*\)[^()]*)*\)/g, "").trim().split(/\s+/).filter((t) => /^-?[\d.]+(px|em|rem)?$/.test(t));
        if (blur && parseFloat(blur) > 0) soft.push(`${f}: ${m[0]}`);
      }
      for (const m of s.matchAll(/backdrop-filter:\s*(?!none)[^;}]+/g)) soft.push(`${f}: ${m[0]}`);
    }
    expect(soft).toEqual([]);
  });
  it("no screen asks a utility for one either", () => {
    const soft = SCREENS.flatMap((f) => [...code(f).matchAll(/(?<![\w-])(shadow-(?:2xs|xs|sm|md|lg|xl|2xl)|drop-shadow(?:-[a-z]+)?|backdrop-blur(?:-[a-z0-9]+)?|bg-gradient-[a-z-]+|bg-linear-[a-z0-9-]+|elev-[1-3])(?![\w-])/g)].map((m) => `${f}: ${m[1]}`));
    expect(soft).toEqual([]);
  });
});

describe("a sentence", () => {
  /* these three had been centred, over a key as wide as the page */
  it("starts on the left edge: his note, the interview's word about privacy, and Say it better with nothing to try", () => {
    for (const file of ["components/press/Walk.tsx", "components/room/Room.tsx"]) expect(readFileSync(path.join(ROOT, file), "utf8"), file).not.toMatch(/text-center|textAlign/);
    for (const rule of [".walk-note {", ".way-note {"]) expect(blockOf(rule), rule).not.toContain("text-align");
  });
});

/* ---------------------------------------------------------------- the strip */
/* His notes had no bar, and ran up under the phone's clock as they were read. */
describe("a flow's bar", () => {
  /* Over the boss's reading it was a full orange voice, emptying, before anybody had said a word: the app's own mark, meaning the opposite. */
  it("has a voice in its line only where somebody has spoken or is about to have: time to read in is dots", () => {
    expect(renderToStaticMarkup(createElement(FlowBar, { onBack: () => {}, progress: 0.5 })).match(/--h:0;/g)?.length ?? 0).toBeLessThan(24);
    expect(readFileSync("app/boss/page.tsx", "utf8")).toMatch(/<Line className="walk-line flex-1" [^>]*bars=\{\[\]\} [^>]*label="Reading time left" \/>/);
  });

  it("draws its rule once something has gone under it, and nothing moves when it comes", () => {
    const bar = renderToStaticMarkup(createElement(FlowBar, { onClose: () => {} }));
    expect(bar).toMatch(/border-bottom:2px solid transparent;margin-bottom:-2px/);
    expect(bar).not.toContain("data-under");
    expect(code("components/press/Flow.tsx")).toMatch(/const look = \(\) => setUnder\(body\.scrollTop > 0\);/);
  });
  it("is not over what is already decided: a verdict is a page of a result, and what is on it draws its own rule once something has gone under the top of it", () => {
    expect(code("components/hostile/Verdict.tsx")).not.toMatch(/<FlowBar/);
    expect(code("components/hostile/Rows.tsx")).toMatch(/className="flow-stands-words" data-over=\{out\.over/);
  });
});

describe("the strip that says something happened", () => {
  const rule = (selector: string) => css.match(new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{([^}]*)\\}`))?.[1] ?? "";
  it("is the tab bar grown a floor: as wide, square, one rule, and out from behind it", () => {
    expect(rule(".toast-dock")).toMatch(/bottom: calc\(var\(--nav-h\) \+ var\(--safe-b\)\);.*max-width: var\(--app\)/);
    expect(rule(".toast-dock")).not.toMatch(/padding/);
    expect(rule(".toast")).toMatch(/border-width: 1px 0 0;/);
    expect(rule(".toast")).not.toMatch(/radius|shadow/);
    const [under, tabs] = [Number(rule(".toast-dock").match(/z-index: (\d+)/)?.[1]), Number(readFileSync(path.join(ROOT, "components/Nav.tsx"), "utf8").match(/tabs fixed bottom-0[^"`]*z-(\d+)/)?.[1])];
    expect(under).toBeLessThan(tabs);
  });
  /* 25 Dec: two of them stood one over the other, a score somebody had waited hours for was a caption, and Undo had gone before a slow thumb got to it. */
  it("is one at a time, comes down with a finger, and leaves room under the page for one that stays", () => {
    expect(code("components/ui/Strip.tsx")).toMatch(/joinLine\(setMine/);
    for (const f of ["components/OfflineNote.tsx", "components/OutboxRetry.tsx", "components/DeleteOwed.tsx", "components/ui/Toast.tsx"]) expect(code(f), f).toMatch(/<Strip\b/);
    expect(code("components/ui/Toast.tsx")).toMatch(/<Strip now stays look="undo"/);
    expect(rule(".toast-dock[data-strip] > .toast")).toMatch(/touch-action: none;/);
    expect(rule(":root:has(.toast[data-stays])")).toMatch(/--nav-clear: /);
  });
  it("is the same thing at the top edge, the other way up", () => {
    expect(rule('.toast-dock[data-at="top"]')).toMatch(/--behind: -101%; top: 0;/);
    expect(rule('.toast-dock[data-at="top"] > .toast')).toMatch(/border-width: 0 0 1px;/);
    expect(rule('.toast-dock[data-at="top"] > .toast')).not.toMatch(/animation|radius/);
  });
});

/* --------------------------------------------------------- the one button */
const html = (el: ReturnType<typeof createElement>) => renderToStaticMarkup(el);
describe("the key", () => {
  it("is orange unless it says otherwise, and says what it is", () => {
    expect(html(createElement(Key, null, "Continue"))).toMatch(/^<button type="button" class="key " data-tone="go">Continue/);
    expect(html(createElement(Key, { tone: "plain", size: "s", danger: true }, "Leave"))).toMatch(/data-tone="plain" data-size="s" data-danger=""/);
  });
  it("in words only is one colour, wherever it stands", () => {
    /* it was orange in the Shop, grey in the recorder and red on a Leave that lost nothing. A place that has a reason says it: `danger` for something that goes, royal for the door to Premium. */
    const own = SCREENS.filter((f) => code(f).split("\n").some((line) => /tone=(?:"quiet"|\{[^}]*"quiet")/.test(line) && /"--on"/.test(line)));
    expect(own, "the slot under Record takes one from whoever uses it").toEqual(["components/rep/Minute.tsx"]);
    const given = SCREENS.flatMap((f) => [...code(f).matchAll(/<UnderKey[^>]*?\son=("[^"]*"|\{[^}]*\})/g)].map((m) => m[1]));
    expect(given.filter((c) => c !== '"var(--royal-ink)"')).toEqual([]);
  });
  /* Continue went grey under the finger that had just pressed it, on every screen of the results and the first run. Grey is what cannot be pressed yet. */
  it("that was just pressed stays down in its own colour until what comes next is there", () => {
    expect(css).toMatch(/\.key\[data-tone="go"\]\[data-held\] \{ --face: var\(--go\); --on: #fff; \}/);
    expect(readFileSync("components/press/Flow.tsx", "utf8")).toMatch(/disabled=\{!up \|\| spent\} wants=\{up \? undefined : wants\} data-held=\{spent \? "" : undefined\}/);
    expect(readFileSync("components/press/Walk.tsx", "utf8")).toMatch(/data-held=\{spent === "on" \|\| \(rises && answered && !settled && !spent\) \? "" : undefined\}/);
  });

  it("that cannot be pressed keeps the keyboard's place: it is never disabled in the browser's sense", () => {
    const off = html(createElement(Key, { disabled: true }, "Continue"));
    expect(off).toContain('aria-disabled="true"');
    expect(off).not.toMatch(/ disabled(=|>)/);
  });
  /* "The card is the only thing on the page that does not answer." (25 Dec) What it does under a finger is scripts/check-press.mjs. */
  it("that cannot be pressed yet says no when it is, and so does whatever else is shut", () => {
    const no = / data-no=""/, why = / data-why=""/;
    for (const key of [createElement(Key, { disabled: true, wants: "Pick one" }, "Continue"), createElement(Key, { disabled: true }, "One moment"), createElement(PictureKey, { title: "Speed rush", line: "Opens on Sunday", shut: true, cover: "#1E2A52" })]) for (const has of [no, why]) expect(html(key)).toMatch(has);
    /* one that was just pressed, or is at work, or can be pressed, has nothing to say no to */
    for (const key of [createElement(Key, { disabled: true, "data-held": "" } as object, "Continue"), createElement(Key, { busy: true }, "Save"), createElement(Key, null, "Save"), createElement(PictureKey, { title: "Speed rush", line: "Finish before time runs out", cover: "#1E2A52" })]) expect(html(key)).not.toMatch(no);
    expect(html(createElement(Choices, { label: "x", value: [], onPick: () => {}, options: [{ id: "a", label: "a", note: "Opens tomorrow", off: true }, { id: "b", label: "b", note: "b" }] })).match(/data-(no|why)=""/g)).toEqual(['data-no=""', 'data-why=""']);
    expect(css).toMatch(/\[data-says-no\] \[data-why\], \[data-says-no\]\[data-why\] \{ color: var\(--ink\) !important; transition: none; \}/);
  });
  it("that is working is down, has three dots, and still says its word", () => {
    const busy = html(createElement(Key, { busy: true }, "Save"));
    expect(busy).toContain('aria-busy="true"');
    expect(busy.match(/<i aria-hidden="true"><\/i>/g)).toHaveLength(3);
    expect(busy).toContain('<span class="sr-only">Save</span>');
  });
  it("that opens a page is a real link, inside the app and out of it", () => {
    expect(html(createElement(KeyLink, { href: "/games", children: "Games" }))).toMatch(/^<a class="key " data-tone="go" href="\/games">Games<span class="coming" aria-hidden="true"><i><\/i><i><\/i><i><\/i><\/span><\/a>$/);
    /* out of it: another kind of address, the app's own on an iPhone among them */
    for (const href of ["mailto:someone@example.com", "com.speakethos.app://"]) expect(html(createElement(KeyLink, { href, children: "Go" }))).toBe(`<a href="${href}" class="key " data-tone="go">Go</a>`);
  });
  it("that opens a page stays down until the page is there: it says so while it is on its way (Coming.tsx), and the press asks", () => {
    const read = (f: string) => readFileSync(path.join(ROOT, f), "utf8");
    expect(read("components/press/Coming.tsx")).toMatch(/useLinkStatus\(\)[^]*setAttribute\("data-coming", ""\)/);
    expect(read("components/press/engine.ts")).toMatch(/hasAttribute\("data-coming"\)/);
    for (const f of ["components/press/PictureKey.tsx", "components/settings/Rows.tsx", "components/log/LogRow.tsx", "components/lessons/OneLesson.tsx"]) expect(read(f), f).toContain("<Coming />");
  });
  it("goes down by exactly its own lip, and takes no time to", () => {
    expect(css).toMatch(/\.key\[data-down\] \{ opacity: 1; transform: translateY\(var\(--depth\)\); box-shadow: 0 0 0 var\(--lip\); transition: none; \}/);
    expect(css).toMatch(/--let-go-ms: 67ms/);
    /* down, busy and not ready are one height */
    for (const s of [".key:disabled", '.key[aria-busy="true"]']) expect(blockOf(s)).toMatch(/transform: translateY\(var\(--depth\)\)/);
  });
});
