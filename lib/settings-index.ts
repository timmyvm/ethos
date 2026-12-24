/**
 * Settings: what the front page's rows say about the page each opens, and the
 * small rules the pages share. Pure, so the words are held by
 * `lib/settings-index.test.ts`.
 *
 * Every row says what its page holds, so nobody has to open one to know
 * ("Reminder, 6 to 8 pm"). A page that would hold one or two things is not a
 * page: its rows stand on the front one.
 */

import type { Theme } from "./prefs";
import { APP_DECLINED, DECLINED, PENDING, type PlanKind, type PlanView } from "./plan-view";
import type { PainId } from "./answers";
import { MAX_PAINS } from "./answers";
import type { Daily } from "./daily-goal";
import { GOALS } from "@/content/portfolio";
import { DOOR_COPY, TEST, TEST_COPY } from "@/content/tester";
import { testOver } from "./tester";

/** Every page a row on the front one opens, in its order, with its title. */
export const SETTINGS_PAGES = [
  { href: "/settings/practice/daily", title: "Each day" },
  { href: "/settings/notifications", title: "Reminder" },
  { href: "/settings/practice/focus", title: "Working on" },
  { href: "/settings/appearance", title: "Appearance" },
  { href: "/settings/profile", title: "Profile" },
  { href: "/settings/account", title: "Account" },
  { href: "/settings/plan", title: "Plan" },
  { href: "/settings/data", title: "Privacy and data" },
  { href: "/settings/help", title: "Help" },
] as const;

/** Pages one step further in, each with its parent. */
export const SETTINGS_SUBPAGES = [
  { href: "/settings/account/email", title: "Change email", parent: "/settings/account" },
  { href: "/settings/account/password", title: "Password", parent: "/settings/account" },
  { href: "/settings/profile/goal", title: "Goal", parent: "/settings/profile" },
  { href: "/settings/data/stored", title: "What Ethos keeps", parent: "/settings/data" },
] as const;

/** Pages that held too little to be one. Their rows are where the address now goes, and the address still works. */
export const SETTINGS_FOLDED = [
  { href: "/settings/practice", into: "/settings" },
  { href: "/settings/accessibility", into: "/settings/appearance" },
] as const;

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
 * Whether a browser would ring it. `says` is what the browser answered when it
 * was asked, or null where it has nothing to ask (an iPhone's Safari tab). On a
 * phone's Home Screen the server rings it, so the server has to have it.
 */
export function ringsInBrowser({ says, installed, armed }: { says: string | null; /** opened from a Home Screen, where push is */ installed: boolean; /** the server has said it holds this phone at this hour (lib/reminders.ts armedHere) */ armed: boolean }): boolean {
  return says === "granted" && (!installed || armed);
}

/**
 * The plan's row: Premium or Free, or nothing while it is unknown (a
 * skeleton is drawn, never Free). A plan with something to fix says
 * what its own row on the Plan page says (#479 review): a declined
 * card (Premium may be off, as it is once the retries run out) and a
 * first payment still pending (Premium is not on yet) never read as
 * "Premium". An App Store plan passes its `apple` state, so one Apple is
 * retrying reads "Payment declined".
 */
export function planWord(
  kind: PlanKind | null,
  apple: PlanView["apple"] = null
): "Premium" | "Free" | typeof DECLINED | typeof APP_DECLINED | typeof PENDING | null {
  if (kind === null || kind === "unknown") return null;
  if (kind === "free" || kind === "ended") return "Free";
  if (kind === "pastDue" || kind === "unpaid") return DECLINED;
  if (kind === "incomplete") return PENDING;
  /* An App Store renewal Apple is retrying says what Settings, Plan says
     (lib/plan-view.ts appleSettingsLine), never Premium: in billing retry
     Premium is off. */
  if (kind === "apple" && (apple?.state === "grace" || apple?.state === "retry")) return APP_DECLINED;
  return "Premium";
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

/**
 * What their pick does, under the six things to pick from. A skill that has been
 * begun is finished before the next one (lib/life.ts), so the one they pick is
 * where they are, or where they go next, and this says which. `on` is null until
 * their recordings have been read.
 */
export function workingLine(picked: string | null, on: { name: string; left: number } | null): string | null {
  if (!on) return picked ? `Your record goes to ${picked}.` : null;
  if (!picked) return `You’re on ${on.name}: your numbers picked it. Say what you notice and that goes next.`;
  /* a number never parts from what it counts */
  const more = `${on.left}\u00a0more ${on.left === 1 ? "recording" : "recordings"}`;
  return picked === on.name ? `You’re on ${on.name}, with ${more} to finish it.` : `${more} on ${on.name}, then ${picked}.`;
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
