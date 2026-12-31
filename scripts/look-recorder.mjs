/**
 * The recorder, every way it can be (app/rep/page.tsx, components/rep): before a
 * recording, during one, from Stop to the score, and everything that can go wrong.
 *
 *   npx next dev -p 3123      (with NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon)
 *   node scripts/look-recorder.mjs                         every scene, light and dark, a sheet a group
 *   node scripts/look-recorder.mjs live leave silent       these (a name, or the start of some)
 *   node scripts/look-recorder.mjs ready --size 320x568,430x932 --theme light
 *   node scripts/look-recorder.mjs --list
 *
 * It talks into the fake mic (a voice made here, not speech), and runs the
 * recording's own clock fast where a scene is late in one, so nothing waits a
 * minute. A server is stood in for by the page: held, streaming, failing.
 *
 * JOBS (2) is how many at once, and it prints as it goes.
 *
 * It is a gate too. It fails when the page throws or says an error, when anything
 * is wider than the phone or the page scrolls, when Record or the key is off the
 * screen, when Stop does not stand exactly where Record did, when Record is not the
 * round orange key or Stop the red one, when he or the clock runs into the words over
 * them, when what stands in a game's room does, when he comes up to cut in under their own picture, and when the sentence of somebody else who used
 * this phone is shown to whoever has it now.
 *
 * Video scenes need the pose model: LOOK_POSE_MODEL=<dir with pose_landmarker_lite.task>
 * (scripts/fetch-pose-assets.mjs has its address). Without it they are skipped.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const argv = process.argv.slice(2);
const flag = (name, fallback) => { const i = argv.indexOf(`--${name}`); if (i < 0) return fallback; const v = argv[i + 1]; if (v === undefined || v.startsWith("--")) { argv.splice(i, 1); return true; } argv.splice(i, 2); return v; };
const OUT = String(flag("out", "recorder")); const DIR = String(flag("dir", "/tmp/look-recorder")).replace(/\/?$/, "/");
const SIZES = String(flag("size", "393x852")).split(",").map((s) => s.split("x").map(Number));
const THEMES = String(flag("theme", "light,dark")).split(",");
const COLS = Number(flag("cols", 0)); const REDUCE = !!flag("reduce", false); const LIST = !!flag("list", false); const KEEP = !!flag("keep", false);
const { BASE, LAUNCH, answering, open, phone, playwright, sleep } = await import("./phone.mjs");
const F = await import("./look-fixtures.mjs");
mkdirSync(DIR, { recursive: true });

/* ------------------------------------------------------------- a voice */
const RATE = 48_000;
function wav(path, seconds, speak) {
  let seed = 7;
  const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const n = seconds * RATE; const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = (r() - 0.5) * 0.004;
  for (let at = 0.3; speak && at < seconds - 1; ) {
    const dur = 1.5 + r() * 3.8; const from = Math.floor(at * RATE); const m = Math.min(n - from, Math.floor(dur * RATE)); let ph = 0; const loud = 0.6 + r() * 0.45; const words = Array.from({ length: Math.ceil(dur * 2.6) + 2 }, () => 0.32 + r() * 0.68);
    for (let i = 0; i < m; i++) {
      const x = i / RATE; const w = x * 2.6; const k = w - Math.floor(w); const word = words[Math.floor(w)] * (1 - k) + words[Math.floor(w) + 1] * k;
      ph += (2 * Math.PI * 118 * (1 + 0.1 * Math.sin(4.4 * x)) * (1 - (0.12 * x) / dur)) / RATE;
      let v = 0; for (let h = 1; h < 14; h++) v += Math.sin(h * ph) / h;
      out[from + i] += 0.115 * v * loud * word * (0.18 + 0.82 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 4.4 * x)) ** 1.4) * Math.sin(Math.PI * Math.min(1, x / dur)) ** 0.45;
    }
    at += dur + [0.28, 0.4, 0.55, 1.3, 1.9][Math.floor(r() * 5)];
  }
  const data = Buffer.alloc(n * 2); for (let i = 0; i < n; i++) data.writeInt16LE(Math.round(Math.max(-0.98, Math.min(0.98, out[i])) * 32767), i * 2);
  const h = Buffer.alloc(44); h.write("RIFF", 0); h.writeUInt32LE(36 + data.length, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(data.length, 40);
  writeFileSync(path, Buffer.concat([h, data]));
  return path;
}

/* ------------------------------------------------- what a scene can do */
const m = F.analyzeBody.metrics;
const EARLY = { durationS: m.durationS, transcript: F.analyzeBody.transcript, words: F.analyzeBody.words, wordCount: m.wordCount, wpm: m.wpm, fillerCount: m.fillerCount, fillers: m.fillers, scorable: true, reads: true };
const dayOf = (ago) => { const d = new Date(Date.now() - ago * 86_400_000); return d.toLocaleDateString("en-CA", { timeZone: "Australia/Melbourne" }); };
const CUE = { v: 1, cue: { kind: "filler", word: "like", from: 9, last: 9, givenOn: dayOf(1), answeredOn: null, tries: 0, line: { text: "The thing about habits is, ‖ they compound quietly for months.", at: 31.4 } }, aside: [], at: new Date(Date.now() - 86_000_000).toISOString() };
const left = (n) => ({ "ethos.scored.left": JSON.stringify({ uid: "u1", day: dayOf(0), left: n }) });
const RECORD = 'main button[data-record="start"]:not([aria-disabled])'; const STOP = 'main button[data-record="stop"]';
/** The small key under it, for whoever is offered half a minute first. */
const THINK = 'main [data-under="think"]';
/** The key before the topic has come: it has words on it and no microphone. */
const WORDS = 'main button[data-record="words"]';

const rec = async (p, ms = 2600) => { await p.click(RECORD); await p.waitForSelector(STOP, { timeout: 30000 }); await sleep(ms); };
/** To a second of the recording, its own clock run fast. */
/**
 * Until he has cut in: at 3 seconds where the address may say so (a dev server), and on a build when the round does.
 * It is the longest line he has (lib/games.ts), and it stays up: a picture takes seconds while the page reads the camera.
 */
const cutsIn = async (p) => {
  await p.evaluate(() => { const real = window.setTimeout.bind(window); window.setTimeout = (f, ms, ...a) => real(f, ms === 3500 ? 60_000 : ms, ...a); Math.random = () => 0.7; });
  await rec(p, 300);
  await p.waitForSelector(".cut-words", { timeout: 60_000 }); await sleep(1500);
};
const to = async (p, s) => { await p.evaluate((s) => window.__fast(s), s); await p.waitForFunction(() => !window.__going, null, { timeout: 20000 }); await sleep(500); };
const stop = async (p) => { await p.click(STOP); };
const LESSON = "/rep?lesson=the-cold-open&q=1"; const LAST = "/rep?lesson=the-landing&q=3"; const GAME = "/rep?game=qa&q=qa2";
const fail = (status, body = { error: "x" }) => ({ status, body });

/** name: { at, does, and what the phone or the server is like } */
const SCENES = {
  "ready": { at: LESSON },
  "ready-long": { at: "/rep?topic=t4" },
  "ready-old": { at: "/rep?lesson=p4" },
  "ready-1-left": { at: LESSON, set: left(1) },
  "ready-0-left": { at: LESSON, set: left(0) },
  "ready-memory": { at: LAST },
  "ready-first": { at: `${LESSON}&first=1&goal=30`, noInApp: true },
  "ready-offline": { at: LESSON, offline: true },
  "ready-browser": { at: LESSON, ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 Instagram 360.0.0.0.0" },
  "ready-news": { at: LESSON, none: true },
  "ready-repair": { at: LESSON, missed: true },
  "ready-warm": { at: `${LESSON}&ready=1`, cue: true, first: WORDS },
  "ready-warm-long": { at: `${LESSON}&ready=1`, cue: true, first: WORDS, cueIs: { line: { text: "I think the reason nobody finishes the books they buy is that ‖ we buy who we would like to be", at: 12 } } },
  "ready-warm-said": { at: `${LESSON}&ready=1`, cue: true, first: WORDS, does: async (p) => { await p.click(WORDS); await sleep(600); } },
  "ready-warm-skip": { at: `${LESSON}&ready=1`, cue: true, first: WORDS, does: (p) => p.click("[data-under=skip]") },
  /* about how fast they went, where there is no word to leave out: the sentence is Ethos's own */
  "ready-warm-pace": { at: `${LESSON}&ready=1`, cue: true, first: WORDS, cueIs: { kind: "fast", word: null, from: 178, last: 178, line: null } },
  /* a phone two people use: what the last one said is kept on it under their name, and this one's own cannot be read */
  "ready-warm-other": { at: `${LESSON}&ready=1`, cue: "u2", noCue: true, none_of: "[data-warmup]" },
  "ready-crowd": { at: "/rep?lesson=f1&mods=crowd", premium: true },
  "ready-tight": { at: "/rep?lesson=f1&mods=tight", premium: true },
  "ready-camera": { at: LESSON, video: true, does: (p) => p.click("[data-camera]") },
  "ready-no-video": { at: LESSON, video: true, noPose: true, does: async (p) => { await p.click("[data-camera]"); await sleep(2500); } },
  "boss": { at: "/rep?boss=crispr" },
  "game-qa": { at: GAME },
  "game-qa-2": { at: `${GAME}&level=2`, games: true },
  "game-levels": { at: `${GAME}&level=2`, games: true, does: (p) => p.click("main [data-level]") },
  "game-rush": { at: "/rep?game=rush&q=ru3", premium: true },
  "game-interview": { at: "/rep?game=interview&q=iv9", premium: true },
  "game-hidden": { at: "/rep?game=interview&q=iv9&level=2", premium: true, climbed: true },
  "live-hidden": { at: "/rep?game=interview&q=iv9&level=2", premium: true, climbed: true, does: (p) => rec(p, 3000) },
  /* a Premium game that is not theirs today: an old address goes to Games, whose key says when it is */
  "game-locked": { at: "/rep?game=rush&q=ru3", played: true, first: "main h1", does: async (p) => { await p.waitForURL(/\/games/, { timeout: 20000 }); await sleep(900); } },
  "boss-0-left": { at: "/rep?boss=crispr", set: left(0) },
  "game-0-left": { at: GAME, set: left(0) },
  "opening": { at: LESSON, mic: "slow", does: async (p) => { await p.click(RECORD); await sleep(1100); } },
  /* somebody who has asked for half a minute first is offered it, and the microphone records whatever they have asked for */
  "ready-think": { at: LESSON, think: true },
  "think": { at: LESSON, think: true, does: async (p) => { await p.click(THINK); await sleep(1400); } },
  "think-long": { at: "/rep?topic=t4", think: true, does: async (p) => { await p.click(THINK); await sleep(1400); } },
  "think-over": { at: LESSON, think: true, does: async (p) => { await p.click(THINK); await p.waitForFunction(() => [...document.querySelectorAll("main .says-top .tip")].some((e) => !e.closest(".invisible") && /Whenever/.test(e.textContent)), null, { timeout: 45000 }); await sleep(700); } },
  "think-live": { at: LESSON, think: true, does: async (p) => { await p.click(THINK); await sleep(2400); await rec(p, 2600); } },
  "live": { at: LESSON, does: (p) => rec(p, 3400) },
  "live-tip": { at: LESSON, does: async (p) => { await rec(p); await to(p, 19); } },
  "live-half": { at: LESSON, does: async (p) => { await rec(p); await to(p, 38); } },
  "live-there": { at: LESSON, does: async (p) => { await rec(p); await to(p, 63); } },
  "live-first": { at: `${LESSON}&first=1&goal=30`, noInApp: true, does: async (p) => { await rec(p); await to(p, 34); } },
  "live-late": { at: LESSON, does: async (p) => { await rec(p); await to(p, 82); } },
  "live-memory": { at: LAST, does: (p) => rec(p, 4200) },
  "live-boss": { at: "/rep?boss=crispr", does: async (p) => { await rec(p); await to(p, 24); } },
  "live-rush": { at: "/rep?game=rush&q=ru3&level=2", premium: true, games: true, does: async (p) => { await rec(p); await to(p, 25); } },
  "live-window": { at: "/rep?game=interview&q=iv9", premium: true, does: async (p) => { await rec(p); await to(p, 41); } },
  "live-cut-in": { at: `${GAME}&cutinAt=3`, does: cutsIn },
  /* the three rooms (components/rep/sets): before is game-qa, game-rush, game-interview and game-hidden; here they are during, and as it ends */
  "room-door": { at: GAME, does: async (p) => { await rec(p); await to(p, 9); } },
  "room-glass-short": { at: "/rep?game=rush&q=ru3&level=3", premium: true, climbed: ["rush", 3] },
  "room-glass": { at: "/rep?game=rush&q=ru3", premium: true, does: async (p) => { await rec(p); await to(p, 22); } },
  "room-glass-last": { at: "/rep?game=rush&q=ru3", premium: true, does: async (p) => { await rec(p); await to(p, 41); } },
  "room-panel": { at: "/rep?game=interview&q=iv9", premium: true, does: async (p) => { await rec(p); await to(p, 22); } },
  "room-panel-asks": { at: "/rep?game=interview&q=iv9&level=3&cutinAt=3", premium: true, climbed: ["interview", 3], does: cutsIn },
  "room-panel-green": { at: "/rep?game=interview&q=iv9", premium: true, does: async (p) => { await rec(p); await to(p, 63); } },
  "room-panel-nearly": { at: "/rep?game=interview&q=iv9", premium: true, does: async (p) => { await rec(p); await to(p, 82); } },
  "live-camera": { at: LESSON, video: true, does: async (p) => { await p.click("[data-camera]"); await sleep(400); await rec(p, 5200); } },
  /* nobody stands in front of a fake camera, so what a slip looks like is put there by hand */
  "live-camera-slip": { at: LESSON, video: true, does: async (p) => { await p.click("[data-camera]"); await sleep(400); await rec(p, 3200); await p.evaluate(() => { const on = document.querySelector("main .stage-self"); on.querySelector(".self-view").setAttribute("data-slip", ""); const b = document.createElement("b"), t = document.createElement("span"); b.className = "stage-says"; t.textContent = "Eyes up"; b.append(t); on.append(b); }); await sleep(300); } },
  "live-camera-cut-in": { at: `${GAME}&cutinAt=3`, video: true, does: async (p) => { await p.click("[data-camera]"); await sleep(400); await cutsIn(p); } },
  /* they looked at the sheet and went on: the camera waited with the mic */
  "live-camera-again": { at: LESSON, video: true, does: async (p) => { await p.click("[data-camera]"); await sleep(400); await rec(p, 3200); await p.click('main button[aria-label="Leave"]'); await sleep(3000); await p.locator("[data-look=leave] .key", { hasText: "Keep talking" }).click(); await sleep(2600); } },
  "leave": { at: LESSON, does: async (p) => { await rec(p); await to(p, 14); await p.click('main button[aria-label="Leave"]'); await sleep(700); } },
  "leave-short": { at: LESSON, does: async (p) => { await rec(p, 5200); await p.click('main button[aria-label="Leave"]'); await sleep(700); } },
  "leave-round": { at: GAME, does: async (p) => { await rec(p); await to(p, 14); await p.click('main button[aria-label="Leave"]'); await sleep(700); } },
  "leave-past": { at: LESSON, does: async (p) => { await rec(p); await to(p, 72); await p.click('main button[aria-label="Leave"]'); await sleep(700); } },
  "over": { at: LESSON, does: async (p) => { await rec(p); await to(p, 14); await p.click('main [data-under="over"]'); await sleep(700); } },
  "over-round": { at: GAME, does: async (p) => { await rec(p); await to(p, 14); await p.click('main [data-under="over"]'); await sleep(700); } },
  /* a call took the mic while the sheet was asking */
  "asked-lost": { at: LESSON, does: async (p) => { await rec(p); await to(p, 14); await p.click('main button[aria-label="Leave"]'); await sleep(700); await p.evaluate(() => window.__loseMic()); await sleep(1400); } },
  "asked-lost-round": { at: GAME, does: async (p) => { await rec(p); await to(p, 14); await p.click('main button[aria-label="Leave"]'); await sleep(700); await p.evaluate(() => window.__loseMic()); await sleep(1400); } },
  "short": { at: LESSON, does: async (p) => { await rec(p, 500); await stop(p); await sleep(700); } },
  "silent": { at: LESSON, server: fail(422, { error: "unheard", unheard: true }), does: async (p) => { await rec(p, 5600); await stop(p); await sleep(2200); } },
  "blocked-safari": { at: LESSON, mic: "denied", ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1", does: async (p) => { await p.click(RECORD); await sleep(900); } },
  "blocked-home": { at: LESSON, mic: "denied", home: true, ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1", does: async (p) => { await p.click(RECORD); await sleep(900); } },
  "blocked-app": { at: LESSON, mic: "denied", app: true, does: async (p) => { await p.click(RECORD); await sleep(900); } },
  "blocked-chrome": { at: LESSON, mic: "denied", does: async (p) => { await p.click(RECORD); await sleep(900); } },
  "no-mic": { at: LESSON, mic: "none", does: async (p) => { await p.click(RECORD); await sleep(900); } },
  "wait-stop": { at: LESSON, server: "held", does: async (p) => { await rec(p); await to(p, 21); await stop(p); await sleep(900); } },
  "wait-writing": { at: LESSON, server: "held", does: async (p) => { await rec(p); await to(p, 41); await stop(p); await sleep(500); await p.evaluate(() => { window.__open(); window.__say({ stage: "received" }); window.__say({ stage: "transcribing" }); }); await sleep(1300); } },
  "wait-words": { at: LESSON, server: "held", does: async (p) => { await rec(p); await to(p, 62); await stop(p); await sleep(400); await p.evaluate((early) => { window.__open(); window.__say({ stage: "received" }); window.__say({ stage: "measured", early }); }, EARLY); await sleep(1200); } },
  "wait-found": { at: LESSON, server: "held", does: async (p) => { await rec(p); await to(p, 62); await stop(p); await sleep(400); await p.evaluate((early) => { window.__open(); window.__say({ stage: "received" }); window.__say({ stage: "measured", early }); }, EARLY); await sleep(4200); } },
  "wait-score": { at: LESSON, server: "held", does: async (p) => { await rec(p); await to(p, 62); await stop(p); await sleep(400); await p.evaluate((early) => { window.__open(); window.__say({ stage: "received" }); window.__say({ stage: "measured", early }); }, EARLY); await sleep(10400); } },
  "wait-past": { at: LESSON, server: "held", does: async (p) => { await rec(p); await to(p, 72); await stop(p); await sleep(1200); } },
  "wait-round": { at: `${GAME}&cutinAt=3`, server: "held", does: async (p) => { await rec(p, 5200); await to(p, 26); await stop(p); await sleep(1200); } },
  "wait-lost": { at: LESSON, server: "held", does: async (p) => { await rec(p); await to(p, 16); await p.evaluate(() => window.__loseMic()); await sleep(1200); } },
  /* past the time somebody should be made to wait: what he is doing and the way out of here take turns */
  "wait-late": { at: LESSON, server: "held", does: async (p) => { await rec(p); await to(p, 34); await stop(p); await sleep(600); await p.evaluate((early) => { window.__open(); window.__say({ stage: "received" }); window.__say({ stage: "measured", early }); }, EARLY); await p.waitForFunction(() => /Go if you like/.test(document.querySelector(".wait-says")?.textContent ?? ""), null, { timeout: 40000 }); await sleep(500); } },
  "wait-failed": { at: LESSON, server: fail(500), does: async (p) => { await rec(p); await to(p, 34); await stop(p); await sleep(3900); } },
  "kept-offline": { at: LESSON, server: "real", does: async (p, c) => { await rec(p); await to(p, 41); await c.setOffline(true); await stop(p); await p.waitForSelector("[data-take-outcome]", { timeout: 40000 }); await sleep(700); } },
  "kept-server": { at: LESSON, server: fail(500), does: async (p) => { await rec(p); await to(p, 41); await stop(p); await impatient(p); await sleep(700); } },
  "kept-down": { at: LESSON, server: fail(503, { error: "x" }), does: async (p) => { await rec(p); await to(p, 41); await stop(p); await impatient(p); await sleep(700); } },
  /* Not now: it is safe, what it needs, and the way to it. With no signal it says the same, and once they have said yes, that it sends itself */
  "kept-consent": { at: LESSON, set: F.UNASKED, server: fail(428, { error: "x", aiConsent: true }), does: async (p) => { await rec(p); await to(p, 41); await stop(p); await p.waitForSelector("[data-ai-consent-not-now]", { timeout: 40000 }); await sleep(700); await p.click("[data-ai-consent-not-now]"); await p.waitForSelector("[data-take-outcome]", { timeout: 40000 }); await sleep(900); } },
  "kept-unasked": { at: LESSON, set: F.UNASKED, server: "real", does: async (p, c) => { await rec(p); await to(p, 41); await c.setOffline(true); await stop(p); await p.waitForSelector("[data-take-outcome]", { timeout: 40000 }); await sleep(700); } },
  "kept-agreed": { at: LESSON, set: F.UNASKED, server: "real", does: async (p, c) => { await rec(p); await to(p, 41); await c.setOffline(true); await stop(p); await p.waitForSelector("[data-take-outcome]", { timeout: 40000 }); await sleep(700); await p.click("main [data-take-tap]"); await p.waitForSelector("[data-ai-consent-agree]"); await sleep(700); await p.click("[data-ai-consent-agree]"); await p.waitForSelector("[data-take-outcome=offline]", { timeout: 9000 }); await sleep(900); } },
  "kept-day": { at: LESSON, server: fail(429, { error: "That’s the practice limit for today.", window: "day", retryAfterS: 9000 }), does: kept },
  "kept-hour": { at: LESSON, server: fail(429, { error: "That’s a lot of practice in one hour.", window: "hour", retryAfterS: 2400 }), does: kept },
  "kept-signed-out": { at: LESSON, server: fail(401), noRefresh: true, does: kept },
  "kept-guest-full": { at: LESSON, server: fail(429, { error: "Ethos is full of guests right now. Create an account to keep going.", guestFull: true, retryAfterS: 3600 }), does: kept },
  "kept-guest-big": { at: LESSON, server: fail(413, { error: "Without an account, a recording can be up to 4 MB. Create an account to send a longer one.", tooBig: true }), does: kept },
  "kept-only-here": { at: LESSON, server: "real", noStore: true, does: async (p, c) => { await rec(p); await to(p, 41); await c.setOffline(true); await stop(p); await p.waitForSelector("[data-take-outcome]", { timeout: 40000 }); await sleep(700); } },
  "unreadable": { at: LESSON, server: fail(400), does: async (p) => { await rec(p, 3200); await stop(p); await sleep(2200); } },
  "too-big": { at: LESSON, server: fail(413), does: async (p) => { await rec(p, 3200); await stop(p); await sleep(2200); } },
  "consent": { at: LESSON, set: F.UNASKED, server: fail(428, { error: "x", aiConsent: true }), does: async (p) => { await rec(p); await to(p, 34); await stop(p); await p.waitForSelector("[data-ai-consent]", { timeout: 40000 }); await sleep(900); } },
  "consent-failed": { at: LESSON, set: F.UNASKED, server: fail(428, { error: "x", aiConsent: true }), noConsent: true, does: async (p) => { await rec(p); await to(p, 34); await stop(p); await p.waitForSelector("[data-ai-consent]", { timeout: 40000 }); await sleep(700); await p.click("[data-ai-consent-agree]"); await sleep(1500); } },
  "another": { at: LESSON, server: "real", does: async (p, c) => { await rec(p); await to(p, 41); await c.setOffline(true); await stop(p); await p.waitForSelector("[data-take-links]", { timeout: 15000 }); await sleep(500); await p.click("[data-take-links]"); await sleep(700); } },
  "blank": { at: LESSON, asleep: true },
  /* letting go of one that only this screen has: it is asked first (components/rep/Kept.tsx) */
  "kept-let-go": { at: LESSON, server: "real", noStore: true, does: async (p, c) => { await rec(p); await to(p, 41); await c.setOffline(true); await stop(p); await p.waitForSelector("[data-take-links]", { timeout: 40000 }); await sleep(700); await p.click("[data-take-links] .key, [data-take-links]"); await sleep(1100); } },
  /* and what is said on Today about one that was left behind: its row, and the strip over the tabs (components/OutboxRetry.tsx) */
  "strip-consent": { at: LESSON, set: F.UNASKED, server: fail(428, { error: "x", aiConsent: true }), does: async (p, c) => { await c.route("**/api/ai-consent*", (r) => r.fulfill(F.json({ required: true, consent: false, version: 1 }))); await rec(p); await to(p, 34); await stop(p); await p.waitForSelector("[data-ai-consent-not-now]", { timeout: 40000 }); await sleep(700); await p.click("[data-ai-consent-not-now]"); await p.waitForSelector("[data-take-outcome]", { timeout: 40000 }); await sleep(700); await p.click("main button.ico"); await p.waitForSelector("[data-row=waiting]", { timeout: 30000 }); await sleep(1500); } },
  "strip-landed": { at: "/about", first: "main h1", server: { status: 200, body: { ...F.analyzeBody, repId: "rep-live" } }, does: waiting },
  "strip-lost": { at: "/about", first: "main h1", server: fail(422, { error: "unheard", unheard: true }), does: waiting },
};
/** One that has waited on this phone since a minute ago, and Today, which sends it. */
async function waiting(p) {
  await p.evaluate(async (envelope) => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open("ethos-outbox", 1); r.onupgradeneeded = () => r.result.createObjectStore("reps", { keyPath: "id" }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const at = Date.now() - 60_000;
    await new Promise((res) => { const tx = db.transaction("reps", "readwrite"); tx.objectStore("reps").put({ id: `${at}-h4-seeded`, createdAt: at, audio: new Blob([new Uint8Array(2000)], { type: "audio/webm" }), filename: "rep.webm", fields: { lessonId: "h4", recordedAt: String(at), envelope }, owner: "u1" }); tx.oncomplete = res; });
    db.close();
  }, JSON.stringify({ levels: Array.from({ length: 680 }, (_, i) => (i % 9) / 20), rate: 20, clock: true }));
  await p.goto(`${BASE}/`); await p.waitForSelector("[data-strip=landed] .toast, [data-row=unheard]", { timeout: 40000 }); await sleep(1300);
}
/** Send it now, every time it is offered, until it has given up. */
async function impatient(p) {
  for (let i = 0; i < 80 && !(await p.locator("[data-take-outcome]").count()); i++) { await p.evaluate(() => document.querySelector("[data-send-now]")?.click()); await sleep(400); }
  await p.waitForSelector("[data-take-outcome]", { timeout: 40000 });
}
async function kept(p) { await rec(p); await to(p, 41); await stop(p); await p.waitForSelector("[data-take-outcome]", { timeout: 40000 }); await sleep(700); }

if (LIST) { console.log(Object.keys(SCENES).join(" ")); process.exit(0); }
const names = Object.keys(SCENES).filter((n) => !argv.length || argv.some((a) => n === a || (a.endsWith("*") ? n.startsWith(a.slice(0, -1)) : false) || (!SCENES[a] && n.startsWith(a))));
const MODEL = process.env.LOOK_POSE_MODEL; const VIDEO = !!MODEL && existsSync(join(MODEL, "pose_landmarker_lite.task"));
const WASM = new URL("../node_modules/@mediapipe/tasks-vision/wasm/", import.meta.url).pathname;

const { chromium } = await playwright();
const dirOf = join(tmpdir(), "look-recorder-voice"); mkdirSync(dirOf, { recursive: true });
const VOICE = existsSync(join(dirOf, "voice.wav")) ? join(dirOf, "voice.wav") : wav(join(dirOf, "voice.wav"), 60, true);
const QUIET = existsSync(join(dirOf, "quiet.wav")) ? join(dirOf, "quiet.wav") : wav(join(dirOf, "quiet.wav"), 10, false);
const browsers = {};
const browserFor = async (file) => (browsers[file] ??= await chromium.launch({ args: [...LAUNCH.args, `--use-file-for-fake-audio-capture=${file}`] }));

/** In the page before anything of the app's: a clock that can be run on, a mic that can be refused or taken away, and the server. */
function stand({ server, mic, noStore, think, app, home }) {
  if (home) Object.defineProperty(navigator, "standalone", { get: () => true, configurable: true });
  const now = performance.now.bind(performance); const date = Date.now.bind(Date); const raf = window.requestAnimationFrame.bind(window);
  let skew = 0, want = 0, on = false;
  performance.now = () => now() + skew; Date.now = () => Math.round(date() + skew);
  /* by what the clock on the screen says, or by itself where there is none */
  const reads = () => { const [a, b] = (document.querySelector("[data-clock][data-on]")?.textContent ?? "").split(":").map(Number); return a * 60 + b; };
  const tick = () => { raf(tick); if (!on) return; const at = reads(); if (at >= want || (Number.isNaN(at) && skew >= want * 1000)) { on = window.__going = false; return; } skew += at > want - 2 ? 40 : 170; };
  raf(tick);
  window.__fast = (to) => { want = Number.isNaN(reads()) ? skew / 1000 + to : to; on = window.__going = true; };
  const md = navigator.mediaDevices; const gum = md.getUserMedia.bind(md); const streams = [];
  md.getUserMedia = async (c) => {
    if (mic === "denied") throw new DOMException("Permission denied", "NotAllowedError");
    if (mic === "none") throw new DOMException("Requested device not found", "NotFoundError");
    if (mic === "slow") await new Promise((r) => setTimeout(r, 9000));
    const s = await gum(c); streams.push(s); return s;
  };
  window.__loseMic = () => { for (const s of streams) for (const t of s.getTracks()) { t.stop(); t.dispatchEvent(new Event("ended")); } };
  if (noStore) Object.defineProperty(IDBFactory.prototype, "open", { value: () => { throw new DOMException("refused", "UnknownError"); }, configurable: true });
  if (app) { window.webkit = { messageHandlers: { bridge: { postMessage() {} } } }; window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {} }; }
  if (think) { const p = JSON.parse(localStorage.getItem("ethos.prefs") ?? "{}"); localStorage.setItem("ethos.prefs", JSON.stringify({ ...p, frameStep: true })); }
  if (!server) return;
  const real = window.fetch.bind(window); const enc = new TextEncoder();
  window.fetch = (input, init) => {
    const url = typeof input === "string" ? input : (input.url ?? input.href);
    if (!/\/api\/analyze\b/.test(url)) return real(input, init);
    if (navigator.onLine === false) return Promise.reject(new TypeError("Failed to fetch"));
    if (server === "real") return real(input, init);
    if (server !== "held") return new Promise((r) => setTimeout(() => r(new Response(JSON.stringify(server.body), { status: server.status, headers: { "Content-Type": "application/json" } })), 500));
    return new Promise((resolve) => { window.__open = () => resolve(new Response(new ReadableStream({ start(c) { window.__say = (line) => c.enqueue(enc.encode(JSON.stringify(line) + "\n")); } }), { status: 200, headers: { "Content-Type": "application/x-ndjson" } })); });
  };
}

let bad = 0; const shots = [];
/** A scene that never got there (the server was compiling, the machine was busy) is done again before it counts. */
async function shoot(name, size, theme) {
  if (SCENES[name].video && !VIDEO) return console.log(`skip  ${name}: no pose model (LOOK_POSE_MODEL)`);
  for (let left = 2; ; left--) if ((await once(name, size, theme, left === 0)) || left === 0) return;
}
async function once(name, [w, h], theme, last) {
  const s = SCENES[name]; const wrong = [];
  const tag = `${name} ${w}x${h} ${theme}`; const say = (t) => wrong.push(t);
  const browser = await browserFor(name === "silent" ? QUIET : VOICE);
  /* somebody saving a file is a hot reload, and that lets go of the mic half way through a scene */
  const { context, page, said } = await phone(browser, { w, h, theme, reduce: REDUCE, set: { ...left(3), ...(s.set ?? {}) }, ...(s.app ? { ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0" } : s.ua ? { ua: s.ua } : null) });
  await context.routeWebSocket?.(/webpack-hmr/, () => {});
  await context.addInitScript(stand, { server: s.server ?? null, mic: s.mic ?? null, noStore: !!s.noStore, think: !!s.think, app: !!s.app, home: !!s.home });
  if (s.premium) await context.route("http://supabase.local/rest/v1/profiles**", (r) => r.request().method() === "GET" ? r.fulfill(F.json(/object/.test(r.request().headers().accept ?? "") ? { ...F.profile, premium: true } : [{ ...F.profile, premium: true }])) : r.fallback());
  if (s.none) await context.route("http://supabase.local/rest/v1/reps**", (r) => r.fulfill(F.json([])));
  if (s.missed) {
    /* spoke five days running, then not yesterday, and no freeze to cover it */
    const last = F.reps.at(-1);
    const rows = [6, 5, 4, 3, 2].map((ago) => ({ ...last, id: `run-${ago}`, client_id: `run-${ago}`, scorable: true, created_at: new Date(Date.now() - ago * 86_400_000).toISOString() }));
    await context.route("http://supabase.local/rest/v1/reps**", (r) => r.fulfill(F.json(rows)));
    await context.route(/supabase\.local\/rest\/v1\/(streak_freezes|freezes|coins)/, (r) => r.fulfill(F.json([])));
  }
  if (s.climbed) {
    const last = F.reps.at(-1);
    const [game, at] = s.climbed === true ? ["interview", 2] : s.climbed;
    /* two rounds won on two days open the next level (lib/ladder.ts), so four of them for the third */
    const cap = { rush: [45, 30, 20], interview: [90, 90, 90] }[game];
    const rows = Array.from({ length: (at - 1) * 2 }, (_, i) => { const ago = (at - 1) * 4 - i * 2, level = 1 + Math.floor(i / 2), of = cap[level - 1], id = `${game}-${ago}`; return { ...last, id, client_id: id, lesson_id: `game:${game}:${game === "rush" ? "ru1" : "iv3"}`, created_at: new Date(Date.now() - ago * 86_400_000).toISOString(), ethos_index: 700 + ago, round: { v: 1, game, level, cap: of, durationS: of - 16, stoppedBy: "you", lastWord: of - 17, spare: 17, stars: 2, scorable: true, counted: true, best: 700 + ago, firstWord: 0.6, inWindow: true, numberAtEnd: null, cutIns: [] } }; });
    await context.route("http://supabase.local/rest/v1/reps**", (r) => (/game/.test(decodeURIComponent(r.request().url())) ? r.fulfill(F.json(rows)) : r.fallback()));
  }
  if (s.cue) await context.addInitScript(([uid, state]) => localStorage.setItem("ethos.cue", JSON.stringify({ uid, state })), [s.cue === true ? "u1" : s.cue, s.cueIs ? { ...CUE, cue: { ...CUE.cue, ...s.cueIs } } : CUE]);
  if (s.noCue) await context.route("http://supabase.local/rest/v1/profiles**", (r) => (/carried_cue/.test(r.request().url()) ? r.fulfill(F.json({ message: "down" }, 500)) : r.fallback()));
  if (s.noRefresh) await context.route("http://supabase.local/auth/v1/token**", (r) => r.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: "invalid_grant" }) }));
  if (s.noConsent) await context.route("http://supabase.local/auth/v1/user**", (r) => r.request().method() === "PUT" ? r.fulfill({ status: 500, contentType: "application/json", body: "{}" }) : r.fallback());
  /* the stand-in camera is a laptop's, wider than it is tall. A phone's stands on end. */
  if (s.video && h > w) await context.addInitScript(() => document.addEventListener("DOMContentLoaded", () => document.head.append(Object.assign(document.createElement("style"), { textContent: ".self-view > video { aspect-ratio: 3 / 4; height: 480px; object-fit: cover; }" }))));
  if (s.video) await context.route("**/pose/**", (r) => { if (s.noPose) return r.fulfill({ status: 404, body: "" }); const f = new URL(r.request().url()).pathname.split("/").pop(); const p = f.endsWith(".task") ? join(MODEL, f) : join(WASM, f); return existsSync(p) ? r.fulfill({ body: readFileSync(p), contentType: f.endsWith(".js") ? "text/javascript" : f.endsWith(".wasm") ? "application/wasm" : "application/octet-stream" }) : r.fulfill({ status: 404, body: "" }); });
  if (s.asleep) await context.route("**/_next/static/chunks/**", (r) => r.abort());
  const file = `${DIR}${OUT}-${name}-${w}x${h}-${theme}.png`; let threw = false;
  try {
    /* a dev server that is compiling can hand over half a script, and then the page never wakes; one that is out of memory starts itself again: ask again */
    for (let i = 0; ; i++) {
      try { await open(page, s.at, said); if (!s.asleep) await page.waitForSelector(s.first ?? RECORD, { timeout: 25000 }); break; } catch (e) { if (i === 4) throw e; said.length = 0; await answering("/rep"); }
    }
    /* The first frame is rows of dots until the page wakes (`Blank`), and a server that is compiling takes longer over that than `open` waits. It has woken now, or was never meant to. */
    for (let i = said.length; i--; ) if (/still loading/.test(said[i])) said.splice(i, 1);
    if (s.offline) await context.setOffline(true);
    await sleep(s.asleep ? 400 : 1300);
    const before = await page.evaluate(() => { const r = document.querySelector("main .rec")?.getBoundingClientRect(); return r ? r.top - (document.querySelector("main .rec[aria-disabled]") ? 0 : 0) : null; });
    if (s.does) await s.does(page, context);
    await sleep(500);
    const it = await page.evaluate(() => {
      const W = innerWidth, H = innerHeight; const out = []; const box = (q) => { const el = document.querySelector(q); const r = el?.getBoundingClientRect(); return r && r.width ? { top: r.top, bottom: r.bottom, h: r.height } : null; };
      for (const el of document.querySelectorAll("main *")) { const r = el.getBoundingClientRect(); if (r.width > 1 && (r.right > W + 1.5 || r.left < -1.5)) { let p = el.parentElement, cut = false; while (p && p.tagName !== "MAIN") { if (/hidden|auto|scroll|clip/.test(getComputedStyle(p).overflowX)) { cut = true; break; } p = p.parentElement; } if (!cut && !el.closest(".demos,.halo,.wait-words")) out.push(`${el.tagName.toLowerCase()}.${String(el.className?.baseVal ?? el.className).slice(0, 30)} ${Math.round(r.left)}..${Math.round(r.right)}`); } }
      /* him and the clock are clear of the words over them, and what is at the foot of the line is clear of the words under it */
      const stage = document.querySelector("main .stage"), tops = stage ? [...stage.querySelectorAll(":scope > .clock:not([data-away]), :scope > .stage-him .d-up")].map((e) => Math.round(e.getBoundingClientRect().top - stage.getBoundingClientRect().top)) : [], room = stage ? { over: Math.min(...tops), has: Math.round(stage.getBoundingClientRect().height) } : null;
      /* less motion makes every colour a transition of 1ms, and a colour read inside one is the colour before it */
      const token = (name) => { const i = document.createElement("i"); i.style.cssText = `transition:none!important;color:var(${name})`; document.body.append(i); const c = getComputedStyle(i).color; i.remove(); return c; };
      const key = document.querySelector("main .rec:not([aria-disabled]):not([aria-busy])"), k = key && getComputedStyle(key), r = key?.getBoundingClientRect();
      const face = key && { is: k.backgroundColor, want: token(key.hasAttribute("data-on") ? "--bad" : "--go"), round: Math.abs(r.width - r.height) < 1 && k.borderTopLeftRadius === "50%", mark: k.color };
      const his = document.querySelector("main .cut-words, main .stage-him[data-at^=clock]")?.getBoundingClientRect(), them = document.querySelector("main .stage-self[data-shown]")?.getBoundingClientRect();
      const hidden = !!his && !!them && them.width > 2 && his.right > them.left + 1 && his.left < them.right && his.bottom > them.top + 1 && his.top < them.bottom;
      /* in a room, whatever stands in it is clear of every word over it, and he is when he comes out of the door (his ear is measured, and not the shapes it is cut from) */
      const words = [...document.querySelectorAll("main .says-top :is(.cut-words, .topic > .keeps > span, .tip)")].filter((e) => !e.closest(".invisible") && !e.classList.contains("invisible") && getComputedStyle(e).opacity !== "0" && e.textContent.trim()).flatMap((e) => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()]; });
      const things = [...document.querySelectorAll("main .set :is(.door-frame, .door-barges .d-ear-l > path, .door-barges .d-ear-r > path, .panel-clock, .panel-him .d-ear-l > path, .set-figure)")].filter((e) => getComputedStyle(e).opacity !== "0").map((e) => [String(e.className.baseVal || e.parentElement.className.baseVal || e.className), e.getBoundingClientRect()]);
      const into = things.filter(([, t]) => words.some((r) => r.right > t.left + 2 && r.left < t.right - 2 && r.bottom - (r.height * 0.18) > t.top + 1 && r.top < t.bottom - 1)).map(([n]) => n);
      return { W, H, face, hidden, into, wide: out.slice(0, 3), scrolls: document.documentElement.scrollHeight - H, rec: box("main .rec"), stop: !!document.querySelector('main [data-record="stop"]'), under: box("main [data-under]"), key: box("main .shelf .key"), room };
    });
    if (it.wide.length) say(`wider than the phone: ${it.wide.join(" | ")}`);
    if (it.scrolls > 1 && new URL(page.url()).pathname === "/rep") say(`the page scrolls by ${it.scrolls}`);
    for (const k of ["rec", "under", "key"]) if (it[k] && it[k].bottom > it.H + 0.5) say(`${k} is ${Math.round(it[k].bottom - it.H)} under the screen`);
    if (it.room && it.room.over < 0) say(`what stands on the line is ${-it.room.over} into the words over it`);
    /* It latches half way, 4 down: anything else is a key that moved. */
    if (it.stop && before !== null && Math.abs(it.rec.top - before - 4) > 1.5) say(`Stop is ${Math.round(it.rec.top - before - 4)} from where Record was`);
    if (it.hidden) say("what he cuts in with is under their own picture");
    if (it.into.length) say(`in the words over it: ${it.into.join(", ")}`);
    if (it.face && (it.face.is !== it.face.want || !it.face.round || it.face.mark !== "rgb(255, 255, 255)")) say(`${it.stop ? "Stop" : "Record"} is ${JSON.stringify(it.face)}`);
    if (s.none_of && (await page.locator(s.none_of).count())) say(`${s.none_of} is on it: ${(await page.locator(s.none_of).first().innerText()).replace(/\s+/g, " ").slice(0, 80)}`);
    if (KEEP) console.log(tag, JSON.stringify(it));
  } catch (e) { threw = true; say(String(e.message ?? e).split("\n")[0]); }
  if (threw && !last) { console.log(`again ${tag}: ${wrong.at(-1)}`); await context.close(); await answering("/rep"); return false; }
  await page.screenshot({ path: file }).catch(() => {});
  shots.push({ name, file, w, h, theme, at: names.indexOf(name) }); console.log(`shot  ${tag}`);
  for (const t of new Set(said)) if (!(s.offline || (s.noPose && /pose/.test(t)) || /offline|only-here|deleted|another/.test(name)) && !/Failed to load resource|HTTP 4\d\d .*api\/analyze|status of 4|ERR_/.test(t)) say(t.slice(0, 300));
  for (const t of wrong) { bad++; console.log(`FAIL  ${tag}: ${t}`); }
  await context.close();
  return true;
}

/* What has been played is one switch for the whole of the fixtures, so the scenes that need it another way go together. */
const roundsOf = (n) => (SCENES[n].played ? "played" : SCENES[n].games ? "games" : "none");
for (const kind of ["none", "games", "played"]) {
  F.gamesMode.on = kind !== "none"; F.gamesMode.playedToday = kind === "played";
  const jobs = []; for (const size of SIZES) for (const theme of THEMES) for (const n of names) if (roundsOf(n) === kind) jobs.push([n, size, theme]);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(Number(process.env.JOBS ?? 2), jobs.length) }, async () => { while (next < jobs.length) await shoot(...jobs[next++]); }));
}

/* One sheet to look at: a row a theme and size, in the order above. */
if (shots.length > 1) {
  shots.sort((a, b) => a.w - b.w || a.theme.localeCompare(b.theme) * -1 || a.at - b.at);
  const b = await browserFor(VOICE); const cols = COLS || Math.min(7, Math.ceil(shots.length / (SIZES.length * THEMES.length)));
  const page = await b.newPage({ viewport: { width: cols * 300 + 16, height: 900 }, deviceScaleFactor: 1 });
  await page.setContent(`<body style="margin:0;padding:8px;background:#5a5860;display:grid;grid-template-columns:repeat(${cols},1fr);gap:8px;font:12px sans-serif;color:#fff;align-items:start">${shots.map((x) => `<figure style="margin:0"><img style="width:100%;display:block" src="data:image/png;base64,${readFileSync(x.file).toString("base64")}"><figcaption style="padding:4px 0">${x.name} ${x.w}x${x.h} ${x.theme}</figcaption></figure>`).join("")}`);
  await sleep(250); await page.screenshot({ path: `${DIR}${OUT}.png`, fullPage: true }); console.log(`${DIR}${OUT}.png  (${shots.length} pictures)`);
} else if (shots[0]) console.log(shots[0].file);
for (const b of Object.values(browsers)) await b.close();
console.log(bad ? `\n${bad} to look at` : "\nall clear");
process.exit(bad ? 1 : 0);
