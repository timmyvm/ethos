import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const store = new Map<string, string>();
vi.mock("./store", () => ({ phoneStore: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) }, tabStore: { getItem: () => null, setItem() {}, removeItem() {} } }));

const KEY = "sb-supabase-auth-token";
const session = (anonymous: boolean) => store.set(KEY, JSON.stringify({ user: { id: "u1", is_anonymous: anonymous } }));
const walked = () => store.set("ethos.onboarding", JSON.stringify({ answers: { ageBand: "18_24" }, done: true }));

describe("what a game asks of somebody with no account", () => {
  beforeEach(() => { vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://supabase.local"); store.clear(); });
  afterEach(() => vi.unstubAllEnvs());
  const wall = async (href: string, p = { spoken: true, online: true }) => (await import("./games-wall")).wallAt(href, p);

  it("is their name, once they have had the one that needs none: and then the game they pressed", async () => {
    session(true); walked(); store.set("ethos.first.scored", "x"); store.set("ethos.first.later", "x");
    expect(await wall("/boss")).toBe("/welcome/name?next=%2Fboss");
    expect(await wall("/rep?game=qa")).toBe("/welcome/name?next=%2Frep%3Fgame%3Dqa");
    /* the one that keeps nothing is theirs all the same */
    expect(await wall("/interview")).toBeNull();
  });

  it("is nothing before that, for an account, or with no signal to sign over", async () => {
    session(true); walked();
    expect(await wall("/boss", { spoken: false, online: true })).toBeNull();
    /* the rows say so before this phone has marked it */
    expect(await wall("/boss", { spoken: true, online: true })).toBe("/welcome/name?next=%2Fboss");
    expect(await wall("/boss", { spoken: true, online: false })).toBeNull();
    session(false);
    expect(await wall("/boss")).toBeNull();
    store.delete(KEY);
    expect(await wall("/boss")).toBeNull();
  });

  it("comes back to Games from the poster", async () => {
    expect((await import("./games-wall")).signFrom("/games")).toBe("/welcome/name?next=%2Fgames");
  });
});
