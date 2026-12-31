import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Reading } from "@/components/rep/Reading";
import { TheirWords } from "@/components/rep/TheirWords";
import { earlyRead, type AnalyzeEvent } from "./analyze-stream";
import { GO_ANYWAY, OUT_MS, SAY_MS, TURN_MS, WAIT_START, nextWait, resendWait, waitSays, type WaitState } from "./wait";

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

/* What he is doing, a few words at a time under their wave. The last of them stands until the next stage. */
describe("waitSays: only what is happening, once the phone knows it is", () => {
  const says = (s: WaitState, boss = false) => waitSays(s, { boss });

  it("counts nothing before there is a word to count", () => {
    expect(says(WAIT_START)).toEqual(["Sending it"]);
    expect(says(run({ stage: "received" }))).toEqual(["Writing it all down"]);
    expect(says(run({ stage: "received" }, { stage: "transcribing" }))).toEqual(["Writing it all down"]);
  });

  it("then the ums, the pauses, and the slow part by its own name", () => {
    expect(says(landed)).toEqual(["Counting your ums", "Timing your pauses", "Working out your score"]);
    expect(says(landed, true).at(-1)).toBe("Checking your points");
    expect(says(nextWait(landed, { stage: "saving" })).at(-1)).toBe("Almost done");
  });

  it("never says he is working out a score that is not coming", () => {
    /* the day's three are given */
    const spent = run({ stage: "measured", early: early({ reads: false }) });
    for (const boss of [false, true]) expect(says(spent, boss).at(-1)).toBe("Keeping it");
    /* too little in it */
    const thin = run({ stage: "measured", early: early({ scorable: false, metrics: { durationS: 4, wordCount: 9, wpm: 130, fillerCount: 0, fillers: [] } }) });
    expect(says(thin)).toEqual(["Too short for a score, so I’m keeping it"]);
    const heavy = run({ stage: "measured", early: early({ reads: false, transcript: "Some days I want to kill myself and I do not know who to tell." }) });
    expect(says(heavy)).toEqual(["Keeping it"]);
    for (const line of [...says(spent), ...says(spent, true), ...says(thin), ...says(heavy)]) expect(line).not.toMatch(/Working out|Checking/);
  });

  /* They are counted once, on the score, as each of them is found (components/result/Score.tsx). */
  it("tells nobody how many ums there were, or anything else a number could say, and is one short line", () => {
    const states = [WAIT_START, run({ stage: "received" }), landed, nextWait(landed, { stage: "saving" }), run({ stage: "measured", early: early({ reads: false }) }), run({ stage: "measured", early: early({ scorable: false }) })];
    for (const line of [GO_ANYWAY, ...states.flatMap((s) => [...says(s), ...says(s, true)])]) {
      expect(line).not.toMatch(/\d|\.$|—|–|filler/);
      expect(line.length, line).toBeLessThanOrEqual(42);
    }
  });

  it("is read before it changes, and has all been said by the time somebody is told they can go", () => {
    expect(SAY_MS).toBeGreaterThanOrEqual(2500);
    expect(TURN_MS).toBeGreaterThanOrEqual(4000);
    expect(OUT_MS).toBeGreaterThan(says(landed).length * SAY_MS);
  });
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
    /* what he is doing is its news */
    expect(status).toContain("Counting your ums");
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

  it("is rows of dots only while they are on their way, and never where they are ones nobody should be shown", () => {
    const heavy = html(run({ stage: "measured", early: early({ transcript: "Some days I want to kill myself and I do not know who to tell." }) }));
    for (const [out, dots] of [[html(WAIT_START), true], [html(landed), false], [heavy, false], [html(WAIT_START, { attempt: 1 }), false]] as const) expect(out.includes("wait-dots")).toBe(dots);
    expect(text(heavy)).not.toMatch(/kill|Counting|Timing/);
    /* and then the line has all the room, and nobody stands on it */
    expect(heavy).toContain("data-alone");
    expect(heavy).not.toMatch(/data-pose=/);
    expect(html(landed)).not.toContain("data-alone");
  });

  it("keeps its title from Stop to the score, over whatever he is doing (A90)", () => {
    const title = (out: string) => /<h1[^>]*>([^<]*)</.exec(out)?.[1];
    for (const s of [WAIT_START, run({ stage: "received" }), landed, nextWait(landed, { stage: "saving" }), resendWait(landed)]) expect(title(html(s))).toBe("Scoring your recording");
  });

  /* "It never says what went wrong or what it is trying. This one made me wonder if it was my fault." (the designer, 25 Dec) */
  it("says that it is safe, that it did not go through, and that it is tried again", () => {
    const out = html(WAIT_START, { attempt: 1 });
    expect(out).toContain('data-in-transit="again"');
    expect(text(out)).toMatch(/Your \d:\d\d is safe/);
    /* whose trouble it was is only said once a server has answered so (lib/rep-outbox.ts `ladder`) */
    expect(text(out.split('class="wait-says"')[1])).toBe(">That didn’t go through. Trying again");
    /* the waveform owns the wait. Stuck, nothing goes along it, and he stands on its booth with the plug, as on the page that comes if it never gets through (components/rep/Kept.tsx): it was an empty dark box, two thirds of the screen (31 Dec, #989) */
    expect(html(WAIT_START)).not.toMatch(/data-pose=/);
    expect(out.match(/data-pose="unplugged"/g)).toHaveLength(1);
    expect(out).toContain('data-safe=""');
    expect(out).toContain("wait-stage");
    expect(out).not.toContain('class="reads"');
    expect(html(WAIT_START)).toContain('class="reads"');
  });

  it("has one way out, the cross, from the first second", () => {
    for (const s of [WAIT_START, landed]) expect(html(s, { onLeave: () => {}, leaveLabel: "Back to Today" }).match(/Back to Today/g)).toHaveLength(1);
    expect(html(landed)).not.toContain("Back to Today");
  });

  it("goes over the foot of the page while they are asked about the two services, and then nothing goes on behind it", () => {
    const css = readFileSync("app/globals.css", "utf8");
    expect(css).toMatch(/\.wait\[data-under\] > \.wait-says \{ height: calc\(363px - var\(--safe-b\)\); \}/);
    const reading = readFileSync("components/rep/Reading.tsx", "utf8");
    expect(reading).toContain("const failing = !asking && ");
    expect(reading).toContain("const still = asking || failing;");
    expect(reading).toContain("under={asking}");
  });
});
