import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LESSONS } from "@/content/lessons";
import { TRAITS } from "@/content/traits";
import { COMMANDS, HELD_SCREENS, TAB_LABELS, commandsAllowed, findCommands, groupCommands, tabForKey } from "./commands";
import { MENU } from "./games-menu";
import { TAB_HREFS } from "./tabs";

const nav = readFileSync("components/Nav.tsx", "utf8");
const titles = (rows: { title: string }[]) => rows.map((r) => r.title);

/*
 * The command menu's list and its rules (#438). The menu is how a
 * keyboard gets around, so what it lists, what a few letters find and
 * where it stays shut are pinned here, without a browser.
 */
describe("what the menu lists", () => {
  it("every row goes somewhere or does something, under its own id", () => {
    const ids = new Set(COMMANDS.map((c) => c.id));
    expect(ids.size).toBe(COMMANDS.length);
    for (const c of COMMANDS) {
      const does = [c.href, c.theme, c.today].filter((v) => v !== undefined);
      expect(does.length, c.id).toBe(1);
      if (c.href) expect(c.href, c.id).toMatch(/^\/[\w/-]*$/);
    }
  });

  it("the tabs, named as the bar names them, in its order, on the digits from 1", () => {
    const tabs = COMMANDS.filter((c) => c.key);
    expect(tabs.map((c) => c.href)).toEqual([...TAB_HREFS]);
    expect(tabs.map((c) => c.key)).toEqual(TAB_HREFS.map((_, i) => String(i + 1)));
    expect(titles(tabs)).toEqual([...TAB_LABELS]);
    // Nav.tsx draws the same words: `{ href: "/games", label: "Games", ... }`.
    TAB_HREFS.forEach((href, i) => {
      expect(nav, href).toContain(`{ href: "${href}", label: "${TAB_LABELS[i]}"`);
    });
  });

  it("the lessons, which are a sheet on Today and no longer a tab", () => {
    const row = COMMANDS.find((c) => c.href === "/lessons");
    expect(row).toMatchObject({ title: "Lessons", group: "Go to" });
    expect(row?.key).toBeUndefined();
    expect(findCommands("lessons")[0].href).toBe("/lessons");
  });

  it("every lesson and every trait, by its own name", () => {
    for (const l of LESSONS) {
      expect(COMMANDS.find((c) => c.href === `/lessons/${l.id}`)?.title, l.id).toBe(l.title);
    }
    for (const t of TRAITS) {
      expect(COMMANDS.find((c) => c.href === `/practice/${t.id}`)?.title, t.id).toBe(t.name);
    }
  });

  it("opens on the list itself, Start first", () => {
    expect(findCommands("")).toEqual([...COMMANDS]);
    expect(findCommands("   ")[0].title).toBe("Talk for a minute");
  });

  it("keeps its words inside the copy rules", () => {
    for (const c of COMMANDS) {
      expect(c.title, c.id).not.toMatch(/—|–/);
      expect(`${c.title} ${c.also ?? ""}`, c.id).not.toMatch(/\b(gym|workout|drill|rep|reps|training)\b/i);
    }
  });
});

describe("what a few letters find", () => {
  it("a word typed must start a word of the row", () => {
    /* #490: a lesson's title now starts with the query ("Pause between
       sentences"), so it leads; the two traits are still found. */
    expect(titles(findCommands("pa"))[0]).toBe("Pause between sentences");
    expect(titles(findCommands("pa"))).toEqual(expect.arrayContaining(["Pausing", "Pace"]));
    // "Up" is not "pa", and neither is the middle of a word.
    expect(titles(findCommands("pa"))).not.toContain("Upload a recording");
    expect(titles(findCommands("og"))).not.toContain("Log");
  });

  it("a title that starts with the query leads", () => {
    expect(findCommands("set")[0].title).toBe("Settings");
    expect(findCommands("log")[0].title).toBe("Log");
    expect(findCommands("the closed")[0].title).toBe("The closed mouth");
  });

  it("finds Settings' own pages by what they hold (#479)", () => {
    expect(findCommands("reminder")[0].href).toBe("/settings/notifications");
    expect(findCommands("password")[0].href).toBe("/settings/account");
    expect(findCommands("acc")[0].title).toBe("Your account");
    expect(findCommands("vibrate")[0].href).toBe("/settings");
  });

  it("answers to other names, case and accents aside", () => {
    expect(titles(findCommands("history"))).toContain("Log");
    expect(titles(findCommands("DARK"))).toEqual(["Theme: Dark"]);
    expect(titles(findCommands("coins"))).toEqual(["Shop"]);
    expect(titles(findCommands("q&a"))).toContain("Hostile Q&A");
  });

  it("finds a trait's lessons by the trait's name", () => {
    const found = findCommands("fillers");
    expect(found[0].title).toBe("Fillers");
    const lessons = found.filter((c) => c.group === "Lessons");
    expect(lessons.length).toBe(LESSONS.filter((l) => l.trait === "fillers").length);
  });

  it("every word typed must be found", () => {
    expect(titles(findCommands("theme li"))).toEqual(["Theme: Light"]);
    expect(findCommands("theme zzz")).toEqual([]);
    expect(findCommands("zzz")).toEqual([]);
  });

  it("never prints a group's head twice", () => {
    for (const q of ["pa", "the", "s", "l", "p", "t", "a", "re", "lesson"]) {
      const heads = groupCommands(findCommands(q)).map((g) => g.group);
      expect(new Set(heads).size, q).toBe(heads.length);
    }
  });

  it("draws the rows it found, all of them, in order", () => {
    const found = findCommands("p");
    expect(groupCommands(found).flatMap((g) => g.rows)).toEqual(found);
  });
});

/* "speed rush" found nothing, and "interview" only the other game. */
describe("the games, by the names Games gives them", () => {
  it.each(Object.values(MENU).map((g) => g.name))("finds %s first", (name) => {
    expect(findCommands(name)[0]?.title).toBe(name);
  });
  it("and the plan, by what it is for", () => {
    for (const q of ["plan", "premium", "cancel"]) expect(findCommands(q).map((c) => c.href), q).toContain("/settings/plan");
  });
  it("the key drawn beside a tab opens it from the open list too, while nothing is typed", () => {
    const sheet = readFileSync("components/CommandSheet.tsx", "utf8");
    expect(sheet).toMatch(/query === "" && !e\.metaKey && !e\.ctrlKey && !e\.altKey \? found\.find\(\(c\) => c\.key === e\.key\)/);
    /* which is only safe while no name starts with a figure */
    expect(COMMANDS.filter((c) => /^\d/.test(c.title))).toEqual([]);
  });
});

describe("where the menu and its keys answer", () => {
  it("on every tab, a lesson, a stored recording and the screens behind You", () => {
    for (const path of [...TAB_HREFS, "/lessons/the-cold-open", "/rep/8b1f0c1e-22aa", "/settings", "/shop", "/words"]) {
      expect(commandsAllowed(path), path).toBe(true);
    }
  });

  it("never on a screen that keeps the keyboard: the same ones the tab bar leaves", () => {
    const bare = nav.slice(nav.indexOf("const BARE"), nav.indexOf("const DETAIL"));
    const routes = [...bare.matchAll(/^\s*"(\/[\w-]+)",/gm)].map((m) => m[1]);
    expect(routes.length).toBeGreaterThan(10);
    for (const route of routes) {
      expect(commandsAllowed(route), route).toBe(false);
      // A stored recording is the one page under them that is a page to read.
      if (route !== "/rep") expect(commandsAllowed(`${route}/anything`), `${route}/anything`).toBe(false);
    }
    expect(commandsAllowed("/rep")).toBe(false);
    expect(commandsAllowed("/rep/new/extra")).toBe(false);
  });

  it("and the other way round: every screen that keeps the keyboard is one the tab bar leaves (#508's split, the final pass)", () => {
    const bare = nav.slice(nav.indexOf("const BARE"), nav.indexOf("const DETAIL"));
    const detail = nav.slice(nav.indexOf("const DETAIL"), nav.indexOf("export function Nav"));
    const bareRoutes = [...bare.matchAll(/^\s*"(\/[\w-]+)",/gm)].map((m) => m[1]);
    const detailRoutes = [...detail.matchAll(/"(\/[\w-]+)"/g)].map((m) => m[1]);
    expect(detailRoutes).toContain("/say");
    for (const held of HELD_SCREENS) {
      const leftByBar = bareRoutes.includes(held) || detailRoutes.some((d) => held.startsWith(`${d}/`));
      expect(leftByBar, `${held} keeps the keyboard but the tab bar stays`).toBe(true);
    }
    // Say it better's test (#507) keeps it; its page and a lesson keep the bar and the keys.
    expect(commandsAllowed("/say/test")).toBe(false);
    expect(commandsAllowed("/say")).toBe(true);
    expect(commandsAllowed("/lessons/the-cold-open")).toBe(true);
  });

  it("a digit opens its tab, and nothing else is a tab's key", () => {
    expect(["1", "2", "3", "4"].map(tabForKey)).toEqual(TAB_HREFS);
    expect(tabForKey("1")).toBe("/");
    expect(tabForKey("2")).toBe("/games");
    expect(tabForKey("4")).toBe("/you");
    for (const key of ["0", "5", "6", "k", "", "Enter", "11"]) expect(tabForKey(key), key).toBeNull();
  });
});
