/**
 * Service worker. The daily loop has to survive a tunnel: a phone that has
 * opened Ethos once can open it again with no network and record, from Today,
 * a lesson, a game or the boss, and what it recorded sends itself later
 * (lib/rep-outbox.ts). Four screens say so, so it has to be true:
 * scripts/check-offline.mjs holds it on a real build, lib/sw-shell.test.ts
 * holds each rule. /api/analyze is never cached: a recording that can't reach
 * the engine should fail honestly rather than return stale numbers.
 *
 * CACHE goes up when something kept by an earlier build must never be
 * drawn or run again: activate deletes every other cache. Assets are served
 * cache-first, so a file changed at its old path (a re-toned .svg, a new
 * icon) reaches nobody who holds the old one until it does. v29: the new
 * system. Demos is drawn in code, so none of his pictures are kept any more,
 * and v29 empties every phone of the furry ones and of the pages, styles and
 * scripts that drew them.
 * The worker itself registers once the first screen is drawn
 * (components/ServiceWorker.tsx), not beside it.
 */
const CACHE = "ethos-v29";

/* The places, the recorder, and what one press from them can do with no network. */
const SHELL = [
  "/",
  "/games",
  "/history",
  "/you",
  "/rep",
  "/boss",
  "/interview",
  "/settings",
  /* What any other page is with no network: it says which one. */
  "/offline",
  /* Not Hostile Q&A or Upload: neither is anything without the server, and offline
     their keys in Games are down.
     Not "/lessons": it only sends people on to Today with the lessons up, and a page
     kept by way of a redirect is one a browser refuses to open offline. No lesson has a
     picture of its own to keep: a lesson is drawn as a record (components/record). */
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      /*
       * One at a time, NOT addAll. addAll is atomic: a single 404 in
       * SHELL rejects the whole thing and the offline shell ends up
       * empty, and the .catch() here used to swallow exactly that.
       * One of Demos's poses had been deleted in #249 and left in this
       * list, so every install since then cached nothing at all.
       */
      .then((c) =>
        Promise.all(SHELL.map((u) => c.add(u).catch(() => {})))
          /* A new worker can have a page the last one had not (lib/sw-shell.test.ts), so what
             that one kept whole today is looked over again. Nothing it kept is let go of. */
          .then(() => c.delete(KEPT))
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

/**
 * The page's own build files (#516 review). The worker installs after the
 * first screen is drawn, so the stylesheet, fonts and scripts that screen
 * loaded came before it and never passed through the fetch handler: a
 * phone that had opened the app once held its pages offline but not
 * their CSS or JS, and drew them as raw HTML (every flat mark black). The
 * page posts what it loaded from /_next/static/ once the worker is
 * active (components/ServiceWorker.tsx), and each is kept as the fetch
 * handler keeps an asset: this origin's build files only, a good answer
 * only, nothing fetched twice. Those files are hashed, so a file kept
 * never goes stale.
 *
 * With `ahead` it goes on to the rest of the shell, the recorder first of all:
 * a phone that has never opened it must be able to in a tunnel.
 */
self.addEventListener("message", (e) => {
  const data = e.data;
  if (!data || data.type !== "keep-static" || !Array.isArray(data.urls)) return;
  const own = [];
  for (const u of data.urls.slice(0, 200)) {
    try {
      const url = new URL(u, self.location.origin);
      if (url.origin === self.location.origin && url.pathname.startsWith("/_next/static/")) own.push(url.href);
    } catch {}
  }
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) =>
        Promise.all(
          own.map((href) =>
            kept(href)
              .then((hit) => hit || fetch(href).then((res) => (res.ok ? c.put(href, res) : undefined)))
              .catch(() => {})
          )
        ).then(() => {
          if (!data.ahead) return undefined;
          keeping = keeping || keepShell(c, own).finally(() => { keeping = null; });
          return keeping;
        })
      )
      /* the network went, or there was no room: what is whole is kept, and the next open tries for the rest */
      .catch(() => {})
  );
});

/**
 * What this version has kept at an address. Never asked of every cache: a page becomes this
 * worker's before what the last one kept has gone, and what is only there is about to be lost.
 * A build file's name has a hash of what is in it, so that one is the right one whatever its
 * query (a host can put ?dpl= on them all, new with each deploy).
 */
const HASH = /[0-9a-f]{16}/;
async function kept(url) {
  const c = await caches.open(CACHE);
  return (await c.match(url)) || (url.includes("?") && HASH.test(url) ? c.match(url, { ignoreSearch: true }) : undefined);
}

/** The build files a page is drawn with. A page has them in its tags; a payload, which is a page as the app itself asks for it (?_rsc=), only names its scripts. */
function drawnWith(text) {
  const tags = [...text.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="(\/_next\/static\/[^"]+)"[^>]*>/g)].filter((t) => !/nomodule/i.test(t[0]));
  return [...new Set(tags.length ? tags.map((t) => t[1].replace(/&amp;/g, "&")) : (text.match(/static\/chunks\/[^"\\]+\.js/g) || []).map((f) => `/_next/${f}`))];
}

/** When the shell was last kept whole, and the run that is on. */
const KEPT = "/shell-kept";
const DAY_MS = 86_400_000;
let keeping = null;

/**
 * Every page of the shell with all it is drawn with, one after another so that nothing
 * else waits for them, and at most once a day: the first time that is the recorder's
 * scripts and little more, and after that only what a deploy has changed.
 */
async function keepShell(c, loaded) {
  const at = await c.match(KEPT);
  if (at && Math.abs(Date.now() - Number(await at.text())) < DAY_MS) return;
  const took = [];
  try {
    for (const path of ["/rep", ...SHELL.filter((p) => p !== "/rep")]) {
      const page = await fetch(path);
      if (!page.ok || page.redirected) throw new Error(path);
      for (const f of drawnWith(await page.clone().text())) {
        if (await kept(f)) continue;
        const got = await fetch(f);
        if (!got.ok) continue;
        await c.put(f, got);
        took.push(f);
      }
      await c.put(path, page);
    }
  } catch (err) {
    /* A full phone: what this took is given back, because a recording waiting to be sent needs the room more. */
    if (err && err.name === "QuotaExceededError") await Promise.all(took.map((f) => c.delete(f)));
    throw err;
  }
  await letGo(c, loaded);
  await c.put(KEPT, new Response(String(Date.now())));
}

/** Which build a page or a payload is from, as the framework writes it into each. */
const buildOf = (text) => (text.match(/\\?"b\\?":\\?"([\w-]{8,})\\?"/) || [])[1];

/**
 * Every deploy leaves a copy of most of the app behind, so what is from an earlier one
 * goes: its pages, and then each file that nothing kept mentions. What a page loads late
 * is in no page, only in the runtime's own list, and a font can be in a stylesheet alone,
 * so those two are read as well.
 */
async function letGo(c, loaded) {
  const all = (await c.keys()).map((r) => ({ r, url: new URL(r.url) }));
  const text = async (r) => (await c.match(r)).text();
  const now = buildOf(await (await c.match("/rep")).text());
  const said = new Set(loaded.map((u) => (u.match(HASH) || [])[0]));
  const mark = (t) => { for (const h of t.match(/[0-9a-f]{16}/g) || []) said.add(h); };
  for (const { r, url } of all) {
    if (/\.\w+$/.test(url.pathname) || url.pathname === KEPT) continue;
    const page = await text(r);
    if (buildOf(page) === now || (!url.search && SHELL.includes(url.pathname))) mark(page);
    else await c.delete(r);
  }
  const files = all.filter(({ url }) => url.pathname.startsWith("/_next/static/") && HASH.test(url.pathname));
  const named = ({ url }) => said.has(url.pathname.match(HASH)[0]);
  for (const f of files) if (named(f) && /\/webpack-|\.css$/.test(f.url.pathname)) mark(await text(f.r));
  for (const f of files) if (!named(f)) await c.delete(f.r);
}

/**
 * A server-sent reminder (web push). The payload carries the words; the
 * server already decided the honest day and hour (/api/push/cron), so
 * this only has to show it.
 */
self.addEventListener("push", (e) => {
  // The fallback says what lib/reminder-copy.ts says with no take to quote.
  let payload = {
    title: "Demos saved you a topic",
    body: "About a minute. Demos does the counting.",
    url: "/",
  };
  try {
    payload = { ...payload, ...e.data.json() };
  } catch {}
  e.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icon-192.png",
      // Android's status bar draws the shape of this and none of its colour.
      badge: "/badge-96.png",
      tag: "ethos-daily",
      data: { url: payload.url },
    })
  );
});

/**
 * A tapped reminder goes straight to the recording the server worked out, the
 * same one the record on Today would start (app/api/push/cron). One that came
 * with no address opens Today itself, which is one key that starts it: a bare
 * /rep knows nothing of where anybody has got to.
 */
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  // Only ever a page of this app, whatever the payload said.
  let url = "/";
  try {
    const u = new URL((e.notification.data && e.notification.data.url) || "/", self.location.origin);
    if (u.origin === self.location.origin) url = u.pathname + u.search + u.hash;
  } catch {}
  e.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((list) => {
        for (const client of list) {
          if ("focus" in client) {
            if ("navigate" in client) client.navigate(url);
            return client.focus();
          }
        }
        return self.clients.openWindow(url);
      })
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  // Only this app's own files are ever kept. Another origin's answer
  // (the Supabase project's data and signed recordings) goes straight to
  // the network. The test used to be the word "supabase" in the host,
  // which a project on its own domain would not have had.
  if (url.origin !== self.location.origin) return;
  // Never serve a cached score.
  if (url.pathname.startsWith("/api/")) return;

  /*
   * Vercel's own endpoints (Speed Insights' script and its vitals
   * beacon). Telemetry is not app shell: cached, the script would
   * outlive every deploy that fixed it, and an offline miss here should
   * be a dropped measurement rather than a rejected request.
   */
  if (url.pathname.startsWith("/_vercel/")) return;

  /*
   * The on-device pose runtime is ~25MB of WASM plus a 5.5MB model.
   * Left to the rules below it would land in the cache whole: a
   * quota error on a mid-range phone, and an eviction that takes the
   * shell down with it. The browser's own HTTP cache handles repeat
   * loads perfectly well; a first video recording in a tunnel simply
   * reports Voice + Video as unavailable, which is the honest answer.
   */
  if (url.pathname.startsWith("/pose/")) return;

  // Network-first for pages so a deploy is picked up immediately;
  // cache-first for static assets.
  const isAsset = /\.(webp|png|svg|woff2?|css|js)$/.test(url.pathname);
  // The kit's one sampled layer (public/sound/air.<hash8>.mp3, plan
  // 5.4) is an asset too: its path carries its content hash, so a
  // re-cut is a new path and needs no CACHE bump. Never in SHELL: a
  // phone with Sound off fetches nothing.
  const isSound = /^\/sound\/[\w.-]+\.mp3$/.test(url.pathname);

  if (isAsset || isSound) {
    e.respondWith(
      kept(e.request.url).then(
        (hit) =>
          hit ||
          fetch(e.request)
            .then((res) => {
              // Only a good answer is kept: a 404 or 500 stored here was
              // served from the cache until the next version.
              if (res.ok) {
                const copy = res.clone();
                caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
              }
              return res;
            })
      )
    );
    return;
  }

  // A page opened with something in its query (a sign-in link's ?email=)
  // is served and never kept, nor is its payload (Next's own ?_rsc=): the
  // cache would hold that address on a shared phone, and a copy of the
  // recorder for every topic there is. Offline it falls back to the page
  // without the query.
  const asked = new URLSearchParams(url.search);
  asked.delete("_rsc");
  const keep = !asked.toString();
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok && keep) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => offline(e.request, url))
  );
});

/** A page without its scripts is a picture of one: nothing on it can be pressed. So it is given only when they are here. */
async function whole(page) {
  if (!page) return undefined;
  const files = drawnWith(await page.clone().text()).filter((f) => !f.includes(".woff2"));
  const here = await Promise.all(files.map(kept));
  return here.every(Boolean) ? page : undefined;
}

async function offline(request, url) {
  const c = await caches.open(CACHE);
  const same = await whole(await c.match(request));
  if (same) return same;
  /* The app, asking for what is behind a press. Told that it failed, it goes to the address
     itself and is answered below; given Today's page, as it used to be, it went to Today,
     and held on to that for five minutes after the network was back. */
  if (request.mode !== "navigate") return Response.error();
  const page = await whole(await c.match(url.pathname));
  if (page) return page;
  if (url.pathname === "/") return (await c.match("/")) || Response.error();
  /* Where Today itself sends somebody (lib/account-gate.ts) fails and stays failed: sent back to Today, the two would go round for ever. */
  if (/^\/(?:welcome|signin|signup)\b/.test(url.pathname)) return Response.error();
  /* Nobody kept it, and it says so itself: "The Shop needs a signal", with the tabs under it (app/offline), and it goes on to the Shop when there is a network. It has an address of its own, because the app holds what it has drawn at one for minutes: at the Shop's, that would have been the Shop. Where that page is not here either (a link so poor that nothing was asked for ahead) it is Today. */
  const says = await whole(await c.match("/offline"));
  return Response.redirect(`${self.location.origin}/${says ? `offline?for=${encodeURIComponent(url.pathname + url.search)}` : ""}`);
}
