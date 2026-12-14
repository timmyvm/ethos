import { afterEach, describe, expect, it, vi } from "vitest";

/*
 * A Capacitor plugin is a proxy that answers every name with a bridge
 * call, `then` included, and the bridge has no `then`: a promise resolved
 * with the plugin waits for good. This stands in for it, as the app's
 * bridge would answer it.
 */
const calls: string[] = [];
const plugin = {
  Haptics: new Proxy(
    {},
    {
      get: (_t, name) =>
        name === "then"
          ? () => new Promise(() => {}) // never settles, as the bridge's "then" never answers
          : async (o?: { style?: string; type?: string }) => void calls.push(`${String(name)}${o?.style ? `:${o.style}` : o?.type ? `:${o.type}` : ""}`),
    }
  ),
};

import { haptic, resetHapticsForTests } from "./haptics";

afterEach(() => {
  vi.unstubAllGlobals();
  resetHapticsForTests();
});

describe("the plugin is never handed to a promise (#571)", () => {
  it("a moment still plays through a plugin that answers `then`", async () => {
    let now = 1000;
    resetHapticsForTests(() => now, async () => plugin);
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148" });
    vi.stubGlobal("window", { Capacitor: { isNativePlatform: () => true } });
    haptic("tap");
    for (let i = 0; i < 10; i++) await Promise.resolve();
    now += 100;
    haptic("error");
    expect(calls).toEqual(["impact:MEDIUM", "notification:ERROR"]);
  });
});
