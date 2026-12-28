import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import type { NextRequest } from "next/server";

vi.mock("@/lib/transcribe", () => ({ transcribe: vi.fn() }));
vi.mock("@/lib/coach", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/coach")>()),
  coachRep: vi.fn(),
}));
vi.mock("@/lib/db", () => {
  const getUserFromAuthHeader = vi.fn(async (_h: string | null): Promise<unknown> => null);
  return {
  saveRep: vi.fn(async () => null),
  // The audio's own trip into the bucket, beside Whisper (#472).
  uploadRepAudio: vi.fn(async (): Promise<string | null> => null),
  removeRepAudio: vi.fn(async () => {}),
  findRepByClientId: vi.fn(async () => null),
  getUserFromAuthHeader,
  supabaseAdmin: vi.fn(() => null),
  // The route reads the four-way answer; tests that set a user through
  // getUserFromAuthHeader get it as "user" here.
  resolveAuthHeader: vi.fn(async (h: string | null) => {
    const user = await getUserFromAuthHeader(h);
    return user ? { kind: "user", user } : { kind: "none" };
  }),
  previousEthosIndex: vi.fn(async () => null),
  bossIndexBetween: vi.fn(async (_u: string, _from: Date, _to: Date): Promise<number | null> => null),
  gameRoundsBetween: vi.fn(async (_u: string, _g: string, _from: Date, _to: Date): Promise<number> => 0),
  previousPresence: vi.fn(async () => null),
  isPremium: vi.fn(async () => false),
  readMeterState: vi.fn(async () => ({
    balance: 3,
    accruedOn: null,
    usedAt: null,
  })),
  // The meter's compare-and-swap (#514 review): lands unless a test's row says otherwise.
  swapMeterState: vi.fn(async (_u: string, _from: unknown, _to: unknown): Promise<"swapped" | "moved" | "unavailable"> => "swapped"),
  };
});
vi.mock("@/lib/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/rate-limit")>()),
  consumeRateLimit: vi.fn(async () => ({
    allowed: true,
    window: null,
    retryAfterS: 0,
  })),
  refundRateLimit: vi.fn(async () => {}),
}));
/* Guests' Whisper minutes (#549): room by default, read and charged through these. */
vi.mock("@/lib/guest-minutes", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/guest-minutes")>()),
  guestMinutesRoom: vi.fn(async () => ({ allowed: true, full: null })),
  chargeGuestMinutes: vi.fn(async () => {}),
}));
vi.mock("@/lib/accuracy", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/accuracy")>()),
  judgeAccuracy: vi.fn(async () => null),
}));
/*
 * The route judges its pauses with `MIC_FILLS_PAUSE`, off since #476. A
 * test that sets `trace.micFills` judges them as if that one line were
 * switched back on, so the gate in front of the trace (`pauseEnvelope`)
 * stays proved through the route. Left undefined, the route's own
 * default runs untouched.
 */
const trace = vi.hoisted(() => ({ micFills: undefined as boolean | undefined }));
vi.mock("@/lib/pause-quality", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/pause-quality")>();
  return {
    ...real,
    pauseReport: (params: Parameters<typeof real.pauseReport>[0]) =>
      real.pauseReport(trace.micFills === undefined ? params : { ...params, micFills: trace.micFills }),
  };
});

import { chargeGuestMinutes, GUEST_MAX_BYTES, guestMinutesRoom } from "@/lib/guest-minutes";
import { POST } from "@/app/api/analyze/route";
import { judgeAccuracy } from "@/lib/accuracy";
import { coachRep } from "@/lib/coach";
import {
  bossIndexBetween,
  findRepByClientId,
  gameRoundsBetween,
  getUserFromAuthHeader,
  resolveAuthHeader,
  isPremium,
  previousEthosIndex,
  previousPresence,
  readMeterState,
  removeRepAudio,
  saveRep,
  swapMeterState,
  uploadRepAudio,
} from "@/lib/db";
import type { AnalyzeLine } from "@/lib/analyze-stream";
import { bossWeekField } from "@/lib/boss";
import { gameOfTheDay } from "@/lib/games";
import { dateKey, type MeterState } from "@/lib/metering";
import { consumeRateLimit, refundRateLimit } from "@/lib/rate-limit";
import { transcribe } from "@/lib/transcribe";
import { ENVELOPE_RATE, serializeEnvelope, type Envelope } from "@/lib/envelope";
import { ethosIndex, pauseScore, type Tier1Scores } from "@/lib/index-score";
import { computeMetrics } from "@/lib/metrics";
import { substanceColumns } from "@/lib/rep-substance";
import { reportJudged, type JudgedPause } from "@/lib/pause-quality";
import { PAUSE_RULES, rulesNote } from "@/lib/pause-rules";
import { RESTART_RULES } from "./restarts";
import { SHAPED_TAKE, whisperTake } from "@/lib/__fixtures__/whisper-take";

function post(form: FormData | null): Promise<Response> {
  const req = new Request("http://test.local/api/analyze", {
    method: "POST",
    body: form ?? "not-a-form",
  });
  return POST(req as unknown as NextRequest);
}

function audioForm(): FormData {
  const form = new FormData();
  form.append(
    "audio",
    new Blob(["fake-opus-bytes"], { type: "audio/webm" }),
    "rep.webm"
  );
  return form;
}

const WORDS =
  "So um my name is Tim and I am building a speech coach called Ethos " +
  "which measures the fillers pauses and pace in every rep you record";

// A realistic recording: enough varied speech to clear the substance gate, so
// the coach layer actually runs. A six-word fixture is (correctly) not
// scorable any more.
const FIXTURE = {
  text: WORDS,
  durationS: 60,
  words: WORDS.split(" ").map((word, i) => ({
    word: i === 0 ? word : ` ${word}`,
    start: i * 0.3,
    end: i === WORDS.split(" ").length - 1 ? 59.5 : i * 0.3 + 0.28,
  })),
  segments: [],
  raw: {},
};

/** Nothing said: zero fillers, clean pace, and no recording to score. */
const EMPTY_FIXTURE = {
  text: "I don't know. I don't know. I don't know. I don't know.",
  durationS: 60,
  words: "I don't know I don't know I don't know I don't know"
    .split(" ")
    .map((word, i) => ({
      word: i === 0 ? word : ` ${word}`,
      start: i * 0.5,
      end: i * 0.5 + 0.4,
    })),
  segments: [],
  raw: {},
};

beforeEach(() => {
  vi.mocked(transcribe).mockReset();
  vi.mocked(coachRep).mockReset();
  vi.mocked(judgeAccuracy).mockReset();
  vi.mocked(judgeAccuracy).mockResolvedValue(null);
  vi.mocked(saveRep).mockClear();
  vi.mocked(saveRep).mockResolvedValue(null);
  vi.mocked(findRepByClientId).mockReset();
  vi.mocked(findRepByClientId).mockResolvedValue(null);
  vi.mocked(swapMeterState).mockReset();
  vi.mocked(swapMeterState).mockResolvedValue("swapped");
  // A signed-in account by default: a take with no session is scored and
  // never stored (11 Nov), so the tests that read what was stored need an owner.
  vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "u-0", anonymous: false });
  vi.mocked(consumeRateLimit).mockResolvedValue({
    allowed: true,
    window: null,
    retryAfterS: 0,
  });
  vi.mocked(isPremium).mockResolvedValue(false);
  vi.mocked(readMeterState).mockResolvedValue({
    balance: 3,
    accruedOn: null,
    usedAt: null,
  });
  vi.mocked(previousEthosIndex).mockResolvedValue(null);
  vi.mocked(bossIndexBetween).mockResolvedValue(null);
  vi.mocked(gameRoundsBetween).mockReset();
  vi.mocked(gameRoundsBetween).mockResolvedValue(0);
  vi.mocked(uploadRepAudio).mockReset();
  vi.mocked(uploadRepAudio).mockResolvedValue(null);
  vi.mocked(removeRepAudio).mockClear();
});

/**
 * The account's meter row as the store keeps it (#514 review): each take
 * reads what the last one wrote, and a swap lands only on the row it was
 * read at, as lib/db.ts `swapMeterState` does. Returns the row now.
 */
function meterRow(start: MeterState) {
  let row = start;
  vi.mocked(readMeterState).mockImplementation(async () => row);
  vi.mocked(swapMeterState).mockImplementation(async (_u, from, to) => {
    const f = from as MeterState;
    if (f.balance !== row.balance || f.accruedOn !== row.accruedOn) return "moved";
    row = to as MeterState;
    return "swapped";
  });
  return () => row;
}

/** A recording good enough to be judged, with the coach layer stubbed out. */
function coachedFixture() {
  const dim = {
    score: 60,
    citedMoment: '"my name is Tim"',
    improve: "Open with the claim.",
  };
  vi.mocked(transcribe).mockResolvedValue(FIXTURE);
  vi.mocked(coachRep).mockResolvedValue({
    focus: "Kill 'um' — 1 filler.",
    strength: "Held 1 pause.",
    supply: { original: "um", upgrade: "(pause)", note: "Silence reads as thought." },
    coachLine: "1 filler in 60 seconds.",
    dimensions: {
      structure: dim,
      credibility: dim,
      engagement: dim,
      confidence: dim,
    },
  });
}

describe("POST /api/analyze", () => {
  it("rejects a request without an audio field", async () => {
    const res = await post(new FormData());
    expect(res.status).toBe(400);
  });

  it("returns 503 when transcription is unconfigured", async () => {
    vi.mocked(transcribe).mockRejectedValue(
      new Error("OPENAI_API_KEY is not set — transcription unavailable.")
    );
    const res = await post(audioForm());
    expect(res.status).toBe(503);
  });

  it("returns 502 on upstream transcription failure", async () => {
    vi.mocked(transcribe).mockRejectedValue(new Error("Whisper API 500: boom"));
    const res = await post(audioForm());
    expect(res.status).toBe(502);
  });

  it("answers 422 when Whisper cannot read the file, which no resend will fix", async () => {
    for (const code of [400, 413, 415]) {
      vi.mocked(transcribe).mockRejectedValue(
        new Error(`Whisper API ${code}: Invalid file format`)
      );
      expect((await post(audioForm())).status).toBe(422);
    }
  });

  it("holds a take when Whisper refuses the model, never letting it go as the file's fault (scale audit M1)", async () => {
    // whisper-1 is retired on 26 Feb 2027; a retired model may answer 400.
    // As 422 the outbox would throw every take away, phone and server.
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "u-1", anonymous: false });
    vi.mocked(refundRateLimit).mockClear();
    vi.mocked(transcribe).mockRejectedValue(
      new Error('Whisper API 400: {"error":{"message":"The model `whisper-1` has been deprecated.","param":"model","code":"model_not_found"}}')
    );
    expect((await post(audioForm())).status).toBe(502);
    expect(refundRateLimit).toHaveBeenCalledWith("u:u-1");
  });

  it("gives Whisper until 50 seconds after the request, and answers one cut off as down: 502, slot back, audio out (scale audit M7)", async () => {
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "u-1", anonymous: false });
    vi.mocked(uploadRepAudio).mockResolvedValueOnce("u-1/cut.webm");
    vi.mocked(removeRepAudio).mockClear();
    vi.mocked(refundRateLimit).mockClear();
    vi.mocked(transcribe).mockRejectedValue(new Error("Whisper timed out after 49990 ms."));
    const before = Date.now();
    const res = await post(audioForm());
    expect(res.status).toBe(502);
    const deadline = (vi.mocked(transcribe).mock.calls[0][2] as { deadline: number }).deadline;
    expect(deadline).toBeGreaterThanOrEqual(before + 49_000);
    expect(deadline).toBeLessThanOrEqual(Date.now() + 50_000);
    expect(refundRateLimit).toHaveBeenCalledWith("u:u-1");
    expect(removeRepAudio).toHaveBeenCalledWith("u-1/cut.webm");
  });

  it("never lets Whisper's deadline pass the route's own minute, however long the upload took (scale review)", async () => {
    // The minute counts from the request, the upload included. A take that
    // took 57 s to arrive used to get "now + 5 s", 62 s, past the platform's
    // kill at 60: the slot kept and the audio left in the bucket, the very
    // ending the deadline was built to stop. It must end by 55 s and answer
    // 502 with the slot given back.
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "u-1", anonymous: false });
    vi.mocked(refundRateLimit).mockClear();
    vi.mocked(transcribe).mockRejectedValue(new Error("Whisper timed out before it was asked."));
    const t0 = Date.now();
    let at = t0;
    const clock = vi.spyOn(Date, "now").mockImplementation(() => at);
    onTestFinished(() => clock.mockRestore());
    const req = new Request("http://test.local/api/analyze", { method: "POST", body: audioForm() });
    const read = req.formData.bind(req);
    // The upload lands 57 seconds after the request came in.
    req.formData = async () => {
      const form = await read();
      at = t0 + 57_000;
      return form;
    };
    const res = await POST(req as unknown as NextRequest);
    expect(res.status).toBe(502);
    const deadline = (vi.mocked(transcribe).mock.calls.at(-1)![2] as { deadline: number }).deadline;
    expect(deadline).toBeLessThanOrEqual(t0 + 55_000);
    expect(refundRateLimit).toHaveBeenCalledWith("u:u-1");
  });

  it("keeps 502 for a Whisper refusal that is ours, not the file's, and gives the slot back", async () => {
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "u-1", anonymous: false });
    for (const code of [401, 403, 404, 408, 429]) {
      vi.mocked(refundRateLimit).mockClear();
      vi.mocked(transcribe).mockRejectedValue(new Error(`Whisper API ${code}: nope`));
      expect((await post(audioForm())).status, String(code)).toBe(502);
      // The phone sends a 502 again up to four times: a kept slot each time
      // locked every tester out for the hour of a key or model fault.
      expect(refundRateLimit, String(code)).toHaveBeenCalledWith("u:u-1");
    }
  });

  it("returns metrics, tier-1 scores, and the /1000 index with coach output", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    const dim = {
      score: 60,
      citedMoment: '"my name is Tim"',
      improve: "Open with the claim.",
    };
    vi.mocked(coachRep).mockResolvedValue({
      focus: "Kill 'um' — 1 filler.",
      strength: "Held 1 pause.",
      supply: { original: "um", upgrade: "(pause)", note: "Silence reads as thought." },
      coachLine: "1 filler in 60 seconds.",
      dimensions: {
        structure: dim,
        credibility: dim,
        engagement: dim,
        confidence: dim,
      },
    });
    const res = await post(audioForm());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.metrics.fillerCount).toBe(1);
    expect(body.metrics.wpm).toBe(27);
    expect(body.coach.coachLine).toBe("1 filler in 60 seconds.");
    expect(body.tier1.fillers).toBeGreaterThan(0);
    expect(body.anchors).toEqual({ hedgeCount: 0, restartCount: 0 });
    // All four judged dims at 60 → tier-2 half contributes 300 exactly.
    expect(body.ethosIndex).toBeGreaterThan(300);
    expect(body.ethosIndex).toBeLessThanOrEqual(1000);
  });

  /* #429: the coach may say none, or its upgrade may be dropped. The take
     keeps its coach and the judged half of its Index all the same. */
  it("scores a take whose coach has no upgrade exactly as one that has", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    const dim = { score: 60, citedMoment: '"my name is Tim"', improve: "Open with the claim." };
    const coach = {
      focus: "Kill 'um', 1 filler.",
      strength: "Held 1 pause.",
      supply: { original: "my name is Tim", upgrade: "I'm Tim", note: "It says the same in fewer words." },
      coachLine: "1 filler in 60 seconds.",
      dimensions: { structure: dim, credibility: dim, engagement: dim, confidence: dim },
    };
    vi.mocked(coachRep).mockResolvedValue(coach);
    const withIt = await (await post(audioForm())).json();
    vi.mocked(coachRep).mockResolvedValue({ ...coach, supply: null });
    const res = await post(audioForm());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.coach.supply).toBeNull();
    expect(body.coach.strength).toBe("Held 1 pause.");
    expect(body.ethosIndex).toBe(withIt.ethosIndex);
    expect(body.ethosIndex).toBeGreaterThan(300);
    expect(vi.mocked(saveRep).mock.lastCall?.[0].coach?.supply).toBeNull();
  });

  /* #562: words that sound like someone thinking of harming themselves
     are never rewritten. The take is scored as any other; only its
     "Say this instead" goes, from the reply and from the row. */
  it.each(["Some days I want to kill myself.", "Some days I want to, um, kill, like, myself.", "Some days I want to... I want to, uh, die."])("drops the upgrade, and only the upgrade, when the words sound like self-harm: %s", async (said) => {
    const heavy = { ...FIXTURE, text: `${FIXTURE.text} ${said}` };
    vi.mocked(transcribe).mockResolvedValue(heavy);
    const dim = { score: 60, citedMoment: '"my name is Tim"', improve: "Open with the claim." };
    vi.mocked(coachRep).mockResolvedValue({
      focus: "Kill 'um', 1 filler.",
      strength: "Held 1 pause.",
      supply: { original: "I want to kill myself", upgrade: "I feel low", note: "Softer." },
      coachLine: "1 filler in 60 seconds.",
      dimensions: { structure: dim, credibility: dim, engagement: dim, confidence: dim },
    });
    const body = await (await post(audioForm())).json();
    expect(body.coach.supply).toBeNull();
    expect(body.coach.strength).toBe("Held 1 pause.");
    expect(vi.mocked(saveRep).mock.lastCall?.[0].coach?.supply).toBeNull();
  });

  it("still returns the numbers when the coach layer fails — no partial index", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(coachRep).mockRejectedValue(new Error("api down"));
    const res = await post(audioForm());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.metrics.fillerCount).toBe(1);
    expect(body.coach).toBeNull();
    expect(body.ethosIndex).toBeNull();
    expect(body.tier1.pause).toBeGreaterThan(0);
  });

  /* A function killed at 60 seconds stores nothing and keeps the slot. */
  it("gives the coach a deadline well inside the function's minute", async () => {
    coachedFixture();
    const before = Date.now();
    await post(audioForm());
    const deadline = vi.mocked(coachRep).mock.calls[0][4];
    expect(deadline).toBeGreaterThanOrEqual(before + 40_000);
    expect(deadline).toBeLessThanOrEqual(Date.now() + 45_000);
  });

  it("recomputes the XP multiplier server-side and ignores the client's", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(coachRep).mockResolvedValue(null);
    const form = audioForm();
    // A forged form: premium mods this anonymous recording isn't entitled to,
    // plus a multiplier the client made up.
    form.append("mods", "tight,crowd,interrupt");
    form.append("xpMultiplier", "9");
    const body = await (await post(form)).json();
    expect(body.mods).toEqual([]);
    expect(body.xpMultiplier).toBe(1);
    expect(body.mode).toBe("daily");
  });

  it("fact-checks a boss rep and pays the boss multiplier", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(coachRep).mockResolvedValue(null);
    vi.mocked(judgeAccuracy).mockResolvedValue({
      claims: [],
      covered: [0],
      score: 25,
      coverage: 0.25,
      confidentlyWrong: 0,
      missed: [],
    });
    const form = audioForm();
    form.append("bossTopicId", "crispr");
    const body = await (await post(form)).json();
    expect(body.mode).toBe("boss");
    expect(body.xpMultiplier).toBe(1.5);
    expect(body.accuracy.score).toBe(25);
    expect(vi.mocked(judgeAccuracy).mock.calls[0][1].id).toBe("crispr");
    // The coach's deadline, so a stalled check cannot hold the take past
    // the minute (docs/scale/audit.md M7).
    const deadline = vi.mocked(judgeAccuracy).mock.calls[0][2] as number;
    expect(deadline).toBeGreaterThan(Date.now() + 40_000);
    expect(deadline).toBeLessThanOrEqual(Date.now() + 45_000);
  });

  /* The games plan, item 16: the boss is the week's benchmark. */
  it("runs the boss with no mods, whatever the form says it ran", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(coachRep).mockResolvedValue(null);
    vi.mocked(isPremium).mockResolvedValue(true);
    const form = audioForm();
    form.append("bossTopicId", "crispr");
    form.append("mods", "tight,crowd,interrupt");
    const body = await (await post(form)).json();
    expect(body.mode).toBe("boss");
    expect(body.mods).toEqual([]);
    expect(body.xpMultiplier).toBe(1.5);
  });

  /* Map 4: four empty boss takes each paid 15 XP. An unscored boss is
     filed at ×1, as an unscored daily take is, stored and answered alike,
     and since #510 pays nothing at all (below). */
  it("files an unscored boss take at ×1, as an unscored take anywhere", async () => {
    vi.mocked(transcribe).mockResolvedValue(EMPTY_FIXTURE);
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "u-boss", anonymous: false });
    vi.mocked(saveRep).mockResolvedValue({ id: "rep-boss", audioPath: null });
    const form = audioForm();
    form.append("bossTopicId", "crispr");
    const body = await (await post(form)).json();
    expect(body.scorable).toBe(false);
    expect(body.mode).toBe("boss");
    expect(body.xpMultiplier).toBe(1);
    const saved = vi.mocked(saveRep).mock.calls[0][0];
    expect(saved.mode).toBe("boss");
    expect(saved.xpMultiplier).toBe(1);
    expect(saved.mods).toEqual([]);
    // And a daily take with nothing in it pays the same.
    vi.mocked(saveRep).mockClear();
    const daily = await (await post(audioForm())).json();
    expect(daily.xpMultiplier).toBe(1);
    expect(vi.mocked(saveRep).mock.calls[0][0].xpMultiplier).toBe(1);
  });

  it("compares a boss with last week's boss, in the speaker's own week", async () => {
    /* The clock is the recording's morning: the route keeps a phone's
       recordedAt only within 72 hours of now (lib/spoken-at.ts), so on
       9 Nov this take read as spoken on the 6th's last allowed instant
       and the week moved on with the calendar. */
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-06T00:30:00.000Z"));
    onTestFinished(() => {
      vi.useRealTimers();
    });
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(coachRep).mockResolvedValue(null);
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "u-boss", anonymous: false });
    vi.mocked(previousEthosIndex).mockClear();
    vi.mocked(previousEthosIndex).mockResolvedValue(700);
    vi.mocked(bossIndexBetween).mockClear();
    vi.mocked(bossIndexBetween).mockResolvedValue(648);
    const form = audioForm();
    form.append("bossTopicId", "crispr");
    // Spoken Friday 6 Nov, 10:00 in Melbourne (the clock is pinned above).
    form.append("recordedAt", "2026-11-05T23:00:00.000Z");
    form.append("tzOffset", "-660");
    const body = await (await post(form)).json();
    expect(body.previousIndex).toBe(648);
    expect(previousEthosIndex).not.toHaveBeenCalled();
    const [user, from, to] = vi.mocked(bossIndexBetween).mock.calls[0];
    expect(user).toBe("u-boss");
    // Monday 26 Oct to Monday 2 Nov, midnight in Melbourne.
    expect(from.toISOString()).toBe("2026-10-25T13:00:00.000Z");
    expect(to.toISOString()).toBe("2026-11-01T13:00:00.000Z");
  });

  it("reads last week from the phone's own Mondays, and from the offset without them", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(coachRep).mockResolvedValue(null);
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "u-boss", anonymous: false });
    const spoken = Date.now() - 60_000;
    const week = bossWeekField(new Date(spoken));
    const [from, to] = week.split("/");
    vi.mocked(bossIndexBetween).mockClear();
    const form = audioForm();
    form.append("bossTopicId", "crispr");
    form.append("recordedAt", String(spoken));
    form.append("tzOffset", String(new Date(spoken).getTimezoneOffset()));
    form.append("bossWeek", week);
    await post(form);
    const [, a, b] = vi.mocked(bossIndexBetween).mock.calls[0];
    expect([a.toISOString(), b.toISOString()]).toEqual([from, to]);

    // A week that is not the one before the take: the offset's week.
    vi.mocked(bossIndexBetween).mockClear();
    const forged = audioForm();
    forged.append("bossTopicId", "crispr");
    forged.append("recordedAt", String(spoken));
    forged.append("tzOffset", "0");
    forged.append("bossWeek", "2020-01-06T00:00:00.000Z/2020-01-13T00:00:00.000Z");
    await post(forged);
    const [, c] = vi.mocked(bossIndexBetween).mock.calls[0];
    expect(c.getTime()).toBeGreaterThan(Date.parse("2026-01-01"));
  });

  it("gives a first boss no delta, and a daily take its latest Index as before", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(coachRep).mockResolvedValue(null);
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "u-boss", anonymous: false });
    vi.mocked(previousEthosIndex).mockClear();
    vi.mocked(previousEthosIndex).mockResolvedValue(700);
    vi.mocked(bossIndexBetween).mockClear();
    vi.mocked(bossIndexBetween).mockResolvedValue(null);
    const form = audioForm();
    form.append("bossTopicId", "crispr");
    const first = await (await post(form)).json();
    expect(first.previousIndex).toBeNull();
    expect(previousEthosIndex).not.toHaveBeenCalled();

    const daily = await (await post(audioForm())).json();
    expect(daily.previousIndex).toBe(700);
    expect(vi.mocked(bossIndexBetween)).toHaveBeenCalledTimes(1);
  });

  it("refuses to score a rep with nothing in it", async () => {
    // The reported bug: "I don't know" on repeat has zero fillers and a
    // clean pace, and used to come back three stars and a mid-500s Index.
    vi.mocked(transcribe).mockResolvedValue(EMPTY_FIXTURE);
    const body = await (await post(audioForm())).json();
    expect(body.scorable).toBe(false);
    expect(body.ethosIndex).toBeNull();
    // No real answer, no star (#504): it was handed one "for showing up".
    expect(body.metrics.stars).toBe(0);
    expect(body.metrics.fillerCount).toBe(0); // still true, just not a win
    // No point burning an LLM call on it either.
    expect(coachRep).not.toHaveBeenCalled();
  });

  it("does not fact-check a daily rep", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(coachRep).mockResolvedValue(null);
    const body = await (await post(audioForm())).json();
    expect(judgeAccuracy).not.toHaveBeenCalled();
    expect(body.accuracy).toBeNull();
  });

  it("survives a fact-check failure without losing the rep", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(coachRep).mockResolvedValue(null);
    vi.mocked(judgeAccuracy).mockRejectedValue(new Error("api down"));
    const form = audioForm();
    form.append("bossTopicId", "crispr");
    const res = await post(form);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.accuracy).toBeNull();
    expect(body.metrics.fillerCount).toBe(1);
  });
});

/**
 * §3 — meter the judged tier, never the recording. The tests that matter here
 * are the two guardrails: the cap must never break a streak, and it must
 * never quietly bill someone for an analysis they didn't receive.
 */
/*
 * #510, Timothy 18 Nov, on "a recording with no stars still earns 10 XP":
 * "drop it". Every way a recording reaches the server is this route, and
 * each, with no star, hands the save its measured 0 and answers xp 0.
 * The save stand-in pays by the real rule (lib/xp.ts `xpForTake`).
 */
describe("the XP a take pays (#510)", () => {
  const paths: [string, (f: FormData) => void][] = [
    ["Today’s practice", (f) => f.append("lessonId", "topic:t12:pause")],
    ["a lesson", (f) => f.append("lessonId", "lesson:the-landing:1")],
    ["the weekly boss", (f) => f.append("bossTopicId", "crispr")],
    [
      "a game round",
      (f) => {
        f.append("lessonId", "game:qa:qa3");
        f.append("round", JSON.stringify({ game: "qa", level: 1, cutIns: [{ at: 20, line: "Says who?" }], stoppedBy: "you" }));
      },
    ],
    ["Hostile Q&A", (f) => f.append("lessonId", "hostile-take")],
    ["an upload", () => {}],
  ];

  beforeEach(async () => {
    const { xpForTake } = await import("@/lib/xp");
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "u-xp", anonymous: false });
    vi.mocked(coachRep).mockResolvedValue(null);
    vi.mocked(saveRep).mockImplementation(async (p) => ({
      id: "rep-xp",
      audioPath: null,
      xp: p.userId ? xpForTake(p.metrics.stars, p.xpMultiplier ?? 1) : 0,
    }));
  });

  for (const [name, fill] of paths) {
    it(`pays nothing for ${name} with no star, and still stores it`, async () => {
      vi.mocked(transcribe).mockResolvedValue(EMPTY_FIXTURE);
      const form = audioForm();
      fill(form);
      const body = await (await post(form)).json();
      expect(body.metrics.stars).toBe(0);
      expect(body.repId).toBe("rep-xp");
      expect(body.xp).toBe(0);
      expect(vi.mocked(saveRep).mock.calls[0][0].metrics.stars).toBe(0);
    });

    it(`pays ${name} as before when it earns a star`, async () => {
      vi.mocked(transcribe).mockResolvedValue(FIXTURE);
      const form = audioForm();
      fill(form);
      const body = await (await post(form)).json();
      expect(body.metrics.stars).toBeGreaterThan(0);
      expect(body.xp).toBe(Math.round(10 * body.xpMultiplier));
      expect(body.xp).toBeGreaterThan(0);
    });
  }

  /* #511: every path stores through saveRep, with the transcript 0037's
     columns are counted from (lib/db.test.ts holds the row). */
  it("hands the save the substance its stars and Index were given on, on every path", async () => {
    for (const [name, fill] of paths) {
      for (const fixture of [FIXTURE, EMPTY_FIXTURE]) {
        vi.mocked(saveRep).mockClear();
        vi.mocked(transcribe).mockResolvedValue(fixture);
        const form = audioForm();
        fill(form);
        const body = await (await post(form)).json();
        const sent = vi.mocked(saveRep).mock.calls[0]?.[0];
        expect(sent, name).toBeTruthy();
        expect(sent!.metrics.substance).toEqual(body.metrics.substance);
        expect(substanceColumns(sent!.metrics.substance)).toMatchObject({ scorable: body.scorable, word_count: body.metrics.substance.wordCount });
        expect(sent!.metrics.substance.distinctWords).toBeGreaterThan(0);
        // The text the columns are counted from is the one stored and answered.
        expect(sent!.transcript).toBe(body.transcript);
      }
    }
  });

  it("answers xp 0 when nothing was stored: no session, or a failed save", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(saveRep).mockResolvedValue(null);
    expect((await (await post(audioForm())).json()).xp).toBe(0);
    vi.mocked(getUserFromAuthHeader).mockResolvedValue(null);
    vi.mocked(saveRep).mockClear();
    const visitor = await (await post(audioForm())).json();
    expect(visitor.xp).toBe(0);
    expect(saveRep).not.toHaveBeenCalled();
  });
});

describe("judged-analysis metering", () => {
  it("returns the measured tier and no coach once the cap is hit", async () => {
    coachedFixture();
    // accruedOn must be the route's own "today": a hardcoded date lets
    // the meter accrue a fresh grant once the real clock passes it, and
    // the cap silently stops being hit.
    vi.mocked(readMeterState).mockResolvedValue({
      balance: 0,
      accruedOn: dateKey(new Date()),
      usedAt: "2026-08-11T09:00:00.000Z",
    });
    const body = await (await post(audioForm())).json();

    expect(coachRep).not.toHaveBeenCalled();
    expect(body.judged).toMatchObject({ ran: false, capped: true });
    // Every recording returns something. Fillers, WPM, pauses and the
    // transcript are free forever.
    expect(body.metrics.fillerCount).toBe(1);
    expect(body.transcript).toBeTruthy();
    expect(body.tier1.pause).toBeGreaterThan(0);
    // No judged half means no Index — a partial /1000 would be a lie.
    expect(body.ethosIndex).toBeNull();
  });

  it("still stores the rep when the analysis is capped, so the streak stands", async () => {
    coachedFixture();
    vi.mocked(readMeterState).mockResolvedValue({
      balance: 0,
      accruedOn: dateKey(new Date()),
      usedAt: null,
    });
    await post(audioForm());
    expect(saveRep).toHaveBeenCalledTimes(1);
  });

  /* The reel's extra A: the row keeps that the meter, and nothing else,
     left it without a number, so Say it better counts its words
     (lib/say.ts usesOf) while a take whose coach failed stays out. */
  it("marks a capped take as capped where it is stored, and a judged one not", async () => {
    coachedFixture();
    vi.mocked(readMeterState).mockResolvedValue({ balance: 0, accruedOn: dateKey(new Date()), usedAt: null });
    await post(audioForm());
    expect(vi.mocked(saveRep).mock.lastCall?.[0]).toMatchObject({ capped: true, ethosIndex: null, coach: null });
    vi.mocked(saveRep).mockClear();
    vi.mocked(readMeterState).mockResolvedValue({ balance: 2, accruedOn: dateKey(new Date()), usedAt: null });
    await post(audioForm());
    expect(vi.mocked(saveRep).mock.lastCall?.[0].capped).toBe(false);
  });

  it("spends one and reports what is left", async () => {
    coachedFixture();
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "user-1", anonymous: false });
    vi.mocked(readMeterState).mockResolvedValue({
      balance: 2,
      accruedOn: dateKey(new Date()),
      usedAt: null,
    });
    const body = await (await post(audioForm())).json();
    expect(body.judged).toMatchObject({ ran: true, remaining: 1, counted: true });
    expect(swapMeterState).toHaveBeenCalledWith(
      "user-1",
      expect.objectContaining({ balance: 2 }),
      expect.objectContaining({ balance: 1 })
    );
  });

  it("never charges for an analysis the coach layer failed to deliver", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(coachRep).mockRejectedValue(new Error("api down"));
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "user-1", anonymous: false });
    const row = meterRow({ balance: 2, accruedOn: dateKey(new Date()), usedAt: null });
    const body = await (await post(audioForm())).json();
    expect(body.coach).toBeNull();
    // Claimed before Demos read, and handed back when he did not.
    expect(swapMeterState).toHaveBeenCalledTimes(2);
    expect(row().balance).toBe(2);
  });

  it("never spends one on a rep with nothing in it", async () => {
    vi.mocked(transcribe).mockResolvedValue(EMPTY_FIXTURE);
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "user-1", anonymous: false });
    await post(audioForm());
    expect(swapMeterState).not.toHaveBeenCalled();
  });

  it("does not meter premium at all", async () => {
    coachedFixture();
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "user-1", anonymous: false });
    vi.mocked(isPremium).mockResolvedValue(true);
    vi.mocked(readMeterState).mockResolvedValue({
      balance: 0,
      accruedOn: "2026-08-11",
      usedAt: null,
    });
    const body = await (await post(audioForm())).json();
    expect(body.judged).toMatchObject({ ran: true, unlimited: true, counted: false });
    expect(swapMeterState).not.toHaveBeenCalled();
  });

  /* The reel's honest wins, build 5: a meter that could not be read still
     lets Demos read, and its 0 is no count of anything, so the phone is
     told nothing was counted (lib/scored-left.ts keeps nothing then). */
  it("says nothing was counted when the meter could not be read", async () => {
    coachedFixture();
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "user-1", anonymous: false });
    vi.mocked(readMeterState).mockRejectedValue(new Error("db down"));
    const body = await (await post(audioForm())).json();
    expect(body.judged).toMatchObject({ ran: true, unlimited: false, remaining: 0, capped: false, counted: false });
  });

  it("says nothing was counted when the coach failed and the read went back", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(coachRep).mockRejectedValue(new Error("api down"));
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "user-1", anonymous: false });
    meterRow({ balance: 1, accruedOn: dateKey(new Date()), usedAt: null });
    const body = await (await post(audioForm())).json();
    expect(body.judged).toMatchObject({ ran: false, capped: false, counted: false });
  });

  /*
   * #514, Timothy 19 Nov: "a free account gets a score 3 times a day
   * max", then "Nah give them a few recordings yo". The account's meter
   * row is the store here: each take reads what the last one wrote.
   */
  describe("3 scored recordings a day (#514)", () => {
    const yesterday = () => dateKey(new Date(Date.now() - 24 * 3_600_000));

    beforeEach(() => {
      coachedFixture();
      vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "user-3", anonymous: false });
    });

    it("scores three takes on a first-ever day, then measures a fourth and does not judge it", async () => {
      const row = meterRow({ balance: 3, accruedOn: null, usedAt: null });
      const takes = [];
      for (let i = 0; i < 4; i++) {
        vi.mocked(coachRep).mockClear();
        const body = await (await post(audioForm())).json();
        takes.push({ coached: vi.mocked(coachRep).mock.calls.length, judged: body.judged, index: body.ethosIndex !== null });
      }
      expect(takes.map((t) => t.judged)).toEqual([
        { ran: true, unlimited: false, remaining: 2, capped: false, counted: true },
        { ran: true, unlimited: false, remaining: 1, capped: false, counted: true },
        { ran: true, unlimited: false, remaining: 0, capped: false, counted: true },
        { ran: false, unlimited: false, remaining: 0, capped: true, counted: false },
      ]);
      expect(takes.map((t) => t.coached)).toEqual([1, 1, 1, 0]);
      // The first three carry the Ethos score; the fourth has none.
      expect(takes.map((t) => t.index)).toEqual([true, true, true, false]);
      expect(row()).toMatchObject({ balance: 0, accruedOn: dateKey(new Date()) });
      // Three claims, one per scored take; the fourth moves nothing.
      expect(swapMeterState).toHaveBeenCalledTimes(3);
    });

    it("measures the fourth take in full and stores it, so the streak stands", async () => {
      meterRow({ balance: 0, accruedOn: dateKey(new Date()), usedAt: new Date().toISOString() });
      const body = await (await post(audioForm())).json();
      expect(body.judged).toMatchObject({ ran: false, capped: true });
      expect(body.ethosIndex).toBeNull();
      expect(body.coach).toBeNull();
      expect(body.metrics.fillerCount).toBe(1);
      expect(body.metrics.wpm).toBeGreaterThan(0);
      expect(body.transcript).toBeTruthy();
      expect(saveRep).toHaveBeenCalledTimes(1);
    });

    it("is back to 3 the next day, whatever yesterday left", async () => {
      for (const left of [0, 2]) {
        const row = meterRow({ balance: left, accruedOn: yesterday(), usedAt: null });
        const body = await (await post(audioForm())).json();
        expect(body.judged).toMatchObject({ ran: true, remaining: 2, capped: false });
        expect(row()).toMatchObject({ balance: 2, accruedOn: dateKey(new Date()) });
      }
    });

    it("tops an account carrying the old rule's balance of 1 up to 3 on its next day", async () => {
      const row = meterRow({ balance: 1, accruedOn: yesterday(), usedAt: null });
      const judged = [];
      for (let i = 0; i < 4; i++) judged.push((await (await post(audioForm())).json()).judged.ran);
      expect(judged).toEqual([true, true, true, false]);
      expect(row().balance).toBe(0);
    });

    /* The scale audit's M6, wider at 3 a day: the meter was read beside
       Whisper and written after the coach, so takes sent at once each
       read the same balance and each got a read. */
    it("gives two takes sent at once no more reads than the day has left", async () => {
      const row = meterRow({ balance: 1, accruedOn: dateKey(new Date()), usedAt: null });
      const bodies = await Promise.all([post(audioForm()), post(audioForm())].map(async (r) => (await r).json()));
      expect(bodies.map((b) => b.judged.ran).filter(Boolean)).toHaveLength(1);
      expect(bodies.map((b) => b.judged.capped).filter(Boolean)).toHaveLength(1);
      expect(row().balance).toBe(0);
    });

    it("scores three of five takes sent at once on a fresh day, and no more", async () => {
      const row = meterRow({ balance: 0, accruedOn: yesterday(), usedAt: null });
      const bodies = await Promise.all(Array.from({ length: 5 }, async () => (await post(audioForm())).json()));
      expect(bodies.filter((b) => b.judged.ran)).toHaveLength(3);
      expect(bodies.filter((b) => b.ethosIndex !== null)).toHaveLength(3);
      expect(vi.mocked(coachRep).mock.calls).toHaveLength(3);
      expect(row()).toMatchObject({ balance: 0, accruedOn: dateKey(new Date()) });
    });

    it("costs one read for one take sent twice at once: the send stored second hands its read back", async () => {
      const row = meterRow({ balance: 3, accruedOn: dateKey(new Date()), usedAt: null });
      vi.mocked(saveRep)
        .mockResolvedValueOnce({ id: "rep-1", audioPath: null })
        .mockResolvedValueOnce({ id: "rep-1", audioPath: null, duplicate: true });
      const form = () => {
        const f = audioForm();
        f.append("clientId", "outbox-1");
        return f;
      };
      const bodies = await Promise.all([post(form()), post(form())].map(async (r) => (await r).json()));
      expect(bodies.some((b) => b.duplicate === true)).toBe(true);
      expect(row().balance).toBe(2);
    });

    it("never counts a take with nothing in it against the day's 3", async () => {
      const row = meterRow({ balance: 1, accruedOn: dateKey(new Date()), usedAt: null });
      vi.mocked(transcribe).mockResolvedValue(EMPTY_FIXTURE);
      await post(audioForm());
      vi.mocked(transcribe).mockResolvedValue(FIXTURE);
      const body = await (await post(audioForm())).json();
      expect(body.judged).toMatchObject({ ran: true, remaining: 0 });
      expect(row().balance).toBe(0);
    });
  });
});

describe("delivery metrics", () => {
  it("defaults to voice and stores no delivery numbers", async () => {
    coachedFixture();
    const body = await (await post(audioForm())).json();
    expect(body.captureMode).toBe("voice");
    expect(body.delivery).toBeNull();
  });

  it("accepts the five derived numbers and clamps them", async () => {
    coachedFixture();
    const form = audioForm();
    form.append("captureMode", "voice_video");
    form.append(
      "delivery",
      JSON.stringify({
        metrics: {
          gestureRate: 14,
          postureDrift: 0.04,
          headStability: 0.02,
          eyeLinePct: 250,
          presenceScore: 4000,
        },
        moments: [{ t: 47, seconds: 6, kind: "eyes-down", note: "0:47 — …" }],
      })
    );
    const body = await (await post(form)).json();
    expect(body.captureMode).toBe("voice_video");
    expect(body.delivery.eyeLinePct).toBe(100);
    expect(body.delivery.presenceScore).toBe(1000);
    expect(body.deliveryMoments).toHaveLength(1);
  });

  it("drops a malformed delivery payload rather than storing half of it", async () => {
    coachedFixture();
    const form = audioForm();
    form.append("captureMode", "voice_video");
    form.append("delivery", "{not json");
    const body = await (await post(form)).json();
    expect(body.delivery).toBeNull();
    expect(body.deliveryMoments).toEqual([]);
  });

  /**
   * Presence is a SECOND score. If it ever leaks into the Index the
   * trendline stops being comparable across modes, which is the whole
   * reason there are two numbers.
   */
  it("keeps Presence out of the Ethos Index", async () => {
    coachedFixture();
    const voice = await (await post(audioForm())).json();

    const form = audioForm();
    form.append("captureMode", "voice_video");
    form.append(
      "delivery",
      JSON.stringify({
        metrics: {
          gestureRate: 14,
          postureDrift: 0.04,
          headStability: 0.02,
          eyeLinePct: 95,
          presenceScore: 910,
        },
        moments: [],
      })
    );
    const video = await (await post(form)).json();

    expect(video.ethosIndex).toBe(voice.ethosIndex);
    expect(video.delivery.presenceScore).toBe(910);
  });
});

describe("rate limiting", () => {
  it("returns 429 with the friendly body before any Whisper call", async () => {
    vi.mocked(consumeRateLimit).mockResolvedValue({
      allowed: false,
      window: "hour",
      retryAfterS: 1200,
    });
    const res = await post(audioForm());
    expect(res.status).toBe(429);
    const body = await res.json();
    expect(body.rateLimited).toBe(true);
    expect(body.retryAfterS).toBe(1200);
    expect(body.error).toContain("I can score again in about 20 minutes");
    expect(res.headers.get("Retry-After")).toBe("1200");
    // The whole point: the spend never happens.
    expect(transcribe).not.toHaveBeenCalled();
  });

  it("keys every session, guest or account, to the user tier and visitors to the anon tier (#409)", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(coachRep).mockResolvedValue(null);
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({
      id: "user-1",
      anonymous: false,
    });
    await post(audioForm());
    expect(consumeRateLimit).toHaveBeenCalledWith("u:user-1", "user");

    vi.mocked(getUserFromAuthHeader).mockResolvedValue({
      id: "anon-1",
      anonymous: true,
    });
    vi.mocked(consumeRateLimit).mockClear();
    await post(audioForm());
    expect(consumeRateLimit).toHaveBeenCalledWith("u:anon-1", "user");

    vi.mocked(getUserFromAuthHeader).mockResolvedValue(null);
    await post(audioForm());
    const visitor = vi.mocked(consumeRateLimit).mock.calls.find(([subject]) => /^ip:/.test(subject));
    expect(visitor?.[1]).toBe("anon");
  });
});

describe("guests on one address share a ceiling (#416)", () => {
  it("counts a guest against its address too, and an account never", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(coachRep).mockResolvedValue(null);
    vi.mocked(consumeRateLimit).mockClear();
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "anon-1", anonymous: true });
    await post(audioForm());
    const guestCalls = vi.mocked(consumeRateLimit).mock.calls.filter((c) => c[1] === "guestip");
    expect(guestCalls).toHaveLength(1);
    expect(guestCalls[0][0]).toMatch(/^guest:ip:/);

    vi.mocked(consumeRateLimit).mockClear();
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "user-1", anonymous: false });
    await post(audioForm());
    expect(vi.mocked(consumeRateLimit).mock.calls.some((c) => c[1] === "guestip")).toBe(false);
  });

  /* Security audit, 11 Nov, second pass: one ceiling for every guest and
     visitor. An address is cheap to change; this count is not. */
  it("counts a guest and a visitor against the ceiling they all share, and never an account", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "anon-3", anonymous: true });
    vi.mocked(consumeRateLimit).mockClear();
    await post(audioForm());
    expect(consumeRateLimit).toHaveBeenCalledWith("guest:all", "guestall");

    vi.mocked(getUserFromAuthHeader).mockResolvedValue(null);
    vi.mocked(consumeRateLimit).mockClear();
    await post(audioForm());
    expect(consumeRateLimit).toHaveBeenCalledWith("guest:all", "guestall");

    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "user-3", anonymous: false });
    vi.mocked(consumeRateLimit).mockClear();
    await post(audioForm());
    expect(vi.mocked(consumeRateLimit).mock.calls.some(([s]) => s === "guest:all")).toBe(false);
  });

  it("turns a guest away at the ceiling before Whisper, says how to go on, and gives its own slots back", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    onTestFinished(() => warn.mockRestore());
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "anon-3", anonymous: true });
    vi.mocked(consumeRateLimit).mockImplementation(async (subject: string) =>
      subject === "guest:all"
        ? { allowed: false, window: "day", retryAfterS: 7200 }
        : { allowed: true, window: null, retryAfterS: 0 }
    );
    vi.mocked(refundRateLimit).mockClear();
    vi.mocked(transcribe).mockClear();
    const res = await post(audioForm());
    expect(res.status).toBe(429);
    const body = await res.json();
    expect(body).toMatchObject({ rateLimited: true, guestFull: true, retryAfterS: 7200 });
    expect(body.error).toBe("Ethos is full of guests right now. Create an account to keep going.");
    expect(transcribe).not.toHaveBeenCalled();
    expect(refundRateLimit).toHaveBeenCalledWith("u:anon-3");
    expect(vi.mocked(refundRateLimit).mock.calls.some(([s]) => /^guest:ip:/.test(s))).toBe(true);
    expect(vi.mocked(refundRateLimit).mock.calls.some(([s]) => s === "guest:all")).toBe(false);
    // The day the ceiling fills is said in the log (scale audit M3).
    expect(warn.mock.calls.map((c) => String(c[0])).some((l) => l.includes('"evt":"limit.guestall"') && l.includes('"route":"analyze"'))).toBe(true);
    vi.mocked(consumeRateLimit).mockImplementation(async () => ({ allowed: true, window: null, retryAfterS: 0 }));
  });

  it("keeps the ceiling's slot for a paid take that stored nothing, and gives it back when Whisper was down", async () => {
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "anon-3", anonymous: true });
    // Paid, nothing stored: the guest's own slots come back (#409), the ceiling's does not.
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(saveRep).mockResolvedValue(null);
    vi.mocked(refundRateLimit).mockClear();
    await post(audioForm());
    expect(refundRateLimit).toHaveBeenCalledWith("u:anon-3");
    expect(vi.mocked(refundRateLimit).mock.calls.some(([s]) => s === "guest:all")).toBe(false);

    // Whisper down: nothing was paid for, so every slot comes back.
    vi.mocked(transcribe).mockRejectedValue(new Error("Whisper API 500: boom"));
    vi.mocked(refundRateLimit).mockClear();
    await post(audioForm());
    expect(refundRateLimit).toHaveBeenCalledWith("guest:all");
    expect(refundRateLimit).toHaveBeenCalledWith("u:anon-3");
  });

  it("turns a guest away when its address is full, and gives its own slot back", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "anon-2", anonymous: true });
    vi.mocked(consumeRateLimit).mockImplementation(async (subject: string) =>
      subject.startsWith("guest:ip:")
        ? { allowed: false, window: "hour", retryAfterS: 600 }
        : { allowed: true, window: null, retryAfterS: 0 }
    );
    vi.mocked(refundRateLimit).mockClear();
    vi.mocked(transcribe).mockClear();
    const res = await post(audioForm());
    expect(res.status).toBe(429);
    expect(transcribe).not.toHaveBeenCalled();
    expect(refundRateLimit).toHaveBeenCalledWith("u:anon-2");
  });
});

/*
 * A recording the outbox sends later belongs to the day it was spoken
 * (streak, freezes, coins and the Log all bucket by reps.created_at), and
 * so does the judged read it spends. The client says when; the server
 * clamps it, so a forged time can move a take back three days at most.
 */
describe("the day a recording was spoken", () => {
  function sentLater(at: number): FormData {
    const form = audioForm();
    form.append("recordedAt", String(at));
    return form;
  }
  const savedAt = () =>
    (vi.mocked(saveRep).mock.calls.at(-1)?.[0] as { createdAt?: string })
      .createdAt;

  it("stores the recording at the time it was spoken, not when it uploaded", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    const spoken = Date.now() - 9 * 3_600_000;
    await post(sentLater(spoken));
    expect(savedAt()).toBe(new Date(spoken).toISOString());
  });

  it("never dates a recording in the future, or more than three days back", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    const before = Date.now();
    await post(sentLater(before + 3_600_000));
    const future = new Date(savedAt()!).getTime();
    expect(future).toBeGreaterThanOrEqual(before);
    expect(future).toBeLessThanOrEqual(Date.now());

    const start = Date.now();
    await post(sentLater(start - 10 * 86_400_000));
    const back = new Date(savedAt()!).getTime();
    expect(back).toBeGreaterThanOrEqual(start - 72 * 3_600_000);
    expect(back).toBeLessThanOrEqual(Date.now() - 72 * 3_600_000 + 1_000);
  });

  it("leaves the time to the database when the form does not say", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    await post(audioForm());
    expect(savedAt()).toBeUndefined();
  });

  it("spends the judged read of the day the recording was spoken", async () => {
    coachedFixture();
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "user-1", anonymous: false });
    const yesterday = Date.now() - 24 * 3_600_000;
    // Yesterday's read is already spent; today's has not been granted yet.
    vi.mocked(readMeterState).mockResolvedValue({
      balance: 0,
      accruedOn: dateKey(new Date(yesterday)),
      usedAt: new Date(yesterday).toISOString(),
    });
    const body = await (await post(sentLater(yesterday))).json();
    expect(coachRep).not.toHaveBeenCalled();
    expect(body.judged).toMatchObject({ ran: false, capped: true });
  });
});

/*
 * A lost response (the phone switched networks while the server wrote
 * the row) or a second tab resends the same recording. The outbox id
 * travels as clientId, and a resend gets the stored recording back
 * instead of a second row, double XP and a spent judged read.
 */
describe("a recording sent twice", () => {
  function keyed(id = "1792-f1-abcd1234"): FormData {
    const form = audioForm();
    form.append("clientId", id);
    return form;
  }

  it("answers a resend with the recording already stored, before the limiter and Whisper", async () => {
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "user-1", anonymous: false });
    vi.mocked(findRepByClientId).mockResolvedValue("rep-1");
    vi.mocked(consumeRateLimit).mockClear();
    const res = await post(keyed());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ repId: "rep-1", duplicate: true });
    expect(findRepByClientId).toHaveBeenCalledWith("user-1", "1792-f1-abcd1234");
    expect(consumeRateLimit).not.toHaveBeenCalled();
    expect(transcribe).not.toHaveBeenCalled();
    expect(saveRep).not.toHaveBeenCalled();
  });

  it("stores the key with a first send", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "user-1", anonymous: false });
    await post(keyed());
    expect(vi.mocked(saveRep).mock.calls[0][0]).toMatchObject({ clientId: "1792-f1-abcd1234" });
  });

  it("answers the stored recording when two sends race past the lookup", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "user-1", anonymous: false });
    vi.mocked(saveRep).mockResolvedValue({ id: "rep-1", audioPath: null, duplicate: true });
    expect(await (await post(keyed())).json()).toEqual({ repId: "rep-1", duplicate: true });
  });

  it("ignores a key that is not an outbox id", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "user-1", anonymous: false });
    await post(keyed("x".repeat(300)));
    expect(findRepByClientId).not.toHaveBeenCalled();
    expect(vi.mocked(saveRep).mock.calls[0][0]).toMatchObject({ clientId: null });
  });
});

/*
 * A brand-new visitor has three uploads an hour. Each retry of one
 * recording that Whisper never answered used to spend one of them, so a
 * single take during a Whisper hiccup ended at "the floor reopens in
 * about 60 minutes". A slot spent on our outage is given back.
 */
describe("the rate-limit slot of a failed transcription", () => {
  beforeEach(() => {
    vi.mocked(consumeRateLimit).mockClear();
    vi.mocked(refundRateLimit).mockClear();
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "anon-1", anonymous: true });
  });

  it("is given back when Whisper is down, busy or unreachable", async () => {
    for (const message of [
      "Whisper API 500: boom",
      "Whisper API 503: overloaded",
      "Whisper API 429: rate limited",
      "fetch failed",
      "OPENAI_API_KEY is not set",
    ]) {
      vi.mocked(refundRateLimit).mockClear();
      vi.mocked(transcribe).mockRejectedValue(new Error(message));
      await post(audioForm());
      expect(refundRateLimit, message).toHaveBeenCalledWith("u:anon-1");
    }
    expect(vi.mocked(consumeRateLimit).mock.calls[0][0]).toBe("u:anon-1");
  });

  it("is kept when the file itself is refused, so junk cannot loop for free", async () => {
    for (const code of [400, 413, 415]) {
      vi.mocked(refundRateLimit).mockClear();
      vi.mocked(transcribe).mockRejectedValue(new Error(`Whisper API ${code}: Invalid file format`));
      await post(audioForm());
      expect(refundRateLimit, String(code)).not.toHaveBeenCalled();
    }
  });

  it("is given back when Whisper refuses our key, our access or our model", async () => {
    for (const code of [401, 403, 404, 408]) {
      vi.mocked(refundRateLimit).mockClear();
      vi.mocked(transcribe).mockRejectedValue(new Error(`Whisper API ${code}: nope`));
      await post(audioForm());
      expect(refundRateLimit, String(code)).toHaveBeenCalledWith("u:anon-1");
    }
  });

  it("is kept when the recording is saved", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(saveRep).mockResolvedValue({ id: "rep-1" } as never);
    await post(audioForm());
    expect(refundRateLimit).not.toHaveBeenCalled();
  });

  /* Only a saved recording keeps its slot (#409). */
  it("is given back when nothing was saved", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(saveRep).mockResolvedValue(null);
    await post(audioForm());
    // A guest's own slot and its address's (#416), each once.
    expect(refundRateLimit).toHaveBeenCalledTimes(2);
    expect(refundRateLimit).toHaveBeenCalledWith("u:anon-1");
    expect(vi.mocked(refundRateLimit).mock.calls.some(([s]) => /^guest:ip:/.test(s))).toBe(true);
  });

  /* Security audit, 11 Nov: Whisper was paid for, so a slot comes back
     only while the subject's paid give-backs last. */
  it("stays spent once the hour's paid give-backs are used up", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(saveRep).mockResolvedValue(null);
    vi.mocked(consumeRateLimit).mockImplementation(async (subject: string) =>
      subject.startsWith("refund:")
        ? { allowed: false, window: "hour", retryAfterS: 600 }
        : { allowed: true, window: null, retryAfterS: 0 }
    );
    await post(audioForm());
    expect(consumeRateLimit).toHaveBeenCalledWith("refund:u:anon-1", "refund");
    expect(refundRateLimit).not.toHaveBeenCalled();
    vi.mocked(consumeRateLimit).mockImplementation(async () => ({ allowed: true, window: null, retryAfterS: 0 }));
  });

  it("is given back when the recording was already saved by an earlier send", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(saveRep).mockResolvedValue({ id: "rep-1", duplicate: true } as never);
    await post(audioForm());
    expect(refundRateLimit).toHaveBeenCalledTimes(2);
    expect(refundRateLimit).toHaveBeenCalledWith("u:anon-1");
  });
});

describe("a token that does not resolve", () => {
  function withToken(): Promise<Response> {
    const req = new Request("http://test.local/api/analyze", {
      method: "POST",
      body: audioForm(),
      headers: { Authorization: "Bearer stale" },
    });
    return POST(req as unknown as NextRequest);
  }

  beforeEach(() => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(consumeRateLimit).mockClear();
  });

  it("answers 401 for a lapsed sign-in and stores nothing without its owner", async () => {
    vi.mocked(resolveAuthHeader).mockResolvedValueOnce({ kind: "rejected" });
    const res = await withToken();
    expect(res.status).toBe(401);
    expect((await res.json()).authExpired).toBe(true);
    expect(saveRep).not.toHaveBeenCalled();
    expect(consumeRateLimit).not.toHaveBeenCalled();
    expect(transcribe).not.toHaveBeenCalled();
  });

  it("answers 503 when sign-in can't be checked, so the upload is retried", async () => {
    vi.mocked(resolveAuthHeader).mockResolvedValueOnce({ kind: "unavailable" });
    const res = await withToken();
    expect(res.status).toBe(503);
    expect(saveRep).not.toHaveBeenCalled();
  });

  /* Scored and answered, as anonymous-first promises; stored for nobody
     is stored by nobody (security audit, 11 Nov). */
  it("still scores a sessionless upload, and keeps neither its voice nor its words", async () => {
    vi.mocked(resolveAuthHeader).mockResolvedValueOnce({ kind: "none" });
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(refundRateLimit).mockClear();
    const res = await post(audioForm());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.repId).toBeNull();
    expect(body.transcript).toBe(FIXTURE.text);
    expect(saveRep).not.toHaveBeenCalled();
    // Nothing will ever be stored to keep the slot, so it stays spent.
    expect(refundRateLimit).not.toHaveBeenCalled();
  });
});

/*
 * The games plan, items 3 and 10: a game round is measured on the server
 * and stored, and the XP shown is the XP paid, on any plan. A game's
 * staged mods come as entitled (#194); Interruption only when Demos
 * actually cut in; the level multiplies it, capped at 3.
 */
describe("a game round", () => {
  /* Forty different words to 0:19.9, Demos at 0:20, 1.1s held, forty more to 0:39.08. */
  const said = (from: number, n: number, tag: string) =>
    Array.from({ length: n }, (_, i) => ({
      word: ` ${tag}${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))}`,
      start: Math.round((from + i * 0.45) * 100) / 100,
      end: Math.round((from + i * 0.45 + 0.43) * 100) / 100,
    }));
  const QA_WORDS = [...said(1.92, 40, "x"), ...said(21.1, 40, "y")];
  const QA_FIXTURE = {
    text: QA_WORDS.map((w) => w.word).join(""),
    durationS: 40,
    words: QA_WORDS,
    segments: [],
    raw: {},
  };

  function gameForm(lessonId: string, round?: unknown, mods?: string): FormData {
    const form = audioForm();
    form.append("lessonId", lessonId);
    if (round !== undefined) form.append("round", JSON.stringify(round));
    if (mods) form.append("mods", mods);
    return form;
  }

  beforeEach(() => {
    vi.mocked(transcribe).mockResolvedValue(QA_FIXTURE);
    vi.mocked(coachRep).mockResolvedValue(null);
    vi.mocked(isPremium).mockResolvedValue(false);
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "user-1", anonymous: false });
  });

  it("pays a free account ×2 for Q&A when Demos cut in, and stores the round", async () => {
    const body = await (
      await post(gameForm("game:qa:qa3", { game: "qa", level: 1, cutIns: [{ at: 20, line: "Says who?" }], stoppedBy: "you" }))
    ).json();
    expect(body.mods).toEqual(["interrupt"]);
    expect(body.xpMultiplier).toBe(2);
    expect(body.round).toMatchObject({
      game: "qa",
      level: 1,
      stoppedBy: "you",
      cutIns: [{ at: 20, line: "Says who?", verdict: "held", gap: 1.1 }],
      counted: true,
    });
    const saved = vi.mocked(saveRep).mock.calls[0][0];
    expect(saved).toMatchObject({ mods: ["interrupt"], xpMultiplier: 2, lessonId: "game:qa:qa3" });
    expect(saved.round).toEqual(body.round);
  });

  it("pays ×1 when he never cut in, and stores the round as missed", async () => {
    const body = await (
      await post(gameForm("game:qa:qa3", { game: "qa", level: 1, cutIns: [], stoppedBy: "you" }))
    ).json();
    expect(body.mods).toEqual([]);
    expect(body.xpMultiplier).toBe(1);
    expect(body.round.cutIns[0].verdict).toBe("missed");
    expect(body.round.counted).toBe(false);
    expect(vi.mocked(saveRep).mock.calls[0][0]).toMatchObject({ mods: [], xpMultiplier: 1 });
  });

  it("pays ×1 and measures nothing when the phone sent no round", async () => {
    const body = await (await post(gameForm("game:qa:qa3"))).json();
    expect(body.xpMultiplier).toBe(1);
    expect(body.mods).toEqual([]);
    expect(body.round).toBeNull();
    expect(vi.mocked(saveRep).mock.calls[0][0].round).toBeNull();
  });

  it("pays no Interruption for a cut-in the take could not have heard", async () => {
    for (const at of [0.5, 39.6, 90]) {
      vi.mocked(saveRep).mockClear();
      const body = await (
        await post(gameForm("game:qa:qa3", { level: 1, cutIns: [{ at, line: "So what?" }] }))
      ).json();
      expect(body.xpMultiplier, String(at)).toBe(1);
    }
  });

  it("multiplies by the level, and files a forged level where its cut-in says", async () => {
    const level2 = await (
      await post(gameForm("game:qa:qa3", { level: 2, cutIns: [{ at: 8, line: "So what?" }] }))
    ).json();
    expect(level2.round.level).toBe(2);
    expect(level2.xpMultiplier).toBe(2.5);

    const forged = await (
      await post(gameForm("game:qa:qa3", { level: 3, cutIns: [{ at: 25, line: "So what?" }] }))
    ).json();
    expect(forged.round.level).toBe(1);
    expect(forged.xpMultiplier).toBe(2);
  });

  /** A moment in the last day or two (UTC) when `game` is the free one. */
  const freeDayOf = (game: string): number => {
    const now = Date.now() - 60_000;
    return gameOfTheDay(new Date(now).toISOString().slice(0, 10)) === game ? now : now - 86_400_000;
  };
  const onDay = (form: FormData, at: number) => {
    form.append("recordedAt", String(at));
    form.append("tzOffset", "0");
    return form;
  };
  const rushRound = { game: "rush", level: 1, cutIns: [], stoppedBy: "you" };

  it("pays Speed rush's tight clock to a free account on its free day, at its level", async () => {
    const body = await (await post(onDay(gameForm("game:rush:ru2", rushRound), freeDayOf("rush")))).json();
    expect(body.mods).toEqual(["tight"]);
    expect(body.xpMultiplier).toBe(1.5);
    expect(body.round).toMatchObject({ game: "rush", level: 1, cap: 45, lastWord: 39.08, landed: true });
    // Counted on the speaker's own day, for this game.
    const [user, game, from, to] = vi.mocked(gameRoundsBetween).mock.calls[0];
    expect([user, game]).toEqual(["user-1", "rush"]);
    expect(to.getTime() - from.getTime()).toBe(86_400_000);
  });

  it("measures and pays no Premium round a free account was not given (games review, finding 3)", async () => {
    // Speed rush on Interview's free day, forged at level 3.
    const notToday = freeDayOf("interview");
    const forged = await (
      await post(onDay(gameForm("game:rush:ru1", { ...rushRound, level: 3 }), notToday))
    ).json();
    expect(forged.round).toBeNull();
    expect(forged.mods).toEqual([]);
    expect(forged.xpMultiplier).toBe(1);
    expect(vi.mocked(saveRep).mock.calls[0][0]).toMatchObject({ round: null, mods: [], xpMultiplier: 1 });

    // A second round on its free day: the first is already stored.
    vi.mocked(saveRep).mockClear();
    vi.mocked(gameRoundsBetween).mockResolvedValue(1);
    const second = await (await post(onDay(gameForm("game:rush:ru2", rushRound), freeDayOf("rush")))).json();
    expect(second.round).toBeNull();
    expect(second.xpMultiplier).toBe(1);
  });

  it("opens every Premium round on Premium, and on a plan read that failed", async () => {
    const notToday = freeDayOf("interview");
    vi.mocked(isPremium).mockResolvedValue(true);
    const paid = await (await post(onDay(gameForm("game:rush:ru1", rushRound), notToday))).json();
    expect(paid.round).toMatchObject({ game: "rush", level: 1 });
    expect(paid.xpMultiplier).toBe(1.5);
    expect(gameRoundsBetween).not.toHaveBeenCalled();

    vi.mocked(isPremium).mockRejectedValue(new Error("down"));
    const unknown = await (await post(onDay(gameForm("game:rush:ru1", rushRound), notToday))).json();
    expect(unknown.round).toMatchObject({ game: "rush" });
  });

  it("keeps the player's extras on their plan", async () => {
    const round = { level: 1, cutIns: [{ at: 20, line: "So what?" }] };
    const free = await (await post(gameForm("game:qa:qa3", round, "crowd"))).json();
    expect(free.mods).toEqual(["interrupt"]);
    expect(free.xpMultiplier).toBe(2);

    vi.mocked(isPremium).mockResolvedValue(true);
    const paid = await (await post(gameForm("game:qa:qa3", round, "crowd"))).json();
    expect(paid.mods).toEqual(["interrupt", "crowd"]);
    expect(paid.xpMultiplier).toBe(3);
  });

  it("measures no round on a take that is not a game", async () => {
    const body = await (
      await post(gameForm("topic:t1", { game: "qa", level: 1, cutIns: [{ at: 20, line: "So what?" }] }))
    ).json();
    expect(body.round).toBeNull();
    expect(body.mods).toEqual([]);
    expect(body.xpMultiplier).toBe(1);
  });
});

/*
 * The pause score and the envelope (DECISIONS #422, #121). The take
 * judges its pauses once and stores, shows and scores those verdicts: a
 * gap the stored pause list calls filled never scores as a landing.
 *
 * Since #476 a new take's trace fills no pause (`MIC_FILLS_PAUSE`): a
 * pause is filled by an um, uh or erm beside it, and a gap the trace
 * calls voiced keeps the verdict its words give. The envelope cases
 * below (heard, unheard, refitted, unmarked, the stars) judge with the
 * trace switched back on (`traceOn`), so the gate in front of it and the
 * Index's read of the verdicts it stores stay proved for the day it
 * comes back: an um's filled pause scores the same from the words alone,
 * so only a heard one can tell the two apart here.
 */
describe("the Index scores the pauses the take stores", () => {
  const SENTENCES = [
    "The first thing I learned about speaking is that silence works.",
    "Most people rush because they think a gap means they have lost.",
    "When I slow down the room actually leans in toward me.",
    "My manager noticed it during the quarterly review last month.",
    "She said the update finally sounded like a decision.",
    "That changed how I prepare for every single meeting now.",
  ];
  /**
   * Six sentences, a 1.3s held pause after each of the first five, and an
   * "um," said straight after the held pauses named in `ums`.
   */
  function takeWith(ums: number[]) {
    const words: { word: string; start: number; end: number }[] = [];
    const said: string[] = [];
    const gaps: [number, number][] = [];
    let t = 0.5;
    SENTENCES.forEach((s, k) => {
      const spoken = ums.includes(k - 1) ? ["um,", ...s.split(" ")] : s.split(" ");
      for (const raw of spoken) {
        words.push({ word: words.length === 0 ? raw : ` ${raw}`, start: +t.toFixed(2), end: +(t + 0.3).toFixed(2) });
        said.push(raw);
        t += 0.42;
      }
      if (k < SENTENCES.length - 1) {
        gaps.push([t - 0.12, t - 0.12 + 1.3]);
        t += 1.3;
      }
    });
    const durationS = Math.ceil(t + 0.5);
    return { text: said.join(" "), durationS, words, segments: [], raw: {}, gaps };
  }
  const TAKE = takeWith([]);

  /** What the mic heard at t: speech, room tone in a gap, a swallowed "um" mid-gap in a voiced one. */
  function heard(t: number, voiced: number[]): number {
    for (const [k, [a, b]] of TAKE.gaps.entries()) {
      if (t >= a && t < b) return voiced.includes(k) && Math.abs(t - (a + b) / 2) < 0.3 ? 0.3 : 0.03;
    }
    return 0.5;
  }
  /** The phone's envelope, on the take's clock, with these gaps voiced and these never heard. */
  function clockEnvelope(voiced: number[], unheard: number[] = []): Envelope {
    const levels: number[] = [];
    for (let i = 0; i < TAKE.durationS * ENVELOPE_RATE; i++) {
      const t = i / ENVELOPE_RATE;
      const gap = TAKE.gaps.findIndex(([a, b]) => t >= a && t < b);
      levels.push(unheard.includes(gap) ? NaN : heard(t, voiced));
    }
    return { levels, rate: ENVELOPE_RATE, clock: true };
  }

  const dim = { score: 60, citedMoment: '"the first thing"', improve: "Open with the claim." };
  const TIER2 = { structure: dim, credibility: dim, engagement: dim, confidence: dim };

  async function send(envelope: Envelope | null, take: ReturnType<typeof takeWith> = TAKE) {
    vi.mocked(saveRep).mockClear();
    vi.mocked(transcribe).mockResolvedValue(take);
    vi.mocked(coachRep).mockResolvedValue({
      focus: "Hold the gap.",
      strength: "Five held pauses.",
      supply: { original: "um", upgrade: "(pause)", note: "Silence reads as thought." },
      coachLine: "Five pauses held.",
      dimensions: TIER2,
    });
    const form = audioForm();
    if (envelope) form.append("envelope", serializeEnvelope(envelope));
    const body = await (await post(form)).json();
    const saved = vi.mocked(saveRep).mock.calls[0][0] as unknown as {
      metrics: { pauses: JudgedPause[]; durationS: number; stars: number };
      tier1: Tier1Scores;
      ethosIndex: number | null;
    };
    return { body, saved };
  }

  /** Every stored number agrees with the stored pause list. */
  function consistent({ body, saved }: Awaited<ReturnType<typeof send>>) {
    const report = reportJudged(saved.metrics.pauses, saved.metrics.durationS);
    expect(saved.tier1.pause).toBe(report.score);
    expect(saved.ethosIndex).toBe(
      ethosIndex(saved.tier1, { structure: 60, credibility: 60, engagement: 60, confidence: 60 })
    );
    expect(body.tier1).toEqual(saved.tier1);
    expect(body.ethosIndex).toBe(saved.ethosIndex);
    expect(body.metrics.pauses).toEqual(saved.metrics.pauses);
    expect(body.pauseHeadline).toBe(report.headline);
    return report;
  }

  /* Migration 0044: forty eight numbers of it, so the groove a recording cuts is the
     person's own voice. What the phone sent is still kept nowhere, and nothing about
     the score reads them. */
  it("keeps how loud it was with the recording, as forty eight numbers, and never the envelope it came from", async () => {
    const { saved, body } = await send(clockEnvelope([], []));
    const row = saved as unknown as Record<string, unknown> & { voice: number[] | null };
    expect(row.voice).toHaveLength(48);
    for (const n of row.voice!) expect(Number.isInteger(n) && n >= 0 && n <= 100).toBe(true);
    /* talking is tall, and there is somewhere in it they were quiet */
    expect(Math.max(...row.voice!)).toBeGreaterThan(90);
    expect(Math.min(...row.voice!)).toBeLessThan(20);
    expect(JSON.stringify(saved)).not.toMatch(/"levels"|"envelope"/);
    const bare = await send(null);
    expect((bare.saved as unknown as { voice: unknown }).voice).toBeNull();
    expect(bare.body.ethosIndex).toBe(body.ethosIndex);
    expect(bare.body.tier1).toEqual(body.tier1);
  });

  /** The take scored from its words alone, as before #422 and without an envelope. */
  const WORDS_ONLY = (() => {
    const m = computeMetrics(TAKE.words, TAKE.durationS, []);
    return pauseScore(m.pauses, m.durationS, TAKE.words, m.fillers);
  })();

  /** For this test, the route judges as if `MIC_FILLS_PAUSE` were switched back on. */
  function traceOn() {
    trace.micFills = true;
    onTestFinished(() => {
      trace.micFills = undefined;
    });
  }

  it("stores an Index that scores the two pauses it calls filled as filled", async () => {
    // An "um," straight after gaps 1 and 3.
    const sent = await send(null, takeWith([1, 3]));
    const report = consistent(sent);
    expect(report.filled).toBe(2);
    const held = sent.saved.metrics.pauses.filter((p) => p.verdict !== "beat");
    expect(held.map((p) => p.verdict)).toEqual(["landing", "filled", "landing", "filled", "landing"]);
    expect(held.filter((p) => p.verdict === "filled").map((p) => p.note)).toEqual([
      expect.stringContaining("filler leaning on it"),
      expect.stringContaining("filler leaning on it"),
    ]);
    expect(sent.body.pauseHeadline).toBe("2 pauses had an um next to them. Let the pause replace the um.");
    // Below the same take said clean, where both gaps land.
    expect(sent.saved.tier1.pause).toBeLessThan(WORDS_ONLY);
  });

  it("judges a new take's voiced gaps on their words: the trace fills no pause (#476)", async () => {
    // The phone heard a sound mid-gap in gaps 1 and 3, with no um beside either.
    const voiced = await send(clockEnvelope([1, 3]));
    const report = consistent(voiced);
    expect(report.filled).toBe(0);
    expect(voiced.saved.metrics.pauses.some((p) => p.note.includes("The mic heard it"))).toBe(false);
    const none = await send(null);
    expect(voiced.saved.metrics.pauses).toEqual(none.saved.metrics.pauses);
    expect(voiced.saved.tier1).toEqual(none.saved.tier1);
    expect(voiced.saved.ethosIndex).toBe(none.saved.ethosIndex);
    expect(voiced.saved.tier1.pause).toBe(WORDS_ONLY);
  });

  it("with the trace switched back on, stores the gaps it heard as filled and scores them so", async () => {
    traceOn();
    const sent = await send(clockEnvelope([1, 3]));
    const report = consistent(sent);
    expect(report.filled).toBe(2);
    expect(sent.saved.metrics.pauses.filter((p) => p.verdict === "filled").map((p) => p.note)).toEqual([
      expect.stringContaining("The mic heard it"),
      expect.stringContaining("The mic heard it"),
    ]);
    expect(sent.body.pauseHeadline).toBe("2 pauses had a sound in them. Keep each pause silent.");
    // Below the words' own score, which read both gaps as landings.
    expect(sent.saved.tier1.pause).toBeLessThan(WORDS_ONLY);
  });

  it("scores a take with no voiced gap exactly as before", async () => {
    const clean = await send(clockEnvelope([]));
    consistent(clean);
    const none = await send(null);
    consistent(none);
    expect(none.saved.tier1.pause).toBe(WORDS_ONLY);
    expect(clean.saved.tier1).toEqual(none.saved.tier1);
    expect(clean.saved.ethosIndex).toBe(none.saved.ethosIndex);
    expect(clean.saved.metrics.pauses).toEqual(none.saved.metrics.pauses);
  });

  it("gives a gap the phone never heard the verdict its words give", async () => {
    traceOn();
    // Gaps 1 and 3 had a sound in them, but the page had no frames then.
    const unheard = await send(clockEnvelope([1, 3], [1, 3]));
    const report = consistent(unheard);
    expect(report.filled).toBe(0);
    expect(unheard.saved.tier1.pause).toBe(WORDS_ONLY);
  });

  it("judges no pause on a refitted envelope, an outbox replay from before the review", async () => {
    traceOn();
    // About 17 samples a second under a label of 20, no clock mark.
    const truth = clockEnvelope([1, 3]);
    const levels: number[] = [];
    for (let t = 0; t < TAKE.durationS; t += 1 / 17) levels.push(heard(t, [1, 3]));
    expect(levels.length).toBeLessThan(truth.levels.length * 0.95);
    const replay = await send({ levels, rate: ENVELOPE_RATE });
    const report = consistent(replay);
    expect(report.filled).toBe(0);
    expect(replay.saved.tier1.pause).toBe(WORDS_ONLY);
  });

  it("judges no pause on an unmarked envelope inside the 5% tolerance, so it scores as no envelope", async () => {
    traceOn();
    // 19.2 samples a second under a label of 20, no clock mark: what an
    // older phone's frame-gated sampler sends, and not refitted. Read as
    // sent, the late gaps are judged on the next sentence's speech.
    const levels: number[] = [];
    for (let t = 0; t < TAKE.durationS; t += 1 / 19.2) levels.push(heard(t, []));
    expect(levels.length).toBeGreaterThanOrEqual(TAKE.durationS * ENVELOPE_RATE * 0.95);
    const unmarked = await send({ levels, rate: ENVELOPE_RATE });
    const report = consistent(unmarked);
    expect(report.filled).toBe(0);
    const none = await send(null);
    expect(unmarked.saved.tier1.pause).toBe(none.saved.tier1.pause);
    expect(unmarked.saved.tier1.pause).toBe(WORDS_ONLY);
    expect(unmarked.saved.ethosIndex).toBe(none.saved.ethosIndex);
    expect(unmarked.saved.metrics.pauses).toEqual(none.saved.metrics.pauses);
  });

  it("moves no star and no other dimension", async () => {
    traceOn();
    const none = await send(null);
    const filled = await send(clockEnvelope([0, 1, 3]));
    expect(filled.saved.tier1.pause).toBeLessThan(none.saved.tier1.pause);
    expect(filled.saved.metrics.stars).toBe(none.saved.metrics.stars);
    expect({ ...filled.saved.tier1, pause: 0 }).toEqual({ ...none.saved.tier1, pause: 0 });
  });
});

/*
 * #472: the wait after Stop. The recorder asks for the answer in parts;
 * the route writes each stage as it reaches it and its own answer last,
 * and starts what does not wait on the words beside Whisper.
 */
function postInParts(form: FormData): Promise<Response> {
  const req = new Request("http://test.local/api/analyze", {
    method: "POST",
    body: form,
    headers: { Accept: "application/x-ndjson, application/json" },
  });
  return POST(req as unknown as NextRequest);
}

async function linesOf(res: Response): Promise<AnalyzeLine[]> {
  return (await res.text())
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as AnalyzeLine);
}

/** A promise held open until the test lets it go. */
function held<T>() {
  let release!: (v: T) => void;
  const promise = new Promise<T>((ok) => {
    release = ok;
  });
  return { promise, release };
}

const tick = () => new Promise((r) => setTimeout(r, 0));
type Measured = Extract<AnalyzeLine, { stage: "measured" }>;
type Done = Extract<AnalyzeLine, { stage: "done" }>;

describe("the answer in parts (#472)", () => {
  it("writes each stage in the order it is reached, then the very answer it sends whole", async () => {
    coachedFixture();
    const whole = await (await post(audioForm())).json();
    coachedFixture();
    const res = await postInParts(audioForm());
    expect(res.headers.get("content-type")).toContain("application/x-ndjson");
    expect(res.headers.get("cache-control")).toContain("no-transform");
    const lines = await linesOf(res);
    expect(lines.map((l) => l.stage)).toEqual(["received", "transcribing", "measured", "saving", "done"]);
    const done = lines.at(-1) as Done;
    expect(done.status).toBe(200);
    expect(done.body).toEqual(whole);
  });

  it("answers one JSON body to a caller that did not ask", async () => {
    coachedFixture();
    const res = await post(audioForm());
    expect(res.headers.get("content-type")).toContain("application/json");
    expect((await res.json()).metrics.fillerCount).toBe(1);
  });

  it("shows the words and their counts before Demos has read them, and no score", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    const read = held<Awaited<ReturnType<typeof coachRep>>>();
    vi.mocked(coachRep).mockReturnValue(read.promise);
    const res = await postInParts(audioForm());
    const reader = res.body!.getReader();
    const dec = new TextDecoder();
    let text = "";
    while (!text.includes('"measured"')) {
      const { value, done } = await reader.read();
      if (done) break;
      text += dec.decode(value, { stream: true });
    }
    expect(coachRep).toHaveBeenCalledTimes(1);
    const measured = text
      .split("\n")
      .filter(Boolean)
      .map((l) => JSON.parse(l) as AnalyzeLine)
      .find((l): l is Measured => l.stage === "measured");
    expect(measured).toBeDefined();
    expect(measured!.early).toMatchObject({ transcript: WORDS, fillerCount: 1, wpm: 27, scorable: true, reads: true });
    expect(measured!.early.fillers[0].word).toBe("um");
    expect(measured!.early.words).toHaveLength(FIXTURE.words.length);
    expect(text).not.toContain("ethosIndex");
    expect(text).not.toContain('"done"');
    read.release(null);
    let rest = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      rest += dec.decode(value, { stream: true });
    }
    expect(rest).toContain('"done"');
  });

  it("ends a read that failed in the same answer as before: the numbers, no coach, no Index", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(coachRep).mockRejectedValue(new Error("api down"));
    const lines = await linesOf(await postInParts(audioForm()));
    expect(lines.map((l) => l.stage)).toEqual(["received", "transcribing", "measured", "saving", "done"]);
    const done = lines.at(-1) as Done;
    const body = done.body as { coach: unknown; ethosIndex: unknown; metrics: { fillerCount: number } };
    expect(done.status).toBe(200);
    expect(body.coach).toBeNull();
    expect(body.ethosIndex).toBeNull();
    expect(body.metrics.fillerCount).toBe(1);
  });

  it("carries a failed transcription's own status, with no words before it", async () => {
    vi.mocked(transcribe).mockRejectedValue(new Error("Whisper API 500: boom"));
    const lines = await linesOf(await postInParts(audioForm()));
    expect(lines.map((l) => l.stage)).toEqual(["received", "transcribing", "done"]);
    expect((lines.at(-1) as Done).status).toBe(502);
  });

  it("turns a full hour away before Whisper, as its own 429", async () => {
    vi.mocked(consumeRateLimit).mockResolvedValueOnce({ allowed: false, window: "hour", retryAfterS: 60 } as never);
    const lines = await linesOf(await postInParts(audioForm()));
    expect(lines.map((l) => l.stage)).toEqual(["received", "done"]);
    expect(lines.at(-1)).toMatchObject({ status: 429, body: { rateLimited: true } });
    expect(transcribe).not.toHaveBeenCalled();
  });

  it("says Demos will not read a take with nothing in it, and never calls him", async () => {
    vi.mocked(transcribe).mockResolvedValue(EMPTY_FIXTURE);
    const lines = await linesOf(await postInParts(audioForm()));
    const measured = lines.find((l): l is Measured => l.stage === "measured")!;
    expect(measured.early).toMatchObject({ scorable: false, reads: false });
    expect(coachRep).not.toHaveBeenCalled();
  });

  it("says Demos will not read a take once the day's read is spent", async () => {
    coachedFixture();
    vi.mocked(readMeterState).mockResolvedValue({ balance: 0, accruedOn: "2999-01-01", usedAt: null });
    const lines = await linesOf(await postInParts(audioForm()));
    const measured = lines.find((l): l is Measured => l.stage === "measured")!;
    const body = (lines.at(-1) as Done).body as { judged: { capped: boolean } };
    expect(body.judged.capped).toBe(true);
    expect(measured.early.reads).toBe(false);
    expect(coachRep).not.toHaveBeenCalled();
  });

  it("ends a crash part way as a 500 the phone sends again, and gives the slot back", async () => {
    vi.mocked(transcribe).mockResolvedValue({ ...FIXTURE, words: null as never });
    vi.mocked(refundRateLimit).mockClear();
    const lines = await linesOf(await postInParts(audioForm()));
    expect(lines.at(-1)).toMatchObject({ stage: "done", status: 500 });
    expect(refundRateLimit).toHaveBeenCalledWith("u:u-0");
  });
});

describe("what does not wait on the words starts beside Whisper (#472)", () => {
  it("reads the plan, the meter and the delta, and sends the audio to the bucket, while Whisper works", async () => {
    coachedFixture();
    const words = held<typeof FIXTURE>();
    vi.mocked(transcribe).mockReturnValue(words.promise);
    vi.mocked(isPremium).mockClear();
    vi.mocked(readMeterState).mockClear();
    vi.mocked(previousEthosIndex).mockClear();
    vi.mocked(previousPresence).mockClear();
    const answer = post(audioForm());
    await vi.waitFor(() => expect(transcribe).toHaveBeenCalledTimes(1));
    expect(isPremium).toHaveBeenCalledTimes(1);
    expect(readMeterState).toHaveBeenCalledTimes(1);
    expect(previousEthosIndex).toHaveBeenCalledTimes(1);
    expect(previousPresence).toHaveBeenCalledTimes(1);
    expect(uploadRepAudio).toHaveBeenCalledTimes(1);
    expect(coachRep).not.toHaveBeenCalled();
    words.release(FIXTURE);
    expect((await answer).status).toBe(200);
  });

  it("stores the take with the audio already in the bucket, and leaves it there", async () => {
    coachedFixture();
    vi.mocked(uploadRepAudio).mockResolvedValue("reps/early.webm");
    vi.mocked(saveRep).mockResolvedValueOnce({ id: "rep-1", audioPath: "reps/early.webm" });
    const body = await (await post(audioForm())).json();
    expect(body.repId).toBe("rep-1");
    expect(vi.mocked(saveRep).mock.lastCall?.[0].audioPath).toBe("reps/early.webm");
    expect(removeRepAudio).not.toHaveBeenCalled();
  });

  it("takes the audio back out of the bucket when nothing is stored", async () => {
    vi.mocked(uploadRepAudio).mockResolvedValue("reps/early.webm");
    // Whisper down.
    vi.mocked(transcribe).mockRejectedValueOnce(new Error("Whisper API 500: boom"));
    await post(audioForm());
    expect(removeRepAudio).toHaveBeenLastCalledWith("reps/early.webm");
    // The mic barely heard it.
    vi.mocked(removeRepAudio).mockClear();
    vi.mocked(transcribe).mockResolvedValueOnce({ ...FIXTURE, durationS: 1, words: FIXTURE.words.slice(0, 1) });
    expect((await post(audioForm())).status).toBe(422);
    expect(removeRepAudio).toHaveBeenLastCalledWith("reps/early.webm");
    // The row would not go in.
    vi.mocked(removeRepAudio).mockClear();
    coachedFixture();
    vi.mocked(saveRep).mockResolvedValueOnce(null);
    await post(audioForm());
    expect(removeRepAudio).toHaveBeenLastCalledWith("reps/early.webm");
  });

  it("leaves the audio to the save once the save has it: a lost race, or a save that threw", async () => {
    coachedFixture();
    vi.mocked(uploadRepAudio).mockResolvedValue("reps/early.webm");
    vi.mocked(saveRep).mockResolvedValueOnce({ id: "rep-first", audioPath: null, duplicate: true });
    expect(await (await post(audioForm())).json()).toEqual({ repId: "rep-first", duplicate: true });
    vi.mocked(saveRep).mockRejectedValueOnce(new Error("network"));
    await post(audioForm());
    expect(removeRepAudio).not.toHaveBeenCalled();
  });

  it("never puts a sessionless take's audio anywhere", async () => {
    coachedFixture();
    vi.mocked(getUserFromAuthHeader).mockResolvedValue(null);
    await post(audioForm());
    expect(uploadRepAudio).not.toHaveBeenCalled();
  });

  it("claims the read before Demos reads, and Demos waits for the claim (#514 review)", async () => {
    coachedFixture();
    const claim = held<"swapped">();
    vi.mocked(swapMeterState).mockReturnValueOnce(claim.promise);
    const answer = post(audioForm());
    await vi.waitFor(() => expect(swapMeterState).toHaveBeenCalledTimes(1));
    await tick();
    expect(coachRep).not.toHaveBeenCalled();
    claim.release("swapped");
    expect((await answer).status).toBe(200);
    expect(coachRep).toHaveBeenCalledTimes(1);
  });

  it("hands a read the coach failed to deliver back before the answer goes", async () => {
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(coachRep).mockRejectedValue(new Error("api down"));
    const back = held<"swapped">();
    vi.mocked(swapMeterState).mockResolvedValueOnce("swapped").mockReturnValueOnce(back.promise);
    let answered = false;
    const answer = post(audioForm()).then((r) => {
      answered = true;
      return r;
    });
    await vi.waitFor(() => expect(swapMeterState).toHaveBeenCalledTimes(2));
    await tick();
    expect(answered).toBe(false);
    back.release("swapped");
    expect((await answer).status).toBe(200);
  });
});

/*
 * #476, end to end: Whisper's reply as it really comes (words with no
 * punctuation, segments with it, "..." at a hesitation, a segment whose
 * text says "Twenty" where the words say "20"), through the route, to
 * what it stores. The pause list, the Pause score and the Index agree,
 * and the raw reply is stored whole, so a replay can read it again.
 */
describe("a take as Whisper returns it (#476)", () => {
  const take = whisperTake(SHAPED_TAKE);
  const dim = { score: 60, citedMoment: '"most of us rush"', improve: "Land the first point." };

  it("stores sentence ends from the segment text and scores them", async () => {
    vi.mocked(saveRep).mockClear();
    vi.mocked(transcribe).mockResolvedValue(take);
    vi.mocked(coachRep).mockResolvedValue({
      focus: "Hold the gap.",
      strength: "Six landed.",
      supply: { original: "um", upgrade: "(pause)", note: "Silence reads as thought." },
      coachLine: "Six pauses landed.",
      dimensions: { structure: dim, credibility: dim, engagement: dim, confidence: dim },
    });
    const body = await (await post(audioForm())).json();
    const saved = vi.mocked(saveRep).mock.calls[0][0] as unknown as {
      metrics: { pauses: JudgedPause[]; durationS: number };
      tier1: Tier1Scores;
      ethosIndex: number | null;
      whisperRaw: unknown;
    };
    const held = saved.metrics.pauses.filter((p) => p.kind !== "beat");
    expect(held.map((p) => `${p.kind}:${p.verdict}`)).toEqual([
      "pre:landing", // talk.
      "mid:hesitation", // say...
      "pre:landing", // losing. (mid-segment)
      "pre:landing", // left.
      "pre:landing", // thing. (the "Twenty" segment: its segment-start rule)
      "pre:landing", // them. (the um 1.1s on does not lean on it)
      "mid:filled", // um,
      "pre:landing", // lands. (the last fifth)
    ]);
    expect(saved.tier1.pause).toBe(73);
    expect(saved.tier1.pause).toBe(reportJudged(saved.metrics.pauses, saved.metrics.durationS).score);
    expect(saved.ethosIndex).toBe(
      ethosIndex(saved.tier1, { structure: 60, credibility: 60, engagement: 60, confidence: 60 })
    );
    expect(body.tier1).toEqual(saved.tier1);
    expect(body.metrics.pauses).toEqual(saved.metrics.pauses);
    expect(saved.whisperRaw).toEqual(take.raw);
  });

  /*
   * #491: the take says which rules scored it, on the row it stores and on
   * its answer, and the first one beside a take scored before #476 says
   * its jump is partly the rule's. The same reply stored under the old
   * rules had Pause 26; under #476 it scores 73, +71 on the Index from the
   * rule alone (1.5 Index points a Pause point).
   */
  it("stamps the pause rules on the save and the answer, and the first take's note traces the jump to the Pause scores", async () => {
    vi.mocked(saveRep).mockClear();
    vi.mocked(transcribe).mockResolvedValue(take);
    vi.mocked(coachRep).mockResolvedValue({
      focus: "Hold the gap.",
      strength: "Six landed.",
      supply: null,
      coachLine: "Six pauses landed.",
      dimensions: { structure: dim, credibility: dim, engagement: dim, confidence: dim },
    });
    const first = await (await post(audioForm())).json();
    expect(vi.mocked(saveRep).mock.calls[0][0].pauseRules).toBe(PAUSE_RULES);
    expect(first.pauseRules).toBe(PAUSE_RULES);
    /* and the ones that counted its restarts, so what the phone marks is what was counted (lib/restarts.ts) */
    expect(vi.mocked(saveRep).mock.calls[0][0].restartRules).toBe(RESTART_RULES);
    expect(first.restartRules).toBe(RESTART_RULES);

    /* The same reply as it was stored before #476: Pause 26, the rest alike. */
    const tier2 = { structure: 60, credibility: 60, engagement: 60, confidence: 60 };
    const storedTier1 = { ...first.tier1, pause: 26 };
    const storedIndex = ethosIndex(storedTier1, tier2) as number;
    expect(storedIndex).toBeTypeOf("number");
    vi.mocked(previousEthosIndex).mockResolvedValue(storedIndex);
    const body = await (await post(audioForm())).json();
    expect(body.previousIndex).toBe(storedIndex);
    expect(body.ethosIndex - storedIndex).toBe(71);
    const stored = { ethos_index: storedIndex, dimensions: { tier1: storedTier1, anchors: {}, tier2: null } };
    const note = rulesNote({
      now: { rules: body.pauseRules, index: body.ethosIndex, pause: body.tier1.pause },
      previousIndex: body.previousIndex,
      prior: [stored],
    });
    expect(note).toEqual({
      kind: "delta",
      text: "Part of this jump comes from new pause scoring: Pausing went 26 to 73.",
    });
    /* The second take under #476 compares with the first, stored with its mark: no note. */
    const firstStored = { ethos_index: body.ethosIndex, dimensions: { tier1: body.tier1, pauseRules: body.pauseRules } };
    expect(
      rulesNote({
        now: { rules: body.pauseRules, index: body.ethosIndex + 20, pause: 80 },
        previousIndex: body.ethosIndex,
        prior: [stored, firstStored],
      })
    ).toBeNull();
  });
});

/*
 * One line a take with each stage's time (#508): read in production
 * before the speed audit's fixes 15, 16 and 20 are chosen between.
 * Nothing personal: no transcript, no user id, no client id.
 */
describe("the stage log", () => {
  function stageLines(spy: { mock: { calls: unknown[][] } }) {
    return spy.mock.calls
      .map((c) => String(c[0]))
      .filter((l) => l.includes('"evt":"analyze.stages"'))
      .map((l) => JSON.parse(l) as Record<string, unknown>);
  }

  it("writes one line for a stored take, with Whisper's, the coach's and the save's times, and nothing personal", async () => {
    coachedFixture();
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "user-secret-7", anonymous: false });
    vi.mocked(saveRep).mockResolvedValue({ id: "rep-9", audioPath: null, duplicate: false });
    const spy = vi.spyOn(console, "info").mockImplementation(() => {});
    onTestFinished(() => spy.mockRestore());
    const form = audioForm();
    form.append("clientId", "1792-f1-secretkey");
    const res = await post(form);
    expect(res.status).toBe(200);
    const lines = stageLines(spy);
    expect(lines).toHaveLength(1);
    const [line] = lines;
    expect(line).toMatchObject({ status: 200, duplicate: false, mode: "daily" });
    for (const k of ["upload_ms", "gate_ms", "whisper_ms", "coach_ms", "save_ms", "total_ms"]) {
      expect(typeof line[k], k).toBe("number");
    }
    expect(line.audio_kb).toBe(0);
    expect(line.take_s).toBe(60);
    const text = JSON.stringify(line);
    expect(text).not.toMatch(/user-secret-7|secretkey|rep-9|Ethos which measures|Tim/);
  });

  it("counts the coach's attempts", async () => {
    coachedFixture();
    vi.mocked(coachRep).mockImplementation(async (...args: Parameters<typeof coachRep>) => {
      args[5]?.(1);
      args[5]?.(2);
      return null;
    });
    const spy = vi.spyOn(console, "info").mockImplementation(() => {});
    onTestFinished(() => spy.mockRestore());
    await post(audioForm());
    expect(stageLines(spy)[0].coach_attempts).toBe(2);
  });

  it("adds the coach's billed tokens, and names a coach that failed (scale audit M9)", async () => {
    coachedFixture();
    vi.mocked(coachRep).mockImplementation(async (...args: Parameters<typeof coachRep>) => {
      args[5]?.(1);
      args[6]?.({ input_tokens: 800, cache_read_input_tokens: 2_300, cache_creation_input_tokens: 0, output_tokens: 900 } as never);
      throw Object.assign(new Error("usage limits"), { status: 429, error: { type: "error", error: { type: "rate_limit_error" } } });
    });
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    onTestFinished(() => {
      info.mockRestore();
      error.mockRestore();
    });
    const res = await post(audioForm());
    expect(res.status).toBe(200);
    const [line] = stageLines(info);
    expect(line).toMatchObject({ coach_in_tok: 800, coach_cache_read_tok: 2_300, coach_out_tok: 900, coach_error: "429 rate_limit_error" });
    expect(error).toHaveBeenCalledWith("analyze coach failed", "429 rate_limit_error");
  });

  it("writes one line for a turned-away take too, with no Whisper time", async () => {
    vi.mocked(consumeRateLimit).mockResolvedValue({ allowed: false, window: "hour", retryAfterS: 60 });
    const spy = vi.spyOn(console, "info").mockImplementation(() => {});
    onTestFinished(() => {
      spy.mockRestore();
      vi.mocked(consumeRateLimit).mockResolvedValue({ allowed: true, window: null, retryAfterS: 0 });
    });
    const res = await post(audioForm());
    expect(res.status).toBe(429);
    const lines = stageLines(spy);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ status: 429, whisper_ms: null, coach_ms: null });
  });
});

/*
 * Fewer round trips before Whisper (#508, the speed audit's fix 17): the
 * resend lookup leaves beside the sign-in check, and the rate-limit slots
 * are claimed together. What must still hold: every slot is claimed
 * before Whisper, a resend never runs twice or spends a slot, and the
 * lookup's answer is used only for the account the token proves.
 */
describe("the gate before Whisper", () => {
  const A = "11111111-1111-4111-8111-111111111111";
  const B = "22222222-2222-4222-8222-222222222222";
  const jwt = (sub: string) =>
    `Bearer x.${Buffer.from(JSON.stringify({ sub, role: "authenticated" })).toString("base64url")}.sig`;
  function postAs(header: string | null, clientId: string | null = "1792-f1-abcd1234"): Promise<Response> {
    const form = audioForm();
    if (clientId) form.append("clientId", clientId);
    const req = new Request("http://test.local/api/analyze", {
      method: "POST",
      body: form,
      headers: header ? { authorization: header } : {},
    });
    return POST(req as unknown as NextRequest);
  }
  const later = <T,>(value: T, ms = 20) => new Promise<T>((r) => setTimeout(() => r(value), ms));

  it("asks for a resend beside the sign-in check, and answers it with no slot and no Whisper", async () => {
    const order: string[] = [];
    vi.mocked(resolveAuthHeader).mockImplementationOnce(async () => {
      order.push("auth:start");
      const r = await later({ kind: "user" as const, user: { id: A, anonymous: false } });
      order.push("auth:end");
      return r;
    });
    vi.mocked(findRepByClientId).mockImplementation(async (id: string) => {
      order.push(`lookup:${id === A ? "A" : id}`);
      return "rep-a";
    });
    vi.mocked(consumeRateLimit).mockClear();
    vi.mocked(transcribe).mockClear();
    const res = await postAs(jwt(A));
    expect(await res.json()).toEqual({ repId: "rep-a", duplicate: true });
    expect(order.indexOf("lookup:A")).toBeLessThan(order.indexOf("auth:end"));
    expect(findRepByClientId).toHaveBeenCalledTimes(1);
    expect(consumeRateLimit).not.toHaveBeenCalled();
    expect(transcribe).not.toHaveBeenCalled();
  });

  it("never answers with the recording of an account the token names but does not prove", async () => {
    // A token naming A, signed by someone else: the check proves B.
    vi.mocked(resolveAuthHeader).mockResolvedValueOnce({ kind: "user", user: { id: B, anonymous: false } });
    vi.mocked(findRepByClientId).mockImplementation(async (id: string) => (id === A ? "a-recording" : null));
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    vi.mocked(coachRep).mockResolvedValue(null);
    const res = await postAs(jwt(A));
    const body = await res.json();
    expect(JSON.stringify(body)).not.toContain("a-recording");
    expect(findRepByClientId).toHaveBeenLastCalledWith(B, "1792-f1-abcd1234");
    expect(transcribe).toHaveBeenCalled();
  });

  it("a token the check refuses gets nothing the lookup found", async () => {
    vi.mocked(resolveAuthHeader).mockResolvedValueOnce({ kind: "rejected" });
    vi.mocked(findRepByClientId).mockResolvedValue("a-recording");
    const res = await postAs(jwt(A));
    expect(res.status).toBe(401);
    expect(JSON.stringify(await res.json())).not.toContain("a-recording");
  });

  it("asks nothing early for a token that names no user, or with no key", async () => {
    vi.mocked(findRepByClientId).mockClear();
    vi.mocked(resolveAuthHeader).mockResolvedValueOnce({ kind: "none" });
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    await postAs("Bearer not-a-jwt");
    expect(findRepByClientId).not.toHaveBeenCalled();
    vi.mocked(resolveAuthHeader).mockResolvedValueOnce({ kind: "user", user: { id: A, anonymous: false } });
    await postAs(jwt(A), null);
    expect(findRepByClientId).not.toHaveBeenCalled();
  });

  it("claims a guest's three slots together, before Whisper", async () => {
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "anon-9", anonymous: true });
    const started: string[] = [];
    let answered = 0;
    vi.mocked(consumeRateLimit).mockImplementation(async (subject: string) => {
      if (subject.startsWith("refund:")) return { allowed: true, window: null, retryAfterS: 0 };
      started.push(`${subject.replace(/^guest:ip:.*$/, "guest:ip")}@${answered}`);
      await later(null, 5);
      answered += 1;
      return { allowed: true, window: null, retryAfterS: 0 };
    });
    vi.mocked(transcribe).mockImplementation(async () => {
      expect(answered).toBe(3);
      return FIXTURE;
    });
    await post(audioForm());
    expect(started.sort()).toEqual(["guest:all@0", "guest:ip@0", "u:anon-9@0"]);
  });

  it("gives back every slot it took when one is refused, and never the refused one", async () => {
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "anon-8", anonymous: true });
    vi.mocked(consumeRateLimit).mockImplementation(async (subject: string) =>
      subject === "u:anon-8"
        ? { allowed: false, window: "hour", retryAfterS: 900 }
        : { allowed: true, window: null, retryAfterS: 0 }
    );
    vi.mocked(refundRateLimit).mockClear();
    vi.mocked(transcribe).mockClear();
    const res = await post(audioForm());
    expect(res.status).toBe(429);
    expect((await res.json()).retryAfterS).toBe(900);
    const back = vi.mocked(refundRateLimit).mock.calls.map(([s]) => s.replace(/^guest:ip:.*$/, "guest:ip"));
    expect(back.sort()).toEqual(["guest:all", "guest:ip"]);
    expect(transcribe).not.toHaveBeenCalled();
  });

  it("an account claims one slot, as before", async () => {
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "user-4", anonymous: false });
    vi.mocked(consumeRateLimit).mockClear();
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    await post(audioForm());
    // (The save in this test stores nothing, so the paid give-back's own count follows Whisper.)
    const gate = vi.mocked(consumeRateLimit).mock.calls.map(([s]) => s).filter((s) => !s.startsWith("refund:"));
    expect(gate).toEqual(["u:user-4"]);
  });
});

describe("guests' Whisper minutes (#549)", () => {
  const guest = () => vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "g-1", anonymous: true });
  beforeEach(() => {
    vi.mocked(guestMinutesRoom).mockReset();
    vi.mocked(guestMinutesRoom).mockResolvedValue({ allowed: true, full: null });
    vi.mocked(chargeGuestMinutes).mockClear();
  });

  it("turns a guest's file over 4 MB away before Whisper, and gives its slots back", async () => {
    guest();
    const form = new FormData();
    form.append("audio", new Blob([new Uint8Array(GUEST_MAX_BYTES + 1)], { type: "audio/webm" }), "rep.webm");
    const res = await post(form);
    expect(res.status).toBe(413);
    expect((await res.json()).tooBig).toBe(true);
    expect(transcribe).not.toHaveBeenCalled();
    expect(refundRateLimit).toHaveBeenCalled();
  });

  it("turns a guest away before Whisper once the day's minutes are used", async () => {
    guest();
    vi.mocked(guestMinutesRoom).mockResolvedValue({ allowed: false, full: "all" });
    const res = await post(audioForm());
    expect(res.status).toBe(429);
    expect((await res.json()).guestFull).toBe(true);
    expect(transcribe).not.toHaveBeenCalled();
  });

  it("charges a guest what Whisper heard, and never meters an account", async () => {
    guest();
    vi.mocked(transcribe).mockResolvedValue(FIXTURE);
    await post(audioForm());
    expect(chargeGuestMinutes).toHaveBeenCalledWith("u:g-1", FIXTURE.durationS);
    vi.mocked(chargeGuestMinutes).mockClear();
    vi.mocked(getUserFromAuthHeader).mockResolvedValue({ id: "u-9", anonymous: false });
    await post(audioForm());
    expect(guestMinutesRoom).not.toHaveBeenCalledWith("u:u-9");
    expect(chargeGuestMinutes).not.toHaveBeenCalled();
  });
});
