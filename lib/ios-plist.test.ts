import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error: the setup's plist edits are plain JavaScript, run by node on the Mac.
import { APP_BOUND_DOMAINS, CAMERA_USE, ENTITLEMENTS, MIC_USE, ORIENTATIONS, URL_SCHEME, ethosPlist, ethosProject, plistKeyXml, plistValue, setPlistKey } from "../scripts/ios-plist.mjs";
import capacitorConfig from "../capacitor.config";
import { APP_SCHEME } from "./native-oauth";
import { BANNED_PHRASES, gymWord } from "./register";

/*
 * The iPhone app's Info.plist and Xcode project (#570), as
 * scripts/ios-setup.mjs leaves them. The fixture is the shape of
 * Capacitor 9's template plist (@capacitor/cli assets/ios-spm-template).
 */
const TEMPLATE = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>CFBundleDevelopmentRegion</key>
	<string>en</string>
	<key>CFBundleDisplayName</key>
	<string>My App</string>
	<key>CFBundleExecutable</key>
	<string>$(EXECUTABLE_NAME)</string>
	<key>LSRequiresIPhoneOS</key>
	<true/>
	<key>UIApplicationSceneManifest</key>
	<dict>
		<key>UIApplicationSupportsMultipleScenes</key>
		<false/>
	</dict>
	<key>UILaunchStoryboardName</key>
	<string>LaunchScreen</string>
	<key>UISupportedInterfaceOrientations</key>
	<array>
		<string>UIInterfaceOrientationPortrait</string>
		<string>UIInterfaceOrientationLandscapeLeft</string>
		<string>UIInterfaceOrientationLandscapeRight</string>
	</array>
	<key>UIViewControllerBasedStatusBarAppearance</key>
	<true/>
</dict>
</plist>
`;

describe("plistValue", () => {
  it("writes strings, booleans, arrays and dicts as Apple's XML, escaped", () => {
    expect(plistValue("a < b & c")).toBe("<string>a &lt; b &amp; c</string>");
    expect(plistValue(false)).toBe("<false/>");
    expect(plistValue([])).toBe("<array/>");
    expect(plistValue({ A: ["x"] })).toBe("<dict>\n\t\t<key>A</key>\n\t\t<array>\n\t\t\t<string>x</string>\n\t\t</array>\n\t</dict>");
  });
});

describe("setPlistKey", () => {
  it("replaces a top-level key's value and leaves every other key as it was", () => {
    const out = setPlistKey(TEMPLATE, "CFBundleDisplayName", "Ethos");
    expect(plistKeyXml(out, "CFBundleDisplayName")).toBe("<string>Ethos</string>");
    expect(out.replace("<string>Ethos</string>", "<string>My App</string>")).toBe(TEMPLATE);
  });

  it("adds a missing key before the top-level dict closes, never inside a nested one", () => {
    const out = setPlistKey(TEMPLATE, "UIApplicationSupportsMultipleScenes", true);
    // The nested key is untouched; a top-level one of that name is added.
    expect(out).toContain("<key>UIApplicationSupportsMultipleScenes</key>\n\t\t<false/>");
    expect(out.trimEnd().endsWith("<key>UIApplicationSupportsMultipleScenes</key>\n\t<true/>\n</dict>\n</plist>")).toBe(true);
  });

  it("replaces a nested value whole", () => {
    const out = setPlistKey(TEMPLATE, "UISupportedInterfaceOrientations", ["UIInterfaceOrientationPortrait"]);
    expect(plistKeyXml(out, "UISupportedInterfaceOrientations")).toBe(
      "<array>\n\t\t<string>UIInterfaceOrientationPortrait</string>\n\t</array>"
    );
    expect(out).not.toContain("LandscapeLeft");
  });
});

describe("ethosPlist", () => {
  const out = ethosPlist(TEMPLATE);

  it("names the app Ethos and says what the mic and camera are for", () => {
    expect(plistKeyXml(out, "CFBundleDisplayName")).toBe("<string>Ethos</string>");
    expect(plistKeyXml(out, "NSMicrophoneUsageDescription")).toBe(`<string>${MIC_USE}</string>`);
    expect(plistKeyXml(out, "NSCameraUsageDescription")).toBe(`<string>${CAMERA_USE}</string>`);
  });

  it("registers the scheme Google's sign-in comes back on, the one lib/native-oauth.ts sends", () => {
    expect(URL_SCHEME).toBe(APP_SCHEME);
    expect(plistKeyXml(out, "CFBundleURLTypes")).toContain(`<string>${APP_SCHEME}</string>`);
  });

  it("binds the site and the offline page as app-bound domains, ten at most", () => {
    expect(APP_BOUND_DOMAINS).toEqual(["speakethos.com", "www.speakethos.com", "localhost"]);
    expect(APP_BOUND_DOMAINS.length).toBeLessThanOrEqual(10);
    for (const d of APP_BOUND_DOMAINS) expect(plistKeyXml(out, "WKAppBoundDomains")).toContain(`<string>${d}</string>`);
    expect(plistKeyXml(out, "ITSAppUsesNonExemptEncryption")).toBe("<false/>");
  });

  it("keeps the template's own keys", () => {
    expect(plistKeyXml(out, "UILaunchStoryboardName")).toBe("<string>LaunchScreen</string>");
    expect(plistKeyXml(out, "UIViewControllerBasedStatusBarAppearance")).toBe("<true/>");
  });

  it("is portrait only, on an iPhone and in an iPad's compatibility frame (audit I2)", () => {
    expect(ORIENTATIONS).toEqual(["UIInterfaceOrientationPortrait"]);
    const withPad = setPlistKey(TEMPLATE, "UISupportedInterfaceOrientations~ipad", [
      "UIInterfaceOrientationPortrait",
      "UIInterfaceOrientationPortraitUpsideDown",
      "UIInterfaceOrientationLandscapeLeft",
      "UIInterfaceOrientationLandscapeRight",
    ]);
    const locked = ethosPlist(withPad);
    for (const key of ["UISupportedInterfaceOrientations", "UISupportedInterfaceOrientations~ipad"]) {
      expect(plistKeyXml(locked, key)).toBe("<array>\n\t\t<string>UIInterfaceOrientationPortrait</string>\n\t</array>");
    }
    expect(locked).not.toMatch(/Landscape|UpsideDown/);
  });

  it("changes nothing the second time", () => {
    expect(ethosPlist(out)).toBe(out);
  });

  it("says every use of the camera the app has, and no Video choice it doesn't (review, #570; F9)", () => {
    // Two paths reach the camera in the app: Settings' profile photo
    // (components/picture/usePicture.tsx, uploaded) and Upload's Take
    // Video (app/upload/page.tsx, sent as it is). The recorder's Video is
    // never offered on an iPhone or iPad (lib/pose-client.ts videoOffered).
    expect(CAMERA_USE).toMatch(/profile photo/);
    expect(CAMERA_USE).toMatch(/upload/);
    expect(CAMERA_USE).not.toMatch(/\bVideo\b|choose|recorder/);
    expect(CAMERA_USE).not.toMatch(/\bonly\b/);
  });

  it("says the mic's recording leaves the phone to be scored (5.1.1(ii))", () => {
    expect(MIC_USE).toMatch(/records your voice/);
    expect(MIC_USE).toMatch(/\bsends\b/);
    expect(MIC_USE).toMatch(/transcribed and scored/);
    expect(plistKeyXml(out, "NSMicrophoneUsageDescription")).toBe(`<string>${MIC_USE}</string>`);
  });

  it("words the permission asks by COPY-RULES: no em dash, no banned word", () => {
    for (const line of [MIC_USE, CAMERA_USE]) {
      expect(line).not.toMatch(/—/);
      expect(gymWord(line), line).toBeNull();
      for (const w of BANNED_PHRASES) expect(line.toLowerCase(), line).not.toContain(w);
    }
  });
});

describe("ethosProject", () => {
  it("makes the target iPhone only, and is safe twice", () => {
    const pbx = 'TARGETED_DEVICE_FAMILY = "1,2";\n\t\t\t\tSWIFT_VERSION = 5.0;\nTARGETED_DEVICE_FAMILY = "1,2";';
    const out = ethosProject(pbx);
    expect(out).toBe("TARGETED_DEVICE_FAMILY = 1;\n\t\t\t\tSWIFT_VERSION = 5.0;\nTARGETED_DEVICE_FAMILY = 1;");
    expect(ethosProject(out)).toBe(out);
  });

  // The App target's two build configurations, as Capacitor 9's template
  // has them (ios-spm-template.tar.gz, App/App.xcodeproj/project.pbxproj
  // lines 290 to 330), less the keys the edit never reads.
  const block = (name: string) => `\t\t504EC3171FED79650016851F /* ${name} */ = {
\t\t\tisa = XCBuildConfiguration;
\t\t\tbuildSettings = {
\t\t\t\tASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;
\t\t\t\tCODE_SIGN_STYLE = Automatic;
\t\t\t\tCURRENT_PROJECT_VERSION = 1;
\t\t\t\tINFOPLIST_FILE = App/Info.plist;
\t\t\t\tIPHONEOS_DEPLOYMENT_TARGET = 16.0;
\t\t\t\tPRODUCT_BUNDLE_IDENTIFIER = com.speakethos.app;
\t\t\t\tTARGETED_DEVICE_FAMILY = "1,2";
\t\t\t};
\t\t\tname = ${name};
\t\t};
`;
  const template = block("Debug") + block("Release");

  it("signs the App target with the entitlements file, in Debug and Release (design.md B4)", () => {
    const out = ethosProject(template);
    const lines = out.split("\n").filter((l: string) => l.includes("CODE_SIGN_ENTITLEMENTS"));
    expect(lines).toEqual(["\t\t\t\tCODE_SIGN_ENTITLEMENTS = App/App.entitlements;", "\t\t\t\tCODE_SIGN_ENTITLEMENTS = App/App.entitlements;"]);
    expect(out).toContain("INFOPLIST_FILE = App/Info.plist;\n\t\t\t\tCODE_SIGN_ENTITLEMENTS = App/App.entitlements;\n");
    expect(ENTITLEMENTS).toBe("App/App.entitlements");
  });

  it("writes the entitlements line once per configuration however often it runs", () => {
    const once = ethosProject(template);
    expect(ethosProject(once)).toBe(once);
    expect(ethosProject(ethosProject(once))).toBe(once);
    // One a Mac's Xcode moved (it sorts build settings) is replaced, never doubled.
    const sorted = once.replace(/\n\t\t\t\tCODE_SIGN_ENTITLEMENTS = App\/App\.entitlements;/g, "").replace(/(\t\t\t\tCODE_SIGN_STYLE)/g, "\t\t\t\tCODE_SIGN_ENTITLEMENTS = App/App.entitlements;\n$1");
    expect(ethosProject(sorted)).toBe(once);
  });
});

/*
 * Sign in with Apple's entitlement (plan 3.2 N, design.md B4). The file is
 * copied into ios/ by scripts/ios-setup.mjs, named in the Xcode project by
 * ethosProject, and put on the unsigned archive by ios.yml before Apple's
 * cloud signing, which keeps the archive's entitlements (#572).
 */
describe("the entitlements", () => {
  const ent = readFileSync("native/ios/App/App/App.entitlements", "utf8");

  it("ask for Sign in with Apple, Default, and nothing else", () => {
    expect(plistKeyXml(ent, "com.apple.developer.applesignin")).toBe("<array>\n\t\t<string>Default</string>\n\t</array>");
    expect(ent.match(/<key>/g)).toHaveLength(1);
  });

  it("sit where the project setting points once ios-setup copies native/ios over ios/", () => {
    expect(`native/ios/App/${ENTITLEMENTS}`).toBe("native/ios/App/App/App.entitlements");
  });
});

/*
 * The web view's browser manners and the purchase plugin's setting
 * (capacitor.config.ts; cap sync copies them into the app's
 * capacitor.config.json, which ios.yml checks again on the Mac).
 */
describe("capacitor.config.ts", () => {
  it("turns long-press link previews off (4.2: Safari's card with the site's address)", () => {
    expect(capacitorConfig.ios?.allowsLinkPreview).toBe(false);
  });

  it("writes pinch zoom off rather than trusting the default (C14)", () => {
    expect(capacitorConfig.ios?.zoomEnabled).toBe(false);
  });

  it("leaves finishing a purchase to the page, after the server has answered", () => {
    expect((capacitorConfig.plugins?.NativePurchases as { autoFinishTransactions?: boolean } | undefined)?.autoFinishTransactions).toBe(false);
  });

  it("keeps the shell's agent, which every app branch on the page reads", () => {
    expect(capacitorConfig.ios?.appendUserAgent).toBe("EthosApp/1.0");
  });
});

describe("the launch screen", () => {
  it("stands Demos's face where the web splash does: 128pt, centre at 0.47 of the height less 23.5", () => {
    const sb = readFileSync("native/ios/App/App/Base.lproj/LaunchScreen.storyboard", "utf8");
    expect(sb).toContain('image="SplashFace"');
    expect(sb).toMatch(/firstAttribute="centerY"[^>]*multiplier="0\.94" constant="-23\.5"/);
    expect(sb).toContain('<constraint firstAttribute="width" constant="128"');
    expect(sb).toContain('<color key="backgroundColor" name="SplashGround"/>');
    const ground = JSON.parse(readFileSync("native/ios/App/App/Assets.xcassets/SplashGround.colorset/Contents.json", "utf8"));
    const hex = (c: { color: { components: Record<string, string> } }) =>
      ["red", "green", "blue"].map((k) => c.color.components[k]).join("");
    expect(hex(ground.colors[0])).toBe("0xFF0xFF0xFF");
    expect(hex(ground.colors[1])).toBe("0x120x120x12");
  });
});

/*
 * Ethos's own Swift joins the build as a local Capacitor plugin package
 * (plan 3.1; design.md C), never as edits to project.pbxproj. Held with
 * the Capacitor CLI's own functions, so a rename that `npx cap sync ios`
 * would no longer wire in fails here, not 15 minutes into CI. (Run once
 * by hand on 14 Dec: `cap add ios`, ios-setup, `cap sync ios`, ios-setup,
 * as ios.yml does, wrote `.package(name: "EthosNative", path:
 * "../../../native/ethos-native")` into CapApp-SPM and listed
 * EthosNativePlugin in packageClassList.)
 */
describe("the local plugin package (native/ethos-native)", () => {
  const require = createRequire(import.meta.url);
  type Plugin = { id: string; name: string; rootPath: string; manifest?: { ios?: { src?: string } }; ios?: { name: string; type: number; path: string } };
  const cli = {
    plugin: require("@capacitor/cli/dist/plugin") as {
      fixName: (name: string) => string;
      getDependencies: (config: { app: { package: Record<string, unknown> } }) => string[];
      resolvePlugin: (config: { app: { rootDir: string } }, name: string) => Promise<Plugin | null>;
    },
    ios: require("@capacitor/cli/dist/ios/common") as { resolvePlugin: (p: Plugin) => Promise<Plugin | null> },
    iosplugin: require("@capacitor/cli/dist/util/iosplugin") as {
      getPluginFiles: (plugins: Plugin[]) => Promise<string[]>;
      findPluginClasses: (files: string[]) => Promise<string[]>;
    },
    pkg: require("@capacitor/cli/dist/util/capacitor-package") as {
      findCapacitorDependencyVersion: (content: string) => string | undefined;
      rewriteCapacitorDependency: (content: string, capacitorPath: string, fromDir: string) => string;
      patchPackageSwiftDeploymentTarget: (content: string, ios: string) => { changed: boolean };
    },
  };
  const root = JSON.parse(readFileSync("package.json", "utf8"));
  const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
  const swiftPackage = readFileSync("native/ethos-native/Package.swift", "utf8");

  it("is a devDependency on the folder, linked in the lockfile", () => {
    expect(root.devDependencies["ethos-native"]).toBe("file:native/ethos-native");
    expect(lock.packages["node_modules/ethos-native"]).toEqual({ resolved: "native/ethos-native", link: true });
    expect(cli.plugin.getDependencies({ app: { package: root } })).toContain("ethos-native");
  });

  it("is a core iOS plugin to the CLI, read from its ios folder", async () => {
    const found = await cli.plugin.resolvePlugin({ app: { rootDir: process.cwd() } }, "ethos-native");
    expect(found?.manifest?.ios?.src).toBe("ios");
    const ios = await cli.ios.resolvePlugin(found!);
    expect(ios?.ios).toEqual({ name: "EthosNative", type: 0, path: "ios" });
  });

  it("names its Swift package and product what the CLI writes into CapApp-SPM", () => {
    // CapApp-SPM gets `.package(name: X, path:)` and `.product(name: X, package: X)`, X = fixName(id).
    expect(cli.plugin.fixName("ethos-native")).toBe("EthosNative");
    expect(swiftPackage).toMatch(/Package\(\s*name: "EthosNative"/);
    expect(swiftPackage).toMatch(/\.library\(\s*name: "EthosNative"/);
    expect(swiftPackage).toContain('path: "ios/Sources/EthosNativePlugin"');
  });

  it("registers exactly one class, the plugin, for the bridge", async () => {
    const found = await cli.ios.resolvePlugin((await cli.plugin.resolvePlugin({ app: { rootDir: process.cwd() } }, "ethos-native"))!);
    const files = await cli.iosplugin.getPluginFiles([found!]);
    expect(files.length).toBeGreaterThan(0);
    expect(await cli.iosplugin.findPluginClasses(files)).toEqual(["EthosNativePlugin"]);
  });

  it("names the store's and the reminder's classes as cap sync will list them", async () => {
    for (const [name, cls] of [
      ["@capgo/native-purchases", "NativePurchasesPlugin"],
      ["@capacitor/local-notifications", "LocalNotificationsPlugin"],
    ] as const) {
      const found = await cli.ios.resolvePlugin((await cli.plugin.resolvePlugin({ app: { rootDir: process.cwd() } }, name))!);
      const files = await cli.iosplugin.getPluginFiles([found!]);
      expect(await cli.iosplugin.findPluginClasses(files)).toContain(cls);
    }
  });

  it("depends on Capacitor in the form cap sync points at the app's own copy", () => {
    expect(cli.pkg.findCapacitorDependencyVersion(swiftPackage)).toBe("9.0.0");
    const out = cli.pkg.rewriteCapacitorDependency(swiftPackage, "/x/ios/App/CapApp-SPM/symlinks/capacitor-ios", "/x/native/ethos-native");
    expect(out).toContain('.package(name: "capacitor-ios", path: "../../ios/App/CapApp-SPM/symlinks/capacitor-ios")');
    expect(out).toContain('.product(name: "Capacitor", package: "capacitor-ios")');
    expect(out).not.toContain("github.com/ionic-team");
  });

  it("targets the app's iOS (16), so SwiftPM resolves it without a bump", () => {
    expect(swiftPackage).toContain("platforms: [.iOS(.v16)]");
    expect(cli.pkg.patchPackageSwiftDeploymentTarget(swiftPackage, "16.0").changed).toBe(false);
  });

  it("offers the page ping, capabilities and Sign in with Apple, and nothing it does not implement", () => {
    const swift = readFileSync("native/ethos-native/ios/Sources/EthosNativePlugin/EthosNativePlugin.swift", "utf8");
    const listed = [...swift.matchAll(/CAPPluginMethod\(name: "(\w+)"/g)].map((m) => m[1]);
    expect(listed).toEqual(["ping", "capabilities", "signInWithApple"]);
    for (const name of listed) expect(swift).toMatch(new RegExp(`@objc public func ${name}\\(_ call: CAPPluginCall\\)`));
    expect(swift).toContain('public let jsName = "EthosNative"');
    expect(swift).toContain('call.resolve(["appleSignIn": true');
  });

  it("asks Apple for the name and email, with the page's hashed nonce", () => {
    const swift = readFileSync("native/ethos-native/ios/Sources/EthosNativePlugin/AppleSignIn.swift", "utf8");
    expect(swift).toContain("request.requestedScopes = [.fullName, .email]");
    expect(swift).toContain("request.nonce = nonce");
    for (const key of ["identityToken", "authorizationCode", "user", "email", "givenName", "familyName"]) expect(swift).toContain(`"${key}"`);
  });

  it("ships a privacy manifest with no tracking and no required-reason API, as a package resource", () => {
    const manifest = readFileSync("native/ethos-native/ios/Sources/EthosNativePlugin/PrivacyInfo.xcprivacy", "utf8");
    expect(plistKeyXml(manifest, "NSPrivacyTracking")).toBe("<false/>");
    for (const key of ["NSPrivacyTrackingDomains", "NSPrivacyCollectedDataTypes", "NSPrivacyAccessedAPITypes"]) {
      expect(plistKeyXml(manifest, key)).toBe("<array/>");
    }
    expect(swiftPackage).toContain('resources: [.copy("PrivacyInfo.xcprivacy")]');
  });

  it("pins the native plugins the binary compiles in to exact versions", () => {
    expect(root.dependencies["@capgo/native-purchases"]).toBe("9.0.1");
    expect(root.dependencies["@capacitor/local-notifications"]).toBe("9.0.0");
  });
});

/*
 * The build (.github/workflows/ios.yml), held where a test can: the
 * version scheme (#573), and the order that keeps Sign in with Apple's
 * entitlement through Apple's cloud signing (#572, design.md B4). The
 * steps themselves run only on GitHub's Mac.
 */
describe("ios.yml", () => {
  const yml = readFileSync(".github/workflows/ios.yml", "utf8");
  const step = (name: string) => {
    const at = yml.indexOf(`- name: ${name}`);
    expect(at, name).toBeGreaterThan(0);
    return at;
  };

  it("builds 0.6 for TestFlight, and 1.0.0 only when the App Store build is asked for", () => {
    expect(yml).toContain("APP_VERSION: ${{ inputs.release && '1.0.0' || '0.6' }}");
    expect(yml).toMatch(/release:\n\s+description: "The App Store build: version 1\.0\.0 instead of 0\.6"\n\s+type: boolean\n\s+default: false/);
  });

  it("signs the unsigned archive with the entitlements, checks them, and only then exports", () => {
    const archive = step("Archive, unsigned");
    const ent = step("Put the entitlements on the archive");
    const sign = step("Sign for the App Store, and check the entitlement survived");
    const upload = step("Upload to TestFlight");
    expect(archive).toBeLessThan(ent);
    expect(ent).toBeLessThan(sign);
    expect(sign).toBeLessThan(upload);
    expect(yml).toContain("ENTITLEMENTS: native/ios/App/App/App.entitlements");
    expect(yml).toContain('codesign --force --sign - --timestamp=none --entitlements "$ENTITLEMENTS" "$APP"');
    // Read back twice: from the archive, and from the app Apple signed.
    expect(yml.match(/grep -q com\.apple\.developer\.applesignin/g)).toHaveLength(2);
  });

  it("checks both plugins are registered for the bridge, and the web view's settings", () => {
    const check = step("Check the project is Ethos's");
    expect(check).toBeLessThan(step("Archive, unsigned"));
    expect(yml).toContain("for CLASS in EthosNativePlugin NativePurchasesPlugin LocalNotificationsPlugin; do");
    for (const key of ["ios.allowsLinkPreview", "ios.zoomEnabled", "plugins.NativePurchases.autoFinishTransactions"]) expect(yml).toContain(`"${key}"`);
  });

  it("opens every build on an iPad, in a job of its own that can never hold up an upload", () => {
    const ipad = yml.indexOf("\n  ipad:\n");
    expect(ipad).toBeGreaterThan(step("Upload to TestFlight"));
    expect(yml.slice(ipad)).not.toContain("needs:");
    expect(yml.slice(ipad)).toMatch(/runs-on: macos-26\n\s+timeout-minutes: 30/);
    expect(step("Open it on an iPad")).toBeGreaterThan(step("Build it for the simulator"));
    expect(step("Build it for the simulator")).toBeGreaterThan(ipad);
    expect(yml).toContain('xcrun simctl io "$UDID" screenshot "$SHOTS/1-launch.png"');
    expect(yml).toContain("uses: actions/upload-artifact@v4");
  });

  it("builds on every change to the entitlements and the plugin", () => {
    expect(yml).toMatch(/paths:\n\s+- capacitor\.config\.ts\n\s+- native\/\*\*/);
  });
});
