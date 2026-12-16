import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Help's Try again after a stalled profile read (the seventh review's
 * F2-3, #807). The profile is read through `once` (lib/held.ts), which
 * hands a second caller the read already out. A phone whose connection
 * stalls as Help opens keeps that read out for as long as its own timeout
 * (WKWebView's is about 60 s), so a Try again that shares it waits another
 * 8 s and fails again, however soon the connection is back. Here the real
 * lib/client-data.ts and lib/held.ts read through a stand-in database: the
 * first profile read never answers, every later one does.
 */
const db = vi.hoisted(() => ({
  /** The profile read stalls while true. */
  stalled: true,
  calls: { profiles: 0, billing: 0, apple: 0 },
}));

vi.mock("./supabase-browser", () => {
  const answer = (data: unknown) => Promise.resolve({ data, error: null });
  const client = {
    auth: {
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      getSession: () => Promise.resolve({ data: { session: null } }),
    },
    from: (table: string) => ({
      select: () => ({
        maybeSingle: () => {
          if (table === "profiles") {
            db.calls.profiles++;
            if (db.stalled) return new Promise(() => {});
            /* An invite code's Premium: no end. */
            return answer({ display_name: "Tim", premium: true, premium_until: null, equipped_pose: null });
          }
          db.calls.billing++;
          return answer(null);
        },
        limit: () => {
          db.calls.apple++;
          return answer([]);
        },
      }),
    }),
  };
  return { supabaseBrowser: () => client, currentSession: () => Promise.resolve(null) };
});

const { readHelpPlan } = await import("./paywall-v2-copy");
const { READ_TIMEOUT_MS } = await import("./load");
const { resetHeld } = await import("./held");

beforeEach(() => {
  resetHeld();
  db.stalled = true;
  db.calls = { profiles: 0, billing: 0, apple: 0 };
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

/** The read's answer, or undefined while it is still out. */
function watch<T>(p: Promise<T>): { value: T | undefined } {
  const out: { value: T | undefined } = { value: undefined };
  void p.then((v) => {
    out.value = v;
  });
  return out;
}

describe("Help's Try again after a stalled profile read (#807)", () => {
  it("asks for the profile afresh, so the row lands as soon as the connection is back", async () => {
    const first = watch(readHelpPlan());
    await vi.advanceTimersByTimeAsync(READ_TIMEOUT_MS);
    // The stalled read ends at the ceiling as unknown: Help's row offers Try again.
    expect(first.value?.kind).toBe("unknown");
    expect(db.calls.profiles).toBe(1);

    // The connection is back, and the stalled request is still out.
    db.stalled = false;
    const again = watch(readHelpPlan(true));
    await vi.advanceTimersByTimeAsync(50);
    expect(again.value?.kind, "landed well inside the ceiling, never the stalled read again").toBe("code");
    expect(db.calls.profiles).toBe(2);
  });

  it("the first read still shares a read already out, so Help's mount asks once", async () => {
    db.stalled = false;
    const a = watch(readHelpPlan());
    const b = watch(readHelpPlan());
    await vi.advanceTimersByTimeAsync(10);
    expect(a.value?.kind).toBe("code");
    expect(b.value?.kind).toBe("code");
    expect(db.calls.profiles).toBe(1);
  });
});
