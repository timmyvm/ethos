/**
 * Settings, done properly (#479): what the index's rows say about the
 * page each opens, and the small rules the pages share. Pure, so the
 * words are held by `lib/settings-index.test.ts`.
 *
 * The index is a grouped list in Duolingo's order (Timothy's reference,
 * 16 Nov), drawn in Ethos's own grouped list: every row opens its own
 * page and shows the value that page holds, the way a phone's Settings
 * says "6 pm" beside Notifications.
 */

import type { Theme } from "./prefs";
import { APP_DECLINED, DECLINED, PENDING, type PlanKind, type PlanView } from "./plan-view";
import type { PainId } from "./answers";
import { MAX_PAINS } from "./answers";
import { GOALS, PAINS } from "@/content/portfolio";
import { DOOR_COPY, TEST, TEST_COPY } from "@/content/tester";
import { testOver } from "./tester";

/** Every page under /settings, in the index's order, with its title. */
export const SETTINGS_PAGES = [
  { href: "/settings/profile", title: "Profile" },
  { href: "/settings/account", title: "Account" },
  { href: "/settings/notifications", title: "Notifications" },
  { href: "/settings/plan", title: "Plan" },
  { href: "/settings/practice", title: "Practice" },
  { href: "/settings/appearance", title: "Appearance" },
  { href: "/settings/accessibility", title: "Accessibility" },
  { href: "/settings/data", title: "Privacy and data" },
  { href: "/settings/help", title: "Help" },
] as const;

/** Pages one step further in, each with its parent. */
export const SETTINGS_SUBPAGES = [
  { href: "/settings/account/email", title: "Change email", parent: "/settings/account" },
  { href: "/settings/account/password", title: "Password", parent: "/settings/account" },
  { href: "/settings/practice/focus", title: "Focus", parent: "/settings/practice" },
  { href: "/settings/profile/goal", title: "Goal", parent: "/settings/profile" },
  { href: "/settings/data/stored", title: "What Ethos keeps", parent: "/settings/data" },
] as const;

/**
 * The reminder's row: its hour, or Off, in a browser and in the iPhone
 * app alike, since the app rings its own (C5, lib/native-reminders.ts).
 * Settings still passes `native` (#570's "Not yet"), which no longer
 * changes the row.
 */
export function reminderValue(hour: number | null, label: (h: number) => string, native = false): string {
  void native;
  return hour === null ? "Off" : label(hour);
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

/** The theme's row: the word on its segment. */
export function themeWord(theme: Theme): string {
  return `${theme[0].toUpperCase()}${theme.slice(1)}`;
}

/** The focus's row: what the introduction heard you notice, said back ("Fillers", "Rushing"). */
export function focusWord(pain: string | null | undefined): string {
  const said = PAINS.find((p) => p.id === pain)?.said;
  return said ? `${said[0].toUpperCase()}${said.slice(1)}` : "Not set";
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
