/**
 * Settings: what the front page's rows say about the page each opens, and the
 * small rules the pages share. Pure, so the words are held by
 * `lib/settings-index.test.ts`.
 *
 * Every row says what its page holds, so nobody has to open one to know
 * ("Reminder, 6 pm"). A page that would hold one or two things is not a
 * page: its rows stand on the front one.
 */

import type { Theme } from "./prefs";
import type { PainId } from "./answers";
import { MAX_PAINS } from "./answers";
import type { Daily } from "./daily-goal";
import { GOALS } from "@/content/portfolio";
import { DOOR_COPY, TEST, TEST_COPY } from "@/content/tester";
import { testOver } from "./tester";

/** Every page a row on the front one opens, in its order, with its title. */
export const SETTINGS_PAGES = [
  { href: "/settings/account", title: "Your account" },
  { href: "/settings/practice/goal", title: "Goal" },
  { href: "/settings/practice/daily", title: "Each day" },
  { href: "/settings/practice/focus", title: "Working on" },
  { href: "/settings/notifications", title: "Reminder" },
  { href: "/settings/appearance", title: "Appearance" },
  { href: "/settings/plan", title: "Plan" },
  { href: "/settings/data", title: "Privacy and data" },
  { href: "/settings/help", title: "Help" },
] as const;

/** Pages one step further in, each with its parent. */
export const SETTINGS_SUBPAGES = [
  { href: "/settings/account/email", title: "Change email", parent: "/settings/account" },
  { href: "/settings/account/password", title: "Password", parent: "/settings/account" },
  { href: "/settings/data/stored", title: "What Ethos keeps", parent: "/settings/data" },
] as const;

/** Pages that held too little to be one, or the same thing as another. What was on them is where the address now goes, and the address still works. */
export const SETTINGS_FOLDED = [
  { href: "/settings/practice", into: "/settings" },
  { href: "/settings/profile", into: "/settings/account" },
  { href: "/settings/profile/goal", into: "/settings/practice/goal" },
  { href: "/settings/accessibility", into: "/settings/appearance" },
] as const;

/** The part of the day two hours are in, as anybody would say it of the both of them: "between 4 and 6 in the afternoon", "between 5 and 7 in the evening". */
const partOf = (first: number, last = first): string => (last < 12 ? "in the morning" : first < 17 && last <= 18 ? "in the afternoon" : last < 23 ? "in the evening" : "at night");
/** An hour by itself: "8 in the evening", and noon, which nobody calls 12 pm. */
const inWords = (h: number): string => (h === 12 ? "noon" : h % 24 === 0 ? "midnight" : `${h % 12} ${partOf(h)}`);
/** "between 8 and 10 in the evening", "between 10 in the morning and noon", "between 11 in the morning and 1": a part of the day is said once, and not where it is plain. */
function betweenWords(a: number, b: number): string {
  if (a < 12 && b >= 12) return `between ${inWords(a)} and ${b === 12 ? "noon" : b % 12}`;
  return `between ${a === 12 ? "noon" : a % 12} and ${b % 12} ${partOf(a === 12 ? b : a, b)}`;
}

/**
 * What a reminder does, under its switch (app/settings/notifications). It comes at the hour
 * in the two after theirs when they are likeliest to be home (lib/send-time.ts), so what is promised is
 * the window and never an hour. One of a browser's own rings on the very hour, and only while there is a
 * tab to ring it. `hours` is the window less quiet hours: with nothing left of it nothing comes. On a
 * phone whose clock says 20 they are said as its clock says them.
 */
export function ringsWords(rings: "server" | "phone" | "tab", hour: number, hours: readonly number[], say: (h: number) => string): string {
  if (hours.length === 0) return "That’s inside your quiet hours, so nothing comes. Pick another.";
  const by24 = say(13).includes("13");
  const at = (h: number) => (by24 ? `${h}:00` : inWords(h));
  if (rings === "tab") return `One a day, at ${at(hour)}, if Ethos is open in a tab and you haven’t talked.`;
  const [first, last] = [hours[0], hours[hours.length - 1]];
  const when = first === last ? `at ${at(first)}` : by24 ? `between ${at(first)} and ${at(last)}` : betweenWords(first, last);
  return `One a day, ${when}, and only if you haven’t talked.`;
}

/** Each day's row: the minutes they said they would talk. */
export const dailyValue = (n: Daily): string => (n === 1 ? "1 minute" : `${n} minutes`);

/**
 * The reminder's row: when it comes, or Off. An hour somebody picked that this
 * phone would not ring at is Off, because nothing will come: `rings` is whether
 * it would, and null while the phone is still being asked.
 */
export function reminderValue(hour: number | null, label: (h: number) => string, rings: boolean | null): string | null {
  if (hour === null || rings === false) return "Off";
  return rings === null ? null : label(hour);
}

/**
 * Whether anything could ever ring a reminder where Ethos is open. In the iPhone app that takes
 * the plugin that does it; in a browser it takes notifications, which an iPhone's Safari has only
 * from the Home Screen, and another app's browser never has. Where nothing can, there is no row
 * and no page for it: a switch that could not be thrown is not a setting.
 */
export function canEverRing({ app, plugin, notifications, inside }: { app: boolean; plugin: "yes" | "no" | "unknown"; notifications: boolean; /** another app's browser */ inside: boolean }): boolean {
  return app ? plugin !== "no" : notifications && !inside;
}

/**
 * Whether a browser would ring it. `says` is what the browser answered when it
 * was asked, or null where it has nothing to ask (an iPhone's Safari tab). On a
 * phone's Home Screen the server rings it, so the server has to have it.
 */
export function ringsInBrowser({ says, installed, armed }: { says: string | null; /** opened from a Home Screen, where push is */ installed: boolean; /** the server has said it holds this phone at this hour (lib/reminders.ts armedHere) */ armed: boolean }): boolean {
  return says === "granted" && (!installed || armed);
}

/** Who this account is to the test: not a tester, a tester, or one on an older consent. */
export type Testing = "no" | "on" | "renew";

/**
 * The tester door's row (docs/testers.md), or null where there is no
 * door to show. A tester keeps the row whatever the clock says, "Day 2
 * of 14" during the test and "On" after it (collection carries on,
 * #405, and the row opens on Stop testing, #416); one on an older
 * consent reads "Agree again". Everyone else was offered "Tester code"
 * for as long as the test could be joined, and since #496 not after it
 * ends (`TEST.endsAt`, 00:00 on 16 November in Melbourne): a code for a
 * test that is over is a door to nothing (the morning tour, 17 Nov).
 */
export function testerDoor({
  testing,
  day,
  now = Date.now(),
}: {
  testing: Testing;
  /** The test's day on this phone (lib/tester-days.ts `testDay`), or null before it is read. */
  day: number | null;
  now?: Date | number | string;
}): { label: string; value?: string } | null {
  if (testing === "renew") return { label: DOOR_COPY.settingsTesting, value: DOOR_COPY.settingsRenew };
  if (testing === "on") {
    const during = day !== null && day >= 1 && day <= TEST.days;
    return { label: DOOR_COPY.settingsTesting, value: during ? TEST_COPY.settingsDay(day) : DOOR_COPY.settingsOn };
  }
  return testOver(now) ? null : { label: DOOR_COPY.settingsCode };
}

/** The theme's row: the word on its segment. */
export function themeWord(theme: Theme): string {
  return `${theme[0].toUpperCase()}${theme.slice(1)}`;
}

/** The goal's row: the introduction's answer, as it was offered. */
export function goalWord(goal: string | null | undefined): string {
  return GOALS.find((g) => g.id === goal)?.label ?? "Not set";
}

/**
 * A new focus: the introduction's answers keep up to three things noticed
 * and the first is the focus (lib/portfolio.ts reads `pains[0]`). Picking
 * one puts it first and keeps the others in their order behind it.
 */
export function withFocus(pains: readonly PainId[], focus: PainId): PainId[] {
  return [focus, ...pains.filter((p) => p !== focus)].slice(0, MAX_PAINS);
}

/**
 * Restore purchases is a row for the native build (an App Store plan is
 * restored through Apple), so it is drawn only inside it: the shell will
 * name itself in its user agent. Never on the web, where Stripe holds
 * the plan and the account brings it back on any device.
 */
export function restoreOffered(userAgent: string): boolean {
  return /\bEthosApp\//.test(userAgent);
}

/** What somebody said about the two services that score them, and when (lib/ai-consent.ts). */
export interface Consent {
  yes: boolean;
  at: number | null;
}

/**
 * Privacy and data's row about them: what is true now, said as what they said. Only a yes is kept,
 * so without one nobody here can say what was sent before it was taken back: only that nothing is
 * now. `none`: there is no recording of theirs. `changes`: there is an answer to change.
 */
export function consentWords({ yes, at }: Consent, none: boolean, now: Date = new Date()): { title: string; line: string; changes: boolean } {
  if (yes) return { title: at === null ? "You agreed" : `You agreed on ${dayWords(new Date(at), now)}`, line: "OpenAI turns your voice into words, Anthropic writes the feedback.", changes: true };
  return { title: "Nothing is sent now", line: "I’ll ask before your next score.", changes: !none };
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "3 December", and the year where it is another one. */
const dayWords = (d: Date, now: Date): string => `${d.getDate()}\u00a0${MONTHS[d.getMonth()]}${d.getFullYear() === now.getFullYear() ? "" : ` ${d.getFullYear()}`}`;
