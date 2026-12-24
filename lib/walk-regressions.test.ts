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

describe("the scoring wait on a take that is not a game", () => {
  it("passes the line only a game round's cut-ins", () => {
    expect(page).toMatch(/cuts=\{waitTicks\(\{ gameId, cutIns: waitNow\?\.cutIns \?\? \[\] \}\)\}/);
    expect(page).not.toMatch(/cuts=\{waitNow\?\.cutIns \?\? \[\]\}/);
  });

  it("draws the line on its own, and his face where he cut in on a round's", () => {
    const wait = (over: Partial<Parameters<typeof Reading>[0]>) => renderToStaticMarkup(createElement(Reading, { levels: [0.2, 0.5, 0.1], seconds: 30, ...over }));
    expect(wait({})).not.toContain("cut-here");
    const game = wait({ cuts: [14.5], fact: "Demos cut in at 0:14." });
    expect(game.match(/class="cut-here"/g)).toHaveLength(1);
    expect(game).toMatch(/class="cut-here"[^>]*left:48\.3/);
  });
});

describe("the topic's words on Record", () => {
  it("change in place: whatever else could stand there keeps its room, so nothing under them moves", () => {
    expect(page).toMatch(/room=\{\[ask\.topic\]\}/);
    const drawn = (now: string) => renderToStaticMarkup(createElement(Topic, { children: now, room: ["Tell me about a time you led without being asked"], tip: "One thing", tipRoom: ["One thing", "That’s your minute. Stop when you’ve made your point."] }));
    for (const now of ["From memory now", "Tell me about a time you led without being asked"]) {
      const html = drawn(now);
      /* the words, once each: the ones that only hold the room are out of sight and out of the page's reading */
      expect(html.match(/Tell me about a time/g)).toHaveLength(1);
      if (now.startsWith("From")) expect(html).toMatch(/class="invisible" aria-hidden="true">Tell me about a time/);
      expect(html).toMatch(/data-size="m"/);
    }
  });
});
