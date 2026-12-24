/**
 * One page into another, a frame at a time (components/press/carry.ts). The move is the
 * phone's own animations and a few timers. With both of them held it can be looked at
 * anywhere in it, for as long as it takes, and a slow machine sees what a fast phone does.
 * For scripts/check-carry.mjs, look-today.mjs and look-results.mjs.
 *
 *   await holdable(context);       before anything is opened
 *   await hold(page);              the next crossing stops in its first frame
 *   ... press what crosses ...
 *   await crossed(page);           it is there, and nothing on it has moved yet. False where it was a plain change of page
 *   await at(page, 120);           120 ms in
 *   await drawn(page);             what is seen of the record, the key and him, and where
 *   await letGo(page);             and on, by itself
 */

/** how long a crossing is (carry.ts THERE_MS): by now everything is where it goes, and is put back whole */
export const THERE_MS = 440;

function clock() {
  const st = window.setTimeout.bind(window), ct = window.clearTimeout.bind(window);
  const html = () => document.documentElement;
  let on = false, now = 0, id = -1, from = "";
  /** timers and animations begun since it was held, by when; and the timers let go since, which can still be called off */
  const timers = new Map(), moves = new Map(), gone = new Map();
  const held = () => on && (location.pathname !== from || !!html()?.dataset.crossing);
  window.setTimeout = (fn, ms = 0, ...a) => { if (!held() || typeof fn !== "function") return st(fn, ms, ...a); timers.set(id, { due: now + ms, fn: () => fn(...a) }); return id--; };
  window.clearTimeout = (n) => { if (!timers.delete(n)) ct(gone.get(n) ?? n); };
  /* what is new has begun just now, however long the machine took to say so */
  const catchUp = () => {
    for (const a of document.getAnimations()) if (!moves.has(a)) { moves.set(a, now); a.pause(); }
    for (const [a, t0] of moves) a.currentTime = now - t0;
  };
  /** React has drawn what a timer asked for, and the phone has begun whatever moves for it */
  const answered = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => st(r, 0))));
  window.__carry = {
    hold() { on = true; now = 0; from = location.pathname; timers.clear(); moves.clear(); window.__carried = false; },
    /* a timer may begin a move, and what it begins starts at its own time */
    async at(ms) {
      for (;;) {
        const next = [...timers].filter(([, t]) => t.due <= ms).sort((a, b) => a[1].due - b[1].due)[0];
        if (!next) break;
        timers.delete(next[0]); now = Math.max(now, next[1].due); catchUp(); next[1].fn();
        await answered(); catchUp();
      }
      now = ms; catchUp();
    },
    go() { on = false; for (const [n, t] of timers) gone.set(n, st(t.fn, Math.max(0, t.due - now))); timers.clear(); for (const [a] of moves) if (a.playState === "paused") a.play(); moves.clear(); },
  };
  new MutationObserver(() => { if (held() && html().dataset.crossing) { window.__carried = html().dataset.crossing; catchUp(); } }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-crossing"] });
}

export const holdable = (context) => context.addInitScript(clock);
export const hold = (page) => page.evaluate(() => window.__carry.hold());
export const at = (page, ms) => page.evaluate((ms) => window.__carry.at(ms), ms);
export const letGo = (page) => page.evaluate(() => window.__carry.go());

/** Which kind of crossing it was, once its first frame is there. False when they got to `path` and nothing was carried. */
export async function crossed(page, path) {
  await page.waitForFunction((path) => window.__carried || (location.pathname === path && document.querySelector(path === "/rep" ? ".rec" : ".rc") && !document.querySelector("[data-results], .walk-him")), path, { timeout: 40_000 });
  return page.evaluate(() => window.__carried || false);
}

/** Everything of a kind that can be seen, with the box it is drawn in. There is one of each, or somebody is seeing double. */
export const drawn = (page) => page.evaluate(() => {
  const seen = (e) => {
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    if (cs.visibility === "hidden" || r.width < 1 || r.height < 1 || r.top > innerHeight || r.bottom < 0) return null;
    let o = 1;
    for (let p = e; p; p = p.parentElement) o *= Number(getComputedStyle(p).opacity);
    return o < 0.02 ? null : { box: [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 100) / 100), o: Math.round(o * 100) / 100 };
  };
  const all = (what) => [...document.querySelectorAll(what)].map(seen).filter(Boolean);
  const press = document.querySelector("button.rc-disc, .rec");
  return {
    path: location.pathname, crossing: document.documentElement.dataset.crossing ?? null,
    record: all(".rc"), him: all(".flow .demos"),
    /* the one they talk with: the label on the record, the round one, and what the first run's wide one is on the way to it */
    key: all(".rc-paper, .rec, .last-key"),
    /* the minute nobody has said yet: the row, or the dots of it on their way; and the wide key of the first run */
    line: all(".walk-line > i:first-child, .minute .line > i:first-child, .last-dots > i:first-child"),
    wide: all(".flow:has(.walk-line) > .shelf > .key"),
    /* and whether a finger can use it */
    ready: !!press && press.getAttribute("aria-disabled") !== "true" && getComputedStyle(press).pointerEvents !== "none",
  };
});

/** What a crossing leaves behind it, which is nothing. */
export const left = (page) => page.evaluate(() => [
  document.documentElement.dataset.crossing && "it is still crossing",
  document.querySelector(".last-page, .last-dots, .last-key, .last-word") && "something of the last page is still there",
  document.querySelector(".flow [style*='visibility: hidden']") && "something is still hidden",
  document.querySelectorAll(".flow").length !== 1 && `${document.querySelectorAll(".flow").length} pages at once`,
].filter(Boolean));

/** How far apart two boxes are, at whichever side is furthest. */
export const apart = (a, b) => (a && b ? Math.round(Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[0] + a[2] - b[0] - b[2]), Math.abs(a[1] + a[3] - b[1] - b[3])) * 100) / 100 : Infinity);
