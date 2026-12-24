/**
 * The page's side of EthosHapticsPlugin (the YAY wave, plan 5.1 and 5.4;
 * the Swift lives in native/ios/App/App/CapacitorView.swift, WP4): the
 * iPhone app's own patterns, one AHAP file per moment
 * (`public/haptics/<name>.ahap`, bundled in the binary as
 * `native/www/haptics/`), played through Core Haptics by name.
 *
 * lib/haptics.ts decides whether a moment plays (Settings' switch, the
 * guard, playback, the moment table); this module only carries the call
 * across the bridge, and it never makes the page wait.
 *
 * Version skew is the normal case: the site deploys many times a day and
 * the binary changes only through review. So the plugin is used only
 * when the shell's bridge names it (an older binary has no
 * EthosHaptics), its `contract` is the one this page speaks, the phone
 * has a Taptic Engine, and the binary ships the pattern asked for
 * (`bundled`). Otherwise lib/haptics.ts plays the moment's "old app"
 * rendering through `@capacitor/haptics`, as every binary can.
 *
 * Real only after an Xcode build, the XCTest parse gate and a TestFlight
 * install (plan 5.2, WP4). Until then every app binary plays the old-app
 * primitives, and this module stays `absent`.
 */

/* ------------------------------------------------------------------ */
/* The plugin's interface (registerPlugin("EthosHaptics"))             */
/* ------------------------------------------------------------------ */

export interface EthosHapticsPlugin {
  /** False on an iPad (no Taptic Engine). `bundled`: the pattern names this binary ships. */
  capabilities(): Promise<{ supportsHaptics: boolean; bundled: string[]; contract: number }>;
  /** Starts the engine and builds these players now, so a moment pays no start-up cost. No names: the engine alone. */
  preload(options: { names: string[] }): Promise<{ ready: string[]; missing: string[] }>;
  /**
   * Fire and forget. `delayMs` schedules on the engine's own clock. A
   * higher rank stops a lower-rank pattern still playing, at the new
   * one's start; equal ranks layer.
   */
  play(options: { name: string; rank: 0 | 1 | 2; delayMs?: number }): Promise<void>;
  /** Everything off now: Record pressed, a screen left mid-celebration, Haptics switched off. */
  stop(): Promise<void>;
}

/** The contract this page speaks; the binary states its own in `capabilities`. */
export const CONTRACT = 1;

/**
 * Added to every plugin play's delay: the Taptic Engine's lag against
 * the speaker, calibrated on the phone (record it with a second phone's
 * Voice Memos and set this so taps land within 20 ms of their sounds).
 * Until a phone measures it, the plan's default.
 */
export const NATIVE_HAPTIC_OFFSET_MS = -5;

/**
 * How far ahead a timed moment is handed to the plugin, which then
 * schedules it on the engine's clock (steadier than a page timer, and
 * clear of a bridge hop that can take a frame or two).
 */
export const NATIVE_LOOKAHEAD_MS = 150;

/** The plugin's own limits, as it holds them. scripts/haptics/onsets.mts hands them to the generator, so no pattern is written that the phone would refuse. */
export const PLUGIN_LIMITS = { patternMs: 2600, events: 64, continuousMs: 1200 } as const;

/** A pattern's name from its file: "star-land-1.ahap" plays as "star-land-1". */
export function patternName(file: string): string {
  return file.replace(/\.ahap$/, "");
}

/* ------------------------------------------------------------------ */
/* Loading, the way lib/haptics.ts loads @capacitor/haptics           */
/* ------------------------------------------------------------------ */

/* Held in a variable and never handed to a promise: a Capacitor plugin
   is a proxy that answers every name, `then` included, so resolving a
   promise with it waits for good (lib/haptics.ts). The loader resolves
   with a box around it for the same reason. */
let plugin: EthosHapticsPlugin | null = null;
let state: "unknown" | "loading" | "ready" | "absent" = "unknown";
let bundled = new Set<string>();
let generation = 0;

type Loader = () => Promise<{ plugin: EthosHapticsPlugin }>;
const importPlugin: Loader = () =>
  import("@capacitor/core").then(({ registerPlugin }) => ({ plugin: registerPlugin<EthosHapticsPlugin>("EthosHaptics") }));
let loader: Loader = importPlugin;

type Header = { name?: string };
type CapGlobal = { isNativePlatform?: () => boolean; isPluginAvailable?: (n: string) => boolean; PluginHeaders?: Header[] };

/**
 * Whether the shell's bridge names the plugin. The native bridge lists
 * its plugins in `PluginHeaders` before any script runs;
 * `isPluginAvailable` arrives only once @capacitor/core has loaded.
 */
function offered(): boolean {
  try {
    const cap = (globalThis as { Capacitor?: CapGlobal }).Capacitor;
    if (cap?.isNativePlatform?.() !== true) return false;
    if (cap.PluginHeaders?.some((h) => h?.name === "EthosHaptics")) return true;
    return cap.isPluginAvailable?.("EthosHaptics") === true;
  } catch {
    return false;
  }
}

/** Start finding out, once. Safe to call anywhere: it does nothing outside the app. */
export function loadNativeHaptics(): void {
  if (state !== "unknown") return;
  if (!offered()) {
    state = "absent";
    return;
  }
  state = "loading";
  const mine = generation;
  void loader().then(
    async ({ plugin: p }) => {
      try {
        const caps = await p.capabilities();
        if (mine !== generation) return;
        if (caps?.supportsHaptics === true && caps.contract === CONTRACT) {
          plugin = p;
          bundled = new Set(Array.isArray(caps.bundled) ? caps.bundled : []);
          state = "ready";
        } else state = "absent";
      } catch {
        if (mine === generation) state = "absent";
      }
    },
    () => {
      if (mine === generation) state = "absent";
    }
  );
}

/** The plugin is here and speaks this page's contract; with a name, and the binary ships that pattern. */
export function nativeHapticsReady(name?: string): boolean {
  if (state !== "ready" || plugin === null) return false;
  return name === undefined || bundled.has(name);
}

/** Play a pattern `delayMs` from now (the offset added). False when the caller should play its fallback. */
export function playPattern(name: string, rank: 0 | 1 | 2, delayMs = 0): boolean {
  if (!nativeHapticsReady(name) || !plugin) return false;
  const delay = Math.max(0, Math.round(delayMs + NATIVE_HAPTIC_OFFSET_MS));
  try {
    void plugin.play(delay > 0 ? { name, rank, delayMs: delay } : { name, rank }).catch(() => {});
  } catch {}
  return true;
}

/** Build these players now (a screen about to celebrate). Names the binary does not ship are skipped. */
export function preloadPatterns(names: readonly string[]): void {
  if (!nativeHapticsReady() || !plugin) return;
  const known = [...new Set(names)].filter((n) => bundled.has(n));
  if (!known.length) return;
  try {
    void plugin.preload({ names: known }).catch(() => {});
  } catch {}
}

/** Start the engine without building anything: Stop's press, before the score. */
export function warmPatterns(): void {
  if (!nativeHapticsReady() || !plugin) return;
  try {
    void plugin.preload({ names: [] }).catch(() => {});
  } catch {}
}

/** Everything the plugin is playing or has scheduled, off now. */
export function stopPatterns(): void {
  if (!plugin) return;
  try {
    void plugin.stop().catch(() => {});
  } catch {}
}

/* ------------------------------------------------------------------ */
/* Tests only                                                          */
/* ------------------------------------------------------------------ */

/** Tests only: forget the plugin, and optionally stand something in for its import. */
export function resetNativeHapticsForTests(load?: Loader): void {
  plugin = null;
  state = "unknown";
  bundled = new Set();
  generation += 1;
  loader = load ?? importPlugin;
}

/** Tests only: where the load stands. */
export function nativeHapticsStateForTests(): typeof state {
  return state;
}
