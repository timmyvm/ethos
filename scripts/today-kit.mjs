/**
 * What scripts/look-today.mjs (pictures) and scripts/check-today.mjs (a finger) share:
 * a recording left in one of the phone's own two stores, the day the boss opens, and
 * getting to a page through a development server that is busy with other things.
 */
import { Script } from "node:vm";
import { BASE, open } from "./phone.mjs";
import { json } from "./look-fixtures.mjs";

export const REST = "http://supabase.local/rest/v1/";
export const refuse = (status, body) => (route) => route.fulfill(json(body, status));
export const never = () => new Promise(() => {});

/** a recording in one of the phone's own two stores, as the recorder leaves it there */
const store = (db, table, row) => (page) => page.evaluate(async ({ db, table, row }) => {
  const d = await new Promise((res, rej) => { const r = indexedDB.open(db, 1); r.onupgradeneeded = () => r.result.createObjectStore(table, { keyPath: "id" }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const at = Date.now() + row.ago; const take = { id: `${at}-lesson_seeded`, createdAt: at, audio: new Blob([new Uint8Array(2000)], { type: "audio/webm" }), filename: "rep.webm", owner: "u1", fields: { lessonId: "lesson:the-landing:1", recordedAt: String(at), envelope: JSON.stringify({ rate: 20, clock: true, levels: Array(row.seconds * 20).fill(0.4) }) } };
  await new Promise((res) => { const tx = d.transaction(table, "readwrite"); tx.objectStore(table).put(row.kept ? { id: take.id, href: "/rep?lesson=the-landing&q=1&back=%2F", name: "Finish, then go quiet", seconds: row.seconds, keptOn: new Date().toLocaleDateString("en-CA"), rep: take } : take); tx.oncomplete = res; });
  d.close();
}, { db, table, row });
/** too young to send itself (lib/outbox-flush.ts MIN_AGE_MS), and it stays so however long the page takes; old enough; and one they left part way */
export const waiting = store("ethos-outbox", "reps", { ago: 240_000, seconds: 62 });
export const older = store("ethos-outbox", "reps", { ago: -90_000, seconds: 62 });
export const kept = store("ethos-kept", "takes", { ago: -60_000, seconds: 14, kept: true });
/** a page of ours that reads neither store, to put them there from */
const ELSEWHERE = "/no-such-page";
/** Put there, and that page left at once: it goes on until the next one answers, and three seconds in it sends what is waiting itself. */
export async function seeded(page, seed) {
  await page.goto(BASE + ELSEWHERE, { waitUntil: "domcontentloaded", timeout: 60000 });
  await seed(page);
  await page.goto("about:blank");
}

/** the Monday on or before today, at nine in the morning in Melbourne */
export function lastMonday() {
  const d = new Date();
  while (d.toLocaleDateString("en-AU", { weekday: "long", timeZone: "Australia/Melbourne" }) !== "Monday") d.setTime(d.getTime() - 86_400_000);
  return new Date(`${d.toLocaleDateString("en-CA", { timeZone: "Australia/Melbourne" })}T09:00:00+11:00`);
}

/** A page is megabytes of script in development. One already here is used again for as long as the server says it has not changed. */
const chunks = new Map();
export const forgetChunks = () => chunks.clear();
export async function chunk(route) {
  const url = route.request().url().replace(/\?v=\d+$/, "");
  /* a file caught while it was being written is short, or not there: look again */
  for (let go = 0; go < 12; go++) {
    try {
      const tag = (await fetch(url, { method: "HEAD" })).headers.get("etag");
      let got = chunks.get(url);
      if (!got || !tag || got.tag !== tag) {
        const res = await fetch(url);
        const body = Buffer.from(await res.arrayBuffer());
        if (!res.ok || Number(res.headers.get("content-length") ?? body.length) !== body.length) throw new Error("not whole");
        /* and half of one, sent as if it were all of it, is not a script */
        if (/\.js$/.test(url)) new Script(body.toString("utf8"));
        got = { tag: res.headers.get("etag"), type: res.headers.get("content-type") ?? "text/javascript", body };
        chunks.set(url, got);
      }
      return await route.fulfill({ status: 200, headers: { "content-type": got.type }, body: got.body }).catch(() => {});
    } catch {
      await new Promise((r) => setTimeout(r, 900));
    }
  }
  await route.continue().catch(() => {});
}
/** what every phone here has: scripts that are not fetched twice, and a yes to the AI services that is already given */
/** A minute and a half of nothing, eight thousand times a second: enough for a key that plays something to be there, and to play it. */
const QUIET = (() => { const n = 720_000, b = Buffer.alloc(44 + n, 128); b.write("RIFF", 0); b.writeUInt32LE(36 + n, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write("data", 36); b.writeUInt32LE(n, 40); return b; })();
export async function settle(context) {
  /* Today asks for the sound of the one they have just made, to play its ums (components/result/UmsKey.tsx) */
  await context.route("**/api/audio**", (r) => r.fulfill(json({ url: `${BASE}/look-sound.wav` })));
  await context.route("**/look-sound.wav", (r) => r.fulfill({ status: 200, headers: { "Content-Type": "audio/wav", "Accept-Ranges": "bytes" }, body: QUIET }));
  await context.route("**/_next/static/{chunks,css}/**", chunk);
  await context.route("**/api/ai-consent*", refuse(200, { required: true, consent: true, version: 1 }));
}

/** the page, however long a busy server takes over it: only then does anything begin */
export async function arrive(page, path, said) {
  await open(page, path, []);
  await page.waitForFunction(() => document.querySelectorAll(".skeleton").length === 0, null, { timeout: 45000 }).catch(() => said.push("still loading after a minute"));
  await page.evaluate(() => document.fonts.ready);
}
export const awake = (page) => page.waitForFunction(() => window.__press === true, null, { timeout: 40000 });
/** what a server in the middle of something says, rather than the page: take it again */
export const BUSY = /THREW (Invalid|Unexpected)|ChunkLoad|HTTP (404|500) \S+(:\d{4}\/?|\.js\S*)$|crash|closed|ERR_(EMPTY|CONNECTION|ABORTED)|still loading|__press|Timeout/;
/** the page it was seeded from is meant not to exist, and the empty one after it has nowhere to keep anything */
export const quietly = (said) => [...new Set(said)].filter((x) => !x.endsWith(ELSEWHERE) && !/Access is denied for this document/.test(x));
export { BASE };
