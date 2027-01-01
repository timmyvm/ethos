import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { Reading } from "@/components/rep/Reading";
import { RepResult, type ResultView } from "@/components/RepResult";
import { carryCue, parseCueState, reminderCue, warmsUp, warmupSentence, type CueState } from "./carried-cue";
import { tier1Scores } from "./index-score";
import { computeMetrics, type Word } from "./metrics";
import { reminderCopy } from "./reminder-copy";
import { sitting } from "./result-steps";
import { coachSwap, sayable, wordSwap } from "./say";
import { needsSupport } from "./support-line";
import { nextWait, readBack, waitSays, WAIT_START } from "./wait";

/**
 * Words the support line came up for (#562, lib/support-line.ts) are never kept
 * for another day, never quoted, and never sent anywhere they had not been already:
 * not by the next screen, not by tomorrow's recorder, not by a notification.
 *
 * One rule, held everywhere at once. The last test is the one that finds the place
 * nobody thought of: a file that shows what somebody said and is not named here.
 */

const HEAVY = [
  "Honestly, um, some nights I want to die. School was bad this week, um, and nobody came to lunch. I walked home, um, the long way and, um, my phone was dead so it was just quiet.",
  "School was bad this week and nobody came to lunch. Some nights I want to, um, die. I walked home the long way, um, and my phone was dead, um, so it was just quiet.",
  "It has been, um, a hard year. Sometimes, um, I want to kill, like, myself, um, and I have not told anyone. My mum works late, um, so the house is quiet and, um, I just sit there until it gets dark.",
  "I keep thinking about suicide. My cousin talked about suicide once and the whole table went quiet. Nobody says suicide in my house. We talk about school and the weather and dinner instead.",
  "I want to die. I think about whether I would die in my sleep. My friends say everyone feels like that. When I say I want to die they laugh, so now I say nothing and it sits there all day.",
];
/** An ordinary one, so that a rule that hides everything fails too. */
const FINE = "My friend, um, is moving to Perth. We went to the beach, um, and it rained the whole time, um, so we ate chips in the car and talked about it until it got dark.";

/** Words timed at an even pace with a breath at a full stop, as Whisper gives them back. */
const timed = (text: string): Word[] => {
  let t = 0.4;
  return text.split(/\s+/).map((word) => {
    const w = { word: word.replace(/[^\w']/g, ""), start: Math.round(t * 100) / 100, end: Math.round((t + 0.3) * 100) / 100 };
    t += 0.42 + (/[.!?]$/.test(word) ? 0.6 : 0);
    return w;
  });
};
const made = (text: string) => {
  const words = timed(text);
  const metrics = computeMetrics(words, words[words.length - 1].end + 0.4, []);
  return { transcript: text, words, metrics, tier1: tier1Scores(metrics, words, [], metrics.pauses as never) };
};
const carried = (text: string, before: CueState | null = null, today = "2026-12-23") => {
  const { metrics, tier1, transcript, words } = made(text);
  return carryCue({ before, take: { metrics, tier1, transcript, words }, today, practice: "fillers" });
};
const html = (el: ReturnType<typeof createElement>) => renderToStaticMarkup(el);
const plain = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");

it("the sentences are ones the support line comes up for", () => {
  for (const s of HEAVY) expect(needsSupport(s), s).toBe(true);
  expect(needsSupport(FINE)).toBe(false);
});

describe("tomorrow", () => {
  it("nothing is carried out of one, and what they were carrying stays as it was", () => {
    const before = carried(FINE, null, "2026-12-22").next!;
    expect(before.cue?.line?.text).toContain("My friend");
    for (const s of HEAVY) {
      expect(carried(s).next, s).toBeNull();
      const step = carried(s, before);
      expect(step.next, s).toBeNull();
      expect(step.answer, s).toBeNull();
      expect(step.cue, s).toEqual(before.cue);
    }
  });

  it("one stored before this was known is not read back, on the phone or by the reminder's sender", () => {
    const stored = (line: string | null, word = "um", kind = "filler") => ({ v: 1, cue: { kind, word, from: 4, last: 4, givenOn: "2026-12-22", answeredOn: null, tries: 0, line: line && { text: line, at: 1 } }, aside: [], at: "2026-12-22T09:00:00.000Z" });
    for (const line of ["Honestly ‖ some nights I want to die.", "Some nights I want to ‖ die.", "…think about ending ‖ my life…", "I don't want to ‖ be here anymore."]) {
      const state = parseCueState(stored(line))!;
      expect(state.cue, line).toMatchObject({ kind: "filler", last: 4, line: null });
      expect(warmupSentence(warmsUp(state, "2026-12-23")!)).toBe("The best part ‖ was the people.");
    }
    /* a cue about the word itself is said in its title, over Record and on a lock screen */
    for (const word of ["suicide", "die", "kill"]) {
      const state = parseCueState(stored(null, word, "repeat"))!;
      expect(state.cue, word).toBeNull();
      const push = reminderCopy({ hour: 18, onTime: true, last: { fillers: 4, seconds: 62 }, cue: reminderCue(state, "2026-12-23", "2026-12-22T08:59:00.000Z") });
      expect(push.body).toBe("Last time: 4 ums and likes in 62 seconds. Aim for 3.");
    }
    expect(parseCueState(stored("My friend ‖ is moving to Perth."))?.cue?.line?.text).toBe("My friend ‖ is moving to Perth.");
    expect(parseCueState(stored(null, "honestly", "repeat"))?.cue?.word).toBe("honestly");
  });
});

describe("the same evening", () => {
  const early = (text: string) => { const m = made(text); return nextWait(WAIT_START, { stage: "measured", early: { durationS: m.metrics.durationS, transcript: text, words: m.words, wordCount: m.words.length, wpm: 120, fillerCount: m.metrics.fillerCount, fillers: m.metrics.fillers, scorable: true, reads: true } }); };
  it("the wait does not read them back, or count them out loud", () => {
    for (const s of HEAVY) {
      expect(readBack(early(s)), s).toBeNull();
      expect(waitSays(early(s))).toEqual(["Working out your score"]);
      const h = html(createElement(Reading, { levels: [0.4, 0.6], seconds: 40, wait: early(s) }));
      expect(h).not.toContain("You said");
      expect(h).not.toContain('class="um"');
    }
    expect(html(createElement(Reading, { levels: [0.4], seconds: 40, wait: early(FINE) }))).toContain("You said");
  });

  it("the results are the score and nothing else: what he heard is left out, and nothing was won", () => {
    expect(sitting({ scorable: true, tester: "asked", said: true, won: true, round: true, heavy: true })).toEqual(["score"]);
  });

  it("nothing written about them is on the page, today or from the Log", () => {
    const dim = (q: string) => ({ score: 60, citedMoment: q, improve: "Open with the claim." });
    const view = (text: string): ResultView => ({
      ...made(text), repId: "rep-1", anchors: { hedgeCount: 0, restartCount: 0 }, ethosIndex: 512, scorable: true,
      coach: { focus: "3 ums around “nobody came to lunch”.", strength: "You paused before “just quiet”.", supply: { original: "just quiet", upgrade: "silent", note: "" }, coachLine: "", dimensions: { structure: dim("“I walked home”"), credibility: dim("“nobody came”"), engagement: dim("“so it was just quiet”"), confidence: dim("“my phone was dead”") } },
      accuracy: { score: 50, covered: [], missed: [], confidentlyWrong: 0, claims: [{ quote: "nobody came to lunch", verdict: "unverifiable", why: "No way to check it.", hedged: false }] } as never,
    });
    const take = { element: null, ref: { current: null }, playable: true, failed: false, retry: () => {}, span: null, play: () => {}, pause: () => {} };
    const page = (text: string) => html(createElement(RepResult as ComponentType<Record<string, unknown>>, { result: view(text), take, verdict: createElement("p", null, "A verdict on it") }));
    for (const s of HEAVY) {
      const h = page(s);
      expect(h).not.toMatch(/data-ai-report|data-better=|data-band-word|data-row="structure"/);
      expect(plain(h)).not.toMatch(/A verdict on it|silent|out of 100\b|Open with the claim|nobody came to lunch”|I walked home”/);
      expect(h).toContain("data-came");
      /* the words are there to be read, and nothing in them is marked, offered or asked for */
      expect(h).toContain('data-plain=""');
      expect(h).not.toMatch(/role="button"|data-word-mark|Press a|better one/);
    }
    const fine = page(FINE);
    expect(fine).toMatch(/data-ai-report/);
    expect(fine).toMatch(/data-word-mark="filler"/);
    expect(fine).toMatch(/data-row="structure"/);
  });
});

describe("Say it better", () => {
  const coach = (original: string, sentence: string | null) => coachSwap({ id: "1", original, upgrade: "I feel low", created_at: "2026-12-20T09:00:00Z", rep_id: "rep-1" }, sentence);
  const word = (w: string, sentence: string | null) => wordSwap({ id: "2", word: w, instead: "silent", sentence, rep_id: "rep-1", created_at: "2026-12-20T09:00:00Z" });
  it("asks for none of it again: not the phrase, and not the sentence it was in", () => {
    expect(sayable([coach("want to, um, die", null), coach("nobody came", "Nobody came and I want to die.")])).toEqual([]);
    expect(sayable([word("quiet", "It is quiet and I want to, like, end my life.")])).toMatchObject([{ said: "quiet", better: "silent", sentence: null }]);
    const fine = [coach("the thing is", "The thing is they compound."), word("good", null)];
    expect(sayable(fine)).toEqual(fine);
  });
});

describe("what is sent", () => {
  afterEach(() => { vi.doUnmock("@/lib/db"); vi.doUnmock("@/lib/words-server"); vi.doUnmock("@/lib/rate-limit"); vi.resetModules(); });
  it("the word sheet's route asks nobody about a word in one, whatever page it is asked from", async () => {
    const asked = vi.fn();
    vi.resetModules();
    vi.doMock("@/lib/db", () => ({ resolveAuthHeader: async () => ({ kind: "user", user: { id: "u1", anonymous: false, email: "a@b.co", metadata: { ai_consent: { v: 1, at: "" } } } }) }));
    vi.doMock("@/lib/ai-consent-server", () => ({ aiConsentRefusal: () => null }));
    vi.doMock("@/lib/rate-limit", () => ({ GUEST_WORDS_CEILING: "x", clientIp: () => "1", consumeRateLimit: async () => ({ allowed: true, window: null, retryAfterS: 0 }) }));
    vi.doMock("@/lib/words-server", () => ({ recallAnswer: () => null, rememberAnswer: () => {}, suggestAnswer: async (a: unknown) => { asked(a); return { verdict: "swap", replaces: "x", alternatives: ["y"], note: "" }; } }));
    const { POST } = await import("@/app/api/words/route");
    const post = (sentence: string, w: string) => POST(new Request("http://t/api/words", { method: "POST", headers: { authorization: "Bearer t" }, body: JSON.stringify({ word: w, sentence, at: sentence.indexOf(w) }) }) as unknown as NextRequest);
    const body = await (await post("Some nights I want to, um, die.", "nights")).json();
    expect(body).toMatchObject({ verdict: "keep", alternatives: [] });
    expect(asked).not.toHaveBeenCalled();
    await post("Some nights I want to dance.", "nights");
    expect(asked).toHaveBeenCalledTimes(1);
    vi.doUnmock("@/lib/ai-consent-server");
  });
});

/**
 * Every file that has a hand on what somebody said, and what holds it to the rule. A new
 * one fails here until somebody has asked what it does with the sentences above.
 */
const WHERE: Record<string, string> = {
  "app/api/analyze/route.ts": "drops the coach's rewrite before it is answered or stored",
  "app/api/hostile/route.ts": "ends the round before a question is asked about them",
  "app/api/words/route.ts": "asks nobody",
  "app/api/push/cron/route.ts": "reads the cue through parseCueState, and transcripts only to count them",
  "app/hostile/page.tsx": "the route has ended the round: nothing of it is drawn or banked",
  "app/rep/[id]/page.tsx": "draws RepResult",
  "app/rep/page.tsx": "hands them to Reading and ResultFlow",
  "app/say/page.tsx": "draws what sayable leaves",
  "app/say/test/page.tsx": "asks it of what it hears, and draws of what they said before only what sayable leaves",
  "app/settings/data/page.tsx": "their own file, asked for by them, whole",
  "app/upload/page.tsx": "draws RepResult; marks nothing on the line, and asks for no more",
  "components/RepResult.tsx": "leaves out all that quotes them",
  "components/WordSheet.tsx": "opened by Words, which RepResult does not draw over them",
  "components/hostile/Verdict.tsx": "a verdict, which a round with them in it never has",
  "components/hostile/Rows.tsx": "the same verdict",
  "components/hostile/StoredVerdict.tsx": "never drawn over them (RepResult)",
  "components/rep/Reading.tsx": "draws what readBack leaves",
  "components/rep/Wait.tsx": "handed what readBack leaves by Reading, for a recording and for an upload",
  "components/rep/TheirWords.tsx": "handed what readBack leaves by the wait, and by the score only where he goes through them again, which over these he does not (ResultFlow)",
  "components/result/Heard.tsx": "a screen that never comes after them (lib/result-steps.ts sitting)",
  "components/games/BossPoints.tsx": "drawn by BossRound and by RepResult's Points row, neither of which is there over them",
  "components/games/BossRound.tsx": "a screen that never comes after them (lib/result-steps.ts sitting)",
  "app/workbench/games/page.tsx": "a bench: nobody said any of it",
  "app/workbench/hostile/page.tsx": "a bench: nobody said any of it",
  "app/workbench/results/page.tsx": "a bench: nobody said any of it",
  "components/result/Round.tsx": "a screen that never comes after them (lib/result-steps.ts sitting)",
  "components/result/ResultFlow.tsx": "leaves out all that quotes them",
  "components/result/Score.tsx": "goes through them once more only when it is told to (reads), which over these it is not",
  "components/result/Words.tsx": "not drawn over them: RepResult sets them plain",
  "components/say/SwapSheet.tsx": "draws what sayable leaves",
  "components/say/parts.tsx": "draws what sayable leaves",
};
it("no other screen or route touches what somebody said", () => {
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [join(dir, e.name)] : []));
  const code = (f: string) => readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
  const touches = [...files("app"), ...files("components")]
    .filter((f) => !f.startsWith("app/(marketing)"))
    .filter((f) => /\btranscript\b|\btranscription\b|\.sentence\b|\bsentence=|\.quote\b|\.quoted\b|citedMoment|\bcoachLine\b|\.said\} |wait\.early\b|<TheirWords\b|\bfight\.points\b/.test(code(f)));
  /* these say a sentence of ours, or none */
  const ours = new Set(["components/press/Bubble.tsx", "components/settings/Leaving.tsx", "components/premium/ManageSheet.tsx", "components/log/LogSides.tsx"]);
  expect(touches.filter((f) => !ours.has(f) && !WHERE[f])).toEqual([]);
  /* what Score is told, by the one place that draws it */
  expect(code("components/result/ResultFlow.tsx")).toMatch(/<Score [^]*? reads=\{scorable && !heavy && !facts\.round\} /);
  for (const f of Object.keys(WHERE)) expect(readdirSync(f.slice(0, f.lastIndexOf("/"))), f).toContain(f.slice(f.lastIndexOf("/") + 1));
});
