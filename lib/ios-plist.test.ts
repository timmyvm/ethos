import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error: the setup's plist edits are plain JavaScript, run by node on the Mac.
import { APP_BOUND_DOMAINS, CAMERA_USE, MIC_USE, URL_SCHEME, ethosPlist, ethosProject, plistKeyXml, plistValue, setPlistKey } from "../scripts/ios-plist.mjs";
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

  it("keeps the template's own keys and orientations (the web app is not locked to portrait)", () => {
    expect(plistKeyXml(out, "UILaunchStoryboardName")).toBe("<string>LaunchScreen</string>");
    expect(plistKeyXml(out, "UIViewControllerBasedStatusBarAppearance")).toBe("<true/>");
    expect(plistKeyXml(out, "UISupportedInterfaceOrientations")).toContain("LandscapeLeft");
  });

  it("changes nothing the second time", () => {
    expect(ethosPlist(out)).toBe(out);
  });

  it("says every use of the camera, and claims only the recorder's video stays (review, #570)", () => {
    // Three paths reach the camera: Video on the recorder, Settings'
    // profile photo (components/picture/usePicture.tsx, uploaded) and
    // Upload's Take Video (app/upload/page.tsx, sent as it is).
    expect(CAMERA_USE).toMatch(/\bVideo\b/);
    expect(CAMERA_USE).toMatch(/profile photo/);
    expect(CAMERA_USE).toMatch(/upload/);
    expect(CAMERA_USE).not.toMatch(/\bonly\b/);
    expect(CAMERA_USE).toMatch(/recorder's video stays on your iPhone/);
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
