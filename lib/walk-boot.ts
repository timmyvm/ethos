/**
 * The first minute, before any JavaScript (#508, the speed audit's fixes
 * 13 and 14). Two plain strings the root layout inlines into <head>, as
 * lib/theme-boot.ts and components/Splash.tsx do, for the same reason:
 * they run before paint and before React.
 *
 * `firstRunBootScript` (fix 14) runs before the splash's script. A phone
 * that has never opened Ethos lands on `/` (the manifest's start_url);
 * Today's page used to load all of its code, start its reads and only
 * then send a first run to the introduction (app/page.tsx, which stays as
 * the fallback). This sends it before anything of Today's loads. The test
 * is lib/onboarding.ts `isFirstRun`, the same keys: no `ethos.welcomed` and
 * no stored session. A `?splash` asked of `/` is carried along. The
 * graphics boot (lib/graphics.ts) has already marked `/` alive by then,
 * and a page sent on before its code loads never says it went: the mark
 * is taken down here, or the landing would read a crash, run lite and
 * reduced, and report it (a page leaving on purpose is an end the app
 * saw, as `markGone` has it).
 *
 * `walkBootScript` (fix 13) runs after it, on /welcome only. The landing is
 * drawn by the server (app/welcome/Landing.tsx), so a first run sees it at the
 * first paint, seconds before its code has run on a phone, and its one key is a
 * real link that works in that gap. A walk the landing is not for (one
 * part way through or finished, a phone that has said it is under 16) must
 * never see it flash (#497), so this marks the page before it paints:
 *
 *  - `data-walk="landing"` only when it is certainly due: no walk
 *    carried in from another browser (`?walk=`, lib/walk-carry.ts), no "Under
 *    16", and no stored walk or one at its very start that is not finished
 *    (lib/onboarding.ts `landingDue`, read conservatively: anything else is
 *    `resume`, and it stays hidden until the walk decides);
 *  - `data-walk="resume"` otherwise: app/globals.css hides the server's
 *    landing, and the page is the plain ground until React draws the screen
 *    the walk resumes on;
 *  - `data-walk-account` when an account's session is stored: Sign in is hidden
 *    before paint (#497), as the landing drops it once React runs;
 *
 * On a landing it drew, it also lifts the splash the way
 * components/SplashLift.tsx does (its line said, the fonts, then `out` and gone),
 * since nothing under it waits for React any more, and SplashLift does nothing
 * on a splash that is no longer `on`. The sentence on the landing holds still
 * until then (app/globals.css, `data-splash`), so it is said once the splash is
 * off it and never underneath. In the iPhone app the line waits for the phone's
 * own launch screen to go, which only the app can tell, so `__said` waits too.
 *
 * A browser that blocks storage throws at its name, and is read as a phone that has
 * never opened Ethos: that is what it is, each time.
 *
 * And for visitors from a post (the launch round, site audit F3): the first-run
 * redirect carries a link's campaign tags (lib/first-touch.ts `TAG_PARAMS`) to
 * /welcome, where that file notes them; anything else in the query is still
 * dropped, as it always was.
 */

import { ALIVE_KEY } from "./graphics";
import { TAG_PARAMS } from "./first-touch";
import { UNDER_AGE_KEY } from "./age-gate";
import { WELCOMED_KEY } from "./onboarding";
import { SPLASH_LIFT_MS, SPLASH_WAIT_CAP_MS } from "./splash-timing";

/** The walk's own key (lib/answers.ts `KEY`). */
export const ONBOARDING_KEY = "ethos.onboarding";

export const firstRunBootScript = `
(function(){try{
  if (location.pathname !== '/') return;
  var keys = [];
  try { for (var i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i)); } catch (e) {}
  if (keys.indexOf(${JSON.stringify(WELCOMED_KEY)}) >= 0) return;
  for (var j = 0; j < keys.length; j++) if (/^sb-.+-auth-token$/.test(keys[j] || '')) return;
  try { localStorage.removeItem(${JSON.stringify(ALIVE_KEY)}); } catch (e) {}
  var carry = /[?&]splash\\b/.test(location.search) ? ['splash'] : [];
  var pairs = location.search.replace(/^\\?/, '').split('&');
  for (var p = 0; p < pairs.length; p++) {
    var name = pairs[p].split('=')[0];
    if (${JSON.stringify(TAG_PARAMS)}.indexOf(name) >= 0 && pairs[p].length <= 200) carry.push(pairs[p]);
  }
  location.replace('/welcome' + (carry.length ? '?' + carry.join('&') : ''));
}catch(e){}})();
`;

export const walkBootScript = `
(function(){try{
  var root = document.documentElement, S = { length: 0, getItem: function () { return null; } };
  if (location.pathname !== '/welcome') return;
  try { S = localStorage; } catch (e) {}
  var due = !/[?&]walk=/.test(location.search) && S.getItem(${JSON.stringify(UNDER_AGE_KEY)}) !== '1';
  if (due) {
    var raw = S.getItem(${JSON.stringify(ONBOARDING_KEY)});
    if (raw) {
      var w = JSON.parse(raw);
      due = !!w && typeof w === 'object' && w.done !== true && (w.step === undefined || w.step === 0);
    }
  }
  root.setAttribute('data-walk', due ? 'landing' : 'resume');
  if (!due) {
    /* Somebody who has finished and has a record is on Today. Waiting for React left the phone blank. */
    try {
      var kept = JSON.parse(S.getItem(${JSON.stringify(ONBOARDING_KEY)}) || 'null');
      var young = S.getItem(${JSON.stringify(UNDER_AGE_KEY)}) === '1';
      var account = false;
      for (var a = 0; a < S.length; a++) {
        var key = S.key(a) || '';
        if (!/^sb-.+-auth-token$/.test(key)) continue;
        try {
          var sess = JSON.parse(S.getItem(key) || 'null');
          if (sess && typeof sess.access_token === 'string' && sess.user && sess.user.is_anonymous !== true) account = true;
        } catch (e) {}
      }
      var scored = !!S.getItem('ethos.first.scored');
      if (!young && kept && kept.done === true && (account || scored)) {
        location.replace('/');
        return;
      }
    } catch (e) {}
    return;
  }
  for (var i = 0; i < S.length; i++) {
    var k = S.key(i) || '';
    if (!/^sb-.+-auth-token$/.test(k)) continue;
    try {
      var s = JSON.parse(S.getItem(k) || 'null');
      if (s && typeof s.access_token === 'string' && s.user && s.user.is_anonymous !== true) root.setAttribute('data-walk-account', '');
    } catch (e) {}
  }
  if (root.getAttribute('data-splash') !== 'on') return;
  var lift = function () {
    if (root.getAttribute('data-splash') !== 'on') return;
    root.setAttribute('data-splash', 'out');
    setTimeout(function () { root.removeAttribute('data-splash'); }, ${SPLASH_LIFT_MS});
  };
  var cap = new Promise(function (r) { setTimeout(r, Math.max(0, ${SPLASH_WAIT_CAP_MS} - performance.now())); });
  var fonts = document.fonts && document.fonts.ready ? document.fonts.ready : cap;
  Promise.all([window.__said, Promise.race([fonts, cap])]).then(lift);
}catch(e){}})();
`;
