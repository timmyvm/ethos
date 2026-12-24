import type { CSSProperties } from "react";
import { SENTENCE } from "@/components/press/sentence";
import { Wordmark } from "@/components/press/Wordmark";
import { LAUNCH_SHELL } from "@/lib/native";
import { SPLASH_LATE_MS, SPLASH_REST_MS, SPLASH_WAIT_CAP_MS } from "@/lib/splash-timing";

/** `--go`, for the one place CSS does not reach: the bar over the page. */
const GO = "#f5600a";

/**
 * The way in: the name, white on orange, and the line under it saying
 * something once. Then the whole of it lifts off the page.
 *
 * It is plain server markup, painted in the first frame before any
 * JavaScript, and the head script below decides whether it shows at all by
 * stamping `data-splash="on"` on <html> before paint. Without that attribute
 * the CSS keeps it `display: none`, so a marketing page, a crawler or a second
 * tab never sees it. The line is CSS from the first paint, so it is being said
 * while the app is still on its way.
 *
 * Once a tab. A cold launch of the installed app is a new tab and gets it; a
 * reload or a route change inside the tab does not, because a brand moment on
 * every refresh is a toll, not a welcome.
 *
 * `SplashLift` (components/SplashLift.tsx) lifts it once React has hydrated,
 * the fonts are in, the line is said and Today's numbers are drawn. If that
 * never runs, the CSS fades it out on its own (app/globals.css, `.splash`).
 *
 * The line is seen whole or not at all (lib/splash-timing.ts): a page that comes late
 * to a browser's tab has none of this.
 *
 * IN THE iPHONE APP the phone's own launch screen is up first, and it is in the
 * binary, where no deploy reaches it. From `LAUNCH_SHELL` on it is this same
 * orange with the same name in the same place (native/ios), so the one becomes
 * the other and the line starts when it does. Before that it is the old white
 * one with a photograph-like Demos on it, and orange after white is a flash:
 * there the way in stays on the page's own ground, with the name and nothing
 * else (`data-launch="old"`).
 */
export function Splash() {
  return (
    <div className="splash" aria-hidden="true">
      <Wordmark size={78} color="currentColor" />
      <div className="line">
        {SENTENCE.map((h, i) => <i key={i} style={{ "--h": Math.round(h * 100) / 100, "--k": i } as CSSProperties} />)}
      </div>
    </div>
  );
}

/**
 * Runs in <head> before paint. Skips the pages a stranger lands on (the
 * marketing pages, auth links from an email), a tab that has already seen it,
 * automated browsers, so the look and check scripts photograph the app rather
 * than the splash, and somebody who asked for less motion: with the line stood
 * still it is a flash of orange. `?splash` brings it back for a camera that wants
 * it. A browser that will not remember it has been seen has none, or it would
 * come up on every page. In the iPhone app it also says which launch screen came
 * before it.
 *
 * `__said` is the line, said: the last of its bars says when it is up. Late is
 * asked twice, here and on the very first frame, because a stylesheet that takes
 * its time holds that frame back and not this script.
 *
 * The bar a browser draws over the page is part of the way in while it is up:
 * the same orange, whoever sets it meanwhile (components/Theme.tsx, as the page
 * wakes), and the page's own from the moment it lifts, or fades by itself
 * because nothing came to lift it (`splash-fallback`, over by 2.9 seconds).
 */
export const splashBootScript = `
(function(){try{
  var q = /[?&]splash\\b/.test(location.search), root = document.documentElement, ua = navigator.userAgent || '';
  if (!q) {
    if (/^\\/(about|privacy|terms|auth)(\\/|$)/.test(location.pathname)) return;
    if (sessionStorage.getItem('ethos.splash')) return;
    if (navigator.webdriver) return;
  }
  sessionStorage.setItem('ethos.splash', '1');
  if (!q && root.getAttribute('data-motion') === 'reduce') return;
  var tab = !q && !/\\bEthosApp\\//.test(ua) && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches;
  var late = function () { return tab && performance.now() > ${SPLASH_LATE_MS}; };
  if (late()) return;
  if (/\\bEthosApp\\//.test(ua)) {
    var m = /\\bEthosApp\\/(\\d+(?:\\.\\d+)*)/.exec(ua), have = m ? m[1].split('.') : [], want = ${JSON.stringify(LAUNCH_SHELL.split(".").map(Number))}, old = false;
    for (var i = 0; i < Math.max(have.length, want.length); i++) {
      var a = +(have[i] || 0), b = want[i] || 0;
      if (a !== b) { old = a < b; break; }
    }
    root.setAttribute('data-launch', old ? 'old' : 'new');
  }
  root.setAttribute('data-splash', 'on');
  window.__said = new Promise(function (said) {
    var heard = function (e) {
      if (e.animationName !== 'splash-say' || e.target.nextSibling) return;
      document.removeEventListener('animationend', heard, true);
      setTimeout(said, ${SPLASH_REST_MS});
    };
    document.addEventListener('animationend', heard, true);
    requestAnimationFrame(function () {
      if (late()) root.removeAttribute('data-splash');
      setTimeout(said, ${SPLASH_WAIT_CAP_MS});
    });
  });
  var bar = document.querySelector('meta[name="theme-color"]');
  if (!bar || root.getAttribute('data-launch') === 'old') return;
  var over = false, paint = function () {
    var on = !over && root.getAttribute('data-splash') === 'on', want = on ? '${GO}' : root.getAttribute('data-theme') === 'dark' ? '#121212' : '#ffffff';
    if (bar.getAttribute('content') !== want) bar.setAttribute('content', want);
    if (!on) eye.disconnect();
  }, eye = new MutationObserver(paint);
  eye.observe(root, { attributes: true, attributeFilter: ['data-splash'] });
  eye.observe(bar, { attributes: true, attributeFilter: ['content'] });
  setTimeout(function () { over = true; paint(); }, 2900);
  paint();
}catch(e){}})();
`;
