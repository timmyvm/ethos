import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  SETTINGS_PAGES,
  SETTINGS_SUBPAGES,
  focusWord,
  goalWord,
  planWord,
  reminderValue,
  restoreOffered,
  testerDoor,
  themeWord,
  withFocus,
} from "./settings-index";
import {
  CANCEL_QUESTION,
  CODE_CANCEL_ANSWER,
  DECLINED_ENDING_CANCEL_ANSWER,
  ENDING_CANCEL_ANSWER,
  FAQ,
  HELP_PLAN_FAILED,
  NATIVE_CANCEL_ANSWER,
  NATIVE_CANCEL_ANSWER_TRIAL,
  NATIVE_REMINDER_ANSWER,
  SETTLING_CANCEL_ANSWER,
  STORED,
  WEB_CANCEL_ANSWER,
  WHATS_NEW,
  faqFor,
  problemMailto,
} from "@/content/settings-help";
import { BANNED_PHRASES, HYPE_PHRASES, gymWord } from "./register";

/* Settings, done properly (#479): the index's values, the shared rules,
   and every page on disk with a way back. */

describe("what the index's rows say", () => {
  const label = (h: number) => (h === 18 ? "6 pm" : `${h}`);

  it("names the reminder's hour, or Off", () => {
    expect(reminderValue(18, label)).toBe("6 pm");
    expect(reminderValue(null, label)).toBe("Off");
    // Inside the iPhone app the phone rings it (C5): the same row, never #570's "Not yet".
    expect(reminderValue(18, label, true)).toBe("6 pm");
    expect(reminderValue(null, label, true)).toBe("Off");
  });

  it("names the plan as Premium or Free, and never guesses an unknown one", () => {
    expect(planWord("active")).toBe("Premium");
    expect(planWord("code")).toBe("Premium");
    expect(planWord("ending")).toBe("Premium");
    expect(planWord("floor")).toBe("Premium");
    // A plan with something to fix says what its row says, never Premium (review).
    expect(planWord("pastDue")).toBe("Card declined");
    expect(planWord("unpaid")).toBe("Card declined");
    expect(planWord("incomplete")).toBe("Payment pending");
    expect(planWord("free")).toBe("Free");
    expect(planWord("ended")).toBe("Free");
    expect(planWord("unknown")).toBeNull();
    expect(planWord(null)).toBeNull();
  });

  it("names an App Store plan Apple is retrying as Settings, Plan does", () => {
    const day = new Date("2027-01-14T00:00:00Z");
    expect(planWord("apple", { state: "renews", until: day })).toBe("Premium");
    expect(planWord("apple", { state: "ending", until: day })).toBe("Premium");
    expect(planWord("apple", { state: "on", until: null })).toBe("Premium");
    expect(planWord("apple", { state: "grace", until: day })).toBe("Payment declined");
    expect(planWord("apple", { state: "retry", until: null })).toBe("Payment declined");
    expect(planWord("apple")).toBe("Premium");
  });

  it("names the theme as its segment does", () => {
    expect(themeWord("system")).toBe("System");
    expect(themeWord("dark")).toBe("Dark");
  });
});

describe("the introduction's answers on their rows", () => {
  it("say the focus back as the introduction heard it", () => {
    expect(focusWord("fillers")).toBe("Fillers");
    expect(focusWord("flat")).toBe("Sounding flat");
    expect(focusWord(null)).toBe("Not set");
    expect(focusWord("blank")).toBe("Not set");
  });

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
      expect(src).toContain(`title="${p.title}"`);
      expect(src).toMatch(new RegExp(`back=\\{\\{\\s*href:\\s*"${p.parent.replace(/\//g, "\\/")}"`));
    });
  }

  it("is a door on the index, each once", () => {
    const index = readFileSync("app/settings/page.tsx", "utf8");
    for (const p of SETTINGS_PAGES) {
      expect(index.split(`"${p.href}"`).length - 1, p.href).toBe(1);
    }
  });
});

describe("Help's words", () => {
  const lines = [
    ...FAQ.flatMap((f) => [f.q, f.a]),
    CODE_CANCEL_ANSWER,
    ENDING_CANCEL_ANSWER,
    DECLINED_ENDING_CANCEL_ANSWER,
    SETTLING_CANCEL_ANSWER,
    HELP_PLAN_FAILED,
    ...WHATS_NEW.map((w) => w.line),
    ...[...STORED.account, ...STORED.phone, ...STORED.services].flatMap((s) => [s.label, s.note]),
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
    const reminder = app.find((f) => f.q === "Why didn't my reminder come?");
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
    expect(without.map((f) => f.q)).toEqual(FAQ.map((f) => f.q).filter((q) => q !== "Why didn't my reminder come?"));
    expect(without.map((f) => f.a).join(" ")).not.toMatch(/reminder/i);
    expect(faqFor(false, false)).toBe(FAQ);
  });

  it("says what a cancelled free trial keeps in every app shell, true of a trial and of a paid month (paywall v2 plan 3.2, #798)", () => {
    const cancel = (faq: readonly { q: string; a: string }[]) => faq.find((f) => f.q === "How do I cancel Premium?")?.a;
    // StoreKit gives an eligible buyer the free week whichever sheet sold it, a
    // 1.0.0 shell's v1 sheet during R1 included, so no shell can tell from a
    // flag that its customer paid for a month: the answer says both, always.
    expect(cancel(faqFor(true))).toBe(NATIVE_CANCEL_ANSWER_TRIAL);
    expect(cancel(faqFor(true, false))).toBe(NATIVE_CANCEL_ANSWER_TRIAL);
    expect(faqFor(true).map((f) => f.a)).not.toContain(NATIVE_CANCEL_ANSWER);
    // The web's answer is the web's.
    expect(faqFor(false)).toBe(FAQ);
    expect(NATIVE_CANCEL_ANSWER_TRIAL).toBe(
      "Settings, Plan, Manage plan, then Manage subscription, which opens Apple's subscriptions. Cancel there. Cancelled in a free trial, Premium runs to the trial's last day. A paid week, month or year runs to its end."
    );
    expect(NATIVE_CANCEL_ANSWER_TRIAL).not.toContain("\u2014");
    expect(gymWord(NATIVE_CANCEL_ANSWER_TRIAL)).toBeNull();
    for (const word of [...BANNED_PHRASES, ...HYPE_PHRASES]) expect(NATIVE_CANCEL_ANSWER_TRIAL.toLowerCase()).not.toContain(word);
    // No flag decides it: Help reads no switch and no shell version.
    const page = readFileSync("app/settings/help/page.tsx", "utf8");
    expect(page).not.toMatch(/paywallV2Here|trialCopyOn|navigator\.userAgent/);
    expect(page).toMatch(/faqFor\(native, reminders, /);
  });

  it("answers How do I cancel Premium? by where Premium came from, as the have shelf does, and keeps the question in its place for every source (#800, #802)", () => {
    const cancel = (faq: readonly { q: string; a: string }[]) => faq.find((f) => f.q === CANCEL_QUESTION)?.a;
    expect(FAQ.some((f) => f.q === CANCEL_QUESTION)).toBe(true);
    // The answer the read gave, in either shell, in the question's own place.
    for (const answer of [WEB_CANCEL_ANSWER, NATIVE_CANCEL_ANSWER_TRIAL, CODE_CANCEL_ANSWER, ENDING_CANCEL_ANSWER, DECLINED_ENDING_CANCEL_ANSWER, SETTLING_CANCEL_ANSWER]) {
      for (const native of [true, false]) {
        const faq = faqFor(native, true, answer);
        expect(cancel(faq)).toBe(answer);
        expect(faq.map((f) => f.q)).toEqual(FAQ.map((f) => f.q));
      }
    }
    // The page reads where Premium came from, holds the question while it does, and offers the read again where it failed,
    // a Try again asking for the profile afresh (#807).
    const page = readFileSync("app/settings/help/page.tsx", "utf8");
    expect(page).toMatch(/readHelpPlan\(tries > 0\)/);
    expect(page).toMatch(/helpCancelAnswer\(view, native\)/);
    expect(page).toMatch(/data-look="help-q-held"/);
    expect(page).toMatch(/data-look="help-q-retry"/);
    expect(page).toMatch(/HELP_PLAN_FAILED/);
  });

  it("says Help's own plan lines with no negation: the page's answers already spend its budget (#802, #805, #806, COPY-RULES)", () => {
    for (const line of [CODE_CANCEL_ANSWER, ENDING_CANCEL_ANSWER, DECLINED_ENDING_CANCEL_ANSWER, SETTLING_CANCEL_ANSWER, HELP_PLAN_FAILED]) {
      expect(line, line).not.toMatch(/\b(no|not|never|nothing|neither|none|nobody)\b|n't\b/i);
      // Two short sentences at most; the path to Manage plan is said whole (CANCEL_PATH), so 13.
      expect(line.split(/\s+/).length, line).toBeLessThanOrEqual(13);
      expect(line, line).not.toMatch(/\u2014|\u2013/);
    }
  });

  it("keeps the FAQ short and what's new to a few lines", () => {
    expect(FAQ.length).toBeLessThanOrEqual(6);
    expect(WHATS_NEW.length).toBeLessThanOrEqual(5);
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

  it("is what Settings draws, and the room's door is held to the same end", () => {
    const settings = readFileSync("app/settings/page.tsx", "utf8");
    expect(settings).toMatch(/testerDoor\(\{ testing, day: testDayNow, now: clock \}\)/);
    expect(settings).toMatch(/\{door && <LinkRow href="\/tester\?from=settings"/);
    expect(settings).not.toMatch(/DOOR_COPY\.settingsCode/);
    const room = readFileSync("components/room/Room.tsx", "utf8");
    // Read from the phone's clock, after the server's frame (#508: the door is hydrated).
    expect(room).toMatch(/const testerDoor = useSyncExternalStore\(unchanging, \(\) => !testOver\(\), \(\) => false\);/);
    expect(room).toMatch(/\{testerDoor && \(\s*<Link href="\/tester\?from=welcome"/);
  });
});
