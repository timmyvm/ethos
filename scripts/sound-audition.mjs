/**
 * The sound kit's ears (#505, the YAY wave). Nobody building Ethos can
 * hear a phone from here, so every sound is rendered the way a phone
 * would make it: the kit itself (lib/sound.ts plays lib/sound-recipes.ts),
 * bundled, run in Chromium's own Web Audio through an OfflineAudioContext,
 * the real master chain included (room, 140 Hz high-pass, the shelf, the
 * limiter, MASTER_OUT, the ceiling). Then measured with ffmpeg's EBU R128
 * meter, gated, and written where Timothy can play it:
 *
 *   docs/sound-audition/index.html    every sound and every glance, a Play button each
 *   docs/sound-audition/*.mp3         the renders, 96 kbps
 *   docs/sound-audition/report.json   every number below, and which gates wait
 *
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     node scripts/sound-audition.mjs [outDir] [--keep] [--tune]
 *
 * The gates (plan.md section 5.5), each on renders through the master:
 *   solo     every sound's momentary max (LUFS-M, 400 ms) on its ladder
 *            target (LOUDNESS_TARGET) within 0.5 dB; true peak at or under
 *            -1 dBTP
 *   phone    the phone column (two 2nd-order high-passes at 750 Hz) loses
 *            3.0 dB or less; the line sits 0.5 dB or more under star 1 in
 *            both columns
 *   climb    every big or huge top moment lands 1.0 dB or more over the
 *            star cluster
 *   gap      between `three` and the top's land, no stretch over 200 ms
 *            more than 6 dB under the cluster
 *   glance   every glance's M max at or under -12.0, true peak -1 dBTP
 *   pact     the pact under every earned big or huge sound but the third
 *            star (which only arrives in a cluster), and under the
 *            three-star cluster
 *   air      on every huge landing the 5 to 12 kHz band over its first
 *            300 ms is -17 dB or more of the full band, and where the
 *            moment alone is under -17 the layer adds 3 dB or more
 *   phase    each layered sound started at 8 offsets spreads 0.3 dB or less
 *   corners  under the worst variation corners, each star's quietest play
 *            is louder than the star before it at its loudest, and the line
 *            stays 0.5 dB under star 1
 *   ceiling  every sound three times at once stays under -0.3 dBFS
 *
 * What waits for the player. A layer (`air`) and best's reversed swell are
 * played by lib/sound.ts. The audition asks the player for them and checks
 * by ear: a reversed note must render differently from the same note
 * struck, and `renderRecipe(c, recipe, t0, { samples })` must sound a
 * layer from the decoded `public/sound/air.*.mp3`. Until both are true,
 * every render that needs them is written (without them) and marked WAIT,
 * its gates are not judged, and the run still passes on everything else.
 *
 * The phase gate found more than the layer. In Chromium an oscillator
 * whose frequency is set with `setValueAtTime` takes a phase that moves
 * with its absolute start time, so two notes on one pitch (a ping on a
 * landing's partial, `air` on a partial) sum differently each time a
 * glance starts: measured on a bare two-oscillator unison, -7.5 to
 * -20.8 dB; on `three`, 1.2 dB across eight start times; with
 * `frequency.value` the same renders hold to 0.0. When the phase gate
 * fails it says which: the layer, or the notes alone.
 *
 *   --tune   move each recipe gain onto its target and print the gains
 *   --keep   leave every WAV in a scratch folder and say where
 *
 * Needs ffmpeg. Exits non-zero when any gate that ran fails.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { build } from "esbuild";

const root = resolve(new URL("..", import.meta.url).pathname);
const args = process.argv.slice(2);
const out = resolve(args.find((a) => !a.startsWith("--")) ?? join(root, "docs/sound-audition"));
/* --keep: leave the WAVs (every render, the corners and the phase offsets included) in a scratch folder and say where. */
const keepWavs = args.includes("--keep");
mkdirSync(out, { recursive: true });
const scratch = mkdtempSync(join(tmpdir(), "ethos-sound-"));
const RATE = 44_100;
/** Each cue starts this far into its render, after PRE seconds of silence the limiter settles in. */
const PRE = 4;
const OFF_MS = 20;

/* ------------------------------------------------------------------ */
/* The kit, as the browser gets it                                     */
/* ------------------------------------------------------------------ */

const entry = `
import * as S from "./lib/sound";
import * as K from "./lib/sound-recipes";
window.E = { S, K };
`;
const bundle = await build({
  stdin: { contents: entry, resolveDir: root, loader: "ts" },
  bundle: true,
  format: "iife",
  write: false,
  platform: "browser",
  target: "es2020",
  logLevel: "silent",
});
const kitJs = bundle.outputFiles[0].text;

/* The one sampled layer, as the site serves it (lib/sound-samples.ts, WP2). */
const soundDir = join(root, "public/sound");
const airFile = existsSync(soundDir) ? readdirSync(soundDir).find((f) => /^air\.[0-9a-f]{8}\.mp3$/.test(f)) : undefined;
const airB64 = airFile ? readFileSync(join(soundDir, airFile)).toString("base64") : null;

const pw = await import(process.env.PLAYWRIGHT_MODULE ?? "/opt/node22/lib/node_modules/playwright/index.mjs");
const chromium = pw.chromium ?? pw.default?.chromium;
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent("<!doctype html><title>render</title>");
await page.addScriptTag({ content: kitJs });

/* In the page: decode `air` once, trimmed as the player trims it (the
   first sample over -60 dBFS, less 2 ms), and render any list of cues. */
await page.evaluate(
  async ({ airB64, RATE, PRE, OFF_MS }) => {
    const { S, K } = window.E;
    let air = null;
    if (airB64) {
      const bytes = Uint8Array.from(atob(airB64), (ch) => ch.charCodeAt(0));
      const raw = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(bytes.buffer);
      const floor = Math.pow(10, -60 / 20);
      let first = raw.length;
      for (let ch = 0; ch < raw.numberOfChannels; ch++) {
        const d = raw.getChannelData(ch);
        for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > floor) { first = Math.min(first, i); break; }
      }
      const from = Math.max(0, first - Math.round(0.002 * raw.sampleRate));
      air = new AudioBuffer({ length: raw.length - from, numberOfChannels: raw.numberOfChannels, sampleRate: raw.sampleRate });
      for (let ch = 0; ch < raw.numberOfChannels; ch++) air.copyToChannel(raw.getChannelData(ch).subarray(from), ch);
    }
    const samples = air ? new Map([["air", air]]) : new Map();

    /* The upper partials' balance, played the way `Recipe.bright` asks,
       for a player that does not play it yet: every partial above the
       fundamental scaled while the recipe is laid on the clock. */
    function withBright(bright, fn) {
      if (!bright) return fn();
      const kept = [];
      for (const partials of Object.values(K.VOICES)) for (const p of partials) if (p.ratio > 1) kept.push([p, p.gain]), (p.gain *= 1 + bright);
      try {
        return fn();
      } finally {
        for (const [p, g] of kept) p.gain = g;
      }
    }

    function recipeFor(c) {
      let r = K.recipe(c.sound, c.step ?? 0);
      if (c.vary) r = K.varyRecipe(r, c.sound, { cents: c.vary.cents, bright: c.vary.bright, db: () => c.vary.db });
      if (c.noAir) r = { ...r, layers: [] };
      if (c.scale) r = { ...r, gain: r.gain * c.scale };
      return r;
    }

    async function renderBuffer(cues, opts = {}) {
      const recipes = cues.map(recipeFor);
      const end = PRE + Math.max(...cues.map((c, i) => c.atMs / 1000 + K.recipeLength(recipes[i]))) + 0.6;
      const ctx = new OfflineAudioContext(2, Math.ceil(end * RATE), RATE);
      S.master(ctx);
      cues.forEach((c, i) => {
        const r = recipes[i];
        const lay = (rr) => S.renderRecipe(ctx, rr, PRE + OFF_MS / 1000 + c.atMs / 1000, { samples });
        if (r.bright && !opts.playerBright) {
          const { bright, ...plain } = r;
          withBright(bright, () => lay(plain));
        } else lay(r);
      });
      return ctx.startRendering();
    }

    window.R = {
      hasAir: !!air,
      async render(cues, opts) {
        const buf = await renderBuffer(cues, opts);
        const L = buf.getChannelData(0).subarray(PRE * RATE);
        const R = buf.getChannelData(1).subarray(PRE * RATE);
        let peak = 0;
        const pcm = new Int16Array(L.length * 2);
        for (let i = 0; i < L.length; i++) {
          peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
          pcm[i * 2] = Math.max(-32767, Math.min(32767, Math.round(L[i] * 32767)));
          pcm[i * 2 + 1] = Math.max(-32767, Math.min(32767, Math.round(R[i] * 32767)));
        }
        let s = "";
        const bytes = new Uint8Array(pcm.buffer);
        for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        return { b64: btoa(s), peak, seconds: L.length / RATE };
      },
      /* What the player plays, asked by ear. */
      async features() {
        const diff = (a, b) => {
          let d = 0;
          for (let ch = 0; ch < 2; ch++) {
            const x = a.getChannelData(ch);
            const y = b.getChannelData(ch);
            for (let i = 0; i < x.length; i++) d = Math.max(d, Math.abs(x[i] - y[i]));
          }
          return d;
        };
        const solo = async (r, opts) => {
          const ctx = new OfflineAudioContext(2, Math.ceil(0.8 * RATE), RATE);
          S.master(ctx);
          S.renderRecipe(ctx, r, 0.05, opts);
          return ctx.startRendering();
        };
        const swell = { voice: "glass", freq: 1174.66, at: 0, peak: 0.2, decay: 0.015, attack: 0.245 };
        const struck = await solo({ gain: 1, wet: 0, notes: [swell], hiss: [] }, { samples });
        const reversed = await solo({ gain: 1, wet: 0, notes: [{ ...swell, env: "reverse" }], hiss: [] }, { samples });
        const base = K.RECIPES["star-3"];
        const bright = await solo({ ...base, wet: 0, bright: 0.08 }, { samples });
        const plain = await solo({ ...base, wet: 0 }, { samples });
        let layer = 0;
        if (air) {
          const b = await solo({ gain: 1, wet: 0, notes: [], hiss: [], layers: [{ sample: "air", at: 0, gainDb: 0 }] }, { samples });
          for (let ch = 0; ch < 2; ch++) for (const v of b.getChannelData(ch)) layer = Math.max(layer, Math.abs(v));
        }
        return { reverse: diff(struck, reversed) > 1e-4, layers: layer > 1e-3, bright: diff(bright, plain) > 1e-4 };
      },
    };
  },
  { airB64, RATE, PRE, OFF_MS }
);

const player = await page.evaluate(() => window.R.features());
const WAIT = {
  reverse: player.reverse ? null : "lib/sound.ts does not play env \"reverse\" yet (WP2)",
  layers: !airB64 ? "no public/sound/air.<hash8>.mp3 yet (WP2)" : player.layers ? null : "renderRecipe(c, r, t0, { samples }) does not sound a layer yet (WP2)",
};

/* ------------------------------------------------------------------ */
/* Measuring                                                           */
/* ------------------------------------------------------------------ */

function wav(pcm) {
  const head = Buffer.alloc(44);
  head.write("RIFF", 0);
  head.writeUInt32LE(36 + pcm.length, 4);
  head.write("WAVE", 8);
  head.write("fmt ", 12);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(2, 22);
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE * 4, 28);
  head.writeUInt16LE(4, 32);
  head.writeUInt16LE(16, 34);
  head.write("data", 36);
  head.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([head, pcm]);
}

function ffmpegLog(file, af) {
  /* ffmpeg logs to stderr; run through sh so both streams come back as one. */
  return execFileSync("sh", ["-c", `ffmpeg -hide_banner -nostats -i "${file}" -af "${af}" -f null - 2>&1`], { encoding: "utf8", maxBuffer: 1 << 27 });
}

/** The momentary loudness every 100 ms (ms, LUFS-M), the integrated loudness and the true peak. */
function curve(file, phone = false) {
  const af = (phone ? "highpass=f=750:p=2,highpass=f=750:p=2," : "") + "ebur128=metadata=1:peak=true,ametadata=print:key=lavfi.r128.M";
  const text = ffmpegLog(file, af);
  const points = [];
  let pts = null;
  for (const line of text.split("\n")) {
    const t = /pts_time:([\d.]+)/.exec(line);
    if (t) pts = Number(t[1]);
    const m = /lavfi\.r128\.M=(-?[\d.]+|-inf)/.exec(line);
    if (m && pts !== null) points.push([Math.round(pts * 1000), m[1] === "-inf" ? -120 : Number(m[1])]);
  }
  const summary = text.slice(text.lastIndexOf("Summary:"));
  const I = Number(/I:\s+(-?[\d.]+|-inf) LUFS/.exec(summary)?.[1] ?? NaN);
  const tp = Number(/Peak:\s+(-?[\d.]+|-inf) dBFS/.exec(summary)?.[1] ?? NaN);
  return { points, I, tp };
}
const mmax = (points, lo = -Infinity, hi = Infinity) => {
  const v = points.filter(([t]) => t >= lo && t <= hi).map(([, m]) => m);
  return v.length ? Math.round(Math.max(...v) * 10) / 10 : null;
};

/** RMS (dB) of the mono mix over [t0, t0 + 0.3 s], the whole band or 5 to 12 kHz (4th-order Butterworth edges). */
function bandRms(file, t0, band) {
  const bp = band
    ? "highpass=f=5000:width_type=q:width=0.5412,highpass=f=5000:width_type=q:width=1.3066,lowpass=f=12000:width_type=q:width=0.5412,lowpass=f=12000:width_type=q:width=1.3066,"
    : "";
  const text = ffmpegLog(file, `pan=mono|c0=0.5*c0+0.5*c1,${bp}atrim=start=${t0}:duration=0.3,astats=measure_perchannel=none:measure_overall=RMS_level`);
  const m = /RMS level dB:\s*(-?[\d.]+|-inf)/.exec(text.slice(text.lastIndexOf("Overall")));
  return m ? (m[1] === "-inf" ? -200 : Number(m[1])) : NaN;
}
/** The air gate's two numbers: the band's share of the full band, and the band's own level. */
function airShare(file, landS) {
  const t0 = OFF_MS / 1000 + landS;
  const hi = bandRms(file, t0, true);
  return { share: Math.round((hi - bandRms(file, t0, false)) * 10) / 10, band: hi };
}

const db = (x) => (x > 0 ? Math.round(20 * Math.log10(x) * 10) / 10 : -Infinity);
const fails = [];
const waits = new Set();
const fail = (msg) => {
  fails.push(msg);
};

/** Render cues to a WAV in scratch; optionally an MP3 in the audition folder. */
async function take(id, cues, { mp3 = true, opts = {} } = {}) {
  const r = await page.evaluate(([cues, opts]) => window.R.render(cues, opts), [cues, { playerBright: player.bright, ...opts }]);
  const file = join(scratch, `${id}.wav`);
  writeFileSync(file, wav(Buffer.from(r.b64, "base64")));
  let bytes = 0;
  if (mp3) {
    const target = join(out, `${id}.mp3`);
    execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", file, "-codec:a", "libmp3lame", "-b:a", "96k", target]);
    bytes = statSync(target).size;
  }
  return { file, peak: db(r.peak), seconds: Math.round(r.seconds * 100) / 100, bytes };
}

const K = await page.evaluate(() => {
  const K = window.E.K;
  const ids = [...K.SOUND_IDS];
  return {
    ids,
    target: K.LOUDNESS_TARGET,
    tier: K.SOUND_TIER,
    hits: K.SOUND_HITS,
    layered: ids.filter((id) => (K.recipe(id).layers ?? []).length > 0),
    reversed: ids.filter((id) => K.recipe(id).notes.some((n) => n.env === "reverse")),
    STAR_HIT_MS: K.STAR_HIT_MS,
    PAYOUT_LEAD_MS: K.PAYOUT_LEAD_MS,
    limits: K.VARIATION_LIMITS,
  };
});
const waitsFor = (sounds) => {
  const why = [];
  if (sounds.some((s) => K.reversed.includes(s)) && WAIT.reverse) why.push(WAIT.reverse);
  if (sounds.some((s) => K.layered.includes(s)) && WAIT.layers) why.push(WAIT.layers);
  return why;
};

/* ------------------------------------------------------------------ */
/* Each sound alone                                                    */
/* ------------------------------------------------------------------ */

const LABEL = {
  "star-1": "First star",
  "star-2": "Second star",
  "star-3": "Third star",
  line: "Past your line",
  three: "Three stars",
  round: "A round won",
  record: "A record",
  best: "A new best",
  lesson: "A lesson done",
  level: "A level reached",
  boss: "The boss beaten",
  mastered: "Mastered, or a unit done",
  coin: "A coin credited",
  comeback: "Three coins for coming back",
  ding: "A ding: a ring rising, a badge, a better line said",
  close: "A ring closing",
  pact: "The promise",
  streak: "The streak",
  "streak-best": "The streak, longest run yet",
  "streak-milestone": "The streak at 7, 14 or 30 days",
  "streak-century": "The streak at 50, 100 or 200 days",
  "streak-year": "The streak at a year",
  tick: "One XP tick",
};

/* --tune: move each sound's recipe gain onto its target (three passes, sounds the player can play whole only),
   print the gains, and stop. Nothing is written; copy the ones that moved into lib/sound-recipes.ts. */
if (args.includes("--tune")) {
  const gains = await page.evaluate(() => Object.fromEntries(window.E.K.SOUND_IDS.map((id) => [id, window.E.K.recipe(id).gain])));
  console.log("\nTUNE               target  gain      ->  gain      M");
  for (const id of K.ids) {
    if (waitsFor([id]).length) {
      console.log(`${id.padEnd(18)} waits: ${waitsFor([id]).join("; ")}`);
      continue;
    }
    let scale = 1;
    let M = null;
    for (let pass = 0; pass < 3; pass++) {
      const r = await take(`tune-${id}`, [{ sound: id, atMs: 0, slot: id, scale }], { mp3: false });
      M = mmax(curve(r.file).points);
      scale *= Math.pow(10, (K.target[id] - M) / 20);
    }
    const next = Math.round(gains[id] * scale * 1000) / 1000;
    console.log(`${id.padEnd(18)} ${String(K.target[id]).padStart(6)}  ${String(gains[id]).padEnd(8)}  ->  ${String(next).padEnd(8)}  ${M}${next === gains[id] ? "" : "   moved"}`);
  }
  await browser.close();
  rmSync(scratch, { recursive: true, force: true });
  process.exit(0);
}

const solos = [];
console.log(`player: reverse ${player.reverse ? "played" : "WAIT"}, layers ${player.layers ? "played" : "WAIT"}, balance ${player.bright ? "played" : "laid by the audition"}`);
console.log("\nSOLO               target     M  phone  loss    TP   status");
for (const id of K.ids) {
  const r = await take(id, [{ sound: id, atMs: 0, slot: id }]);
  const flat = curve(r.file);
  const phone = curve(r.file, true);
  const M = mmax(flat.points);
  const Mphone = mmax(phone.points);
  const row = { id, label: LABEL[id], tier: K.tier[id], target: K.target[id], M, Mphone, loss: Math.round((M - Mphone) * 10) / 10, TP: flat.tp, I: flat.I, peak: r.peak, seconds: r.seconds, bytes: r.bytes, wait: waitsFor([id]) };
  if (row.wait.length) row.wait.forEach((w) => waits.add(`${id}: ${w}`));
  else {
    if (Math.abs(M - row.target) > 0.5) fail(`solo ${id}: M ${M}, target ${row.target}`);
    if (!(row.TP <= -1)) fail(`solo ${id}: true peak ${row.TP} dBTP`);
    if (row.loss > 3.0) fail(`phone ${id}: loses ${row.loss} dB`);
  }
  if (!(row.peak <= -1)) fail(`solo ${id}: sample peak ${row.peak} dBFS`);
  solos.push(row);
  console.log(
    `${id.padEnd(18)} ${String(row.target).padStart(6)} ${String(M).padStart(6)} ${String(Mphone).padStart(6)} ${String(row.loss).padStart(5)} ${String(row.TP).padStart(5)}   ${row.wait.length ? "WAIT" : "ok"}`
  );
}
const solo = Object.fromEntries(solos.map((r) => [r.id, r]));
for (const col of ["M", "Mphone"]) {
  if (solo.line[col] > solo["star-1"][col] - 0.5) fail(`line ${col} ${solo.line[col]} is not 0.5 dB under star 1 (${solo["star-1"][col]})`);
}

/* The huge tier without its layer: what `air` adds, and the workbench's "air off". */
const noAir = {};
for (const id of K.layered) {
  const r = await take(`${id}-noair`, [{ sound: id, atMs: 0, slot: id, noAir: true }], { mp3: !WAIT.layers });
  noAir[id] = r.file;
}

/* ------------------------------------------------------------------ */
/* The glances                                                         */
/* ------------------------------------------------------------------ */

/* The glance's clock (plan.md section 3): the count lands at 900, a star every 120 ms,
   300 ms each, the count crossing your line (600) at 429 on the way to 700. */
const CLOCK = { landAfter: 900, starStep: 120, starMs: 300, reduced: false };
const CROSS = 429;
const GLANCES = [
  ["glance-1-under", "One star, under your line", { stars: 1 }, null],
  ["glance-1-over", "One star, over your line", { stars: 1 }, CROSS],
  ["glance-1-coin", "One star and the day's coin", { stars: 1 }, null, 1],
  ["glance-2", "Two stars", { stars: 2 }, CROSS],
  ["glance-2-comeback", "Two stars and a comeback", { stars: 2, comeback: true }, CROSS],
  ["glance-2-best", "Two stars and a new best", { stars: 2, best: true }, CROSS],
  ["glance-2-level-late", "Two stars, a level reached late", { stars: 2 }, CROSS, 0, { sound: "level", atMs: 1900, slot: "top" }],
  ["glance-3", "Three stars", { stars: 3 }, CROSS],
  ["glance-3-round", "Three stars and a round won", { stars: 3, roundWon: true }, CROSS],
  ["glance-3-best", "Three stars and a new best", { stars: 3, best: true }, CROSS],
  ["glance-3-lesson", "Three stars and a lesson done", { stars: 3, lessonDone: true }, CROSS],
  ["glance-3-level", "Three stars and a level reached", { stars: 3, level: true }, CROSS],
  ["glance-3-boss", "Three stars and the boss beaten", { stars: 3, boss: true }, CROSS],
  ["glance-3-mastered", "Three stars and mastered", { stars: 3, mastered: true }, CROSS],
  ["glance-3-lesson-coin", "Three stars, a lesson done and the day's coin", { stars: 3, lessonDone: true }, CROSS, 1],
];

async function glanceCuesFor(win, crossAt, coins = 0, late = null) {
  return page.evaluate(
    ([win, clock, coins, late]) => {
      const K = window.E.K;
      let cues = K.glanceCues(win, clock);
      if (late) cues = [...cues.filter((c) => c.slot !== late.slot), late];
      /* The day's coin, as the results lay it: 300 ms after the glance's last land. */
      if (coins) cues = [...cues, ...K.coinCues(coins, K.lastLandMs(cues) + 300)];
      return cues;
    },
    [win, { ...CLOCK, crossAt }, coins, late]
  );
}

const BIG = new Set(K.ids.filter((id) => K.tier[id] === "big" || K.tier[id] === "huge"));
/* The loudest a glance may get (LUFS-M): the huge tier's line plus its layer, under the -1 dBTP ceiling.
   -12.0 in the plan; Timothy's TestFlight read, 14 Dec ("sounds arent loud enough. very very quiet"),
   raised the ladder about 4 to 5 dB and the top of it to the limiter. */
const GLANCE_MAX = -8.5;
const glances = [];
console.log("\nGLANCE                   M max  cluster  three   top          climb  gap   TP     status");
for (const [id, label, win, crossAt, coins = 0, late = null] of GLANCES) {
  const cues = await glanceCuesFor(win, crossAt, coins, late);
  const r = await take(id, cues);
  const c = curve(r.file);
  const row = { id, label, Mmax: mmax(c.points), TP: c.tp, I: c.I, peak: r.peak, seconds: r.seconds, bytes: r.bytes, cues: cues.map((q) => `${q.sound}@${q.atMs}`).join(" "), wait: waitsFor(cues.map((q) => q.sound)) };
  const stars = cues.filter((q) => q.sound.startsWith("star-"));
  const three = cues.find((q) => q.sound === "three");
  const top = cues.find((q) => q.slot === "top");
  if (stars.length) row.cluster = mmax(c.points, stars[0].atMs + OFF_MS, three ? three.atMs + OFF_MS : top ? top.atMs + OFF_MS : 10_000);
  if (three) row.three = mmax(c.points, three.atMs + OFF_MS + 1, top ? top.atMs + OFF_MS : three.atMs + OFF_MS + 1200);
  if (top) {
    const tt = top.atMs + OFF_MS;
    row.top = top.sound;
    row.topM = mmax(c.points, tt + 1, tt + 1400);
    if (BIG.has(top.sound) && row.cluster != null) row.climb = Math.round((row.topM - row.cluster) * 10) / 10;
    if (three && row.cluster != null) {
      const lo = three.atMs + OFF_MS;
      const hi = tt + Math.round(K.hits[top.sound].land * 1000);
      let run = 0;
      let best = 0;
      let prev = null;
      for (const [t, m] of c.points) {
        if (!(t > lo && t <= hi && m < row.cluster - 6)) continue;
        run = prev !== null && t - prev <= 100 ? run + 1 : 1;
        best = Math.max(best, run);
        prev = t;
      }
      row.gapMs = best * 100;
    }
  }
  if (row.wait.length) row.wait.forEach((w) => waits.add(`${id}: ${w}`));
  else {
    if (row.Mmax > GLANCE_MAX) fail(`glance ${id}: M max ${row.Mmax}`);
    if (!(row.TP <= -1)) fail(`glance ${id}: true peak ${row.TP} dBTP`);
    if (row.climb != null && row.climb < 1.0) fail(`climb ${id}: ${row.top} is ${row.climb} dB over the stars`);
    if (row.gapMs != null && row.gapMs > 200) fail(`gap ${id}: ${row.gapMs} ms more than 6 dB under the stars`);
  }
  glances.push(row);
  const f = (v) => String(v ?? "").padStart(6);
  console.log(`${id.padEnd(22)} ${f(row.Mmax)} ${f(row.cluster)} ${f(row.three)}   ${String(row.top ?? "").padEnd(9)} ${f(row.topM)} ${f(row.climb)} ${f(row.gapMs)} ${f(row.TP)}   ${row.wait.length ? "WAIT" : "ok"}`);
}

/* XP today counting up, on its ticks. */
{
  const cues = await page.evaluate(() => window.E.K.countTicks(25.4, 31, 300));
  const r = await take("ticks-xp", cues);
  const c = curve(r.file);
  glances.push({ id: "ticks-xp", label: "XP today counting up", Mmax: mmax(c.points), TP: c.tp, I: c.I, peak: r.peak, seconds: r.seconds, bytes: r.bytes, cues: cues.map((q) => `tick#${q.step}@${q.atMs}`).join(" "), wait: [] });
}

/* The pact is a promise: under every earned big or huge sound but the third star, and under the three-star cluster. */
{
  const pact = solo.pact.M;
  for (const r of solos) {
    if (!BIG.has(r.id) || r.id === "star-3" || r.wait.length) continue;
    if (!(pact < r.M)) fail(`pact ${pact} is not under ${r.id} ${r.M}`);
  }
  const cluster = glances.find((g) => g.id === "glance-3").cluster;
  if (!(pact < cluster)) fail(`pact ${pact} is not under the three-star cluster ${cluster}`);
}

/* ------------------------------------------------------------------ */
/* The layer: brightness and phase                                     */
/* ------------------------------------------------------------------ */

const air = {};
const phase = {};
if (!WAIT.layers) {
  for (const id of K.layered) {
    const land = K.hits[id].land;
    const withAir = airShare(join(scratch, `${id}.wav`), land);
    const without = airShare(noAir[id], land);
    air[id] = { share: withAir.share, shareWithout: without.share, adds: Math.round((withAir.band - without.band) * 10) / 10 };
    if (air[id].share < -17) fail(`air ${id}: the high band is ${air[id].share} dB of the whole`);
    if (air[id].shareWithout < -17 && air[id].adds < 3) fail(`air ${id}: the layer adds ${air[id].adds} dB`);
    const levels = [];
    for (const at of [0, 3, 7, 11, 500, 1000, 1500, 1890]) {
      const r = await take(`${id}-at-${at}`, [{ sound: id, atMs: at, slot: id }], { mp3: false });
      levels.push(mmax(curve(r.file).points));
    }
    phase[id] = { levels, spread: Math.round((Math.max(...levels) - Math.min(...levels)) * 10) / 10 };
    if (phase[id].spread > 0.3) {
      /* Who moves: the layer, or the oscillators on their own? */
      const bare = [];
      for (const at of [0, 3, 7, 11, 500, 1000, 1500, 1890]) {
        const r = await take(`${id}-noair-at-${at}`, [{ sound: id, atMs: at, slot: id, noAir: true }], { mp3: false });
        bare.push(mmax(curve(r.file).points));
      }
      phase[id].spreadWithoutAir = Math.round((Math.max(...bare) - Math.min(...bare)) * 10) / 10;
      const who =
        phase[id].spreadWithoutAir > 0.3
          ? `the notes alone spread ${phase[id].spreadWithoutAir}: an oscillator's phase is moving with its absolute start time (lib/sound.ts playNote: a frequency set by setValueAtTime does that in Chromium; frequency.value does not)`
          : "the layer sums with a partial: move its tones 25 cents off";
      fail(`phase ${id}: ${phase[id].spread} dB across start times; ${who}`);
    }
  }
} else for (const id of K.layered) waits.add(`air and phase gates for ${id}: ${WAIT.layers}`);

/* ------------------------------------------------------------------ */
/* The worst variation corners                                         */
/* ------------------------------------------------------------------ */

/* Loud: up 6 cents, the balance up 8%, the sound's gain up 0.2 dB. Quiet: each the other way. */
const LOUD = { cents: K.limits.cents, bright: K.limits.bright, db: K.limits.db };
const QUIET = { cents: -K.limits.cents, bright: -K.limits.bright, db: -K.limits.db };
const corners = {};
for (const id of ["line", "star-1", "star-2", "star-3"]) {
  const row = {};
  for (const [name, vary] of [["loud", LOUD], ["quiet", QUIET]]) {
    const r = await take(`corner-${id}-${name}`, [{ sound: id, atMs: 0, slot: id, vary }], { mp3: false });
    row[name] = { M: mmax(curve(r.file).points), Mphone: mmax(curve(r.file, true).points) };
  }
  corners[id] = row;
}
for (const [lower, upper] of [["line", "star-1"], ["star-1", "star-2"], ["star-2", "star-3"]]) {
  const margin = Math.round((corners[upper].quiet.M - corners[lower].loud.M) * 10) / 10;
  corners[upper].over = { [lower]: margin };
  if (!(margin > 0)) fail(`corners: ${upper} at its quietest (${corners[upper].quiet.M}) is not over ${lower} at its loudest (${corners[lower].loud.M})`);
}
/* The climb at its worst: one glance's shared transposition and balance at each corner, the stars and `three` up
   by the gain's limit, the top down by it. Reported, not gated: the climb gate is the plan's, at no variation. */
const climbCorners = {};
for (const [id, win] of [["glance-3-level", { stars: 3, level: true }], ["glance-3-lesson", { stars: 3, lessonDone: true }]]) {
  const cues = await glanceCuesFor(win, CROSS);
  const top = cues.find((q) => q.slot === "top");
  const worst = [];
  for (const c of [-1, 1]) for (const b of [-1, 1]) {
    const shared = { cents: c * K.limits.cents, bright: b * K.limits.bright };
    const varied = cues.map((q) => ({ ...q, vary: { ...shared, db: q === top ? -K.limits.db : K.limits.db } }));
    const r = await take(`${id}-corner-${c}${b}`, varied, { mp3: false });
    const pts = curve(r.file).points;
    const cluster = mmax(pts, cues.find((q) => q.sound === "star-1").atMs + OFF_MS, cues.find((q) => q.sound === "three").atMs + OFF_MS);
    worst.push(Math.round((mmax(pts, top.atMs + OFF_MS + 1, top.atMs + OFF_MS + 1400) - cluster) * 10) / 10);
  }
  climbCorners[id] = Math.min(...worst);
}
for (const col of ["M", "Mphone"]) {
  if (corners.line.loud[col] > corners["star-1"].quiet[col] - 0.5) fail(`corners: the line at its loudest (${col} ${corners.line.loud[col]}) is not 0.5 dB under star 1 at its quietest (${corners["star-1"].quiet[col]})`);
}

/* ------------------------------------------------------------------ */
/* The ceiling                                                         */
/* ------------------------------------------------------------------ */

/* Every sound at once, three times over, the most any run of taps could pile up, must still not clip. */
const ALL = K.ids.filter((id) => id !== "tick");
const stack = await take("stack", [...ALL, ...ALL, ...ALL].map((sound, i) => ({ sound, atMs: 0, slot: `${sound}-${i}` })), { mp3: false });
if (!(stack.peak <= -0.3)) fail(`ceiling: every sound three times at once peaks at ${stack.peak} dBFS`);
await browser.close();

/* ------------------------------------------------------------------ */
/* Report and page                                                     */
/* ------------------------------------------------------------------ */

console.log("\nCORNERS  " + Object.entries(corners).map(([id, c]) => `${id} ${c.quiet.M}..${c.loud.M}`).join("  "));
console.log("CLIMB AT THE WORST CORNER  " + Object.entries(climbCorners).map(([id, v]) => `${id} +${v}`).join("  "));
console.log(`CEILING  ${stack.peak} dBFS`);
if (Object.keys(air).length) console.log("AIR      " + JSON.stringify(air));
if (Object.keys(phase).length) console.log("PHASE    " + Object.entries(phase).map(([id, p]) => `${id} ${p.spread}`).join("  "));

/* Old renders no longer in the kit. */
const keep = new Set([...solos.map((r) => `${r.id}.mp3`), ...glances.map((r) => `${r.id}.mp3`), ...(WAIT.layers ? [] : K.layered.map((id) => `${id}-noair.mp3`))]);
for (const f of readdirSync(out)) if (f.endsWith(".mp3") && !keep.has(f)) rmSync(join(out, f));

writeFileSync(
  join(out, "report.json"),
  JSON.stringify(
    {
      rate: RATE,
      rendered: "Chromium OfflineAudioContext, the kit's own master chain (lib/sound.ts master())",
      loudness: "LUFS-M is the momentary max (400 ms, EBU R128, ffmpeg ebur128); phone is two 2nd-order high-passes at 750 Hz first",
      player,
      waits: [...waits],
      fails,
      stackPeakDbfs: stack.peak,
      sounds: solos,
      glances,
      air,
      phase,
      corners,
      climbCorners,
    },
    null,
    2
  ) + "\n"
);

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const numbers = (r) =>
  [`${r.seconds}s`, r.M != null ? `${r.M} LUFS-M` : `${r.Mmax} LUFS-M`, r.Mphone != null ? `phone ${r.Mphone}` : null, `${Math.round(r.bytes / 1024)} KB`].filter(Boolean).join(" · ");
const rows = (list, note = () => "") =>
  list
    .map(
      (r) => `      <li>
        <button type="button" data-src="${r.id}.mp3" aria-label="Play ${esc(r.label)}"><span aria-hidden="true">▶</span> Play</button>
        <div><b>${esc(r.label)}</b><small>${numbers(r)}${note(r)}</small></div>
      </li>`
    )
    .join("\n");
const pending = (r) => (r.wait && r.wait.length ? " · without its layer or swell until the player plays them" : "");
const withoutAir = WAIT.layers
  ? ""
  : `  <h2>The huge tier without air</h2>
  <ul>
${rows(K.layered.map((id) => ({ ...solo[id], id: `${id}-noair`, label: `${LABEL[id]}, no air` })))}
  </ul>
`;
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ethos sounds</title>
<style>
  :root { --ground: #ffffff; --surface: #f4f4f4; --ink: #17140f; --muted: #6b6560; --edge: rgba(0,0,0,.09); color-scheme: light dark; }
  @media (prefers-color-scheme: dark) { :root { --ground: #121212; --surface: #1c1c1c; --ink: #f2f2f2; --muted: #a8a29e; --edge: rgba(255,255,255,.12); } }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--ground); color: var(--ink); font: 15px/1.4 system-ui, -apple-system, sans-serif; }
  main { max-width: 560px; margin: 0 auto; padding: 24px 16px 48px; }
  h1 { font-size: 26px; margin: 0 0 4px; letter-spacing: -0.012em; }
  h2 { font-size: 17px; margin: 28px 0 8px; }
  p { color: var(--muted); margin: 0; }
  ul { list-style: none; margin: 0; padding: 0; border-radius: 16px; background: var(--surface); overflow: hidden; }
  li { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-top: 1px solid var(--edge); }
  li:first-child { border-top: 0; }
  li div { display: flex; flex-direction: column; min-width: 0; }
  small { color: var(--muted); font-size: 13px; }
  button { flex: none; min-width: 76px; height: 44px; border: 0; border-radius: 999px; background: var(--ink); color: var(--ground); font: 600 15px system-ui, sans-serif; cursor: pointer; }
  button[aria-pressed="true"] { opacity: .6; }
</style>
</head>
<body>
<main>
  <h1>Ethos sounds</h1>
  <p>Every sound the app makes, rendered by the app's own kit through its master. Turn the silent switch off to hear them on an iPhone.</p>
  <h2>The glance, as the results play it</h2>
  <ul>
${rows(glances, pending)}
  </ul>
  <h2>Each sound alone</h2>
  <ul>
${rows(solos, pending)}
  </ul>
${withoutAir}</main>
<script>
  const player = new Audio();
  let lit = null;
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-src]");
    if (!b) return;
    player.pause();
    player.src = b.dataset.src;
    player.currentTime = 0;
    player.play();
    if (lit) lit.removeAttribute("aria-pressed");
    lit = b;
    b.setAttribute("aria-pressed", "true");
  });
  player.addEventListener("ended", () => lit && lit.removeAttribute("aria-pressed"));
</script>
</body>
</html>
`;
writeFileSync(join(out, "index.html"), html);
if (keepWavs) console.log(`WAVs kept in ${scratch}`);
else rmSync(scratch, { recursive: true, force: true });

console.log(`\n${solos.length} sounds and ${glances.length} glances in ${out}`);
if (waits.size) {
  console.log(`\nWAIT (written, not judged, until the player plays them):`);
  for (const w of waits) console.log(`  ${w}`);
}
if (fails.length) {
  console.error(`\nFAIL ${fails.length}:`);
  for (const f of fails) console.error(`  ${f}`);
  process.exit(1);
}
console.log("\nEvery gate that ran passed.");
