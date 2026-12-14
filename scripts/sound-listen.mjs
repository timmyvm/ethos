#!/usr/bin/env node
/**
 * sound-listen: ears for an agent that cannot hear. Give it audio files
 * (wav, mp3, ogg, m4a, flac, aac, anything ffmpeg reads) and it measures
 * each one the way a sound designer's meters and eyes would, says in one
 * line whether it meets the UI-sound targets, and draws it.
 *
 *   node scripts/sound-listen.mjs [options] <file|dir> [more ...]
 *
 * Per file it reports (stdout table, and report.json in --out):
 *   duration, sample rate, channels, codec
 *   sample peak dBFS, true peak dBTP (ebur128, 4x oversampled)
 *   integrated loudness LUFS, momentary max (400 ms), short-term max (3 s),
 *     loudness range LU (EBU R128, from ffmpeg's ebur128)
 *   lead-in (ms of silence before the sound starts)
 *   attack (ms from the sound's start to 90% of its peak), and the same
 *     from the file's first sample
 *   tail (ms from the peak until the level last falls below -40 dB re peak)
 *   audible length (sound start to that tail end)
 *   spectral centroid (brightness), 85% roll-off, flatness (tonal vs noisy),
 *     energy share per band (the share under 150 Hz is what a phone speaker
 *     cannot play)
 *   dominant pitch of the first transient (Hz, note, cents) and its partials
 *   the note events: every onset, its time, and the new pitch it brought
 *     (or "noise"), so a melody or a cascade can be read as text
 *   clipping (runs of full-scale samples, or a true peak over 0 dBTP)
 *   a one-line verdict against the targets, and a plain-words description
 *
 * And draws:
 *   <out>/<name>.png         header with the numbers, waveform (ffmpeg
 *                            showwavespic, linear, full scale), level in dB
 *                            with the onset / 90% / peak / tail-end marks and
 *                            the -1 dBFS and -40 dB-re-peak lines, and a log-
 *                            frequency spectrogram (showspectrumpic, labelled
 *                            axes); all three panels share one time axis
 *   <out>/contact-sheet.png  every file as a small labelled tile, tiled
 *   <out>/report.json        everything above, one object per file
 *
 * Targets (UI sounds), each overridable:
 *   loudness   -18 to -14 LUFS            --lufs -18,-14
 *   true peak  under -1 dBTP              --peak -1
 *   attack     under 15 ms (taps)         --attack 15
 *   length     under 1.5 s (celebrations) --max-length 1.5
 *
 * Which loudness the verdict judges (--loudness, default momentary):
 *   momentary   the loudest 400 ms window. The default, because the
 *               ear integrates loudness over a few hundred ms, and a UI
 *               sound is shorter than the 3 s short-term window: a 0.5 s
 *               sound's short-term reading is diluted by 10*log10(3/0.5),
 *               about 8 dB, by silence that is not part of the sound.
 *   short       the loudest 3 s window (EBU "short-term"), literal.
 *   integrated  gated loudness over the whole file.
 * All three are always reported.
 *
 * Kinds, which decide what is judged:
 *   tap          attack judged, length not (names matching --taps, or an
 *                audible length up to 350 ms)
 *   celebration  length judged, attack not (everything else)
 *   sequence     neither attack nor length: a whole moment of several
 *                sounds (names matching --sequences)
 *   --kind tap|celebration|sequence forces one kind on every file.
 *
 * Options:
 *   --out DIR          where PNGs and report.json go (default ./sound-listen)
 *   --recursive        walk directories
 *   --kind K           force a kind (see above); default auto
 *   --taps RE          names that are taps (default: tap|tick|click|toggle|press|key|pop)
 *   --sequences RE     names that are whole sequences (default: none)
 *   --loudness M       momentary | short | integrated (default momentary)
 *   --lufs LO,HI       loudness window (default -18,-14)
 *   --peak DB          true-peak ceiling, dBTP (default -1)
 *   --attack MS        tap attack limit (default 15)
 *   --max-length S     celebration length limit (default 1.5)
 *   --cols N           contact sheet columns (default 3)
 *   --no-png           skip the per-file PNGs
 *   --no-sheet         skip the contact sheet
 *   --json             print report.json to stdout instead of the table
 *   --strict           exit 1 when any file fails its verdict
 *   --font PATH        a .ttf/.otf for the labels (default: first found of
 *                      DejaVu Sans, Liberation Sans, Arial, Helvetica)
 *
 * Needs ffmpeg and ffprobe on PATH (or FFMPEG / FFPROBE env vars). No npm
 * dependencies: decoding is ffmpeg to 32-bit float, the analysis (FFT,
 * onsets, pitch) is plain JavaScript here, drawing is ffmpeg's filters.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, extname, join, resolve } from "node:path";

const VERSION = "1.0.0";
const FFMPEG = process.env.FFMPEG ?? "ffmpeg";
const FFPROBE = process.env.FFPROBE ?? "ffprobe";
const AUDIO_EXT = new Set([".wav", ".wave", ".mp3", ".ogg", ".oga", ".opus", ".m4a", ".mp4", ".aac", ".flac", ".aif", ".aiff", ".caf", ".webm"]);

/* ------------------------------------------------------------------ */
/* Arguments                                                           */
/* ------------------------------------------------------------------ */

function parseArgs(argv) {
  const o = {
    out: "sound-listen",
    recursive: false,
    kind: "auto",
    taps: /(^|[-_ .])(tap|taps|tick|ticks|click|toggle|press|key|pop|tock)([-_ .\d]|$)/i,
    sequences: null,
    loudness: "momentary",
    lufs: [-18, -14],
    peak: -1,
    attack: 15,
    maxLength: 1.5,
    cols: 3,
    png: true,
    sheet: true,
    json: false,
    strict: false,
    font: null,
    inputs: [],
  };
  const need = (i, flag) => {
    if (i >= argv.length) die(`${flag} needs a value`);
    return argv[i];
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    switch (a) {
      case "-h":
      case "--help":
        usage(0);
        break;
      case "--out":
      case "-o":
        o.out = need(++i, a);
        break;
      case "--recursive":
      case "-r":
        o.recursive = true;
        break;
      case "--kind":
        o.kind = need(++i, a);
        if (!["auto", "tap", "celebration", "sequence"].includes(o.kind)) die(`--kind is auto, tap, celebration or sequence`);
        break;
      case "--taps":
        o.taps = new RegExp(need(++i, a), "i");
        break;
      case "--sequences":
        o.sequences = new RegExp(need(++i, a), "i");
        break;
      case "--loudness":
        o.loudness = need(++i, a);
        if (!["momentary", "short", "integrated"].includes(o.loudness)) die(`--loudness is momentary, short or integrated`);
        break;
      case "--lufs": {
        const [lo, hi] = need(++i, a).split(",").map(Number);
        if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo >= hi) die(`--lufs wants LO,HI, e.g. -18,-14`);
        o.lufs = [lo, hi];
        break;
      }
      case "--peak":
        o.peak = Number(need(++i, a));
        break;
      case "--attack":
        o.attack = Number(need(++i, a));
        break;
      case "--max-length":
        o.maxLength = Number(need(++i, a));
        break;
      case "--cols":
        o.cols = Math.max(1, Math.floor(Number(need(++i, a))) || 3);
        break;
      case "--no-png":
        o.png = false;
        break;
      case "--no-sheet":
        o.sheet = false;
        break;
      case "--json":
        o.json = true;
        break;
      case "--strict":
        o.strict = true;
        break;
      case "--font":
        o.font = need(++i, a);
        break;
      default:
        if (a.startsWith("-")) die(`unknown option ${a} (try --help)`);
        o.inputs.push(a);
    }
  }
  if (!o.inputs.length) usage(1);
  return o;
}

function usage(code) {
  const text = `sound-listen ${VERSION}: measure and draw audio for an agent that cannot hear it.

  node sound-listen.mjs [options] <file|dir> [more ...]

  --out DIR        output folder (PNGs, contact-sheet.png, report.json); default ./sound-listen
  --recursive      walk directories
  --kind K         auto | tap | celebration | sequence (default auto)
  --taps RE        names that are taps (default tap|tick|click|toggle|press|key|pop)
  --sequences RE   names that are whole multi-sound moments (length and attack not judged)
  --loudness M     momentary | short | integrated: which loudness the verdict judges (default momentary)
  --lufs LO,HI     loudness target (default -18,-14)
  --peak DB        true-peak ceiling dBTP (default -1)
  --attack MS      tap attack limit (default 15)
  --max-length S   celebration length limit (default 1.5)
  --cols N         contact-sheet columns (default 3)
  --no-png         skip per-file PNGs        --no-sheet   skip the contact sheet
  --json           print the report JSON     --strict     exit 1 if any verdict fails
  --font PATH      font for labels
`;
  (code ? process.stderr : process.stdout).write(text);
  process.exit(code);
}

function die(msg) {
  process.stderr.write(`sound-listen: ${msg}\n`);
  process.exit(2);
}

/* ------------------------------------------------------------------ */
/* Files                                                               */
/* ------------------------------------------------------------------ */

function collect(inputs, recursive) {
  const files = [];
  const walk = (dir, depth) => {
    for (const name of readdirSync(dir).sort()) {
      const p = join(dir, name);
      const st = statSync(p);
      if (st.isDirectory()) {
        if (recursive) walk(p, depth + 1);
      } else if (AUDIO_EXT.has(extname(name).toLowerCase())) files.push(p);
    }
  };
  for (const input of inputs) {
    const p = resolve(input);
    if (!existsSync(p)) die(`no such file or folder: ${input}`);
    if (statSync(p).isDirectory()) walk(p, 0);
    else files.push(p);
  }
  return files;
}

/* ------------------------------------------------------------------ */
/* ffmpeg: probe, decode, loudness                                     */
/* ------------------------------------------------------------------ */

function probe(file) {
  const out = execFileSync(FFPROBE, ["-v", "error", "-print_format", "json", "-show_streams", "-show_format", "-select_streams", "a:0", file], {
    encoding: "utf8",
  });
  const j = JSON.parse(out);
  const s = j.streams?.[0];
  if (!s) throw new Error("no audio stream");
  return {
    codec: s.codec_name,
    sampleRate: Number(s.sample_rate),
    channels: Number(s.channels),
    bitDepth: Number(s.bits_per_raw_sample || s.bits_per_sample) || null,
    bitRate: Number(s.bit_rate || j.format?.bit_rate) || null,
    duration: Number(s.duration || j.format?.duration) || null,
    bytes: Number(j.format?.size) || null,
  };
}

/** The whole file as interleaved 32-bit float at its own rate. */
function decode(file, channels) {
  const buf = execFileSync(FFMPEG, ["-v", "error", "-i", file, "-map", "0:a:0", "-f", "f32le", "-acodec", "pcm_f32le", "-ac", String(channels), "-"], {
    maxBuffer: 1 << 30,
  });
  const f = new Float32Array(buf.byteLength / 4);
  new Uint8Array(f.buffer).set(buf.subarray(0, f.length * 4));
  return f;
}

/** EBU R128 from ffmpeg: integrated, LRA, true peak, momentary and short-term maxima. */
function loudness(file, durationS) {
  /* Silence after the sound, at least a second and to at least 3.5 s in
     all: ffmpeg reports no short-term value before 3 s have passed, a
     file shorter than one 400 ms block still gets blocks to gate, and
     silence is gated out (-70 LUFS absolute gate), so the integrated
     reading does not move. */
  const whole = Math.max(3.5, (durationS || 0) + 1).toFixed(3);
  const r = spawnSync(FFMPEG, ["-hide_banner", "-nostats", "-i", file, "-map", "0:a:0", "-af", `apad=whole_dur=${whole},ebur128=peak=true:framelog=info`, "-f", "null", "-"], {
    encoding: "utf8",
    maxBuffer: 1 << 28,
  });
  const text = String(r.stderr ?? "");
  let mMax = -Infinity;
  let sMax = -Infinity;
  for (const m of text.matchAll(/ M:\s*(\S+)\s+S:\s*(\S+)/g)) {
    const M = Number(m[1]); /* "nan" and "-inf" read as NaN and -Infinity: skipped */
    const S = Number(m[2]);
    if (Number.isFinite(M)) mMax = Math.max(mMax, M);
    if (Number.isFinite(S)) sMax = Math.max(sMax, S);
  }
  const summary = text.slice(text.lastIndexOf("Summary:"));
  const num = (re) => {
    const m = re.exec(summary);
    return m ? Number(m[1]) : NaN;
  };
  const clean = (x) => (Number.isFinite(x) && x > -120 ? round1(x) : null);
  /* Loudness range is the spread of 3 s short-term readings: under 3 s
     there is no spread to read (padding would only measure the sound
     sliding out of the window), so it is null; at 3 s or more it is read
     from the file as it is, unpadded. */
  let lraLu = null;
  if (durationS >= 3) {
    const r2 = spawnSync(FFMPEG, ["-hide_banner", "-nostats", "-i", file, "-map", "0:a:0", "-af", "ebur128", "-f", "null", "-"], { encoding: "utf8", maxBuffer: 1 << 26 });
    const t2 = String(r2.stderr ?? "");
    const m2 = /LRA:\s+(-?[\d.]+) LU/.exec(t2.slice(t2.lastIndexOf("Summary:")));
    lraLu = m2 ? round1(Number(m2[1])) : null;
  }
  return {
    integratedLufs: clean(num(/I:\s+(-?[\d.]+|-inf) LUFS/)),
    lraLu,
    truePeakDbtp: clean(num(/Peak:\s+(-?[\d.]+|-inf) dBFS/)),
    momentaryMaxLufs: clean(mMax),
    shortTermMaxLufs: clean(sMax),
  };
}

/* ------------------------------------------------------------------ */
/* DSP                                                                 */
/* ------------------------------------------------------------------ */

const fftTables = new Map();
function tables(n) {
  let t = fftTables.get(n);
  if (!t) {
    const cos = new Float64Array(n / 2);
    const sin = new Float64Array(n / 2);
    for (let i = 0; i < n / 2; i++) {
      cos[i] = Math.cos((2 * Math.PI * i) / n);
      sin[i] = -Math.sin((2 * Math.PI * i) / n);
    }
    const rev = new Uint32Array(n);
    const bits = Math.log2(n);
    for (let i = 0; i < n; i++) {
      let r = 0;
      for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b);
      rev[i] = r;
    }
    t = { cos, sin, rev };
    fftTables.set(n, t);
  }
  return t;
}

/** In-place radix-2 FFT of (re, im), length a power of two. */
function fft(re, im) {
  const n = re.length;
  const { cos, sin, rev } = tables(n);
  for (let i = 0; i < n; i++) {
    const j = rev[i];
    if (i < j) {
      let t = re[i];
      re[i] = re[j];
      re[j] = t;
      t = im[i];
      im[i] = im[j];
      im[j] = t;
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    const step = n / size;
    for (let i = 0; i < n; i += size) {
      for (let k = 0; k < half; k++) {
        const wr = cos[k * step];
        const wi = sin[k * step];
        const a = i + k;
        const b = a + half;
        const tr = re[b] * wr - im[b] * wi;
        const ti = re[b] * wi + im[b] * wr;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
      }
    }
  }
}

const hannCache = new Map();
function hann(n) {
  let w = hannCache.get(n);
  if (!w) {
    w = new Float64Array(n);
    for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
    hannCache.set(n, w);
  }
  return w;
}

/** Magnitude spectrum (nfft/2+1 bins) of `len` samples of x from `start`, Hann-windowed, zero-padded to nfft. */
function magnitude(x, start, len, nfft) {
  const re = new Float64Array(nfft);
  const im = new Float64Array(nfft);
  const w = hann(len);
  for (let i = 0; i < len; i++) {
    const j = start + i;
    re[i] = j >= 0 && j < x.length ? x[j] * w[i] : 0;
  }
  fft(re, im);
  const m = new Float64Array(nfft / 2 + 1);
  for (let k = 0; k <= nfft / 2; k++) m[k] = Math.hypot(re[k], im[k]);
  return m;
}

/** The strongest peak of m between lo and hi Hz, parabolic-interpolated on dB. */
function strongestPeak(m, sr, nfft, lo, hi) {
  const k0 = Math.max(1, Math.ceil((lo * nfft) / sr));
  const k1 = Math.min(m.length - 2, Math.floor((hi * nfft) / sr));
  let best = -1;
  let bv = 0;
  for (let k = k0; k <= k1; k++) {
    if (m[k] > bv && m[k] >= m[k - 1] && m[k] >= m[k + 1]) {
      bv = m[k];
      best = k;
    }
  }
  if (best < 0) return null;
  return { hz: interpHz(m, best, sr, nfft), mag: bv, bin: best };
}

function interpHz(m, k, sr, nfft) {
  const a = 20 * Math.log10(m[k - 1] + 1e-12);
  const b = 20 * Math.log10(m[k] + 1e-12);
  const c = 20 * Math.log10(m[k + 1] + 1e-12);
  const den = a - 2 * b + c;
  const d = den !== 0 ? (0.5 * (a - c)) / den : 0;
  return ((k + Math.max(-0.5, Math.min(0.5, d))) * sr) / nfft;
}

/** Local maxima within `rangeDb` of the strongest, distinct by 3%, strongest first. */
function partials(m, sr, nfft, lo, hi, rangeDb, max) {
  const k0 = Math.max(1, Math.ceil((lo * nfft) / sr));
  const k1 = Math.min(m.length - 2, Math.floor((hi * nfft) / sr));
  const peaks = [];
  let top = 0;
  for (let k = k0; k <= k1; k++) top = Math.max(top, m[k]);
  if (top <= 0) return [];
  const floor = top * 10 ** (-rangeDb / 20);
  for (let k = k0; k <= k1; k++) {
    if (m[k] >= floor && m[k] > m[k - 1] && m[k] >= m[k + 1]) peaks.push({ k, mag: m[k] });
  }
  peaks.sort((p, q) => q.mag - p.mag);
  const out = [];
  for (const p of peaks) {
    const hz = interpHz(m, p.k, sr, nfft);
    if (out.some((o) => Math.abs(o.hz - hz) / o.hz < 0.03)) continue;
    out.push({ hz: round1(hz), ...noteOf(hz), db: round1(20 * Math.log10(p.mag / top)) });
    if (out.length >= max) break;
  }
  return out;
}

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
function noteOf(hz) {
  if (!(hz > 0)) return { note: null, cents: null };
  const midi = 69 + 12 * Math.log2(hz / 440);
  const n = Math.round(midi);
  return { note: `${NAMES[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}`, cents: Math.round((midi - n) * 100), midi: n };
}

const round1 = (x) => (Number.isFinite(x) ? Math.round(x * 10) / 10 : null);
const round0 = (x) => (Number.isFinite(x) ? Math.round(x) : null);
const dbOf = (x) => (x > 0 ? 20 * Math.log10(x) : -Infinity);
const nextPow2 = (x) => 2 ** Math.ceil(Math.log2(Math.max(2, x)));

/* ------------------------------------------------------------------ */
/* Analysis                                                            */
/* ------------------------------------------------------------------ */

const MAX_ANALYSE_S = 60;

function analyse(pcm, sr, ch) {
  const total = Math.floor(pcm.length / ch);
  const n = Math.min(total, MAX_ANALYSE_S * sr);
  /* Envelope source: the loudest channel per sample. Spectrum source: the mono mix. */
  const absMax = new Float32Array(n);
  const mono = new Float32Array(n);
  let peak = 0;
  let peakIdx = 0;
  let dc = 0;
  let clipped = 0;
  let run = 0;
  for (let i = 0; i < n; i++) {
    let a = 0;
    let s = 0;
    for (let c = 0; c < ch; c++) {
      const v = pcm[i * ch + c];
      s += v;
      const av = Math.abs(v);
      if (av > a) a = av;
    }
    absMax[i] = a;
    mono[i] = s / ch;
    dc += s / ch;
    if (a > peak) {
      peak = a;
      peakIdx = i;
    }
    /* Clipping: two or more consecutive samples at full scale (an int16 file's 32767 is 0.99997). */
    if (a >= 0.9995) {
      run++;
      if (run === 2) clipped += 2;
      else if (run > 2) clipped++;
    } else run = 0;
  }
  dc /= Math.max(1, n);
  const ms = (i) => (i / sr) * 1000;

  if (peak < 1e-5) {
    return { silent: true, samplePeakDbfs: null, dcOffset: round1(dc * 1000) / 1000 };
  }

  /* Onset: the first sample at -40 dB re peak (1% of the peak). */
  const onsetThr = peak * 0.01;
  let onset = 0;
  while (onset < n && absMax[onset] < onsetThr) onset++;
  /* 90% of the peak: as briefed (from the start to 90% of the whole file's peak). */
  let t90 = onset;
  while (t90 < n && absMax[t90] < 0.9 * peak) t90++;
  /* The first hit: 90% of the loudest point in the first 60 ms, for a celebration whose top comes later. */
  const firstWin = Math.min(n, onset + Math.round(0.06 * sr));
  let firstPeak = 0;
  for (let i = onset; i < firstWin; i++) firstPeak = Math.max(firstPeak, absMax[i]);
  let f90 = onset;
  while (f90 < firstWin && absMax[f90] < 0.9 * firstPeak) f90++;
  /* Tail end: the last millisecond whose peak is at or over -40 dB re peak. */
  const blk = Math.max(1, Math.round(sr / 1000));
  let tailEnd = peakIdx;
  for (let b = Math.floor((n - 1) / blk); b >= 0; b--) {
    let m = 0;
    for (let i = b * blk; i < Math.min(n, (b + 1) * blk); i++) m = Math.max(m, absMax[i]);
    if (m >= onsetThr) {
      tailEnd = Math.min(n - 1, (b + 1) * blk - 1);
      break;
    }
  }

  /* STFT for the spectrum and the onsets: ~46 ms frames, ~5.8 ms hop. */
  const N = nextPow2(0.046 * sr) / (nextPow2(0.046 * sr) > 0.07 * sr ? 2 : 1);
  const hop = N / 8;
  const nfft = N * 4;
  const bins = nfft / 2 + 1;
  const hzPerBin = sr / nfft;
  const frames = [];
  for (let s = -N / 2; s + N / 2 < n; s += hop) frames.push(s);
  const mags = frames.map((s) => magnitude(mono, s, N, nfft));
  const energy = mags.map((m) => {
    let e = 0;
    for (let k = 0; k < bins; k++) e += m[k] * m[k];
    return e;
  });
  const eMax = Math.max(...energy);
  const centre = (f) => frames[f] + N / 2; /* a frame's centre sample */

  /* Average power over the audible region, and over the first 60 ms. */
  const avg = new Float64Array(bins);
  const avgAttack = new Float64Array(bins);
  let flatNum = 0;
  let flatDen = 0;
  const fLo = Math.ceil(150 / hzPerBin);
  const fHi = Math.min(bins - 1, Math.floor(Math.min(12000, sr / 2 - 1) / hzPerBin));
  for (let f = 0; f < frames.length; f++) {
    const c = centre(f);
    if (c < onset || c > tailEnd) continue;
    const m = mags[f];
    for (let k = 0; k < bins; k++) avg[k] += m[k] * m[k];
    if (c <= onset + 0.06 * sr) for (let k = 0; k < bins; k++) avgAttack[k] += m[k] * m[k];
    /* Flatness of this frame, 150 Hz to 12 kHz, weighted by its energy. */
    let lg = 0;
    let ar = 0;
    for (let k = fLo; k <= fHi; k++) {
      const p = m[k] * m[k] + 1e-20;
      lg += Math.log(p);
      ar += p;
    }
    const cnt = fHi - fLo + 1;
    const flat = Math.exp(lg / cnt) / (ar / cnt);
    flatNum += flat * energy[f];
    flatDen += energy[f];
  }
  const centroidOf = (p) => {
    let num = 0;
    let den = 0;
    for (let k = 1; k < bins; k++) {
      num += k * hzPerBin * p[k];
      den += p[k];
    }
    return den > 0 ? num / den : null;
  };
  let totalP = 0;
  for (let k = 1; k < bins; k++) totalP += avg[k];
  let acc = 0;
  let rolloff = null;
  for (let k = 1; k < bins; k++) {
    acc += avg[k];
    if (acc >= 0.85 * totalP) {
      rolloff = k * hzPerBin;
      break;
    }
  }
  const BANDS = [
    ["sub150", 0, 150],
    ["low150_500", 150, 500],
    ["mid500_2k", 500, 2000],
    ["high2k_5k", 2000, 5000],
    ["presence5k_10k", 5000, 10000],
    ["air10k", 10000, Infinity],
  ];
  const bands = {};
  for (const [name, lo, hi] of BANDS) {
    let e = 0;
    for (let k = 1; k < bins; k++) {
      const hz = k * hzPerBin;
      if (hz >= lo && hz < hi) e += avg[k];
    }
    bands[name] = totalP > 0 ? round1((100 * e) / totalP) : 0;
  }

  /* The first transient's pitch: ~93 ms from the onset, finely zero-padded. */
  const tLenP2 = Math.min(Math.round(0.093 * sr), Math.max(256, tailEnd - onset + 1));
  const tNfft = 65536;
  const tm = magnitude(mono, onset, tLenP2, tNfft);
  const dom = strongestPeak(tm, sr, tNfft, 60, Math.min(10000, sr / 2 - 1));
  const tParts = partials(tm, sr, tNfft, 60, Math.min(12000, sr / 2 - 1), 30, 6);
  /* Tonal or noisy, from the transient's flatness. */
  let tlg = 0;
  let tar = 0;
  const tk0 = Math.ceil((150 * tNfft) / sr);
  const tk1 = Math.floor((Math.min(12000, sr / 2 - 1) * tNfft) / sr);
  for (let k = tk0; k <= tk1; k++) {
    const p = tm[k] * tm[k] + 1e-20;
    tlg += Math.log(p);
    tar += p;
  }
  const tFlat = Math.exp(tlg / (tk1 - tk0 + 1)) / (tar / (tk1 - tk0 + 1));

  /* Onsets: positive spectral flux in dB, each bin floored at -55 dB re the
     loudest bin anywhere (so the reverb's noise floor cannot flicker into
     onsets), peak-picked against the local median. */
  let magMax = 0;
  for (const m of mags) for (let k = fLo; k <= fHi; k++) if (m[k] > magMax) magMax = m[k];
  const floorMag = magMax * 10 ** (-55 / 20);
  const L = mags.map((m) => {
    const l = new Float32Array(bins);
    for (let k = fLo; k <= fHi; k++) l[k] = 20 * Math.log10(Math.max(m[k], floorMag));
    return l;
  });
  const flux = new Float64Array(frames.length);
  for (let f = 1; f < frames.length; f++) {
    let sum = 0;
    const a = L[f];
    const b = L[f - 1];
    for (let k = fLo; k <= fHi; k++) {
      const d = a[k] - b[k];
      if (d > 0) sum += d;
    }
    flux[f] = sum;
  }
  const fluxMax = Math.max(...flux);
  if (process.env.SOUND_LISTEN_DEBUG) {
    for (let f = 1; f < frames.length; f++) if (flux[f] > 0.01 * fluxMax) process.stderr.write(`f${f} t=${ms(frames[f]).toFixed(1)}..${ms(frames[f] + N).toFixed(1)} flux=${flux[f].toFixed(0)} e=${(10 * Math.log10(energy[f] / eMax)).toFixed(1)}\n`);
  }
  /* 1 ms block peaks, for placing an onset in time. */
  const nBlk = Math.ceil(n / blk);
  const blockPk = new Float32Array(nBlk);
  for (let b = 0; b < nBlk; b++) {
    let m = 0;
    for (let i = b * blk; i < Math.min(n, (b + 1) * blk); i++) if (absMax[i] > m) m = absMax[i];
    blockPk[b] = m;
  }
  const frameAt = (sample) => Math.max(0, Math.min(frames.length - 1, Math.round((sample - frames[0]) / hop)));
  const w = Math.max(2, Math.round((0.012 * sr) / hop));
  const ctxW = Math.round((0.15 * sr) / hop);
  const minGapS = 0.03 * sr;
  const events = [];
  let lastS = -Infinity;
  for (let f = 1; f < frames.length - 1; f++) {
    if (!(flux[f] > 0)) continue;
    let isMax = true;
    for (let j = Math.max(1, f - w); j <= Math.min(frames.length - 1, f + w); j++) {
      if (flux[j] > flux[f] || (flux[j] === flux[f] && j < f)) {
        isMax = false;
        break;
      }
    }
    if (!isMax) continue;
    const loc = [];
    for (let j = Math.max(1, f - ctxW); j <= Math.min(frames.length - 1, f + ctxW); j++) loc.push(flux[j]);
    loc.sort((p, qq) => p - qq);
    const med = loc[Math.floor(loc.length / 2)];
    if (flux[f] < med * 2 + 0.03 * fluxMax) continue;
    /* Where in time: the steepest relative rise of the 1 ms peaks in the
       back half of the frame (a log flux fires as the new sound enters
       the window's leading edge). */
    let at = frames[f] + 0.85 * N;
    let bestRatio = 1.15;
    const b0 = Math.max(6, Math.floor((frames[f] + N / 2) / blk));
    const b1 = Math.min(nBlk - 1, Math.ceil((frames[f] + N + hop) / blk));
    for (let b = b0; b <= b1; b++) {
      let prev = 0;
      for (let j = b - 6; j < b; j++) if (blockPk[j] > prev) prev = blockPk[j];
      const ratio = blockPk[b] / Math.max(prev, peak * 1e-4);
      if (ratio > bestRatio) {
        bestRatio = ratio;
        at = b * blk;
      }
    }
    if (at - lastS < minGapS) continue;
    /* What the onset brought: a window centred 15 ms after it, minus one that ends just before it. */
    const after = frameAt(at + 0.015 * sr - N / 2);
    const before = Math.max(0, Math.min(after - 1, Math.floor((at - 0.002 * sr - N - frames[0]) / hop)));
    if (energy[after] < eMax * 10 ** (-50 / 10)) continue;
    lastS = at;
    const A = mags[after];
    const B = mags[before];
    const D = new Float64Array(bins);
    let dSum = 0;
    for (let k = 0; k < bins; k++) {
      const d = A[k] - B[k];
      D[k] = d > 0 ? d : 0;
      dSum += D[k];
    }
    if (dSum <= 0) continue;
    let lg = 0;
    let ar = 0;
    let cnum = 0;
    for (let k = fLo; k <= fHi; k++) {
      const p = D[k] * D[k] + 1e-20;
      lg += Math.log(p);
      ar += p;
      cnum += p * k * hzPerBin;
    }
    const cnt = fHi - fLo + 1;
    const flat = Math.exp(lg / cnt) / (ar / cnt);
    let pk = strongestPeak(D, sr, nfft, 100, Math.min(12000, sr / 2 - 1));
    /* A note's harmonics come in with it: name the lowest new partial
       within 6 dB of the strongest, so a bright coin is called by its
       fundamental and not its second or fourth harmonic. */
    if (pk) {
      const lim = pk.mag * 10 ** (-6 / 20);
      for (let k = Math.max(2, Math.ceil((100 * nfft) / sr)); k < pk.bin - 2; k++) {
        if (D[k] >= lim && D[k] >= D[k - 1] && D[k] >= D[k + 1]) {
          pk = { hz: interpHz(D, k, sr, nfft), mag: D[k], bin: k };
          break;
        }
      }
    }
    /* A tone's partial stands well clear of the bins around it; noise does not. */
    let prominence = 0;
    if (pk) {
      let around = 0;
      let cntA = 0;
      const span = Math.round(300 / hzPerBin);
      for (let k = Math.max(1, pk.bin - span); k <= Math.min(bins - 1, pk.bin + span); k++) {
        if (Math.abs(k - pk.bin) > 6) {
          around += D[k];
          cntA++;
        }
      }
      prominence = cntA ? pk.mag / (around / cntA + 1e-12) : 0;
    }
    const tone = pk && flat < 0.3 && prominence > 4;
    const hz = tone ? interpHz(A, pk.bin, sr, nfft) : ar > 0 ? cnum / ar : null;
    events.push({
      ms: round0(ms(at)),
      type: tone ? "tone" : "noise",
      hz: round0(hz),
      ...(tone ? noteOf(hz) : {}),
      db: round1(10 * Math.log10(energy[after] / eMax)),
    });
  }

  return {
    silent: false,
    samplePeakDbfs: round1(dbOf(peak)),
    peakAtMs: round0(ms(peakIdx)),
    leadInMs: round0(ms(onset)),
    attackMs: round1(ms(t90 - onset)),
    attackFromFileStartMs: round1(ms(t90)),
    firstHitAttackMs: round1(ms(f90 - onset)),
    tailMs: round0(ms(tailEnd - peakIdx)),
    audibleMs: round0(ms(tailEnd - onset)),
    endAtMs: round0(ms(tailEnd)),
    centroidHz: round0(centroidOf(avg)),
    attackCentroidHz: round0(centroidOf(avgAttack)),
    rolloff85Hz: round0(rolloff),
    flatness: flatDen > 0 ? Math.round((flatNum / flatDen) * 1000) / 1000 : null,
    bands,
    firstTransient: {
      windowMs: round0(ms(tLenP2)),
      hz: dom ? round1(dom.hz) : null,
      ...(dom ? noteOf(dom.hz) : { note: null, cents: null }),
      tonal: tFlat < 0.2,
      flatness: Math.round(tFlat * 1000) / 1000,
      partials: tParts,
    },
    events: events.slice(0, 60),
    eventsTruncated: events.length > 60,
    dcOffset: Math.round(dc * 10000) / 10000,
    clippedSamples: clipped,
    analysedSeconds: round1(n / sr),
    _env: { absMax, n, sr, onset, t90, peakIdx, tailEnd, peak },
  };
}

/* ------------------------------------------------------------------ */
/* Judgement and words                                                 */
/* ------------------------------------------------------------------ */

function kindOf(name, a, o) {
  if (o.kind !== "auto") return o.kind;
  if (o.sequences && o.sequences.test(name)) return "sequence";
  if (o.taps.test(name)) return "tap";
  if (!a.silent && a.audibleMs <= 350) return "tap";
  return "celebration";
}

const LMETRIC = { momentary: ["momentaryMaxLufs", "LUFS-M"], short: ["shortTermMaxLufs", "LUFS-S"], integrated: ["integratedLufs", "LUFS-I"] };

function judge(r, o) {
  if (r.silent) return { pass: false, failures: ["silent"], notes: [], line: "FAIL: silent (no sample over -100 dBFS)" };
  const [key, unit] = LMETRIC[o.loudness];
  const lu = r[key];
  const [lo, hi] = o.lufs;
  const failures = [];
  const notes = [];
  if (lu == null) failures.push(`loudness unreadable`);
  else if (lu < lo) failures.push(`${fmt(lu)} ${unit} is ${fmt(lo - lu)} dB too quiet (${lo}..${hi})`);
  else if (lu > hi) failures.push(`${fmt(lu)} ${unit} is ${fmt(lu - hi)} dB too loud (${lo}..${hi})`);
  if (r.truePeakDbtp != null && r.truePeakDbtp >= o.peak) failures.push(`true peak ${fmt(r.truePeakDbtp)} dBTP, not under ${o.peak}`);
  if (r.clips) failures.push(`clips (${r.clippedSamples} full-scale samples${r.truePeakDbtp > 0 ? `, true peak over 0 dBTP` : ""})`);
  if (r.kind === "tap" && r.attackMs >= o.attack) failures.push(`attack ${fmt(r.attackMs)} ms, not under ${o.attack}`);
  if (r.kind === "celebration" && r.audibleMs / 1000 >= o.maxLength) failures.push(`${(r.audibleMs / 1000).toFixed(2)} s long, not under ${o.maxLength}`);
  if (r.leadInMs > 10) notes.push(`${r.leadInMs} ms of silence before it starts`);
  if (r.bands.sub150 > 20) notes.push(`${r.bands.sub150}% of its energy under 150 Hz, which a phone speaker cannot play`);
  if (Math.abs(r.dcOffset) > 0.005) notes.push(`DC offset ${r.dcOffset}`);
  if (r.truePeakDbtp != null && r.samplePeakDbfs != null && r.truePeakDbtp - r.samplePeakDbfs > 0.5) notes.push(`inter-sample peaks ${fmt(r.truePeakDbtp - r.samplePeakDbfs)} dB over the samples`);
  if (r.eventsTruncated) notes.push(`more than 60 onsets; events list cut`);
  if (r.analysedSeconds < r.durationS - 0.05) notes.push(`only the first ${MAX_ANALYSE_S} s analysed`);

  const keyNums = [`${fmt(lu)} ${unit}`, `${fmt(r.truePeakDbtp)} dBTP`];
  if (r.kind === "tap") keyNums.push(`attack ${fmt(r.attackMs)} ms`);
  keyNums.push(`${(r.audibleMs / 1000).toFixed(2)} s`);
  const pass = failures.length === 0;
  const line = pass ? `PASS ${r.kind}: ${keyNums.join(", ")}` : `FAIL ${r.kind}: ${failures.join("; ")} | ${keyNums.join(", ")}`;
  return { pass, failures, notes, line };
}

function brightness(hz) {
  if (hz == null) return "unknown";
  if (hz < 700) return "dark";
  if (hz < 1400) return "warm";
  if (hz < 2500) return "clear";
  if (hz < 4500) return "bright";
  return "sharp";
}

function lengthWord(msv) {
  if (msv < 120) return "a click";
  if (msv < 400) return "short";
  if (msv < 900) return "medium length";
  if (msv < 1500) return "long";
  return "very long";
}

function contour(events) {
  const tones = events.filter((e) => e.type === "tone" && e.midi != null);
  if (tones.length < 2) return tones.length ? `one note, ${tones[0].note}` : "no clear pitch";
  let up = 0;
  let down = 0;
  for (let i = 1; i < tones.length; i++) {
    const d = tones[i].midi - tones[i - 1].midi;
    if (d > 0) up++;
    else if (d < 0) down++;
  }
  const span = tones[tones.length - 1].midi - tones[0].midi;
  const shape = up && !down ? "rising" : down && !up ? "falling" : !up && !down ? "repeated" : span > 0 ? "rising overall" : span < 0 ? "falling overall" : "wandering";
  return `${tones.length} notes, ${shape}`;
}

function notesText(events, max = 10) {
  const out = [];
  let noise = 0;
  for (const e of events) {
    if (e.type === "noise") {
      noise++;
      continue;
    }
    if (out.length < max) out.push(e.note);
  }
  const tones = events.filter((e) => e.type === "tone").length;
  let s = out.join(" ");
  if (tones > max) s += ` +${tones - max}`;
  if (noise) s += `${s ? " " : ""}(+${noise} noise)`;
  return s || "none";
}

function describe(r, o) {
  if (r.silent) return "silent";
  const [key] = LMETRIC[o.loudness];
  const lu = r[key];
  const [lo, hi] = o.lufs;
  const loud = lu == null ? "unmeasured" : lu < lo - 6 ? "very quiet" : lu < lo ? "quiet" : lu > hi + 3 ? "very loud" : lu > hi ? "loud" : "at UI level";
  const texture = r.flatness == null ? "" : r.flatness < 0.05 ? "pure-toned" : r.flatness < 0.15 ? "tonal" : r.flatness < 0.35 ? "tonal with noise" : "noisy";
  const attack = r.attackMs < 5 ? "instant" : r.attackMs < 15 ? "snappy" : r.attackMs < 60 ? "soft" : r.attackMs < 200 ? "swelling" : "slow-building";
  const shift = r.attackCentroidHz && r.centroidHz && r.attackCentroidHz > r.centroidHz * 1.4 ? ", brighter at the hit than in the ring" : "";
  const tail = r.tailMs > 600 ? `, rings ${(r.tailMs / 1000).toFixed(1)} s after its peak` : r.tailMs < 120 ? ", stops dead" : "";
  return `${brightness(r.centroidHz)} (centroid ${r.centroidHz} Hz${shift}), ${texture}, ${loud}, ${lengthWord(r.audibleMs)} (${(r.audibleMs / 1000).toFixed(2)} s), ${attack} attack${tail}; ${contour(r.events)}: ${notesText(r.events, 12)}`;
}

const fmt = (x) => (x == null || !Number.isFinite(x) ? "n/a" : (Math.round(x * 10) / 10).toFixed(1));

/* ------------------------------------------------------------------ */
/* Drawing                                                             */
/* ------------------------------------------------------------------ */

function findFont(pref, bold) {
  const list = [
    pref,
    bold ? "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" : "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    bold ? "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf" : "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    bold ? "/System/Library/Fonts/Supplemental/Arial Bold.ttf" : "/System/Library/Fonts/Supplemental/Arial.ttf",
    "/Library/Fonts/Arial.ttf",
    "/System/Library/Fonts/Helvetica.ttc",
    "C:\\Windows\\Fonts\\arial.ttf",
  ].filter(Boolean);
  return list.find((p) => existsSync(p)) ?? null;
}

/** Filter-graph quoting for a path or value inside a filter option. */
const q = (s) => `'${String(s).replace(/\\/g, "/").replace(/'/g, "'\\''").replace(/:/g, "\\:")}'`;

class Text {
  constructor(dir, font, bold) {
    this.dir = dir;
    this.font = font;
    this.bold = bold;
    this.n = 0;
  }
  /** A drawtext filter reading its text from a file (no escaping of the text itself). */
  draw(text, { x, y, size, color = "white", bold = false, box = null }) {
    if (!this.font) return null;
    const f = `t${this.n++}.txt`;
    writeFileSync(join(this.dir, f), String(text));
    const font = bold && this.bold ? this.bold : this.font;
    return `drawtext=fontfile=${q(font)}:textfile=${f}:expansion=none:x=${x}:y=${y}:fontsize=${size}:fontcolor=${color}${box ? `:box=1:boxcolor=${box}:boxborderw=4` : ""}`;
  }
}

function ffmpegRun(args, cwd) {
  const r = spawnSync(FFMPEG, ["-hide_banner", "-loglevel", "error", "-y", ...args], { cwd, encoding: "utf8", maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${String(r.stderr).trim().split("\n").slice(-4).join(" / ")}`);
}

const PW = 1000; /* plot width, shared by every panel */
const SPEC_H = 360;
const WAVE_H = 170;
const ENV_H = 150;

/** The dB level panel, drawn here as raw RGB: envelope, grid, marks. */
function envelopePanel(env, W, X0, H) {
  const top = 12;
  const PH = H - 24;
  const img = Buffer.alloc(W * H * 3);
  const px = (x, y, [r, g, b]) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 3;
    img[i] = r;
    img[i + 1] = g;
    img[i + 2] = b;
  };
  const dbToY = (db) => top + Math.round((Math.min(0, Math.max(-60, db)) / -60) * (PH - 1));
  /* Grid every 10 dB, brighter at 0, -20, -40, -60. */
  for (let db = 0; db >= -60; db -= 10) {
    const y = dbToY(db);
    const c = db % 20 === 0 ? [58, 62, 70] : [30, 33, 38];
    for (let x = X0; x < X0 + PW; x++) px(x, y, c);
  }
  /* The envelope: the loudest sample per column, filled. */
  const { absMax, n, onset, t90, peakIdx, tailEnd, peak } = env;
  for (let c = 0; c < PW; c++) {
    const a = Math.floor((c / PW) * n);
    const b = Math.max(a + 1, Math.floor(((c + 1) / PW) * n));
    let m = 0;
    for (let i = a; i < Math.min(n, b); i++) m = Math.max(m, absMax[i]);
    const y = dbToY(dbOf(m));
    const yb = dbToY(-60);
    for (let yy = y; yy <= yb; yy++) px(X0 + c, yy, yy === y ? [140, 210, 255] : [38, 92, 140]);
  }
  /* -1 dBFS ceiling (orange, dashed) and -40 dB re peak (red, dashed): the tail's threshold. */
  const dashed = (db, col) => {
    const y = dbToY(db);
    for (let x = X0; x < X0 + PW; x++) if (Math.floor((x - X0) / 6) % 2 === 0) px(x, y, col);
  };
  dashed(-1, [255, 160, 60]);
  dashed(dbOf(peak) - 40, [235, 80, 80]);
  /* Marks: onset (green), 90% of peak (yellow), peak (white), tail end (red). */
  const vline = (i, col) => {
    const x = X0 + Math.round((i / n) * PW);
    for (let y = top; y < top + PH; y++) {
      px(x, y, col);
      px(x + 1, y, col);
    }
  };
  vline(onset, [90, 220, 120]);
  vline(t90, [250, 220, 70]);
  vline(peakIdx, [240, 240, 240]);
  vline(tailEnd, [235, 80, 80]);
  return { img, dbToY };
}

function renderPng(file, r, outPng, o, tmp, fonts) {
  const sr = r.sampleRate;
  /* showspectrumpic's legend margin: (log10(rate) + 1) * 25 px each side, 64 px top and bottom. */
  const X0 = Math.floor((Math.log10(sr) + 1) * 25);
  const W = PW + 2 * X0;
  const T = new Text(tmp, fonts.regular, fonts.bold);
  const e = r._env;
  const xOf = (i) => X0 + Math.round((i / e.n) * PW);

  /* Header. */
  const HEAD_H = 150;
  const verdictColor = r.verdict.pass ? "0x6ee08a" : "0xffb454";
  const chan = r.channels === 1 ? "mono" : r.channels === 2 ? "stereo" : `${r.channels} ch`;
  const l1 = `${r.name}`;
  const l1b = `${r.kind}`;
  const l2 = `${r.durationS.toFixed(2)} s file, audible ${(r.audibleMs / 1000).toFixed(2)} s · ${(sr / 1000).toFixed(1)} kHz ${chan} ${r.codec} · I ${fmt(r.integratedLufs)} LUFS · M max ${fmt(r.momentaryMaxLufs)} · S max ${fmt(r.shortTermMaxLufs)} · LRA ${r.lraLu == null ? "n/a" : fmt(r.lraLu) + " LU"} · true peak ${fmt(r.truePeakDbtp)} dBTP`;
  const ft = r.firstTransient;
  const l3 = `lead-in ${r.leadInMs} ms · attack ${fmt(r.attackMs)} ms${r.firstHitAttackMs < r.attackMs - 1 ? ` (first hit ${fmt(r.firstHitAttackMs)})` : ""} · tail ${r.tailMs} ms · centroid ${r.centroidHz} Hz (${brightness(r.centroidHz)}) · first note ${ft.note ?? "n/a"} ${ft.hz ?? ""} Hz${ft.tonal ? "" : " (noisy)"} · notes ${notesText(r.events, 12)}`;
  /* Fit a line to the header's width (DejaVu Sans at 16 px is about 8.7 px a character). */
  const fit = (t, size) => {
    const max = Math.floor((W - 40) / (size * 0.54));
    return t.length > max ? t.slice(0, max - 1) + "…" : t;
  };
  const head = [
    T.draw(l1, { x: 20, y: 14, size: 30, bold: true }),
    T.draw(l1b, { x: `w-tw-20`, y: 20, size: 20, color: "0x9aa3ad" }),
    T.draw(fit(l2, 16), { x: 20, y: 60, size: 16, color: "0xd8dde3" }),
    T.draw(fit(l3, 16), { x: 20, y: 86, size: 16, color: "0xd8dde3" }),
    T.draw(fit(r.verdict.line, 19), { x: 20, y: 114, size: 18, bold: true, color: verdictColor }),
  ].filter(Boolean);

  /* Waveform panel with marks. */
  const WAVE_PH = WAVE_H + 20;
  const marks = [
    [e.onset, "0x5adc78"],
    [e.t90, "0xfadc46"],
    [e.peakIdx, "0xf0f0f0"],
    [e.tailEnd, "0xeb5050"],
  ]
    .map(([i, c]) => `drawbox=x=${xOf(i)}:y=10:w=2:h=${WAVE_H}:color=${c}@0.85:t=fill`)
    .join(",");
  const waveLabels = [
    T.draw("waveform", { x: 14, y: 14, size: 15, color: "0x9aa3ad" }),
    T.draw("linear, ±1 = full scale", { x: 14, y: 34, size: 12, color: "0x6c7680" }),
    T.draw("onset", { x: Math.min(W - 60, xOf(e.onset) + 4), y: 12, size: 12, color: "0x5adc78" }),
    T.draw("90%", { x: Math.min(W - 60, xOf(e.t90) + 4), y: 28, size: 12, color: "0xfadc46" }),
    T.draw("peak", { x: Math.min(W - 60, xOf(e.peakIdx) + 4), y: 44, size: 12, color: "0xf0f0f0" }),
    T.draw("tail end", { x: Math.min(W - 70, xOf(e.tailEnd) + 4), y: 12, size: 12, color: "0xeb5050" }),
  ].filter(Boolean);

  /* dB envelope panel (raw RGB in). */
  const { img, dbToY } = envelopePanel(e, W, X0, ENV_H);
  const envRaw = join(tmp, "env.rgb");
  writeFileSync(envRaw, img);
  const envLabels = [
    T.draw("level, dBFS", { x: 14, y: 14, size: 15, color: "0x9aa3ad" }),
    T.draw("peak per pixel", { x: 14, y: 34, size: 12, color: "0x6c7680" }),
    ...[0, -20, -40, -60].map((db) => T.draw(`${db}`, { x: X0 - 34, y: dbToY(db) - 7, size: 12, color: "0x8a939c" })),
    T.draw("-1 dBFS", { x: X0 + PW + 6, y: dbToY(-1) - 7, size: 12, color: "0xffa03c" }),
    T.draw("-40 re peak", { x: X0 + PW + 6, y: dbToY(dbOf(e.peak) - 40) - 7, size: 12, color: "0xeb5050" }),
  ].filter(Boolean);

  /* The notes strip: every onset's note name at its time, in up to three rows so none overlap. */
  const NOTE_H = 70;
  const rowEnd = [-1, -1, -1];
  const noteDraws = [
    T.draw("onsets", { x: 14, y: 8, size: 15, color: "0x9aa3ad" }),
    T.draw("new note at each", { x: 14, y: 28, size: 12, color: "0x6c7680" }),
  ];
  let dropped = 0;
  for (const ev of r.events) {
    const x = X0 + Math.round(((ev.ms / 1000) * sr * PW) / e.n);
    const label = ev.type === "tone" ? ev.note : "noise";
    const wpx = label.length * 9 + 8;
    const row = rowEnd.findIndex((end) => x > end);
    noteDraws.push(`drawbox=x=${x}:y=${NOTE_H - 10}:w=2:h=10:color=${ev.type === "tone" ? "0xe6e6e6" : "0x7a828a"}@0.9:t=fill`);
    if (row < 0) {
      dropped++;
      continue;
    }
    rowEnd[row] = x + wpx;
    noteDraws.push(T.draw(label, { x: x - 2, y: 6 + row * 18, size: 14, bold: ev.type === "tone", color: ev.type === "tone" ? "white" : "0x8a939c" }));
  }
  if (dropped) noteDraws.push(T.draw(`+${dropped} more in report.json`, { x: X0 + PW + 6, y: 8, size: 12, color: "0x8a939c" }));
  const fc = [
    `color=c=0x16181d:s=${W}x${HEAD_H}:r=1:d=1${head.length ? "," + head.join(",") : ""}[head]`,
    `color=c=black:s=${W}x${NOTE_H}:r=1:d=1,${noteDraws.filter(Boolean).join(",")},format=rgb24[notes]`,
    `[0:a]asplit=2[a1][a2]`,
    `[a1]showwavespic=s=${PW}x${WAVE_H}:colors=0x6cc6ff|0x3d8fd6:scale=lin:split_channels=0[wv]`,
    `color=c=black:s=${W}x${WAVE_PH}:r=1:d=1[wbg]`,
    `[wbg][wv]overlay=x=${X0}:y=10:format=auto,${marks}${waveLabels.length ? "," + waveLabels.join(",") : ""},format=rgb24[wave]`,
    `[1:v]format=rgb24${envLabels.length ? "," + envLabels.join(",") : ""}[env]`,
    `[a2]showspectrumpic=s=${PW}x${SPEC_H}:legend=1:fscale=log:drange=100:color=intensity,format=rgb24[spec]`,
    `[head][wave][env][notes][spec]vstack=inputs=5,format=rgb24[out]`,
  ].join(";");
  ffmpegRun(
    ["-i", file, "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${W}x${ENV_H}`, "-i", envRaw, "-filter_complex", fc, "-map", "[out]", "-frames:v", "1", "-update", "1", outPng],
    tmp
  );
}

const TILE_W = 600;
const TILE_HEAD = 80;
const TILE_WAVE = 80;
const TILE_SPEC = 150;

/** A contact-sheet tile. `spanS` is the time across the tile (every tile shares it), `gridS` the grid's spacing. */
function renderTile(file, r, outPng, tmp, fonts, spanS, gridS) {
  const T = new Text(tmp, fonts.regular, fonts.bold);
  const verdictColor = r.verdict.pass ? "0x6ee08a" : "0xffb454";
  const mark = r.verdict.pass ? "PASS" : "FAIL";
  const short = r.verdict.pass
    ? ""
    : r.verdict.failures
        .map((f) => (/quiet/.test(f) ? "quiet" : /loud/.test(f) ? "loud" : /true peak/.test(f) ? "peak" : /clips/.test(f) ? "clips" : /attack/.test(f) ? "slow attack" : /long/.test(f) ? "long" : f))
        .join(", ");
  const ft = r.firstTransient ?? {};
  const l2 = `${(r.audibleMs / 1000).toFixed(2)} s · M ${fmt(r.momentaryMaxLufs)} · I ${fmt(r.integratedLufs)} · TP ${fmt(r.truePeakDbtp)} · atk ${fmt(r.attackMs)} ms · ${r.centroidHz} Hz ${brightness(r.centroidHz)} · ${ft.note ?? "-"}`;
  const l3 = `notes: ${notesText(r.events, 14)}`;
  const head = [
    T.draw(r.name, { x: 10, y: 8, size: 20, bold: true }),
    T.draw(`${mark}${short ? ": " + short : ""}`, { x: "w-tw-10", y: 10, size: 16, bold: true, color: verdictColor }),
    T.draw(l2.length > 74 ? l2.slice(0, 73) + "…" : l2, { x: 10, y: 38, size: 14, color: "0xc8ced5" }),
    T.draw(l3.length > 80 ? l3.slice(0, 79) + "…" : l3, { x: 10, y: 58, size: 13, color: "0x9aa3ad" }),
  ].filter(Boolean);
  const gridPx = Math.max(4, Math.round((gridS / spanS) * TILE_W));
  const grid = `drawgrid=w=${gridPx}:h=10000:t=1:color=white@0.16`;
  const pad = `apad=whole_dur=${spanS.toFixed(3)},atrim=0:${spanS.toFixed(3)}`;
  const fc = [
    `color=c=0x16181d:s=${TILE_W}x${TILE_HEAD}:r=1:d=1${head.length ? "," + head.join(",") : ""}[head]`,
    `[0:a]${pad},asplit=2[a1][a2]`,
    `[a1]showwavespic=s=${TILE_W}x${TILE_WAVE}:colors=0x6cc6ff|0x3d8fd6:scale=sqrt[wv]`,
    `color=c=black:s=${TILE_W}x${TILE_WAVE}:r=1:d=1[wbg]`,
    `[wbg][wv]overlay=format=auto,${grid},format=rgb24[wave]`,
    `[a2]showspectrumpic=s=${TILE_W}x${TILE_SPEC}:legend=0:fscale=log:drange=100:color=intensity,${grid},format=rgb24[spec]`,
    `[head][wave][spec]vstack=inputs=3,format=rgb24[out]`,
  ].join(";");
  ffmpegRun(["-i", file, "-filter_complex", fc, "-map", "[out]", "-frames:v", "1", "-update", "1", outPng], tmp);
}

function renderSheet(tiles, outPng, cols, title, legendText, tmp, fonts) {
  const dir = join(tmp, "tiles");
  mkdirSync(dir, { recursive: true });
  const rows = Math.ceil(tiles.length / cols);
  const H = TILE_HEAD + TILE_WAVE + TILE_SPEC;
  /* Pad the run out to a full grid with blank tiles. */
  const all = [...tiles];
  ffmpegRun(["-f", "lavfi", "-i", `color=c=0x0b0c0e:s=${TILE_W}x${H}:d=1:r=1`, "-frames:v", "1", "-update", "1", join(dir, "blank.png")], dir);
  while (all.length < rows * cols) all.push(join(dir, "blank.png"));
  /* One input per tile, stacked with xstack on a computed layout. */
  const pad = 10;
  const layout = all.map((_, i) => `${(i % cols) * (TILE_W + pad)}_${Math.floor(i / cols) * (H + pad)}`).join("|");
  const T = new Text(tmp, fonts.regular, fonts.bold);
  const titleText = T.draw(title, { x: 16, y: 16, size: 24, bold: true });
  /* The legend wraps to the sheet's width (about 7.6 px a character at 14 px). */
  const sheetW = cols * (TILE_W + pad) + pad;
  const perLine = Math.max(40, Math.floor((sheetW - 32) / 7.6));
  const words = legendText.split(" ");
  const lines = [""];
  for (const wd of words) {
    if ((lines[lines.length - 1] + " " + wd).length > perLine) lines.push(wd);
    else lines[lines.length - 1] += (lines[lines.length - 1] ? " " : "") + wd;
  }
  const legend = lines.map((ln, i) => T.draw(ln, { x: 16, y: 50 + i * 19, size: 14, color: "0x9aa3ad" })).filter(Boolean).join(",");
  const top = 60 + lines.length * 19;
  const inputs = all.flatMap((p) => ["-i", p]);
  const fc =
    `${all.map((_, i) => `[${i}:v]`).join("")}xstack=inputs=${all.length}:layout=${layout}:fill=0x0b0c0e,` +
    `pad=iw+2*${pad}:ih+${top}+${pad}:${pad}:${top}:color=0x0b0c0e${titleText ? "," + titleText : ""}${legend ? "," + legend : ""},format=rgb24[out]`;
  if (all.length === 1) {
    ffmpegRun(["-i", all[0], "-filter_complex", `[0:v]pad=iw+2*${pad}:ih+${top}+${pad}:${pad}:${top}:color=0x0b0c0e${titleText ? "," + titleText : ""}${legend ? "," + legend : ""},format=rgb24[out]`, "-map", "[out]", "-frames:v", "1", "-update", "1", outPng], tmp);
  } else {
    ffmpegRun([...inputs, "-filter_complex", fc, "-map", "[out]", "-frames:v", "1", "-update", "1", outPng], tmp);
  }
}

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */

function main() {
  const o = parseArgs(process.argv.slice(2));
  for (const bin of [FFMPEG, FFPROBE]) {
    const r = spawnSync(bin, ["-version"], { encoding: "utf8" });
    if (r.status !== 0) die(`${bin} not found; install ffmpeg (it brings ffprobe)`);
  }
  const files = collect(o.inputs, o.recursive);
  if (!files.length) die("no audio files found");
  const out = resolve(o.out);
  mkdirSync(out, { recursive: true });
  const fonts = { regular: findFont(o.font, false), bold: findFont(o.font, true) };
  if ((o.png || o.sheet) && !fonts.regular) process.stderr.write("sound-listen: no font found, PNGs will have no labels (pass --font)\n");

  /* Unique PNG names, even for two files with one basename. */
  const seen = new Map();
  const results = [];
  const tiles = [];
  const work = mkdtempSync(join(tmpdir(), "sound-listen-"));
  try {
    for (const [idx, file] of files.entries()) {
      const name = basename(file, extname(file));
      const count = seen.get(name) ?? 0;
      seen.set(name, count + 1);
      const pngName = count ? `${name}-${count + 1}` : name;
      let row;
      try {
        const p = probe(file);
        const pcm = decode(file, p.channels);
        const durationS = pcm.length / p.channels / p.sampleRate;
        const a = analyse(pcm, p.sampleRate, p.channels);
        const l = loudness(file, durationS);
        row = {
          file,
          name,
          kind: null,
          durationS: Math.round(durationS * 1000) / 1000,
          sampleRate: p.sampleRate,
          channels: p.channels,
          codec: p.codec,
          bitDepth: p.bitDepth,
          bitRate: p.bitRate,
          bytes: p.bytes,
          ...l,
          ...a,
        };
        row.clips = !row.silent && (row.clippedSamples > 0 || (row.truePeakDbtp != null && row.truePeakDbtp > 0));
        row.kind = kindOf(name, row, o);
        row.verdict = judge(row, o);
        row.describe = describe(row, o);
        if (!row.silent && o.png) {
          const tmp = join(work, `f${idx}`);
          mkdirSync(tmp, { recursive: true });
          const png = join(out, `${pngName}.png`);
          try {
            renderPng(file, row, png, o, tmp, fonts);
            row.png = png;
          } catch (err) {
            row.pngError = String(err.message ?? err);
          }
        }
      } catch (err) {
        row = { file, name, error: String(err.message ?? err), verdict: { pass: false, line: `ERROR: ${String(err.message ?? err)}`, failures: ["error"], notes: [] } };
      }
      delete row._env;
      results.push(row);
      if (!o.json) process.stderr.write(`  ${name}\n`);
    }

    /* Tiles share one time scale, the longest file's, so lengths compare at a glance. */
    const drawable = results.filter((r) => !r.error && !r.silent);
    const spanS = Math.max(0.1, ...drawable.map((r) => r.durationS));
    const gridS = spanS <= 1.5 ? 0.1 : spanS <= 6 ? 0.5 : spanS <= 30 ? 1 : 10;
    if (o.sheet) {
      for (const [idx, row] of drawable.entries()) {
        const tmp = join(work, `t${idx}`);
        mkdirSync(tmp, { recursive: true });
        const tile = join(tmp, "tile.png");
        try {
          renderTile(row.file, row, tile, tmp, fonts, spanS, gridS);
          tiles.push(tile);
        } catch (err) {
          row.tileError = String(err.message ?? err);
        }
      }
    }
    let sheet = null;
    if (o.sheet && tiles.length) {
      sheet = join(out, "contact-sheet.png");
      const src = o.inputs.map((p) => basename(resolve(p))).join(", ");
      const title = `${tiles.length} sound${tiles.length === 1 ? "" : "s"} from ${src.length > 48 ? src.slice(0, 47) + "…" : src}  ·  ${results.filter((r) => r.verdict?.pass).length} pass`;
      const legendText = `every tile spans ${spanS.toFixed(2)} s (the longest file), grid every ${gridS} s  ·  verdict: ${o.loudness} loudness ${o.lufs.join("..")} LUFS, true peak under ${o.peak} dBTP, taps attack under ${o.attack} ms, celebrations under ${o.maxLength} s  ·  header: audible length · momentary max · integrated · true peak · attack · centroid · first note; waveform (sqrt scale); spectrogram (log frequency, 20 Hz to half the sample rate, 100 dB range)`;
      try {
        renderSheet(tiles, sheet, Math.min(o.cols, tiles.length), title, legendText, work, fonts);
      } catch (err) {
        process.stderr.write(`sound-listen: contact sheet failed: ${err.message}\n`);
        sheet = null;
      }
    }

    const report = {
      tool: "sound-listen",
      version: VERSION,
      generated: new Date().toISOString(),
      targets: {
        loudnessMetric: o.loudness,
        lufs: o.lufs,
        truePeakUnderDbtp: o.peak,
        tapAttackUnderMs: o.attack,
        celebrationUnderS: o.maxLength,
      },
      definitions: {
        attackMs: "onset (first sample at -40 dB re peak) to the first sample at 90% of the file's peak",
        firstHitAttackMs: "onset to 90% of the loudest point in the first 60 ms after it",
        tailMs: "peak to the last millisecond at or over -40 dB re peak",
        audibleMs: "onset to that tail end; the length judged for celebrations",
        momentaryMaxLufs: "loudest 400 ms window (EBU R128 M)",
        shortTermMaxLufs: "loudest 3 s window (EBU R128 S); a sound shorter than 3 s reads low by 10*log10(3/length)",
        centroidHz: "power-weighted mean frequency over the audible part",
        flatness: "spectral flatness 150 Hz-12 kHz, energy-weighted: 0 pure tone, 1 white noise",
        firstTransient: "strongest FFT peak (60 Hz-10 kHz) of the first ~93 ms after the onset, Hann, zero-padded to 65536",
        events: "onsets from positive spectral flux; each with the strongest new partial it brought (tone) or the centroid of the new energy (noise)",
        bands: "share of the audible part's energy per band, percent",
        lraLu: "EBU loudness range of the unpadded file; null under 3 s, where there are not enough 3 s windows to have a range",
      },
      contactSheet: sheet,
      summary: {
        files: results.length,
        pass: results.filter((r) => r.verdict?.pass).length,
        fail: results.filter((r) => !r.verdict?.pass).length,
      },
      files: results,
    };
    writeFileSync(join(out, "report.json"), JSON.stringify(report, null, 2) + "\n");

    if (o.json) process.stdout.write(JSON.stringify(report, null, 2) + "\n");
    else printTable(results, o, out, sheet);
    if (o.strict && report.summary.fail) process.exit(1);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

function printTable(results, o, out, sheet) {
  const [, unit] = LMETRIC[o.loudness];
  const cols = [
    ["name", 18, (r) => r.name],
    ["kind", 11, (r) => r.kind ?? ""],
    ["len s", 6, (r) => (r.audibleMs != null ? (r.audibleMs / 1000).toFixed(2) : "")],
    ["I", 6, (r) => fmt(r.integratedLufs)],
    ["M max", 6, (r) => fmt(r.momentaryMaxLufs)],
    ["S max", 6, (r) => fmt(r.shortTermMaxLufs)],
    ["TP", 6, (r) => fmt(r.truePeakDbtp)],
    ["atk ms", 6, (r) => fmt(r.attackMs)],
    ["tail ms", 7, (r) => (r.tailMs != null ? String(r.tailMs) : "")],
    ["centroid", 9, (r) => (r.centroidHz != null ? `${r.centroidHz}` : "")],
    ["first", 6, (r) => r.firstTransient?.note ?? ""],
    ["ok", 4, (r) => (r.verdict?.pass ? "yes" : "NO")],
  ];
  const line = (cells) => cells.map(([w, v], i) => (i < 2 ? String(v).padEnd(w) : String(v).padStart(w))).join(" ");
  const lines = [];
  lines.push(line(cols.map(([h, w]) => [w, h])));
  for (const r of results) lines.push(line(cols.map(([, w, f]) => [w, f(r)])));
  lines.push("");
  for (const r of results) {
    lines.push(`${r.name}: ${r.verdict?.line ?? ""}`);
    if (r.describe) lines.push(`  sounds: ${r.describe}`);
    if (r.verdict?.notes?.length) lines.push(`  notes: ${r.verdict.notes.join("; ")}`);
  }
  lines.push("");
  lines.push(`loudness judged on ${o.loudness} (${unit}), target ${o.lufs.join("..")}; true peak under ${o.peak} dBTP; taps attack under ${o.attack} ms; celebrations under ${o.maxLength} s`);
  lines.push(`report: ${join(out, "report.json")}`);
  if (sheet) lines.push(`contact sheet: ${sheet}`);
  process.stdout.write(lines.join("\n") + "\n");
}

main();
