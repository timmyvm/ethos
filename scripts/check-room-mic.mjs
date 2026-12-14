/**
 * When the room asks for the mic (the App Store plan's P6 and C11; App
 * Review 5.1.1(iv): no screen of ours with a way out stands right
 * before iOS's permission prompt). Walked in Chromium with a fake mic,
 * with the shell stub scripts/look-native.mjs uses (the app's user
 * agent and a stand-in `window.Capacitor`) and without it.
 *
 *   app        the door's hold opens the scene, unlocks the sound and
 *              asks for motion, and asks for no mic; nothing opens the
 *              mic while his first line plays; "Your turn" stands, then
 *              the mic is asked for, with the door and its Not now gone;
 *              granted, the turn hears you as it does on the web
 *   app done   Done pressed while the ask is up ends that turn without
 *              opening the mic for it, and the scene goes on
 *   app denied the ask refused: the turn's bar goes, no turn opens
 *              after it, and Demos says "I couldn't hear you, so let's
 *              get you set up." over Next
 *   app not now the door's Not now leaves for the name with no mic asked
 *   browser    the web's order, as before: the mic is asked inside the
 *              door's lift
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon \
 *     NEXT_DIST_DIR=.next-build npx next build && NEXT_DIST_DIR=.next-build npx next start -p 3124
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     LOOK_BASE=http://localhost:3124 node scripts/check-room-mic.mjs
 *
 * ONLY=app,done,denied,notnow,browser runs a subset. About a minute.
 */
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeRoomWavs } from "./room-wavs.mjs";

const { chromium } = process.env.PLAYWRIGHT_MODULE
  ? await import(process.env.PLAYWRIGHT_MODULE)
  : createRequire(import.meta.url)("playwright");
const BASE = process.env.LOOK_BASE ?? "http://localhost:3124";
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(",")) : null;
const want = (leg) => !ONLY || ONLY.has(leg);
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0";
const wavs = writeRoomWavs(join(tmpdir(), "ethos-room-wavs"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const ok = (name, pass, detail = "") => {
  if (!pass) failed++;
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*", "Content-Type": "application/json" };

/*
 * What the page did, in order, on the window: every mic ask (with what
 * stood on screen as it was made), the motion ask, the sound's context,
 * the moment "Your turn" first stood, and how many mic tracks are live.
 * `window.__holdMic` keeps an ask unanswered until `window.__release`,
 * the way iOS's prompt keeps it; `window.__denyMic` refuses it.
 */
function instrument() {
  const r = (window.__mic = { events: [], live: 0, opened: 0 });
  const at = () => Math.round(performance.now());
  const screen = () => {
    const m = document.querySelector("main.room");
    const notNow = [...document.querySelectorAll("main.room button")].find((b) => b.textContent === "Not now");
    return {
      stage: m?.dataset.stage ?? null,
      beat: m?.dataset.beat ?? null,
      turn: !!document.querySelector(".room-turn-label"),
      door: !!document.querySelector(".room-door-layer"),
      notNow: !!notNow,
    };
  };
  const AC = window.AudioContext;
  if (AC) {
    window.AudioContext = class extends AC {
      constructor(...a) {
        super(...a);
        r.ctx = this;
        r.events.push({ kind: "sound", t: at() });
      }
    };
  }
  if (typeof DeviceOrientationEvent !== "undefined") {
    DeviceOrientationEvent.requestPermission = () => {
      r.events.push({ kind: "motion", t: at(), ...screen() });
      return Promise.resolve("granted");
    };
  }
  const md = navigator.mediaDevices;
  if (md?.getUserMedia) {
    const gum = md.getUserMedia.bind(md);
    md.getUserMedia = (c) => {
      r.events.push({ kind: "mic", t: at(), ...screen() });
      const go = async () => {
        if (window.__denyMic) throw new DOMException("denied", "NotAllowedError");
        const s = await gum(c);
        r.opened += 1;
        for (const t of s.getTracks()) {
          r.live += 1;
          const stop = t.stop.bind(t);
          let stopped = false;
          t.stop = () => {
            if (!stopped) r.live -= 1;
            stopped = true;
            stop();
          };
        }
        return s;
      };
      if (!window.__holdMic || window.__release) return go();
      return new Promise((res, rej) => {
        const wait = () => (window.__release ? go().then(res, rej) : setTimeout(wait, 20));
        wait();
      });
    };
  }
  const watch = () =>
    new MutationObserver(() => {
      if (!r.turnAt && document.querySelector(".room-turn-label")) r.turnAt = at();
      if (!r.lineAt && document.querySelector(".room-bubble-text")?.textContent) r.lineAt = at();
    }).observe(document.documentElement, { subtree: true, childList: true, characterData: true });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watch);
  else watch();
}

const browser = await chromium.launch({
  args: [
    "--use-fake-ui-for-media-stream",
    "--use-fake-device-for-media-stream",
    `--use-file-for-fake-audio-capture=${wavs.speaking}`,
    "--autoplay-policy=no-user-gesture-required",
    "--font-render-hinting=none",
  ],
});

async function open({ app, deny = false, holdMic = false }) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    serviceWorkers: "block", ...(app ? { userAgent: IPHONE } : {}),
  });
  await context.grantPermissions(["microphone"]);
  await context.route("http://supabase.local/**", (r) =>
    r.fulfill({ status: r.request().method() === "OPTIONS" ? 204 : 200, headers: cors, body: "[]" })
  );
  await context.addInitScript(instrument);
  if (deny) await context.addInitScript(() => (window.__denyMic = true));
  if (holdMic) await context.addInitScript(() => (window.__holdMic = true));
  if (app) {
    await context.addInitScript(() => {
      // What the shell injects before the page's first script.
      window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {} };
    });
  }
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  const cdp = await context.newCDPSession(page);
  await page.goto(`${BASE}/welcome`);
  await page.waitForSelector("[data-room-hold]");
  await sleep(600);
  return { context, page, cdp, errors };
}

const log = (page) => page.evaluate(() => window.__mic);
const room = (page) => page.evaluate(() => ({ ...(document.querySelector("main.room")?.dataset ?? {}) }));
const beat = (page, b, timeout = 40_000) =>
  page.waitForFunction((b) => document.querySelector("main.room")?.dataset.beat === b, b, { timeout }).then(() => true, () => false);

/** The door's hold, by a finger: down, kept 950 ms, lifted. Returns when it lifted (page time). */
async function hold(page, cdp) {
  const box = await page.locator("[data-room-hold]").boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.evaluate(() => (window.__mic.downAt = Math.round(performance.now())));
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  await sleep(950);
  const lift = await page.evaluate(() => Math.round(performance.now()));
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  return lift;
}

// ---- the app ---------------------------------------------------------------
if (want("app")) {
  const { context, page, cdp, errors } = await open({ app: true });
  ok("app: the door holds Not now", (await page.getByRole("button", { name: "Not now" }).count()) === 1);
  const lift = await hold(page, cdp);
  await page.waitForFunction(() => document.querySelector("main.room")?.dataset.stage === "scene", null, { timeout: 3000 }).catch(() => {});
  ok("app: the hold opens the scene", (await room(page)).stage === "scene");
  let l = await log(page);
  /* The context is made on the hold's first touch and woken by its lift (lib/sound.ts unlockSound). */
  const sound = l.events.find((e) => e.kind === "sound");
  const running = await page.evaluate(() => window.__mic.ctx?.state ?? null);
  ok("app: the door's hold unlocks the sound", !!sound && sound.t >= l.downAt - 5 && sound.t - lift < 400 && running === "running", sound ? `made ${sound.t - l.downAt} ms into the hold, ${running}` : "no context made");
  const motion = l.events.find((e) => e.kind === "motion");
  ok("app: the lift asks for motion, on the door", !!motion && motion.t - lift < 400 && motion.stage === "door", JSON.stringify(motion));
  ok("app: the lift asks for no mic", !l.events.some((e) => e.kind === "mic"), JSON.stringify(l.events.filter((e) => e.kind === "mic")));
  ok("app: he opens: Sell me this pen.", await beat(page, "open"));
  await page.waitForFunction(() => document.querySelector(".room-bubble-text")?.textContent?.includes("pen"), null, { timeout: 10_000 }).catch(() => {});
  l = await log(page);
  ok("app: no mic while his first line plays", !l.events.some((e) => e.kind === "mic") && l.opened === 0, `${l.events.filter((e) => e.kind === "mic").length} asks`);
  ok("app: the first turn comes after his ask", await beat(page, "pitch"));
  await page.waitForFunction(() => window.__mic.events.some((e) => e.kind === "mic"), null, { timeout: 8000 }).catch(() => {});
  l = await log(page);
  const ask = l.events.find((e) => e.kind === "mic");
  ok("app: the mic is asked for at the first turn", !!ask && ask.beat === "pitch" && ask.stage === "scene", JSON.stringify(ask));
  ok("app: Your turn stands before the ask", !!ask && ask.turn && !!l.turnAt && l.turnAt < ask.t, ask ? `Your turn at ${l.turnAt}, the ask at ${ask.t}` : "no ask");
  ok("app: the ask comes after the bar has risen, not on its first frame", !!ask && !!l.turnAt && ask.t - l.turnAt >= 250, ask ? `${ask.t - l.turnAt} ms` : "");
  ok("app: neither the door nor its Not now is on screen at the ask", !!ask && !ask.door && !ask.notNow, JSON.stringify(ask));
  await page.waitForFunction(() => document.querySelector("main.room")?.dataset.mic === "granted", null, { timeout: 5000 }).catch(() => {});
  ok("app: granted, the room knows it", (await room(page)).mic === "granted");
  ok("app: with Done to end the turn", await page.getByRole("button", { name: "Done" }).isVisible().catch(() => false));
  let peak = 0;
  for (let k = 0; k < 30; k++) {
    const v = await page.evaluate(() =>
      Math.max(0, ...[...document.querySelectorAll(".room-meter span")].map((s) => Number(s.style.getPropertyValue("--l") || 0)))
    );
    peak = Math.max(peak, v);
    await sleep(100);
  }
  ok("app: the turn hears you", peak > 0.3, peak.toFixed(2));
  ok("app: the mic is open for the turn", (await log(page)).live === 1);
  ok("app: he pushes back after it", await beat(page, "push", 30_000));
  ok("app: and the mic closed with the turn", (await log(page)).live === 0);
  ok("app: the second turn comes", await beat(page, "answer"));
  await page.waitForSelector("[data-room-turn]", { timeout: 8000 }).catch(() => {});
  ok("app: the second turn hears you too", (await log(page)).live === 1);
  ok("app: nothing threw", errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---- Done while the ask is up ---------------------------------------------------
if (want("done")) {
  const { context, page, cdp, errors } = await open({ app: true, holdMic: true });
  await hold(page, cdp);
  await page.waitForFunction(() => window.__mic.events.some((e) => e.kind === "mic"), null, { timeout: 20_000 }).catch(() => {});
  ok("app done: the ask is up, over Your turn", (await page.locator(".room-turn-label").textContent().catch(() => "")) === "Your turn");
  await page.getByRole("button", { name: "Done" }).click({ timeout: 5000 }).catch(() => {});
  await page.evaluate(() => (window.__release = true));
  ok("app done: the scene goes on to his push", await beat(page, "push", 15_000));
  const l = await log(page);
  ok("app done: the turn ended without opening the mic for it", l.events.filter((e) => e.kind === "mic").length === 1 && l.live === 0, `${l.events.filter((e) => e.kind === "mic").length} asks, ${l.live} live`);
  ok("app done: the next turn listens", await beat(page, "answer") && (await page.waitForSelector("[data-room-turn]", { timeout: 8000 }).then(() => true, () => false)));
  ok("app done: nothing threw", errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---- refused ---------------------------------------------------------------
if (want("denied")) {
  const { context, page, cdp, errors } = await open({ app: true, deny: true });
  await hold(page, cdp);
  ok("app denied: his first line plays", await beat(page, "open"));
  await page.waitForFunction(() => window.__mic.events.some((e) => e.kind === "mic"), null, { timeout: 20_000 }).catch(() => {});
  let l = await log(page);
  ok("app denied: the mic is asked for over Your turn", l.events.some((e) => e.kind === "mic" && e.turn));
  await page.waitForFunction(() => document.querySelector("main.room")?.dataset.mic === "denied", null, { timeout: 5000 }).catch(() => {});
  ok("app denied: the phone says no", (await room(page)).mic === "denied");
  await sleep(300);
  ok("app denied: the turn's bar goes", (await page.locator("[data-room-turn]").count()) === 0);
  ok("app denied: he carries on", await beat(page, "push", 15_000));
  await page.waitForFunction(() => document.querySelector("main.room")?.dataset.stage === "ending", null, { timeout: 60_000 }).catch(() => {});
  await page.getByRole("button", { name: "Next" }).waitFor({ state: "visible", timeout: 30_000 }).catch(() => {});
  const said = (await page.locator("[data-room-demos]").textContent().catch(() => "")) ?? "";
  ok("app denied: Demos says he couldn't hear you", /I couldn't hear you, so let's get you set up\./.test(said), said.slice(0, 80));
  l = await log(page);
  ok("app denied: no turn asked again", l.events.filter((e) => e.kind === "mic").length === 1, `${l.events.filter((e) => e.kind === "mic").length} asks`);
  ok("app denied: Next is there", await page.getByRole("button", { name: "Next" }).isVisible().catch(() => false));
  ok("app denied: nothing threw", errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---- the door's Not now -------------------------------------------------------
if (want("notnow")) {
  const { context, page, errors } = await open({ app: true });
  await page.getByRole("button", { name: "Not now" }).click();
  await page.waitForFunction(() => !document.querySelector("main.room"), null, { timeout: 8000 }).catch(() => {});
  const l = await log(page);
  ok("app not now: the room is left", (await page.locator("main.room").count()) === 0);
  ok("app not now: no mic asked", !l.events.some((e) => e.kind === "mic") && l.opened === 0);
  ok("app not now: nothing threw", errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---- the web, as before ----------------------------------------------------------
if (want("browser")) {
  const { context, page, cdp, errors } = await open({ app: false });
  const lift = await hold(page, cdp);
  await page.waitForFunction(() => window.__mic.events.some((e) => e.kind === "mic"), null, { timeout: 3000 }).catch(() => {});
  const l = await log(page);
  const ask = l.events.find((e) => e.kind === "mic");
  ok("browser: the mic is asked inside the door's lift, as before", !!ask && ask.stage === "door" && ask.t - lift < 400, JSON.stringify(ask));
  ok("browser: before his first line", !!ask && (!l.lineAt || ask.t < l.lineAt));
  await page.waitForFunction(() => document.querySelector("main.room")?.dataset.mic === "granted", null, { timeout: 5000 }).catch(() => {});
  ok("browser: granted before the first turn", (await room(page)).mic === "granted");
  ok("browser: the first turn listens", await beat(page, "pitch") && (await page.waitForSelector("[data-room-turn]", { timeout: 8000 }).then(() => true, () => false)));
  ok("browser: one ask for the door, then the turn's own", (await log(page)).events.filter((e) => e.kind === "mic").length === 2);
  ok("browser: nothing threw", errors.length === 0, errors.join(" | "));
  await context.close();
}

await browser.close();
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
