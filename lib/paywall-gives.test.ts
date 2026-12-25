import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FREE_DAYS } from "./allowance-copy";
import { GAMES } from "./games";
import { DAILY_GRANT } from "./metering";
import { FREE_A_DAY, appGives, givesLine, webGives, type Given } from "./paywall-gives";
import { spineFacts } from "./paywall-v2-copy";
import { JUDGED, skillName } from "./trait-sheet";

/**
 * What Premium gives, in words, on every sheet that says it. Each line is a claim
 * about what somebody pays for: it names only what free does not have, and it is
 * drawn from the numbers the app keeps.
 */
const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);
const NOW = new Date(2026, 11, 16, 10);
const rows = (dates: Date[]) => dates.map((d) => ({ created_at: d.toISOString() }));
const ids = (g: Given) => [g.three, g.more].map((list) => list.map((x) => x.id));
const flat = (g: Given) => [...g.three, ...g.more];
const log = (g: Given) => flat(g).find((x) => x.id === "log")!;
const WHOLE = "Every recording, back to day\u00a01";

describe("the web's lines", () => {
  it("are three said big and three that fold, and each second line finishes the first", () => {
    expect(webGives(true)).toEqual({
      three: [
        { id: "scored", name: "Every recording scored", more: "Free plan: 3 a day" },
        { id: "games", name: "Every game, every day", more: "Speed rush, Interview, more Hostile Q&A" },
        { id: "log", name: "Your whole Log", more: "Every recording, back to day\u00a01" },
      ],
      more: [
        { id: "skills", name: "Four more skills", more: "Structure, credibility, engagement, steadiness" },
        { id: "boss", name: "The weekly boss, any day", more: "You pick the topic" },
        { id: "video", name: "You on video", more: "What the camera saw, to the second" },
      ],
    });
  });
  it("leave video out where this device cannot record it", () => {
    expect(ids(webGives(false))).toEqual([["scored", "games", "log"], ["skills", "boss"]]);
  });
  it("say first what somebody pressed to get here, and nothing twice", () => {
    expect(ids(webGives(true, "skills"))).toEqual([["skills", "scored", "games"], ["log", "boss", "video"]]);
    expect(ids(webGives(true, "log"))).toEqual([["log", "scored", "games"], ["skills", "boss", "video"]]);
    expect(ids(webGives(true, "scored"))).toEqual(ids(webGives(true)));
    /* asked for by a door this device has nothing behind */
    expect(ids(webGives(false, "video"))).toEqual(ids(webGives(false)));
  });
  it("name the four skills as You does, which is where they are kept", () => {
    const { name, more } = flat(webGives(true)).find((g) => g.id === "skills")!;
    expect(more.toLowerCase()).toBe(JUDGED.map((k) => skillName(k).toLowerCase()).join(", "));
    expect(readFileSync("components/you/Five.tsx", "utf8")).toContain(`>${name}<`);
  });
  it("say of video what its own section is headed", () => {
    const head = /What the camera saw/;
    expect(flat(webGives(true)).find((g) => g.id === "video")!.more).toMatch(head);
    expect(readFileSync("components/PresenceCard.tsx", "utf8")).toMatch(head);
  });
  it("say what free keeps from the meter's own number", () => {
    expect(FREE_A_DAY).toBe(`Free plan: ${DAILY_GRANT} a day`);
  });
});

describe("the app's lines", () => {
  it("are the web's without the camera's, in the same words, whichever sheet somebody met first", () => {
    expect(appGives(null, NOW)).toEqual(webGives(false));
    expect(ids(appGives(null, NOW, "skills"))).toEqual(ids(webGives(false, "skills")));
  });
  it("say how many recordings the whole Log holds, once the free one hides some of them", () => {
    expect(log(appGives(spineFacts(rows([at(2026, 11, 12), at(2026, 12, 15)])), NOW)).more).toBe("All 2 recordings");
    expect(log(appGives(spineFacts(rows(Array.from({ length: 22 }, (_, i) => at(2026, 11, 22 + i)))), NOW)).more).toBe("All 22 recordings");
  });
  it("say no number of theirs inside the free Log's days, for one recording, for none, or when the read failed", () => {
    for (const spine of [spineFacts(rows([at(2026, 12, 12), at(2026, 12, 15)])), spineFacts(rows([at(2026, 10, 1)])), spineFacts([]), null]) expect(log(appGives(spine, NOW)).more).toBe(WHOLE);
  });
  it("cut where the Log cuts: seven times 24 hours back from now", () => {
    const edge = NOW.getTime() - FREE_DAYS * 86_400_000;
    const two = (ms: number) => spineFacts(rows([new Date(ms), at(2026, 12, 15)]));
    expect(log(appGives(two(edge + 60_000), NOW)).more).toBe(WHOLE);
    expect(log(appGives(two(edge - 60_000), NOW)).more).toBe("All 2 recordings");
  });
});

describe("every line", () => {
  const all = [webGives(true), appGives(null, NOW), appGives(spineFacts(rows([at(2026, 1, 1), at(2026, 12, 1)])), NOW)].flatMap(flat);
  it("names the games Premium opens by their own names, and Hostile Q&A only as more of it: it is free (#478), and never unlimited", () => {
    for (const list of [webGives(true), appGives(null, NOW)].map(flat)) {
      const games = list.find((g) => g.id === "games")!;
      for (const g of GAMES.filter((x) => x.premium)) expect(games.more).toContain(g.name);
      expect(`${games.name} ${games.more}`.match(/\S+ Hostile Q&A/g)).toEqual(["more Hostile Q&A"]);
    }
  });
  it("never sells what is free: Say it better, or a word they kept", () => {
    for (const g of all) expect(`${g.name} ${g.more}`).not.toMatch(/word|Say it better|kept|unlimited/i);
  });
  it("is what the boss page gives: a topic of their own, and no week's limit", () => {
    const boss = readFileSync("app/boss/page.tsx", "utf8");
    expect(boss).toMatch(/takenThisWeek && premium === false/);
  });
  it("is a name and what it means: no full stop, no trial, no shouting", () => {
    for (const g of all) {
      for (const s of [g.name, g.more]) {
        expect(s).not.toMatch(/[.!]$|trial|\u2014/);
        expect(s[0]).toBe(s[0].toUpperCase());
      }
      expect(g.name.split(/\s+/).length, g.name).toBeLessThanOrEqual(5);
      expect(g.more.split(/\s+/).length, g.more).toBeLessThanOrEqual(8);
    }
  });
  it("is said again in one sentence under an offer, three of them and no more", () => {
    const plain = (line: string) => line.replaceAll("\u00a0", " ");
    expect(plain(givesLine(webGives(true)))).toBe("Every recording scored, every game, your whole Log.");
    expect(plain(givesLine(appGives(null, NOW, "skills")))).toBe("Four more skills, every recording scored, every game.");
    /* it may only turn to another line between two of them */
    expect(givesLine(webGives(true)).split(" ")).toHaveLength(3);
    for (const first of ["scored", "games", "log", "skills", "boss"] as const) expect(givesLine(appGives(null, NOW, first)).split(",")).toHaveLength(3);
  });
});
