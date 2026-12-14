import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { APPLE_PLUGIN, appleSignInAvailable, signInWithApple } from "./apple-auth";

/*
 * Sign in with Apple's contract (plan 3.1, Wave 0). Until C2 fills it
 * in, there is no Apple button anywhere and a call is "unavailable".
 */
describe("Sign in with Apple, before C2", () => {
  it("is not available, so no Apple button is drawn", async () => {
    expect(await appleSignInAvailable()).toBe(false);
  });

  it("answers both doors with unavailable, and never throws", async () => {
    expect(await signInWithApple("signin")).toEqual({ status: "unavailable" });
    expect(await signInWithApple("signup", "/today")).toEqual({ status: "unavailable" });
    expect(await signInWithApple("signup", null)).toEqual({ status: "unavailable" });
  });
});

describe("the plugin the page calls", () => {
  const swift = readFileSync("native/ethos-native/ios/Sources/EthosNativePlugin/EthosNativePlugin.swift", "utf8");

  it("is the one Ethos's Swift registers under that name", () => {
    expect(swift).toContain(`public let jsName = "${APPLE_PLUGIN}"`);
    expect(swift).toContain('public let identifier = "EthosNativePlugin"');
  });

  it("names the plugin class first, which is the one the CLI lists for the bridge", () => {
    // @capacitor/cli dist/util/iosplugin.js findPluginClasses: the first @objc(...) in each file.
    expect(/@objc\(([A-Za-z0-9_-]+)\)/.exec(swift)?.[1]).toBe("EthosNativePlugin");
  });
});
