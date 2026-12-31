import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Topic } from "@/components/rep/Minute";
import { Reading } from "@/components/rep/Reading";
import { repSource } from "./test-stubs/rep-source";

/*
 * What the games work moved on screens that are not a game (the
 * regression review of bf236d6 and e004b1d, today F1 to F3, road F1 and
 * F2, edges F2 and F3). Each was a change meant for a game round that
 * reached every recording. These read app/rep/page.tsx and the card's
 * source, since the walk renders only in a browser; the browser repros
 * (verify-today f1, f2, f3) measured the same on the build.
 */
const page = repSource();

describe("the wait after one he cut in on", () => {
  /* A round's or a lesson's: they are the places this phone wrote down as he did it, so none is there that did not happen. */
  it("has the print of his paw where he did, and none where he did not", () => {
    expect(page).toMatch(/cuts=\{waitRef\.current\?\.cutIns \?\? \[\]\}/);
    const wait = (over: Partial<Parameters<typeof Reading>[0]>) => renderToStaticMarkup(createElement(Reading, { levels: [0.2, 0.5, 0.1], seconds: 30, ...over }));
    expect(wait({})).not.toContain("cut-print");
    const game = wait({ cuts: [14.5] });
    expect(game.match(/class="cut-print"/g)).toHaveLength(1);
    /* 14.5 of 30 seconds, in the middle of the four places of the line's forty eight it has to itself */
    expect(game).toMatch(/class="cut-print"[^>]*--from:21"/);
  });
});

describe("the topic's words on Record", () => {
  it("change in place: whatever else could stand there keeps its room, so nothing under them moves", () => {
    expect(page).toMatch(/const topics = \{ before: [^\n]*ask\.topic, during: config\.hidePrompt \? "From memory now" : ask\.topic \};/);
    const long = "Tell me about a time you led without being asked", minute = "That’s your minute. Finish your point.";
    const drawn = (now: string) => renderToStaticMarkup(createElement(Topic, { children: now, room: [long], tip: "One thing", tipRoom: ["One thing", minute] }));
    for (const now of ["From memory now", long]) {
      const [, room = "", seen = ""] = /<div class="invisible" aria-hidden="true">(.*?)<\/div>(<div.*)$/.exec(drawn(now)) ?? [];
      /* everything that can come to stand there is in the room that is kept, out of sight and out of the page's reading */
      const words = room.replace(/<[^>]*>/g, "");
      for (const could of [now, long, "One thing", minute]) expect(words, `${now}: ${could}`).toContain(could);
      /* and what is there now is there once */
      expect(seen.match(new RegExp(now, "g")), now).toHaveLength(1);
      expect(seen).not.toContain(minute);
    }
  });
  it("and a topic that goes leaves its room to the line that comes under it: each is kept with its own lines, the same before Talk as after it", () => {
    const before = { topic: "The best decision you made for a bad reason", tips: ["The topic hides when you start."] };
    const during = { topic: "From memory now", tips: ["Don’t say “um” right before or after a pause.", "That’s your minute. Finish your point."] };
    const kept = (now: string, tip: string) => /<div class="invisible" aria-hidden="true">(.*?)<\/div>/.exec(renderToStaticMarkup(createElement(Topic, { children: now, tip, stands: [before, during] })))?.[1] ?? "";
    expect(kept(before.topic, before.tips[0])).toBe(kept(during.topic, during.tips[0]));
    /* two sets, one over the other, and never the long topic over the two lines that only come once it has gone */
    const sets = kept(during.topic, during.tips[0]).split('<span class="topic block"').slice(1);
    expect(sets).toHaveLength(2);
    expect(sets.map((s) => [s.includes(before.topic), s.includes("right before or after")])).toEqual([[true, false], [false, true]]);
  });
});
