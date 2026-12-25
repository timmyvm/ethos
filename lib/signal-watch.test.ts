import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { watchSignal } from "./signal-watch";

/* A window and a page with nothing on them but what can be listened to. */
let line = { onLine: false };
let heard: string[] = [];
let stop: () => void = () => {};
beforeEach(() => {
  vi.useFakeTimers();
  heard = [];
  const win = Object.assign(new EventTarget(), { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout });
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", Object.assign(new EventTarget(), { visibilityState: "visible" }));
  line = { onLine: false };
  vi.stubGlobal("navigator", line);
  win.addEventListener("online", () => heard.push("online"));
});
afterEach(() => { stop(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("the signal comes back", () => {
  it("and the phone says nothing of it: it is said within a few seconds, once", () => {
    stop = watchSignal();
    vi.advanceTimersByTime(20_000);
    expect(heard).toEqual([]);
    line.onLine = true;
    vi.advanceTimersByTime(4000);
    expect(heard).toEqual(["online"]);
    vi.advanceTimersByTime(60_000);
    expect(heard).toEqual(["online"]);
  });
  it("and the phone says so itself: nothing is said twice", () => {
    stop = watchSignal();
    line.onLine = true;
    window.dispatchEvent(new Event("online"));
    vi.advanceTimersByTime(60_000);
    expect(heard).toEqual(["online"]);
  });
  it("while the app was put away: as soon as it is looked at again", () => {
    line.onLine = true;
    stop = watchSignal();
    line.onLine = false;
    window.dispatchEvent(new Event("offline"));
    line.onLine = true;
    document.dispatchEvent(new Event("visibilitychange"));
    expect(heard).toEqual(["online"]);
  });
  it("never asks while there is a signal, nor once it is let go of", () => {
    line.onLine = true;
    stop = watchSignal();
    expect(vi.getTimerCount()).toBe(0);
    window.dispatchEvent(new Event("offline"));
    expect(vi.getTimerCount()).toBe(1);
    stop();
    expect(vi.getTimerCount()).toBe(0);
  });
});
