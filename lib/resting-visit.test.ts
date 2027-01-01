import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Achievement } from "./achievements";
import type { BossWeek } from "./games-menu";
import type { GameTake } from "./log-games";

/**
 * After words the support line came up for (#562), the result praises nothing, and neither does Today. One tab
 * away the Log said 905 "Your best" in gold with a green "+305 since day 1", and You landed a medal with a sound
 * for the same recording (31 Dec, the last review). So for the rest of that visit (lib/account-gate.ts `resting`)
 * the two of them are in ink: every number is there, and none of them is held up as won.
 *
 * Both halves are held at once, in this order: what the pages are like on any other day, so that a rule that hid
 * everything would fail too, and then the same pages once they have been let rest. It cannot be undone in a visit.
 */

const store = new Map<string, string>();
const disk = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
vi.stubGlobal("localStorage", disk);

/** Midday today, and `n` days before it: the clock is this machine's, as it is on a phone. */
const at = (n: number) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - n, 0, 5).toISOString(); };
/* Nine days that go up a little, and today's, which is their best by far; and a boss they beat this morning. */
const SCORES = [600, 637, 674, 621, 658, 605, 642, 679, 626, 905];
const row = (score: number, i: number, over = {}) => ({ id: `r${i}`, created_at: at(SCORES.length - 1 - i), lesson_id: "lesson:the-cold-open:1", stars: 3, ethos_index: score, mode: "daily", scorable: true, duration_s: 62, filler_count: 1, fillers: [{ word: "um", t: 4 }], pauses: [{ t: 9, len: 1.2, kind: "pre" }], transcript: "One thing I would change about my school is the bell.", ...over });
const boss = (score: number, i: number, id: string) => row(score, i, { id, lesson_id: "boss:crispr", mode: "boss" });
const rows = [...SCORES.map((score, i) => row(score, i)), boss(590, 1, "stood"), boss(648, 9, "beaten")].sort((a, b) => a.created_at.localeCompare(b.created_at));
/* Two rounds of Hostile Q&A: today's was won, and is the best there has been. */
const held = (score: number) => ({ v: 1, game: "hostile", claimId: "zoos", verdict: { held: { score, citedMoment: "kept the claim", improve: "Name the cost." }, answered: { score: 64, citedMoment: "answered it", improve: "Shorter." }, composed: { score: 70, citedMoment: "steady", improve: "Slow down." }, coachLine: "You held it." }, questions: [] });
const rounds: GameTake[] = [{ id: "g0", lesson_id: "hostile-take", created_at: at(3), ethos_index: null, round: held(40) }, { id: "g1", lesson_id: "hostile-take", created_at: at(0), ethos_index: null, round: held(82) }];

vi.mock("next/navigation", () => ({ usePathname: () => "/history", useRouter: () => ({ push: () => {}, prefetch: () => {} }) }));
vi.mock("./use-warm", () => ({ useWarm: () => true }));
vi.mock("@/lib/use-warm", () => ({ useWarm: () => true }));
vi.mock("@/lib/client-data", async (real) => ({ ...(await real<object>()), heldSpine: () => rows, heldReps: () => rows, heldPremium: () => true, heldGameRounds: () => rounds, heldPracticeTakes: () => [] }));
/* a sheet is drawn over the whole phone, which nothing without a phone can do: here it is its title and what is in it */
vi.mock("@/components/ui/SheetPage", () => ({ SheetPage: ({ title, children }: { title: ReactNode; children: ReactNode }) => createElement("div", { "data-sheet": "" }, title, children) }));

const { LogSides } = await import("@/components/log/LogSides");
const { Earned, EarnedSheet } = await import("@/components/you/Earned");
const { letRest, resting } = await import("./account-gate");
const { achievements } = await import("./achievements");
const { BADGES_SEEN } = await import("./owed-once");
const { tailSays } = await import("./you");
const { BossKey } = await import("@/components/games/BossKey");
const { COLD_TOPICS } = await import("./cold-topics");

const plain = (html: string) => html.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const daily = (open: string | null = null) => renderToStaticMarkup(createElement(LogSides, { view: "daily", at: open, onMonth: () => {} }));
const games = () => renderToStaticMarkup(createElement(LogSides, { view: "games", at: null, onMonth: () => {} }));
/** Everything on the Log that is gold, green, or says that something went well (the last is the tick on a boss they beat). */
const PRAISE = /data-hue="gold"|data-tone="(?:gold|good)"|data-ink="|data-best="|data-beaten=""|class="log-up"|--good-ink|--gold|data-mark="good"|[Yy]our best|[Tt]he best is|best score|old best|since day[ \u00a0]1|the one to beat|up on the one before|>Won<|, won,|M23\.2 12\.4/;

/* What the shelf holds: one from last week, one that today's recording won, and one still to come. */
const [FIRST, TODAYS, LEFT] = achievements(null).slice(0, 3);
const all: Achievement[] = [
  { ...FIRST, earned: true, progress: 1, won: { rep: "r3", at: at(6), n: 1 } },
  { ...TODAYS, earned: true, progress: 1, won: { rep: "r9", at: at(0), n: 905 } },
  LEFT,
];
const shelf = () => renderToStaticMarkup(createElement(Earned, { all, onOpen: () => {}, onAll: () => {} }));
const sheet = (one: string | null) => renderToStaticMarkup(createElement(EarnedSheet, { all, one, here: () => true, wayTo: () => "/", onOne: () => {}, onAll: () => {}, onClose: () => {} }));

beforeEach(() => { store.clear(); store.set(BADGES_SEEN, JSON.stringify([FIRST.id])); });

describe("the Log and You, on any day and in the visit in which the support line came up", () => {
  it("any day: their best is gold, what went up is green, and what a recording won is first on the shelf", () => {
    expect(resting()).toBe(false);
    const log = daily("r9"), on = plain(log);
    expect(log).toMatch(PRAISE);
    expect(log).toContain('<p class="log-news" data-tone="gold">Your best</p>');
    expect(log).toContain('<b class="fig">+305</b>');
    expect(log).toMatch(/data-ink="gold"/);
    expect(on).toContain("old best");
    /* the sheet of today: their best, and the tick on the boss they beat */
    expect(log.slice(log.indexOf('data-sheet=""'))).toMatch(/[Yy]our best/);
    expect(log.slice(log.indexOf('data-sheet=""'))).toMatch(/M23\.2 12\.4/);
    const side = games();
    expect(plain(side)).toMatch(/won of 2 games/);
    expect(side).toMatch(/>Won</);
    expect(plain(shelf())).toMatch(new RegExp(`^Earned 2 of ${all.length} ${TODAYS.name}`));
    expect(sheet(TODAYS.id)).toMatch(/you-close-up land"/);
  });

  it("then: every number of that recording is there, and nothing on the Log says it was a good one", () => {
    letRest();
    expect(resting()).toBe(true);
    const log = daily("r9"), on = plain(log);
    expect(log.match(PRAISE)?.[0]).toBeUndefined();
    /* plainly: the score, what it is, its day, and the bar it is, at full strength because the number is its own */
    expect(log).toMatch(/aria-label="905, your last score, out of 1000, Today, Fillers"/);
    expect(on).toMatch(/your last score, out of 1000 Today, Fillers/);
    expect(log).toMatch(/aria-label="A bar for each of your 12 scores, from 600 to 905"/);
    /* their first score and what they have made are facts, and stay */
    expect(on).toMatch(/600 first score day 1/);
    expect(on).toMatch(/recordings? this week/);
    /* its day has a key with its score, in ink, and opens the recording */
    expect(log).toMatch(/aria-label="\d+, 905, 2 recordings"/);
    const day = log.slice(log.indexOf('data-sheet=""'));
    expect(day).toMatch(/data-rep="r9"/);
    expect(plain(day)).toMatch(/905/);
  });

  it("nor on the games' side: how each went is said, and it stands as tall as it did", () => {
    const side = games(), on = plain(side);
    expect(side.match(PRAISE)?.[0]).toBeUndefined();
    expect(on).toMatch(/games so far/);
    expect(on).toMatch(/Hostile Q&amp;A, held your ground/);
    expect(on).toMatch(/82/);
    expect(side).toMatch(/style="--h:0\.946/);
  });

  it("nor on You: what that recording won is not on the shelf, nothing lands, and it stays owed", () => {
    const html = shelf(), on = plain(html);
    expect(on).toContain(FIRST.name);
    expect(on).not.toContain(TODAYS.name);
    /* and no count that the shelf does not have */
    expect(on).toMatch(/^Earned (?!\d)/);
    expect(html).toContain('aria-label="Earned"');
    expect(html).not.toMatch(/class="land"|opacity:0/);
    expect(store.get(BADGES_SEEN)).toBe(JSON.stringify([FIRST.id]));
    /* behind the heading all of them are there as ever, for whoever looks, and the one they open does not land */
    expect(plain(sheet(null))).toContain(TODAYS.name);
    expect(plain(sheet(null))).toContain(`2 of ${all.length}`);
    expect(sheet(TODAYS.id)).not.toMatch(/you-close-up land"/);
  });

  it("nor on the rest of You: how many days it is, and not that it is their longest; no best score in gold, and no gain in green", () => {
    expect(tailSays({ days: 10, best: 10 }).aside).toBe("Your longest yet");
    expect(tailSays({ days: 10, best: 10 }, null, true)).toEqual({ says: "10 days in a row", aside: null });
    /* what they once did is a fact, and stays */
    expect(tailSays({ days: 3, best: 10 }, null, true).aside).toBe("Best 10");
    expect(readFileSync("components/you/Tail.tsx", "utf8")).toContain("tailSays(run, needs, resting())");
    expect(readFileSync("components/demos/TailSheet.tsx", "utf8")).toContain("{longest && resting() ? null : <p");
    expect(readFileSync("app/you/page.tsx", "utf8")).toContain("const best = resting() ? null : ");
    expect(readFileSync("components/you/Five.tsx", "utf8")).toContain("gain={resting() ? null : row.gain}");
  });

  it("nor on Games, where Continue leads from a game: the boss is only done, no tile has a best, and no key asks to be pressed", () => {
    const poster = (week: BossWeek, quiet: boolean) => renderToStaticMarkup(createElement(BossKey, { topic: COLD_TOPICS[0], week, last: 640, premium: true, arrive: false, quiet }));
    expect(poster("open", false)).toMatch(/class="boss-face" data-tone="go"/);
    expect(poster("open", true)).toMatch(/class="boss-face" data-tone="plain"/);
    expect(poster("open", true)).not.toMatch(/data-tone="go"/);
    const page = readFileSync("app/games/page.tsx", "utf8");
    expect(page).toContain("bossWeek(take, { beaten: !quiet && beatenThisWeek(spine, now), share: quiet ? null : share })");
    expect(page).toContain("const stats = quiet ? null : tileStats(");
    expect(page).toMatch(/<BossKey [^\n]*quiet=\{quiet\}/);
    /* and his own page, and the groove on Today's record */
    expect(readFileSync("app/boss/page.tsx", "utf8")).toContain("const quiet = done && resting(), won = done && !quiet && !!taken?.beaten;");
    expect(readFileSync("components/home/Today.tsx", "utf8")).toContain("groovesOf(life.on, said.rows, cutGold)");
  });

  it("nor what this phone has not shown them yet, whatever day it was won: a visit can go past midnight", () => {
    store.set(BADGES_SEEN, "[]");
    expect(plain(shelf())).not.toMatch(new RegExp(`${FIRST.name}|${TODAYS.name}`));
    expect(store.get(BADGES_SEEN)).toBe("[]");
  });
});
