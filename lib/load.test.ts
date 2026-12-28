import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NO_SIGNAL_MS, READ_TIMEOUT_MS, readFailure, readable } from "./load";

const phone = (online: boolean) => {
  const w = new EventTarget();
  const n = { onLine: online };
  vi.stubGlobal("window", w);
  vi.stubGlobal("navigator", n);
  return { goes: () => { n.onLine = false; w.dispatchEvent(new Event("offline")); }, back: () => { n.onLine = true; w.dispatchEvent(new Event("online")); } };
};
const never = () => new Promise<string>(() => {});
const settled = async (read: Promise<unknown>) => { let out: unknown = "waiting"; void read.then((r) => { out = r; }); await vi.advanceTimersByTimeAsync(0); return () => out; };

beforeEach(() => vi.useFakeTimers());
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("a read", () => {
  it("is waited for eight seconds, and never throws", async () => {
    phone(true);
    const out = await settled(readable(never));
    await vi.advanceTimersByTimeAsync(READ_TIMEOUT_MS - 1);
    expect(out()).toBe("waiting");
    await vi.advanceTimersByTimeAsync(2);
    expect(out()).toEqual({ ok: false });
    expect(await readable(async () => { throw new Error("no"); })).toEqual({ ok: false });
    expect(await readable(async () => 7)).toEqual({ ok: true, data: 7 });
  });

  /* 25 Dec: every page opened with no signal stood as dots for eight seconds before it said so. */
  it("is not waited for where there is no signal: it says so in about a second", async () => {
    phone(false);
    const out = await settled(readable(never));
    await vi.advanceTimersByTimeAsync(NO_SIGNAL_MS + 1);
    expect(out()).toEqual({ ok: false });
    /* what the phone holds itself is here long before that */
    expect(await readable(async () => "held")).toEqual({ ok: true, data: "held" });
  });

  it("nor once the signal goes half way through, unless it is back by then", async () => {
    const p = phone(true);
    const out = await settled(readable(never));
    await vi.advanceTimersByTimeAsync(3000);
    p.goes();
    await vi.advanceTimersByTimeAsync(NO_SIGNAL_MS - 100);
    p.back();
    await vi.advanceTimersByTimeAsync(1000);
    expect(out()).toBe("waiting");
    p.goes();
    await vi.advanceTimersByTimeAsync(NO_SIGNAL_MS + 1);
    expect(out()).toEqual({ ok: false });
  });
});

describe("what a page says when its read did not come", () => {
  it("is what it was to them, and never the word server", () => {
    phone(true);
    expect(readFailure("The Shop", "coins")).toEqual({ title: "The Shop didn’t load", body: "Your coins are safe." });
    expect(readFailure("Your plan", "Nothing about it has changed.")).toEqual({ title: "Your plan didn’t load", body: "Nothing about it has changed." });
    phone(false);
    expect(readFailure("The Shop", "coins")).toEqual({ title: "The Shop needs a signal", body: "It opens by itself when you’re online." });
    /* and more than one of anything opens by themselves */
    expect(readFailure("Your games")).toEqual({ title: "Your games need a signal", body: "They open by themselves when you’re online." });
  });
});
