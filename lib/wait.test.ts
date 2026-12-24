import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Reading } from "@/components/rep/Reading";
import { TheirWords } from "@/components/rep/TheirWords";
import { earlyRead, type AnalyzeEvent } from "./analyze-stream";
import { CLOCK_FROM_MS, WAIT_START, nextWait, resendWait, waitGoesOn, waitKnows, waitSays, type WaitState } from "./wait";

const early = (over: Partial<Parameters<typeof earlyRead>[0]> = {}) =>
  earlyRead({
    transcript: "So, um, the thing about habits is, like, they compound.",
    words: [],
    metrics: {
      durationS: 62,
      wordCount: 150,
      wpm: 145.4,
      fillerCount: 4,
      fillers: [
        { word: "like", t: 7.3 },
        { word: "um", t: 2.1 },
      ],
    },
    scorable: true,
    reads: true,
    ...over,
  });

const run = (...events: AnalyzeEvent[]): WaitState => events.reduce(nextWait, WAIT_START);
const landed = run({ stage: "received" }, { stage: "transcribing" }, { stage: "measured", early: early() });

describe("the wait's stages", () => {
  it("go in the route's order", () => {
    expect(run().stage).toBe("sending");
    expect(run({ stage: "received" }).stage).toBe("received");
    expect(run({ stage: "received" }, { stage: "transcribing" }).stage).toBe("transcribing");
    expect(landed.stage).toBe("reading");
    expect(nextWait(landed, { stage: "saving" }).stage).toBe("saving");
  });

  it("never go back", () => {
    const s = run({ stage: "measured", early: early() }, { stage: "received" }, { stage: "transcribing" });
    expect(s.stage).toBe("reading");
    expect(s.early).not.toBeNull();
  });

  it("go straight to the save when Demos does not read the take", () => {
    expect(run({ stage: "measured", early: early({ scorable: false }) }).stage).toBe("saving");
    expect(run({ stage: "measured", early: early({ reads: false }) }).stage).toBe("saving");
  });

  it("start again on a resend, keeping the words", () => {
    const s = resendWait(run({ stage: "measured", early: early() }));
    expect(s.stage).toBe("sending");
    expect(s.early?.wordCount).toBe(150);
  });
});

/*
 * What he says while they wait, one thing at a time. It was six rows that ticked:
 * the same facts, said only when the phone has them, and the last one stands until
 * the next stage.
 */
describe("waitSays: only what is known, the moment it is known", () => {
  const says = (s: WaitState, boss = false) => waitSays(s, { seconds: 62.4, boss });

  it("says what is happening before there is a word to count, and never a number of it", () => {
    expect(says(WAIT_START)).toEqual(["Sending your 1:02."]);
    expect(says(run({ stage: "received" }))).toEqual(["Writing down what you said."]);
    expect(says(run({ stage: "received" }, { stage: "transcribing" }))).toEqual(["Writing down what you said."]);
  });

  it("then how many words, the pace, and the slow part by its own name", () => {
    expect(says(landed)).toEqual([
      "Reading 150 words for ums, pauses and pace.",
      "145 words a minute.",
      "Working out your score. This is the slow bit.",
    ]);
    expect(says(nextWait(landed, { stage: "saving" })).at(-1)).toBe("Done. Here it comes.");
  });

  it("checks a boss's claims beside the read", () => {
    expect(says(landed, true).at(-1)).toBe("Checking your claims, then your score.");
  });

  it("says why a read that is not coming is not, and never that he is reading", () => {
    /* none of the day's scored recordings left */
    const capped = run({ stage: "measured", early: early({ reads: false }) });
    expect(says(capped)[0]).toBe("Counting 150 words.");
    expect(says(capped).at(-1)).toBe("Keeping it. Scores are back at midnight.");
    expect(says(capped, true).at(-1)).toBe("Keeping it. Scores and the claim check are back at midnight.");
    /* too little speech to judge */
    const thin = run({ stage: "measured", early: early({ scorable: false, metrics: { durationS: 4, wordCount: 9, wpm: 130, fillerCount: 0, fillers: [] } }) });
    expect(says(thin)).toEqual(["9 words. Not enough to score, so I’m just keeping it."]);
    for (const line of [...says(capped), ...says(thin), ...says(capped, true)]) expect(line).not.toMatch(/Reading|Working out|Checking/);
  });

  it("counts one word as one", () => {
    expect(says(run({ stage: "measured", early: early({ metrics: { durationS: 62, wordCount: 1, wpm: 145, fillerCount: 0, fillers: [] } }) }))[0]).toBe("Reading 1 word for ums, pauses and pace.");
  });
});

/* It was a median of 76 seconds, and the last of those lines stood still for a minute of it. */
describe("waitGoesOn: for as long as it takes, something true that has just changed", () => {
  const goes = (s: WaitState, n: number, ms: number) => waitGoesOn(s, waitKnows(s, 62.4), { n, ms });

  it("is how long it has been, every other time, and what is known about it in between", () => {
    expect([0, 1, 2, 3, 4, 5].map((n) => goes(landed, n, 24_000 + n * 4000))).toEqual([
      "Still on it, 0:24.",
      "150 words in 1:02.",
      "Still on it, 0:32.",
      "Your longest word was “compound”.",
      "Still on it, 0:40.",
      "10 different words in it.",
    ]);
  });
  it("goes round what there is, and never runs out", () => {
    const said = Array.from({ length: 60 }, (_, n) => goes(landed, n, n * 4000));
    expect(said.every(Boolean)).toBe(true);
    said.slice(1).forEach((line, i) => expect(line).not.toBe(said[i]));
  });
  it("is only the clock where there is nothing to say yet, or nothing that should be said", () => {
    const writing = run({ stage: "received" }, { stage: "transcribing" });
    const heavy = run({ stage: "measured", early: early({ transcript: "Some days I want to kill myself and I do not know who to tell." }) });
    for (const n of [0, 1, 2, 3]) {
      expect(goes(writing, n, 12_000)).toBe("Still writing it down, 0:12.");
      expect(goes(heavy, n, 31_000)).toBe("Still on it, 0:31.");
    }
  });
  it("starts once the last line has been read", () => {
    expect(CLOCK_FROM_MS).toBeGreaterThanOrEqual(4000);
    expect(CLOCK_FROM_MS).toBeLessThanOrEqual(8000);
  });
});

/* They are counted once, on the score, as each of them is found (components/result/Score.tsx). */
it("never tells anybody how many ums there were before the score does", () => {
  const states = [landed, nextWait(landed, { stage: "saving" }), ...[0, 1, 14].map((n) => run({ stage: "measured", early: early({ metrics: { durationS: 62, wordCount: 150, wpm: 145, fillerCount: n, fillers: Array.from({ length: n }, (_, i) => ({ word: "um", t: i * 4 })) } }) })), run({ stage: "measured", early: early({ reads: false }) })];
  for (const s of states) for (const boss of [false, true]) {
    for (const line of [...waitSays(s, { seconds: 62, boss }), ...waitKnows(s, 62)]) expect(line).not.toMatch(/\d+ (um|filler)s?\b|not one|no ums/i);
  }
});

describe("the wait on screen (#472 review)", () => {
  const html = (wait: WaitState, more: Partial<Parameters<typeof Reading>[0]> = {}) =>
    renderToStaticMarkup(createElement(Reading, { levels: [0.2, 0.5, 0.1], seconds: 62, wait, ...more }));
  const text = (h: string) => h.replace(/<[^>]*>/g, "");

  it("keeps the words out of the live region, so a screen reader is not read the whole take when it lands", () => {
    const out = html(landed);
    expect(out.match(/role="status"/g)).toHaveLength(1);
    const [before, status] = out.split('role="status"').map(text);
    expect(before).toContain("the thing about habits is");
    expect(status).not.toContain("the thing about habits is");
    /* what he found is its news */
    expect(status).toContain("Reading 150 words for ums, pauses and pace.");
  });

  /* They are caught on the score, each on its own beat, in these same words: so nothing is marked before that, and the box each will be caught in is there already. */
  it("marks nothing in them, and then he catches them one at a time, in the order they were said", () => {
    const words = [{ word: "So,", start: 0, end: 0.4 }, { word: "um,", start: 2.1, end: 2.4 }, { word: "habits,", start: 2.9, end: 3.4 }, { word: "um,", start: 4, end: 4.2 }, { word: "stick.", start: 5, end: 5.4 }];
    const said = { transcript: "So, um, habits, um, stick.", words, fillers: [{ word: "um", t: 2.1 }, { word: "um", t: 4 }] };
    const waited = html(run({ stage: "measured", early: early({ ...said, metrics: { durationS: 62, wordCount: 5, wpm: 145, fillerCount: 2, fillers: said.fillers } }) }));
    expect(waited.match(/class="catch"/g)).toHaveLength(2);
    expect(waited).not.toContain("data-caught");
    const on = (caught: number) => renderToStaticMarkup(createElement(TheirWords, { said, caught, pass: { ms: 2200, seconds: 6 } })).split("<span").filter((x) => x.includes('class="catch"')).map((x) => x.includes("data-caught"));
    expect([0, 1, 2].map(on)).toEqual([[false, false], [true, false], [true, true]]);
    expect(html(WAIT_START)).not.toContain('class="catch"');
  });

  it("draws the shape of them only while they are on their way, and never one of those nobody should be shown", () => {
    const heavy = html(run({ stage: "measured", early: early({ transcript: "Some days I want to kill myself and I do not know who to tell." }) }));
    for (const [out, bones] of [[html(WAIT_START), true], [html(landed), false], [heavy, false]] as const) expect(out.includes('class="bones"')).toBe(bones);
    expect(text(heavy)).not.toMatch(/kill|Hunting|Timing/);
  });

  it("keeps a resend's sentence in the live region (S4: the try, and the take saved)", () => {
    const out = html(landed, { attempt: 1 });
    const status = text(out.split('role="status"')[1]);
    expect(status).toMatch(/Try \d of 4\./);
    expect(status).toContain("Your recording is saved on this device.");
  });

  it("offers a way off only once the send is slow, and never for a take only this screen has", () => {
    const leave = { href: "/", label: "Back to Today" };
    expect(html(WAIT_START, { leave })).not.toContain("Back to Today");
    expect(html(landed, { leave, attempt: 1 })).toContain("Back to Today");
    const only = html(landed, { leave, attempt: 1, held: false });
    expect(only).not.toContain("Back to Today");
    expect(only).not.toContain("saved on this device");
  });
});
