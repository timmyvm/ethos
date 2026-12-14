/**
 * What the iPhone app's Info.plist and Xcode project must say (DECISIONS
 * #570), and the small XML edits that make them say it. Pure functions:
 * scripts/ios-setup.mjs reads and writes the files, lib/ios-plist.test.ts
 * holds these to a template-shaped plist.
 *
 * The plist is Apple's XML property list. The edits work on its text and
 * touch only the keys named here, so everything Capacitor or Xcode wrote
 * stays as it was. Every value is written in full each run, so running
 * the setup twice changes nothing the second time.
 */

/**
 * The words iOS shows when the app first asks (COPY-RULES: the ledger,
 * plain and true). A recording leaves the phone to be scored (OpenAI turns
 * it into words, Anthropic writes the feedback; the AI consent sheet names
 * both), so the ask says it is sent (5.1.1(ii): "clearly and completely").
 */
export const MIC_USE = "Ethos records your voice and sends each recording to be transcribed and scored for pauses, pace and fillers.";
/* Every path to the camera in the app (the review of #570): Settings'
   profile photo (components/picture/usePicture.tsx) and Upload's Take
   Video (app/upload/page.tsx), both uploaded. The recorder's Video is
   never offered on an iPhone or iPad (lib/pose-client.ts videoOffered),
   so the ask names no Video choice the app doesn't have (5.1.1(ii),
   review fix F9). */
export const CAMERA_USE = "Ethos uses the camera when you take a profile photo or record a video to upload.";

/** The app's own scheme: Google's sign-in comes back on it (lib/native-oauth.ts APP_SCHEME). */
export const URL_SCHEME = "com.speakethos.app";

/**
 * App-bound domains: WKWebView runs a service worker only for these, and
 * with `limitsNavigationsToAppBoundDomains` the web view loads nothing
 * else. `localhost` is the app's own offline page (capacitor://localhost,
 * server.errorPath). At most 10.
 */
export const APP_BOUND_DOMAINS = ["speakethos.com", "www.speakethos.com", "localhost"];

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** A JS value as plist XML: string, boolean, array or plain object. */
export function plistValue(v, indent = "\t") {
  const inner = indent + "\t";
  if (typeof v === "boolean") return v ? "<true/>" : "<false/>";
  if (typeof v === "string") return `<string>${esc(v)}</string>`;
  if (Array.isArray(v)) {
    if (v.length === 0) return "<array/>";
    return `<array>\n${v.map((x) => `${inner}${plistValue(x, inner)}`).join("\n")}\n${indent}</array>`;
  }
  if (v && typeof v === "object") {
    const rows = Object.entries(v).map(([k, x]) => `${inner}<key>${esc(k)}</key>\n${inner}${plistValue(x, inner)}`);
    return rows.length ? `<dict>\n${rows.join("\n")}\n${indent}</dict>` : "<dict/>";
  }
  throw new Error(`plistValue: unsupported ${typeof v}`);
}

/**
 * The end index of the element that starts at `start` (a `<string>`,
 * `<true/>`, `<array>…</array>` with anything nested, and so on).
 */
function elementEnd(xml, start) {
  const open = /^<([A-Za-z]+)(\s*\/)?>/.exec(xml.slice(start));
  if (!open) throw new Error(`plist: no element at ${start}`);
  if (open[2]) return start + open[0].length;
  const name = open[1];
  let depth = 0;
  const tag = new RegExp(`<(/?)${name}(\\s*/)?>`, "g");
  tag.lastIndex = start;
  for (let m = tag.exec(xml); m; m = tag.exec(xml)) {
    if (m[2]) continue; // a self-closed one of the same name opens nothing
    depth += m[1] ? -1 : 1;
    if (depth === 0) return m.index + m[0].length;
  }
  throw new Error(`plist: <${name}> at ${start} never closes`);
}

/** The top-level dict's own keys, so a key inside a nested dict is never mistaken for one. */
function topKeyAt(xml, key) {
  const root = xml.indexOf("<dict>");
  if (root < 0) throw new Error("plist: no top-level <dict>");
  let i = root + "<dict>".length;
  for (;;) {
    const next = xml.indexOf("<", i);
    if (next < 0 || xml.startsWith("</dict>", next)) return null;
    if (!xml.startsWith("<key>", next)) {
      i = elementEnd(xml, next);
      continue;
    }
    const close = xml.indexOf("</key>", next);
    const name = xml.slice(next + 5, close);
    const valueStart = xml.indexOf("<", close + 6);
    const valueEnd = elementEnd(xml, valueStart);
    if (name === esc(key)) return { keyStart: next, valueStart, valueEnd };
    i = valueEnd;
  }
}

/** Set one top-level key, replacing its value or adding it before the dict closes. */
export function setPlistKey(xml, key, value) {
  const at = topKeyAt(xml, key);
  const v = plistValue(value);
  if (at) return xml.slice(0, at.valueStart) + v + xml.slice(at.valueEnd);
  const end = xml.lastIndexOf("</dict>");
  if (end < 0) throw new Error("plist: no closing </dict>");
  return `${xml.slice(0, end)}\t<key>${esc(key)}</key>\n\t${v}\n${xml.slice(end)}`;
}

/** Read one top-level key's raw XML value, or null. */
export function plistKeyXml(xml, key) {
  const at = topKeyAt(xml, key);
  return at ? xml.slice(at.valueStart, at.valueEnd) : null;
}

/**
 * Portrait only, on an iPhone and on an iPad's compatibility frame (audit
 * I2): every screen is laid out and checked as a portrait phone (the 33
 * gates, STATE.md Checks), and a landscape phone would put the recorder,
 * the tab bar and the sheets in 390pt of height.
 */
export const ORIENTATIONS = ["UIInterfaceOrientationPortrait"];

/** Everything Ethos's Info.plist holds beyond Capacitor's template. */
export const ETHOS_PLIST = {
  CFBundleDisplayName: "Ethos",
  NSMicrophoneUsageDescription: MIC_USE,
  NSCameraUsageDescription: CAMERA_USE,
  CFBundleURLTypes: [{ CFBundleURLName: URL_SCHEME, CFBundleURLSchemes: [URL_SCHEME] }],
  WKAppBoundDomains: APP_BOUND_DOMAINS,
  UISupportedInterfaceOrientations: ORIENTATIONS,
  "UISupportedInterfaceOrientations~ipad": ORIENTATIONS,
  // HTTPS only, which is exempt: TestFlight stops asking about export rules.
  ITSAppUsesNonExemptEncryption: false,
};

export function ethosPlist(xml) {
  return Object.entries(ETHOS_PLIST).reduce((x, [k, v]) => setPlistKey(x, k, v), xml);
}

/**
 * The app's entitlements (native/ios/App/App/App.entitlements, copied in by
 * scripts/ios-setup.mjs): Sign in with Apple. Relative to ios/App, as Xcode
 * reads CODE_SIGN_ENTITLEMENTS.
 */
export const ENTITLEMENTS = "App/App.entitlements";

/**
 * The Xcode project:
 *   - iPhone only (TARGETED_DEVICE_FAMILY 1; the template says "1,2"). The
 *     web app is a 430pt column; an iPad runs the iPhone build in its
 *     compatibility frame, and the store asks no iPad pictures.
 *   - The entitlements file on the App target's Debug and Release builds,
 *     after each of its `INFOPLIST_FILE` lines (design.md B4). That is what
 *     a Mac's Xcode signs with; CI archives unsigned and ios.yml puts the
 *     same file on the archive before Apple's cloud signing.
 * Any CODE_SIGN_ENTITLEMENTS already there goes first, so a second run
 * leaves the file as the first one did.
 */
export function ethosProject(pbxproj) {
  return pbxproj
    .replace(/TARGETED_DEVICE_FAMILY = "?[0-9,]+"?;/g, "TARGETED_DEVICE_FAMILY = 1;")
    .replace(/^[ \t]*CODE_SIGN_ENTITLEMENTS = [^;\n]*;\n/gm, "")
    .replace(/^([ \t]*)INFOPLIST_FILE = App\/Info\.plist;\n/gm, (line, indent) => `${line}${indent}CODE_SIGN_ENTITLEMENTS = ${ENTITLEMENTS};\n`);
}
