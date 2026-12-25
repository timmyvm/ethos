import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  SETTINGS_FOLDED,
  SETTINGS_PAGES,
  SETTINGS_SUBPAGES,
  canEverRing,
  consentWords,
  dailyValue,
  goalWord,
  reminderValue,
  restoreOffered,
  ringsInBrowser,
  ringsWords,
  testerDoor,
  themeWord,
  withFocus,
  workingLine,
} from "./settings-index";
import { CANCEL_QUESTION, FAQ, NATIVE_REMINDER_ANSWER, faqFor } from "@/content/help";
import { KEPT, STORED, problemMailto } from "@/content/settings-help";
import { CANCEL_HELP } from "./paywall-v2-copy";
import { BANNED_PHRASES, HYPE_PHRASES, gymWord } from "./register";

/* Settings, done properly (#479): the index's values, the shared rules,
   and every page on disk with a way back. */

describe("what the index's rows say", () => {
  const label = (h: number) => (h === 18 ? "6 pm" : `${h}`);

  it("names the minutes they said they would talk", () => {
    expect([1, 2, 3].map((n) => dailyValue(n as 1 | 2 | 3))).toEqual(["1 minute", "2 minutes", "3 minutes"]);
  });

  it("names the reminder's hour only where it would ring, and Off where nothing would come", () => {
    expect(reminderValue(18, label, true)).toBe("6 pm");
    expect(reminderValue(null, label, true)).toBe("Off");
    // An hour that was picked, on a phone that would not ring at it: Off is the truth.
    expect(reminderValue(18, label, false)).toBe("Off");
    // The phone is still being asked: no guess either way. With no hour there is nothing to ask.
    expect(reminderValue(18, label, null)).toBeNull();
    expect(reminderValue(null, label, null)).toBe("Off");
  });

  it("knows when a browser would ring it", () => {
    // A Home Screen app is rung by the server, so the server has to hold it.
    expect(ringsInBrowser({ says: "granted", installed: true, armed: true })).toBe(true);
    expect(ringsInBrowser({ says: "granted", installed: true, armed: false })).toBe(false);
    // A computer's tab rings itself while it is open.
    expect(ringsInBrowser({ says: "granted", installed: false, armed: false })).toBe(true);
    for (const says of ["denied", "default", null]) {
      expect(ringsInBrowser({ says, installed: true, armed: true }), String(says)).toBe(false);
      expect(ringsInBrowser({ says, installed: false, armed: false }), String(says)).toBe(false);
    }
  });

  it("knows where nothing could ever ring one, which is where there is no row and no page", () => {
    const here = { app: false, plugin: "no" as const, notifications: true, inside: false };
    expect(canEverRing(here)).toBe(true);
    // An iPhone's Safari has no notifications, and another app's browser never lets one through.
    expect(canEverRing({ ...here, notifications: false })).toBe(false);
    expect(canEverRing({ ...here, inside: true })).toBe(false);
    // In the app it is the build that rings it, and one of the first could not.
    expect(canEverRing({ ...here, app: true, plugin: "no" })).toBe(false);
    expect(canEverRing({ ...here, app: true, plugin: "yes", notifications: false })).toBe(true);
  });

  it("says when it rings under the hour it is set to, and never that it is on the hour where it is not", () => {
    const clock = (h: number) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;
    expect(ringsWords("server", 18, [18, 19, 20], clock)).toBe("It rings between 6 and 8 pm, once, and only if you haven’t talked.");
    expect(ringsWords("phone", 11, [11, 12, 13], clock)).toBe("It rings between 11 and 1 pm, once, and only if you haven’t talked.");
    expect(ringsWords("server", 21, [21], clock)).toBe("It rings at 9 pm, once, and only if you haven’t talked.");
    expect(ringsWords("server", 18, [18, 19, 20], (h) => `${h}:00`)).toBe("It rings between 18:00 and 20:00, once, and only if you haven’t talked.");
    // A tab of a browser rings itself, on the hour, and only while it is there.
    expect(ringsWords("tab", 18, [18, 19, 20], clock)).toBe("It rings at 6 pm, if Ethos is open in a tab and you haven’t talked.");
    expect(ringsWords("server", 23, [], clock)).toMatch(/quiet hours, so nothing comes/);
  });

  it("says what a pick does, and never promises it before the skill they are on is finished (lib/life.ts)", () => {
    const on = { name: "Fillers", left: 4 };
    expect(workingLine("Fillers", on)).toBe("Fillers, 4 recordings to go");
    expect(workingLine("Fillers", { ...on, left: 1 })).toBe("Fillers, 1 recording to go");
    expect(workingLine("Pace", on)).toBe("Fillers now, then Pace");
    expect(workingLine(null, on)).toBe("Fillers, 4 recordings to go");
    // Their recordings not read yet: what they picked, or nothing at all.
    expect(workingLine("Pace", null)).toBe("Pace first");
    expect(workingLine(null, null)).toBe("");
    for (const line of [workingLine("Fillers", on), workingLine("Pace", on), workingLine(null, on)]) {
      expect(gymWord(line), line).toBeNull();
      expect(line).not.toMatch(/\u2014|\u2013/);
      // It is one line of 17 beside him on the narrowest phone he stands on (app/globals.css .asks-line).
      expect(line.length, line).toBeLessThanOrEqual(30);
    }
  });

  it("says what they said about the two services and when, and never that something was not allowed", () => {
    const now = new Date("2026-12-25T00:00:00Z");
    expect(consentWords({ yes: true, at: Date.parse("2026-12-03T10:00:00Z") }, false, now)).toEqual({ title: "You said yes on 3\u00a0December", line: "OpenAI turns your voice into words, Anthropic writes the feedback.", changes: true });
    expect(consentWords({ yes: true, at: Date.parse("2025-12-03T10:00:00Z") }, false, now).title).toBe("You said yes on 3\u00a0December 2025");
    // With no recordings there may be nobody who was ever asked, or somebody who took a yes back and deleted them all: it never says that nothing has been sent.
    expect(consentWords({ yes: false, at: null }, true, now)).toEqual({ title: "Nothing is sent now", line: "I ask before your next number.", changes: false });
    expect(consentWords({ yes: false, at: null }, false, now)).toEqual({ title: "Nothing is sent now", line: "I ask before your next number.", changes: true });
    for (const c of [{ yes: true, at: null }, { yes: true, at: Date.parse("2025-12-03T10:00:00Z") }, { yes: false, at: null }]) for (const none of [true, false]) {
      const { title, line } = consentWords(c, none, now);
      expect(`${title}. ${line}`).not.toMatch(/allowed|\u2014/i);
    }
  });

  it("names the theme as its segment does", () => {
    expect(themeWord("system")).toBe("System");
    expect(themeWord("dark")).toBe("Dark");
  });
});

describe("the introduction's answers on their rows", () => {
  it("say the goal as it was offered", () => {
    expect(goalWord("feet")).toBe("Think on my feet when asked");
    expect(goalWord("work")).toBe("Not set");
  });
});

describe("a new focus", () => {
  it("goes first and keeps the rest in order, three at most", () => {
    expect(withFocus(["fillers", "rushing", "flat"], "flat")).toEqual(["flat", "fillers", "rushing"]);
    expect(withFocus(["fillers", "rushing", "flat"], "rambling")).toEqual(["rambling", "fillers", "rushing"]);
    expect(withFocus([], "freezing")).toEqual(["freezing"]);
    expect(withFocus(["fillers"], "fillers")).toEqual(["fillers"]);
  });
});

describe("restore purchases", () => {
  it("is drawn only inside the native build, never on the web", () => {
    expect(restoreOffered("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1")).toBe(false);
    expect(restoreOffered("Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 EthosApp/1.0")).toBe(true);
  });
});

describe("every Settings page", () => {
  const all = [...SETTINGS_PAGES.map((p) => ({ ...p, parent: "/settings" })), ...SETTINGS_SUBPAGES];

  for (const p of all) {
    const file = `app${p.href}/page.tsx`;
    it(`${p.href} is on disk with its title and a way back to ${p.parent}`, () => {
      expect(existsSync(file), file).toBe(true);
      const src = readFileSync(file, "utf8");
      /* the plan's own page is called what the plan is ("Premium, until 26 December"), and says the way back itself */
      if (p.href !== "/settings/plan") expect(src).toContain(`title="${p.title}"`);
      // The way back is written where it is used, or once at the top for a page that draws it twice.
      expect(src).toMatch(new RegExp(`(?:back=\\{\\{|const BACK = \\{)\\s*href:\\s*"${p.parent.replace(/\//g, "\\/")}"`));
      if (/const BACK = /.test(src)) expect(src.match(/\bBACK\b/g)!.length).toBeGreaterThan(1);
    });
  }

  for (const p of SETTINGS_FOLDED) {
    it(`${p.href} holds nothing of its own now, and still lands somebody where its rows went`, () => {
      const src = readFileSync(`app${p.href}/page.tsx`, "utf8");
      expect(src).toContain(`redirect("${p.into}")`);
      expect(existsSync(`app${p.into}/page.tsx`)).toBe(true);
      expect(all.map((x) => x.href)).not.toContain(p.href);
      // Nothing in the app goes to an address that only sends it on.
      for (const file of ["app/settings/page.tsx", "app/you/page.tsx"]) expect(readFileSync(file, "utf8"), file).not.toContain(`"${p.href}"`);
    });
  }

  it("is a door on the index, each once", () => {
    /* two of its rows are drawn elsewhere: who they are, and their plan */
    const index = ["app/settings/page.tsx", "components/settings/Them.tsx", "components/premium/PlanLink.tsx"].map((f) => readFileSync(f, "utf8")).join("\n");
    for (const p of SETTINGS_PAGES) {
      expect(index.split(`"${p.href}"`).length - 1, p.href).toBe(1);
    }
  });
});

describe("Help's words", () => {
  const lines = [
    ...FAQ.flatMap((f) => [f.q, f.a]),
    ...[...STORED.account, ...STORED.phone, ...STORED.services].flatMap((s) => [s.label, s.note]),
    ...KEPT.flatMap((k) => [k.label, k.says]),
  ];

  it("follow COPY-RULES: no em dash, no rep, nothing the gym would say", () => {
    for (const line of lines) {
      expect(line, line).not.toMatch(/—/);
      expect(gymWord(line), line).toBeNull();
      for (const word of [...BANNED_PHRASES, ...HYPE_PHRASES]) expect(line.toLowerCase(), line).not.toContain(word);
    }
  });

  it("inside the iPhone app, answers the reminder question with no Home Screen and no promise in it (#570, C5)", () => {
    expect(faqFor(false)).toBe(FAQ);
    const app = faqFor(true);
    expect(app.map((f) => f.q)).toEqual(FAQ.map((f) => f.q));
    const reminder = app.find((f) => f.q === "Why didn’t my reminder come?");
    expect(reminder?.a).toBe(NATIVE_REMINDER_ANSWER);
    expect(app.map((f) => f.a).join(" ")).not.toMatch(/Home Screen/);
    // 2.1(a): no placeholder for a later version.
    expect(app.map((f) => f.a).join(" ")).not.toMatch(/later update|coming soon|not yet/i);
    expect(NATIVE_REMINDER_ANSWER).toMatch(/Settings, Notifications, Ethos/);
    expect(NATIVE_REMINDER_ANSWER).not.toMatch(/—/);
    expect(NATIVE_REMINDER_ANSWER.split(/\s+/).length).toBeLessThanOrEqual(30);
  });

  it("drops the reminder question in a build that can't ring one, and only there (review fix F6)", () => {
    const without = faqFor(true, false);
    expect(without.map((f) => f.q)).toEqual(FAQ.map((f) => f.q).filter((q) => q !== "Why didn’t my reminder come?"));
    expect(without.map((f) => f.a).join(" ")).not.toMatch(/reminder/i);
    expect(faqFor(false, false)).toBe(FAQ);
  });

  it("answers How do I cancel Premium? the same way to everybody, and reads no plan to do it", () => {
    for (const native of [true, false]) for (const reminders of [true, false]) expect(faqFor(native, reminders).find((f) => f.q === CANCEL_QUESTION)?.a, `${native} ${reminders}`).toBe(CANCEL_HELP);
    // No plan, no flag and no shell decides it, so nothing can fail in its place.
    const page = readFileSync("app/settings/help/page.tsx", "utf8");
    expect(page).not.toMatch(/readHelpPlan|helpCancelAnswer|usePlan|paywallV2Here|trialCopyOn|navigator\.userAgent|ErrorLine|Skeleton/);
    expect(page).toMatch(/faqFor\(native, reminders\)/);
    // It is read inside the app too, where it may name no way to pay (App Review 3.1.1).
    expect(CANCEL_HELP).not.toMatch(/Stripe|card|website|speakethos\.com|\$/i);
  });

  it("keeps the FAQ short", () => {
    expect(FAQ.length).toBeLessThanOrEqual(6);
    for (const f of FAQ) expect(f.a.split(/\s+/).length, f.q).toBeLessThanOrEqual(30);
  });

  it("writes a problem report to the support address with the questions in it", () => {
    const href = problemMailto("Settings");
    expect(href.startsWith("mailto:hello@speakethos.com?subject=")).toBe(true);
    expect(decodeURIComponent(href)).toContain("What happened:");
  });
});

/* #479 review: a legal or About page opened from a Settings page goes
   back to that page, not to Settings' index (back retraces, #442). */
describe("the marketing pages opened from Settings", () => {
  const back = readFileSync("components/MarketingBack.tsx", "utf8");
  const pages = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? pages(`${dir}/${e.name}`) : e.name === "page.tsx" ? [`${dir}/${e.name}`] : []
    );

  for (const file of pages("app/settings")) {
    const route = file.replace(/^app/, "").replace(/\/page\.tsx$/, "");
    const froms = [...readFileSync(file, "utf8").matchAll(/\/(?:privacy|terms|about)\?from=([\w-]+)/g)].map((m) => m[1]);
    for (const from of new Set(froms)) {
      it(`${route} links in as "${from}", whose back is ${route}`, () => {
        const key = from === "settings" ? "settings" : `"${from}"`;
        expect(back).toContain(`${key}: { href: "${route}"`);
        expect(back).toMatch(new RegExp(`ORIGINS = \\[[^\\]]*"${from}"`));
      });
    }
  }
});

/*
 * The tester door (#496, the morning tour, 17 Nov: Settings and the
 * room's door still offered "Tester code" two days after the test
 * ended). The clock before and after the end, 00:00 on 16 November in
 * Melbourne (`TEST.endsAt`, 13:00 UTC on the 15th).
 */
describe("the tester door", () => {
  const during = "2026-11-10T02:00:00Z";
  const lastMinute = "2026-11-15T12:59:59Z";
  const ended = "2026-11-15T13:00:00Z";
  const later = "2026-11-17T01:00:00Z";

  it("offers the code to everyone while the test can be joined", () => {
    expect(testerDoor({ testing: "no", day: 8, now: during })).toEqual({ label: "Tester code" });
    expect(testerDoor({ testing: "no", day: 14, now: lastMinute })).toEqual({ label: "Tester code" });
    // Before the test began, as testers joined from 30 October.
    expect(testerDoor({ testing: "no", day: -2, now: "2026-10-31T00:00:00Z" })).toEqual({ label: "Tester code" });
  });

  it("hides the code from everyone who is not a tester once the test has ended", () => {
    expect(testerDoor({ testing: "no", day: 15, now: ended })).toBeNull();
    expect(testerDoor({ testing: "no", day: 16, now: later })).toBeNull();
    expect(testerDoor({ testing: "no", day: null, now: later })).toBeNull();
  });

  it("keeps a tester's row before and after the end: the day, then On", () => {
    expect(testerDoor({ testing: "on", day: 8, now: during })).toEqual({ label: "Testing Ethos", value: "Day 8 of 14" });
    expect(testerDoor({ testing: "on", day: 15, now: ended })).toEqual({ label: "Testing Ethos", value: "On" });
    expect(testerDoor({ testing: "on", day: 16, now: later })).toEqual({ label: "Testing Ethos", value: "On" });
    expect(testerDoor({ testing: "on", day: null, now: later })).toEqual({ label: "Testing Ethos", value: "On" });
  });

  it("keeps Agree again for a tester on an older consent, whatever the clock", () => {
    expect(testerDoor({ testing: "renew", day: 8, now: during })).toEqual({ label: "Testing Ethos", value: "Agree again" });
    expect(testerDoor({ testing: "renew", day: 16, now: later })).toEqual({ label: "Testing Ethos", value: "Agree again" });
  });

  it("is what Settings draws, and the first run's door is held to the same end", () => {
    const settings = readFileSync("app/settings/page.tsx", "utf8");
    expect(settings).toMatch(/testerDoor\(\{ testing, day: testDayNow, now: clock \}\)/);
    expect(settings).toMatch(/\{door \? <LinkRow href="\/tester\?from=settings"/);
    expect(settings).not.toMatch(/DOOR_COPY\.settingsCode/);
    // Wherever the first run offers the code, it stops offering it when the test ends, on the phone's own clock.
    const doors = ["app/welcome", "components/room", "components/room/art"]
      .flatMap((dir) => readdirSync(dir).filter((f) => f.endsWith(".tsx")).map((f) => readFileSync(`${dir}/${f}`, "utf8")))
      .filter((src) => src.includes("/tester?from=welcome"));
    for (const src of doors) expect(src).toMatch(/testOver\(\)/);
  });
});
