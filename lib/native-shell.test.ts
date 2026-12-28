import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The iPhone app's shell (#570) as iOS drives it: an address handed to
 * the app (`appUrlOpen`) and the sign-in sheet closed by the person
 * (`browserFinished`). The plugins and Supabase are stood in; the
 * shell's own code and lib/native-oauth.ts are the real ones.
 */

const h = vi.hoisted(() => ({
  app: {} as Record<string, (e: { url: string }) => void>,
  browser: {} as Record<string, () => void>,
  close: async (): Promise<void> => {},
  setSession: async (_t: unknown): Promise<{ error: unknown }> => ({ error: null }),
  exchange: async (_code: string): Promise<{ error: unknown }> => ({ error: null }),
  clients: [] as unknown[],
}));

vi.mock("@capacitor/app", () => ({
  App: {
    addListener: async (ev: string, fn: (e: { url: string }) => void) => {
      h.app[ev] = fn;
      return { remove: async () => {} };
    },
  },
}));
vi.mock("@capacitor/browser", () => ({
  Browser: {
    close: () => h.close(),
    open: async () => {},
    addListener: async (ev: string, fn: () => void) => {
      h.browser[ev] = fn;
      return { remove: async () => {} };
    },
  },
}));
vi.mock("@capacitor/status-bar", () => ({ StatusBar: { setStyle: async () => {} }, Style: { Dark: "DARK", Light: "LIGHT" } }));
vi.mock("@capacitor/splash-screen", () => ({ SplashScreen: { hide: async () => {} } }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: (_url: string, _key: string, opts?: unknown) => {
    h.clients.push(opts ?? null);
    return {
      auth: {
        setSession: (t: unknown) => h.setSession(t),
        exchangeCodeForSession: (code: string) => h.exchange(code),
      },
    };
  },
}));

const ACCESS = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJhbm90aGVyIn0.c2lnbmF0dXJl";
const REFRESH = "v1.attacker";
const TOKENS = `com.speakethos.app://auth/callback#access_token=${ACCESS}&refresh_token=${REFRESH}&token_type=bearer`;
const CODE = "com.speakethos.app://auth/callback?code=5f0c2b8e-8a8e-4c55-9d3f-0c7f6a1e2b3c";

let store: Map<string, string>;
let assign: ReturnType<typeof vi.fn>;
let setSession: ReturnType<typeof vi.fn>;
let exchange: ReturnType<typeof vi.fn>;
let close: ReturnType<typeof vi.fn>;
let events: string[];

beforeEach(async () => {
  vi.resetModules();
  h.app = {};
  h.browser = {};
  h.clients = [];
  store = new Map();
  events = [];
  assign = vi.fn();
  setSession = vi.fn(async () => ({ error: null }));
  exchange = vi.fn(async () => ({ error: null }));
  close = vi.fn(async () => {});
  h.setSession = setSession as unknown as typeof h.setSession;
  h.exchange = exchange as unknown as typeof h.exchange;
  h.close = close as unknown as typeof h.close;
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://supabase.local");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
  const win = Object.assign(new EventTarget(), {
    location: { assign, origin: "https://speakethos.com" },
    setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
  });
  win.addEventListener("ethos:sheet-closed", () => events.push("ethos:sheet-closed"));
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", Object.assign(new EventTarget(), { documentElement: { getAttribute: () => null, style: { setProperty: () => {}, removeProperty: () => {} } } }));
  vi.stubGlobal("MutationObserver", class {
    observe() {}
  });
  vi.stubGlobal("requestAnimationFrame", (fn: () => void) => setTimeout(fn, 0));
  vi.stubGlobal("sessionStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  const shell = await import("./native-shell");
  shell.startNativeShell();
  await vi.waitFor(() => expect(h.app.appUrlOpen).toBeTypeOf("function"));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

/** Hand the app an address, as iOS does, and let the shell finish with it. */
async function open(url: string) {
  h.app.appUrlOpen({ url });
  await new Promise((r) => setTimeout(r, 20));
}

describe("a sign-in return nobody started (review, #570)", () => {
  it("signs nothing in and goes nowhere: another app's or page's tokens are ignored", async () => {
    expect(store.size).toBe(0);
    await open(TOKENS);
    expect(setSession).not.toHaveBeenCalled();
    expect(exchange).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });

  it("exchanges no code either", async () => {
    await open(CODE);
    expect(exchange).not.toHaveBeenCalled();
    expect(setSession).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });
});

describe("the app comes forward", () => {
  it("tells the page each time, once: a web view does not always hear it as being shown (lib/seen-again.ts)", async () => {
    let heard = 0;
    window.addEventListener("ethos:forward", () => heard++);
    await vi.waitFor(() => expect(h.app.resume).toBeTypeOf("function"));
    h.app.resume({ url: "" });
    h.app.resume({ url: "" });
    expect(heard).toBe(2);
  });

  it("by its own address and nothing more, as Safari's key opens it, signs nobody in and goes nowhere", async () => {
    store.set("ethos.native.oauth", "/auth/callback?next=%2F");
    await open("com.speakethos.app://");
    expect(exchange).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
    /* and a sign-in that is under way is still under way */
    expect(store.get("ethos.native.oauth")).toBe("/auth/callback?next=%2F");
  });
});

describe("a sign-in this web view started", () => {
  const keep = (path = "/auth/callback?next=%2Fyou") => store.set("ethos.native.oauth", path);

  it("exchanges its code on the sign-in client (PKCE) and lands where the web would", async () => {
    keep();
    await open(CODE);
    expect(exchange).toHaveBeenCalledWith("5f0c2b8e-8a8e-4c55-9d3f-0c7f6a1e2b3c");
    expect(h.clients).toContainEqual(expect.objectContaining({ auth: expect.objectContaining({ flowType: "pkce" }) }));
    expect(setSession).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalled();
    expect(assign).toHaveBeenCalledWith("/auth/callback?next=%2Fyou");
    expect(store.size).toBe(0);
  });

  it("never sets tokens handed to the scheme, even while a sign-in is open", async () => {
    keep();
    await open(TOKENS);
    expect(setSession).not.toHaveBeenCalled();
    expect(exchange).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
    // The attempt is still the person's: their own return lands.
    await open(CODE);
    expect(assign).toHaveBeenCalledWith("/auth/callback?next=%2Fyou");
  });

  it("lands on the callback's error when the server refuses the code", async () => {
    keep();
    exchange.mockResolvedValueOnce({ error: new Error("code challenge does not match") });
    await open(CODE);
    expect(assign).toHaveBeenCalledWith("/auth/callback?next=%2Fyou&error=server_error");
  });

  it("hands Supabase's error on without exchanging anything", async () => {
    keep("/auth/callback?linked=google&next=%2Fsettings%2Faccount");
    await open("com.speakethos.app://auth/callback?error=access_denied&error_description=denied");
    expect(exchange).not.toHaveBeenCalled();
    expect(assign).toHaveBeenCalledWith(
      "/auth/callback?linked=google&next=%2Fsettings%2Faccount&error=access_denied&error_description=denied"
    );
  });

  it("lands once: a second return after the first is ignored", async () => {
    keep();
    await open(CODE);
    await open(CODE);
    expect(exchange).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledTimes(1);
  });
});

describe("the sheet closed by the person (review, #570)", () => {
  it("tells the page, and forgets the attempt, so a later return signs nothing in", async () => {
    store.set("ethos.native.oauth", "/auth/callback");
    await vi.waitFor(() => expect(h.browser.browserFinished).toBeTypeOf("function"));
    h.browser.browserFinished();
    expect(events).toEqual(["ethos:sheet-closed"]);
    expect(store.size).toBe(0);
    await open(CODE);
    expect(exchange).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });
});
