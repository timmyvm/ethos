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
    "3": "ad7c84f35cb0c47d281c8f4cd0541538a6e1e5444e6ea122a75331b688bde48c",
    "4": "2bf4fd60055d8fe423d35086d06d42f9266121d7e744edb70cce697153d99cd4",
  };

  it("names the drawing it is: /og.png?v=4 is this file, and a new file needs a new v", () => {
    expect(OG_IMAGE.url).toBe("/og.png?v=4");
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

/* A card opens onto the way in, and the way in says whose it is (#819). */
describe("the page a link opens", () => {
  it("names Ethos first, before it says what it does", () => {
    const landing = readFileSync(path.join(root, "app/welcome/Landing.tsx"), "utf8");
    expect(landing.indexOf("<Wordmark")).toBeGreaterThan(-1);
    expect(landing.indexOf("<Wordmark")).toBeLessThan(landing.indexOf("<Opening"));
  });
});
