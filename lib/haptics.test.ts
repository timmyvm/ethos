import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* The plugin, as the app's bridge would answer it: every call counted.
   Stood in for the import (`resetHapticsForTests`' loader); the import
   itself is proved in a browser by scripts/check-haptics.mjs. */
const calls: string[] = [];
const Haptics = {
  impact: async (o: { style: string }) => void calls.push(`impact:${o.style}`),
  notification: async (o: { type: string }) => void calls.push(`notification:${o.type}`),
  selectionStart: async () => void calls.push("selectionStart"),
  selectionChanged: async () => void calls.push("selectionChanged"),
  selectionEnd: async () => void calls.push("selectionEnd"),
};
const load = async () => ({ Haptics });

/* EthosHapticsPlugin (lib/native-haptics.ts), as a binary that ships it would answer. */
const ethos: string[] = [];
let caps = { supportsHaptics: true, bundled: [] as string[], contract: 1 };
const EthosHaptics = {
  capabilities: async () => caps,
  preload: async (o: { names: string[] }) => (ethos.push(`preload:${o.names.join(",")}`), { ready: o.names, missing: [] }),
  play: async (o: { name: string; rank: number; delayMs?: number }) => void ethos.push(`play:${o.name}:${o.rank}${o.delayMs ? `+${o.delayMs}` : ""}`),
  stop: async () => void ethos.push("stop"),
};

import {
  GUARD_MS,
  HAPTIC_BUDGET,
  MOMENTS,
  MOMENT_NAMES,
  ahapFile,
  ahapPatterns,
  envFor,
  haptic,
  hapticAt,
  hapticEnv,
  hapticsHere,
  markGestureForTests,
  nativeLoadedForTests,
  onsetsOn,
  patternFindings,
  preloadHaptics,
  pulsesOf,
  renderingFor,
  renderingsOf,
  resetHapticsForTests,
  spanOf,
  stopHaptics,
  tapTickOffered,
  vibrateSpanOf,
  warmHaptics,
  type Moment,
} from "./haptics";
import { nativeHapticsStateForTests, resetNativeHapticsForTests, NATIVE_HAPTIC_OFFSET_MS, NATIVE_LOOKAHEAD_MS } from "./native-haptics";
import { SOUND_HITS } from "./sound-recipes";
import { resetAudioSessionForTests, setAudioSession } from "./audio-session";

/* Each sound's landing (plan 5.1): the score's own table, so a pattern moves when its sound does. */
const SOUND_LANDS: Record<string, number> = Object.fromEntries(Object.entries(SOUND_HITS).map(([id, h]) => [id, h.land]));
const landMs = (sound: string) => (sound in SOUND_LANDS ? Math.round(SOUND_LANDS[sound] * 1000) : undefined);

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1";
/* The app's own web view: an iPhone, no Safari token, no vibration. */
const IPHONE_APP = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const IPAD_APP = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36";
const DESKTOP = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36";

/** The moments the plan's score names (2D and C), each of which must exist. */
const NAMED: Moment[] = [
  "tap", "primary", "toggle", "select", "sheetOpen", "sheetSnap", "swipeLand", "recordStart", "recordStop",
  "countdownTick", "error", "warning", "longPress", "detent", "pactShake", "hop", "purchaseDone", "saved", "spin", "reelLand", "cutIn",
  "lineCross", "starLand", "threeStars", "coinsCredited", "comeback", "ding", "ringClose", "freezeEarned", "pactKept",
  "roundWon", "recordSet", "newBest", "lessonDone", "levelUp", "bossBeaten", "mastered",
  "streakDay", "streakBest", "streakMilestone", "streakCentury", "streakYear",
];
/** The 2D moments: each has a score and an AHAP file. */
const SCORED: Moment[] = NAMED.slice(NAMED.indexOf("lineCross"));

let now = 0;
let vibrated: (number | number[])[] = [];
let stored: Record<string, string> = {};

/** A device: its user agent, whether it vibrates, whether it is the app (and ships the plugin), Haptics on or off. */
function device({ ua = ANDROID, vibrates = true, app = false, ethosPlugin = false, haptics = true, session = "auto" } = {}) {
  resetHapticsForTests(() => now, load);
  resetNativeHapticsForTests(async () => ({ plugin: EthosHaptics }));
  calls.length = 0;
  ethos.length = 0;
  vibrated = [];
  stored = { "ethos.prefs": JSON.stringify({ haptics }) };
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => stored[k] ?? null,
    setItem: (k: string, v: string) => void (stored[k] = v),
    removeItem: (k: string) => void delete stored[k],
  });
  vi.stubGlobal("navigator", {
    userAgent: ua,
    audioSession: { type: session },
    ...(vibrates ? { vibrate: (p: number | number[]) => (vibrated.push(p), true) } : {}),
  });
  // The shell's bridge, on the window lib/native.ts reads (#570), and its plugin list.
  const bridge = { isNativePlatform: () => true, PluginHeaders: [{ name: "Haptics" }, ...(ethosPlugin ? [{ name: "EthosHaptics" }] : [])] };
  vi.stubGlobal("window", app ? { Capacitor: bridge } : undefined);
  vi.stubGlobal("Capacitor", app ? bridge : undefined);
}

/** Let the plugins' imports and their promised calls land. */
const settle = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

/** The app with its plugins already loaded, as it is after the first answer of `hapticEnv` on a real phone. */
async function warmApp(opts: { ua?: string; haptics?: boolean; ethosPlugin?: boolean; session?: string } = {}) {
  device({ ua: opts.ua ?? IPHONE_APP, vibrates: false, app: true, haptics: opts.haptics ?? true, ethosPlugin: opts.ethosPlugin ?? false, session: opts.session ?? "auto" });
  hapticEnv();
  await nativeLoadedForTests();
  await settle();
}

beforeEach(() => {
  now = 10_000;
  caps = { supportsHaptics: true, bundled: ahapPatterns().map((p) => p.name), contract: 1 };
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  resetHapticsForTests();
  resetNativeHapticsForTests();
  resetAudioSessionForTests();
});

describe("the vocabulary (#571, plan 2D)", () => {
  it("names every moment the plan's score asks for", () => {
    for (const m of NAMED) expect(MOMENT_NAMES, m).toContain(m);
  });

  it("a loss has no moment: the near miss and the starless settle's glance mapping are gone, and coinsPaid is threeStars", () => {
    for (const gone of ["nearMiss", "coinsPaid"]) expect(MOMENT_NAMES as string[], gone).not.toContain(gone);
  });

  it("a moment out of the plan stays only while the call site it names still asks for it", () => {
    const left = MOMENT_NAMES.filter((m) => "removed" in MOMENTS[m]);
    expect(left.sort()).toEqual([]);
    for (const m of left) {
      const file = (MOMENTS[m] as unknown as { removed: string }).removed.split(" ")[0];
      // When this fails, the call site has moved on: delete the moment, its rows in the tables and this name.
      expect(readFileSync(file, "utf8"), `${m} in ${file}`).toContain(`"${m}"`);
    }
  });

  it("gives every moment all its renderings, each one playable", () => {
    for (const name of MOMENT_NAMES) {
      for (const { r } of renderingsOf(name)) {
        expect(r.native.length, `${name} native`).toBeGreaterThan(0);
        for (const s of r.native) {
          expect(s.at, `${name} at`).toBeGreaterThanOrEqual(0);
          const kind = "impact" in s ? s.impact : "notification" in s ? s.notification : "selection" in s ? "selection" : null;
          expect(["light", "medium", "heavy", "success", "warning", "error", "selection"], name).toContain(kind);
        }
        // A pattern is on, off, on: odd, every pulse on, a leading 0 only as a silent lead-in.
        const pattern = typeof r.vibrate === "number" ? [r.vibrate] : [...r.vibrate];
        expect(pattern.length % 2, `${name} vibrate`).toBe(1);
        expect(pattern.every((ms, i) => (i === 0 ? ms >= 0 : ms > 0) && ms <= 300), `${name} vibrate`).toBe(true);
        expect(pulsesOf(r).every(([, ms]) => ms <= 120), `${name} pulse`).toBe(true);
      }
      const def = MOMENTS[name];
      expect(["tick", "none"], `${name} safari`).toContain(def.safari);
      expect([0, 1, 2]).toContain(def.rank);
      expect(def.where.length, `${name} where`).toBeGreaterThan(8);
    }
  });

  it("every pattern keeps the budget and the plugin's limits, and lands with its sound", () => {
    const found = MOMENT_NAMES.flatMap((m) => renderingsOf(m).flatMap(({ step }) => patternFindings(m, step, landMs)));
    expect(found).toEqual([]);
  });

  it("every app landing sits on SOUND_HITS' land, inside the landing's attack (0 to 18 ms after it)", () => {
    const seen: string[] = [];
    for (const m of SCORED) {
      for (const { step, r } of renderingsOf(m)) {
        if (!r.sound) continue;
        const land = landMs(r.sound)!;
        const t = r.score!.transients.find((x) => x.land)!;
        expect(t.at - land, `${m} ${step ?? ""}`).toBeGreaterThanOrEqual(0);
        expect(t.at - land, `${m} ${step ?? ""}`).toBeLessThanOrEqual(HAPTIC_BUDGET.attackMs);
        seen.push(r.sound);
      }
    }
    // Every glance and streak sound but the count's tick is felt.
    expect(new Set(seen)).toEqual(new Set(Object.keys(SOUND_LANDS).filter((s) => s !== "tick")));
  });

  it("the 23 patterns each have their AHAP file, named for the moment (a step numbered from 1), and the guard span is first to last", () => {
    const patterns = ahapPatterns();
    expect(patterns).toHaveLength(23);
    expect(new Set(patterns.map((p) => p.file)).size).toBe(23);
    expect(patterns.map((p) => p.moment).filter((m, i, a) => a.indexOf(m) === i).sort()).toEqual([...SCORED].sort());
    expect(renderingFor("starLand", 2).ahap).toEqual({ file: "star-land-3.ahap", guardSpanMs: 86 });
    expect(renderingFor("streakMilestone").ahap).toEqual({ file: "streak-milestone.ahap", guardSpanMs: 590 });
    expect(ahapFile("bossBeaten")).toBe("boss-beaten.ahap");
    for (const p of patterns) expect(p.file).toMatch(/^[a-z0-9-]{1,40}\.ahap$/);
  });

  it("every AHAP file ships in public/haptics and native/www/haptics, byte for byte, listed in its manifest with its sha256 (WP4)", () => {
    const manifest = JSON.parse(readFileSync("public/haptics/manifest.json", "utf8")) as {
      contract: number;
      patterns: { name: string; file: string; bytes: number; sha256: string }[];
    };
    expect(manifest.contract).toBe(1);
    expect(manifest.patterns.map((p) => p.file).sort()).toEqual(ahapPatterns().map((p) => p.file).sort());
    for (const p of ahapPatterns()) {
      const site = readFileSync(`public/haptics/${p.file}`);
      expect(readFileSync(`native/www/haptics/${p.file}`).equals(site), `native/www/haptics/${p.file}`).toBe(true);
      const row = manifest.patterns.find((r) => r.file === p.file)!;
      expect(row.name, p.file).toBe(p.name);
      expect(row.bytes, p.file).toBe(site.length);
      expect(row.sha256, p.file).toBe(createHash("sha256").update(site).digest("hex"));
    }
    expect(readFileSync("native/www/haptics/manifest.json").equals(readFileSync("public/haptics/manifest.json"))).toBe(true);
    for (const dir of ["public/haptics", "native/www/haptics"]) {
      const shipped = readdirSync(dir).filter((f) => f.endsWith(".ahap")).sort();
      expect(shipped, dir).toEqual(ahapPatterns().map((p) => p.file).sort());
    }
  });

  it("every AHAP file says what the score says, to the ms and the hundredth: edit lib/haptics.ts, then run scripts/haptics (WP4)", () => {
    type Ev = { Event: { Time: number; EventType: string; EventDuration?: number; EventParameters: { ParameterID: string; ParameterValue: number }[] } };
    for (const p of ahapPatterns()) {
      const doc = JSON.parse(readFileSync(`public/haptics/${p.file}`, "utf8")) as { Version: number; Pattern: Ev[] };
      expect(doc.Version, p.file).toBe(1);
      const param = (e: Ev, id: string) => e.Event.EventParameters.find((x) => x.ParameterID === id)?.ParameterValue;
      const got = doc.Pattern.map((e) => ({
        kind: e.Event.EventType,
        at: Math.round(e.Event.Time * 1000),
        ...(e.Event.EventDuration !== undefined ? { ms: Math.round(e.Event.EventDuration * 1000) } : {}),
        i: param(e, "HapticIntensity"),
        s: param(e, "HapticSharpness"),
      }));
      const want = [
        ...p.score.transients.map((t) => ({ kind: "HapticTransient", at: t.at, i: t.i, s: t.s })),
        ...(p.score.continuous ? [{ kind: "HapticContinuous", at: p.score.continuous.at, ms: p.score.continuous.ms, i: p.score.continuous.i, s: p.score.continuous.s }] : []),
      ];
      const order = (a: { at: number; kind: string }, b: { at: number; kind: string }) => a.at - b.at || a.kind.localeCompare(b.kind);
      expect(got.sort(order), p.file).toEqual(want.sort(order));
    }
  });
  it("Android: pulse starts at least 50 ms apart, and every pulse at least 20 ms, a tap's echo included (felt on a cheap ERM motor)", () => {
    for (const name of MOMENT_NAMES) {
      for (const { r } of renderingsOf(name)) {
        const pulses = pulsesOf(r);
        for (let i = 1; i < pulses.length; i++) expect(pulses[i][0] - pulses[i - 1][0], name).toBeGreaterThanOrEqual(50);
        for (const [, ms] of pulses) expect(ms, name).toBeGreaterThanOrEqual(20);
      }
    }
  });

  it("haptics you feel (TestFlight, 14 Dec): no light impact and no selection tick anywhere; a tap medium at least, the filled tap heavy, every call of a win heavy or a success", () => {
    const kind = (s: (typeof MOMENTS)[Moment]["native"][number]) => ("impact" in s ? s.impact : "notification" in s ? s.notification : "selection");
    for (const name of MOMENT_NAMES) {
      for (const { step, r } of renderingsOf(name)) {
        for (const s of r.native) {
          expect(["light", "selection"], `${name} ${step ?? ""}`).not.toContain(kind(s));
          if (r.score) expect(["heavy", "success"], `${name} ${step ?? ""} at ${s.at}`).toContain(kind(s));
        }
      }
    }
    for (const m of ["primary", "recordStart", "longPress"] as const) expect(renderingFor(m).native, m).toEqual([{ at: 0, impact: "heavy" }]);
    expect(renderingFor("recordStop").native[0]).toEqual({ at: 0, impact: "heavy" });
    for (const m of ["tap", "select", "toggle", "sheetOpen", "sheetSnap", "swipeLand", "detent", "countdownTick", "reelLand", "spin"] as const) {
      expect(renderingFor(m).native, m).toEqual([{ at: 0, impact: "medium" }]);
    }
  });

  it("every app transient at 0.5 or more, every big and huge landing at full intensity", () => {
    for (const m of SCORED) {
      for (const { step, r } of renderingsOf(m)) {
        for (const t of r.score!.transients) expect(t.i, `${m} ${step ?? ""} at ${t.at}`).toBeGreaterThanOrEqual(0.5);
        const landing = r.score!.transients.find((t) => t.land)!;
        if (r.size === "big" || r.size === "huge") expect(landing.i, `${m} ${step ?? ""}`).toBe(1);
        else expect(landing.i, `${m} ${step ?? ""}`).toBeLessThan(1);
      }
    }
    expect(HAPTIC_BUDGET.minIntensity).toBe(0.5);
    expect(HAPTIC_BUDGET.androidPulseMs).toBe(20);
  });

  it("paying and saving are confirmations: never heavier than the first star, in any rendering", () => {
    const star = renderingFor("starLand", 0);
    const weight = { light: 1, selection: 0, medium: 2, heavy: 3, success: 3, warning: 3, error: 3 } as const;
    const heaviest = (r: ReturnType<typeof renderingFor>) =>
      Math.max(...r.native.map((s) => weight["impact" in s ? s.impact : "notification" in s ? s.notification : "selection"]));
    const longest = (r: ReturnType<typeof renderingFor>) => Math.max(...pulsesOf(r).map(([, ms]) => ms));
    for (const m of ["saved", "purchaseDone"] as const) {
      const r = renderingFor(m);
      expect(r.rank, m).toBe(0);
      expect(heaviest(r), m).toBeLessThanOrEqual(heaviest(star));
      expect(longest(r), m).toBeLessThanOrEqual(longest(star));
      expect(pulsesOf(r), m).toHaveLength(1);
      expect(r.score, m).toBeUndefined();
    }
  });

  it("no win is felt in Safari: every scored moment is silent there", () => {
    for (const m of SCORED) expect(MOMENTS[m].safari, m).toBe("none");
  });

  it("a sequence's own old app calls stand 80 ms apart, so a big moment is never a blur", () => {
    for (const name of MOMENT_NAMES) {
      const ats = MOMENTS[name].native.map((s) => s.at).sort((a, b) => a - b);
      for (let i = 1; i < ats.length; i++) expect(ats[i] - ats[i - 1], name).toBeGreaterThanOrEqual(80);
    }
  });

  it("Safari's tick is only for moments a TapTick carries, and every TapTick names a moment that ticks", () => {
    const walk = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? walk(`${dir}/${e.name}`) : /\.tsx$/.test(e.name) ? [`${dir}/${e.name}`] : []
      );
    const carried = new Set<string>(["tap"]);
    for (const f of [...walk("app"), ...walk("components")]) {
      for (const m of readFileSync(f, "utf8").matchAll(/<TapTick moment=(?:"(\w+)"|\{([^}]*)\})/g)) {
        if (m[1]) carried.add(m[1]);
        // An expression: the moments it can be are the strings after its ? and :.
        for (const g of (m[2] ?? "").matchAll(/[?:]\s*"(\w+)"/g)) carried.add(g[1]);
      }
    }
    for (const name of carried) expect(MOMENTS[name as Moment]?.safari, name).toBe("tick");
    for (const name of MOMENT_NAMES) if (MOMENTS[name].safari === "tick") expect(carried.has(name), name).toBe(true);
  });

  it("stars climb in the hand as their dings rise: .60, .80, 1; heavy, heavy, a double heavy; 25 to 45 ms, over the line's 20", () => {
    expect([0, 1, 2].map((k) => renderingFor("starLand", k).score!.transients[0].i)).toEqual([0.6, 0.8, 1]);
    expect(renderingFor("starLand", 0).native).toEqual([{ at: 6, impact: "heavy" }]);
    expect(renderingFor("starLand", 1).native).toEqual([{ at: 5, impact: "heavy" }]);
    expect(renderingFor("starLand", 2).native).toEqual([{ at: 10, impact: "heavy" }, { at: 96, impact: "heavy" }]);
    expect(renderingFor("starLand", 9).native).toEqual([{ at: 10, impact: "heavy" }, { at: 96, impact: "heavy" }]);
    expect([0, 1, 2].map((k) => renderingFor("starLand", k).vibrate)).toEqual([25, 35, [45, 51, 20]]);
    expect(renderingFor("lineCross").vibrate).toBe(20);
    expect(spanOf(renderingFor("levelUp"))).toBe(246);
  });

  it("the guard counts the pulses this phone plays: the score's in the plugin, the old app's calls, Android's pattern held to a long pulse's end", () => {
    const year = renderingFor("streakYear");
    expect(onsetsOn("plugin", year)).toEqual([66, 196, 326, 456, 536, 656]);
    expect(onsetsOn("native", year)).toEqual([66, 196, 326, 456, 536, 656]);
    // The year's 100 ms pulse at 536 is held to its end (636), less the guard.
    expect(onsetsOn("vibrate", year)).toEqual([66, 196, 326, 456, 536, 576, 656]);
    expect(vibrateSpanOf({ vibrate: [30, 50, 90] })).toBe(110);
    expect(vibrateSpanOf({ vibrate: [0, 48, 10] })).toBe(48);
  });

  it("the table in the module's head and in docs/haptics.md names every moment", () => {
    const head = readFileSync("lib/haptics.ts", "utf8");
    const doc = readFileSync("docs/haptics.md", "utf8");
    for (const name of MOMENT_NAMES) {
      expect(head, `lib/haptics.ts ${name}`).toMatch(new RegExp(`\\n \\* \\| ${name} +\\|`));
      expect(doc, `docs/haptics.md ${name}`).toMatch(new RegExp(`\\n\\| \`${name}\` +\\|`));
    }
  });
});

describe("where a moment plays", () => {
  it("routes the app to the Taptic Engine, Android to the Vibration API, Safari and a desktop to nothing", () => {
    expect(envFor({ ua: IPHONE_APP, vibrates: false, native: true })).toBe("native");
    expect(envFor({ ua: ANDROID, vibrates: true })).toBe("vibrate");
    expect(envFor({ ua: IPHONE, vibrates: false })).toBe("tick");
    expect(envFor({ ua: DESKTOP, vibrates: false })).toBe("none");
  });

  it("the app never draws Safari's switch: its web view is an iPhone with no vibration, and still not one", () => {
    expect(tapTickOffered({ ua: IPHONE_APP, vibrates: false, native: true })).toBe(false);
    expect(tapTickOffered({ ua: IPHONE, vibrates: false })).toBe(true);
  });

  it("an app binary without the plugin plays every moment as the old app's primitives, and the Vibration API is never asked", async () => {
    await warmApp();
    expect(nativeHapticsStateForTests()).toBe("absent");
    haptic("tap");
    await settle();
    expect(calls).toEqual(["impact:MEDIUM"]);
    now += 100;
    haptic("select");
    await settle();
    expect(calls).toEqual(["impact:MEDIUM", "impact:MEDIUM"]);
    expect(vibrated).toEqual([]);
    expect(ethos).toEqual([]);
  });

  it("the old app plays a big moment at the score's times: a level up is heavy, heavy, heavy, success on its bells and its glass", async () => {
    await warmApp();
    haptic("levelUp");
    const at = async (ms: number) => {
      await vi.advanceTimersByTimeAsync(ms);
      await settle();
    };
    await at(6);
    expect(calls).toEqual(["impact:HEAVY"]);
    await at(80);
    expect(calls).toEqual(["impact:HEAVY", "impact:HEAVY"]);
    await at(80);
    expect(calls).toEqual(["impact:HEAVY", "impact:HEAVY", "impact:HEAVY"]);
    await at(80);
    expect(calls).toEqual(["impact:HEAVY", "impact:HEAVY", "impact:HEAVY", "notification:SUCCESS"]);
  });

  it("a binary with the plugin plays a win's own pattern by name, and a tap still through @capacitor/haptics", async () => {
    await warmApp({ ethosPlugin: true });
    expect(nativeHapticsStateForTests()).toBe("ready");
    haptic("starLand", { step: 2 });
    now += 200;
    haptic("tap");
    await settle();
    expect(ethos).toEqual(["play:star-land-3:1"]);
    expect(calls).toEqual(["impact:MEDIUM"]);
  });

  it("a delayed moment is scheduled on the engine's clock, the calibration offset added", async () => {
    await warmApp({ ethosPlugin: true });
    haptic("newBest", { delayMs: NATIVE_LOOKAHEAD_MS });
    await settle();
    expect(ethos).toEqual([`play:new-best:2+${NATIVE_LOOKAHEAD_MS + NATIVE_HAPTIC_OFFSET_MS}`]);
  });

  it("hapticAt hands a plugin moment over early, to land on its frame; the old app's waits for its time", async () => {
    await warmApp({ ethosPlugin: true });
    hapticAt("streakDay", 300);
    await vi.advanceTimersByTimeAsync(300 - NATIVE_LOOKAHEAD_MS - 1);
    await settle();
    expect(ethos).toEqual([]);
    now += 300 - NATIVE_LOOKAHEAD_MS;
    await vi.advanceTimersByTimeAsync(1);
    await settle();
    expect(ethos).toEqual([`play:streak-day:2+${NATIVE_LOOKAHEAD_MS + NATIVE_HAPTIC_OFFSET_MS}`]);
    // A tap has no pattern: no lead.
    now += 2000;
    hapticAt("tap", 300);
    await vi.advanceTimersByTimeAsync(299);
    await settle();
    expect(calls).toEqual([]);
    now += 300;
    await vi.advanceTimersByTimeAsync(1);
    await settle();
    expect(calls).toEqual(["impact:MEDIUM"]);
  });

  it("an older binary without a pattern, or on another contract, or an iPad, falls back to the old app's primitives", async () => {
    caps = { ...caps, bundled: caps.bundled.filter((n) => n !== "ding") };
    await warmApp({ ethosPlugin: true });
    haptic("ding");
    await vi.advanceTimersByTimeAsync(10);
    await settle();
    expect(ethos).toEqual([]);
    expect(calls).toEqual(["impact:HEAVY"]);
    for (const c of [{ contract: 2 }, { supportsHaptics: false }]) {
      caps = { ...caps, ...c, bundled: ahapPatterns().map((p) => p.name) };
      await warmApp({ ethosPlugin: true });
      expect(nativeHapticsStateForTests(), JSON.stringify(c)).toBe("absent");
      haptic("pactKept");
      await vi.advanceTimersByTimeAsync(10);
      await settle();
      expect(ethos).toEqual([]);
      expect(calls).toEqual(["impact:HEAVY"]);
    }
  });

  it("warm, preload and stop reach the plugin in the app, and nothing anywhere else", async () => {
    await warmApp({ ethosPlugin: true });
    warmHaptics();
    preloadHaptics(["starLand", "levelUp", "tap"]);
    stopHaptics();
    await settle();
    expect(ethos).toEqual(["preload:", "preload:star-land-1,star-land-2,star-land-3,level-up", "stop"]);
    device();
    warmHaptics();
    preloadHaptics(["starLand"]);
    stopHaptics();
    await settle();
    expect(ethos).toEqual([]);
    expect(vibrated).toEqual([]);
  });

  it("Android plays the pattern", async () => {
    device();
    haptic("recordStop");
    now += 200;
    haptic("recordStart");
    now += 200;
    haptic("reelLand");
    now += 200;
    haptic("roundWon");
    await settle();
    expect(vibrated).toEqual([[30, 40, 20], 30, 20, [0, 6, 20, 80, 35]]);
    expect(calls).toEqual([]);
  });

  it("an iPhone's Safari and a desktop are asked for nothing: Safari's tick is drawn by TapTick, never asked for", async () => {
    for (const ua of [IPHONE, DESKTOP]) {
      device({ ua, vibrates: false });
      for (const m of MOMENT_NAMES) {
        now += 1000;
        markGestureForTests();
        haptic(m);
      }
      await settle();
      expect(vibrated, ua).toEqual([]);
      expect(calls, ua).toEqual([]);
    }
  });

  it("Settings' switch is the one opt-out, on every device", async () => {
    device({ haptics: false });
    haptic("tap");
    await warmApp({ haptics: false, ethosPlugin: true });
    haptic("levelUp");
    warmHaptics();
    preloadHaptics(["levelUp"]);
    await settle();
    await vi.advanceTimersByTimeAsync(500);
    expect(vibrated).toEqual([]);
    expect(calls).toEqual([]);
    expect(ethos).toEqual([]);
  });

  it("nothing plays over a take playing back: no moment, on any route; a tap's own echo still does", async () => {
    device({ session: "playback" });
    haptic("starLand");
    now += 200;
    haptic("levelUp");
    now += 600;
    haptic("tap");
    expect(vibrated).toEqual([20]);
    await warmApp({ ethosPlugin: true, session: "playback" });
    haptic("starLand");
    haptic("streakDay");
    await settle();
    expect(ethos).toEqual([]);
  });

  it("Chrome on Android has no session to read: a take's own playback (lib/audio-session.ts) still drops every moment", () => {
    device();
    vi.stubGlobal("navigator", { userAgent: ANDROID, vibrate: (p: number | number[]) => (vibrated.push(p), true) });
    setAudioSession("playback");
    haptic("starLand");
    now += 600;
    haptic("tap");
    expect(vibrated).toEqual([20]);
    setAudioSession("auto");
    now += 600;
    haptic("starLand");
    expect(vibrated.length).toBe(2);
  });

  it("Settings offers the row on the app's phone, not its iPad, which has no Taptic Engine", () => {
    device({ ua: IPHONE_APP, vibrates: false, app: true });
    expect(hapticsHere()).toBe(true);
    device({ ua: IPAD_APP, vibrates: false, app: true });
    expect(hapticsHere()).toBe(false);
    device({ ua: IPHONE, vibrates: false });
    expect(hapticsHere()).toBe(true);
    device({ ua: DESKTOP, vibrates: false });
    expect(hapticsHere()).toBe(false);
  });

  it("a plugin that fails (no Taptic Engine, an old shell) is silent and throws nothing", async () => {
    device({ ua: IPAD_APP, vibrates: false, app: true });
    vi.stubGlobal("window", { Capacitor: { isNativePlatform: () => { throw new Error("bridge gone"); } } });
    resetHapticsForTests(() => now, load);
    expect(() => haptic("tap")).not.toThrow();
    expect(() => warmHaptics()).not.toThrow();
  });
});

describe("the guard: never two pulses within 60 ms", () => {
  it("drops a tap inside the guard, and plays one at its edge", () => {
    device();
    haptic("tap");
    now += 30;
    haptic("tap");
    now += 30;
    haptic("select");
    expect(vibrated).toEqual([20, 20]);
  });

  it("counts from a sequence's last pulse: nothing lands inside Stop's double", async () => {
    // The app: Stop is heavy, then medium at 100, so the guard runs to 160.
    await warmApp();
    haptic("recordStop");
    now += 159;
    haptic("tap");
    await vi.advanceTimersByTimeAsync(100);
    await settle();
    expect(calls).toEqual(["impact:HEAVY", "impact:MEDIUM"]);
    now += 1;
    haptic("tap");
    await settle();
    expect(calls).toEqual(["impact:HEAVY", "impact:MEDIUM", "impact:MEDIUM"]);
    // Android: Stop is 30, 40, 20, its last pulse at 70, so the guard runs to 130.
    device();
    haptic("recordStop");
    now += 129;
    haptic("tap");
    expect(vibrated).toEqual([[30, 40, 20]]);
    now += 1;
    haptic("tap");
    expect(vibrated).toEqual([[30, 40, 20], 20]);
  });

  it("on Android the vibrator is one: a tap 70 ms into error, or inside a best's silent lead-in, is dropped (review, #571)", () => {
    device();
    haptic("error");
    now += 70;
    haptic("tap");
    // A second vibrate() would cancel the rest of error's pattern.
    expect(vibrated).toEqual([[30, 40, 30, 40, 30]]);
    now += 129;
    haptic("tap");
    expect(vibrated).toEqual([[30, 40, 30, 40, 30]]);
    now += 1;
    haptic("tap");
    expect(vibrated).toEqual([[30, 40, 30, 40, 30], 20]);
    // The best's pattern waits 266 ms for its strike: a tap in the swell would cut it.
    now += 1000;
    haptic("newBest");
    now += 120;
    haptic("tap");
    expect(vibrated.slice(2)).toEqual([[0, 266, 50, 30, 20]]);
  });

  it("an AHAP moment holds the guard only over its transients, never its fading tail", async () => {
    await warmApp({ ethosPlugin: true });
    haptic("newBest");
    await settle();
    // Inside the swell, before its strike at 266: a tap is far from every transient.
    now += 100;
    haptic("tap");
    // Inside the strike's guard: dropped.
    now += 180;
    haptic("tap");
    // The glow runs to 646; 60 ms after the last transient (346) a tap plays over it.
    now += 126;
    haptic("tap");
    await settle();
    expect(ethos).toEqual(["play:new-best:2"]);
    expect(calls).toEqual(["impact:MEDIUM", "impact:MEDIUM"]);
  });

  it("the rank cut is on time: a higher moment inside a lower pattern plays at its own time and cuts the rest", async () => {
    // The plugin: star three (10, 96), then a level up at 80; the plugin cuts the star at the level's start.
    await warmApp({ ethosPlugin: true });
    haptic("starLand", { step: 2 });
    now += 80;
    haptic("levelUp");
    await settle();
    expect(ethos).toEqual(["play:star-land-3:1", "play:level-up:2"]);
    // The old app: Stop (0, 100), then error at 70: error plays at 70 and Stop's medium at 100 never does.
    await warmApp();
    haptic("recordStop");
    now += 70;
    await vi.advanceTimersByTimeAsync(70);
    haptic("error");
    await vi.advanceTimersByTimeAsync(200);
    await settle();
    expect(calls).toEqual(["impact:HEAVY", "notification:ERROR"]);
    // Android: Stop, then error 30 ms in: error waits only for 60 after Stop's first pulse, and its call cuts Stop's second.
    device();
    haptic("recordStop");
    now += 30;
    haptic("error");
    expect(vibrated).toEqual([[30, 40, 20]]);
    now += 29;
    vi.advanceTimersByTime(29);
    expect(vibrated).toEqual([[30, 40, 20]]);
    now += 1;
    vi.advanceTimersByTime(1);
    expect(vibrated).toEqual([[30, 40, 20], [30, 40, 30, 40, 30]]);
  });

  it("equal ranks layer in the app, and on Android the later waits for the earlier's end", async () => {
    await warmApp({ ethosPlugin: true });
    haptic("streakDay");
    now += 100;
    haptic("comeback");
    await settle();
    expect(ethos).toEqual(["play:streak-day:2", "play:comeback:2"]);
    device();
    haptic("roundWon");
    now += 50;
    haptic("recordSet");
    expect(vibrated).toEqual([[0, 6, 20, 80, 35]]);
    // roundWon's last pulse starts at 106: recordSet waits to 166.
    now += 115;
    vi.advanceTimersByTime(115);
    expect(vibrated).toEqual([[0, 6, 20, 80, 35]]);
    now += 1;
    vi.advanceTimersByTime(1);
    expect(vibrated).toEqual([[0, 6, 20, 80, 35], [0, 6, 35, 45, 20]]);
  });

  it("a moment that outranks a tap's echo waits out the guard instead of being lost: Record's press, then the take", () => {
    device();
    haptic("primary");
    now += 10;
    haptic("recordStart");
    expect(vibrated).toEqual([30]);
    now += 50;
    vi.advanceTimersByTime(50);
    expect(vibrated).toEqual([30, 30]);
  });

  it("a tap's echo never outranks: the press and its handler play once", () => {
    device();
    haptic("spin");
    haptic("spin");
    haptic("tap");
    expect(vibrated).toEqual([20]);
  });

  it("a moment laid on a clock lands at its time and can be called off", () => {
    device();
    const cancel = hapticAt("ding", 400);
    const lit = hapticAt("threeStars", 100);
    now += 100;
    vi.advanceTimersByTime(100);
    expect(vibrated).toEqual([40]);
    cancel();
    lit();
    vi.advanceTimersByTime(400);
    expect(vibrated).toEqual([40]);
  });

  it("stopHaptics calls off a moment laid on a clock that has not landed yet", () => {
    device();
    hapticAt("ding", 400);
    hapticAt("tap", 200);
    stopHaptics();
    now += 400;
    vi.advanceTimersByTime(400);
    expect(vibrated).toEqual([]);
  });

  it("stopHaptics silences every moment playing or waiting, and leaves a tap's echo and its guard alone (Record's press)", async () => {
    await warmApp();
    haptic("levelUp");
    await vi.advanceTimersByTimeAsync(10);
    await settle();
    now += 10;
    stopHaptics();
    await vi.advanceTimersByTimeAsync(600);
    await settle();
    expect(calls).toEqual(["impact:HEAVY"]);
    device();
    haptic("streakDay");
    now += 100;
    stopHaptics();
    expect(vibrated).toEqual([[0, 66, 20, 70, 20, 70, 20, 120, 40, 160, 20], 0]);
    now += 1000;
    haptic("primary");
    stopHaptics();
    now += 10;
    haptic("recordStart");
    vi.advanceTimersByTime(60);
    expect(vibrated.slice(2)).toEqual([30, 30]);
  });

  it("a moment's cancel stops what of it has not played", async () => {
    await warmApp();
    const cancel = haptic("mastered");
    await vi.advanceTimersByTimeAsync(200);
    await settle();
    cancel();
    await vi.advanceTimersByTimeAsync(400);
    await settle();
    expect(calls).toEqual(["impact:HEAVY", "impact:HEAVY"]);
  });
});

describe("options", () => {
  it("fromTap: a sheet's rise is felt only under the tap that asked for it", () => {
    device();
    haptic("sheetOpen", { fromTap: true });
    expect(vibrated).toEqual([]);
    markGestureForTests();
    now += 200;
    haptic("sheetOpen", { fromTap: true });
    expect(vibrated).toEqual([20]);
    now += 1500;
    haptic("sheetOpen", { fromTap: true });
    expect(vibrated).toEqual([20]);
  });

  it("the Paw's hop is felt only under a person's own touch: never on a landing after Checkout or a page load", () => {
    device();
    haptic("hop");
    expect(vibrated).toEqual([]);
    markGestureForTests();
    now += 300;
    haptic("hop");
    expect(vibrated).toEqual([[20, 40, 20]]);
  });

  it("times: a stair dragged past three steps is three detents, 50 ms apart on Android and a guard apart in the app", async () => {
    device();
    haptic("detent", { times: 3 });
    expect(vibrated).toEqual([[20, 30, 20, 30, 20]]);
    await warmApp();
    haptic("detent", { times: 3 });
    await settle();
    expect(calls.filter((c) => c === "impact:MEDIUM")).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(GUARD_MS);
    await settle();
    await vi.advanceTimersByTimeAsync(GUARD_MS);
    await settle();
    expect(calls.filter((c) => c === "impact:MEDIUM"), JSON.stringify(calls)).toHaveLength(3);
  });

  it("step: a shake grows heavier as the pact fills, the last a double strike", async () => {
    await warmApp();
    haptic("pactShake", { step: 0 });
    now += 200;
    haptic("pactShake", { step: 1 });
    now += 200;
    haptic("pactShake", { step: 2 });
    await settle();
    expect(calls).toEqual(["impact:MEDIUM", "impact:HEAVY", "impact:HEAVY"]);
    await vi.advanceTimersByTimeAsync(80);
    await settle();
    expect(calls).toEqual(["impact:MEDIUM", "impact:HEAVY", "impact:HEAVY", "impact:HEAVY"]);
    device();
    for (const step of [0, 1, 2]) {
      now += 300;
      haptic("pactShake", { step });
    }
    expect(vibrated).toEqual([20, 30, [40, 40, 20]]);
  });
});

describe("buzz is gone (#571)", () => {
  it("no file calls it: every haptic is a named moment", () => {
    const word = ["bu", "zz("].join("");
    const walk = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? walk(`${dir}/${e.name}`) : /\.(ts|tsx|mjs)$/.test(e.name) ? [`${dir}/${e.name}`] : []
      );
    const found = [...walk("app"), ...walk("components"), ...walk("lib"), ...walk("scripts")].filter((f) => readFileSync(f, "utf8").includes(word));
    expect(found).toEqual([]);
  });
});
