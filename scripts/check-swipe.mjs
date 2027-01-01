/**
 * The swipe between the tabs, checked with a finger (DECISIONS #457,
 * components/TabSwipe.tsx, lib/tab-swipe.ts).
 *
 * Drives real touch events through CDP and reads where the page, the
 * neighbour's pane and the bar's well actually are. What it holds:
 * the page follows the finger 1:1 with its neighbour beside it and the
 * well under the same thumb, and held there while the finger drifts
 * up and down, with no scroll and no jump (#465); nothing navigates
 * until the motion lands;
 * a throw goes, a short pull comes home, a flick back cancels, a thumb
 * rolling back as it lifts still lands (#466); the ends
 * of the bar give and return; up and down is still the page's scroll;
 * the screen's edges, a field, a sheet and a detail page are not the
 * swipe's; a landing can be caught and turned round; reduced motion
 * moves the app without moving the page; and at rest nothing is left
 * behind.
 *
 * Against a BUILD (a tab not opened yet slides in as it would open,
 * which only a build draws; components/TabPictures.tsx). Against a dev
 * server (LOOK_BASE on 3123) everything else is held the same and that one is said to be skipped:
 *
 *   export NEXT_DIST_DIR=.next-swipe NEXT_PUBLIC_SUPABASE_URL=http://supabase.local \
 *     NEXT_PUBLIC_SUPABASE_ANON_KEY=anon
 *   npx next build && npx next start -p 3124
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     node scripts/check-swipe.mjs [follow] [handoff] [flick] [ends] [scroll] [not] [catch] [bar] [reduced] [held] [short] [roll]
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { seed, session, supabaseRoute } from "./look-fixtures.mjs";

const BASE = process.env.LOOK_BASE ?? "http://localhost:3124";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** No build to paint a tab nobody has opened: it slides in as bare ground (lib/tab-stand-in.ts wantFirstPaint). */
const DEV = /:3123\b/.test(BASE);
const ONLY = process.argv.slice(2);
const want = (leg) => ONLY.length === 0 || ONLY.includes(leg);
const findings = [];
const ok = (name, pass, detail = "") => {
  findings.push({ name, pass });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};
const near = (a, b, by = 1.5) => Math.abs(a - b) <= by;

const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });

async function phone({ reduced = false } = {}) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    locale: "en-AU", timezoneId: "Australia/Melbourne", colorScheme: "light", serviceWorkers: "block",
  });
  await context.route("http://supabase.local/**", supabaseRoute);
  await context.addInitScript(seed, { theme: "light", session });
  if (reduced) {
    await context.addInitScript(() => {
      try {
        const p = JSON.parse(localStorage.getItem("ethos.prefs") ?? "{}");
        localStorage.setItem("ethos.prefs", JSON.stringify({ ...p, reducedMotion: true }));
      } catch {}
    });
  }
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", page.url(), e.message.slice(0, 140)));
  const cdp = await context.newCDPSession(page);
  const send = (type, x, y) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }] });
  /* High on the page by default: on Today a finger on the record turns the record (data-no-swipe). */
  const finger = {
    down: (x, y = 150) => send("touchStart", x, y),
    /** Straight moves a frame apart; `gap` ms between them sets the speed. */
    async move(from, to, { y = 150, y2 = y, steps = 8, gap = 16 } = {}) {
      for (let i = 1; i <= steps; i++) {
        await send("touchMove", from + ((to - from) * i) / steps, y + ((y2 - y) * i) / steps);
        await sleep(gap);
      }
    },
    up: () => send("touchEnd", 0, 0),
  };
  /** Where everything is, read off the screen. */
  const where = () =>
    page.evaluate(() => {
      const x = (el) => (el ? new DOMMatrixReadOnly(getComputedStyle(el).transform).m41 || 0 : null);
      const pg = document.querySelector("[data-page]");
      const pane = document.querySelector(".swipe-pane");
      const clip = document.querySelector(".swipe-clip");
      const well = document.querySelector(".nav-well");
      return {
        path: location.pathname,
        page: x(pg),
        pageInline: pg?.getAttribute("style") ?? "",
        pageClass: pg?.className ?? "",
        pane: x(pane),
        paneShown: !!clip && !clip.hidden,
        paneKind: pane?.dataset.kind ?? null,
        down: !!document.querySelector("[data-page] [data-down]"),
        paneText: (pane?.innerText ?? "").replace(/\s+/g, " ").slice(0, 200),
        paneKids: pane?.childElementCount ?? 0,
        well: x(well),
        step: well ? parseFloat(getComputedStyle(well).width) : 0,
        moving: [pg, pane, well].some((el) => el && el.getAnimations().some((a) => !(a instanceof CSSTransition))),
        swiping: !!document.querySelector(".swipe-root[data-swiping]"),
        // The tab the bar draws lit, and the one it names as the page.
        lit: [...document.querySelectorAll('nav[aria-label="Sections"] a')].findIndex((a) => a.hasAttribute("data-lit")),
        named: [...document.querySelectorAll('nav[aria-label="Sections"] a')].findIndex((a) => a.getAttribute("aria-current") === "page"),
        scrollY: Math.round(window.scrollY),
        // How far down the neighbour's picture stands in its pane.
        paneScroll: Math.round(pane?.scrollTop ?? 0),
      };
    });
  const open = async (path) => {
    /* A dev server under load now and then hands over a page that never wakes: asked again. */
    for (let i = 0; i < 6; i++) {
      await page.goto(`${BASE}${path}`).catch(() => {});
      if (await page.waitForFunction(() => window.__press === true, null, { timeout: 12000 }).then(() => true, () => false)) break;
      await sleep(2500);
    }
    await page.waitForSelector("main");
    await page.waitForFunction(() => !document.querySelector("main .skeleton"), null, { timeout: 60000 });
    // Past the idle moment the neighbours nobody has opened are drawn.
    await sleep(3200);
  };
  const landed = async (path, ms = DEV ? 30000 : 4000) => {
    await page.waitForFunction((p) => location.pathname === p, path, { timeout: ms }).catch(() => {});
    await sleep(1400);
    return where();
  };
  return { context, page, finger, where, open, landed };
}

/* ---- 1. The page follows the finger, its neighbour beside it ------------- */
if (want("follow")) {
  const p = await phone();
  await p.open("/");
  const rest = await p.where();
  ok("at rest nothing of the swipe is on the page", !rest.paneShown && rest.paneKids === 0 && rest.pageInline === "" && !rest.swiping, JSON.stringify({ shown: rest.paneShown, kids: rest.paneKids, inline: rest.pageInline }));
  await p.finger.down(300);
  await p.finger.move(300, 180);
  await sleep(120);
  const held = await p.where();
  // 120px of travel, less the 10 that decided it was a swipe.
  ok("the page is under the finger, 1:1", near(held.page, -110), `page at ${held.page}`);
  ok("its neighbour is beside it, a page's width to the right", held.paneShown && near(held.pane, held.page + 390), `pane at ${held.pane}`);
  /* a build's alone: under next dev it is bare ground (components/TabPictures.tsx) */
  if (DEV) console.log("SKIP  the neighbour nobody has opened is Games as it would open, with what this phone knows on it (a build's alone)");
  else ok("the neighbour nobody has opened is Games as it would open, with what this phone knows on it", held.paneKind === "drawn" && /Games/.test(held.paneText) && /This week’s boss/.test(held.paneText) && /Interrupted/.test(held.paneText), `${held.paneKind}: ${held.paneText.slice(0, 90)}`);
  ok("the bar's well is under the same thumb", near(held.well, (110 / 390) * held.step, 0.8), `well at ${held.well?.toFixed(1)} of a ${held.step.toFixed(1)} step`);
  ok("nothing has navigated while the finger is down", held.path === "/");
  ok("the button under the finger is not held down by a swipe", held.swiping && !held.down);
  ok("the bar still lights the tab the finger has not left", held.lit === 0 && held.named === 0, `lit ${held.lit}`);
  await p.finger.move(180, 60);
  await p.finger.up();
  const there = await p.landed("/games");
  ok("let go past 15% of the way, it lands on the next tab", there.path === "/games");
  ok("and leaves nothing behind", !there.paneShown && there.paneKids === 0 && there.pageInline === "" && !there.moving && !there.swiping, JSON.stringify({ shown: there.paneShown, kids: there.paneKids, inline: there.pageInline, moving: there.moving }));
  ok("the page it carried in plays no second push", !/push-(left|right)/.test(there.pageClass), there.pageClass);
  ok("the well is on Games", near(there.well, there.step), `well at ${there.well}`);
  ok("and Games is the tab lit and named", there.lit === 1 && there.named === 1, `lit ${there.lit}, named ${there.named}`);

  /* ---- 2. Back toward a tab already seen: its own picture ----------------- */
  await p.finger.down(90);
  await p.finger.move(90, 200);
  await sleep(120);
  const back = await p.where();
  ok("a tab left a moment ago slides in as it was left", back.paneKind === "seen" && /Talk/.test(back.paneText), `${back.paneKind}: ${back.paneText.slice(0, 50)}`);
  ok("from the left, a page's width behind", near(back.pane, back.page - 390), `page ${back.page}, pane ${back.pane}`);
  /* ---- 3. A short pull comes home ----------------------------------------- */
  await p.finger.move(200, 150, { gap: 40 });
  await sleep(200);
  await p.finger.up();
  await sleep(1200);
  const home = await p.where();
  ok("a pull that stops short of 15% comes home", home.path === "/games" && home.page === 0 && !home.paneShown && home.pageInline === "", JSON.stringify({ path: home.path, page: home.page, shown: home.paneShown }));
  ok("with the well back on its tab", near(home.well, home.step), `well at ${home.well}`);

  /* ---- 4. A tap on the bar afterwards is an ordinary tab change ----------- */
  await p.page.locator('nav[aria-label="Sections"] a[href="/"]').tap();
  await p.page.waitForFunction(() => location.pathname === "/");
  const tapped = await p.page.evaluate(() => document.querySelector("[data-page]")?.className ?? "");
  // Tab to tab is a swap in place since #443: a tap has no travel, a swipe is the finger's.
  ok("a tab tapped after a swipe swaps in place, with no push", !/push-(left|right)/.test(tapped), tapped);
  await p.context.close();
}

/* ---- 4b. The picture lets go of a page that has already arrived ------------ */
if (want("handoff")) {
  /* There and back: Today returns as it was left, and its own page
     mounts under that picture. The picture is the tab, so the page under
     it must have nothing still arriving when it takes the picture's place,
     and it takes it in one frame: the screen is never half of each. */
  const p = await phone();
  await p.open("/");
  await p.finger.down(300);
  await p.finger.move(300, 60);
  await p.finger.up();
  await p.landed("/games");
  await p.page.evaluate(() => {
    window.__handoff = null;
    let kind = null, faint = 0;
    const tick = () => {
      const pane = document.querySelector(".swipe-clip:not([hidden]) .swipe-pane");
      const pg = document.querySelector("[data-page]");
      if (pane) { kind = pane.dataset.kind; if (Number(getComputedStyle(pane).opacity) < 1) faint++; }
      if (!pane && kind && pg) {
        const arriving = pg
          .getAnimations({ subtree: true })
          .filter((a) => a.playState === "running" && Number.isFinite(Number(a.effect?.getComputedTiming().endTime)));
        window.__handoff = {
          kind,
          faint,
          path: pg.getAttribute("data-page"),
          arriving: arriving.length,
          placeholders: pg.querySelectorAll(".skeleton").length,
        };
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await p.finger.down(90);
  await p.finger.move(90, 330);
  await p.finger.up();
  const home = await p.landed("/");
  const handoff = await p.page.evaluate(() => window.__handoff);
  ok(
    "a tab's own picture lets go only of a page that has arrived",
    home.path === "/" && handoff?.kind === "seen" && handoff.faint === 0 && handoff.path === "/" && handoff.arriving === 0 && handoff.placeholders === 0,
    `${home.path} ${JSON.stringify(handoff)}`
  );
  await p.context.close();
}

/* ---- 5. A flick goes, a flick back cancels -------------------------------- */
if (want("flick")) {
  const p = await phone();
  await p.open("/games");
  await p.finger.down(300);
  await p.finger.move(300, 230, { steps: 3, gap: 14 });
  await p.finger.up();
  const flicked = await p.landed("/history");
  ok("a quick flick of 70px carries to the next tab", flicked.path === "/history", flicked.path);

  await p.open("/games");
  await p.finger.down(300);
  await p.finger.move(300, 120, { steps: 8, gap: 16 });
  await p.finger.move(120, 190, { steps: 3, gap: 14 });
  await p.finger.up();
  await sleep(1500);
  const turned = await p.where();
  ok("a flick back the other way cancels, whatever the distance", turned.path === "/games" && turned.page === 0 && !turned.paneShown, JSON.stringify({ path: turned.path, page: turned.page }));
  await p.context.close();
}

/* ---- 6. The ends of the bar give and return ------------------------------- */
if (want("ends")) {
  const p = await phone();
  await p.open("/");
  await p.finger.down(90);
  await p.finger.move(90, 290);
  await sleep(120);
  const first = await p.where();
  ok("before the first tab the page gives, less than the finger", first.page > 20 && first.page < 100 && !first.paneShown, `page at ${first.page?.toFixed(1)} for 190px of finger`);
  ok("and the well leans off its end with it", first.well < 0, `well at ${first.well?.toFixed(1)}`);
  await p.finger.up();
  await sleep(1200);
  const stays = await p.where();
  ok("and comes home, on the same tab", stays.path === "/" && stays.page === 0 && stays.pageInline === "" && near(stays.well, 0), JSON.stringify({ path: stays.path, page: stays.page, well: stays.well }));

  await p.open("/you");
  await p.finger.down(300);
  await p.finger.move(300, 100);
  await sleep(120);
  const last = await p.where();
  ok("past the last tab it gives the other way", last.page < -20 && last.page > -100 && !last.paneShown, `page at ${last.page?.toFixed(1)}`);
  await p.finger.up();
  await sleep(1200);
  ok("and stays on You", (await p.where()).path === "/you");
  await p.context.close();
}

/* ---- 7. Up and down is still the page's --------------------------------- */
if (want("scroll")) {
  const p = await phone();
  await p.open("/history");
  await p.finger.down(200, 600);
  await p.finger.move(200, 205, { y: 600, y2: 300, steps: 10 });
  await p.finger.up();
  await sleep(700);
  const scrolled = await p.where();
  ok("a drag up scrolls the page and moves nothing sideways", scrolled.scrollY > 100 && scrolled.page === 0 && !scrolled.paneShown && scrolled.path === "/history", `scrollY ${scrolled.scrollY}`);

  /* A swipe from a scrolled page lands a tab not yet opened at its top. */
  await p.finger.down(300, 420);
  await p.finger.move(300, 80, { y: 420 });
  const mid = await p.where();
  ok("a scrolled page is pulled aside where it is", mid.scrollY === scrolled.scrollY && near(mid.page, -210), `scrollY ${mid.scrollY}, page ${mid.page}`);
  await p.finger.up();
  const top = await p.landed("/you");
  ok("and a tab not opened before lands at its top", top.path === "/you" && top.scrollY === 0, `scrollY ${top.scrollY}`);

  /* Back toward the tab that was left scrolled: a tab keeps its place
     (#443, lib/tab-places.ts), so its picture stands at that place while
     the finger holds it, and the tab lands there. */
  await p.finger.down(90, 420);
  await p.finger.move(90, 250, { y: 420 });
  await sleep(120);
  const backHeld = await p.where();
  ok(
    "a tab left scrolled shows its picture at the place it was left",
    backHeld.paneKind === "seen" && near(backHeld.paneScroll, scrolled.scrollY, 2),
    `picture at ${backHeld.paneScroll}, left at ${scrolled.scrollY}`
  );
  await p.finger.move(250, 340, { y: 420 });
  await p.finger.up();
  const back = await p.landed("/history");
  ok("and lands there", back.path === "/history" && near(back.scrollY, scrolled.scrollY, 2), `scrollY ${back.scrollY}`);

  await p.open("/history");
  await p.finger.down(200, 500);
  await p.finger.move(200, 240, { y: 500, y2: 420, steps: 8 });
  await sleep(100);
  const slant = await p.where();
  await p.finger.up();
  ok("a slant more down than across is not a swipe", slant.page === 0 && !slant.paneShown, `page at ${slant.page}`);
  await sleep(600);
  await p.context.close();
}

/* ---- 8. What is not the swipe's ------------------------------------------- */
if (want("not")) {
  const p = await phone();
  await p.open("/games");
  await p.finger.down(8);
  await p.finger.move(8, 200);
  await sleep(100);
  const edge = await p.where();
  await p.finger.up();
  ok("a touch that starts at the screen's edge is the system's", edge.page === 0 && !edge.paneShown, `page at ${edge.page}`);
  await sleep(500);

  // One lesson is a step in from its tab: its way out is its back link.
  await p.page.goto(`${BASE}/lessons/the-cold-open`);
  await p.page.waitForSelector("main");
  await sleep(1500);
  await p.finger.down(300);
  await p.finger.move(300, 100);
  await sleep(100);
  const detail = await p.where();
  await p.finger.up();
  ok("a detail page does not swipe", detail.page === 0 && !detail.paneShown && detail.path === "/lessons/the-cold-open", `page at ${detail.page}`);
  await sleep(400);

  // A sheet is up: the finger is the sheet's.
  await p.open("/?lessons");
  await p.page.waitForSelector("[role='dialog'][aria-modal='true']", { timeout: 15000 });
  await sleep(700);
  await p.finger.down(300, 500);
  await p.finger.move(300, 100, { y: 500 });
  await sleep(100);
  const sheet = await p.where();
  await p.finger.up();
  ok("with a sheet up, a sideways drag moves no page", sheet.page === 0 && !sheet.paneShown && sheet.path === "/", `page at ${sheet.page}`);
  await p.context.close();
}

/* ---- 9. A landing can be caught and turned round -------------------------- */
if (want("catch")) {
  const p = await phone();
  await p.open("/");
  await p.finger.down(300);
  await p.finger.move(300, 150, { steps: 6, gap: 16 });
  await p.finger.up();
  await sleep(90);
  const flying = await p.where();
  await p.finger.down(120);
  await p.finger.move(120, 220, { steps: 6, gap: 16 });
  const caught = await p.where();
  ok("mid-landing nothing has navigated yet", flying.path === "/" && flying.moving, `moving ${flying.moving}`);
  ok("the bar lights where it is going from the lift, and names the page it is still on", flying.lit === 1 && flying.named === 0, `lit ${flying.lit}, named ${flying.named}`);
  ok("caught, the bar lights the tab under the finger again", caught.lit === 0, `lit ${caught.lit}`);
  ok("a finger catches the page where it is and takes it back", caught.path === "/" && !caught.moving && caught.page > flying.page, `from ${flying.page?.toFixed(0)} to ${caught.page?.toFixed(0)}`);
  // On back the way it came, and let go while still moving: a flick back.
  await p.finger.move(220, 380, { steps: 8, gap: 16 });
  await p.finger.up();
  await sleep(1400);
  const kept = await p.where();
  ok("and it comes home to the tab it never left", kept.path === "/" && kept.page === 0 && !kept.paneShown && kept.pageInline === "" && kept.lit === 0, JSON.stringify({ path: kept.path, page: kept.page, lit: kept.lit }));
  await p.context.close();
}

/* ---- 9b. A thumb on the bar mid-landing ------------------------------------- */
if (want("bar")) {
  /* The other hand's thumb lands on the bar while the page is still on its
     way. The landing is decided and must arrive: it once stopped there, the
     page parked off-screen under a picture and the app never told to move. */
  const p = await phone();
  await p.open("/");
  await p.finger.down(300);
  await p.finger.move(300, 150, { steps: 6, gap: 16 });
  await p.finger.up();
  await sleep(60);
  const bar = await p.page.evaluate(() => {
    const r = document.querySelector('nav[aria-label="Sections"] a[href="/history"]').getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await p.finger.down(bar.x, bar.y);
  await p.finger.move(bar.x, bar.x + 24, { y: bar.y, steps: 3, gap: 16 });
  const during = await p.landed("/games");
  ok(
    "a thumb sliding the bar mid-landing does not strand the page",
    during.path === "/games" && during.page === 0 && !during.paneShown && during.pageInline === "",
    JSON.stringify({ path: during.path, page: during.page, shown: during.paneShown })
  );
  await p.finger.up();
  await sleep(1400);
  const after = await p.where();
  ok(
    "and the bar, the well and the page agree when the thumb lets go",
    after.lit === after.named && near(after.well, after.named * after.step) && after.page === 0 && !after.paneShown,
    JSON.stringify({ path: after.path, lit: after.lit, named: after.named, well: after.well?.toFixed(1) })
  );
  // And the swipe still works afterwards: nothing was left holding it.
  const from = after.named;
  await p.finger.down(from >= 3 ? 90 : 300);
  await p.finger.move(from >= 3 ? 90 : 300, from >= 3 ? 330 : 60);
  await p.finger.up();
  await p.page.waitForFunction((was) => [...document.querySelectorAll('nav[aria-label="Sections"] a')].findIndex((a) => a.getAttribute("aria-current") === "page") !== was, from, { timeout: DEV ? 30000 : 4000 }).catch(() => {});
  await sleep(1400);
  const next = await p.where();
  ok("and the next swipe is heard", next.named === (from >= 3 ? from - 1 : from + 1) && next.page === 0, `from tab ${from} to tab ${next.named}`);
  await p.context.close();
}

/* ---- 10. Reduced motion: the app moves, the page does not ---------------- */
if (want("reduced")) {
  const p = await phone({ reduced: true });
  await p.open("/");
  await p.finger.down(300);
  await p.finger.move(300, 100);
  await sleep(100);
  const still = await p.where();
  ok("with reduced motion nothing follows the finger", still.page === 0 && !still.paneShown && still.pageInline === "", `page at ${still.page}`);
  await p.finger.up();
  const moved = await p.landed("/games");
  ok("and the swipe still changes the tab", moved.path === "/games", moved.path);
  await p.context.close();
}

/* ---- #465. A held swipe stays under the finger, and nothing scrolls ------- */
if (want("held")) {
  const p = await phone();
  await p.open("/games");
  const before = await p.where();
  await p.finger.down(280, 500);
  await p.finger.move(280, 200, { y: 500, steps: 8 });
  // Held, the thumb drifts up and down as a real one does.
  const trace = [];
  for (const [x, y] of [[198, 440], [196, 560], [201, 380], [199, 600], [200, 470]]) {
    await p.finger.move(trace.length ? trace[trace.length - 1].x : 200, x, { y: trace.length ? trace[trace.length - 1].y : 500, y2: y, steps: 4 });
    const at = await p.where();
    trace.push({ x, y, page: at.page, scrollY: at.scrollY, moving: at.moving });
  }
  ok("held, the page stays under the finger while it drifts up and down", trace.every((t) => near(t.page, t.x - 270, 2) && !t.moving), JSON.stringify(trace.map((t) => Math.round(t.page))));
  ok("and the page under it does not scroll", trace.every((t) => t.scrollY === before.scrollY), JSON.stringify(trace.map((t) => t.scrollY)));
  // Let go slowly, past 15% of the way (70px is 18%): it goes.
  await p.finger.up();
  const there = await p.landed("/history");
  ok("let go slowly past 15%, it goes", there.path === "/history", there.path);
  await p.context.close();
}

/* ---- 24 Dec. What it lands on is there once, and answers ---------------- */
if (want("lands")) {
  const p = await phone();
  await p.open("/history");
  await p.open("/games");
  /* seen both, so its picture is the tab itself */
  await p.page.locator('.tab[href="/history"]').click(); await p.landed("/history");
  await p.page.locator('.tab[href="/games"]').click(); await p.landed("/games");
  await p.page.evaluate(() => {
    const out = (window.__film = []), t0 = performance.now();
    const of = (sel) => { const e = document.querySelector(sel); return e ? e.getBoundingClientRect().left : null; };
    const look = () => {
      const pane = document.querySelector(".swipe-clip:not([hidden]) .swipe-pane");
      if (location.pathname === "/history" && pane) out.push({ o: Number(getComputedStyle(pane).opacity), picture: of(".swipe-pane h1"), page: of("[data-page] h1") });
      if (performance.now() - t0 < 2600) requestAnimationFrame(look);
    };
    look();
  });
  await p.finger.down(300, 200); await p.finger.move(300, 120, { y: 200, steps: 6, gap: 0 }); await p.finger.up();
  await p.page.waitForFunction(() => location.pathname === "/history", null, { timeout: 8000 }).catch(() => {});
  await sleep(1500);
  const film = (await p.page.evaluate(() => window.__film)).filter((f) => f.picture !== null && f.page !== null), last = film.at(-1);
  ok("as its picture goes, everything on it is where the picture has it, and it is never seen through", !!last && Math.abs(last.picture - last.page) < 0.6 && film.every((f) => f.o > 0.99), last ? `${last.picture.toFixed(1)} on ${last.page.toFixed(1)}, ${film.filter((f) => f.o <= 0.99).length} faint` : "no picture");
  /* and its other half, pressed as soon as the page is there (the days of its month begin under the tabs on a phone this tall) */
  await p.page.locator('.tab[href="/games"]').click(); await p.landed("/games");
  const spot = await p.page.evaluate(() => { const r = document.querySelector(".swipe-pane")?.getBoundingClientRect(); return r ? 1 : 0; });
  await p.finger.down(300, 200); await p.finger.move(300, 120, { y: 200, steps: 6, gap: 0 }); await p.finger.up();
  await p.page.waitForFunction(() => location.pathname === "/history" && document.querySelector("[data-page] [role=radio][aria-checked=false]"), null, { timeout: 8000 }).catch(() => {});
  const row = await p.page.evaluate(() => { const r = document.querySelector("[data-page] [role=radio][aria-checked=false]").getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await p.finger.down(...row); await sleep(60); await p.finger.up();
  const opened = await p.page.waitForFunction(() => /view=games/.test(location.search), null, { timeout: 6000 }).then(() => true, () => false);
  ok("and what is pressed the moment it is there answers", opened, spot ? p.page.url() : "no picture");
  await p.context.close();
}

/* ---- #465. A quick short flick goes ------------------------------------- */
if (want("short")) {
  const p = await phone();
  await p.open("/games");
  // 50px, under the 15% line (58px at 390), thrown quickly.
  await p.finger.down(250, 500);
  // Two moves: this harness sends a touch about every 40ms, a phone every 8 to 16.
  await p.finger.move(250, 200, { y: 500, steps: 2, gap: 0 });
  await p.finger.up();
  const flicked = await p.landed("/history");
  ok("a quick flick of 50px, under the 15% line, goes to the next tab", flicked.path === "/history", flicked.path);
  await p.context.close();
}

/* ---- #466. A thumb that rolls back as it lifts still lands, every time ---- */
if (want("roll")) {
  const p = await phone();
  await p.open("/games");
  const results = [];
  let lit = 0;
  for (let i = 0; i < 6; i++) {
    const left = i % 2 === 0; // on the Log's rows, under its line: a thumb on that has the line
    const [x0, x1] = left ? [300, 120] : [100, 280];
    await p.finger.down(x0, 640);
    await p.finger.move(x0, x1, { y: 640, steps: 8, gap: 12 });
    /* what it landed on is not being pressed: a row is as wide as the swipe, and stayed lit all the way across */
    if ((await p.where()).down) lit++;
    // The roll: the last few pixels come back toward where the thumb began.
    await p.finger.move(x1, x1 + (left ? 8 : -8), { y: 640, steps: 2, gap: 8 });
    await p.finger.up();
    const want = left ? "/history" : "/games";
    const there = await p.landed(want, DEV ? 30000 : 3000);
    results.push(there.path === want ? "ok" : `MISS ${there.path}`);
  }
  ok("six swipes with a roll back at the lift all change the tab", results.every((r) => r === "ok"), results.join(" "));
  ok("and nothing they started on stays lit while the page is pulled", lit === 0, `${lit} of 6`);
  await p.context.close();
}

await browser.close();
const failed = findings.filter((f) => !f.pass).length;
console.log(`\n${findings.length - failed}/${findings.length} passed`);
process.exit(failed ? 1 : 0);
