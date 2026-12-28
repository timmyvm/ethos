import { describe, expect, it } from "vitest";
import { computeMetrics, type Pause, type RepMetrics } from "./metrics";
import { gotBetter, type Now } from "./result-better";
import { RESTART_RULES } from "./restarts";

type Before = Parameters<typeof gotBetter>[0]["before"][number];
const MIN = 60;
/** a stored one of a minute, `ago` recordings back */
const was = (ago: number, o: Partial<{ ums: number; pauses: number; wpm: number; different: number; marks: number; repairs: number; scorable: boolean; /** from before restarts were counted as they are now */ old: boolean }> = {}): Before => ({
  id: `r${ago}`, created_at: new Date(Date.UTC(2026, 11, 20) - ago * 86_400_000).toISOString(), duration_s: MIN, wpm: o.wpm ?? 145, filler_count: o.ums ?? 4, fillers: [], transcript: "", scorable: o.scorable ?? true, distinct_words: Math.round(1.5 * (o.different ?? 60)), word_count: 150,
  pauses: Array.from({ length: o.pauses ?? 3 }, (_, t) => ({ t, len: 1, kind: "pre", verdict: "landing" })),
  dimensions: { restartRules: o.old ? undefined : RESTART_RULES, tier1: { repairs: o.repairs ?? 100 }, tier2: Object.fromEntries(["structure", "credibility", "engagement", "confidence"].map((k) => [k, { score: o.marks ?? 70 }])) },
}) as unknown as Before;
const now = (o: Partial<{ ums: number; pauses: number; wpm: number; different: number; restarts: number; judged: Now["judged"] }> = {}): Now => ({
  metrics: { ...computeMetrics([], MIN), durationS: MIN, wpm: o.wpm ?? 145, fillerCount: o.ums ?? 4, repairCount: o.restarts ?? 0, pauses: Array.from({ length: o.pauses ?? 3 }, (_, t) => ({ t, len: 1, kind: "pre", verdict: "landing" })) as unknown as Pause[], substance: { wordCount: 150, distinctRatio: (o.different ?? 60) / 100, repeatShare: 0 } } as RepMetrics,
  judged: o.judged ?? null,
});
const same = [1, 2, 3, 4, 5, 6, 7].map((n) => was(n));

describe("a skill that got better", () => {
  it("is said by its own number, the last one that was measured and then this one", () => {
    expect(gotBetter({ now: now({ ums: 2 }), before: [was(1, { ums: 6 }), ...same.slice(1)], all: false })).toEqual({ key: "fillers", title: "Fewer ums and likes", line: "6.0 to 2.0 a minute" });
    expect(gotBetter({ now: now({ pauses: 5 }), before: same, all: false })).toEqual({ key: "pause", title: "More clean pauses", line: "after a full sentence, 3.0 to 5.0 a minute" });
    expect(gotBetter({ now: now({ wpm: 150 }), before: same.map((_, i) => was(i + 1, { wpm: 184 })), all: false })).toEqual({ key: "pace", title: "Easier to follow", line: "184 to 150 words a minute" });
    expect(gotBetter({ now: now({ different: 66 }), before: same, all: false })).toMatchObject({ key: "range", title: "More different words", line: "60% to 66%" });
  });
  it("is nothing where nothing did, and nothing on a first: what fell is never praised", () => {
    expect(gotBetter({ now: now(), before: same, all: true })).toBeNull();
    expect(gotBetter({ now: now({ ums: 0 }), before: [], all: true })).toBeNull();
    /* steadiness went from 80 to 62, and a judge was congratulated on it */
    expect(gotBetter({ now: now({ judged: { confidence: { score: 62 } } }), before: same.map((_, i) => was(i + 1, { marks: 80 })), all: true })).toBeNull();
  });
  it("never holds restarts against ones that were counted another way: that is a new count, and nobody's progress", () => {
    const three = { repairs: 0 };
    expect(gotBetter({ now: now({ restarts: 0 }), before: same.map((_, i) => was(i + 1, { ...three, old: true })), all: false })).toBeNull();
    expect(gotBetter({ now: now({ restarts: 0 }), before: same.map((_, i) => was(i + 1, three)), all: false })).toMatchObject({ key: "repairs", title: "Fewer restarts" });
  });
  it("has to beat the one before it and their usual, both", () => {
    /* one bad one, and back to where they always are */
    expect(gotBetter({ now: now({ ums: 4 }), before: [was(1, { ums: 9 }), ...same.slice(1)], all: false })).toBeNull();
    /* better than they usually are, and no better than yesterday */
    expect(gotBetter({ now: now({ ums: 2 }), before: [was(1, { ums: 2 }), ...same.slice(1)], all: false })).toBeNull();
  });
  it("is never a change too small to mean anything", () => {
    expect(gotBetter({ now: now({ different: 61 }), before: same, all: false })).toBeNull();
    expect(gotBetter({ now: now({ judged: { confidence: { score: 72 } } }), before: same, all: true })).toBeNull();
  });
  it("is one of them, the one that got furthest", () => {
    expect(gotBetter({ now: now({ ums: 1, pauses: 4, different: 63 }), before: same, all: false })?.key).toBe("fillers");
    expect(gotBetter({ now: now({ ums: 3, pauses: 9 }), before: same, all: false })?.key).toBe("pause");
  });
  it("says the coach’s four only to somebody who has them, by their marks", () => {
    const up = now({ judged: { confidence: { score: 80 } } });
    expect(gotBetter({ now: up, before: same, all: true })).toEqual({ key: "confidence", title: "Steadier", line: "70 to 80 out of 100" });
    expect(gotBetter({ now: up, before: same, all: false })).toBeNull();
  });
  it("goes past one that measured nothing, to the last that did", () => {
    expect(gotBetter({ now: now({ ums: 2 }), before: [was(1, { ums: 0, scorable: false }), was(2, { ums: 6 }), ...same.slice(2)], all: false })?.line).toBe("6.0 to 2.0 a minute");
  });
});
