import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OutboxRep } from "./rep-outbox";

/*
 * Stop, and three seconds later the page was gone from under it: it came back a recorder
 * at 0:00 that had never heard of the recording, which went up behind it without a word
 * (loop-6). The tab's own store and the outbox are stood in for here.
 */
let store: OutboxRep[] = [];
let me: { userId: string } | null = { userId: "user-a" };
vi.mock("./phone-session", () => ({ phoneAccount: () => me?.userId ?? null }));
/* a token that ran out, and no signal to renew it: the auth client has nobody to give */
vi.mock("./supabase-browser", () => ({ currentSession: async () => null }));
vi.mock("./rep-outbox", async (importOriginal) => ({ ...(await importOriginal<typeof import("./rep-outbox")>()), outboxAll: async () => store }));
const { stillWaiting, waitOn, waitOver, waitedOn } = await import("./on-wait");

const MINUTE = 60_000;
const rep = (over: Partial<OutboxRep> = {}): OutboxRep => ({ id: "one", createdAt: Date.now() - 4000, audio: new Blob(["a"]), filename: "rep.webm", fields: {}, owner: "user-a", ...over });

beforeEach(() => {
  const tab = new Map<string, string>();
  vi.stubGlobal("sessionStorage", { getItem: (k: string) => tab.get(k) ?? null, setItem: (k: string, v: string) => void tab.set(k, v), removeItem: (k: string) => void tab.delete(k) });
  store = [rep()];
  me = { userId: "user-a" };
});

describe("a recorder whose page went while it was on the wait", () => {
  it("opens on that recording again, on the screen that was waiting for it and no other", () => {
    expect(waitedOn("lesson=a&q=1")).toBeNull();
    waitOn("one", "lesson=a&q=1");
    expect(waitedOn("lesson=a&q=1")).toBe("one");
    expect(waitedOn("lesson=a&q=2")).toBeNull();
  });

  it("is let go when they leave the wait, so that a recorder opened to talk is never the last one's", () => {
    waitOn("one", "k");
    waitOver();
    expect(waitedOn("k")).toBeNull();
  });

  it("only while the phone still has it, for this account, and not a visit later", async () => {
    expect((await stillWaiting("one"))?.id).toBe("one");
    expect(await stillWaiting("another")).toBeNull();
    me = { userId: "user-b" };
    expect(await stillWaiting("one")).toBeNull();
    me = null;
    expect(await stillWaiting("one")).toBeNull();
    /* made before there was any account, it is whoever this phone is */
    store = [rep({ owner: null })];
    expect((await stillWaiting("one"))?.id).toBe("one");
    store = [rep({ createdAt: Date.now() - 11 * MINUTE })];
    me = { userId: "user-a" };
    expect(await stillWaiting("one")).toBeNull();
    /* one they have just pressed is sent however long it has been there */
    expect((await stillWaiting("one", Infinity))?.id).toBe("one");
  });

  it("asks nothing of a phone that will not store", () => {
    vi.stubGlobal("sessionStorage", undefined);
    expect(() => { waitOn("one", "k"); waitOver(); }).not.toThrow();
    expect(waitedOn("k")).toBeNull();
  });
});

describe("the recorder holds to it", () => {
  it("leaves the note as it sends, lets it go with the wait, and dates one from before by when it was said (rec-1970)", async () => {
    const page = (await import("node:fs")).readFileSync("app/rep/page.tsx", "utf8");
    expect(page).toMatch(/if \(outboxId\) waitOn\(outboxId, key\);/);
    expect(page).toMatch(/useEffect\(\(\) => \(onWait \? waitOver : undefined\), \[onWait\]\);/);
    expect(page).toMatch(/takeStartedAt\.current = rep\.createdAt - seconds \* 1000;/);
  });
});
