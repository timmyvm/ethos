import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { OG_BASE, OG_IMAGE } from "./og";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

const root = path.resolve(__dirname, "..");

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) return sources(p);
    return /\.(tsx|ts)$/.test(name) ? [p] : [];
  });
}

/* Site audit F6 and F7: every page's link card carries the picture. */
describe("the link card (site audit F6, F7)", () => {
  it("is spread into every page that names its own card, so none loses the picture", () => {
    const naming = sources(path.join(root, "app")).filter((f) => /openGraph:\s*\{/.test(readFileSync(f, "utf8")));
    expect(naming.length).toBeGreaterThan(10);
    const bare = naming.filter((f) => !/openGraph:\s*\{\s*\.\.\.OG_BASE/.test(readFileSync(f, "utf8")));
    expect(bare.map((f) => path.relative(root, f))).toEqual([]);
  });

  it("is a 1200 x 630 PNG, small enough for a messenger's preview", () => {
    const file = path.join(root, "public", OG_IMAGE.url.split("?")[0]);
    const png = readFileSync(file);
    expect(png.subarray(1, 4).toString("ascii")).toBe("PNG");
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([OG_IMAGE.width, OG_IMAGE.height]);
    expect(png.length).toBeLessThan(300_000);
    expect(OG_BASE.images[0]).toBe(OG_IMAGE);
  });

  it("speaks plainly", () => {
    expect(OG_IMAGE.alt).not.toMatch(/—|–/);
    expect(OG_IMAGE.alt).not.toMatch(/\b(gym|workout|drill|reps?|training|App Store)\b/i);
  });
});

/*
 * Review R2-2: the card's address, robots.txt and the sitemap had no test
 * that could fail. Each drawing of public/og.png has its own `v`, since
 * Instagram, iMessage and WhatsApp keep a picture by its address: a new
 * drawing under an old address shows the old picture for weeks.
 */
describe("the card's address and the crawl files (site audit F6, F8, review R2-2)", () => {
  /** sha256 of public/og.png for each `v` it has been published under. */
  const DRAWINGS: Record<string, string> = {
    "2": "cae74c9969e0cc021edfd9dd6389f168d6f62d01c57d23e51d8da1343913cb77",
  };

  it("names the drawing it is: /og.png?v=2 is this file, and a new file needs a new v", () => {
    expect(OG_IMAGE.url).toBe("/og.png?v=2");
    const v = /^\/og\.png\?v=(\d+)$/.exec(OG_IMAGE.url)?.[1] ?? "";
    const sha = createHash("sha256").update(readFileSync(path.join(root, "public/og.png"))).digest("hex");
    expect(DRAWINGS[v], `public/og.png changed: draw it with scripts/og-card.mjs, raise v in lib/og.ts and add its sha here`).toBe(sha);
  });

  it("keeps the account's screens, the API and the callbacks out of search", () => {
    const r = robots();
    const rules = Array.isArray(r.rules) ? r.rules : [r.rules];
    expect(rules).toHaveLength(1);
    expect(rules[0].userAgent).toBe("*");
    expect(rules[0].allow).toBe("/");
    const out = ([] as string[]).concat(rules[0].disallow ?? []);
    for (const p of ["/api/", "/auth/", "/active", "/workbench", "/calibrate", "/tester"]) expect(out, p).toContain(p);
    // The pages a stranger reads stay open.
    for (const p of ["/", "/about", "/privacy", "/terms", "/welcome"]) expect(out, p).not.toContain(p);
    expect(r.sitemap).toBe("https://speakethos.com/sitemap.xml");
  });

  it("lists the four public pages, home first", () => {
    const urls = sitemap().map((e) => e.url);
    expect(urls).toEqual([
      "https://speakethos.com/",
      "https://speakethos.com/about",
      "https://speakethos.com/privacy",
      "https://speakethos.com/terms",
    ]);
    expect(sitemap()[0].priority).toBe(1);
  });
});

/*
 * Review R2-2: the door's wordmark is the web's alone. The shell is marked
 * before paint by its agent (lib/walk-boot.ts `data-ua-shell`) and by its
 * bridge after mount (lib/native-shell.ts `data-shell="app"`); this rule
 * is what hides it on either mark, and nothing else held it.
 */
describe("the door's wordmark stays out of the iPhone app (site audit F4)", () => {
  const css = readFileSync(path.join(root, "app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selectors: m[1].split(",").map((s) => s.trim().replace(/\s+/g, " ")),
    body: m[2],
  }));

  it("is hidden under either of the shell's marks", () => {
    for (const mark of [":root[data-ua-shell] .room-wordmark", ':root[data-shell="app"] .room-wordmark']) {
      const hiding = rules.filter((r) => r.selectors.includes(mark) && /display:\s*none/.test(r.body));
      expect(hiding.length, mark).toBe(1);
    }
  });

  it("is drawn by the room, and no other rule hides it on the web", () => {
    expect(readFileSync(path.join(root, "components/room/Room.tsx"), "utf8")).toMatch(/className="room-wordmark"/);
    const base = rules.filter((r) => r.selectors.includes(".room-wordmark"));
    expect(base).toHaveLength(1);
    expect(base[0].body).not.toMatch(/display:\s*none|visibility:\s*hidden/);
    const all = rules.filter((r) => r.selectors.some((s) => s.includes(".room-wordmark")) && /display:\s*none/.test(r.body));
    for (const r of all) {
      for (const s of r.selectors.filter((s) => s.includes(".room-wordmark"))) {
        expect(s, "a rule hiding the wordmark outside the shell").toMatch(/^:root\[data-(ua-shell|shell="app")\]/);
      }
    }
  });
});
