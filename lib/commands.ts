/**
 * The command menu's list (#438): every page and action a keyboard can
 * reach by name. ⌘K (Ctrl K off a Mac) opens it; a few letters find a
 * lesson, a trait, a setting; Enter goes. The tabs also answer to the
 * digits 1 to 4, in the bar's own order, from any screen that shows the
 * bar.
 *
 * Pure data and pure functions, so the list, its search and its rules
 * are tested without a browser (lib/commands.test.ts). The sheet is
 * components/CommandMenu.tsx.
 */

import { LESSONS } from "@/content/lessons";
import { TRAIT, TRAITS, type TraitId } from "@/content/traits";
import type { Theme } from "./prefs";
import { MENU, UPLOAD_ROW } from "./games-menu";
import { TAB_HREFS } from "./tabs";

type CommandGroup = "Start" | "Go to" | "Lessons" | "Skills" | "Games" | "Appearance" | "About Ethos";

export interface Command {
  id: string;
  title: string;
  group: CommandGroup;
  /** Where it goes. */
  href?: string;
  /** What it does instead of going somewhere. */
  theme?: Theme;
  /** What the record on Today would start, from what this phone holds (lib/today-here.ts). */
  today?: true;
  /** The key that does it from any screen with the tab bar, never over a field. */
  key?: string;
  /** Words it also answers to, never shown. */
  also?: string;
}

/** The tabs, in the bar's order, as the bar names them (components/Nav.tsx; a test holds the two together). */
export const TAB_LABELS = ["Today", "Games", "Log", "You"] as const;

/** The words a skill has answered to before, and the ones people would type for it: found, never shown. */
const TRAIT_ALSO: Partial<Record<TraitId, string>> = {
  repairs: "sentence restart control self corrections false starts start over",
};

const tabs: Command[] = TAB_HREFS.map((href, i) => ({
  id: `tab:${href}`,
  title: TAB_LABELS[i],
  group: "Go to",
  href,
  key: String(i + 1),
  also: ["home the record talk", "practice", "history recordings", "profile account me"][i],
}));

/** The four places, which are always there to go to: what stands under a search that found nothing. */
export const TAB_COMMANDS: readonly Command[] = tabs;

export const COMMANDS: readonly Command[] = [
  { id: "today", title: "Talk for a minute", group: "Start", today: true, also: "record speak" },
  ...tabs,
  /* All fifteen, in the sheet under the record. */
  { id: "go:lessons", title: "Lessons", group: "Go to", href: "/lessons", also: "skills" },
  { id: "go:settings", title: "Settings", group: "Go to", href: "/settings", also: "preferences sound buzz vibrate think time privacy data help" },
  /* Settings' two most-wanted pages, each its own door since #479. */
  { id: "go:notifications", title: "Reminder", group: "Go to", href: "/settings/notifications", also: "notifications quiet hours knock" },
  { id: "go:account", title: "Your account", group: "Go to", href: "/settings/account", also: "profile name picture photo email password apple google sign out delete" },
  { id: "go:plan", title: "Plan", group: "Go to", href: "/settings/plan", also: "premium price cancel subscription" },
  { id: "go:shop", title: "Shop", group: "Go to", href: "/shop", also: "coins poses day off freeze" },
  { id: "go:say", title: "Say it better", group: "Go to", href: "/say", also: "your words saved swaps better phrases test" },
  ...LESSONS.map(
    (l): Command => ({
      id: `lesson:${l.id}`,
      title: l.title,
      group: "Lessons",
      href: `/lessons/${l.id}`,
      also: [TRAIT[l.trait].name, TRAIT_ALSO[l.trait]].filter(Boolean).join(" "),
    })
  ),
  ...TRAITS.map(
    (t): Command => ({
      id: `trait:${t.id}`,
      title: t.name,
      group: "Skills",
      href: `/practice/${t.id}`,
      ...(TRAIT_ALSO[t.id] ? { also: TRAIT_ALSO[t.id] } : {}),
    })
  ),
  { id: "practice:boss", title: "Weekly boss", group: "Games", href: "/boss", also: "cold topic read explain" },
  /* By the names Games gives them. That page knows their level, which is free today and what Premium opens, so it is where they go. */
  { id: "game:qa", title: MENU.qa.name, group: "Games", href: "/games", also: "questions pause" },
  { id: "practice:hostile", title: MENU.hostile.name, group: "Games", href: "/hostile", also: "questions claim interrogation" },
  { id: "practice:pen", title: MENU.room.name, group: "Games", href: "/interview", also: "practice interview job" },
  { id: "game:interview", title: MENU.interview.name, group: "Games", href: "/games", also: "job questions" },
  { id: "game:rush", title: MENU.rush.name, group: "Games", href: "/games", also: "clock countdown fast" },
  { id: "practice:upload", title: UPLOAD_ROW, group: "Games", href: "/upload", also: "upload file meeting" },
  { id: "theme:system", title: "Theme: System", group: "Appearance", theme: "system", also: "appearance auto" },
  { id: "theme:light", title: "Theme: Light", group: "Appearance", theme: "light", also: "appearance" },
  { id: "theme:dark", title: "Theme: Dark", group: "Appearance", theme: "dark", also: "appearance night" },
  { id: "about", title: "About", group: "About Ethos", href: "/about" },
  { id: "privacy", title: "Privacy", group: "About Ethos", href: "/privacy" },
  { id: "terms", title: "Terms", group: "About Ethos", href: "/terms" },
];

const fold = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/**
 * What a query finds, best first. Every word typed must start a word of
 * the row (its title, its group, its trait, its other names), so "pa"
 * finds Pausing and Pace and not "Up" or "space". A title that starts
 * with the query leads, then a title holding it, then the rest. A group
 * stays whole: groups are ordered by their best row, and rows inside a
 * group by how well they match, so no head is ever printed twice. The
 * list's own order breaks every tie, so an empty query is the list.
 */
export function findCommands(query: string, list: readonly Command[] = COMMANDS): Command[] {
  const q = fold(query);
  if (!q) return [...list];
  const terms = q.split(" ");
  const scored: { c: Command; score: number; at: number }[] = [];
  list.forEach((c, at) => {
    const title = fold(c.title);
    const words = `${title} ${fold(c.group)} ${fold(c.also ?? "")}`.split(" ");
    if (!terms.every((t) => words.some((w) => w.startsWith(t)))) return;
    const inTitle = terms.every((t) => title.split(" ").some((w) => w.startsWith(t)));
    scored.push({ c, at, score: title.startsWith(q) ? 0 : inTitle ? 1 : 2 });
  });
  const best = new Map<CommandGroup, { score: number; at: number }>();
  for (const s of scored) {
    const b = best.get(s.c.group);
    if (!b || s.score < b.score || (s.score === b.score && s.at < b.at)) best.set(s.c.group, { score: s.score, at: s.at });
  }
  return scored
    .sort((a, b) => {
      const ga = best.get(a.c.group)!;
      const gb = best.get(b.c.group)!;
      if (a.c.group !== b.c.group) return ga.score - gb.score || ga.at - gb.at;
      return a.score - b.score || a.at - b.at;
    })
    .map((s) => s.c);
}

/** The rows as they are drawn: each group's head over its rows, in the order found. */
export function groupCommands(found: readonly Command[]): { group: CommandGroup; rows: Command[] }[] {
  const out: { group: CommandGroup; rows: Command[] }[] = [];
  for (const c of found) {
    const last = out[out.length - 1];
    if (last && last.group === c.group) last.rows.push(c);
    else out.push({ group: c.group, rows: [c] });
  }
  return out;
}

/* Whether a screen answers the menu, and which tab a digit opens, live
   in lib/command-keys.ts, so the layout's key handler loads without this
   list and the topics under it (#508). */
export { commandsAllowed, HELD_SCREENS, tabForKey } from "./command-keys";
