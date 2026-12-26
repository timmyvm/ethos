import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

/*
 * "I’ll keep trying." It is tried as they come back to Ethos, which to somebody whose
 * iPhone kept it as it was is no new page, and every five minutes while they look at it. Until 25 December only a page that loaded
 * tried again, so a recording could wait in an app that was opened ten times a day.
 */
let shown = "visible";
beforeEach(() => {
  vi.useFakeTimers();
  shown = "visible";
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("document", Object.defineProperty(new EventTarget(), "visibilityState", { get: () => shown }));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const start = async () => {
  const { keepTrying, AGAIN_MS, LOOK_MS } = await import("./outbox-flush");
  const run = vi.fn();
  return { run, stop: keepTrying(run), AGAIN_MS, LOOK_MS };
};

describe("a recording that waits is tried again", () => {
  it("as Ethos is looked at again", async () => {
    const { run, stop, LOOK_MS } = await start();
    const look = () => { shown = "hidden"; document.dispatchEvent(new Event("visibilitychange")); shown = "visible"; document.dispatchEvent(new Event("visibilitychange")); };
    vi.advanceTimersByTime(LOOK_MS + 1); look();
    expect(run).toHaveBeenCalledTimes(1);
    /* and not at every look of somebody going back and forth: each is a whole recording sent up again */
    vi.advanceTimersByTime(5000); look(); vi.advanceTimersByTime(5000); look();
    expect(run).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(LOOK_MS); look();
    expect(run).toHaveBeenCalledTimes(2);
    stop();
  });
  it("never with no signal: there is nobody to ask", async () => {
    const { run, stop, AGAIN_MS } = await start();
    vi.stubGlobal("navigator", { onLine: false });
    vi.advanceTimersByTime(AGAIN_MS * 2);
    expect(run).not.toHaveBeenCalled();
    stop();
  });
  it("every five minutes while somebody looks at it, and never in a pocket", async () => {
    const { run, stop, AGAIN_MS } = await start();
    expect(AGAIN_MS).toBe(300_000);
    vi.advanceTimersByTime(AGAIN_MS * 2);
    expect(run).toHaveBeenCalledTimes(2);
    shown = "hidden"; vi.advanceTimersByTime(AGAIN_MS * 3);
    expect(run).toHaveBeenCalledTimes(2);
    stop();
    shown = "visible"; vi.advanceTimersByTime(AGAIN_MS * 3);
    expect(run).toHaveBeenCalledTimes(2);
  });
  it("behind every page, and by the recorder itself where its own is on the screen, for a server's trouble alone", () => {
    expect(readFileSync("components/OutboxRetry.tsx", "utf8")).toMatch(/const enough = keepTrying\(\(\) => run\(true\)\);[\s\S]*enough\(\);/);
    const page = readFileSync("app/rep/page.tsx", "utf8");
    expect(page).toMatch(/const theirTrouble = phase === "outcome" && !!failure && \(failure\.status === 0 \|\| failure\.status >= 500\);/);
    expect(page).toMatch(/theirTrouble \? keepTrying\(resend\) : undefined/);
    /* and while it is what the page is about, nothing sends it behind them */
    expect(page).toMatch(/phase === "outcome" \? pendingRef\.current\?\.outboxId : null; return id \? holdOnScreen\(id\) : undefined;/);
  });
});
