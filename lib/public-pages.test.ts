import { readFileSync } from "node:fs";
import { createElement, type ComponentType } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { LESSONS } from "@/content/lessons";
import { FREE_DAYS } from "./allowance-copy";
import { DAY_ROTATION, needsPremium, gameById } from "./games";
import { askFit, MENU } from "./games-menu";
import { COLD_TOPICS, inSentence } from "./cold-topics";
import { bossWords } from "./home";
import { HOSTILE_FREE_ROUNDS } from "./hostile";
import { needsAccount } from "./account-gate";
import { VOICE_SLOTS, voiceOf } from "./envelope";
import { DAILY_GRANT } from "./metering";
import { FIRST_PRICE_CENTS, FLOOR_PRICE_CENTS, LADDER_CENTS } from "./pricing";
import { PER_RECORD } from "./record";
import { FOUR_WEEKS, weave } from "@/components/demos/tail";
import { DAYS } from "@/app/(marketing)/about/example";
import { BOSS, ROOMS } from "@/app/(marketing)/about/Shown";

/**
 * About, Privacy and Terms, as the server sends them: what a stranger, a search
 * engine and a phone on one bar of signal read before any of our code runs.
 */
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push() {}, replace() {}, back() {}, prefetch() {} }),
  usePathname: () => "/about",
  useParams: () => ({}),
}));

const html = async (page: Promise<{ default: ComponentType }>) => renderToString(createElement((await page).default)).replace(/<!-- -->/g, "");
const words = (h: string) => h.replace(/<svg[\s\S]*?<\/svg>/g, " ").replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const about = () => html(import("@/app/(marketing)/about/page"));
const privacy = () => html(import("@/app/(marketing)/privacy/page"));
const terms = () => html(import("@/app/(marketing)/terms/page"));

describe("About", () => {
  it("is all there before any code is: the sentence, the three things, what you get and the key", async () => {
    const said = words(await about());
    for (const line of ["Speaking practice that counts your ums", "A minute is a line", "A recording is a groove", "A day is a stripe", "What you get", "your turn"]) expect(said).toContain(line);
    expect(said.match(/Get started/g)).toHaveLength(2);
  });

  it("one key, twice, and both go past the landing's own copy of the sentence", async () => {
    const h = await about();
    expect(h.match(/<a class="key [^"]*" data-tone="go" href="([^"]+)"/g)).toHaveLength(2);
    expect([...h.matchAll(/data-tone="go" href="([^"]+)"/g)].map((m) => m[1])).toEqual(["/welcome#hello", "/welcome#hello"]);
    expect(readFileSync("app/welcome/FirstRun.tsx", "utf8")).toContain('window.location.hash === "#hello"');
  });

  /** each game on the page, and how often it says that is open to somebody who has paid nothing */
  const rooms = (h: string) => Object.fromEntries([...h.matchAll(/<li class="about-room"[\s\S]*?<h3>([^<]+)<\/h3>[\s\S]*?<p class="about-free">([^<]+)<\/p>/g)].map((m) => [m[1].replace(/&amp;/g, "&"), m[2]]));
  const free = async (h: string) => {
    const said = words(h).replace(/\u00a0|&nbsp;/g, " ");
    for (const line of [`${DAILY_GRANT} scores a day`, `${LESSONS.length} lessons`, /* Day 1 is never held back (lib/log.ts logList), or the first run's "you can play day one back" is not true. */ `${FREE_DAYS} days of your Log, and day 1`, "The weekly boss", "1 go a week"]) expect(said).toContain(line);
    /* Interrupted and the pen are free, Hostile Q&A so many rounds a day, and of the two that are not one is open each day, a round of it, in turn (lib/games.ts gameOpen): with two of them that is every other day. */
    expect(needsPremium(gameById("qa")!)).toBe(false);
    expect([needsPremium(gameById("rush")!), needsPremium(gameById("interview")!)]).toEqual([true, true]);
    expect([...DAY_ROTATION].sort()).toEqual(["interview", "rush"]);
    expect(rooms(h)).toEqual({ "Interrupted": "Any time", "Hostile Q&A": `${HOSTILE_FREE_ROUNDS} rounds a day`, "Sell me this pen": "Any time", "Speed rush": "Once every other day", "Interview": "Once every other day" });
  };

  it("while nothing is on sale, says what you get and not a word about a plan nobody can have", async () => {
    const h = await about();
    await free(h);
    expect(words(h)).toContain("All of it is free.");
    expect(h.replace(/<[^>]+>/g, " ")).not.toMatch(/Premium|invite code/);
    expect(h).not.toMatch(/royal|<dl|about-price/);
  });

  it("where it is, says what each plan gives in the figures the code keeps", async () => {
    vi.resetModules();
    vi.doMock("@/lib/use-on-sale", () => ({ useOnSale: () => true }));
    const h = await about();
    vi.doUnmock("@/lib/use-on-sale");
    vi.resetModules();
    await free(h);
    expect(words(h)).not.toContain("All of it is free");
    expect(words(h)).toContain("Money never buys a score, a star or a stripe.");
    const adds = Object.fromEntries([...h.matchAll(/<dt>([^<]+)<\/dt><dd>([^<]+)<\/dd>/g)].map((m) => [m[1].replace(/&amp;/g, "&"), m[2].replace(/\u00a0/g, " ")]));
    expect(adds).toEqual({ "Recordings scored": "Every one", "Your Log": "All of it", "Hostile Q&A": "More rounds", "Speed rush, Interview": "Any time", "Weekly boss": "Any topic, any time" });
  });

  it("has the games and the boss in the app's own words and colours, and every game there is", () => {
    /* what says them in the app needs a phone (lib/games-menu.ts, lib/home.ts), and this page is drawn by a server */
    expect(ROOMS.map((r) => r.id).sort()).toEqual(Object.keys(MENU).sort());
    for (const r of ROOMS) expect({ name: r.name, line: r.line, cover: r.cover }, r.id).toEqual(MENU[r.id]);
    expect(COLD_TOPICS.map((t) => `Explain ${inSentence(t.title)}`)).toContain(BOSS.asks);
    expect(BOSS.fit).toBe(askFit(BOSS.asks));
    expect(BOSS.does).toBe(bossWords("El Niño").line);
  });

  it("sends no price: the iPhone app opens this page too, and Premium is Apple's to price there", async () => {
    expect(await about()).not.toMatch(/A\$|\$\d|12\.99|6\.99/);
    /* What it says on the web, once it knows it is there: a first price, a floor, and one step between months. */
    const steps = LADDER_CENTS.slice(1).map((c, i) => LADDER_CENTS[i] - c);
    expect(new Set(steps).size).toBe(1);
    expect([LADDER_CENTS[0], LADDER_CENTS.at(-1)]).toEqual([FIRST_PRICE_CENTS, FLOOR_PRICE_CENTS]);
  });

  it("says the numbers it shows are an example, to somebody looking and to somebody listening", async () => {
    const h = await about();
    expect(words(h)).toContain("an example");
    expect(h.match(/aria-label="An example[^"]*"/g)).toHaveLength(3);
  });

  it("what it says of the record and the tail is what they do", async () => {
    const said = words(await about());
    expect(said).toContain(`${PER_RECORD} fill a record, and then it goes gold.`);
    /* a day is a stripe, and twenty eight of them are one band: the picture beside the words has three of those and the days since */
    expect(FOUR_WEEKS).toBe(4 * 7);
    expect(said).toContain("Every day in a row adds a gold stripe to his tail, and every four weeks are woven into one band.");
    expect(weave(DAYS)).toEqual([1, 2, 3].map((n) => n * FOUR_WEEKS));
  });

  it("is sent with every picture finished: nothing on it waits for a phone to wake", async () => {
    const h = await about();
    expect(h).not.toContain("data-shows");
    const line = /<div class="line about-line"[\s\S]*?<\/div>/.exec(h)![0];
    expect(line.match(/data-up=""/g)).toHaveLength(48);
    expect([...line.matchAll(/<b[^>]*>(\d)<\/b>/g)].map((m) => m[1])).toEqual(["1", "2", "3"]);
    /* and what was counted in it is only ever said as what it comes to */
    expect(words(h)).toMatch(/Fillers 3 ums Pausing 4 pauses Pace 148 words a minute/);
    /* with none of the code that plays a record or grows a tail: those are drawn here (app/(marketing)/about/Shown.tsx) */
    const code = ["Plays", "Plans", "Price"].map((f) => readFileSync(`app/(marketing)/about/${f}.tsx`, "utf8")).join("\n");
    expect(code).not.toMatch(/components\/(record|demos|you)\/|\.\/(Shown|example)"/);
    expect(readFileSync("app/(marketing)/about/Shown.tsx", "utf8")).not.toMatch(/^\s*"use client"/);
  });

  it("promises nothing: no job, no nerves gone, no confidence", async () => {
    expect(words(await about())).not.toMatch(/confiden|anxi|nerves|guarantee|transform|journey|unlock|\bAI\b|\b(gym|workout|drill|reps?|training|exercise)\b/i);
  });
});

describe("Privacy and Terms", () => {
  it("open on a list of every part on the page, and each one is there", async () => {
    for (const [page, least] of [[await privacy(), 12], [await terms(), 8]] as const) {
      const listed = [...page.matchAll(/<a href="#([\w-]+)" class="legal-jump">([^<]+)</g)].map((m) => [m[1], m[2]]);
      const parts = [...page.matchAll(/<section id="([\w-]+)" class="legal-part">/g)].map((m) => m[1]);
      expect(listed.length).toBeGreaterThanOrEqual(least);
      expect(listed.map(([id]) => id)).toEqual(parts);
      /* and it is called what its own heading says */
      const heads = [...page.matchAll(/<h2 class="section-head[^"]*">([^<]+)<\/h2>/g)].map((m) => m[1]);
      expect(heads).toEqual(listed.map(([, name]) => name));
    }
  });

  it("says the first recording comes before the account and the one after a score needs one, as the gate has it", async () => {
    const guest = { signedIn: true, anonymous: true, pendingEmail: false };
    const spoken = { young: false, ready: true, scored: true, later: true, known: false };
    expect(needsAccount({ signedIn: false, anonymous: false, pendingEmail: false }, "/rep", false, { ...spoken, scored: false, later: false })).toBe(false);
    expect(needsAccount(guest, "/rep", false, spoken)).toBe(true);
    /* and nobody under 16, or who has not said, ever reaches the recorder */
    expect(needsAccount(guest, "/rep", false, { ...spoken, scored: false, young: true })).toBe(true);
    expect(needsAccount(guest, "/rep", false, { ...spoken, scored: false, ready: false })).toBe(true);
    /* what holds a recording and what deletes it, without an account */
    expect(needsAccount(guest, "/settings/data", false, spoken)).toBe(false);
    const said = words(await privacy());
    expect(said).toContain("The introduction, your first recording and its score come before an account.");
    expect(said).toContain("if you are under 16 it stops there: there is no recording. Once a recording has been scored, Ethos asks for an account before the next one.");
    expect(said).toContain("until you delete it: on the recording’s own page, or in Settings, under Privacy and data. Neither needs an account.");
    expect(said).not.toMatch(/account before your first recording/);
    for (const route of ["app/api/recordings/route.ts", "app/api/recordings/[id]/route.ts", "app/api/account/route.ts"]) expect(readFileSync(route, "utf8"), route).not.toMatch(/if \([^)]*\.anonymous/);
    /* "until you delete it" is the whole of it: the one sweep there is takes the guest login's accounts and nobody else's. */
    expect(readFileSync("app/api/push/cron/route.ts", "utf8").match(/sweep\w+\(db\)/g)).toEqual(["sweepGuestAccounts(db)"]);
  });

  it("names the loudness kept with a recording, in the number of numbers it is kept in", async () => {
    const heard = voiceOf({ rate: 20, clock: true, levels: Array.from({ length: 1200 }, (_, i) => (i % 40 < 20 ? 0.02 : 0.4)) }, 60);
    expect(heard).toHaveLength(VOICE_SLOTS);
    expect(words(await privacy())).toContain(`how loud each part of a recording was (${VOICE_SLOTS} numbers from 0 to 100)`);
  });

  it("the tester's consent opens on the Testers part, by the address it was given", async () => {
    const { CONSENT } = await import("@/content/tester");
    const link = CONSENT.items.flatMap((i) => ("link" in i ? [i.link.href] : []))[0];
    expect(link).toBe("/privacy#testers");
    expect(await privacy()).toContain('<section id="testers"');
  });

  it("no price in what the server sends of Terms either", async () => {
    expect(await terms()).not.toMatch(/A\$\d/);
  });
});
