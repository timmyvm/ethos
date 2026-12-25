import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { keepStatic } from "@/components/ServiceWorker";
import { askedFor } from "./needs-signal";
import { FIRST_RUN, NAME_PAGE, SIGNED_OUT_HOME, gateTo } from "./account-gate";

/*
 * The worker's install after the first screen, and lighter (#508, the
 * speed audit's fix 3): on a first open it pre-cached 61 files (1.27 MB)
 * from the page's `load`, on the same link as Today's reads.
 */
const root = path.resolve(__dirname, "..");
const src = (f: string) => readFileSync(path.join(root, f), "utf8");
const sw = src("public/sw.js");
const shell = [...sw.slice(sw.indexOf("const SHELL = ["), sw.indexOf("];", sw.indexOf("const SHELL = ["))).matchAll(/^\s*"([^"]+)",/gm)].map((m) => m[1]);

describe("the offline shell", () => {
  it("is the places, the recorder, and what one press from them can do with no network", () => {
    expect(shell).toEqual(["/", "/games", "/history", "/you", "/rep", "/boss", "/interview", "/settings", "/offline"]);
  });

  /* Four screens tell somebody with no network that they can record. Nothing that needs the server the whole way through is kept for it. */
  it("has every page that a promise made offline leads to, and not the two that are nothing without the server", () => {
    expect(shell).toContain("/rep");
    const games = src("app/games/page.tsx");
    /* every row and card on it that goes somewhere: down with no signal (`off` on a row, `shut` on a card), or not */
    const rows = [...games.matchAll(/<(?:PictureKey|LinkRow)\b[\s\S]*?\/>/g)].map((m) => m[0]);
    const to = (row: string) => /href=(?:"|\{wall\([^)]*\) \?\? ")(\/[a-z]+)/.exec(row)?.[1] ?? "";
    const down = rows.filter((r) => /\b(?:off|shut)=\{[^}]*\bonline\b/.test(r)).map(to).filter(Boolean);
    expect(down).toContain("/hostile");
    for (const u of down) expect(shell, u).not.toContain(u);
    const up = rows.filter((r) => !/\b(?:off|shut)=|\bwall\(/.test(r)).map(to).filter(Boolean);
    expect(up.length).toBeGreaterThan(0);
    for (const u of up) expect(shell, u).toContain(u);
  });

  /* Kept by way of a redirect, a page is one a browser refuses to open offline. */
  it("holds no address that only sends people on", () => {
    for (const u of shell.filter((u) => !/\.\w+$/.test(u))) {
      const page = path.join(root, "app", u, "page.tsx");
      expect(existsSync(page), u).toBe(true);
      expect(readFileSync(page, "utf8"), u).not.toMatch(/\bredirect\(/);
    }
  });

  it("never pre-caches the manifest's icons: the phone fetches those itself, the app never draws them", () => {
    expect(shell).not.toContain("/icon-192.png");
    expect(shell).not.toContain("/icon-512.png");
    expect(shell).not.toContain("/icon-maskable-512.png");
  });

  it("holds no picture at all: a lesson is drawn as a record, and so is everything else", () => {
    expect(shell.filter((u) => /\.\w+$/.test(u))).toEqual([]);
    expect(existsSync(path.join(root, "public/lessons"))).toBe(false);
  });

  it("keeps no picture of Demos: he is in the app's own code", () => {
    expect(shell.filter((u) => /demos|\.webp$|\.png$/.test(u))).toEqual([]);
    expect(sw).not.toMatch(/demos-|\/idle\//);
  });

  it("moved CACHE with the new system, so a phone lets go of every page, style and picture of the old one", () => {
    expect(Number(sw.match(/const CACHE = "ethos-v(\d+)";/)![1])).toBeGreaterThanOrEqual(29);
  });
});

describe("the worker registers after the first screen is drawn", () => {
  const reg = src("components/ServiceWorker.tsx");

  it("waits for the screen's numbers, then for idle, never only for load", () => {
    expect(reg).toMatch(/onDrawn\(register\)/);
    expect(reg).toMatch(/whenIdle\(\(\) => \{\s*navigator\.serviceWorker\.register\("\/sw\.js"\)/);
    expect(reg).toMatch(/if \(!drawExpected\(\)\) return register\(\);/);
  });

  it("hands the worker the build files the page loaded before it, once it is active", () => {
    expect(reg).toMatch(/navigator\.serviceWorker\.register\("\/sw\.js"\)\.then\(keepStatic\)/);
  });

  it("posts only this origin's /_next/static/ files", async () => {
    const posted: unknown[] = [];
    vi.stubGlobal("location", { origin: "https://speakethos.test" });
    vi.stubGlobal("performance", {
      getEntriesByType: () =>
        [
          "https://speakethos.test/_next/static/css/app.css",
          "https://speakethos.test/_next/static/chunks/main.js",
          "https://speakethos.test/_next/static/media/font.woff2",
          "https://speakethos.test/icon-192.png",
          "https://speakethos.test/api/today",
          "https://cdn.example.test/_next/static/chunks/other.js",
        ].map((name) => ({ name })),
    });
    vi.stubGlobal("navigator", { serviceWorker: { ready: Promise.resolve({ active: { postMessage: (m: unknown) => posted.push(m) } }) } });
    try {
      await keepStatic();
    } finally {
      vi.unstubAllGlobals();
    }
    expect(posted).toEqual([
      {
        type: "keep-static",
        ahead: true,
        urls: [
          "https://speakethos.test/_next/static/css/app.css",
          "https://speakethos.test/_next/static/chunks/main.js",
          "https://speakethos.test/_next/static/media/font.woff2",
        ],
      },
    ]);
  });

  it("asks for the rest ahead only of a good link: not one paid for by the megabyte, nor one that is barely there", async () => {
    for (const [connection, ahead] of [[undefined, true], [{ effectiveType: "4g" }, true], [{ effectiveType: "4g", saveData: true }, false], [{ effectiveType: "3g" }, false], [{ effectiveType: "slow-2g" }, false]] as const) {
      const posted: { ahead: boolean }[] = [];
      vi.stubGlobal("location", { origin: "https://speakethos.test" });
      vi.stubGlobal("performance", { getEntriesByType: () => [{ name: "https://speakethos.test/_next/static/css/app.css" }] });
      vi.stubGlobal("navigator", { connection, serviceWorker: { ready: Promise.resolve({ active: { postMessage: (m: { ahead: boolean }) => posted.push(m) } }) } });
      try { await keepStatic(); } finally { vi.unstubAllGlobals(); }
      expect(posted[0].ahead, JSON.stringify(connection)).toBe(ahead);
    }
  });

  /* It empties what the version before it kept (activate), and that is this page's own scripts. */
  it("hands the files over again to a new version of the worker", () => {
    expect(reg).toMatch(/navigator\.serviceWorker\.addEventListener\("controllerchange", taken\);/);
    expect(reg).toMatch(/navigator\.serviceWorker\.removeEventListener\("controllerchange", taken\);/);
    /* and not in the middle of a screen that is still being drawn */
    expect(reg).toMatch(/const taken = \(\) => \{\s*cancelAgain\(\);\s*cancelAgain = afterFirstScreen\(\(\) => void keepStatic\(\)/);
  });

  it("still installs when the screen is left before its numbers land", () => {
    expect(reg).toMatch(/latest = window\.setTimeout\(register, LATEST_MS\);/);
    expect(reg).toMatch(/if \(asked\) return;/);
  });
});

/* The worker itself is run here, against a network that can be up, down, or a deploy later. */
describe("the worker", () => {
  const ORIGIN = "https://speakethos.test";
  type Handler = (e: unknown) => void;
  type Asked = string | { url: string };
  /** what the network has at an address, or undefined for a 404 */
  type Net = (path: string) => string | undefined;

  const kept = (held: Record<string, string>) => new Map<string, Response>(Object.entries(held).map(([u, body]) => [u, new Response(body, { status: 200 })]));
  const CACHE = sw.match(/const CACHE = "([^"]+)";/)![1];

  /** The worker in a sandbox: its cache a map by address, in the order things went in, as a browser's is; `last` is what the version before it kept, until it is let go. */
  function boot(online: boolean, held: Record<string, string>, net: Net = (path) => `network ${path.replace(/\?.*/, "")}`, last: Record<string, string> | null = null) {
    const state = { online, net, room: Infinity };
    const abs = (r: Asked) => new URL(typeof r === "string" ? r : r.url, ORIGIN);
    const key = (r: Asked) => abs(r).pathname + abs(r).search;
    const store = kept(held);
    const all = new Map([...(last ? [["ethos-v0", kept(last)] as const] : []), [CACHE, store] as const]);
    const fetched: string[] = [];
    const handlers: Record<string, Handler> = {};
    const find = (from: Map<string, Response>) => async (r: Asked, o: { ignoreSearch?: boolean } = {}) => (from.get(key(r)) ?? (o.ignoreSearch ? [...from].find(([k]) => new URL(k, ORIGIN).pathname === abs(r).pathname)?.[1] : undefined))?.clone();
    const put = async (r: Asked, res: Response) => {
      if (store.size >= state.room) throw Object.assign(new Error("full"), { name: "QuotaExceededError" });
      store.delete(key(r));
      store.set(key(r), res);
    };
    const go = async (r: Asked) => {
      fetched.push(key(r));
      if (!state.online) throw new TypeError("Failed to fetch");
      const body = state.net(key(r));
      return new Response(body ?? "not found", { status: body === undefined ? 404 : 200 });
    };
    const cache = { match: find(store), put, add: async (r: Asked) => { const res = await go(r); if (!res.ok) throw new TypeError("bad"); await put(r, res); }, keys: async () => [...store.keys()].map((k) => ({ url: ORIGIN + k })), delete: async (r: Asked) => store.delete(key(r)) };
    const caches = {
      match: async (r: Asked, o?: { ignoreSearch?: boolean }) => { for (const one of all.values()) { const hit = await find(one)(r, o); if (hit) return hit; } },
      open: async (name: string) => { if (name !== CACHE) throw new Error(`opened ${name}`); return cache; },
      keys: async () => [...all.keys()],
      delete: async (name: string) => all.delete(name),
    };
    const sandbox = {
      self: { addEventListener: (type: string, fn: Handler) => (handlers[type] = fn), location: { origin: ORIGIN }, skipWaiting() {}, clients: { claim() {} } },
      caches, fetch: go, URL, URLSearchParams, Response, Promise, Error, Date, Set, Math, Number, String,
    };
    vm.runInNewContext(sw, sandbox);
    /** What a request of the page's is answered with: `mode` "navigate" is a page being opened. */
    const ask = async (at: string, mode = "cors"): Promise<Response | null> => {
      let answer: Promise<Response> | undefined;
      handlers.fetch({ request: { url: ORIGIN + at, method: "GET", mode }, respondWith: (p: Promise<Response>) => (answer = p) });
      if (!answer) return new Response("(not handled)");
      const res = await answer.catch(() => null);
      await new Promise((r) => setTimeout(r, 0));
      return res && res.type === "error" ? null : res;
    };
    /** Its body, or null where the request fails. */
    const get = async (at: string, mode?: string) => (await ask(at, mode))?.text() ?? null;
    /** Where a page opened at this address ends up, and what is on it. */
    const visit = async (at: string): Promise<string | null> => {
      const res = await ask(at, "navigate");
      return res && res.status >= 300 && res.status < 400 ? `-> ${res.headers.get("location")!.replace(ORIGIN, "")}` : res ? res.text() : null;
    };
    /** The page posting what it loaded (`keep-static`); resolves when the worker has done with it. */
    const post = async (data: unknown) => {
      let work: Promise<unknown> = Promise.resolve();
      handlers.message({ data, waitUntil: (p: Promise<unknown>) => (work = p) });
      await work;
    };
    const on = (type: string) => async () => { let work: Promise<unknown> = Promise.resolve(); handlers[type]({ waitUntil: (p: Promise<unknown>) => (work = p) }); await work; };
    return { state, get, visit, post, install: on("install"), activate: on("activate"), store, fetched };
  }

  describe("a file", () => {
    it("it holds is answered offline, without asking the network", async () => {
      const w = boot(false, { "/icons/a.svg": "<svg>a</svg>" });
      expect(await w.get("/icons/a.svg")).toBe("<svg>a</svg>");
      expect(w.fetched).toEqual([]);
    });

    it("never stands in for another, and anything missing offline fails", async () => {
      const w = boot(false, { "/icons/a.svg": "<svg>a</svg>" });
      expect(await w.get("/icons/b.svg")).toBeNull();
      expect(await w.get("/icons/a.webp")).toBeNull();
      expect(await w.get("/icon-192.png")).toBeNull();
    });

    it("not yet held is fetched and kept under its own path", async () => {
      const w = boot(true, {});
      expect(await w.get("/icons/a.svg")).toBe("network /icons/a.svg");
      expect(await w.store.get("/icons/a.svg")?.clone().text()).toBe("network /icons/a.svg");
      w.fetched.length = 0;
      expect(await w.get("/icons/a.svg")).toBe("network /icons/a.svg");
      expect(w.fetched).toEqual([]);
    });

    it("of the build is known by the hash in its name, whatever a host puts after it, and one with no hash is not", async () => {
      const w = boot(true, { "/_next/static/chunks/1-aaaaaaaaaaaaaaaa.js?dpl=one": "kept", "/_next/static/chunks/main.js?v=1": "old" });
      expect(await w.get("/_next/static/chunks/1-aaaaaaaaaaaaaaaa.js?dpl=two")).toBe("kept");
      expect(await w.get("/_next/static/chunks/main.js?v=2")).toBe("network /_next/static/chunks/main.js");
    });
  });

  /* After one visit the page's stylesheet and scripts were never kept: they
     loaded before the worker was installed (#516 review), so a tunnel drew
     the shell as raw HTML. The page posts them; the worker keeps its own. */
  describe("what a page hands over", () => {
    it("is kept: this origin's /_next/static/ only, once, and served offline", async () => {
      const w = boot(true, {});
      await w.post({
        type: "keep-static",
        urls: [
          `${ORIGIN}/_next/static/css/app.css`,
          `${ORIGIN}/_next/static/chunks/main.js`,
          `${ORIGIN}/api/analyze`,
          `${ORIGIN}/history`,
          "https://cdn.example.test/_next/static/chunks/other.js",
          "not a url at all ::",
        ],
      });
      expect(w.fetched.sort()).toEqual(["/_next/static/chunks/main.js", "/_next/static/css/app.css"]);
      expect([...w.store.keys()].sort()).toEqual(["/_next/static/chunks/main.js", "/_next/static/css/app.css"]);
      // Posted again (a page the worker already serves): nothing is fetched twice.
      w.fetched.length = 0;
      await w.post({ type: "keep-static", urls: [`${ORIGIN}/_next/static/css/app.css`] });
      expect(w.fetched).toEqual([]);
      // Anything else posted is ignored.
      await w.post({ type: "something-else", urls: [`${ORIGIN}/_next/static/x.js`] });
      await w.post(null);
      expect(w.fetched).toEqual([]);
      w.state.online = false;
      expect(await w.get("/_next/static/css/app.css")).toBe("network /_next/static/css/app.css");
    });
  });

  /* ---------------------------------------------------------------- a build, and the next */
  const h = (what: string) => createHash("md5").update(what).digest("hex").slice(0, 16);
  const partsOf = (id: string) => ({ runtime: `/_next/static/chunks/webpack-${h(`${id} runtime`)}.js`, css: `/_next/static/css/${h(`${id} css`)}.css`, both: `/_next/static/chunks/framework-${h("framework")}.js`, late: `/_next/static/chunks/77.${h(`${id} late`)}.js`, font: `/_next/static/media/${h(`${id} font`)}-s.p.woff2` });
  const pageFile = (path: string, own: string) => `/_next/static/chunks/app${path === "/" ? "" : path}/page-${h(`${own} ${path}`)}.js`;
  /** One deploy of the app: every page names the files they all have, one of its own, and the build it is from. `own` is what changes in a page. */
  const deploy = (id: string, own = id): Net => {
    const files = partsOf(id);
    const mine = (path: string) => pageFile(path, own);
    return (at) => {
      const { pathname, searchParams } = new URL(at, ORIGIN);
      if (searchParams.has("_rsc")) return `0:{"P":null,"b":"build-of-${id}"}\n1:I["${files.both.slice(7)}","${mine(pathname).slice(7)}"]`;
      if (pathname === files.runtime) return `u=e=>"static/chunks/"+e+"."+{77:"${h(`${id} late`)}"}[e]+".js"`;
      if (pathname === files.css) return `@font-face{src:url(${files.font})}`;
      const page = pathname.match(/^\/_next\/static\/chunks\/app(.*)\/page-/);
      if (pathname.startsWith("/_next/static/")) return [files.both, files.late, files.font].includes(pathname) || (page && pathname === mine(page[1] || "/")) ? `file ${pathname}` : undefined;
      return `<html><head><link rel="stylesheet" href="${files.css}" data-precedence="next"/><script src="${files.runtime}" async=""></script><script src="${files.both}" async=""></script><script src="${mine(pathname)}" async=""></script><script src="/_next/static/chunks/polyfills-eeeeeeeeeeeeeeee.js" noModule=""></script></head><body>${id} ${pathname}<script>self.__next_f.push([1,"0:{\\"P\\":null,\\"b\\":\\"build-of-${id}\\"}"])</script></body></html>`;
    };
  };
  const loadedBy = (net: Net, path: string) => [...net(path)!.matchAll(/(?:src|href)="(\/_next[^"]+)"(?! noModule)/g)].map((m) => ORIGIN + m[1]);
  /** Ethos opened, on Today, with a network: installed, and the page has handed over what it loaded. */
  async function opened(net: Net, ahead = true, held: Record<string, string> = {}) {
    const w = boot(true, held, net);
    await w.install();
    await w.visit("/");
    await w.post({ type: "keep-static", ahead, urls: loadedBy(net, "/") });
    return w;
  }
  const on = (page: string | null) => page?.match(/<body>(.*?)<script>/)?.[1] ?? page;

  describe("a phone that has opened Ethos once", () => {
    it("can open the recorder in a tunnel, with whatever it was asked for, though it never has before", async () => {
      const w = await opened(deploy("a"));
      w.state.online = false;
      expect(on(await w.visit("/rep"))).toBe("a /rep");
      expect(on(await w.visit("/rep?boss=el-nino"))).toBe("a /rep");
      for (const u of loadedBy(deploy("a"), "/rep")) expect(await w.get(u.replace(ORIGIN, "")), u).not.toBeNull();
    });

    it("and every other page of the shell, whole", async () => {
      const w = await opened(deploy("a"));
      w.state.online = false;
      for (const u of shell) expect(on(await w.visit(u))).toBe(`a ${u}`);
    });

    it("fetches it all once a day and no more, and never what a browser with modules does not want", async () => {
      const w = await opened(deploy("a"));
      expect(w.fetched.filter((f) => f.includes("polyfills"))).toEqual([]);
      const files = w.fetched.filter((f) => f.startsWith("/_next/"));
      expect(new Set(files).size).toBe(files.length);
      w.fetched.length = 0;
      await w.post({ type: "keep-static", ahead: true, urls: loadedBy(deploy("a"), "/") });
      expect(w.fetched).toEqual([]);
      const now = Date.now();
      vi.spyOn(Date, "now").mockReturnValue(now + 25 * 3_600_000);
      try { await w.post({ type: "keep-static", ahead: true, urls: loadedBy(deploy("a"), "/") }); } finally { vi.restoreAllMocks(); }
      /* the pages are asked for again, and none of the files, which have not changed */
      expect(w.fetched.sort()).toEqual([...shell].sort());
    });

    it("two pages open at once start one run, not two", async () => {
      const net = deploy("a");
      const w = boot(true, {}, net);
      await w.install();
      w.fetched.length = 0;
      await Promise.all([1, 2].map(() => w.post({ type: "keep-static", ahead: true, urls: [] })));
      expect(w.fetched.filter((f) => f === "/rep")).toHaveLength(1);
    });

    it("on a poor link is asked for nothing more than it has loaded, and is told so: a page whose scripts are not here is not opened", async () => {
      const w = await opened(deploy("a"), false);
      expect(w.store.has("/rep")).toBe(true);
      w.state.online = false;
      expect(on(await w.visit("/"))).toBe("a /");
      expect(await w.visit("/rep")).toBe("-> /");
      expect(await w.visit("/games")).toBe("-> /");
    });

    it("and one whose link goes half way through carries on from there the next time", async () => {
      const net = deploy("a");
      const w = boot(true, {}, (at) => { if (at.startsWith("/_next/static/chunks/app/you/")) throw new TypeError("Failed to fetch"); return net(at); });
      await w.install();
      await w.post({ type: "keep-static", ahead: true, urls: loadedBy(net, "/") });
      const had = [...w.store.keys()].filter((k) => k.startsWith("/_next/"));
      expect(had.some((k) => k.includes("/app/rep/")), "the recorder is first").toBe(true);
      w.state.net = net;
      w.fetched.length = 0;
      await w.post({ type: "keep-static", ahead: true, urls: loadedBy(net, "/") });
      expect(w.fetched.filter((f) => had.includes(f))).toEqual([]);
      w.state.online = false;
      expect(on(await w.visit("/you"))).toBe("a /you");
    });

    it("with no room left gives back what it took ahead, so that a recording has it", async () => {
      const net = deploy("a");
      const w = boot(true, {}, net);
      await w.install();
      await w.post({ type: "keep-static", ahead: false, urls: loadedBy(net, "/") });
      const before = [...w.store.keys()].sort();
      w.state.room = before.length + 2;
      await w.post({ type: "keep-static", ahead: true, urls: loadedBy(net, "/") });
      expect([...w.store.keys()].sort()).toEqual(before);
    });
  });

  /* The day of the release: a phone with the last version's worker opens Ethos once and goes underground. In a browser the page is
     the new worker's before what the last one kept is gone, so "is it kept" has to mean kept by this one: asked of every cache, all
     of it was, none of it was kept again, and Today opened as raw HTML that could not be pressed. */
  describe("the open on which a new version of the worker takes over", () => {
    it("ends with everything kept by the new one, though the last one had it all", async () => {
      const net = deploy("a");
      const all = Object.fromEntries(["/", "/rep", ...["/", "/rep"].flatMap((p) => loadedBy(net, p).map((u) => u.replace(ORIGIN, "")))].map((u) => [u, net(u)!]));
      const w = boot(true, {}, net, all);
      await w.install();
      /* it is the new one's page now, and the last one's cache is still there */
      await w.visit("/");
      for (const u of loadedBy(net, "/")) await w.get(u.replace(ORIGIN, ""));
      await w.post({ type: "keep-static", ahead: true, urls: loadedBy(net, "/") });
      await w.activate();
      w.state.online = false;
      for (const u of shell) expect(on(await w.visit(u))).toBe(`a ${u}`);
      for (const u of loadedBy(net, "/")) expect(await w.get(u.replace(ORIGIN, "")), u).not.toBeNull();
    });
  });

  describe("after a deploy", () => {
    const day = async (w: Awaited<ReturnType<typeof opened>>, net: Net, n = 1) => {
      w.state.net = net;
      const now = Date.now();
      vi.spyOn(Date, "now").mockReturnValue(now + n * 25 * 3_600_000);
      try {
        await w.visit("/");
        for (const u of loadedBy(net, "/")) await w.get(u.replace(ORIGIN, ""));
        await w.post({ type: "keep-static", ahead: true, urls: loadedBy(net, "/") });
      } finally { vi.restoreAllMocks(); }
    };
    const files = (w: { store: Map<string, Response> }) => [...w.store.keys()].filter((k) => k.startsWith("/_next/"));

    it("lets the last build go: its pages, its payloads and every file nothing kept mentions", async () => {
      const w = await opened(deploy("a"));
      await w.visit("/shop");
      await w.get("/shop?_rsc=1x2y3");
      const one = files(w).length;
      for (const [i, id] of ["b", "c", "d"].entries()) await day(w, deploy(id), i + 1);
      expect(files(w)).toHaveLength(one);
      expect([...w.store.keys()].filter((k) => k.startsWith("/shop"))).toEqual([]);
      w.state.online = false;
      for (const u of shell) expect(on(await w.visit(u))).toBe(`d ${u}`);
    });

    it("keeps what the new one loads late and what only its stylesheet names: neither is in any page", async () => {
      const w = await opened(deploy("a"));
      const net = deploy("b");
      const { late, font } = partsOf("b");
      w.state.net = net;
      await w.get(late);
      await w.get(font);
      await day(w, net);
      expect(files(w)).toEqual(expect.arrayContaining([late, font]));
    });

    it("keeps a page of the new build that is not of the shell, and what it is drawn with", async () => {
      const w = await opened(deploy("a"));
      const net = deploy("b");
      w.state.net = net;
      await w.visit("/shop");
      for (const u of loadedBy(net, "/shop")) await w.get(u.replace(ORIGIN, ""));
      await day(w, net);
      w.state.online = false;
      expect(on(await w.visit("/shop"))).toBe("b /shop");
    });

    it("where only the recorder changed, the kept one is the new one", async () => {
      const w = await opened(deploy("a"));
      const next: Net = (at) => (at.startsWith("/rep") || at.startsWith("/_next/static/chunks/app/rep/") ? deploy("a", "e")(at) : deploy("a")(at));
      await day(w, next);
      w.state.online = false;
      expect(await w.visit("/rep")).toContain(pageFile("/rep", "e"));
      expect(files(w).filter((f) => f.includes("/app/rep/"))).toEqual([pageFile("/rep", "e")]);
    });
  });

  describe("a press with no network", () => {
    it("is told that it failed, never given another page: the app then goes to the address itself", async () => {
      const w = await opened(deploy("a"));
      w.state.online = false;
      expect(await w.get("/rep?boss=el-nino&_rsc=1abc2")).toBeNull();
      expect(await w.get("/history?_rsc=9zz9")).toBeNull();
      expect(await w.get("/manifest.webmanifest")).toBeNull();
    });

    it("is answered with the payload it was given last time, while its scripts are here", async () => {
      const net = deploy("a");
      const w = await opened(net);
      await w.get("/history?_rsc=9zz9");
      w.state.online = false;
      expect(await w.get("/history?_rsc=9zz9")).toContain("build-of-a");
      for (const k of [...w.store.keys()]) if (k.includes("/app/history/")) w.store.delete(k);
      expect(await w.get("/history?_rsc=9zz9")).toBeNull();
    });

    /* It was Today, whatever they had pressed (25 Dec): "The Shop needs a signal" is what they had come for. */
    it("on a page nobody kept is the page that says which one it was, and never Today", async () => {
      const w = await opened(deploy("a"));
      w.state.online = false;
      for (const at of ["/shop", "/settings/plan", "/rep/6f1d2c3a?from=today", "/lessons"]) {
        const to = await w.visit(at);
        expect(to, at).toBe(`-> /offline?for=${encodeURIComponent(at)}`);
        expect(askedFor(new URL(to!.slice(3), ORIGIN).search)).toBe(at);
        expect(on(await w.visit(to!.slice(3)))).toBe("a /offline");
      }
      expect(on(await w.visit("/"))).toBe("a /");
    });

    it("on a page nobody kept, with only what one poor link brought, is Today at Today's address", async () => {
      const w = await opened(deploy("a"), false);
      w.state.online = false;
      expect(await w.visit("/shop")).toBe("-> /");
    });

    /* A phone that has had this version's worker for hours has the shell whole, but for the page that came with this one. */
    it("is said the first time Ethos is opened on a worker that can say it, with nothing the last one kept let go of", async () => {
      const net = deploy("a");
      const w = await opened(net);
      await w.visit("/shop");
      for (const u of loadedBy(net, "/shop")) await w.get(u.replace(ORIGIN, ""));
      for (const k of [...w.store.keys()]) if (k.includes("/offline")) w.store.delete(k);
      const had = [...w.store.keys()].filter((k) => k !== "/shell-kept");
      await w.install();
      await w.post({ type: "keep-static", ahead: true, urls: loadedBy(net, "/") });
      expect([...w.store.keys()]).toEqual(expect.arrayContaining(had));
      w.state.online = false;
      expect(await w.visit("/settings/plan")).toBe("-> /offline?for=%2Fsettings%2Fplan");
      expect(on(await w.visit("/shop"))).toBe("a /shop");
    });

    /* Today sends some people on: a phone that has never done the first run (lib/walk-boot.ts), and everybody lib/account-gate.ts
       asks for an account. Sent back to it they would go round for ever, and did: forty pages in eight seconds. */
    it("never sends anybody back to Today from where Today sent them", async () => {
      const w = await opened(deploy("a"));
      w.state.online = false;
      const flags = [false, true];
      const sent = new Set([FIRST_RUN, `${FIRST_RUN}?walk=x`, SIGNED_OUT_HOME]);
      for (const signedIn of flags) for (const anonymous of flags) for (const fresh of flags) for (const young of flags) for (const ready of flags) for (const scored of flags) for (const known of flags) {
        sent.add(gateTo({ signedIn, anonymous, pendingEmail: false }, "/", fresh, { young, ready, scored, later: false, known }) ?? FIRST_RUN);
      }
      expect([...sent].map((to) => to.split("?")[0])).toEqual(expect.arrayContaining(["/signin", "/signup", NAME_PAGE]));
      for (const to of sent) expect(await w.visit(to), to).toBeNull();
    });
    it("on Today gets Today however little of it is kept, and an honest failure with nothing", async () => {
      const w = boot(false, { "/": deploy("a")("/")! });
      expect(on(await w.visit("/"))).toBe("a /");
      expect(await boot(false, {}).visit("/")).toBeNull();
    });
  });

  it("never keeps an address with something in it, nor what the app asks for behind it: a shared phone would hold it", async () => {
    const w = boot(true, {}, deploy("a"));
    await w.visit("/signin?email=someone%40example.com");
    await w.get("/signin?email=someone%40example.com&_rsc=1a2b3");
    await w.get("/rep?topic=x&_rsc=1a2b3");
    expect([...w.store.keys()]).toEqual([]);
    await w.visit("/signin");
    await w.get("/signin?_rsc=1a2b3");
    expect([...w.store.keys()]).toEqual(["/signin", "/signin?_rsc=1a2b3"]);
  });
});
