import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Demos } from "@/components/demos/Demos";
import { OnKey } from "@/components/demos/OnKey";
import { DEMOS_POSES, LEANS, PEEKS, cropBox, demosLayers, demosSvg, type DemosPose } from "@/components/demos/rig";
import { WEAR, dressed, type WearId } from "@/components/demos/wear/things";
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
      /* five, and one more for the only one who shouts */
      expect(count(svg, /class="d-mouth"/g)).toBe(pose === "bargesin" ? 6 : 5);
    });
  }

  it("only changes his eyes where that is all that changes: across the table and in the glass", () => {
    const body = (pose: DemosPose) => { const { back, up } = demosLayers(pose, "t"); return (back + up.split('class="d-head"')[0]).replace(/(id="|url\(#)\w+/g, "$1"); };
    expect(body("attable")).toBe(body("attablelistens"));
    expect(body("buried")).toBe(body("buriedlooks"));
    expect(readFileSync("components/demos/Demos.tsx", "utf8")).toMatch(/attable: "attablelistens", attablelistens: "attable", buried: "buriedlooks", buriedlooks: "buried"/);
  });

  it("goes on down behind a thing he leans on, and has no feet there to be seen between two keys", () => {
    for (const pose of ["leaning", "attable", "attablelistens"] as const) {
      const { legs, up } = demosLayers(pose, "t");
      expect(legs, pose).toBe("");
      /* two keys 96 tall on the smallest phone there is are 210 of his own, and he is behind all of it */
      expect(up, pose).toMatch(/V(9|1\d)\d\dH163/);
    }
    /* and what he leans on says how far that is seen */
    expect(readFileSync("components/demos/demos.css", "utf8")).toMatch(/\[data-pose="leaning"\] :is\(\.d-up, \.d-one\) \{ clip-path: inset\(-60% -60% calc\(23\.555% - var\(--leans-on, 100px\)\) -60%\)/);
    expect(((450 - LEANS.edge) / 450) * 100).toBeCloseTo(23.555, 2);
  });

  it("looks round the edge of a door, all of him behind it but his fingers", () => {
    const { back, legs, up, over } = demosLayers("roundthedoor", "t");
    expect(back).toBe("");
    expect(legs + up).not.toBe("");
    expect(count(over, /<rect /g)).toBe(8);
    expect(((412 - PEEKS.edge) / 420) * 100).toBeCloseTo(41.9, 1);
    expect(readFileSync("components/demos/demos.css", "utf8")).toContain("inset(-60% var(--peeks, 41.9%) -60% -60%)");
  });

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

  it("carries props of its own hand: the stopwatch is round and charcoal, and never a kitchen clock", () => {
    const watch = demosSvg("clock", "t");
    expect(watch).toMatch(/<circle r="55" fill="#3a3633"\/>/);
    expect(count(watch, /class="d-hand"/g), "one hand").toBe(1);
  });
});

describe("how much of him", () => {
  it("a coin is square and shows head and shoulders; a face has nothing cut off under it", () => {
    for (const pose of DEMOS_POSES) {
      const [, , w, h] = cropBox(pose, "bust").split(" ").map(Number);
      expect(w, pose).toBe(h);
      const { back, legs, up, over } = demosLayers(pose, "t", { crop: "head" });
      expect([back, legs, over]).toEqual(["", "", ""]);
      expect(up).not.toMatch(/d-body|d-arm/);
    }
  });
  it("has his own tail, and none where the page draws it with the days on it (components/demos/tail.ts)", () => {
    expect(demosSvg("neutral", "t")).toContain("d-tail");
    expect(demosSvg("neutral", "t", -1)).not.toContain("d-tail");
    expect(demosSvg("neutral", "t")).not.toContain("#FFC21A");
  });
});

describe("what he has on", () => {
  const all = (pose: DemosPose, ids: readonly WearId[]) => { const { back, legs, up, over } = demosLayers(pose, "t", { on: dressed(ids) }); return back + legs + up + over; };
  const things = (Object.keys(WEAR) as WearId[]).filter((id) => WEAR[id].place !== "record");

  it("is on him in every pose, each thing whole and once, and never a second pair of headphones", () => {
    for (const pose of DEMOS_POSES) for (const id of things) {
      const svg = all(pose, [id]);
      const { place, on, round } = WEAR[id];
      const phones = demosSvg(pose, "t").includes("M70 150 C60 10 340 10 330 150");
      const curled = pose === "asleep" || pose === "snoozing";
      const drawn = place === "ears" ? (phones ? on : curled ? "" : round!) : (place === "neck" && curled) || (place === "head" && pose === "build") ? "" : on;
      if (drawn) expect(svg.split(drawn), `${pose} ${id}`).toHaveLength(2);
      else expect(svg, `${pose} ${id}`).not.toContain(on);
      if (place === "ears") expect(svg, `${pose}`).not.toContain("M70 150 C60 10 340 10 330 150");
    }
  });
  it("goes on in the order it is put on: a tie under his chin, glasses over his eyes and under a hat, and a paw over all of it", () => {
    const svg = all("clock", ["wear_bowtie", "wear_moustache", "wear_glasses", "wear_hat"]);
    const at = (id: WearId) => svg.indexOf(WEAR[id].on);
    const order = [svg.indexOf('class="d-body"'), at("wear_bowtie"), svg.indexOf('class="d-head"'), at("wear_moustache"), at("wear_glasses"), at("wear_hat"), svg.indexOf('class="d-hand"')];
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(Math.min(...order)).toBeGreaterThan(-1);
  });
  it("is on him wherever he is himself, and never on a coin, on an icon, or where he is `bare`", () => {
    const html_ = (props: Parameters<typeof Demos>[0]) => html(createElement(Demos, { wears: ["wear_hat"], ...props }));
    expect(html_({})).toContain(WEAR.wear_hat.on);
    for (const props of [{ bare: true }, { crop: "bust" as const }, { crop: "head" as const }, { line: 0.02 }]) expect(html_(props), JSON.stringify(props)).not.toContain(WEAR.wear_hat.on);
  });
  it("has the lead of the pair he has on", () => {
    expect(all("unplugged", [])).toContain('class="d-lead" d="M60 176C46 300 88 402 196 402C262 402 296 388 312 360" fill="none" stroke="#201e1d"');
    expect(all("unplugged", ["wear_phones"])).toContain(`stroke="${WEAR.wear_phones.lead}"`);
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
    expect(css).toMatch(/\.on-key:has\(> \.key\[data-down\]\) > \.on-key-him \{ transform: translateY\(3px\); transition: none; \}/);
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
