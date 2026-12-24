/**
 * Somebody talking, for a camera that has nobody: a voice made here (not speech)
 * for the browser's fake mic, a quiet room, and a page whose clock can be run on so
 * that nothing waits a minute to look like a minute.
 *
 *   const browser = await chromium.launch({ args: [...LAUNCH.args, mic(VOICE)] });
 *   await context.addInitScript(stand, { mic: null });
 *   await page.evaluate((s) => window.__fast(s), 38);      // to 0:38 of the recording
 *   await page.evaluate(() => window.__loseMic());         // another app took it
 *
 * `mic`: null, "denied", "none" (there is not one) or "slow" (the phone is asking).
 * `app`: the iPhone app's shell.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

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
const DIR = join(tmpdir(), "look-voice"); mkdirSync(DIR, { recursive: true });
const made = (name, seconds, speak) => (existsSync(join(DIR, name)) ? join(DIR, name) : wav(join(DIR, name), seconds, speak));
export const VOICE = made("voice.wav", 60, true);
export const QUIET = made("quiet.wav", 10, false);
export const mic = (file) => `--use-file-for-fake-audio-capture=${file}`;
export const IPHONE = { app: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0", safari: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1" };

/** In the page, before anything of the app's. */
export function stand({ mic = null, app = false } = {}) {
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
  if (app) { window.webkit = { messageHandlers: { bridge: { postMessage() {} } } }; window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {} }; }
}
