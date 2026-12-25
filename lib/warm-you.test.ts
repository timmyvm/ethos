import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * You's first open without the waits (#508, the speed audit's fix 12):
 * Today, once drawn, asks for You's reads into what the visit holds, and
 * You reads its guest flag from the session the phone holds.
 */
const calls = vi.hoisted(() => ({ xp: 0, lexicon: 0, session: 0, say: 0, coins: [] as Date[][], guest: true as boolean | null, photo: 0, choice: null as string | null }));

vi.mock("./client-data", async () => {
  const held = await import("./held");
  return {
    fetchXp: vi.fn(async () => {
      calls.xp += 1;
      return held.hold("xp", { total: 10, week: 5, today: 0 });
    }),
    fetchLexicon: vi.fn(async () => {
      calls.lexicon += 1;
      return held.hold("lexicon:100", []);
    }),
    heldXp: () => held.held("xp") ?? null,
    heldReps: () => held.held("reps") ?? null,
    heldLexicon: () => held.held("lexicon:100") ?? null,
  };
});
vi.mock("./auth", () => ({
  localSessionState: vi.fn(async () => {
    calls.session += 1;
    return calls.guest === null
      ? { signedIn: false, anonymous: false, email: null }
      : { signedIn: true, anonymous: calls.guest, email: null };
  }),
}));
vi.mock("./supabase-browser", () => ({ supabaseBrowser: () => null }));
/* What they have to spend, as You and the Shop work it out: held under "coins". */
vi.mock("./coin-sync", async () => {
  const held = await import("./held");
  return {
    syncCoins: vi.fn(async (days: Date[]) => {
      calls.coins.push(days);
      return held.hold("coins", { ledger: [], balance: 9, granted: [], cameBack: [] });
    }),
    heldCoins: () => held.held("coins") ?? null,
  };
});
/* Say it better's read (#507), as You makes it: held under "say". */
vi.mock("./say-store", async () => {
  const held = await import("./held");
  return {
    fetchSay: vi.fn(async () => {
      calls.say += 1;
      return held.hold("say", { items: [], takes: new Map() });
    }),
    heldSay: () => held.held("say") ?? null,
  };
});

/* Their photo, and what this phone knows of the picture they chose. */
vi.mock("./avatar-client", async () => {
  const held = await import("./held");
  return {
    heldAvatar: () => held.held("avatar"),
    fetchAvatar: vi.fn(async () => {
      calls.photo += 1;
      return held.hold("avatar", null);
    }),
  };
});
vi.mock("./picture-client", () => ({ deviceChoice: () => calls.choice }));

const { warmYou } = await import("./warm-you");
const { GUEST_KEY, held, hold, resetHeld, forgetRecordings } = await import("./held");

const flush = () => new Promise((r) => setTimeout(r, 0));
const root = path.resolve(__dirname, "..");
const src = (f: string) => readFileSync(path.join(root, f), "utf8");

describe("Today warms You's reads", () => {
  beforeEach(() => {
    resetHeld();
    calls.xp = calls.lexicon = calls.session = calls.say = 0;
    calls.coins = [];
    calls.guest = true;
    calls.photo = 0;
    calls.choice = null;
  });

  it("asks for the XP, Say it better and the guest flag into what the visit holds", async () => {
    warmYou();
    await flush();
    await flush();
    expect(held("xp")).toEqual({ total: 10, week: 5, today: 0 });
    expect(held("say")).toEqual({ items: [], takes: new Map() });
    expect(held(GUEST_KEY)).toBe(true);
  });

  it("works the coins out from the recordings Today read, once, so the Shop's row opens on its number", async () => {
    warmYou();
    await flush();
    /* no recordings read yet: nothing to pay a day from, and nothing is asked */
    expect(calls.coins).toEqual([]);
    hold("reps", [{ created_at: "2026-11-18T09:00:00.000Z" }]);
    warmYou();
    await flush();
    await flush();
    expect(calls.coins).toEqual([[new Date("2026-11-18T09:00:00.000Z")]]);
    warmYou();
    await flush();
    expect(calls.coins).toHaveLength(1);
    expect(src("lib/warm-you.ts")).toMatch(/import\("\.\/coin-sync"\)/);
  });

  it("never asks for the lexicon on its own: no screen draws it since #507, and Say it better reads its pairs itself", async () => {
    /* The review of the final pass (18 Nov): #508 warmed You's lexicon
       section, #507 took the section away, and the merge kept the read,
       so every Today asked for 100 lexicon rows no screen would draw,
       beside Say it better's own read of the same table. */
    warmYou();
    await flush();
    await flush();
    expect(calls.lexicon).toBe(0);
    expect(held("lexicon:100")).toBeUndefined();
    expect(src("lib/warm-you.ts")).not.toMatch(/fetchLexicon|heldLexicon/);
  });

  it("asks again only for what is not held", async () => {
    warmYou();
    await flush();
    await flush();
    warmYou();
    await flush();
    await flush();
    expect([calls.xp, calls.say, calls.session]).toEqual([1, 1, 1]);
    forgetRecordings(); // a recording landed: XP and Say it better's count are read again
    warmYou();
    await flush();
    await flush();
    expect([calls.xp, calls.say]).toEqual([2, 2]);
  });

  /* The first thing on You was an empty coin for as long as the photo took to be read. */
  it("asks for their photo where their picture could be one, once, and not where it is something else", async () => {
    for (const [n, choice] of [null, "photo"].entries()) {
      resetHeld();
      calls.choice = choice;
      warmYou();
      await vi.waitFor(() => expect(calls.photo).toBe(n + 1));
      warmYou();
      for (let i = 0; i < 9; i++) await flush();
      expect(calls.photo, String(choice)).toBe(n + 1);
    }
    resetHeld();
    calls.choice = "pose_speaking";
    warmYou();
    for (let i = 0; i < 9; i++) await flush();
    expect(calls.photo).toBe(2);
    /* and none of it is in what Today loads first */
    expect(src("lib/warm-you.ts")).not.toMatch(/^import [^\n]*from "\.\/(avatar-client|picture|picture-client)"/m);
  });

  it("holds no guest flag for a phone with no session", async () => {
    calls.guest = null;
    warmYou();
    await flush();
    expect(held(GUEST_KEY)).toBeUndefined();
  });
});

describe("the screens", () => {
  it("Today warms them once its own numbers are drawn, on idle", () => {
    expect(src("components/home/useToday.ts")).toMatch(/markDrawn\(\);[\s\S]{0,200}if \(there\) return whenIdle\(warmYou, 4000\);/);
  });

  it("Say it better's store reaches Today only at idle, never in its first load", () => {
    const warm = src("lib/warm-you.ts");
    expect(warm).toMatch(/void import\("\.\/say-store"\)/);
    expect(warm).not.toMatch(/^import [^\n]*from "\.\/say-store"/m);
    for (const f of ["app/page.tsx", "components/home/Today.tsx", "components/home/useToday.ts"]) expect(src(f)).not.toMatch(/from "@\/lib\/say-store"|from "@\/components\/say\//);
  });

  it("You reads Say it better on its own mount, never waiting on a draw: a direct open, or You before Today drew", () => {
    const you = src("components/you/useYou.ts");
    expect(you).toMatch(/useEffect\(\(\) => \{\s*void load\(\);\s*void loadXp\(\);\s*void loadSay\(\);/);
    expect(you).not.toMatch(/onDrawn|afterFirstScreen|whenIdle/);
    // A tab from Today draws what Today warmed, in its first frame.
    expect(you).toMatch(/useState<Told<SayRead>>\(\(\) => \(warm \? heldSay\(\) : null\)\)/);
  });

  it("You and Today read the guest flag from the phone's session, never the auth server", () => {
    const you = src("components/you/useYou.ts");
    expect(you).toMatch(/localSessionState\(\)/);
    expect(you).not.toMatch(/auth\s*\.getUser\(\)/);
    const today = src("components/home/useToday.ts");
    expect(today).toMatch(/phoneUser\(\)/);
    expect(today).not.toMatch(/auth\s*\.getUser\(\)/);
    expect(src("lib/account-gate.ts")).not.toMatch(/auth\s*\.getUser\(\)/);
    expect(src("lib/auth.ts")).toMatch(/export async function localSessionState[\s\S]{0,200}db\.auth\.getSession\(\)/);
  });
});
