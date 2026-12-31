import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Landing } from "@/app/welcome/Landing";
import { Choices } from "@/components/press/Choices";
import { TermsLine } from "@/components/TermsLine";
import { Posters } from "@/app/welcome/Posters";
import { AGE_STOP } from "./age-gate";
import { AI_CONSENT_COPY } from "./ai-consent";
import { MAX_PAINS } from "./answers";
import { startsFor } from "./welcome-steps";

/*
 * What the first run may never do, read from its own file. The walk itself, in a
 * browser, is scripts/check-onboarding.mjs.
 */
const src = readFileSync(path.join(__dirname, "../app/welcome/FirstRun.tsx"), "utf8");
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push() {}, replace() {}, back() {}, prefetch() {} }), usePathname: () => "/about" }));
const screen = (id: string) => { const at = src.indexOf(`case "${id}": return`); const end = src.indexOf("\n      case ", at + 10); return src.slice(at, end < 0 ? undefined : end); };

describe("the age", () => {
  it("has no way past it: the key waits for an answer, and there is no other key", () => {
    /* a question is ready when he has something to say to its answer, and never before */
    expect(src).toMatch(/const q = [\s\S]{0,260}ready: reply !== null, wants: "Pick one", whole: id !== "goal", \.\.\.step/);
    expect(screen("age")).toContain("young ? FLOOR_REPLY : answers.ageBand ? AGE_REPLY : null");
    expect(screen("age")).not.toMatch(/\b(other|skip|ready)\b/i);
  });
  it("Under 16 is remembered first, and then nothing they had said is kept", () => {
    expect(src).toMatch(/if \(id === "age" && young\) \{[^}]*?markUnderAge\(\);\s*forgetWalk\(\);\s*forgetDaily\(\);/);
    /* and the stop has no way back into it */
    expect(src).toContain("if (stopped) return <Shut />;");
    expect(src).toMatch(/if \(!awake \|\| away \|\| stopped\) return;\s*const onPop/);
  });
  it("is never taken from an address, whatever the address says", () => {
    expect(src).toContain("takeWalkElsewhere(search);");
    expect(src).not.toMatch(/takeWalkFromLink/);
  });
});

describe("the page for a phone that has said it is under 16", () => {
  const shut = readFileSync(path.join(__dirname, "../components/auth/Shut.tsx"), "utf8"), form = readFileSync(path.join(__dirname, "../components/AuthForm.tsx"), "utf8");
  it("is one page, in the walk and where an account is made", () => {
    expect(form).toContain("return <Shut onBack={leave} />;");
    expect(form).not.toMatch(/AGE_STOP/);
  });
  it("says who can help somebody who pressed the wrong one, and never sends anybody to what Ethos is", () => {
    expect(AGE_STOP).toEqual({ title: "Ethos is for 16 and up", line: "Come back\u00a0when you’re\u00a016.", slip: "Pressed the wrong one? Write to", write: "hello@speakethos.com", action: "Write to me" });
    expect(shut).toContain("href: `mailto:${AGE_STOP.write}`");
    expect(shut).not.toMatch(/\/about|tone="go"/);
    /* a key that goes out of the app is the plain one */
    expect(readFileSync(path.join(__dirname, "../components/press/Walk.tsx"), "utf8")).toContain('<KeyLink tone="plain" href={shown.href}>');
  });
});

describe("the reminder", () => {
  it("is asked for in the iPhone app alone, and nothing of ours with a way out stands in front of the phone's own question (5.1.1(iv))", () => {
    expect(screen("remind")).toMatch(/last: true \}/);
    expect(screen("remind")).not.toMatch(/other|Not now/);
  });
});

describe("how long a day", () => {
  it("opens on one minute, with what it comes to and the key up, and going on from there is saying so", () => {
    expect(screen("daily")).toContain("minutes={daily ?? DAILY_DEFAULT}");
    expect(screen("daily")).toContain("ready: true, wants: undefined, cta: aDay(daily ?? DAILY_DEFAULT)");
    expect(src).toContain('if (id === "daily" && !daily) { setDaily(DAILY_DEFAULT); saveDaily(DAILY_DEFAULT); }');
  });
});

describe("the yes to the two services", () => {
  it("is asked as they press on to talk, so before there is anything to send, and either answer goes on", () => {
    expect(src).toMatch(/if \(id === "start"\) \{[\s\S]{0,220}return void beforeTheyTalk\(\)\.then\(\(\) => \{[\s\S]{0,420}router\.push\(recorder\);/);
    expect(src).toMatch(/if \(await m\.askAiConsent\("first"\)\) \{/);
    expect(src).toContain('<AiConsentGate place="first" />');
    /* no answer in time about whether it is owed is not waited for: after Stop it is asked, as it always was */
    expect(src).toMatch(/Promise\.race\(\[owed\.current, new Promise<boolean>/);
  });
  it("is on the guest their recording will be, or they would be asked it a second time", () => {
    expect(src).toMatch(/db\.ensureSession\(\)\)\.then\(async \(made\) => \{ if \(made && !\(await m\.aiConsentHere\(\)\)\) await m\.agreeAiConsent\(\); \}\)/);
  });
  it("is not carried by the page that everybody sees first", () => {
    expect(src).not.toMatch(/^import (?!type)[^\n]*(?:ai-consent|AiConsentGate|supabase-browser)/m);
  });
});

describe("going back", () => {
  it("is the other way about, from one question to the next too: what comes and what goes both turn on which way they went", () => {
    const css = readFileSync(path.resolve(__dirname, "../app/globals.css"), "utf8");
    const far = (name: string) => Number(new RegExp(`@keyframes ${name} \\{.*?translateX\\(calc\\(var\\(--way, 1\\) \\* (-?\\d+)px\\)\\)`).exec(css)![1]);
    expect(far("scene-in")).toBeGreaterThan(0);
    expect(far("scene-out")).toBeLessThan(0);
    expect(readFileSync(path.join(__dirname, "../components/press/Walk.tsx"), "utf8")).toContain('"--way": out?.way ?? way.current');
  });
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
  const gate = readFileSync(path.join(__dirname, "../components/AiConsentGate.tsx"), "utf8");
  it("says what the first one costs and what the phone will ask on the last page, before there is an answer on it, and nothing more: it is where somebody is most nervous", () => {
    for (const line of ["{FREE_ONE}", "will ask to use the mic."]) expect(screen("start"), line).toContain(line);
    expect(screen("start")).not.toMatch(/start && <p|start \? <p/);
    expect(screen("start")).not.toMatch(/A machine scores it|TermsLine/);
  });
  it("says who hears it, what they can do about it and what they agree to by recording on the sheet that every guest passes, before the first one or before it is sent; and reading it does not leave the walk", () => {
    const read = (el: string) => el.replace(/<[^>]*>/g, "");
    expect(AI_CONSENT_COPY.machine).toBe("A machine scores it, not a person. You can delete it.");
    expect(gate).toContain('const terms = where === "first" || (where === "recorder" && phoneUser()?.is_anonymous !== false);');
    expect(gate).toMatch(/\{terms \? \(\s*<div className="ask-terms">\s*<p>\{AI_CONSENT_COPY\.first\} \{AI_CONSENT_COPY\.close\}<\/p>\s*<p>\{AI_CONSENT_COPY\.machine\}<\/p>\s*<TermsLine doing="recording" \/>/);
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
  it("is finished as the topic is picked, which is before the last page's key can be pressed, so the gate lets them through it", () => {
    expect(src).toMatch(/const asked = awake && id === "start" && start !== null && !stopped && !away;\s*useEffect\(\(\) => \{\s*if \(!asked\) return;\s*writeOnboarding\(\{ done: true \}\);/);
  });
  it("goes on as one move: the dots on the topic they picked are the line the recorder takes", () => {
    const { walkLine, starts } = { walkLine: /class="poster-line walk-line"/g, starts: startsFor("sharper") };
    const two = (picked: "easy" | "real" | null) => renderToStaticMarkup(createElement(Posters, { label: "x", starts, his: "easy", picked, onPick: () => {}, children: null }));
    expect(two(null).match(walkLine)).toBeNull();
    for (const [picked, dots] of [["easy", 24], ["real", 48]] as const) {
      const html = two(picked);
      expect(html.match(walkLine), picked).toHaveLength(1);
      /* half a minute is half of the line, and a minute is all of it */
      expect(/class="poster-line walk-line"[^>]*>((?:<i><\/i>)+)/.exec(html)![1].length / "<i></i>".length, picked).toBe(dots);
    }
    expect(readFileSync(path.join(__dirname, "../components/press/carry.ts"), "utf8")).toMatch(/was\?\.querySelector\("\.walk-line"\) \? "first"/);
  });
  it("says nothing until the recorder has taken its time, and then the key comes up again: nobody is left with one that does nothing", () => {
    const words = /const OPENING = (\{[^}]*\})/.exec(src)![1];
    expect(words).toMatch(/going: null, coming: null, slow: "Slow signal\./);
    expect(screen("start")).toMatch(/opening\?\.at === "stuck" \|\| opening\?\.at === "offline" \? \{ cta: "Try again", up: opening\.tries \}/);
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
    /* as the title of the page it has no stop (COPY-RULES.md, #454): `asTitle` takes it off where it is drawn */
    expect(html).toContain('<p class="opening-what">Speaking practice that counts your ums</p>');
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
    /* the pane under it counts on that beat too: its figure, and the number over each bar of the line they make */
    const look = readFileSync(path.resolve(__dirname, "../app/look/front.css"), "utf8");
    for (const part of [".opening-count i {", ".opening-count i:not(:last-child) {", ".opening-line > i > b {"]) { const at = look.indexOf(part); expect(at, part).toBeGreaterThan(0); expect(look.slice(at, look.indexOf("}", at)), part).toContain(beat); }
    expect([...html.matchAll(/<i data-um="" style="--i:(\d+);--h:1.00"><b>(\d)<\/b><\/i>/g)].map((m) => [m[1], m[2]])).toEqual(places.map((p, n) => [p, String(n + 1)]));
    /* and what Ethos is, in ink, waits for none of it: all of the page is there in its first frame, and only what is being said moves */
    expect(rule(".opening-what")).toMatch(/color: var\(--ink\);/);
    expect(rule(".opening-what")).not.toMatch(/animation|opacity/);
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
