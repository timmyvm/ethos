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
  /** Every read fails at once while true: airplane mode (the eighth review's F3-1). */
  offline: false,
  calls: { profiles: 0, billing: 0, apple: 0 },
}));

vi.mock("./supabase-browser", () => {
  const answer = (data: unknown) => Promise.resolve({ data, error: null });
  const refused = () => Promise.resolve({ data: null, error: { code: "", message: "TypeError: Load failed" } });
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
            if (db.offline) return refused();
            if (db.stalled) return new Promise(() => {});
            /* An invite code's Premium: no end. */
            return answer({ display_name: "Tim", premium: true, premium_until: null, equipped_pose: null });
          }
          db.calls.billing++;
          return db.offline ? refused() : answer(null);
        },
        limit: () => {
          db.calls.apple++;
          return db.offline ? refused() : answer([]);
        },
      }),
    }),
  };
  return { supabaseBrowser: () => client, currentSession: () => Promise.resolve(null) };
});

/* The phone's localStorage, by hand, for the record kept between opens (lib/held.ts rule 4, #508). */
const disk = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (k: string) => (disk.has(k) ? disk.get(k)! : null),
    setItem: (k: string, v: string) => void disk.set(k, String(v)),
    removeItem: (k: string) => void disk.delete(k),
    clear: () => disk.clear(),
    key: (i: number) => [...disk.keys()][i] ?? null,
    get length() {
      return disk.size;
    },
  },
});

const { readHelpPlan } = await import("./paywall-v2-copy");
const { READ_TIMEOUT_MS } = await import("./load");
const { KEPT_STORE, held, heldFor, heldMark, hold, resetHeld, restoreHeld } = await import("./held");
const { heldPremium, heldProfile } = await import("./client-data");

beforeEach(() => {
  resetHeld();
  disk.clear();
  db.stalled = true;
  db.offline = false;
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

/*
 * Try again drops only the request still out (the eighth review's F3-1).
 * #807 dropped it with `forgetProfile`, which also bumps the store's epoch
 * and deletes the held profile and billing row, in memory and in the
 * record kept between opens. Offline, the new read fails too, so nothing
 * put the profile back: Today, You, Log, Practice and Settings lost the
 * kept name and plan for the rest of the visit and on the next cold open,
 * and every other read in flight across the tap was thrown away.
 */
describe("Help's Try again offline", () => {
  const onPhone = () => {
    const raw = disk.get(KEPT_STORE);
    return raw ? (JSON.parse(raw) as { owner: string; items: Record<string, unknown> }) : null;
  };

  it("leaves the profile held and kept between opens, and keeps every other read in flight", async () => {
    heldFor("user-a");
    db.stalled = false;
    // Help opened online once: the code's Premium is read, held and kept.
    const online = watch(readHelpPlan());
    await vi.advanceTimersByTimeAsync(10);
    expect(online.value?.kind).toBe("code");
    expect(heldProfile()?.premium).toBe(true);
    expect(onPhone()?.items.profile, "kept between opens").toBeTruthy();

    // Airplane mode: every read fails at once, and the row offers Try again.
    db.offline = true;
    const first = watch(readHelpPlan());
    await vi.advanceTimersByTimeAsync(10);
    expect(first.value?.kind).toBe("unknown");

    // A read another screen started before the tap, landing after it.
    const mark = heldMark();
    const again = watch(readHelpPlan(true));
    await vi.advanceTimersByTimeAsync(10);
    expect(again.value?.kind, "still offline: Try again again").toBe("unknown");
    hold("lexicon:100", [{ id: "r1" }], mark);

    expect(heldProfile()?.premium, "the held profile stands").toBe(true);
    expect(heldPremium()).toBe(true);
    expect(onPhone()?.items.profile, "the profile kept between opens stands").toBeTruthy();
    expect(held("lexicon:100"), "a read in flight across the tap is still kept").toEqual([{ id: "r1" }]);

    // The next cold open draws the kept name and plan in its first frame.
    resetHeld();
    expect(restoreHeld("user-a")).toBe(true);
    expect(heldPremium()).toBe(true);
  });
});
