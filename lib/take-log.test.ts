import { describe, expect, it } from "vitest";
import { StageClock, stageLine } from "./analyze-timing";
import { takeDays, takeLogRow, type TakeLogRow } from "./take-log";

const report = () => {
  let t = 1000;
  const clock = new StageClock(() => (t += 100));
  clock.mode = "daily";
  clock.audioBytes = 300 * 1024;
  clock.takeS = 61.4;
  clock.addUsage({ input_tokens: 3000, output_tokens: 400, cache_read_input_tokens: 2000, cache_creation_input_tokens: 0 });
  clock.coachAttempts = 1;
  return clock.report(200, "syd1");
};

describe("the take log's row (#546)", () => {
  it("is the stage line's own keys and nothing else, so it holds nothing personal", () => {
    const r = report();
    const line = JSON.parse(stageLine(r)) as Record<string, unknown>;
    delete line.evt;
    expect(takeLogRow(r)).toEqual(line);
  });
});

const row = (at: string, over: Partial<TakeLogRow> = {}): TakeLogRow & { at: string } => ({
  at,
  status: 200,
  duplicate: false,
  mode: "daily",
  region: "syd1",
  audio_kb: 300,
  take_s: 60,
  upload_ms: 300,
  gate_ms: 100,
  whisper_ms: 2000,
  coach_ms: 4000,
  coach_attempts: 1,
  coach_in_tok: 3000,
  coach_cache_read_tok: 2000,
  coach_cache_write_tok: 0,
  coach_out_tok: 400,
  coach_error: null,
  save_ms: 200,
  total_ms: 7000,
  ...over,
});

describe("the founder's daily read (#546)", () => {
  const now = new Date("2026-12-02T09:00:00Z"); // 8 pm in Melbourne
  it("sums each day's takes on the page's calendar, newest first, resends and failures apart", () => {
    const days = takeDays(
      [
        row("2026-12-02T01:00:00Z", { whisper_ms: 1000, total_ms: 5000 }),
        row("2026-12-02T02:00:00Z", { whisper_ms: 3000, total_ms: 9000 }),
        row("2026-12-02T03:00:00Z", { duplicate: true }),
        row("2026-12-02T04:00:00Z", { status: 502, total_ms: 30000 }),
        row("2026-12-01T05:00:00Z"),
      ],
      now,
      "Australia/Melbourne"
    );
    expect(days).toHaveLength(7);
    expect(days[0]).toMatchObject({ day: "2026-12-02", takes: 2, failed: 1, whisperMs: 3000, totalP90Ms: 9000, audioMin: 2 });
    expect(days[0].tokens).toEqual({ input: 6000, cacheRead: 4000, cacheWrite: 0, output: 800 });
    expect(days[1]).toMatchObject({ day: "2026-12-01", takes: 1 });
    expect(days[6]).toMatchObject({ takes: 0, whisperMs: null, totalMs: null });
  });
});
