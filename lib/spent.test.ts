import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { fakeDb, type FakeDb } from "./billing-fakes";
import { bossCardTopic, takeThisWeek } from "./boss";
import { GAMES, gameDayWindow, gameOfTheDay, needsPremium, roundEntitled } from "./games";
import { dayState } from "./games-menu";
import { beginGoing, hasGone, refuse, resetGoing, stopGoing } from "./going";
import { hostileAllowance } from "./hostile";
import { SPENT_KEY, spend, spent } from "./spent";
import { fakeStorage } from "./test-stubs/indexed-db";

/**
 * A free round is had once. The day's Premium game, the week's boss and Hostile Q&A's three
 * were counted from the recordings in the Log, on the phone and (the first) on the server,
 * so when one recording could be deleted by itself, deleting it gave the round back.
 */

const ME = "6f1c2b9e-0d4a-4c1e-9a77-3b2f5e8d1c40";
const REP = "a1a1a1a1-0000-4000-8000-000000000001";
const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("@supabase/supabase-js", async (importOriginal) => ({ ...(await importOriginal<typeof import("@supabase/supabase-js")>()), createClient: () => h.db }));

/** A day whose free game is a Premium one, at ten in the morning. */
const now = Array.from({ length: 14 }, (_, i) => new Date(2026, 11, 10 + i, 10)).find((d) => GAMES.some((g) => needsPremium(g) && g.id === gameOfTheDay(gameDayWindow(d, d.getTimezoneOffset()).dayKey)))!;
const day = gameDayWindow(now, now.getTimezoneOffset());
const game = GAMES.find((g) => g.id === gameOfTheDay(day.dayKey))!;
const row = (id: string, lesson_id: string, at = now, ethos_index: number | null = 600) => ({ id, lesson_id, created_at: at.toISOString(), ethos_index });
const round = row(REP, `game:${game.id}:1`);
const ago = (ms: number) => new Date(now.getTime() - ms);

const signIn = (id: string) => localStorage.setItem("sb-project-auth-token", JSON.stringify({ user: { id } }));
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://project.local");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service");
  vi.stubGlobal("localStorage", fakeStorage());
  vi.useFakeTimers({ toFake: ["Date"], now });
  signIn(ME);
  resetGoing();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("on the phone", () => {
  const today = (rows: readonly ReturnType<typeof row>[]) => dayState(game, { dayKey: day.dayKey, rows, now });

  it("the day's Premium game stays played from the press, and is open again on Undo", () => {
    expect(today([])).toBe("open");
    expect(today([round])).toBe("spent");
    beginGoing(REP, null, round);
    expect(today([])).toBe("spent");
    stopGoing(REP);
    expect(today([])).toBe("open");
    beginGoing(REP, null, round);
    hasGone(REP);
    expect(today([])).toBe("spent");
  });

  it("one the server would not delete counts for itself", () => {
    beginGoing(REP, null, round);
    refuse(REP);
    expect(spent()).toEqual([]);
  });

  it("the week's boss stays taken, under its own topic, with nothing to open", () => {
    const boss = row(REP, "boss:bretton-woods");
    beginGoing(REP, null, boss);
    hasGone(REP);
    expect(takeThisWeek([], now)).toEqual({ lesson_id: "boss:bretton-woods", created_at: boss.created_at });
    expect(bossCardTopic([], now).id).toBe("bretton-woods");
    /* one that is there is the one they see */
    expect(takeThisWeek([row("other", "boss:bretton-woods")], now)).toMatchObject({ id: "other" });
    /* and Monday is a new week */
    expect(takeThisWeek([], new Date(now.getTime() + 7 * 86_400_000))).toBeNull();
  });

  it("a boss too short to score never took the week, and its going takes nothing", () => {
    beginGoing(REP, null, row(REP, "boss:bretton-woods", now, null));
    expect(takeThisWeek([], now)).toBeNull();
  });

  it("Hostile Q&A says what the server will: its three in 24 hours, deleted or not", () => {
    spend([row("h1", "hostile-take", ago(3_600_000)), row("h2", "hostile-take", ago(7_200_000))]);
    expect(hostileAllowance([row("h3", "hostile-take", ago(60_000))], now)).toEqual({ left: 0, nextAt: new Date(ago(7_200_000).getTime() + 86_400_000) });
  });

  it("nothing else is written down, nobody else's counts, and a week later it is gone", () => {
    spend([row("a", "lesson:the-landing:1"), row("b", "topic:x"), round]);
    expect(JSON.parse(localStorage.getItem(SPENT_KEY)!)).toEqual([{ id: REP, lesson_id: round.lesson_id, created_at: round.created_at, of: ME }]);
    signIn("somebody-else");
    expect(today([])).toBe("open");
    signIn(ME);
    vi.setSystemTime(now.getTime() + 9 * 86_400_000);
    expect(spent()).toEqual([]);
    spend([row("c", `game:${game.id}:2`, new Date())]);
    expect(JSON.parse(localStorage.getItem(SPENT_KEY)!)).toHaveLength(1);
  });
});

describe("on the server", () => {
  let db: FakeDb;
  const token = { getUser: async () => ({ data: { user: { id: ME, is_anonymous: false, email: "a@example.com" } }, error: null }) };
  beforeEach(() => {
    db = fakeDb([ME]);
    const client = db.asClient() as unknown as { auth: object };
    h.db = Object.assign(Object.create(client), { auth: { ...client.auth, ...token } });
    db.put("reps", { ...round, user_id: ME, audio_path: null });
  });
  const open = async () => {
    const { gameRoundsBetween } = await import("@/lib/db");
    return roundEntitled(game, { premium: false, dayKey: day.dayKey, storedToday: await gameRoundsBetween(ME, game.id, day.from, day.to) });
  };
  const asked = { headers: new Headers({ authorization: "Bearer tok" }) } as unknown as NextRequest;

  it("the round is still played once its recording is deleted, and once all of them are", async () => {
    expect(await open()).toBe(false);
    const { DELETE } = await import("@/app/api/recordings/[id]/route");
    expect(await (await DELETE(asked, { params: Promise.resolve({ id: REP }) })).json()).toEqual({ ok: true, deleted: 1 });
    expect(db.state.tables.reps).toEqual([]);
    expect(await open()).toBe(false);
    expect(db.state.tables.rate_limits).toEqual([{ subject: `round:${game.id}:u:${ME}`, at: round.created_at }]);

    db.state.tables.rate_limits = [];
    db.put("reps", { ...round, user_id: ME, audio_path: null });
    const all = await import("@/app/api/recordings/route");
    expect(await (await all.DELETE(asked)).json()).toEqual({ ok: true, deleted: 1 });
    expect(await open()).toBe(false);
  });

  it("yesterday's was another day's", async () => {
    const { gameRoundsBetween } = await import("@/lib/db");
    db.state.tables.reps = [];
    const before = { from: new Date(day.from.getTime() - 86_400_000), to: day.from };
    db.put("rate_limits", { subject: `round:${game.id}:u:${ME}`, at: ago(20 * 3_600_000).toISOString() });
    expect(await gameRoundsBetween(ME, game.id, before.from, before.to)).toBe(1);
    expect(await open()).toBe(true);
  });

  it("a round that cannot be written down does not keep the recording", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    db.state.fail.push({ table: "rate_limits", op: "insert", error: { code: "XX000", message: "down" } });
    const { DELETE } = await import("@/app/api/recordings/[id]/route");
    expect((await DELETE(asked, { params: Promise.resolve({ id: REP }) })).status).toBe(200);
    expect(db.state.tables.reps).toEqual([]);
  });
});
