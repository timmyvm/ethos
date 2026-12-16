import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SHELL_AGENT, inEthosShell, isNativeApp, nativePlatform, shellVersion, versionAtLeast } from "./native";
import { linkAction, statusBarStyleFor } from "./native-rules";
import { restoreOffered } from "./settings-index";

/*
 * The iPhone app's guards (#570). The page asks the bridge the shell
 * injects, never @capacitor/core, so every answer here is read off a
 * window-shaped object.
 */
const app = { Capacitor: { isNativePlatform: () => true, getPlatform: () => "ios" } };
// @capacitor/core's web build, if a page ever loads it: a bridge that says web.
const webCore = { Capacitor: { isNativePlatform: () => false, getPlatform: () => "web" } };

describe("isNativeApp and nativePlatform", () => {
  it("are true and ios inside the app", () => {
    expect(isNativeApp(app)).toBe(true);
    expect(nativePlatform(app)).toBe("ios");
  });

  it("are false and web on the server, in a browser and under @capacitor/core's web build", () => {
    // Under vitest there is no window, as on the server.
    expect(isNativeApp()).toBe(false);
    expect(nativePlatform()).toBe("web");
    expect(isNativeApp(null)).toBe(false);
    expect(isNativeApp({})).toBe(false);
    expect(isNativeApp(webCore)).toBe(false);
    expect(nativePlatform(webCore)).toBe("web");
  });

  it("never throw: a bridge that throws, or half a bridge, reads as a browser", () => {
    const broken = {
      Capacitor: {
        isNativePlatform: () => {
          throw new Error("gone");
        },
      },
    };
    expect(isNativeApp(broken)).toBe(false);
    expect(nativePlatform(broken)).toBe("web");
    expect(isNativeApp({ Capacitor: {} })).toBe(false);
    const odd = { Capacitor: { isNativePlatform: () => true, getPlatform: () => "visionos" } };
    expect(nativePlatform(odd)).toBe("web");
  });
});

describe("inEthosShell", () => {
  const ua = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";

  it("reads the app's own name off its user agent, as Restore purchases does", () => {
    expect(inEthosShell(`${ua} ${SHELL_AGENT}`)).toBe(true);
    expect(restoreOffered(`${ua} ${SHELL_AGENT}`)).toBe(true);
    expect(inEthosShell(ua)).toBe(false);
    expect(inEthosShell(null)).toBe(false);
    expect(inEthosShell("NotEthosApp/1.0")).toBe(false);
  });

  it("is the user agent capacitor.config.ts appends", () => {
    const config = readFileSync("capacitor.config.ts", "utf8");
    expect(config).toContain(`appendUserAgent: "${SHELL_AGENT}"`);
  });
});

describe("shellVersion", () => {
  const ua = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";

  it("reads the version the shell names: today's 1.0, and 1.0.1's", () => {
    expect(shellVersion(`${ua} ${SHELL_AGENT}`)).toBe("1.0");
    expect(shellVersion(`${ua} EthosApp/1.0.1`)).toBe("1.0.1");
    expect(shellVersion(`${ua} EthosApp/12.3.45`)).toBe("12.3.45");
  });

  it("is null outside the shell, and in a shell that names no version", () => {
    expect(shellVersion(ua)).toBeNull();
    expect(shellVersion(null)).toBeNull();
    expect(shellVersion(undefined)).toBeNull();
    expect(shellVersion("")).toBeNull();
    expect(shellVersion(`${ua} EthosApp/`)).toBeNull();
    expect(shellVersion(`${ua} EthosApp/beta`)).toBeNull();
    expect(shellVersion(`${ua} NotEthosApp/1.0.1`)).toBeNull();
  });

  it("agrees with inEthosShell wherever it names a version", () => {
    for (const agent of [`${ua} ${SHELL_AGENT}`, `${ua} EthosApp/1.0.1`, ua]) {
      if (shellVersion(agent) !== null) expect(inEthosShell(agent)).toBe(true);
    }
  });
});

describe("versionAtLeast", () => {
  it("compares part by part as numbers, a missing part counting as 0", () => {
    expect(versionAtLeast("1.0", "1.0.1")).toBe(false);
    expect(versionAtLeast("1.0.0", "1.0.1")).toBe(false);
    expect(versionAtLeast("1.0.1", "1.0.1")).toBe(true);
    expect(versionAtLeast("1.0.10", "1.0.2")).toBe(true);
    expect(versionAtLeast("1.1", "1.0.1")).toBe(true);
    expect(versionAtLeast("2", "1.0.1")).toBe(true);
    expect(versionAtLeast("0.9.9", "1.0.1")).toBe(false);
    expect(versionAtLeast("1.0", "1")).toBe(true);
  });

  it("never lets a missing version through", () => {
    expect(versionAtLeast(null, "1.0.1")).toBe(false);
    expect(versionAtLeast(null, "0")).toBe(false);
  });
});

describe("statusBarStyleFor", () => {
  it("is light text on the dark ground and dark text on the light one", () => {
    expect(statusBarStyleFor("dark")).toBe("DARK");
    expect(statusBarStyleFor("light")).toBe("LIGHT");
    expect(statusBarStyleFor(null)).toBe("LIGHT");
    expect(statusBarStyleFor("system")).toBe("LIGHT");
  });
});

describe("linkAction", () => {
  const origin = "https://speakethos.com";

  it("keeps Ethos's own pages in the app, Privacy and Terms among them", () => {
    expect(linkAction("/privacy", origin)).toBe("app");
    expect(linkAction("/terms#refunds", origin)).toBe("app");
    expect(linkAction("https://speakethos.com/about", origin)).toBe("app");
    expect(linkAction("https://www.speakethos.com/about", origin)).toBe("app");
    expect(linkAction("#top", origin)).toBe("app");
  });

  it("opens another site over the app, in the system browser's sheet", () => {
    expect(linkAction("https://openai.com/policies/privacy-policy", origin)).toBe("sheet");
    expect(linkAction("http://example.com", origin)).toBe("sheet");
    // A look-alike host is another site.
    expect(linkAction("https://speakethos.com.evil.test/", origin)).toBe("sheet");
  });

  it("hands mail and phone to iOS, and leaves nothing to act on alone", () => {
    expect(linkAction("mailto:hello@speakethos.com", origin)).toBe("system");
    expect(linkAction("tel:+61400000000", origin)).toBe("system");
    expect(linkAction("javascript:void(0)", origin)).toBeNull();
    expect(linkAction(null, origin)).toBeNull();
    expect(linkAction("", origin)).toBeNull();
    expect(linkAction("/x", "not a url")).toBeNull();
  });
});

describe("the web bundle", () => {
  it("imports no native plugin statically: each one loads inside the app only", () => {
    for (const file of ["lib/native.ts", "lib/native-rules.ts", "components/NativeShell.tsx", "lib/native-oauth.ts", "lib/native-shell.ts"]) {
      const src = readFileSync(file, "utf8");
      expect(src, file).not.toMatch(/^import[^;]*from\s+"@capacitor\//m);
    }
    // The layout mounts the shell; the shell's code is a dynamic import.
    expect(readFileSync("components/NativeShell.tsx", "utf8")).toContain('import("@/lib/native-shell")');
  });
});
