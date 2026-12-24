import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * Review R1-2: the wiring a visitor from TikTok or Instagram sees had no
 * test that could fail. These hold each screen to the rule its own
 * helpers are unit tested for (lib/in-app.ts `socialBrowser`,
 * lib/walk-carry.ts `takesCarriedWalk`); scripts/check-social-signup.mjs
 * walks the same screens on a build with real agents.
 */
const read = (f: string) => readFileSync(f, "utf8");
const flat = (s: string) => s.replace(/\s+/g, " ");

describe("Google's key in another app's browser (site audit F1)", () => {
  for (const [file, inside, google] of [
    ["components/AuthForm.tsx", "inApp", "showGoogle"],
    ["components/account/PutYourName.tsx", "inside", "google"],
    ["app/settings/account/page.tsx", "inApp", "showGoogle"],
  ]) {
    it(`${file} offers Google only outside one`, () => {
      const src = flat(read(file));
      expect(src).toContain(`const ${inside} = useSocialBrowser();`);
      expect(src).toContain(`const ${google} = googleOffered(native) && ${inside} === null;`);
      // Every Google key on the screen hangs on that one answer.
      expect(src).not.toMatch(/googleOffered\(native\)\s*(\?|&&\s*\()/);
    });
  }

  it("draws no Google key that does not hang on that answer", () => {
    const form = flat(read("components/AuthForm.tsx"));
    expect(form.match(/<Ways /g)).toHaveLength(2);
    expect(form.match(/<Ways [^>]*showGoogle=\{showGoogle\}/g)).toHaveLength(2);
    expect(form).not.toMatch(/<GoogleButton/);
    const ways = flat(read("components/auth/Ways.tsx"));
    expect(ways.match(/<GoogleButton/g)).toHaveLength(1);
    expect(ways).toMatch(/\{showGoogle \? <GoogleButton /);
    // The sheet on "Put your name on it", which asks the same of the same place.
    const sheet = flat(read("components/account/KeepIt.tsx"));
    expect(sheet).toMatch(/const ways = useWaysIn\(\);/);
    expect(sheet).toMatch(/\{ways\.google \? \(? ?<(?:button|GoogleButton)/);
  });

  it("says where Google works only for an account that exists (review R1-1)", () => {
    // The account ask: a new account, whose recording the browser that line
    // opens would not have.
    for (const f of ["components/account/PutYourName.tsx", "components/account/KeepIt.tsx", "app/welcome/FirstRun.tsx"]) expect(read(f), f).not.toMatch(/GOOGLE_IN_BROWSER/);
    const form = flat(read("components/AuthForm.tsx"));
    const shown = form.match(/\{([^{}]*)&& \(\s*<p[^>]*>\{GOOGLE_IN_BROWSER\}<\/p>/g) ?? [];
    expect(shown).toHaveLength(1);
    expect(shown[0]).toMatch(/inApp !== null && \(\(mode === "signin" && !walkHere\) \|\| signingIn\)/);
  });

  it("keeps it off a sign-in this browser's own new walk reached (review R2-4)", () => {
    const form = flat(read("components/AuthForm.tsx"));
    expect(form).toMatch(/const \[walkHere, setWalkHere\] = useState\(false\);/);
    // Read before paint with inApp (lib/use-in-app.ts), so the line never shows and goes.
    expect(form).toMatch(/useLayoutEffect\(\(\) => setWalkHere\(walkOnlyHere\(\)\), \[\]\);/);
  });

  it("says a met account's lines without Google where the card has no Google key (review R3-2)", () => {
    const form = flat(read("components/AuthForm.tsx"));
    // What went wrong is drawn through one thing, and that asks where it is.
    expect(form).toMatch(/const said: ReactNode = error === null \? null : existingLine\(error, inApp !== null\) === SIGN_IN_FAILED \? <SignInFailed \/> : curly\(existingLine\(error, inApp !== null\)\);/);
    expect(form).not.toMatch(/\{(?:curly\()?error\)?\}/);
    expect(form).toMatch(/line=\{asking \? asking\.line : signingIn \? <span [^>]*>\{curly\(existingLine\(EXISTING_COPY\.ask, inApp !== null\)\)\}<\/span>/);
    expect(form).not.toMatch(/\{(?:curly\()?EXISTING_COPY\.(ask|mismatch)\)?\}/);
  });

  it("puts the line in Settings' ways in where the Google row would be (review R1-6)", () => {
    const src = flat(read("app/settings/account/page.tsx"));
    expect(src).toMatch(/footer=\{!account\.google && googleOffered\(native\) && inApp !== null \? GOOGLE_IN_BROWSER : undefined\}/);
  });

  it("makes the in-app inbox's sign-in the quiet link, never the screen's button (review R1-5)", () => {
    const form = flat(read("components/AuthForm.tsx"));
    expect(form).toMatch(/action=\{sent\.thenSignIn && inApp !== null && !sent\.resent \? null : sent\.thenSignIn \? /);
    expect(form).toMatch(/quiet=\{sent\.thenSignIn && inApp !== null && !sent\.resent \? \{ href: signInHere, label: "Or sign in here" \} : undefined\}/);
    // And the page draws the one as the key and the other as the quiet one, or neither.
    const inbox = flat(read("components/auth/Inbox.tsx"));
    expect(inbox).toMatch(/\{action \? <KeyLink href=\{action\.href\}>\{action\.label\}<\/KeyLink> : null\}/);
    expect(inbox).toMatch(/\{quiet \? <KeyLink tone="quiet" href=\{quiet\.href\}>/);
  });
});

describe("the callback and the carried walk (site audit F2, review R1-3, R1-4, R2-1, R3-1)", () => {
  const src = flat(read("app/auth/callback/page.tsx"));

  it("takes the walk off the address before it waits for the session", () => {
    // What the call does is lib/walk-carry.test.ts's; here, that it is made, first.
    const strip = src.indexOf("dropWalkFromAddress(window);");
    expect(strip).toBeGreaterThan(-1);
    expect(strip).toBeLessThan(src.indexOf("const tried = readOAuthAttempt();"));
    expect(strip).toBeLessThan(src.indexOf("waitForAccount("));
    expect(src).not.toMatch(/history\.replaceState/);
  });

  it("writes it only through takesCarriedWalk, for the link that just confirmed the sign-up", () => {
    const calls = src.match(/takeWalkFromLink\([^)]*\)/g) ?? [];
    expect(calls).toEqual(["takeWalkFromLink(search)"]);
    expect(src).toMatch(/const confirmed = confirmsSignUp\(href, user\);/);
    expect(src).toMatch(
      /if \(takesCarriedWalk\(\{ native: isNativeApp\(\), fromLink, google: tried !== null, confirmed \}\)\) takeWalkFromLink\(search\);/
    );
    // Review R3-1: by the session in use, read after the wait, never by what the address holds.
    expect(src).toMatch(/const fromLink = sessionFromLink\(href, session\);/);
    expect(src).toMatch(/void signedInSession\(\)\.then\(async \(session\) => \{ if \(!live\) return; const user = session\?\.user \?\? null;/);
    expect(src).toMatch(
      /async function signedInSession\(\) \{ const db = supabaseBrowser\(\); if \(!db\) return null; const \{ data \} = await db\.auth\.getSession\(\)\.catch\(\(\) => \(\{ data: \{ session: null \} \}\)\); return data\.session \?\? null; \}/
    );
    expect(src).not.toMatch(/const linked =/);
    // `href` is the address as it opened, the session's hash in it.
    expect(src.indexOf("const href = window.location.href;")).toBeLessThan(src.indexOf("dropWalkFromAddress(window);"));
    // Written before the question whose answer it changes.
    expect(src.indexOf("takeWalkFromLink(search)")).toBeLessThan(src.indexOf("await finishedWithin()"));
  });

  it("keeps a new Google account's first touch through keepsGoogleTouch alone (review R2-2)", () => {
    const calls = src.match(/void keepFirstTouch\(\)/g) ?? [];
    expect(calls).toHaveLength(1);
    expect(src).toMatch(/if \(keepsGoogleTouch\(\{ fresh, google: tried !== null, resent: again \}\)\) void keepFirstTouch\(\);/);
  });
});
