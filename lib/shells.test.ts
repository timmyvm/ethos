import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";

/*
 * What Ethos looks like where the app is not: the icons a phone, a tab and a
 * notification wear, and the one page inside the iPhone app. All of it is drawn
 * from the app's own rig by scripts/make-icons.mjs, and the page has to carry
 * its own copy of the kit, so these keep the copies the same.
 */
/** a PNG's side, and whether it can be seen through */
const png = (file: string) => { const b = readFileSync(file); expect(b.subarray(1, 4).toString("ascii"), file).toBe("PNG"); const type = b[25]; return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), clear: type === 4 || type === 6 || b.includes("tRNS", 0, "latin1"), bytes: b.length }; };
const css = readFileSync("app/globals.css", "utf8");
const token = (name: string, from = 0) => new RegExp(`--${name}: (#[0-9a-f]{3,6});`).exec(css.slice(from))![1];
const dark = css.indexOf(':root[data-theme="dark"],');

describe("the icons", () => {
  it("are the sizes they say, and light", () => {
    const icons = manifest().icons as { src: string; sizes: string; purpose: string }[];
    expect(icons.map((i) => i.purpose)).toEqual(["any", "any", "maskable"]);
    for (const i of icons) { const p = png(`public${i.src}`); expect(`${p.w}x${p.h}`, i.src).toBe(i.sizes); expect(p.bytes, i.src).toBeLessThan(60_000); }
    expect(png("app/icon.png")).toMatchObject({ w: 256, h: 256 });
  });
  it("are cut by us where nobody else will, and whole where a phone cuts them itself", () => {
    for (const f of ["public/icon-192.png", "public/icon-512.png", "app/icon.png"]) expect(png(f).clear, f).toBe(true);
    for (const f of ["public/icon-maskable-512.png", "public/apple-touch-icon.png"]) expect(png(f).clear, f).toBe(false);
    expect(png("public/apple-touch-icon.png")).toMatchObject({ w: 180, h: 180 });
  });
  it("the App Store's is 1024 and cannot be seen through, or it is refused", () => {
    expect(png("native/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png")).toMatchObject({ w: 1024, h: 1024, clear: false });
  });
  it("the tab's holds the three sizes a tab is drawn at", () => {
    const ico = readFileSync("app/favicon.ico");
    expect([ico.readUInt16LE(0), ico.readUInt16LE(2), ico.readUInt16LE(4)]).toEqual([0, 1, 3]);
    expect([0, 1, 2].map((i) => ico[6 + 16 * i])).toEqual([16, 32, 48]);
    for (const i of [0, 1, 2]) { const at = ico.readUInt32LE(6 + 16 * i + 12); expect(ico.subarray(at + 1, at + 4).toString("ascii")).toBe("PNG"); }
  });
  it("a notification has his face, and in Android's status bar a mark that is all one colour", () => {
    expect(png("public/badge-96.png")).toMatchObject({ w: 96, h: 96, clear: true });
    for (const f of ["public/sw.js", "lib/reminders.ts"]) { const s = readFileSync(f, "utf8"); expect(s, f).toContain('icon: "/icon-192.png"'); expect(s, f).toContain('badge: "/badge-96.png"'); }
  });
  it("what a phone draws before the first page is the orange of the way in", () => {
    expect(manifest().background_color).toBe(token("go"));
    expect(manifest().theme_color).toBe(token("go"));
  });
});

describe("the page inside the app, for when it cannot open", () => {
  const page = readFileSync("native/www/index.html", "utf8");
  const has = (name: string, value: string, times = 1) => expect(page.split(`--${name}: ${value};`).length - 1, `--${name}`).toBeGreaterThanOrEqual(times);

  it("wears the app's own colours, in both themes", () => {
    for (const n of ["ground", "ink", "ink-2", "go", "go-lip"]) has(n, token(n));
    for (const n of ["ground", "ink", "ink-2"]) has(n, token(n, dark));
  });
  it("has the app's own key: the same face, the same lip, down by exactly it, up past its place", () => {
    const kit = css.slice(css.indexOf("  .key {"), css.indexOf("  .key[data-rise]"));
    for (const line of ["min-height: 44px;", "padding: 10px 18px;", "border-radius: 12px;", "--depth: 4px;", "letter-spacing: -0.006em;"]) { expect(kit, line).toContain(line); expect(page, line).toContain(line); }
    expect(page).toMatch(/font: 800 19px\/24px Lexend/);
    expect(page).toMatch(/\.key\[data-down\], \.key\[aria-busy="true"\] \{ transform: translateY\(var\(--depth\)\); box-shadow: 0 0 0 var\(--go-lip\); transition: none; \}/);
    for (const v of ["--let-go-ms: 67ms", "linear(1.24, 1)"]) { expect(css, v).toContain(v); expect(page, v).toContain(v); }
  });
  it("needs nothing from a network that is not there", () => {
    const asks = [...page.matchAll(/(?:src|href)="([^"]+)"|url\("([^"]+)"\)/g)].map((m) => m[1] ?? m[2]);
    expect(asks.sort()).toEqual(["demos.svg", "lexend-latin.woff2"]);
    for (const f of asks) expect(existsSync(`native/www/${f}`), f).toBe(true);
    expect([...page.matchAll(/https:\/\/[^"'\s<;]+/g)].map((m) => m[0].replace(/[.,]$/, "")).filter((u) => !/speakethos\.com\/?$/.test(u))).toEqual([]);
  });
  it("lets the launch screen go, says what is wrong and what to do, and goes back by itself", () => {
    expect(page).toContain('ask("SplashScreen", "hide")');
    expect(page.replace(/<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>|<!--[\s\S]*?-->|<title>.*?<\/title>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()).toBe("No signal, and nothing kept here yet It opens by itself when you’re online. Try again");
    /* with a signal it is not the phone's fault, and it does not say it is */
    expect(page).toMatch(/if \(navigator\.onLine\) \{[\s\S]*?"That one’s on me"[\s\S]*?"Ethos isn’t answering\. Give it a minute\."/);
    expect(page).toContain('window.addEventListener("online", go)');
    expect(page).toContain('location.replace(site)');
  });
  it("has the flat one on its key, unplugged, and nothing left of the furry one", () => {
    expect(readFileSync("native/www/demos.svg", "utf8")).toMatch(/^<svg [^>]*viewBox="[^"]+"><style>/);
    expect(existsSync("native/www/demos.webp")).toBe(false);
    expect(existsSync("native/ios/App/App/Assets.xcassets/SplashFace.imageset")).toBe(false);
  });
});
