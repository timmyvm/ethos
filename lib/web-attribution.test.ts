import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startWebAttribution, type VaHost } from "./web-attribution";
import { FIRST_TOUCH_KEY } from "./first-touch";
import { WEB_ANALYTICS_SRC } from "./web-analytics";

/*
 * Review R2-2: WebAttribution's effect had no test that could fail. The
 * analytics script in the shell, a page view sent with its whole
 * address, or the first touch noted in the shell all passed every test.
 * Here the effect runs against a stub page in each place it runs.
 */

function fakeStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: (i: number) => Array.from(m.keys())[i] ?? null,
    get length() {
      return m.size;
    },
  } as Storage;
}

/** A page's head and window, as the effect touches them. */
function stubPage() {
  const head: { src: string; defer: boolean }[] = [];
  const doc = {
    querySelector: (sel: string) => {
      const m = /^script\[src="([^"]+)"\]$/.exec(sel);
      return m ? (head.find((s) => s.src === m[1]) ?? null) : null;
    },
    createElement: (tag: "script") => {
      expect(tag).toBe("script");
      return { src: "", defer: false };
    },
    head: { appendChild: (node: never) => void head.push(node) },
  };
  const win: VaHost = {};
  return { doc, win, head };
}

const IG =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/23F84 Instagram 444.0.0.31.65 (iPhone18,3; iOS 26_5_2; en_US; en; scale=3.00; 1206x2622; IABMV/1; 1047335181) NW/7 Safari/604.1";
const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1";
const SHELL = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0.1";
const TAGGED = "?utm_source=tiktok&utm_medium=social&utm_campaign=p01&utm_content=hook2";

describe("where a visitor came from, and page visits (site audit F3, review R2-2)", () => {
  beforeEach(() => {
    (globalThis as { localStorage?: Storage }).localStorage = fakeStorage();
  });
  afterEach(() => {
    delete (globalThis as { localStorage?: Storage }).localStorage;
  });

  it("in the shell by its agent: no script, no queue, no first touch, switch on", () => {
    const { doc, win, head } = stubPage();
    expect(startWebAttribution({ win, doc, search: TAGGED, ua: SHELL, native: false, flag: "1" })).toEqual({ analytics: false });
    expect(head).toEqual([]);
    expect(win.va).toBeUndefined();
    expect(win.vaq).toBeUndefined();
    expect(localStorage.getItem(FIRST_TOUCH_KEY)).toBeNull();
  });

  it("in the shell by its bridge, whatever its agent says: the same", () => {
    for (const ua of [SAFARI, IG]) {
      const { doc, win, head } = stubPage();
      startWebAttribution({ win, doc, search: TAGGED, ua, native: true, flag: "1" });
      expect(head, ua).toEqual([]);
      expect(win.vaq, ua).toBeUndefined();
      expect(localStorage.getItem(FIRST_TOUCH_KEY), ua).toBeNull();
    }
  });

  it("in a browser with the switch on: one deferred script, and every page view cut first", () => {
    const { doc, win, head } = stubPage();
    expect(startWebAttribution({ win, doc, search: TAGGED, ua: IG, native: false, flag: "1" })).toEqual({ analytics: true });
    expect(head).toEqual([{ src: WEB_ANALYTICS_SRC, defer: true }]);
    expect(head[0].src).toBe("/_vercel/insights/script.js");
    // The queue Vercel's script reads on load: beforeSend, before any page view.
    expect(win.vaq).toHaveLength(1);
    const [name, cut] = win.vaq![0] as [string, (e: { url: string; type?: string }) => { url: string; type?: string }];
    expect(name).toBe("beforeSend");
    expect(cut({ type: "pageview", url: "https://speakethos.com/signin?email=sam%40mail.com&utm_source=tiktok" })).toEqual({
      type: "pageview",
      url: "https://speakethos.com/signin?utm_source=tiktok",
    });
    expect(cut({ url: "https://speakethos.com/auth/callback?next=%2F&walk=eyJ2IjoxfQ#access_token=secret&type=signup" }).url).toBe(
      "https://speakethos.com/auth/callback"
    );
    // And the first touch, once.
    expect(JSON.parse(localStorage.getItem(FIRST_TOUCH_KEY) ?? "null")).toEqual({
      source: "tiktok",
      medium: "social",
      campaign: "p01",
      content: "hook2",
      app: "Instagram",
    });
  });

  it("loads the script once, however often it runs", () => {
    const { doc, win, head } = stubPage();
    startWebAttribution({ win, doc, search: "", ua: SAFARI, native: false, flag: "1" });
    expect(startWebAttribution({ win, doc, search: "", ua: SAFARI, native: false, flag: "1" })).toEqual({ analytics: false });
    expect(head).toHaveLength(1);
    expect(win.vaq).toHaveLength(1);
  });

  it("with the switch off: no script and no queue, and the first touch still noted", () => {
    for (const flag of [undefined, "", "0", "true"]) {
      localStorage.clear();
      const { doc, win, head } = stubPage();
      startWebAttribution({ win, doc, search: TAGGED, ua: SAFARI, native: false, flag });
      expect(head, String(flag)).toEqual([]);
      expect(win.vaq, String(flag)).toBeUndefined();
      expect(JSON.parse(localStorage.getItem(FIRST_TOUCH_KEY) ?? "null")?.source, String(flag)).toBe("tiktok");
    }
  });

  it("is what the component runs, with the page's own window and agent", () => {
    const src = readFileSync("components/WebAttribution.tsx", "utf8").replace(/\s+/g, " ");
    expect(src).toMatch(
      /startWebAttribution\(\{ win: window as Window & VaHost, doc: document, search: window\.location\.search, ua: navigator\.userAgent, native: isNativeApp\(\), \}\)/
    );
    // The switch is the build's, never written in.
    expect(src).not.toMatch(/flag:/);
  });
});
