import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Every screen you can reach by tapping has a way back off it
 * (DECISIONS #279).
 *
 * The bug this exists to stop: `components/Nav.tsx` keeps a `BARE` list
 * of routes that draw no tab bar, on the good argument that one
 * instruction and one button should not sit under three ways to not
 * press it. Put a screen there with nothing at its top left and the only
 * control on the page is the one that goes deeper: the browser gesture
 * becomes the product's back button.
 *
 * That is what `/practice/<trait>` shipped with. `back` was
 * `i > 0 ? () => go(i - 1) : undefined`, so the FIRST screen, the one
 * you land on from a tap on Today, was the one with no exit.
 *
 * Source-level rather than rendered, because the failure is structural:
 * a screen that forgets the prop, not a screen that renders it wrong.
 */

/** Routes in Nav's BARE list that a tap from inside the app can reach. */
const TAPPABLE_BARE_SCREENS = [
  "app/practice/[trait]/page.tsx",
  "app/boss/page.tsx",
  "app/hostile/page.tsx",
  // B10: the two auth screens off the bar, each with its literal back.
  "app/auth/forgot/page.tsx",
  "app/auth/reset/page.tsx",
  // B11: the marketing pages find their way back (A2's matcher reads
  // the route group out of the path).
  "app/(marketing)/about/page.tsx",
  "app/(marketing)/privacy/page.tsx",
  "app/(marketing)/terms/page.tsx",
  // Tester mode's door, back to the introduction or Settings.
  "app/tester/page.tsx",
];

/**
 * Detail screens beneath a tab that hide the bar (Nav's DETAIL list,
 * round 2): one lesson, under Lessons. Its route is the tab's plus a
 * segment, so it is checked against DETAIL rather than BARE.
 */
const TAPPABLE_DETAIL_SCREENS = ["app/lessons/[id]/page.tsx", "app/say/test/page.tsx"];

/** Pages the server answers with a title and nothing else, or that are one of several screens at a time: what is on them is this. */
const DRAWN_BY: Record<string, string | string[]> = {
  "app/hostile/page.tsx": ["Floor", "Verdict", "Notes", "NoRound", "NoSignal"].map((c) => `components/hostile/${c.replace("NoSignal", "NoRound")}.tsx#${c}`),
  "app/practice/[trait]/page.tsx": "components/lessons/SkillWalk.tsx",
  "app/lessons/[id]/page.tsx": "components/lessons/OneLesson.tsx",
};
/** What is on a page, in source: one for each screen it can be. */
function screens(file: string): string[] {
  const page = readFileSync(file, "utf8");
  const by = DRAWN_BY[file];
  if (!by) return [page];
  return [by].flat().map((one) => {
    const [at, name = at.split("/").at(-1)!.replace(".tsx", "")] = one.split("#");
    expect(page, `${file} no longer draws ${name}`).toMatch(new RegExp(`<${name}\\s`));
    const source = readFileSync(at, "utf8");
    /* two of them in one file: each from its own name to the next */
    return one.includes("#") ? source.slice(source.indexOf(`export function ${name}(`)).split(/\n(?=export function |function )/)[0] : source;
  });
}
const drawn = (file: string): string => screens(file).join("\n");

/**
 * The route a page file serves: route groups (`(marketing)`) are not in
 * the URL, so they drop out, and the BARE list holds first segments.
 *   "app/practice/[trait]/page.tsx" -> "/practice"
 *   "app/(marketing)/about/page.tsx" -> "/about"
 */
function routeOf(file: string): string {
  const segments = file
    .split("/")
    .slice(1, -1)
    .filter((s) => !/^\(.*\)$/.test(s));
  return `/${segments[0] ?? ""}`;
}

/** Where a way out may go: a tab, or a screen people leave from. */
const DESTINATIONS = "(|games|history|you|lessons|settings|signin|about)";

/**
 * Any of the spellings the app actually uses: the walk's onBack prop
 * (components/press/Walk.tsx), a Link back to a tab or a known screen, a router push to one,
 * ScreenHeader's `back={{ href: "/…" }}` (or `back={BACK}`, for a page that
 * draws its header in more than one state), or a `<BackLink href="/…">`.
 */
function hasWayOut(source: string): boolean {
  return (
    /onBack=\{/.test(source) ||
    (new RegExp(`const BACK = \\{ href: "\\/${DESTINATIONS}[/"]`).test(source) && /back=\{BACK\}/.test(source)) ||
    new RegExp(`href="\\/${DESTINATIONS}"`).test(source) ||
    new RegExp(`router\\.push\\("\\/${DESTINATIONS}"\\)`).test(source) ||
    /back=\{\{\s*href:\s*["'`]\/[^"'`]*["'`]/.test(source) ||
    /* wherever they came from, and a tab where that is not known (lib/back-from.ts) */
    /<ScreenHeader\b[^>]*\bback=\{backFrom\(/.test(source) ||
    /<BackLink\b[^>]*\bhref=(?:["'`]\/|\{)/.test(source) ||
    /* a screen that is a flow of its own (components/press/Flow.tsx): the mark at its top left */
    /<FlowBar\b[^>]*\bon(?:Close|Back)=\{/.test(source)
  );
}

describe("the way-out reader", () => {
  it("drops route groups from the route", () => {
    expect(routeOf("app/practice/[trait]/page.tsx")).toBe("/practice");
    expect(routeOf("app/(marketing)/about/page.tsx")).toBe("/about");
    expect(routeOf("app/(auth)/signin/page.tsx")).toBe("/signin");
  });

  it("reads every spelling of a way back", () => {
    expect(hasWayOut('<ScreenHeader title="Shop" back={{ href: "/you", label: "You" }} />')).toBe(true);
    expect(hasWayOut('const BACK = { href: "/settings/account", label: "Account" };\n<ScreenHeader back={BACK} />')).toBe(true);
    expect(hasWayOut('const BACK = { href: "/settings/account", label: "Account" };\n<ScreenHeader />')).toBe(false);
    expect(hasWayOut('<BackLink href="/lessons" label="Lessons" />')).toBe(true);
    expect(hasWayOut("<BackLink href={backTo} label={label} />")).toBe(true);
    expect(hasWayOut('<Link href="/settings">Settings</Link>')).toBe(true);
    expect(hasWayOut('<Link href="/signin">Sign in</Link>')).toBe(true);
    expect(hasWayOut('<Link href="/about">Ethos</Link>')).toBe(true);
    expect(hasWayOut('router.push("/history")')).toBe(true);
    expect(hasWayOut('<ScreenHeader back={backFrom(from, "lessons")} title={lesson.title} />')).toBe(true);
    expect(hasWayOut("<Walk step={step} onNext={next} onBack={back} />")).toBe(true);
    expect(hasWayOut("<FlowBar onClose={leave} />")).toBe(true);
    expect(hasWayOut("<FlowBar progress={0.4} />")).toBe(false);
    expect(hasWayOut('<Link href="/rep">Record</Link>')).toBe(false);
  });
});

describe("no screen is a dead end", () => {
  it("keeps the BARE list in sync with this test's own list", () => {
    const nav = readFileSync("components/Nav.tsx", "utf8");
    const bare = nav.slice(nav.indexOf("const BARE"), nav.indexOf("const DETAIL"));
    for (const file of TAPPABLE_BARE_SCREENS) {
      const route = routeOf(file);
      expect(bare, `${route} is no longer in BARE`).toContain(`"${route}"`);
    }
  });

  it("keeps the DETAIL list in sync with this test's own list", () => {
    const nav = readFileSync("components/Nav.tsx", "utf8");
    const detail = nav.slice(nav.indexOf("const DETAIL"), nav.indexOf("export function Nav"));
    for (const file of TAPPABLE_DETAIL_SCREENS) {
      const route = routeOf(file);
      expect(detail, `${route}/… no longer hides the bar`).toContain(`"${route}"`);
    }
  });

  for (const file of [...TAPPABLE_BARE_SCREENS, ...TAPPABLE_DETAIL_SCREENS]) {
    it(`gives ${file} a control that leaves it`, () => {
      for (const source of screens(file)) expect(hasWayOut(source), `${file} has no way out`).toBe(true);
    });
  }

  /**
   * The specific regression: a conditional back whose false branch is
   * `undefined` leaves the first step of a walk with nothing on it.
   */
  it("never hands a walk an undefined back on the first step", () => {
    for (const file of [...TAPPABLE_BARE_SCREENS, ...TAPPABLE_DETAIL_SCREENS]) {
      const source = drawn(file);
      expect(
        /const back =[^;]*:\s*undefined/.test(source),
        `${file} falls back to undefined, so its first screen has no exit`
      ).toBe(false);
    }
  });

  it("leaves a skill from its first screen by the arrow, and from its last by the key", () => {
    const walk = drawn("app/practice/[trait]/page.tsx");
    expect(walk).toMatch(/const back = \(\) => \{[^}]*at === 0 \? leave\(\) : setAt\(at - 1\); \};/);
    expect(walk).toMatch(/if \(after\) return <SkillAfter [^\n]*onDone=\{leave\}/);
    const last = readFileSync("components/lessons/SkillAfter.tsx", "utf8");
    expect(last).toMatch(/<Go ready=\{ready\} onClick=\{onDone\}>Done<\/Go>/);
    /* the read failing is no reason to be kept there */
    expect(last).toContain("const ready = after !== null || failed;");
  });
});

/**
 * Settings, done properly (#479): every page under /settings, however
 * deep, names its way back, so a page opened from a link (an email
 * change's landing, a reminder) is never a dead end.
 */
describe("every Settings page has a way back", () => {
  const pages = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? pages(`${dir}/${e.name}`) : e.name === "page.tsx" ? [`${dir}/${e.name}`] : []
    );
  const files = pages("app/settings");

  it("finds the pages", () => {
    expect(files.length).toBeGreaterThanOrEqual(14);
  });

  for (const file of files) {
    it(`gives ${file} a way back`, () => {
      const src = readFileSync(file, "utf8");
      /* An address whose page was folded into another lands there, and that one has the way back. */
      const sent = src.match(/^ {2}redirect\("(\/settings[\w/-]*)"\);$/m)?.[1];
      if (sent) return expect(files, `${file} sends them to ${sent}`).toContain(`app${sent}/page.tsx`);
      expect(hasWayOut(src), `${file} has no way out`).toBe(true);
    });
  }
});
