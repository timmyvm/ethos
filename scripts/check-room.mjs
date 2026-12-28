/**
 * The practice interview (/interview, components/room), played in a real browser
 * with a fake microphone.
 *
 *   speaking   the door, one press, and the whole scene: his four lines stream
 *              into his bubble chunk by chunk with a pop under each, each said to
 *              a screen reader once; your two turns open the mic (and only they
 *              do), stand the line up and end on silence; the phone's tilt moves
 *              the room; Demos says "That was alright." and "What if that was
 *              real?", and under it is how long they kept him; the key is the
 *              next recording and is up from his first word, and Go again plays
 *              it again with two other lines in the middle. Nothing is sent
 *              anywhere, and the cross is there from the first frame to the last,
 *              a turn or not
 *   silent     the same scene entered from the keyboard, on the smallest phone,
 *              with a silent mic: he waits, and never says that somebody who said
 *              nothing makes no sense; "Everybody freezes on this one. Open with a
 *              question.", with Go again as the key, and the cross to Games
 *   denied     he says his first line and none of the others: nobody is turned
 *              down for a turn they never had. The page is the one the whole app has
 *              for a mic that is blocked; motion denied says nothing
 *   reduced    each line arrives whole with one pop; the tilt holds still, and
 *              the frame does not open out
 *   hidden     the phone put away mid-turn: the mic closes, the scene
 *              waits, and the turn is asked again once it is back
 *   leave      the cross, between turns: Games, and every track let go
 *   quiet      Sound off in Settings: not one pop
 *   frames     no frame loop runs while nothing moves
 *
 * The scene's timings are real: about two minutes in all. ONLY=speaking,quiet
 * runs some of it.
 *
 *   LOOK_BASE=http://localhost:3123 node scripts/check-room.mjs
 */
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeRoomWavs } from "./room-wavs.mjs";
import { playwright } from "./phone.mjs";
const { chromium } = await playwright();

const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(",")) : null;
const want = (name) => !ONLY || ONLY.has(name);
const wavs = writeRoomWavs(join(tmpdir(), "ethos-room-wavs"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const findings = [];
const ok = (name, pass, detail = "") => {
  findings.push({ name, pass });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*", "Content-Type": "application/json" };

const LINES = [
  "Sell me this pen.",
  "What are you even saying?",
  "Why would I need this pen?",
  "I’m sorry, but you’re not who we’re looking for.",
];

/*
 * What the page did, kept on the window: every pop (an oscillator made,
 * and whether a mic was open then), how many mic tracks are live, every
 * change to what a screen reader is told, and every text his bubble
 * showed.
 */
function instrument() {
  const r = (window.__room = { pops: [], live: 0, opened: 0, said: [], bubble: [], demos: [], frames: 0 });
  /* Every frame callback asked for, to see a loop left running. */
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => {
    r.frames += 1;
    return raf(cb);
  };
  const AC = window.AudioContext;
  if (AC) {
    const make = AC.prototype.createOscillator;
    AC.prototype.createOscillator = function () {
      r.pops.push({ t: performance.now(), mic: r.live > 0 });
      return make.call(this);
    };
  }
  const md = navigator.mediaDevices;
  if (md?.getUserMedia) {
    const gum = md.getUserMedia.bind(md);
    md.getUserMedia = async (c) => {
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
  }
  const push = (list, v) => {
    if (list[list.length - 1] !== v) list.push(v);
  };
  const watch = () => {
    new MutationObserver(() => {
      const live = document.querySelector('main.room p[aria-live]');
      if (live && live.textContent) push(r.said, live.textContent);
      const b = document.querySelector(".room-bubble-text");
      if (b) push(r.bubble, b.textContent);
      const d = [...document.querySelectorAll("[data-room-demos] .bub:not([aria-hidden])")];
      if (d.length) push(r.demos, d.map((x) => x.textContent.trim()).join(" "));
    }).observe(document.documentElement, { subtree: true, childList: true, characterData: true });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watch);
  else watch();
}

async function open({ wav = wavs.speaking, width = 390, height = 844, reduced = false, deny = false, motion = "granted" } = {}) {
  const browser = await chromium.launch({
    args: [
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
      `--use-file-for-fake-audio-capture=${wav}`,
      "--autoplay-policy=no-user-gesture-required",
      "--font-render-hinting=none",
    ],
  });
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    serviceWorkers: "block",
    reducedMotion: reduced ? "reduce" : "no-preference",
  });
  await context.grantPermissions(["microphone"]);
  await context.route("http://supabase.local/**", (r) =>
    r.fulfill({ status: r.request().method() === "OPTIONS" ? 204 : 200, headers: cors, body: "[]" })
  );
  /* Somebody who has finished the first run: a fresh phone goes there first (lib/account-gate.ts). */
  await context.addInitScript(() => {
    localStorage.setItem("ethos.welcomed", "x");
    localStorage.setItem("ethos.onboarding", JSON.stringify({ answers: { ageBand: "18_24", goal: "sharper", pains: ["fillers"], level: "some" }, step: 14, done: true, start: "easy", walk: 4 }));
  });
  await context.addInitScript(instrument);
  if (deny) await context.addInitScript(() => (window.__denyMic = true));
  /* An iPhone asks for motion; this one answers as told. */
  await context.addInitScript((answer) => {
    if (typeof DeviceOrientationEvent !== "undefined") DeviceOrientationEvent.requestPermission = () => Promise.resolve(answer);
  }, motion);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  /* Everything the page sends that is not a read of the app's own pages
     and files (an API, the database, anyone else, any write): the room
     must send nothing. */
  const sent = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    const own = u.origin === new URL(BASE).origin && r.method() === "GET" && !u.pathname.startsWith("/api/");
    if (!own) sent.push(`${r.method()} ${u.origin}${u.pathname}`);
  });
  const cdp = await context.newCDPSession(page);
  return { browser, context, page, cdp, errors, sent };
}

const room = (page) =>
  page.evaluate(() => {
    const m = document.querySelector("main.room");
    return m ? { ...m.dataset } : null;
  });
const log = (page) => page.evaluate(() => window.__room);
const beat = (page, b, timeout = 40_000) =>
  page.waitForFunction((b) => document.querySelector("main.room")?.dataset.beat === b, b, { timeout }).then(() => true, () => false);

/** Open the page, and wait until it can hear a press. A dev server mid-build is asked again. */
async function door(page, errors = []) {
  for (let i = 1; ; i++) {
    errors.length = 0;
    await page.goto(`${BASE}/interview`, { waitUntil: "domcontentloaded" }).catch(() => {});
    const up = await page.waitForFunction(() => { const k = document.querySelector("[data-room-enter]"); return !!k && Object.keys(k).some((x) => x.startsWith("__reactProps")); }, null, { timeout: 15_000 }).then(() => true, () => false);
    if (up) return sleep(500);
    if (i === 4) throw new Error("the door never woke");
  }
}
const enter = async (page) => {
  await page.locator("[data-room-enter]").tap();
  await page.waitForFunction(() => document.querySelector("main.room")?.dataset.stage === "scene", null, { timeout: 3000 }).catch(() => {});
};
const standing = (page) => page.waitForSelector("[data-room-turn]:not([data-out])", { timeout: 8000 }).then(() => true, () => false);
const key = (page, name) => page.getByRole("button", { name, exact: true });
/** Demos has said all of it, and his keys are up. */
const over = (page) => page.waitForFunction(() => [...document.querySelectorAll("[data-room-demos] .bub")].every((b) => !b.hasAttribute("aria-hidden")) && [...document.querySelectorAll("[data-room-ending] .key")].every((b) => b.getAttribute("aria-disabled") !== "true"), null, { timeout: 20_000 }).then(() => true, () => false);
/** His keys can be pressed, and how much he has still to say. */
const early = (page) => page.waitForFunction(() => [...document.querySelectorAll("[data-room-ending] .key")].length > 0 && [...document.querySelectorAll("[data-room-ending] .key")].every((b) => b.getAttribute("aria-disabled") !== "true") ? { still: document.querySelectorAll("[data-room-demos] .bub[aria-hidden]").length } : null, null, { timeout: 20_000 }).then((h) => h.jsonValue(), () => null);
/** The way out as somebody would find it: drawn, and answering. */
const wayOut = (page) => page.evaluate(() => [...document.querySelectorAll("main button")].some((b) => b.getAttribute("aria-label") === "Back to Games" && getComputedStyle(b).visibility === "visible" && !b.closest("[inert]")));
/** What he says stands clear of the keys under it. */
const clearOfKeys = (page) =>
  page.evaluate(() => {
    const b = document.querySelector("[data-room-demos]")?.getBoundingClientRect();
    const n = [...document.querySelectorAll("[data-room-ending] .key")][0]?.getBoundingClientRect();
    return b && n ? { gap: Math.round(n.top - b.bottom), clear: b.bottom <= n.top && n.bottom <= window.innerHeight } : { gap: null, clear: false };
  });

const tiltTo = (page, beta, gamma) =>
  page.evaluate(
    ([beta, gamma]) => window.dispatchEvent(new DeviceOrientationEvent("deviceorientation", { alpha: 0, beta, gamma })),
    [beta, gamma]
  );
const tiltX = (page) => page.$eval(".room-window", (m) => Number(m.style.getPropertyValue("--room-tilt-x") || 0));
const digits = (page) =>
  page.evaluate(() => {
    const m = document.querySelector("main.room");
    if (!m) return "";
    /* what a screen reader is told of it is the same line */
    const seen = [...m.children].filter((c) => !c.matches("[aria-live]")).map((c) => c.innerText).join(" ").replace(document.querySelector(".room-fact")?.textContent ?? "\0", "");
    return (seen.match(/\d/g) ?? []).join("");
  });

/* ------------------------------------------------------------------ */
if (want("speaking")) {
  const { browser, page, errors, sent } = await open();
  await door(page, errors);
  ok("it opens on the door", (await room(page))?.stage === "door");
  ok("the room has a name for a screen reader", (await page.locator("main h1").textContent()) === "An interview");
  const his = await page.evaluate(() => ({ aloud: document.querySelector(".room-door .sr-only")?.textContent ?? "", drawn: [...document.querySelectorAll(".room-door .word")].map((w) => w.textContent.trim()).join(" ") }));
  ok("Demos says what is in there, and a screen reader is given the whole of it, once", /\. Answer him out loud\.$/.test(his.aloud) && his.drawn === his.aloud, JSON.stringify(his));
  ok("one key, Step in, and the way back to Games", (await page.locator("main .key").count()) === 1 && (await wayOut(page)));
  ok("and what becomes of what you say", await page.getByText("Nothing you say in there is recorded or sent.").isVisible());
  ok("no tabs under it", (await page.locator("nav.tabs").count()) === 0);

  const sentAtDoor = sent.length;
  await enter(page);
  ok("one press opens the room", (await room(page))?.stage === "scene");
  await page.waitForFunction(() => document.querySelector("main.room")?.dataset.mic === "granted", null, { timeout: 5000 }).catch(() => {});
  ok("the press asked for the mic", (await room(page))?.mic === "granted");
  await sleep(800);
  const full = await page.$eval(".room-window", (e) => { const r = e.getBoundingClientRect(); return r.width >= window.innerWidth && r.height >= window.innerHeight - 1; });
  ok("and the frame has opened out to the whole phone", full);

  ok("he opens: Sell me this pen.", await beat(page, "open"));
  /* The window: the scene began here, so this is the centre. */
  for (let k = 0; k < 6; k++) { await tiltTo(page, 50, 0); await sleep(30); }
  for (let k = 0; k < 20; k++) { await tiltTo(page, 50, 20); await sleep(25); }
  const right = await tiltX(page);
  for (let k = 0; k < 20; k++) { await tiltTo(page, 50, -20); await sleep(25); }
  const left = await tiltX(page);
  ok("tilting the phone moves the room, the whole range each way", right > 0.9 && left < -0.9, `${right.toFixed(2)} / ${left.toFixed(2)}`);
  for (let k = 0; k < 10; k++) { await tiltTo(page, 50, 0); await sleep(25); }

  ok("your first turn comes after his ask", (await beat(page, "pitch")) && (await standing(page)));
  ok("it says it is your turn, and what ends it", /Your turn/.test(await page.locator("[data-room-turn]").innerText()) && (await key(page, "Done").isVisible()));
  let peak = 0;
  for (let k = 0; k < 40; k++) {
    peak = Math.max(peak, await page.evaluate(() => Math.max(0, ...[...document.querySelectorAll("[data-room-turn] .line > i[data-up]")].map((s) => Number(s.style.getPropertyValue("--h") || 0)))));
    await sleep(100);
  }
  ok("the line stands up as you talk", peak > 0.3, peak.toFixed(2));
  ok("the mic is open for your turn", (await log(page)).live === 1);
  ok("and the way out is where it was", (await wayOut(page)) && (await page.locator("main.room[data-live]").count()) === 1);

  ok("he pushes back", await beat(page, "push", 30_000));
  ok("the turn ended on its own, on the silence after speech", (await room(page))?.turn === undefined);
  ok("and the mic closed with it, and the way out has not moved", (await log(page)).live === 0 && (await wayOut(page)));
  ok("he asks why", await beat(page, "why"));
  ok("your second turn", (await beat(page, "answer")) && (await standing(page)));
  /* Mid-sentence: Done ends a turn at once, with what was said kept. */
  await sleep(5500);
  await key(page, "Done").tap();
  await sleep(300);
  ok("Done ends the turn at once", (await room(page))?.turn === undefined);
  ok("and lets the mic go: no track left live", (await log(page)).live === 0);
  ok("his verdict", await beat(page, "verdict"));
  ok("Demos steps up", await beat(page, "demos"));
  const up = await early(page);
  ok("his keys are up from his first word, with more of it still to come", !!up && up.still === 2, JSON.stringify(up));
  await over(page);
  const r = await log(page);
  const clear390 = await clearOfKeys(page);
  ok("what he says stands clear of his keys", clear390.clear, `${clear390.gap}px`);
  const last = await page.$$eval("[data-room-ending] .key", (all) => all.map((k) => `${k.dataset.tone}:${k.textContent}`).join(", "));
  ok("the key under him is the next recording, then the scene again, and the cross is there", last === "go:Talk for a minute, plain:Go again" && (await wayOut(page)), last);
  ok("and under it how long they kept him, and how much of that was quiet", await page.waitForFunction(() => /^You kept him \d:\d\d\. (?:\d:\d\d|None) of it was silence\.$/.test(document.querySelector(".room-fact")?.textContent ?? "") && getComputedStyle(document.querySelector(".room-fact")).visibility === "visible", null, { timeout: 8000 }).then(() => true, () => false), await page.evaluate(() => document.querySelector(".room-fact")?.textContent ?? "nothing"));
  ok("he says so, then what if it was real", /^That was alright\. What if that was real\? Let’s get you ready for it\.$/.test(r.demos.at(-1) ?? ""), r.demos.at(-1));
  for (const line of LINES) {
    const partial = r.bubble.filter((t) => t.length < line.length && line.startsWith(t) && t.length > 0);
    ok(`"${line}" streams in chunks`, partial.length >= 1 && r.bubble.includes(line), `${partial.length} partials`);
  }
  const said = r.said.filter((s) => s !== "");
  const want = [LINES[0], "Your turn", LINES[1], LINES[2], "Your turn", LINES[3], "That was alright.", "What if that was real?", "Let’s get you ready for it."];
  ok("a screen reader hears every line once, in order, and then how long they kept him", JSON.stringify(said.slice(0, want.length)) === JSON.stringify(want) && said.length <= want.length + 1 && said.slice(want.length).every((x) => /^You kept him /.test(x)), JSON.stringify(said));
  ok("every chunk pops", r.pops.length >= 16, `${r.pops.length} pops`);
  ok("and nothing pops while the mic is open", r.pops.every((p) => !p.mic), `${r.pops.filter((p) => p.mic).length} over an open mic`);
  ok("the mic opened for the two turns and the ask, nothing more", r.opened === 3, String(r.opened));
  ok("the room shows no number but the one thing that was measured", (await digits(page)) === "", await digits(page));
  ok("the scene over, no mic track is live", r.live === 0, String(r.live));
  const asked = sent.slice(sentAtDoor);
  ok("from the press to the end, nothing was sent anywhere", asked.length === 0, asked.slice(0, 4).join(" | "));
  await key(page, "Go again").tap();
  ok("Go again plays it again from his first line", (await beat(page, "open")) && (await standing(page)) && (await log(page)).live === 1);
  await sleep(1200);
  await key(page, "Done").tap();
  const other = (line) => page.waitForFunction((l) => document.querySelector(".room-bubble-text")?.textContent === l, line, { timeout: 15_000 }).then(() => true, () => false);
  ok("and he has other things to say in the middle", (await other("Sorry, was that it?")) && (await other("I’ve got a pen. Look.")));
  ok("no page errors", errors.length === 0, errors.join(" | "));
  await browser.close();
}

if (want("silent")) {
  /* At the smallest phone: his line wraps the most there. */
  const { browser, page, errors } = await open({ wav: wavs.silent, width: 320, height: 568 });
  await door(page, errors);
  await page.locator("[data-room-enter]").focus();
  await page.keyboard.press("Enter");
  await sleep(300);
  ok("silent: a keyboard's press opens the room", (await room(page))?.stage === "scene");
  ok("silent: he says his line", await beat(page, "open"));
  ok("silent: your turn comes, with the keyboard on Done", (await beat(page, "pitch")) && (await standing(page)) && (await sleep(200), await page.evaluate(() => document.activeElement?.textContent === "Done")));
  ok("silent: and ends when nobody speaks", await beat(page, "push", 20_000));
  ok("silent: he asks whether anybody is there, and waits", await page.waitForFunction((l) => document.querySelector(".room-bubble-text")?.textContent === l, "Take your time. I’ve got till five.", { timeout: 15_000 }).then(() => true, () => false));
  await beat(page, "verdict", 45_000);
  await page.waitForFunction((l) => document.querySelector(".room-bubble-text")?.textContent === l, LINES[3], { timeout: 8000 }).catch(() => {});
  const clear = await page.evaluate(() => { const b = document.querySelector(".room-bubble")?.getBoundingClientRect(), x = document.querySelector(".room-bar .ico svg")?.getBoundingClientRect(); return b && x ? { top: Math.round(b.top), right: Math.round(window.innerWidth - b.right), wide: Math.round(b.width), over: !(b.left > x.right || b.top > x.bottom) } : null; });
  ok("silent: at 320x568 his longest line is all on the screen, 240 wide at the most, and off the cross", !!clear && clear.top >= 0 && clear.right >= 0 && clear.wide <= 241 && !clear.over && (await wayOut(page)), JSON.stringify(clear));
  ok("silent: Demos comes up", (await beat(page, "demos", 45_000)) && (await over(page)));
  const r = await log(page);
  ok("silent: nobody who said nothing is told that they make no sense", !r.bubble.some((b) => LINES[1].startsWith(b) && b.length > 4) && !/horrible/.test(r.demos.at(-1) ?? ""), JSON.stringify(r.said));
  ok("silent: Demos says that everybody freezes, and what to open with, and nothing else", /^Everybody freezes on this one\. Open with a question\.$/.test(r.demos.at(-1) ?? ""), r.demos.at(-1));
  ok("silent: and how long he was kept, all of it quiet", await page.waitForFunction(() => /^You kept him 0:\d\d\. All of it was silence\.$/.test(document.querySelector(".room-fact")?.textContent ?? "") && getComputedStyle(document.querySelector(".room-fact")).visibility === "visible", null, { timeout: 8000 }).then(() => true, () => false), await page.evaluate(() => document.querySelector(".room-fact")?.textContent ?? "nothing"));
  ok("silent: the keyboard is on the way on, which is that again", await page.evaluate(() => document.activeElement?.textContent === "Go again"));
  await key(page, "Back to Games").tap();
  ok("silent: the cross goes back to Games", await page.waitForURL(/\/games/, { timeout: 40_000 }).then(() => true, () => false), page.url());
  ok("silent: no page errors", errors.length === 0, errors.join(" | "));
  await browser.close();
}

/* ------------------------------------------------------------------ */
if (want("denied")) {
  const { browser, page, errors } = await open({ deny: true, motion: "denied", width: 320, height: 568 });
  await door(page, errors);
  const pressed = Date.now();
  await enter(page);
  ok("mic denied: the room still opens", await beat(page, "open"));
  ok("mic denied: the phone says no", await page.waitForFunction(() => document.querySelector("main.room")?.dataset.mic === "denied", null, { timeout: 5000 }).then(() => true, () => false));
  ok("mic denied: it stops at the first turn there would have been", await page.waitForSelector("[data-mic-blocked]", { timeout: 9000 }).then(() => true, () => false), `${((Date.now() - pressed) / 1000).toFixed(1)} s after the press`);
  await sleep(500);
  const r = await log(page);
  ok("mic denied: none of his other lines is said to somebody who had no turn", r.bubble.includes(LINES[0]) && !LINES.slice(1).some((l) => r.bubble.some((b) => b && l.startsWith(b))), JSON.stringify(r.said));
  ok("mic denied: it says so plainly, as the whole app does", /^The mic is blocked/.test((await page.locator("main h1").first().textContent()) ?? ""), await page.locator("main h1").first().textContent());
  ok("mic denied: one key, and the cross is there to leave by", (await key(page, "Try again").isVisible()) && (await wayOut(page)));
  ok("mic denied: no turn ever opened", r.opened === 0 && !r.said.includes("Your turn"), JSON.stringify(r.said));
  await sleep(700);
  await key(page, "Try again").tap();
  await sleep(1500);
  ok("mic denied: tried again and still no, it says that it is still blocked", /^Still blocked/.test((await page.locator("main h1").first().textContent()) ?? ""), await page.locator("main h1").first().textContent());
  await page.evaluate(() => (window.__denyMic = false));
  await key(page, "Try again").tap();
  ok("mic denied: and once it is let in, the scene from the top", await beat(page, "open", 10_000));
  ok("motion denied: nothing is said about it", !(await log(page)).said.some((s) => /motion|tilt/i.test(s)));
  ok("mic denied: no page errors", errors.length === 0, errors.join(" | "));
  await browser.close();
}

/* ------------------------------------------------------------------ */
if (want("reduced")) {
  const { browser, page, errors } = await open({ reduced: true });
  await door(page, errors);
  await page.evaluate(() => { window.__ran = 0; const was = Element.prototype.animate; Element.prototype.animate = function (...a) { if (this.closest(".room-window")) window.__ran++; return was.apply(this, a); }; });
  await enter(page);
  ok("reduced: the room opens, and nothing travels", (await beat(page, "open")) && (await page.evaluate(() => window.__ran)) === 0);
  for (let k = 0; k < 10; k++) { await tiltTo(page, 50, k < 3 ? 0 : 20); await sleep(40); }
  ok("reduced: the tilt holds the room still", Math.abs(await tiltX(page)) < 0.001, String(await tiltX(page)));
  const art = await page.evaluate(() =>
    [...document.querySelectorAll("[data-room-art] *")].filter((e) => {
      const m = /translate3d\(([^)]*)\)/.exec(e.style.transform ?? "");
      return m !== null && m[1].split(",").some((n) => Math.abs(parseFloat(n)) > 0.01);
    }).length
  );
  ok("reduced: no layer is moved", art === 0, String(art));
  await beat(page, "pitch");
  const r = await log(page);
  ok("reduced: his line arrives whole", r.bubble.filter((t) => t).every((t) => LINES.includes(t)), JSON.stringify(r.bubble));
  await browser.close();
}

/* ------------------------------------------------------------------ */
/* The page put away and brought back, as a phone's app switcher does. */
const showPage = (page, state) =>
  page.evaluate((s) => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => s });
    Object.defineProperty(document, "hidden", { configurable: true, get: () => s === "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
  }, state);

if (want("hidden")) {
  const { browser, page, errors } = await open();
  await door(page, errors);
  await enter(page);
  ok("hidden: the room opens to your turn", (await beat(page, "pitch")) && (await standing(page)));
  await sleep(600);
  const before = await log(page);
  ok("hidden: the mic is open for the turn", before.live === 1, String(before.live));
  await showPage(page, "hidden");
  await sleep(300);
  ok("hidden: put away mid-turn, the mic closes at once", (await log(page)).live === 0);
  await sleep(5000);
  const away = await log(page);
  ok(
    "hidden: the scene waits: no line, no mic, while it is away",
    (await room(page))?.beat === "pitch" && away.opened === before.opened && away.live === 0,
    `${(await room(page))?.beat}, opened ${away.opened - before.opened} more`
  );
  await showPage(page, "visible");
  await standing(page);
  await sleep(400);
  const back = await log(page);
  ok("hidden: back in front, the turn is asked again", back.opened === before.opened + 1 && back.live === 1, `opened ${back.opened - before.opened} more, ${back.live} live`);
  ok("hidden: and the scene goes on", await beat(page, "push", 30_000));
  ok("hidden: no page errors", errors.length === 0, errors.join(" | "));
  await browser.close();
}

/* ------------------------------------------------------------------ */
if (want("leave")) {
  const { browser, page, errors } = await open();
  await door(page, errors);
  await enter(page);
  ok("leave: his line is up, and so is the way out", (await beat(page, "open")) && (await wayOut(page)));
  await page.getByRole("button", { name: "Back to Games" }).tap();
  ok("leave: the cross goes to Games", await page.waitForURL(/\/games/, { timeout: 40_000 }).then(() => true, () => false), page.url());
  await sleep(300);
  const l = await log(page).catch(() => null);
  ok("leave: and no mic track is live", !l || l.live === 0, l ? String(l.live) : "another page");
  ok("leave: no page errors", errors.length === 0, errors.join(" | "));
  await browser.close();
}

/* ------------------------------------------------------------------ */
if (want("quiet")) {
  const { browser, context, page, errors } = await open();
  await context.addInitScript(() => localStorage.setItem("ethos.prefs", JSON.stringify({ sound: false })));
  await door(page, errors);
  const before = (await log(page)).pops.length;
  await enter(page);
  ok("quiet: the room opens", await beat(page, "pitch"));
  const r = await log(page);
  ok("quiet: his line streamed", r.bubble.includes(LINES[0]), JSON.stringify(r.bubble));
  ok("quiet: with Sound off, not one pop", r.pops.length === before && before === 0, `${r.pops.length} pops`);
  await browser.close();
}

/* ------------------------------------------------------------------ */
if (want("frames")) {
  const { browser, page, errors } = await open();
  await door(page, errors);
  await sleep(3500);
  const f0 = (await log(page)).frames;
  await sleep(1500);
  const still0 = (await log(page)).frames - f0;
  ok("frames: the door, untouched, runs no loop of its own", still0 <= 95, `${still0} frames in 1.5 s, his breathing included`);
  for (let k = 0; k < 10; k++) { await tiltTo(page, 50, k < 2 ? 0 : 15); await sleep(30); }
  await sleep(1700);
  ok("frames: the room is where the phone points", (await tiltX(page)) > 0.7, String(await tiltX(page)));
  const at = await page.$eval("[data-room-stage]", (e) => e.innerHTML.length);
  await sleep(600);
  ok("frames: and once there it stops being drawn again", at === (await page.$eval("[data-room-stage]", (e) => e.innerHTML.length)));
  await browser.close();
}

const failed = findings.filter((f) => !f.pass).length;
console.log(`\n${findings.length - failed}/${findings.length} checks passed`);
process.exit(failed ? 1 : 0);
