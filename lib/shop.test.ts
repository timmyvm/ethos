import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  FREEZE_BOUGHT,
  SHOP,
  SHOP_PICTURE,
  buyFailed,
  buyWords,
  canBuy,
  gotWords,
  itemById,
  ownedFrom,
  reasonFor,
  POSE_STAGE,
  stands,
  timesBought,
  unread,
} from "./shop";
import type { CoinRow } from "./coins";

const freeze = itemById("streak_freeze")!;
const pose = itemById("pose_speaking")!;

/** A purchase as spend_coins writes it: the reason, at the catalog's price. */
function spend(reason: string, amount = itemById(reason.slice(5))?.price ?? 1) {
  return { kind: "spent", reason, amount };
}

describe("reasonFor", () => {
  it("matches the ledger guard in migration 0005", () => {
    for (const item of SHOP) {
      expect(reasonFor(item)).toMatch(/^shop:[a-z0-9_-]{1,40}$/);
    }
  });
});

describe("ownedFrom", () => {
  it("reads purchases off the ledger, ignoring earnings", () => {
    const owned = ownedFrom([
      { kind: "earned", reason: "streak_day", amount: 1 },
      spend("shop:pose_speaking"),
      spend("shop:streak_freeze"),
    ]);
    expect(owned.ids.has("pose_speaking")).toBe(true);
    expect(owned.ids.has("streak_day")).toBe(false);
    expect(owned.freezes).toBe(1);
  });

  it("proves nothing with a spend below the price", () => {
    // Before 0015, spend_coins took the caller's amount: a direct call
    // bought a freeze for one coin. Those rows may be in the ledger, and
    // they must never count as a purchase.
    const owned = ownedFrom([
      spend("shop:streak_freeze", 1),
      spend("shop:pose_celebrate", 11),
    ]);
    expect(owned.freezes).toBe(0);
    expect(owned.ids.size).toBe(0);
  });

  it("counts a spend at the catalog's price", () => {
    const owned = ownedFrom([spend("shop:streak_freeze", 14), spend("shop:pose_celebrate", 12)]);
    expect(owned.freezes).toBe(1);
    expect([...owned.ids].sort()).toEqual(["pose_celebrate", "streak_freeze"]);
  });

  it("ignores a spend on an item the shop doesn't sell", () => {
    expect(ownedFrom([spend("shop:gold_mic", 999)]).ids.size).toBe(0);
  });

  it("counts repeat freeze buys but keeps the id once", () => {
    const owned = ownedFrom([
      spend("shop:streak_freeze"),
      spend("shop:streak_freeze"),
    ]);
    expect(owned.freezes).toBe(2);
    expect(owned.ids.size).toBe(1);
  });
});

describe("canBuy", () => {
  const none = ownedFrom([]);

  it("refuses a cosmetic you already own", () => {
    const owned = ownedFrom([spend("shop:pose_speaking")]);
    expect(canBuy(pose, 999, owned, 0, 2)).toEqual({
      ok: false,
      reason: "Owned",
    });
  });

  it("lets a freeze be bought again", () => {
    const owned = ownedFrom([spend("shop:streak_freeze")]);
    expect(canBuy(freeze, 99, owned, 0, 2).ok).toBe(true);
  });

  it("refuses a freeze that would evaporate at the cap", () => {
    expect(canBuy(freeze, 99, none, 2, 2)).toEqual({ ok: false, reason: "2 of 2 held" });
  });

  it("says how far off the price is, rather than just no", () => {
    expect(canBuy(freeze, 9, none, 0, 2).reason).toBe("5 more coins");
  });

  it("checks ownership before the balance", () => {
    // Owning it is the truer reason than being broke.
    const owned = ownedFrom([spend("shop:pose_speaking")]);
    expect(canBuy(pose, 0, owned, 0, 2).reason).toBe("Owned");
  });
});

describe("the shop's non-negotiable", () => {
  it("sells nothing that buys a number", () => {
    // Money never buys stars, streaks, or scores, and neither do coins.
    // (#163 removed the printed disclaimers; the MECHANIC stays tested.)
    for (const item of SHOP) {
      expect(["utility", "cosmetic"]).toContain(item.kind);
    }
    // The one utility is the freeze, which protects a streak but can
    // never grow one.
    expect(SHOP.filter((i) => i.kind === "utility").map((i) => i.id)).toEqual([
      "streak_freeze",
    ]);
  });
});

/**
 * The server's copy of the catalog (migration 0015). spend_coins charges
 * the price in shop_prices and refuses any other amount, so the shop's
 * button and the database have to agree item for item, price for price,
 * or a purchase the shop offers is refused.
 */
describe("the server's catalog", () => {
  const PATH = "supabase/migrations/0015_shop_prices.sql";
  const sql = existsSync(PATH) ? readFileSync(PATH, "utf8") : "";
  const code = sql.replace(/--.*$/gm, "");

  it("seeds shop_prices with exactly lib/shop.ts's items and prices", () => {
    const seed = code.match(/insert into public\.shop_prices[^;]*values([^;]*?)on conflict/i)?.[1] ?? "";
    const rows = [...seed.matchAll(/\(\s*'([^']+)'\s*,\s*(\d+)\s*\)/g)].map((m) => [m[1], Number(m[2])]);
    expect(rows.length).toBeGreaterThan(0);
    expect(Object.fromEntries(rows)).toEqual(
      Object.fromEntries(SHOP.map((item) => [reasonFor(item), item.price]))
    );
    expect(rows).toHaveLength(SHOP.length);
  });

  it("charges the catalog's price and refuses an unknown item or any other amount", () => {
    const body = code.match(/create or replace function public\.spend_coins\([\s\S]*?\$\$;/i)?.[0] ?? "";
    expect(body).toMatch(/security definer/i);
    expect(body).toMatch(/set search_path = ''/i);
    expect(body).toMatch(/from public\.shop_prices/i);
    expect(body).toMatch(/'unknown item'/);
    expect(body).toMatch(/p_amount is distinct from v_price/i);
    // The row written carries the catalog's price, never the caller's.
    expect(body).toMatch(/values \(uid, 'spent', v_price, p_reason\)/i);
    expect(body).not.toMatch(/values \([^)]*p_amount/i);
  });

  it("lets a signed-in session spend, anonymous-first ones included, and never the anon key", () => {
    expect(code).toMatch(/revoke all on function public\.spend_coins\(text, integer\) from public, anon;/i);
    expect(code).toMatch(/grant execute on function public\.spend_coins\(text, integer\) to authenticated;/i);
  });

  it("keeps purchased_freezes to the reader's own rows, and away from the anon key", () => {
    expect(code).toMatch(/alter view public\.purchased_freezes set \(security_invoker = true\);/i);
    expect(code).toMatch(/revoke select on public\.purchased_freezes from anon;/i);
  });

  it("holds no drop statement, which the production connector stalls on", () => {
    expect(sql.length).toBeGreaterThan(0);
    expect(sql).not.toMatch(/\bdrop\b/i);
  });
});

/* A bought pose is worn as the person's picture, on every surface that shows one (lib/picture.test.ts). */
describe("the poses the shop sells", () => {
  it("each have a picture", () => {
    for (const item of SHOP.filter((i) => i.id.startsWith("pose_"))) expect(POSE_STAGE[item.id], item.id).toBeTruthy();
  });
});

/*
 * A pose's name is a picture's name, read in the Shop and in every
 * picture list (lib/picture.ts `rowName`). Since #490 the pause words
 * are the app's plain words for a pause ("between sentences", the one
 * that counts, and "mid-sentence", the one that does not), so a pose
 * called "mid-sentence" read as a fault worn as a picture (#496, the
 * morning tour, docs/look/tour/sheet-4-you-settings.jpg). The ids are
 * ledger keys and stay.
 */
describe("the poses' names", () => {
  it("never borrow the pause words", () => {
    for (const item of SHOP.filter((i) => i.kind === "cosmetic")) {
      expect(item.name, item.id).not.toMatch(/mid-sentence|between sentences|\bpause/i);
    }
  });

  it("keep the speaking pose's id, so a pose bought or worn before the rename is still owned and worn", () => {
    expect(pose.id).toBe("pose_speaking");
    expect(pose.name).toBe("Demos, talking");
    expect(ownedFrom([spend("shop:pose_speaking")]).ids.has("pose_speaking")).toBe(true);
    expect(POSE_STAGE.pose_speaking).toBe("speaking");
  });
});

/*
 * A row in the Shop (components/shop/Thing.tsx): one key, and it has the whole of
 * where the thing stands on it.
 */
describe("where a thing stands", () => {
  const none = ownedFrom([]);
  const mine = ownedFrom([spend("shop:pose_speaking")]);
  const has = (over: Partial<Parameters<typeof stands>[1]> = {}) => ({ coins: 9, owned: none, held: 1, worn: null, ...over });

  it("can be bought, or says how far off it is", () => {
    expect(stands(pose, has())).toEqual({ is: "buy", line: "Wear it as your picture." });
    expect(stands(freeze, has())).toEqual({ is: "short", line: "Covers a day you miss. You have 1 of 3.", off: "5 to go" });
    expect(stands(freeze, has({ coins: 14 })).is).toBe("buy");
  });
  it("is worn, or can be, once it is theirs, whatever they have left", () => {
    expect(stands(pose, has({ coins: 0, owned: mine }))).toEqual({ is: "wear", line: "It’s yours." });
    expect(stands(pose, has({ coins: 0, owned: mine, worn: pose.id }))).toEqual({ is: "worn", line: "Your picture now." });
    /* wearing one does not make another worn, and nothing unowned is ever worn */
    expect(stands(pose, has({ owned: mine, worn: "pose_celebrate" })).is).toBe("wear");
    expect(stands(pose, has({ worn: pose.id })).is).toBe("buy");
  });
  it("is not for sale once they hold all the freezes there are room for", () => {
    expect(stands(freeze, has({ coins: 99, held: 3 }))).toEqual({ is: "full", line: "Covers a day you miss. You have 3 of 3.", off: "all 3 held" });
  });
  /* The four things did not come from the server, and were taken away with the coins that did not load. */
  it("stands where it was with its key down while their coins could not be read, and the picture they have on is still on", () => {
    for (const item of SHOP) expect(unread(item, null)).toEqual({ is: "unread", line: item.blurb });
    expect(unread(pose, pose.id)).toEqual({ is: "worn", line: "Your picture now." });
  });
  it("says how many can be held where how many they have did not load, and lets the server decide", () => {
    expect(stands(freeze, has({ coins: 99, held: null }))).toEqual({ is: "buy", line: "Covers a day you miss. You can hold 3." });
  });
});

/* Coins that are spent stay spent: the ledger is only ever added to. So it is asked once. */
describe("before it is bought", () => {
  it("says what happens when it is theirs, and what is left", () => {
    expect(buyWords(pose, 9, 1)).toEqual({ what: "He goes straight on as your picture. The one you have now stays in your list.", cost: "8 of your 9 coins. That leaves 1." });
    expect(buyWords(freeze, 14, 0).cost).toBe("That’s all 14 of your coins.");
    /* a frozen day never counts, and it says so where it is sold */
    expect(buyWords(freeze, 20, 1).what).toBe("It covers one day you miss, by itself. That day isn’t counted, and your run goes on. You have 1 of 3.");
  });
  it("a purchase that did not go through never says the server's words", () => {
    expect(buyFailed("not enough coins")).toBe("Not enough coins yet.");
    for (const detail of ["PGRST301", "wrong price", "JWT expired", ""]) expect(buyFailed(detail)).toBe("That didn’t go through. Your coins are untouched.");
  });
  /* the server can spend them and its answer never arrive: "Your coins are untouched" was said of coins nobody had looked at */
  it("is never told their coins are untouched before somebody has looked, and one that did go through counts", () => {
    expect(buyFailed("", false)).toBe("That didn’t reach us. Look at your coins before you try again.");
    const row = (reason: string, kind = "spent") => ({ id: reason, kind, amount: 14, reason, earned_on: null, created_at: "2026-12-24T00:00:00Z" }) as CoinRow;
    const rows = [row(reasonFor(freeze)), row(reasonFor(pose)), row(reasonFor(freeze)), row(reasonFor(freeze), "earned")];
    expect([timesBought(rows, freeze), timesBought(rows, pose), timesBought([], freeze)]).toEqual([2, 1, 0]);
  });
});

describe("the moment it is theirs", () => {
  it("its row says so: a picture that it is on, a freeze how many they have", () => {
    expect(gotWords(pose, null)).toBe("It’s yours, and it’s your picture now.");
    expect(gotWords(freeze, 2)).toBe("It’s yours. You have 2 of 3.");
    /* where how many they have did not load, no number is made up */
    expect(gotWords(freeze, null)).toBe(FREEZE_BOUGHT);
  });
});

describe("the Shop's page", () => {
  const strip = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const page = strip("app/shop/page.tsx");
  const thing = strip("components/shop/Thing.tsx");

  it("sends the price that was on the key, once, and only from the sheet that asked", () => {
    expect(page.match(/spendCoins\(/g)).toHaveLength(1);
    expect(page).toMatch(/spendCoins\(reasonFor\(item\), item\.price\)/);
    expect(page).toMatch(/onBuy=\{\(\) => setAsked\(item\)\}/);
    expect(page).toMatch(/<BuySheet item=\{asked\}[^>]*onBuy=\{\(\) => buy\(asked\)\}/);
    /* the key is down with its dots until the server has answered, and down in grey while there is no network to ask it on (lib/no-network.test.ts) */
    expect(thing).toMatch(/<Key busy=\{busy\} disabled=\{off\} onClick=\{\(\) => void onBuy\(\)/);
  });
  it("never guesses a balance: nothing can be pressed until it is read, and one that did not come is not a nought", () => {
    expect(page).toMatch(/const coins = ledger && balance\(ledger\);/);
    expect(page).toMatch(/state=\{has \? stands\(item, has\) : failed \? unread\(item, worn\) : null\}/);
    expect(thing).toMatch(/if \(!state\) return <Skeleton/);
    expect(thing).toMatch(/case "unread": return <Key tone="plain" size="s" disabled/);
    expect(page).toMatch(/setLedger\(null\); setFailed\(true\)/);
    /* what somebody would worry about here is their coins, and it is said in one line over the things */
    expect(page).toMatch(/\{failed \? <ErrorLine [^>]*onRetry=\{\(\) => void load\(\)\}>\{`\$\{readFailure\("Your coins"\)\.title\}\. They’re safe\.`\}<\/ErrorLine> : null\}\s*<ul /);
  });
  it("puts a pose on as it is bought, and tells somebody who cannot see that", () => {
    expect(page).toMatch(/if \(item\.kind === "cosmetic"\) wear\(item\.id\);/);
    expect(page).toMatch(/got=\{got === item\.id \? gotWords\(item, held\) : null\}/);
    expect(page).toMatch(/<p role="status" className="sr-only">\{got \?/);
    expect(SHOP_PICTURE.bought).toBe("It’s yours, and it’s your picture now.");
    expect(FREEZE_BOUGHT).toBe("A day off is yours. It’ll wait until you need it.");
  });
  it("says nothing that suggests money buys coins", () => {
    for (const s of [page, thing, strip("lib/shop.ts"), strip("components/shop/Purse.tsx")]) expect(s).not.toMatch(/A\$|\$\d|[Gg]et more coins|top up|Premium/);
  });
});
