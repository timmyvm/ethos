import { describe, expect, it } from "vitest";
import type { TraitId } from "@/content/traits";
import type { Wrong } from "./boss-fight";
import { everyLine } from "./dimension-rows";
import { heardOf, type Heard } from "./heard";
import { computeMetrics, type FillerHit, type Pause, type RepMetrics, type Word } from "./metrics";
import { skillRows } from "./numbers";
import { heldPauseMarks } from "./pause-mark";
import type { RoundReveal } from "./round-copy";
import type { QaRound, RushRound } from "./round";
import { scoreView } from "./score-view";

const metrics = (o: Partial<RepMetrics> = {}): RepMetrics => ({ ...computeMetrics([], 62), durationS: 62, wpm: 145, fillerCount: 0, fillers: [], pauses: [], repairCount: 0, ...o });
const ums = (ts: number[], word = "um"): FillerHit[] => ts.map((t) => ({ word, t }));
const fillers = (ts: number[], word = "um", o: Partial<RepMetrics> = {}) => metrics({ fillers: ums(ts, word), fillerCount: ts.length, ...o });
const says = (trait: TraitId, m: RepMetrics, o: Partial<Parameters<typeof heardOf>[0]> = {}): Heard => heardOf({ trait, metrics: m, scorable: true, ...o })!;
const plain = (h: Heard) => h.say.replace(/\*\*/g, "").replace(/\n/g, " ");
const wrong = (o: Partial<Wrong> = {}): Wrong => ({ quote: "every currency was pegged to gold", why: "They were pegged to the dollar.", hedged: false, at: { from: 21, until: 24 }, ...o });
const spoken: Word[] = [{ word: "Um", start: 0.4, end: 0.7 }, { word: "so", start: 0.8, end: 1 }] as Word[];

describe("what he heard about fillers", () => {
  it("says where they were, or what they were: how many is what the score has just counted out", () => {
    expect(plain(says("fillers", metrics()))).toBe("Not one, from your first word to your last. I listened hard.");
    expect(plain(says("fillers", fillers([12])))).toBe("Just the one, at 0:12.");
    expect(plain(says("fillers", fillers([0.4, 9, 30]), { words: spoken }))).toBe("“Um” was your first word.");
    expect(plain(says("fillers", fillers([2, 7, 10])))).toBe("Not one um after 0:10.");
    expect(plain(says("fillers", fillers([40, 50])))).toBe("Not one um until 0:40.");
    expect(plain(says("fillers", fillers([2, 5, 9, 58])))).toBe("3 of them came in the first 15 seconds.");
    expect(plain(says("fillers", fillers([2, 28, 58])))).toBe("First um at 0:02, last at 0:58.");
  });
  it("calls them ums only when every one of them was", () => {
    const mixed = (...ts: number[]) => metrics({ fillers: [...ums(ts), ...ums([ts[0] + 1], "like")], fillerCount: ts.length + 1 });
    expect(plain(says("fillers", mixed(2, 9)))).toBe("Not one filler after 0:09.");
    expect(plain(says("fillers", fillers([2, 9, 20, 33, 41], "like")))).toBe("Every one was “like”. Like, every one.");
    expect(plain(says("fillers", metrics({ fillers: [...ums([2, 9, 40], "like"), ...ums([50])], fillerCount: 4 })))).toBe("3 of them were “like”.");
  });
  it("says how often when only the count was kept", () => {
    expect(plain(says("fillers", metrics({ fillerCount: 5, fillers: [] })))).toBe("That’s about one every 10 seconds.");
    expect(plain(says("fillers", metrics({ fillerCount: 1, fillers: [] })))).toBe("Just the one, in 62 seconds.");
  });
  it("plays every one of them, in the order they were said, a breath either side", () => {
    const { moments } = says("fillers", fillers([20, 3, 41]));
    expect(moments.map((m) => m.clock)).toEqual(["0:03", "0:20", "0:41"]);
    for (const m of moments) { expect(m.from).toBeLessThanOrEqual(m.t); expect(m.until).toBeGreaterThan(m.t); expect(m.label).toMatch(/^Hear “um” at /); }
  });
});

describe("what he heard about the other four", () => {
  const pause = (t: number, len: number, verdict?: string): Pause => ({ t, len, kind: verdict === "landing" ? "pre" : "mid", ...(verdict ? { verdict } : {}) }) as Pause;
  it("pausing: which came after a full sentence, as the score judged them", () => {
    expect(plain(says("pause", metrics()))).toBe("62 seconds, and no pause longer than a breath.");
    expect(plain(says("pause", metrics({ pauses: [pause(9, 1, "landing"), pause(20, 1.4, "landing"), pause(33, 0.9)] })))).toBe("2 of 3 pauses came after a full sentence.");
    expect(plain(says("pause", metrics({ pauses: [pause(9, 1, "landing"), pause(20, 1.4, "landing")] })))).toBe("Both pauses came after a full sentence. Lovely.");
    expect(plain(says("pause", metrics({ pauses: [pause(9, 1, "filled")] })))).toBe("1 pause had an um next to it.");
    /* a gap the score does not count is not a pause here either */
    expect(says("pause", metrics({ pauses: [pause(9, 0.5)] })).say).toMatch(/no pause longer/);
  });
  it("pausing: its keys are the pauses, and restarts and pace have no second to point at", () => {
    expect(says("pause", metrics({ pauses: [pause(9, 1.2, "landing")] })).moments).toMatchObject([{ kind: "pause", clock: "0:09" }]);
    for (const t of ["pace", "repairs"] as const) expect(says(t, fillers([3, 9])).moments).toMatchObject([{ kind: "all", from: 0 }]);
  });
  it("restarts and pace: whether it is a lot, and never the count again", () => {
    expect(plain(says("repairs", metrics({ repairCount: 0 })))).toBe("You finished every sentence you started.");
    expect(plain(says("repairs", metrics({ repairCount: 1 })))).toBe("Every other sentence got there first time.");
    expect(plain(says("repairs", metrics({ repairCount: 3 })))).toBe("That’s a sentence started twice about every 20 seconds.");
    expect(plain(says("pace", metrics({ wpm: 145 })))).toBe("130 to 160 words a minute is easy to follow. Nobody had to chase you.");
    expect(plain(says("pace", metrics({ wpm: 191 })))).toBe("31 words a minute too fast. That’s a lot to keep up with.");
    expect(plain(says("pace", metrics({ wpm: 98 })))).toBe("32 words a minute too slow. There’s room to speed up.");
  });
  it("variety: with nothing leaned on, says that, and not the share the score has just given", () => {
    expect(plain(says("range", metrics({ substance: { wordCount: 120, distinctRatio: 0.68, repeatShare: 0.1 } as RepMetrics["substance"] })))).toBe("Not one word you leaned on. No favourites.");
  });
  it("variety: the word said most, with every time it was", () => {
    const transcript = "The plan is a good plan. That plan needs a plan.";
    const words = transcript.split(" ").map((w, i) => ({ word: w.replace(/[.]/g, ""), start: i, end: i + 0.5 })) as Word[];
    const h = says("range", metrics({ substance: { wordCount: 11, distinctRatio: 0.7, repeatShare: 0.2 } as RepMetrics["substance"] }), { transcript, words });
    expect(plain(h)).toBe("You said “plan” 4 times.");
    expect(h.moments).toHaveLength(4);
    expect(h.next).toEqual({ when: "Next time", line: "Find another word for “plan”." });
  });
});

describe("his counter", () => {
  it("reads the number in the line, and is not in his hand when there is none, or the keys are the count", () => {
    for (const trait of ["fillers", "repairs", "pace"] as const) expect(says(trait, fillers([2, 9], "um", { repairCount: 1 })).count).toBeNull();
    const transcript = "The plan is a good plan. That plan needs a plan.";
    expect(says("range", fillers([2]), { transcript }).count).toBe(4);
    expect(says("range", fillers([2]), { transcript: "Nothing twice here." }).count).toBeNull();
    expect(says("fillers", fillers([2, 9]), { boss: { wrong: [wrong(), wrong()] } }).count).toBe(2);
  });
});

/* Four fillers were told five times on the way home: in the wait, on the line, under it, here, and in his hand. */
describe("the count", () => {
  it("is the score's to give: he never says the number it has just given", () => {
    const sets = [[], [12], [2, 7], [40, 50], [2, 7, 10, 15], [2, 5, 9, 58], [2, 28, 58], [1, 4, 9, 13, 20, 58], [2, 5, 6, 9, 13, 14, 15, 21, 28, 33, 40, 41, 50, 58]];
    for (const ts of sets) for (const word of ["um", "like"]) for (const words of [null, spoken]) {
      const m = fillers(ts, word);
      const line = plain(says("fillers", m, { words }));
      if (ts.length > 1) expect(line, line).not.toMatch(new RegExp(`(?<![:\\d])${ts.length}(?![:\\d])`));
      expect(line, line).not.toMatch(/\d+ (um|filler)s?\b|counter/);
    }
    for (const n of [0, 1, 2, 5]) expect(plain(says("repairs", metrics({ repairCount: n })))).not.toMatch(/\d+ sentences?/);
    for (const wpm of [98, 145, 191]) expect(plain(says("pace", metrics({ wpm })))).not.toContain(String(wpm));
  });
});

describe("what comes before his own line", () => {
  const reveal = { game: "qa", eyebrow: "", number: "1.2s", value: 1.2, note: "held after he cut in", line: null, win: true } as RoundReveal;
  const qa = { v: 1, game: "qa", level: 1, cap: 75, durationS: 60, stoppedBy: "you", lastWord: 58, stars: 2, scorable: true, counted: true, best: 9, cutIns: [{ at: 17, line: "Says who?", gap: 1.2, gapFrom: 17.2, gapTo: 18.4, verdict: "held", fillerAt: null, fillerWord: null, cleanAfter: 9, spokeAfter: 40 }] } as QaRound;
  it("is the round, in a game: what they did with his cut in", () => {
    const h = says("fillers", fillers([3]), { round: { round: qa, reveal, next: "Another day’s round opens level 2." } });
    expect(plain(h)).toBe("1.2s of quiet after I cut in. That’s how it’s done.");
    expect(h.moments).toMatchObject([{ clock: "0:17" }]);
    expect(h.next).toEqual({ when: "Next round", line: "Another day’s round opens level 2." });
    const filled = { ...qa, cutIns: [{ ...qa.cutIns[0], verdict: "filled", fillerWord: "um", fillerAt: 17.4 }] } as QaRound;
    expect(plain(says("fillers", fillers([17.4]), { round: { round: filled, reveal, next: null } }))).toBe("I cut in, and you said “um”.");
    const rush = { v: 1, game: "rush", level: 1, cap: 45, durationS: 43, stoppedBy: "clock", lastWord: 45, stars: 1, scorable: true, counted: false, best: null, spare: 0, landed: false } as RushRound;
    expect(plain(says("fillers", metrics(), { round: { round: rush, reveal, next: null } }))).toBe("The clock got you at 0:45.");
  });
  it("is what was wrong, after the boss, in their own words and with what is right: never their fillers, and never how many points", () => {
    const h = says("fillers", fillers([2, 9]), { boss: { wrong: [wrong({ hedged: true })] } });
    expect(plain(h)).toBe("One thing you said was wrong.");
    expect(h).toMatchObject({ count: 1, moments: [], next: null });
    expect(h.wrong).toEqual([{ quote: "every currency was pegged to gold", why: "They were pegged to the dollar.", unsure: true, moment: { kind: "wrong", t: 21, clock: "0:21", from: 20.4, until: 24.6, label: "Hear “every currency was pegged to gold” at 0:21" } }]);
    /* and the one they doubted says so itself */
    expect(says("fillers", metrics(), { boss: { wrong: [wrong(), wrong({ hedged: true })] } }).wrong!.map((w) => w.unsure)).toEqual([false, true]);
    /* words nobody has the second of are there with no key */
    expect(says("fillers", metrics(), { boss: { wrong: [wrong({ at: null })] } }).wrong![0].moment).toBeNull();
  });
  it("is not there at all when nothing in the boss was wrong: its points have been a screen of their own", () => {
    expect(says("fillers", fillers([2, 9]), { boss: { wrong: [] } })).toBeNull();
  });
  it("is yesterday’s cue, answered with both its numbers", () => {
    const cue = { kind: "filler" as const, word: "like", last: 9 };
    const answer = { kind: "filler" as const, word: "like", now: 3, before: 9, held: true };
    const h = says("fillers", fillers([3, 9, 20], "like"), { cue: { answer, cue, fresh: true, next: null } as never });
    expect(plain(h)).toBe("“like” 3 times, down from 9. That’s the one I asked for.");
    expect(h.next?.when).toBe("Tomorrow");
  });
  it("answers every kind of cue with its number and the one before it, each with its unit", () => {
    const a = (kind: string, now: number, before: number, held = false, word: string | null = null) => plain(says("fillers", metrics(), { cue: { answer: { kind, word, now, before, held }, cue: null, fresh: false, next: null } as never }));
    expect(a("filler", 3, 9, true, "like")).toBe("“like” 3 times, down from 9. That’s the one I asked for.");
    expect(a("filler", 1, 9, true, "like")).toBe("“like” once, down from 9. That’s the one I asked for.");
    expect(a("filler", 9, 9, false, "like")).toBe("“like” 9 times, same as last time.");
    expect(a("filler", 11, 9, false, "like")).toBe("“like” 11 times, up from 9.");
    expect(a("filler", 0, 9, true, "like")).toBe("No “like” this time. It was 9 before.");
    expect(a("searching", 1, 3, true)).toBe("1 pause mid-sentence, down from 3. That’s the one I asked for.");
    expect(a("searching", 0, 3, true)).toBe("No pauses mid-sentence. It was 3 before.");
    expect(a("filled", 2, 3)).toBe("2 pauses had an um, down from 3.");
    expect(a("filled", 0, 3, true)).toBe("Every pause was quiet. It was 3 with an um before.");
    expect(a("unheld", 2, 0, true)).toBe("2 pauses after a full sentence, up from none.");
    expect(a("unheld", 0, 0)).toBe("No pauses after a full sentence yet.");
    expect(a("restarts", 2, 5, true)).toBe("2 sentences got started twice, down from 5. That’s the one I asked for.");
    expect(a("fast", 152, 178, true)).toBe("152 words a minute, down from 178. That’s the one I asked for.");
    expect(a("fast", 178, 178)).toBe("178 words a minute, same as last time.");
  });
  it("says what to do tomorrow whether or not the last thing held", () => {
    const cue = { kind: "restarts" as const, word: null, last: 1 };
    expect(says("fillers", fillers([3]), { cue: { answer: null, cue, fresh: true, next: null } as never }).next).toEqual({ when: "Tomorrow", line: "Pause, then finish." });
  });
  it("is what they said at the start, on their first, with its number", () => {
    expect(plain(says("pace", metrics({ wpm: 184 }), { said: "rushing" }))).toBe("You said rushing. 24 words a minute too fast. That’s a lot to keep up with.");
    expect(plain(says("repairs", metrics({ repairCount: 2 }), { said: "trailing off" }))).toBe("You said trailing off. That’s a sentence started twice about every 30 seconds.");
    const transcript = "The plan is a good plan. That plan needs a plan.";
    expect(plain(says("range", metrics(), { said: "repeating yourself", transcript }))).toBe("You said repeating yourself. “plan” came up 4 times.");
  });
  it("is nothing at all when there was too little to hear", () => {
    expect(heardOf({ trait: "fillers", metrics: fillers([2]), scorable: false })).toBeNull();
  });
});

describe("how he says it", () => {
  const all = [
    says("fillers", metrics()), says("fillers", fillers([12])), says("fillers", fillers([2, 7, 10])), says("fillers", fillers([2, 9, 20, 33], "like")),
    says("pause", metrics()), says("repairs", metrics({ repairCount: 4 })), says("pace", metrics({ wpm: 191 })), says("range", metrics()),
  ];
  it("fits the heading of a phone, ends in a stop, and never tells anybody off", () => {
    for (const h of all) {
      expect(plain(h).length, plain(h)).toBeLessThanOrEqual(66);
      expect(plain(h)).toMatch(/\.$/);
      expect(plain(h)).not.toMatch(/!|—|\b(rep|reps|drill|workout|training|gym|bad|poor|fail|wrong)\b/i);
      if (h.next) expect(h.next.line).toMatch(/[.]$/);
    }
  });
});

/* Vision: feedback traces to a timestamp or a number. If it can't, it isn't said. */
describe("every number he says is in the recording", () => {
  const cases: [TraitId, RepMetrics][] = [
    ["fillers", fillers([2.6, 7.9, 10.3, 15.8])], ["fillers", fillers([31.2])], ["fillers", metrics()], ["fillers", metrics({ fillerCount: 5, fillers: [] })], ["fillers", fillers([1, 4, 9, 13, 58])], ["fillers", fillers([40, 50.2], "like")],
    ["pause", metrics({ pauses: [{ t: 9, len: 1.2, kind: "pre", verdict: "landing" }, { t: 20, len: 1.4, kind: "mid", verdict: "searching" }] as unknown as Pause[] })], ["pause", metrics()], ["pause", metrics({ pauses: [{ t: 15, len: 1, kind: "pre", verdict: "filled" }] as unknown as Pause[] })],
    ["repairs", metrics({ repairCount: 3 })], ["pace", metrics({ wpm: 172 })], ["pace", metrics({ wpm: 112 })], ["pace", metrics()], ["range", metrics({ substance: { wordCount: 120, distinctRatio: 0.68, repeatShare: 0.1 } as RepMetrics["substance"] })],
  ];
  for (const [trait, m] of cases) it(`${trait}: ${plain(says(trait, m))}`, () => {
    const h = says(trait, m);
    const held = m.pauses.length;
    const good = m.pauses.filter((p) => (p as { verdict?: string }).verdict === "landing").length;
    const facts = new Set([m.fillerCount, Math.round(m.durationS), Math.round(m.wpm), m.repairCount, held, good, m.pauses.filter((p) => (p as { verdict?: string }).verdict === "filled").length, Math.round((m.substance?.distinctRatio ?? 0) * 100), 100, 15, m.fillers.filter((f) => f.t < 15).length,
      /* how far outside the easy pace it was, and that pace; and how often, from the count and the length (lib/dimension-rows.ts everyLine) */
      130, 160, Math.abs(m.wpm - 130), Math.abs(m.wpm - 160), ...[m.fillerCount, m.repairCount].map((n) => Number(everyLine(n, m.durationS)?.match(/\d+/)?.[0]))].map(String));
    const seconds = new Set([...m.fillers, ...m.pauses].map((x) => `${Math.floor(x.t / 60)}:${String(Math.floor(x.t % 60)).padStart(2, "0")}`));
    for (const run of plain(h).match(/\d+(?::\d+)?/g) ?? []) expect(facts.has(run) || seconds.has(run), `${run} in "${plain(h)}"`).toBe(true);
    for (const k of h.moments) { expect(k.from).toBeGreaterThanOrEqual(0); expect(k.until).toBeGreaterThan(k.from); if (k.kind !== "all") expect(seconds).toContain(k.clock); }
  });
  it("counts a clean pause as the score and the row in Every number do", () => {
    const pauses = [
      { t: 2, len: 1.2, kind: "pre", verdict: "landing" }, { t: 9, len: 1.1, kind: "mid", verdict: "searching" }, { t: 20, len: 3.9, kind: "pre", verdict: "dead" }, { t: 30, len: 1, kind: "pre", verdict: "landing" }, { t: 33, len: 0.3, kind: "beat" },
    ] as unknown as Pause[];
    const m = metrics({ pauses });
    expect(plain(says("pause", m))).toBe("2 of 4 pauses came after a full sentence.");
    expect(scoreView({ metrics: m, scorable: true, index: 600, trait: "pause" }).facts[1]).toMatchObject({ value: "2", label: "clean pauses" });
    expect(skillRows({ metrics: m, tier1: { pause: 50, fillers: 90, pace: 90, range: 60, repairs: 90 }, scored: true }).find((r) => r.key === "pause")?.value).toBe("2 of 4");
    expect(heldPauseMarks(pauses).landed).toBe(2);
  });
});
