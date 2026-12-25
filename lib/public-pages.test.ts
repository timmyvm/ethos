import { readFileSync } from "node:fs";
import { createElement, type ComponentType } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { LESSONS } from "@/content/lessons";
import { FREE_DAYS } from "./allowance-copy";
import { needsPremium, gameById } from "./games";
import { HOSTILE_FREE_ROUNDS } from "./hostile";
import { needsAccount } from "./account-gate";
import { VOICE_SLOTS, voiceOf } from "./envelope";
import { DAILY_GRANT } from "./metering";
import { FIRST_PRICE_CENTS, FLOOR_PRICE_CENTS, LADDER_CENTS } from "./pricing";
import { PER_RECORD } from "./record";
import { COILED } from "@/components/demos/tail";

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
  it("is all there before any code is: the sentence, the three things, the plans and the key", async () => {
    const said = words(await about());
    for (const line of ["Speaking practice that counts your ums.", "A minute is a line", "A recording is a groove", "A day is a stripe", "What you get", "your turn"]) expect(said).toContain(line);
    expect(said.match(/Get started/g)).toHaveLength(2);
  });

  it("one key, twice, and both go past the landing's own copy of the sentence", async () => {
    const h = await about();
    expect(h.match(/<a class="key [^"]*" data-tone="go" href="([^"]+)"/g)).toHaveLength(2);
    expect([...h.matchAll(/data-tone="go" href="([^"]+)"/g)].map((m) => m[1])).toEqual(["/welcome#hello", "/welcome#hello"]);
    expect(readFileSync("app/welcome/FirstRun.tsx", "utf8")).toContain('window.location.hash === "#hello"');
  });

  it("while nothing is on sale, says what you get and not a word about a plan nobody can have", async () => {
    const h = await about(), table = h.slice(h.indexOf('<table class="about-plans"'), h.indexOf("</table>"));
    const rows = Object.fromEntries([...table.matchAll(/<tr><th scope="row">([^<]+)<\/th><td>([^<]+)<\/td><\/tr>/g)].map((m) => [m[1], m[2]]));
    expect(Object.keys(rows)).toHaveLength(7);
    expect(rows["Recordings with a number"]).toBe(`${DAILY_GRANT} a day`);
    expect(h.replace(/<[^>]+>/g, " ")).not.toMatch(/Premium|invite code/);
  });

  it("where it is, says what each plan gives in the figures the code keeps", async () => {
    vi.resetModules();
    vi.doMock("@/lib/use-on-sale", () => ({ useOnSale: () => true }));
    const h = await about();
    vi.doUnmock("@/lib/use-on-sale");
    vi.resetModules();
    const rows = Object.fromEntries([...h.matchAll(/<tr><th scope="row">([^<]+)<\/th><td>([^<]+)<\/td><td>([^<]+)<\/td><\/tr>/g)].map((m) => [m[1].replace(/&amp;/g, "&"), [m[2], m[3]]]));
    expect(rows["Lessons"]).toEqual([`All ${LESSONS.length}`, `All ${LESSONS.length}`]);
    expect(rows["Recordings with a number"]).toEqual([`${DAILY_GRANT} a day`, "Every one"]);
    /* Day 1 is never held back (lib/log.ts logList), or the first run's "you can play day one back" is not true. */
    expect(rows["Your Log"].map((x) => x.replace(/\u00a0/g, " "))).toEqual([`Last ${FREE_DAYS} days, and day 1`, "All of it"]);
    expect(rows["Hostile Q&A"][0]).toBe(`${HOSTILE_FREE_ROUNDS} rounds a day`);
    /* Interrupted is free, and the two that are not are free one round a day (lib/games.ts gameOpen). */
    expect(needsPremium(gameById("qa")!)).toBe(false);
    expect(rows["Interrupted"]).toEqual(["Any time", "Any time"]);
    expect([needsPremium(gameById("rush")!), needsPremium(gameById("interview")!)]).toEqual([true, true]);
    expect(rows["Speed rush, Interview"]).toEqual(["1 round a day", "Any time"]);
    expect(Object.keys(rows)).toHaveLength(7);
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
    expect(said).toContain(`After ${COILED} it won’t fit beside him.`);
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
