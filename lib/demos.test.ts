import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Demos } from "@/components/demos/Demos";
import { OnKey } from "@/components/demos/OnKey";
import { DEMOS_POSES, cropBox, demosLayers, demosSvg, type DemosPose } from "@/components/demos/rig";
import { KeyLink } from "@/components/press/Key";

/*
 * Demos, drawn in code (components/demos/rig.ts). These hold what makes him one
 * character and what keeps him light: every pose is the same parts moved, nothing
 * in him is a mask, a gradient or a picture, and no pose costs more than the
 * dearest of the first thirteen did.
 */
const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;

describe("every pose", () => {
  for (const pose of DEMOS_POSES) {
    const svg = demosSvg(pose, "t");
    it(`${pose} is flat, and light enough to be on any screen`, () => {
      expect(svg).not.toMatch(/<mask|Gradient|<filter|<image|url\(#(?!t)/);
      expect(count(svg, /<(path|ellipse|circle|rect|text)\b/g), "shapes").toBeLessThanOrEqual(170);
      expect(svg.length, "bytes").toBeLessThanOrEqual(33_000);
      expect(svg).not.toMatch(/NaN|undefined|Infinity/);
    });
    it(`${pose} names its own clips, and every clip it asks for is there`, () => {
      const made = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
      expect(new Set(made).size).toBe(made.length);
      for (const [, id] of svg.matchAll(/url\(#([^)]+)\)/g)) expect(made, id).toContain(id);
    });
    it(`${pose} is him: the same head, the same coat, one mouth showing`, () => {
      expect(svg).toContain("M200 46C278 46 332 92 339 158".replace("M200 46C", "M200 46 C"));
      for (const c of ["#EC6438", "#FFF3E3", "#FBCFA2", "#2A1310"]) expect(svg, c).toContain(c);
      expect(count(svg, /data-rest=""/g)).toBe(1);
      expect(count(svg, /class="d-mouth"/g)).toBe(5);
    });
  }

  it("has the ones the app asks for", () => {
    for (const pose of ["speak", "clock", "listen", "count", "celebrate", "hello", "think", "focused", "pleased", "asleep", "mic"] as DemosPose[]) expect(DEMOS_POSES).toContain(pose);
  });

  it("shades his coat before anything is laid on it, so no hair of it shows round a cheek", () => {
    const head = demosSvg("neutral", "t").split('class="d-head"')[1];
    expect(head.indexOf("#D04E28")).toBeGreaterThan(-1);
    expect(head.indexOf("#D04E28")).toBeLessThan(head.indexOf("#FFF3E3"));
  });

  it("on a colour that is nearly his own, wears a cream line that is his own shape again and nothing else", () => {
    const [line, him] = demosSvg("listen", "t", undefined, "full", 6).split(demosSvg("listen", "t"));
    expect(him).toBe("");
    expect([...new Set([...line.matchAll(/(?:fill|stroke)="([^"]+)"/g)].map((m) => m[1]))].sort()).toEqual(["#FFF3E3", "none"]);
    /* his headband is a line itself, so it is as much wider: 17 and 6 each side */
    expect(line).toContain('stroke-width="29"');
  });

  it("is never sad: he has five mouths, and none of them turns down (#213, when he slept on an empty Log as somebody left behind)", () => {
    const mouths = [...demosSvg("neutral", "t").matchAll(/data-m="([a-z]+)"/g)].map((m) => m[1]);
    expect(mouths.sort()).toEqual(["flat", "o", "open", "smile", "smirk"]);
  });

  it("carries props of its own hand: the stopwatch is round and blue, and never a kitchen clock", () => {
    const watch = demosSvg("clock", "t");
    expect(watch).toMatch(/<circle r="55" fill="#2B66FF"\/>/);
    expect(count(watch, /class="d-hand"/g), "one hand").toBe(1);
  });
});

describe("how much of him", () => {
  it("a coin is square and shows head and shoulders; a face has nothing cut off under it", () => {
    for (const pose of DEMOS_POSES) {
      const [, , w, h] = cropBox(pose, "bust").split(" ").map(Number);
      expect(w, pose).toBe(h);
      const { back, legs, up, over } = demosLayers(pose, "t", undefined, "head");
      expect([back, legs, over]).toEqual(["", "", ""]);
      expect(up).not.toMatch(/d-body|d-arm/);
    }
  });
  it("wears no tail where the screen draws it, and a stripe for every day where it does not", () => {
    expect(demosSvg("neutral", "t", -1)).not.toContain("d-tail");
    expect(count(demosSvg("proud", "t", 5), /fill="#FFC21A"/g)).toBe(5);
  });
});

describe("Demos on a screen", () => {
  const drawn = (props: Parameters<typeof Demos>[0]) => html(createElement(Demos, props as never));
  it("is a picture nobody is read, unless he is the message", () => {
    expect(drawn({})).toMatch(/^<span class="demos " data-demos="" data-pose="neutral"[^>]* aria-hidden="true">/);
    expect(drawn({ label: "Demos is listening" })).toMatch(/role="img" aria-label="Demos is listening"/);
    expect(drawn({ label: "Demos is listening" })).not.toMatch(/^<span[^>]*aria-hidden/);
  });
  it("is drawn in the pieces a phone can move without painting, and in one where nothing moves", () => {
    expect([...drawn({ pose: "neutral" }).matchAll(/<svg class="(d-[a-z]+)"/g)].map((m) => m[1])).toEqual(["d-back", "d-legs", "d-up"]);
    expect([...drawn({ pose: "asleep" }).matchAll(/<svg class="(d-[a-z]+)"/g)].map((m) => m[1])).toEqual(["d-up", "d-over"]);
    for (const props of [{ idle: false }, { crop: "bust" as const }, { crop: "head" as const }]) expect(count(drawn(props), /<svg class="d-one"/g), JSON.stringify(props)).toBe(1);
  });
  it("is never two of him with one set of names", () => {
    const two = html(createElement("div", null, createElement(Demos, { pose: "hello" }), createElement(Demos, { pose: "hello" })));
    const made = [...two.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(made).size).toBe(made.length);
  });
  it("stands on the ground: no disc, no shadow, no sparkle, no picture", () => {
    const art = html(createElement(Demos, { pose: "speak" }));
    expect(art).toContain('data-pose="speak"');
    expect(art).not.toMatch(/<img|<video|<canvas|halo|ground|spark|arc/);
  });
  it("goes down with the key he is on, by the key's own lip", () => {
    const page = html(createElement(OnKey, { pose: "asleep", children: createElement(KeyLink, { href: "/", children: "Back to Today" }) }));
    expect(page).toMatch(/^<div class="on-key "><span class="on-key-him"/);
    const css = readFileSync("app/globals.css", "utf8");
    expect(css).toMatch(/\.on-key:has\(> \.key\[data-down\]\) > \.on-key-him \{ transform: translateY\(4px\); transition: none; \}/);
    expect(css).toMatch(/\.key \{\s*--face: var\(--go\); --lip: var\(--go-lip\); --on: #fff; --depth: 4px;/);
  });
});

describe("there is one of him", () => {
  const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) return p === path.join("app", "workbench") ? [] : files(p);
    return /\.(tsx|ts|css|js)$/.test(n) && !/\.test\./.test(n) ? [p] : [];
  });
  it("no screen, stylesheet or worker asks for a picture or a film of him", () => {
    const asked = ["app", "components", "lib", "public/sw.js"].flatMap((d) => (d.endsWith(".js") ? [d] : files(d)))
      .filter((f) => /\/(demos[\w-]*|demos-\d+\/[\w-]+|demos-bust\/[^"'`]+|splash-demos)\.webp|["'`(]\/(idle|unit)\//.test(readFileSync(f, "utf8")));
    expect(asked).toEqual([]);
  });
});
