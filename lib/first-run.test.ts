import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Landing } from "@/app/welcome/Landing";
import { Choices } from "@/components/press/Choices";
import { TermsLine } from "@/components/TermsLine";
import { MAX_PAINS } from "./answers";

/*
 * What the first run may never do, read from its own file. The walk itself, in a
 * browser, is scripts/check-onboarding.mjs.
 */
const src = readFileSync(path.join(__dirname, "../app/welcome/FirstRun.tsx"), "utf8");
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push() {}, replace() {}, back() {}, prefetch() {} }), usePathname: () => "/about" }));
const screen = (id: string) => { const at = src.indexOf(`case "${id}": return`); const end = src.indexOf("\n      case ", at + 10); return src.slice(at, end < 0 ? undefined : end); };

describe("the age", () => {
  it("has no way past it: the key waits for an answer, and there is no other key", () => {
    expect(screen("age")).toContain("ready: young || answers.ageBand !== null,");
    expect(screen("age")).not.toMatch(/other|skip|cta/i);
  });
  it("Under 16 is remembered first, and then nothing they had said is kept", () => {
    expect(src).toMatch(/if \(id === "age" && young\) \{[^}]*?markUnderAge\(\);\s*forgetWalk\(\);\s*forgetDaily\(\);/);
    /* and the stop has no way back into it */
    expect(src).toMatch(/if \(stopped\) \{[\s\S]{0,200}last: true/);
    expect(src).toMatch(/if \(!awake \|\| away \|\| stopped\) return;\s*const onPop/);
  });
  it("is never taken from an address, whatever the address says", () => {
    expect(src).toContain("takeWalkElsewhere(search);");
    expect(src).not.toMatch(/takeWalkFromLink/);
  });
});

describe("the reminder", () => {
  it("has a way past it on the web, and none in the iPhone app: the next thing there is the phone's own question (5.1.1(iv))", () => {
    expect(screen("remind")).toMatch(/last: phone\.app, other: phone\.app \? undefined : \{ label: "Not now"/);
  });
});

describe("while he picks", () => {
  it("is shorter with less motion, where the wheel stands still: long enough to read what he says, and no longer", () => {
    const [, calm, moving] = /ms: still\(\) \? (\d+) : (\d+), show: <Wheel/.exec(screen("building"))!.map(Number);
    expect(calm).toBeGreaterThanOrEqual(1000);
    expect(calm).toBeLessThanOrEqual(1500);
    expect(moving).toBeGreaterThanOrEqual(calm * 2);
  });
});

describe("going back", () => {
  it("is the other way about: it comes from the left and leaves to the right", () => {
    const css = readFileSync(path.resolve(__dirname, "../app/globals.css"), "utf8");
    const to = (name: string) => Number(new RegExp(`@keyframes ${name} \\{ (?:from|to) \\{ transform: translateX\\((-?\\d+)px\\)`).exec(css)![1]);
    for (const [on, back] of [["slide-in", "slide-back"], ["slide-out", "slide-out-back"]]) expect(to(back), back).toBe(-to(on));
    expect(css).toContain('.slide[data-way="-1"] { animation-name: slide-back; }');
    expect(css).toContain('.slide[data-way="-1"][data-out] { animation-name: slide-out-back; }');
  });
  it("to the landing finds it as it was left, and its sentence is not said again", () => {
    expect(src).toContain("been={awake && way !== 1}");
    expect(renderToStaticMarkup(createElement(Landing, { been: true }))).toContain("data-sudden");
    expect(renderToStaticMarkup(createElement(Landing, {}))).not.toContain("data-sudden");
  });
});

describe("before the recorder", () => {
  it("says who hears it, and what they can do about it, on the last screen, a sentence a line", () => {
    for (const line of ["A machine scores it, not a person.", "You can delete it.", "Your {phone.word} will ask to use the mic."]) expect(screen("ready"), line).toContain(`<p>${line}</p>`);
  });
  it("says what they agree to by recording, where they are about to, and reading it does not leave the walk", () => {
    const read = (el: string) => el.replace(/<[^>]*>/g, "");
    expect(screen("ready")).toContain('<TermsLine doing="recording" />');
    const here = renderToStaticMarkup(createElement(TermsLine, { doing: "recording" }));
    expect(read(here)).toBe("By recording, you agree to the Terms and Privacy Policy.");
    expect(here).toMatch(/<a href="\/terms" target="_blank" rel="noopener"[^>]*>Terms</);
    expect(here).toMatch(/<a href="\/privacy" target="_blank" rel="noopener"[^>]*>Privacy Policy</);
    /* and under every account ask, which comes back to where it was (lib/legal-href.ts) */
    const ask = renderToStaticMarkup(createElement(TermsLine, { termsHref: "/terms?from=signup", privacyHref: "/privacy?from=signup" }));
    expect(read(ask)).toBe("By creating an account, you agree to the Terms and Privacy Policy.");
    expect(ask).not.toContain("_blank");
    for (const f of ["../components/AuthForm.tsx", "../components/account/KeepIt.tsx"]) expect(readFileSync(path.join(__dirname, f), "utf8"), f).toContain("<TermsLine ");
  });
  it("is finished before the last screen's key can be pressed, so the gate lets them through it", () => {
    expect(src).toMatch(/id !== "ready" \|\| stopped \|\| away\) return;\s*writeOnboarding\(\{ done: true \}\);/);
  });
  it("stands him on the minute they are about to speak, asked of the recorder’s own parts for the page it is about to open", () => {
    expect(screen("ready")).toMatch(/pose: "mic", then: stands \? "listen" : undefined, stands,/);
    expect(src).toMatch(/<Laid\.out key=\{asked\} href=\{recorder\} note=\{screen\(\)\.note\}/);
    /* the door does not wait for them: they come while the questions are answered, and never in the page's own script */
    expect(src).toMatch(/import type \{ Stands, Unsaid \} from "@\/components\/rep\/Unsaid";/);
    expect(src).toMatch(/if \(!questions \|\| laid\) return;[\s\S]{0,60}void import\("@\/components\/rep\/Unsaid"\)/);
  });
  it("stays as it is until the recorder is there, and only says something when that takes its time", () => {
    expect(src).toContain('case "ready": return opening && !(stands && opening.tries === 1 && opening.at === "going") ? {');
    expect(screen("ready")).toContain("held: !!opening,");
  });
  it("hands the sound back before anything records", () => {
    expect(src).toMatch(/setAudioSession\("auto"\);\s*closeIntroSound\(\);/);
  });
});

describe("what they notice", () => {
  it("is up to three: the rest go down, and say so to somebody who cannot see them", () => {
    expect(MAX_PAINS).toBe(3);
    const html = renderToStaticMarkup(createElement(Choices, { multi: true, label: "x", value: ["a"], onPick: () => {}, options: [{ id: "a", label: "A" }, { id: "b", label: "B", off: true }] }));
    expect(html).toMatch(/aria-checked="true"[^>]*>/);
    expect(html.match(/aria-disabled="true"/g)).toHaveLength(1);
    expect(screen("pains")).toContain("off: full && !answers.pains.includes(p.id)");
  });
});

describe("the landing", () => {
  const html = renderToStaticMarkup(createElement(Landing, {}));
  it("says its sentence once to a screen reader, and what Ethos is", () => {
    expect(html).toMatch(/<h1[^>]*aria-label="Um, so I, like, just wanted to um, say"/);
    expect(html.match(/<span aria-hidden="true" class="row">/g)).toHaveLength(4);
    expect(html).toContain("Speaking practice that counts your ums.");
  });
  it("counts every um in it, in order", () => {
    expect([...html.matchAll(/<mark[^>]*><em>([^<]+)<\/em><b[^>]*>(\d)<\/b><\/mark>/g)].map((m) => [m[1], m[2]])).toEqual([["Um,", "1"], ["like,", "2"], ["um,", "3"]]);
  });
  const css = readFileSync(path.resolve(__dirname, "../app/globals.css"), "utf8");
  const rule = (sel: string) => { const i = css.indexOf(`${sel} {`); return i < 0 ? "" : css.slice(i, css.indexOf("}", i)); };
  it("he counts them too: his counter goes to each number on the beat it lands over its word", () => {
    const places = [...html.matchAll(/<mark style="--i:(\d+)">/g)].map((m) => m[1]);
    expect(places).toHaveLength(3);
    expect([...html.matchAll(/<g class="d-tally" style="--i:(\d+)">.*?<text[^>]*>(\d)<\/text><\/g>/g)].map((m) => [m[1], m[2]])).toEqual(places.map((p, n) => [p, String(n + 1)]));
    expect(html).toContain(places.map((p, n) => `--n${n + 1}:${p}`).join(";"));
    /* one sum for all of it: the number on the word, the one in his window, his thumb and his nod */
    const beat = /animation-delay: (calc\(var\(--i\)[^;]+\));/.exec(rule(".pitch mark > b"))![1];
    for (const n of [1, 2, 3]) expect(rule(".demos[data-tally]")).toContain(`--c${n}: ${beat.replace("--i", `--n${n}`)};`);
    for (const part of [".d-tally", ".d-tally > text"]) expect(rule(`.demos[data-tally] ${part}`)).toContain(beat);
    for (const part of [".d-plunge", ".d-head"]) expect(rule(`.demos[data-tally] ${part}`).match(/var\(--c[123]\)/g)).toEqual(["var(--c1)", "var(--c2)", "var(--c3)"]);
    /* and what Ethos is lands with the last of them, in ink */
    expect(rule(".opening-what")).toMatch(new RegExp(`color: var\\(--ink\\);.*calc\\(${places[2]} \\* 118ms`));
  });
  it("and it ends as it stands with less motion: 3 in his window, on top of the rest, and his eyes on you", () => {
    for (const part of ["", " .d-tally", " .d-tally > text", " .d-plunge", " .d-head", " .d-gaze"]) expect(rule(`.demos[data-tally]${part}`), part).not.toMatch(/\b(both|forwards)\b/);
    expect(rule(".demos[data-tally] .d-gaze")).toMatch(/transform: translate\(-7px, -2px\)/);
    const drawn = [...html.matchAll(/<text[^>]*>(\d)<\/text>/g)].map((m) => m[1]);
    expect(drawn).toEqual(["0", "1", "2", "3"]);
  });
  it("is About's opening too, part for part", async () => {
    /* but for the names its clip paths are given, which are each drawing's own */
    const opening = (h: string) => /<section class="opening"[\s\S]*?<\/section>/.exec(h)![0].replace(/(id="|url\(#)[^")]+/g, "$1");
    expect(opening(renderToStaticMarkup(createElement((await import("@/app/(marketing)/about/page")).default)))).toBe(opening(html));
  });
});
