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

import {
  GUARD_MS,
  MOMENTS,
  MOMENT_NAMES,
  envFor,
  haptic,
  hapticAt,
  hapticEnv,
  hapticsHere,
  markGestureForTests,
  nativeLoadedForTests,
  renderingFor,
  resetHapticsForTests,
  spanOf,
  tapTickOffered,
  type Moment,
} from "./haptics";
import { SPIN, spinTicks } from "./motion";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1";
/* The app's own web view: an iPhone, no Safari token, no vibration. */
const IPHONE_APP = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const IPAD_APP = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36";
const DESKTOP = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36";

/** The moments the brief names (Timothy, 14 Dec: "add heaps of haptics"), each of which must exist. */
const NAMED: Moment[] = [
  "tap", "primary", "toggle", "select", "sheetOpen", "sheetSnap", "swipeLand", "recordStart", "recordStop",
  "countdownTick", "starLand", "scoreSettle", "newBest", "streakFlame", "weekFill", "levelUp", "coinsPaid",
  "purchaseDone", "comeback", "nearMiss", "error", "warning", "longPress", "detent", "pactShake",
];

let now = 0;
let vibrated: (number | number[])[] = [];
let stored: Record<string, string> = {};

/** A device: its user agent, whether it vibrates, whether it is the app, Haptics on or off. */
function device({ ua = ANDROID, vibrates = true, app = false, haptics = true } = {}) {
  resetHapticsForTests(() => now, load);
  calls.length = 0;
  vibrated = [];
  stored = { "ethos.prefs": JSON.stringify({ haptics }) };
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => stored[k] ?? null,
    setItem: (k: string, v: string) => void (stored[k] = v),
    removeItem: (k: string) => void delete stored[k],
  });
  vi.stubGlobal("navigator", {
    userAgent: ua,
    ...(vibrates ? { vibrate: (p: number | number[]) => (vibrated.push(p), true) } : {}),
  });
  // The shell's bridge, on the window lib/native.ts reads (#570).
  vi.stubGlobal("window", app ? { Capacitor: { isNativePlatform: () => true } } : undefined);
}

/** The app with its plugin already imported, as it is after the first answer of `hapticEnv` on a real phone. */
async function warmApp(opts: { ua?: string; haptics?: boolean } = {}) {
  device({ ua: opts.ua ?? IPHONE_APP, vibrates: false, app: true, haptics: opts.haptics ?? true });
  hapticEnv();
  await nativeLoadedForTests();
}

/** Let the plugin's import and its promised calls land. */
const settle = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

beforeEach(() => {
  now = 10_000;
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  resetHapticsForTests();
});

describe("the vocabulary (#571)", () => {
  it("names every moment the brief asked for", () => {
    for (const m of NAMED) expect(MOMENT_NAMES, m).toContain(m);
  });

  it("gives every moment all three renderings, each one playable", () => {
    for (const name of MOMENT_NAMES) {
      const def = MOMENTS[name];
      const renderings = [def, ...("steps" in def && def.steps ? def.steps : [])];
      for (const r of renderings) {
        expect(r.native.length, `${name} native`).toBeGreaterThan(0);
        for (const s of r.native) {
          expect(s.at, `${name} at`).toBeGreaterThanOrEqual(0);
          const kind = "impact" in s ? s.impact : "notification" in s ? s.notification : "selection" in s ? "selection" : null;
          expect(["light", "medium", "heavy", "success", "warning", "error", "selection"], name).toContain(kind);
        }
        // A pattern starts and ends on: on, off, on.
        const pattern = typeof r.vibrate === "number" ? [r.vibrate] : [...r.vibrate];
        expect(pattern.length % 2, `${name} vibrate`).toBe(1);
        expect(pattern.every((ms) => ms > 0 && ms <= 120), `${name} vibrate`).toBe(true);
      }
      expect(["tick", "none"], `${name} safari`).toContain(def.safari);
      expect([0, 1, 2]).toContain(def.rank);
      expect(def.where.length, `${name} where`).toBeGreaterThan(8);
    }
  });

  it("a sequence's own pulses stand a guard apart, so a big moment is never a blur", () => {
    for (const name of MOMENT_NAMES) {
      const ats = MOMENTS[name].native.map((s) => s.at).sort((a, b) => a - b);
      for (let i = 1; i < ats.length; i++) expect(ats[i] - ats[i - 1], name).toBeGreaterThanOrEqual(GUARD_MS);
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

  it("stars escalate, light to heavy, as their dings rise", () => {
    expect(renderingFor("starLand", 0).native).toEqual([{ at: 0, impact: "light" }]);
    expect(renderingFor("starLand", 1).native).toEqual([{ at: 0, impact: "medium" }]);
    expect(renderingFor("starLand", 2).native).toEqual([{ at: 0, impact: "heavy" }]);
    expect(renderingFor("starLand", 9).native).toEqual([{ at: 0, impact: "heavy" }]);
    expect(spanOf(renderingFor("levelUp"))).toBe(240);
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

  it("the app on a phone plays through the plugin, and the Vibration API is never asked", async () => {
    await warmApp();
    expect(hapticEnv()).toBe("native");
    haptic("tap");
    await settle();
    expect(calls).toEqual(["impact:LIGHT"]);
    now += 100;
    haptic("roundWon");
    await settle();
    now += 100;
    haptic("select");
    await settle();
    expect(calls).toEqual(["impact:LIGHT", "notification:SUCCESS", "selectionStart", "selectionChanged", "selectionEnd"]);
    expect(vibrated).toEqual([]);
  });

  it("a big moment is a timed sequence in the app: a level up is heavy, heavy, success", async () => {
    await warmApp();
    haptic("levelUp");
    await settle();
    expect(calls).toEqual(["impact:HEAVY"]);
    await vi.advanceTimersByTimeAsync(110);
    await settle();
    expect(calls).toEqual(["impact:HEAVY", "impact:HEAVY"]);
    await vi.advanceTimersByTimeAsync(130);
    await settle();
    expect(calls).toEqual(["impact:HEAVY", "impact:HEAVY", "notification:SUCCESS"]);
  });

  it("Android plays the pattern, the old values carried over", async () => {
    device();
    haptic("recordStop");
    now += 200;
    haptic("recordStart");
    now += 200;
    haptic("reelLand");
    await settle();
    expect(vibrated).toEqual([[20, 40, 20], 30, [10, 30, 10]]);
    expect(calls).toEqual([]);
  });

  it("an iPhone's Safari and a desktop are asked for nothing: Safari's tick is drawn by TapTick, never asked for", async () => {
    for (const ua of [IPHONE, DESKTOP]) {
      device({ ua, vibrates: false });
      for (const m of MOMENT_NAMES) {
        now += 500;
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
    device({ ua: IPHONE_APP, vibrates: false, app: true, haptics: false });
    haptic("levelUp");
    await settle();
    await vi.advanceTimersByTimeAsync(500);
    expect(vibrated).toEqual([]);
    expect(calls).toEqual([]);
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
  });
});

describe("the guard: never two haptics within 60 ms", () => {
  it("drops a moment inside the guard, and plays one at its edge", () => {
    device();
    haptic("tap");
    now += 30;
    haptic("tap");
    now += 30;
    haptic("select");
    expect(vibrated).toEqual([6, 6]);
  });

  it("counts from a sequence's last pulse: nothing lands inside Stop's double", async () => {
    // The app: Stop is medium, then light at 100, so the guard runs to 160.
    await warmApp();
    haptic("recordStop");
    now += 159;
    haptic("tap");
    await vi.advanceTimersByTimeAsync(100);
    await settle();
    expect(calls).toEqual(["impact:MEDIUM", "impact:LIGHT"]);
    now += 1;
    haptic("tap");
    await settle();
    expect(calls).toEqual(["impact:MEDIUM", "impact:LIGHT", "impact:LIGHT"]);
    // Android: Stop is 20, 40, 20, its last pulse at 60, so the guard runs to 120.
    device();
    haptic("recordStop");
    now += 119;
    haptic("tap");
    expect(vibrated).toEqual([[20, 40, 20]]);
    now += 1;
    haptic("tap");
    expect(vibrated).toEqual([[20, 40, 20], 6]);
  });

  it("on Android counts from the pattern's own last pulse: a tap 70 ms into error is dropped (review, #571)", () => {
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
    expect(vibrated).toEqual([[30, 40, 30, 40, 30], 6]);
  });

  it("never cuts a vibration off: a long last pulse holds the guard to its end", () => {
    device();
    haptic("pactKept");
    now += 169;
    haptic("tap");
    expect(vibrated).toEqual([[30, 50, 90]]);
    now += 1;
    haptic("tap");
    expect(vibrated).toEqual([[30, 50, 90], 6]);
  });

  it("an outranking moment waits for the pattern too, on Android", () => {
    device();
    haptic("recordStop");
    now += 10;
    haptic("error");
    expect(vibrated).toEqual([[20, 40, 20]]);
    // Stop's last pulse starts at 60: error waits to 120, not to the app's 160.
    vi.advanceTimersByTime(109);
    expect(vibrated).toEqual([[20, 40, 20]]);
    vi.advanceTimersByTime(1);
    expect(vibrated).toEqual([[20, 40, 20], [30, 40, 30, 40, 30]]);
  });

  it("a reel's every tick plays, its timers a few ms late, after the spin that started it (review, #571)", () => {
    device();
    const ticks = spinTicks(SPIN.lead + 1);
    haptic("spin");
    // Each timer fires late, alternately 3 ms and on time, as a busy phone's do.
    ticks.forEach((at, i) => {
      now = 10_000 + at + (i % 2 === 0 ? 3 : 0);
      haptic("reelTick");
    });
    expect(vibrated).toEqual([20, ...ticks.map(() => 6)]);
  });

  it("a moment that outranks the one before waits out the guard instead of being lost", () => {
    device();
    haptic("primary");
    now += 10;
    haptic("recordStart");
    expect(vibrated).toEqual([8]);
    now += 50;
    vi.advanceTimersByTime(50);
    expect(vibrated).toEqual([8, 30]);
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
    const cancel = hapticAt("weekFill", 400);
    const lit = hapticAt("streakFlame", 100);
    now += 100;
    vi.advanceTimersByTime(100);
    expect(vibrated).toEqual([20]);
    cancel();
    lit();
    vi.advanceTimersByTime(400);
    expect(vibrated).toEqual([20]);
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
    expect(vibrated).toEqual([8]);
    now += 1500;
    haptic("sheetOpen", { fromTap: true });
    expect(vibrated).toEqual([8]);
  });

  it("times: a stair dragged past three steps is three detents, as the Vibration API and as the Taptic Engine", async () => {
    device();
    haptic("detent", { times: 3 });
    expect(vibrated).toEqual([[6, 24, 6, 24, 6]]);
    await warmApp();
    haptic("detent", { times: 3 });
    await settle();
    expect(calls.filter((c) => c === "selectionChanged")).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(GUARD_MS);
    await settle();
    await vi.advanceTimersByTimeAsync(GUARD_MS);
    await settle();
    expect(calls.filter((c) => c === "selectionChanged"), JSON.stringify(calls)).toHaveLength(3);
  });

  it("step: a shake grows heavier as the pact fills", async () => {
    await warmApp();
    haptic("pactShake", { step: 0 });
    now += 200;
    haptic("pactShake", { step: 1 });
    now += 200;
    haptic("pactShake", { step: 2 });
    await settle();
    expect(calls).toEqual(["impact:LIGHT", "impact:MEDIUM", "impact:HEAVY"]);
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
