import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { linkAction } from "./native-rules";
import { APP_SETTINGS, openAppSettings } from "./open-settings";

describe("the phone's own Settings", () => {
  let heard: Record<string, () => void> = {};
  const doc = { visibilityState: "visible", addEventListener: (e: string, f: () => void) => { heard[e] = f; }, removeEventListener: (e: string) => { delete heard[e]; } };
  const win = { location: { href: "" }, setTimeout: (f: () => void, ms: number) => setTimeout(f, ms), clearTimeout: (id: ReturnType<typeof setTimeout>) => clearTimeout(id) };
  beforeEach(() => { vi.useFakeTimers(); heard = {}; doc.visibilityState = "visible"; win.location.href = ""; vi.stubGlobal("document", doc); vi.stubGlobal("window", win); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("is an address the app hands to iOS", () => {
    expect(linkAction(APP_SETTINGS, "https://speakethos.com")).toBe("system");
  });
  it("opened once the app is behind it", async () => {
    const opened = openAppSettings();
    expect(win.location.href).toBe("app-settings:");
    doc.visibilityState = "hidden";
    heard.visibilitychange();
    await expect(opened).resolves.toBe(true);
    expect(heard).toEqual({});
  });
  it("did not where the app is still there a moment later, so the steps can be said instead", async () => {
    const opened = openAppSettings();
    await vi.advanceTimersByTimeAsync(1600);
    await expect(opened).resolves.toBe(false);
    expect(heard).toEqual({});
  });
});
