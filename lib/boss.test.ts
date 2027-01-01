import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BossKey } from "@/components/games/BossKey";
import {
  BOSS_DONE_LINE,
  BOSS_RESEARCH_SECONDS,
  bossCardTopic,
  bossXpMultiplier,
  lastBossWeek,
  takeThisWeek,
  type BossTakeRow,
} from "./boss";
import * as boss from "./boss";
import { COLD_TOPICS, inSentence, longTopic, weeklyTopic } from "./cold-topics";
import { bossWeeks, gamesPlayed } from "./log-games";
import { recordingName } from "./log";
import { BOSS_RULE } from "./boss-page";
import { MENU, bossCameTo, bossFigures, bossSays, bossTakes, type BossWeek } from "./games-menu";
import { rideTarget } from "./ride-win";
import { BOSS_XP_BASE } from "./rep-config";

/*
 * #486 (Timothy, 16 Nov, on /boss's card: "they don't need to know any
 * time frame", "get rid of 6 days left", the fact-check line "somewhere
 * else or not said at all", "last 6 weeks is really confusing"). Games
 * and the boss's first screen say the topic and what is asked, and no
 * clock; the clock runs on the reading.
 */
describe("the boss says what it asks, not its clocks", () => {
  /* the Interview's time is its own, and what is asked of it */
  const games = ["app/games/page.tsx", "components/games/BossKey.tsx", "lib/games-menu.ts"].map((f) => readFileSync(f, "utf8")).join("\n").replace(MENU.interview.line, "");
  const page = readFileSync("app/boss/page.tsx", "utf8");
  const first = page.slice(page.indexOf("  const spins = "));
  const reading = page.slice(page.indexOf("if (reading && topic) {"), page.indexOf("  const spins = "));
  const words = readFileSync("lib/boss-page.ts", "utf8");

  it("prints no time frame, no countdown and no promise of what the take earns before Start", () => {
    for (const [where, src] of [["Games", games], ["the first screen", first], ["its words", words]] as const) {
      for (const gone of [/Read for \d/, /Explain it in/, /days left/, /"Last day"/, /90 seconds|1:30|a minute and a half/, /delivery score/, /BOSS_RESEARCH_SECONDS/]) {
        expect(src, `${where} ${gone}`).not.toMatch(gone);
      }
    }
    expect(BOSS_RULE).toBe("Read it. Then say all of it from memory.");
    expect(BOSS_RULE).not.toMatch(/\d|second|minute/);
    expect(readFileSync("app/boss/layout.tsx", "utf8")).not.toMatch(/\d+\s*(minutes?|seconds?)/);
  });

  /* #558, Timothy: "make it clearer that plate tectonics is the topic". Under
     "Weekly boss" a bare topic read as the boss's own name, so on Games it is
     what you do with it. */
  it("says the topic as what you do with it, in a sentence that reads", () => {
    const html = (week: BossWeek, last?: number | null, all = false) => renderToStaticMarkup(createElement(BossKey, { topic: COLD_TOPICS.find((t) => t.id === "dunning-kruger")!, week, last, premium: false, arrive: false, all })).replace(/<svg[\s\S]*?<\/svg>/g, "");
    expect(html("open")).toContain(">This week’s boss<");
    expect(html("open")).toContain("Explain the Dunning\u2013Kruger effect");
    /* open or unread it is the one orange key, and it says what there is to beat, as a figure and the words that say what it is; done, there is nothing left to press for */
    expect(html("open", 621)).toMatch(/data-tone="go"[\s\S]*>621<\/b> <span class="cap">to beat</);
    expect(html("open", 621)).toMatch(/<span class="key boss-go" data-tone="go"[^>]*>Take him on</);
    expect(html("open", null)).not.toMatch(/to beat/);
    expect(html(null, 621)).toContain('data-tone="go"');
    for (const week of ["done", "beaten", "standing"] as const) expect(html(week, 621)).not.toMatch(/Explain|to beat/);
    /* and then it is how it went that is said as big as it was asked, with him up on it as it left him. Beaten, it is gold until Monday. */
    expect(html("beaten", 621, true)).toMatch(/data-pose="beaten"[\s\S]*data-tone="gold"[\s\S]*All points covered[\s\S]*New one on Monday/);
    /* beaten on the score with a point missed, it says that: "All points covered" stood over "3 of 4 points" (true or gone) */
    expect(html("beaten", 621)).toMatch(/data-pose="beaten"[\s\S]*data-tone="gold"[\s\S]*Won on score[\s\S]*New one on Monday/);
    expect(html("beaten", 621)).not.toContain("All points covered");
    expect(html("standing", 621)).toMatch(/data-pose="smug"[\s\S]*data-tone="plain"[\s\S]*Some points were missed[\s\S]*New one on Monday/);
    /* and the key on it is paper: the orange has gone with what there was to press for */
    for (const week of ["done", "beaten", "standing"] as const) expect(html(week, 621)).toMatch(/<span class="key boss-go" data-tone="plain"[^>]*>See how it went</);
    /* where nobody can say how it went he is asleep on it, resting till Monday: wide-eyed, he meant nothing */
    expect(html("done", 621)).toMatch(/data-pose="asleep"[\s\S]*data-tone="plain"[\s\S]*Done this week/);
    /* the key is as wide when what is read arrives: a score to beat that this phone knows of (lib/kept-count.ts) keeps its place beside it while it is read. For everybody else nothing is kept, from the server's own first frame, nor once they did not come: it was kept for everybody, and the page's one orange key jumped 106 to the left as Games woke */
    const cold = renderToStaticMarkup(createElement(BossKey, { topic: null, week: null, last: undefined, premium: null, arrive: false, waits: true })).replace(/<svg[\s\S]*?<\/svg>/g, "");
    expect(cold).toMatch(/<span class="boss-beat" aria-hidden="true"><\/span>/);
    /* and what he asks keeps its place unseen until the phone has said the week: Games is there at once, with no row of dots on it (scripts/check-held.mjs) */
    expect(cold).toMatch(/<span class="boss-ask" data-fit="l" style="visibility:hidden">/);
    expect(cold).not.toContain("skeleton");
    for (const known of [html(null, undefined), html("open", null)]) expect(known).not.toContain("boss-beat");
    const games = readFileSync("app/games/page.tsx", "utf8");
    expect(games).toMatch(/waits=\{owed && !spine && !spineFailed\}/);
    expect(games).toMatch(/const \[owed, setOwed\] = useState\(false\);/);
    expect(games).toMatch(/setOwed\(keptBoss\(phoneAccount\(\)\)\);/);
  });

  /* The stakes, and the boss's own clock is nobody's to see before Start (#486): he had a stopwatch in his paw on both. */
  it("shows what there is to beat before Start: how many points, never what, and one number", () => {
    /* he stands there alone: a row of grey dots over his feet was his points, and nobody knew */
    expect(first).toMatch(/<span className="boss-stands"><Demos pose=\{!done \? "focused" : /);
    expect(first).not.toMatch(/BossRow|boss-dots/);
    /* a server does not know the week: how many there are is not said until the phone has said which topic it is, nor how many goes before the plan has */
    for (const held of [/topic && !reel\.rolling && known \? "boss-beats" : "boss-beats invisible"/, /className=\{topic \? "" : "invisible"\}/]) expect(first).toMatch(held);
    expect(first).toMatch(/reel\.rolling \|\| !topic \? "tip invisible"/);
    expect(first).toContain("bossTakes(points, { last, once: premium === false })");
    /* the one number is a figure beside those words, the one his poster has, and it is never in them: said once */
    expect(first).toMatch(/const toBeat = !unscored && typeof last === "number" \? last : null;/);
    expect(first).toMatch(/<b className="fig">\{toBeat\}<\/b> <span className="cap">\{TO_BEAT\}<\/span>/);
    expect(bossTakes(5, { last: null, once: true })).toEqual(["One go a week.", "Say all 5 points from memory."]);
    expect(bossTakes(5, { last: undefined, once: false })).toEqual(["Say all 5 points from memory."]);
    expect(bossTakes(4, { last: 602, once: true })).toEqual(["One go a week.", "Say all 4 points, or beat the score."]);
    for (const last of [602, null]) expect(bossTakes(4, { last, once: true }).join(" ")).not.toMatch(/602|So does|\u2014/);
    /* with no score left nobody can check him, and that is said here, over a key that is still there */
    expect(first).toMatch(/const unscored = !done && premium === false && \(used \?\? 0\) >= DAILY_GRANT;/);
    expect(first).toMatch(/<Key tone=\{unscored \? "plain" : "go"\}[^\n]*>\{unscored \? READ_ANYWAY : "Start reading"\}</);
    expect(page).toMatch(/const points = shown\.truth\.length;/);
    expect(Math.max(...COLD_TOPICS.map((t) => t.truth.length))).toBeLessThanOrEqual(8);
    for (const src of [first, readFileSync("components/games/BossKey.tsx", "utf8")]) { expect(src).toContain('"focused"'); expect(src).not.toMatch(/"clock"/); }
  });

  /* A minute and a half is the longest anybody looks at one screen in the app, and it was a white page of bullets, with the clock the
     smallest and greyest thing on it and him 108 wide on the key though nothing had happened. */
  it("is an instrument while they read: one booth with the clock and his points numbered in it, and he has gone with his room", () => {
    expect(reading).toMatch(/<div className="read-booth booth" data-dark="">/);
    expect(reading).toMatch(/<ol className="facts">[\s\S]*topic\.told\.map\(\(t, i\) => <li [^\n]*<b className="fig rise" aria-hidden="true">\{i \+ 1\}<\/b>/);
    expect(reading).not.toMatch(/Demos|StandsOn|pose=/);
    expect(reading).toMatch(/<Go key="ready" onClick=\{takeTheFloor\}>/);
    expect(page).toMatch(/gone\.current = true;\s*crossTo\("\/rep"\);\s*router\.push\(repHref\(\{ boss: topic\.id \}\)\);/);
  });
  it("is all on the phone at once, because there is a clock on it: every size it can be set at is there, each smaller than the last, and none under 15", () => {
    const css = readFileSync("app/look/games.css", "utf8"), least = Number(/const LEAST = (\d+);/.exec(page)![1]);
    const sizes = [/\n\.boss-reads \{ --read: (\d+)px;/.exec(css)![1], ...Array.from({ length: least }, (_, i) => new RegExp(`\\.boss-reads\\[data-step="${i + 1}"\\] \\{ --read: (\\d+)px;`).exec(css)?.[1])].map(Number);
    expect(sizes).toHaveLength(least + 1);
    for (const [i, px] of sizes.entries()) { expect(px, `step ${i}`).toBeGreaterThanOrEqual(15); if (i) expect(px, `step ${i}`).toBeLessThan(sizes[i - 1]); }
    expect(page).toMatch(/if \(facts\.scrollHeight <= facts\.clientHeight \+ 1\) return;/);
  });

  /* Its picture was the watch he used to hold: over the Log's list, and on Today's row, which has him twice already and now has none. What Premium gives is a crate with the thing itself on each sleeve, and he is on none of them: his is his points, standing in his room. */
  it("has his own face for its picture where it has one, and never a clock", () => {
    expect(readFileSync("components/log/GamesList.tsx", "utf8")).toMatch(/art\.boss\b/);
    const art = readFileSync("components/press/art.tsx", "utf8");
    expect(art).toMatch(/  boss: <Face size="100%" mean \/>,/);
    expect(art).not.toMatch(/^  (?:watch|clock|stopwatch):/m);
  });

  /* Its name was 32 tall at one height, then 27 at another, then 32 again, on three screens in a row. */
  it("says its topic at one size from its first screen to Record, whichever topic and whatever phone", () => {
    const [css, minute] = [readFileSync("app/globals.css", "utf8"), readFileSync("components/rep/Minute.tsx", "utf8")];
    expect(first).toMatch(/<h1 className="boss-title" data-long=\{longTopic\(shown\.title\)\}/);
    expect(reading).toMatch(/<h1 className="topic" data-boss="" data-long=\{longTopic\(topic\.title\)\}><span className="keeps"><span>\{topic\.title\}</);
    expect(minute).toMatch(/<h1 className="topic" [^>]*data-boss=\{boss \? "" : undefined\} data-long=\{long\}/);
    expect(readFileSync("app/rep/page.tsx", "utf8")).toMatch(/boss=\{!!config\.topic\}\s*long=\{config\.topic \? longTopic\(config\.topic\.title\) : undefined\}/);
    /* one rule sets it on all three, 30 on 34 at its heaviest: the one thing the page says */
    expect(css).toMatch(/:is\(\.boss-title, \.topic\[data-boss\]\) \{ font: 800 var\(--size\)\/calc\(var\(--size\) \+ 4px\) /);
    /* and one selector sizes it on all three, so it is never one size here and another there: one size at each height of phone, whichever topic it is */
    const ALL = String.raw`:is\(\.boss-head, \.boss-title, \.topic\[data-boss\]\)`;
    const sizes = (who: string) => [...css.matchAll(new RegExp(who, "g"))].map((m) => Number(m[1]));
    expect(sizes(String.raw`${ALL} \{ --size: (\d+)px; \}`)).toEqual([30, 28, 28, 23]);
    /* It has the whole row, so only the longest of them steps down, and only on a phone narrower than most: beside the key that turns it eleven of the 52 were said smaller. `node scripts/look-games.mjs fit` sets all of them, on two lines at most */
    expect(sizes(String.raw`${ALL}\[data-long="very"\] \{ --size: (\d+)px; \}`)).toEqual([28, 24, 23]);
    expect(css).not.toMatch(/\[data-long\] \{ --size: \d+px; \}/);
    expect(css).not.toMatch(/\.topic\[data-boss\] \{ padding-right:/);
    expect(css).toMatch(/\.boss-head \{ display: grid; grid-template: "title title" auto "tip swap" 1fr \/ minmax\(0, 1fr\) auto;/);
    expect(first).toMatch(/<div className="boss-head" data-long=\{longTopic\(shown\.title\)\}>\s*\{\/\*[^\n]*\*\/\}\s*<h1 className="boss-title"/);
    expect(COLD_TOPICS.filter((t) => longTopic(t.title) === "very").length).toBeLessThanOrEqual(2);
  });

  /* "All points covered" stood, as big as the page gets, over "3 of 4 points": he is beaten by every point or by a score over the last one, and it was said of both. */
  it("says a win as what it was, and how a taken one went as figures on the front of his room", () => {
    expect(bossCameTo({ beaten: true, all: true })).toBe("All points covered");
    expect(bossCameTo({ beaten: true, all: false })).toBe("Won on score");
    expect(bossCameTo({ beaten: true, all: false, checked: false })).toBe("Won on score");
    expect(bossCameTo({ beaten: false, all: false })).toBe("Some points were missed");
    expect(first).toMatch(/bossCameTo\(\{ beaten: !!taken\?\.beaten, all: taken\?\.share === 1 \}\)/);
    /* how many of his points, where somebody checked them, and the score: each a figure and what it is a figure of, and one nobody knows is not there */
    const read = (p: Parameters<typeof bossFigures>[0]) => bossFigures(p).map((f) => `${f.figure} ${f.is}`.replace(/\u00a0/g, " "));
    expect(read({ covered: 2, of: 4, index: 602 })).toEqual(["2 of 4 points", "602 score"]);
    expect(read({ covered: null, of: 4, index: 602 })).toEqual(["602 score"]);
    expect(read({ covered: null, of: 4, index: null })).toEqual([]);
    expect(first).toMatch(/const went = done \? bossFigures\(\{ covered: taken\?\.share == null \? null : Math\.round\(taken\.share \* points\), of: points, index: taken\?\.index \?\? null \}\) : \[\];/);
    /* so the line under the verdict says only which one it was and when there is another: the numbers are said once */
    expect(first).toMatch(/takenLine\(\{ title: shown\.title, covered: null, of: points \}\)/);
    /* its title is ink, as every title is: green is for what went up, and a win is the gold of his room */
    const css = readFileSync("app/globals.css", "utf8") + readFileSync("app/look/games.css", "utf8");
    expect(css).not.toMatch(/\.boss-title\[data-won\]/);
    expect(css).toMatch(/\.boss-den\[data-won\] \{ background: var\(--gold\); \}/);
    /* and where nobody can say how it went he is asleep on the ledge */
    expect(first).toMatch(/unsaid \|\| quiet \? "asleep" : won \? "beaten" : "smug"/);
  });

  it("has one title, the topic, and the reel turns in its place", () => {
    /* and, once he is taken, the verdict in the same place */
    expect(first.match(/<h1\b/g)).toHaveLength(2);
    expect(first).toMatch(/\{done \? \([\s\S]*?<h1 className="boss-title" data-won=[\s\S]*?\) : \([\s\S]*?<h1 className="boss-title" data-long=/);
    expect(first.match(/<Reel\b/g)).toHaveLength(1);
    const title = first.slice(first.lastIndexOf("<h1"));
    expect(title.indexOf("<Reel")).toBeGreaterThan(0);
    expect(title.indexOf("<Reel")).toBeLessThan(title.indexOf("</h1>"));
  });

  it("names Premium only where it is for sale, in words and in royal, and never to somebody who has it", () => {
    /* what is on the screen: every place that says it is behind the same question, but for the spins, which are asked it */
    for (const said of first.match(/[^\n]*(?:with|than) Premium[^\n]*/gi)!) expect(said).toMatch(/onSale/);
    expect(first).toMatch(/premium === false && onSale \? <Under><Door costs [^\n]*>Any topic with Premium</);
    expect(first).toMatch(/locked && onSale \? <Under><Door costs [^\n]*>Another one with Premium</);
    expect(first).toMatch(/spinsSay\(spinsLeft, onSale\)/);
  });

  it("keeps one line for a taken week, and only that", () => {
    expect(BOSS_DONE_LINE).toBe("Done this week");
    expect(Object.keys(boss).sort()).toEqual(
      [
        "BOSS_DONE_LINE",
        "BOSS_RESEARCH_SECONDS",
        // The topic its card names (#494 review): a topic, never a clock.
        "bossCardTopic",
        "bossWeekField",
        "bossXpMultiplier",
        "isBossTake",
        "lastBossWeek",
        "parseBossWeek",
        "takeThisWeek",
      ].sort()
    );
  });

  /* The 18 Nov merge's review: #506 hid a stored boss take's practised
     line while the Log called it "Boss"; #494 renamed it "Weekly boss",
     the boss's one name, so the check had nothing left to match and the
     line under the topic is the name, as the page's comment says. */
  it("names a stored boss take Weekly boss under its topic, with no check left for the old name", () => {
    expect(readFileSync("app/rep/[id]/page.tsx", "utf8")).not.toMatch(/name === "Boss"/);
    expect(recordingName({ lesson_id: "boss:great-vowel-shift", mode: "daily" })).toBe("Weekly boss");
    expect(readFileSync("app/boss/layout.tsx", "utf8")).toContain('title: "Weekly boss \u00b7 Ethos"');
  });

  it("runs the reading's clock on the reading, at 90 seconds, as the line and as a number, with the screen awake", () => {
    expect(BOSS_RESEARCH_SECONDS).toBe(90);
    expect(page).toContain("useState(BOSS_RESEARCH_SECONDS)");
    expect(reading).toMatch(/const rest = left \/ BOSS_RESEARCH_SECONDS;[\s\S]*progress=\{rest\}/);
    expect(reading).toContain('role="timer"');
    expect(page).toMatch(/useEffect\(\(\) => \(reading \? holdAwake\(\) : undefined\), \[reading\]\);/);
  });

  /* #182: the facts used to sit on the screen before the clock, which was
     unlimited free study before a boss whose whole point is not having it. */
  it("shows the facts on the reading and nowhere before it", () => {
    expect(reading).toContain("topic.told.map(");
    expect(first).not.toMatch(/\.truth\b/);
  });

  it("goes from the reading straight to the recorder, with no other screen and no mods", () => {
    expect(page).not.toMatch(/ModPicker|Stress mods/);
    expect(page).toContain("repHref({ boss: topic.id })");
    expect(reading).toContain("onClick={takeTheFloor}");
    expect(first).toMatch(/href=\{`\/rep\/\$\{takeId\}\?from=boss`\}/);
  });

  it("locks nobody out for a read that failed: unknown is not taken, and not free", () => {
    expect(page).toMatch(/const locked = takenThisWeek && premium === false;/);
    expect(page).toMatch(/const takenThisWeek = !!taken;/);
    expect(page).toMatch(/useState<Taken \| null \| undefined>\(\(\) => \(held \? takenIn\(held, new Date\(\)\) : undefined\)\)/);
    expect(page).toMatch(/fetchRepSpine\(\)\.then\(readWeek\)\.catch\(\(\) => \{\}\);/);
    /* and nobody whose plan is unread is offered it, or told how many spins they have: where it did not load it says so */
    expect(first).toMatch(/const spins = premium === false && /);
    expect(first).toMatch(/planFailed && premium === null && !done\s*\? <ErrorLine /);
    /* and once this week's is taken, an unread plan still has the way to another */
    expect(page).toMatch(/const mayAgain = paid \|\| \(premium === null && planFailed\);/);
    expect(first).toMatch(/\? mayAgain \? <Under><Door [^\n]*>Take another one<\/Door>/);
  });
});

/* A topic in the middle of a sentence: "The" and a plain word go small, a name does not. */
describe("a topic in a sentence", () => {
  it("reads", () => {
    const said = Object.fromEntries(COLD_TOPICS.map((t) => [t.title, inSentence(t.title)]));
    expect(said["The Turing test"]).toBe("the Turing test");
    expect(said["Plate tectonics"]).toBe("plate tectonics");
    for (const name of ["CRISPR", "Bretton Woods", "Lagrange points", "Kessler syndrome", "HeLa cells", "Milankovitch cycles", "Semmelweis and handwashing", "Roman concrete", "El Ni\u00f1o"]) expect(said[name], name).toBe(name);
    /* anything new is looked at: these are all the ones that keep their capital */
    expect(Object.entries(said).filter(([t, s]) => t === s)).toHaveLength(9);
  });
});

/** The boss's XP: a scored take pays the boss's, an unscored one what any unscored take pays. */
describe("what a boss take pays", () => {
  it("pays the boss's ×1.5 only for a take the engine scored", () => {
    expect(bossXpMultiplier(true)).toBe(BOSS_XP_BASE);
    expect(bossXpMultiplier(false)).toBe(1);
  });
});

/** This week's take: the one a free account's spent week opens. */
describe("this week's take", () => {
  // Friday 6 Nov 2026, 10:00 on the device's clock: this week's Monday is 2 Nov.
  const NOW = new Date(2026, 10, 6, 10);
  const at = (y: number, m: number, d: number, h = 9) => new Date(y, m, d, h).toISOString();
  const take = (created_at: string, ethos_index: number | null, id?: string): BossTakeRow => ({
    id,
    created_at,
    lesson_id: "boss:crispr",
    ethos_index,
  });

  it("finds this week's take, its first scored one, or the one that beat him where there was another go", () => {
    expect(takeThisWeek([take(at(2026, 9, 27), 648, "last")], NOW)).toBeNull();
    expect(
      takeThisWeek(
        [take(at(2026, 10, 3), null, "short"), take(at(2026, 10, 4), 684, "scored"), take(at(2026, 10, 5), 640, "later")],
        NOW
      )?.id
    ).toBe("scored");
    /* another go with Premium that beats him is the week's: the topic, the points and the score under "Won on score" were the first go's, which had lost */
    expect(takeThisWeek([take(at(2026, 10, 4), 590, "lost"), take(at(2026, 10, 5), 655, "won"), take(at(2026, 10, 6), 610, "after")], NOW)?.id).toBe("won");
    const goes = [{ ...take(at(2026, 10, 4), 590, "lost"), lesson_id: "boss:crispr", coverage: 0.5 }, { ...take(at(2026, 10, 5), 580, "all"), lesson_id: `boss:${weeklyTopic(NOW).id === "crispr" ? "gps" : weeklyTopic(NOW).id}`, coverage: 1 }];
    expect(takeThisWeek(goes, NOW)?.id).toBe("all");
    expect(bossCardTopic(goes, NOW).id).toBe(goes[1].lesson_id.slice(5));
    expect(bossWeeks(goes.map((g) => ({ ...g, id: g.id! }))).map((g) => g.id)).toEqual(["all"]);
  });

  /* P3 (the premium-states plan, L1-08): a take too short to score has no
     Ethos score, so it never closes the week. The week counts the first
     take with one; until then it is open, on every face that reads it. */
  it("leaves a week holding only takes too short to score open, and a scored take closes it", () => {
    const short = [take(at(2026, 10, 3), null, "short"), take(at(2026, 10, 4, 18), null, "short-2")];
    expect(takeThisWeek(short, NOW)).toBeNull();
    expect(takeThisWeek([...short, take(at(2026, 10, 5), 640, "scored")], NOW)?.id).toBe("scored");
  });

  it("is followed, with no change of their own, by Games, /boss, ride-win and the card's topic", () => {
    const week = weeklyTopic(NOW);
    const other = COLD_TOPICS.find((t) => t.id !== week.id) as (typeof COLD_TOPICS)[number];
    const shortOther: BossTakeRow = { id: "s", created_at: at(2026, 10, 3), lesson_id: `boss:${other.id}`, ethos_index: null };
    const scoredOther: BossTakeRow = { ...shortOther, id: "k", ethos_index: 640 };
    // Games: what he asks while the week is open, then that it is done.
    const says = (rows: BossTakeRow[]) => bossSays(takeThisWeek(rows, NOW) ? "done" : "open", { asks: "Explain it", premium: false }).says;
    expect(says([shortOther])).toBe("Explain it");
    expect(says([scoredOther])).toBe(BOSS_DONE_LINE);
    // The ride from a win points at the boss while the week is open.
    expect(rideTarget([shortOther], false, NOW)).toBe("boss");
    expect(rideTarget([scoredOther], false, NOW)).not.toBe("boss");
    // The card names the week's own topic until a scored take stores another.
    expect(bossCardTopic([shortOther], NOW).id).toBe(week.id);
    // /boss locks a free week (its take is what opens) on takeThisWeek alone, and Games' line reads the same rule.
    expect(readFileSync("app/boss/page.tsx", "utf8")).toContain("const take = takeThisWeek(reps, now);");
    expect(readFileSync("app/games/page.tsx", "utf8")).toMatch(/takeThisWeek\(spine, now\)/);
  });

  it("reads only bosses, and files Sunday night in its own week", () => {
    expect(takeThisWeek([{ created_at: at(2026, 10, 3), lesson_id: "topic:t1", ethos_index: 700 }], NOW)).toBeNull();
    expect(takeThisWeek([take(new Date(2026, 10, 1, 23, 59).toISOString(), 650)], NOW)).toBeNull();
    expect(takeThisWeek([take(new Date(2026, 10, 2, 0, 0).toISOString(), 684)], NOW)?.ethos_index).toBe(684);
  });
});

/*
 * #494 review: the week's topic became the card's title on Practice and
 * /boss, over "Done this week". A Spin or a pick takes another topic, so
 * the card named the week's topic for a take the Log's row (which reads
 * the stored topic) says was on something else. A taken week's card
 * names what its take stored.
 */
describe("the topic the boss's card names", () => {
  const NOW = new Date(2026, 10, 18, 10);
  const week = weeklyTopic(NOW);
  const other = COLD_TOPICS.find((t) => t.id !== week.id) as (typeof COLD_TOPICS)[number];
  const row = (d: number, id: string, ethos_index: number | null = 650): BossTakeRow => ({
    created_at: new Date(2026, 10, d, 9).toISOString(),
    lesson_id: `boss:${id}`,
    ethos_index,
  });

  it("is the week's own until the week is taken, and while the rows are unread", () => {
    expect(bossCardTopic([], NOW).id).toBe(week.id);
    expect(bossCardTopic(null, NOW).id).toBe(week.id);
    // Last week's take, on whatever topic, is last week's.
    expect(bossCardTopic([row(15, other.id)], NOW).id).toBe(week.id);
  });

  it("is the topic the week's take stored, the take See your take opens and the Log's row names", () => {
    const rows = [row(16, other.id, null), row(17, week.id, 640)];
    // The week's take is its first scored one: the week's own topic here.
    expect(bossCardTopic(rows, NOW).id).toBe(week.id);
    expect(bossCardTopic([row(16, other.id)], NOW).id).toBe(other.id);
    expect(bossCardTopic([row(16, other.id)], NOW).id).toBe(takeThisWeek([row(16, other.id)], NOW)?.lesson_id?.slice(5));
    const [logRow] = gamesPlayed([{ id: "x", ...row(16, other.id) }]);
    expect(bossCardTopic([row(16, other.id)], NOW).title).toBe(logRow.title);
  });

  it("falls back to the week's own for a topic this build no longer has", () => {
    expect(bossCardTopic([row(16, "gone-topic")], NOW).id).toBe(week.id);
  });

  it("is what Games and a taken /boss read", () => {
    const games = readFileSync("app/games/page.tsx", "utf8");
    expect(games).toContain("topic={now ? bossCardTopic(spine, now) : null}");
    expect(games).not.toContain("weeklyTopic(");
    const lobby = readFileSync("app/boss/page.tsx", "utf8");
    expect(lobby).toContain("const stored = bossCardTopic(reps, now);");
    // Never over a spin or a pick already made.
    expect(lobby).toContain("setTopic((t) => (t === null || t.id === own.id ? stored : t));");
  });
});

/** The server's last week, for the delta "on last week's boss", in the speaker's own week. */
describe("last week, on the server", () => {
  it("is Monday to Monday on the speaker's clock", () => {
    // Melbourne (UTC+11, getTimezoneOffset -660): Friday 6 Nov 10:00 local
    // is Thursday 23:00 UTC. Its week began Monday 2 Nov 00:00 local,
    // which is Sunday 1 Nov 13:00 UTC.
    const w = lastBossWeek(new Date("2026-11-05T23:00:00Z"), -660);
    expect(w.to.toISOString()).toBe("2026-11-01T13:00:00.000Z");
    expect(w.from.toISOString()).toBe("2026-10-25T13:00:00.000Z");
  });

  it("puts Monday morning in Melbourne in the new week, where UTC still says Sunday", () => {
    // Monday 2 Nov 08:00 local is Sunday 1 Nov 21:00 UTC.
    const w = lastBossWeek(new Date("2026-11-01T21:00:00Z"), -660);
    expect(w.to.toISOString()).toBe("2026-11-01T13:00:00.000Z");
  });

  it("falls back to UTC's week with no offset, and west of UTC too", () => {
    const utc = lastBossWeek(new Date("2026-11-04T12:00:00Z"), null);
    expect(utc.to.toISOString()).toBe("2026-11-02T00:00:00.000Z");
    expect(utc.from.toISOString()).toBe("2026-10-26T00:00:00.000Z");
    // New York (UTC-5, offset 300): Sunday 1 Nov 22:00 local is Monday 03:00 UTC.
    const ny = lastBossWeek(new Date("2026-11-02T03:00:00Z"), 300);
    expect(ny.to.toISOString()).toBe("2026-10-26T05:00:00.000Z");
  });
});

/*
 * #494 review: "Weekly boss" everywhere. A stored boss take was titled
 * "Boss" under "Tuesday 3 November, boss", and the backs to /boss said
 * "Boss".
 */
describe("a stored boss take says the boss's one name, once", () => {
  it("is titled by its topic, under its date and the boss's one name, and its back says Weekly boss", () => {
    const page = readFileSync("app/rep/[id]/page.tsx", "utf8");
    expect(page).toContain("const title = recordingTopic(rep, poolHere());");
    expect(page).toContain("const name = recordingName(rep);");
    expect(page).toMatch(/eyebrow=\{under \? `\$\{date\}, \$\{curly\(under\)\}` : date\} title=\{curly\(title\)\}/);
    expect(recordingName({ lesson_id: "boss:x", mode: "boss" } as never)).toBe("Weekly boss");
    expect(page).toContain('const BACK_BOSS = { href: "/boss", label: "Weekly boss" };');
  });
});
