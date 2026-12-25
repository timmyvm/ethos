import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* A browser with a history of its own, as far as lib/back-closes.ts can tell: a back takes a moment, and tells its listeners in the order they came. */
function browser(under: string, here: string) {
  const stack: { path: string; state: unknown }[] = [{ path: under, state: null }, { path: here, state: null }];
  let i = 1;
  const heard: ((e: PopStateEvent) => void)[] = [], coming: (() => void)[] = [], pages: string[] = [];
  const history = {
    get state() { return stack[i].state; },
    pushState(state: unknown, _: string, path?: string) { stack.splice(i + 1); stack.push({ path: path ?? stack[i].path, state }); i++; },
    replaceState(state: unknown, _: string, path?: string) { stack[i] = { path: path ?? stack[i].path, state }; },
    back() { coming.push(() => {
      if (i === 0) return;
      i--;
      let stopped = false;
      const e = { state: stack[i].state, stopImmediatePropagation: () => { stopped = true; } } as unknown as PopStateEvent;
      for (const f of heard) { f(e); if (stopped) break; }
    }); },
  };
  vi.stubGlobal("window", { addEventListener: (k: string, f: (e: PopStateEvent) => void) => { if (k === "popstate") heard.push(f); }, removeEventListener() {} });
  vi.stubGlobal("history", history);
  vi.stubGlobal("location", { get pathname() { return stack[i].path; } });
  return {
    /** what the browser has been asked for happens, and whatever that asks for */
    settle: () => { for (let n = 0; coming.length && n < 20; n++) coming.shift()!(); },
    /** the phone's own back */
    back: () => history.back(), at: () => stack[i].path, entries: () => stack.length,
    /** what the pages would hear of it, as Next does */
    listens: () => heard.push(() => pages.push(stack[i].path)), pages,
  };
}

describe("what back does while something is open over the page", () => {
  let b: ReturnType<typeof browser>, closes: typeof import("./back-closes"), own: typeof import("./back");
  beforeEach(async () => {
    vi.resetModules();
    vi.doMock("./native", () => ({ isNativeApp: () => false }));
    b = browser("/games", "/rep");
    closes = await import("./back-closes"); own = await import("./back");
    closes.hearBacks(); own.watchHistory(); b.listens();
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.doUnmock("./native"); });
  /** a sheet, which lets go of its place when it is shut, as components/ui/Overlay.tsx does */
  const sheet = () => { const s = { up: true, shut: () => { s.up = false; let_go(); } }; const let_go = closes.backCloses(() => s.shut()); return s; };

  it("shuts the sheet when the phone asks, and the page never hears of it", () => {
    const s = sheet();
    b.back(); b.settle();
    expect([s.up, b.at(), b.pages]).toEqual([false, "/rep", []]);
    b.back(); b.settle();
    expect([b.at(), b.pages]).toEqual(["/games", ["/games"]]);
  });
  it("shuts them one at a time, the top one first", () => {
    const big = sheet(), small = sheet();
    b.back(); b.settle();
    expect([big.up, small.up, b.at()]).toEqual([true, false, "/rep"]);
    b.back(); b.settle();
    expect([big.up, b.at()]).toEqual([false, "/rep"]);
  });
  it("leaves the page when a key on the sheet asks to leave it, one sheet or two", () => {
    sheet();
    own.goBack(); b.settle();
    expect([b.at(), b.pages]).toEqual(["/games", ["/games"]]);
  });
  it("and from a question over a sheet", () => {
    sheet(); sheet();
    own.goBack(); b.settle();
    expect([b.at(), b.pages]).toEqual(["/games", ["/games"]]);
  });
  it("is not taken for the app's own long after the app asked and nothing came of it", () => {
    vi.useFakeTimers({ toFake: ["performance"] });
    own.goBack(); /* and the browser never answers */
    vi.advanceTimersByTime(4000);
    const s = sheet();
    expect(own.goingBack()).toBe(false);
    expect(s.up).toBe(true);
    vi.useRealTimers();
  });
  it("goes past the place of a sheet that was shut by its cross", () => {
    const s = sheet(); s.shut();
    b.back(); b.settle();
    expect([b.at(), b.pages]).toEqual(["/games", ["/games"]]);
  });
});
