import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { RECORD, WEAR, isWear } from "@/components/demos/wear/things";
import {
  ALL_OF_IT,
  ASK_FOR,
  EVERYWHERE,
  FREEZE_BOUGHT,
  PLACES,
  POSE_STAGE,
  SHOP,
  SHOP_PICTURE,
  buyFailed,
  cameFrom,
  canBuy,
  firstUp,
  gotWords,
  inShop,
  itemById,
  keyNow,
  lineOf,
  newsOf,
  ownedFrom,
  reasonFor,
  sellsFrom,
  stands,
  theirs,
  timesBought,
} from "./shop";
import type { CoinRow } from "./coins";

const freeze = itemById("streak_freeze")!;
const pose = itemById("pose_speaking")!;
const glasses = itemById("wear_glasses")!;
const beanie = itemById("wear_beanie")!;
const vinyl = itemById("wear_vinyl")!;
/** what there is before the server has prices for what he can wear */
const FEW = inShop(false);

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
      expect(["utility", "cosmetic", "wear"]).toContain(item.kind);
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
  const read = (file: string) => readFileSync(`supabase/migrations/${file}.sql`, "utf8");
  const bare = (sql: string) => sql.replace(/--.*$/gm, "");
  const seeded = (sql: string) => {
    const seed = bare(sql).match(/insert into public\.shop_prices[^;]*values([^;]*?)on conflict/i)?.[1] ?? "";
    return [...seed.matchAll(/\(\s*'([^']+)'\s*,\s*(\d+)\s*\)/g)].map((m) => [m[1], Number(m[2])]);
  };
  const sql = read("0015_shop_prices");
  const code = bare(sql);
  const wear = read("0045_things_to_wear");
  const listed = (items: typeof SHOP) => Object.fromEntries(items.map((item) => [reasonFor(item), item.price]));

  it("seeds shop_prices with exactly lib/shop.ts's items and prices: what it has had since 0015, and what he can wear in 0045", () => {
    expect(Object.fromEntries(seeded(sql))).toEqual(listed(FEW));
    expect(seeded(sql)).toHaveLength(FEW.length);
    expect(Object.fromEntries(seeded(wear))).toEqual(listed(SHOP.filter((i) => i.kind === "wear")));
    expect(seeded(wear)).toHaveLength(8);
  });

  it("changes nothing in 0045 but those eight rows", () => {
    expect(bare(wear).split(";").map((s) => s.trim()).filter(Boolean)).toHaveLength(1);
    expect(bare(wear).trim()).toMatch(/^insert into public\.shop_prices \(reason, price\) values/i);
  });

  /* The Shop finds out what has a price by asking for one of them for nothing. It must never be able to buy it. */
  it("can be asked for a thing for no coins, and refuses it before it touches a coin", () => {
    expect(ASK_FOR).toEqual({ reason: "shop:wear_moustache", amount: 0 });
    expect(code).toMatch(/price integer not null check \(price > 0\)/i);
    const body = code.match(/create or replace function public\.spend_coins\([\s\S]*?\$\$;/i)?.[0] ?? "";
    expect(body.indexOf("'unknown item'")).toBeGreaterThan(0);
    expect(body.indexOf("'unknown item'")).toBeLessThan(body.indexOf("'wrong price'"));
    expect(body.indexOf("'wrong price'")).toBeLessThan(body.indexOf("insert into public.coin_ledger"));
    expect([sellsFrom("wrong price"), sellsFrom("unknown item"), sellsFrom("not signed in"), sellsFrom("offline"), sellsFrom("")]).toEqual([true, false, null, null, null]);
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

  it("refuses a second purchase of a picture or a thing to wear, and still sells a day off again (0046)", () => {
    const next = bare(read("0046_owned_once"));
    const body = next.match(/create or replace function public\.spend_coins\([\s\S]*?\$\$;/i)?.[0] ?? "";
    expect(body).toMatch(/shop:streak_freeze/);
    expect(body).toMatch(/already owned/);
    expect(body.indexOf("for update")).toBeLessThan(body.indexOf("already owned"));
    expect(body.indexOf("already owned")).toBeLessThan(body.indexOf("insert into public.coin_ledger"));
    expect(next).toMatch(/grant execute on function public\.spend_coins\(text, integer\) to authenticated;/i);
    expect(read("0046_owned_once")).not.toMatch(/drop|delete/i);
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
/* What Demos can wear (components/demos/wear): sold here, drawn there, and never one without the other. */
describe("what he can wear", () => {
  const things = SHOP.filter((i) => i.kind === "wear");
  it("is a thing with a drawing, each, and every drawing is sold", () => {
    expect(things.map((i) => i.id).sort()).toEqual(Object.keys(WEAR).sort());
    for (const { id } of things) if (isWear(id)) {
      const { on, place, box, vinyl: colours } = WEAR[id];
      expect(box.split(" ").map(Number).every(Number.isFinite), id).toBe(true);
      expect(place === "record" ? colours?.length : on.length, id).toBeTruthy();
      /* any number of him may be on a page, so nothing in a drawing may have a name; and a phone paints flat colours again for nothing */
      expect(on, id).not.toMatch(/\bid=|url\(|<(?:mask|filter|linearGradient|radialGradient)\b/);
    }
  });
  it("is seen on the dark shelf in its own colours: each one lifted there is one its drawing has, and nothing has a line of light round it", () => {
    /* In the dark a thing drawn as dark as the paper of its key is lifted by the colour it is drawn in (app/look/shop.css). A drawing that changed that colour would go dark again and say nothing, so every colour named there has to be in the drawing. A rim of light round all twelve made the shelf a sheet of stickers (31 Dec). */
    const css = readFileSync("app/look/shop.css", "utf8");
    const lifted = [...css.matchAll(/\[data-thing="(wear_[a-z]+)"\] (?:circle)?\[(fill|stroke|r)="([^"]+)"\]/g)];
    expect(lifted.map(([, id]) => id).filter((id, i, all) => all.indexOf(id) === i).sort()).toEqual(["wear_glasses", "wear_hat", "wear_moustache", "wear_vinyl"]);
    for (const [, id, how, what] of lifted) if (isWear(id)) expect(WEAR[id].vinyl ? RECORD : WEAR[id].on, `${id} ${how} ${what}`).toContain(`${how}="${what}"`);
    expect(css).not.toMatch(/drop-shadow|filter:/);
  });
  it("stands first, the least first, then his pictures, the record, and a day off", () => {
    const him = things.filter((i) => isWear(i.id) && WEAR[i.id].place !== "record");
    expect(SHOP.slice(0, him.length)).toEqual([...him].sort((a, b) => a.price - b.price));
    expect(SHOP.slice(him.length).map((i) => i.id)).toEqual(["pose_speaking", "pose_workout", "pose_celebrate", "wear_vinyl", "streak_freeze"]);
  });
  it("is not there at all until the server has prices for it: nothing grey, and no soon", () => {
    expect(FEW.map((i) => i.id)).toEqual(["pose_speaking", "pose_workout", "pose_celebrate", "streak_freeze"]);
    expect(inShop(true)).toBe(SHOP);
  });
  it("goes on with one key and comes off with it, and costs nothing either way", () => {
    const has = { coins: 0, owned: ownedFrom([spend("shop:wear_beanie")]), held: 0, worn: null };
    expect(stands(beanie, { ...has, on: ["wear_beanie"] })).toEqual({ does: "off", says: "Take it off" });
    expect(stands(beanie, { ...has, on: [] })).toEqual({ does: "wear", says: "Put it on" });
    /* on this phone and not in the ledger is not theirs */
    expect(stands(beanie, { ...has, coins: 13, owned: ownedFrom([]), on: ["wear_beanie"] })).toEqual({ does: "buy", says: "Get it for 13 coins" });
    expect(theirs(beanie, has)).toBe(true);
  });
  it("is them, where there are two of it", () => {
    const has = { coins: 9, owned: ownedFrom([spend("shop:wear_glasses")]), held: 0, worn: null };
    expect(SHOP.filter((i) => i.pair).map((i) => i.id)).toEqual(["wear_glasses", "wear_phones"]);
    expect([stands(glasses, { ...has, owned: ownedFrom([]) }).says, stands(glasses, has).says, stands(glasses, { ...has, on: ["wear_glasses"] }).says]).toEqual(["Get them for 9 coins", "Put them on", "Take them off"]);
    expect(keyNow({ at: stands(glasses, has), online: true, busy: false, again: false, resting: true, pair: glasses.pair }).says).toBe("They’re yours");
  });
  it("says once that he has it on everywhere, and of a record what has changed", () => {
    const none = { owned: ownedFrom([]) }, one = { owned: ownedFrom([spend("shop:wear_moustache")]) }, blue = { owned: ownedFrom([spend("shop:wear_vinyl")]) };
    expect(newsOf(beanie, none)).toBe(EVERYWHERE.him);
    expect(newsOf(glasses, blue)).toBe(EVERYWHERE.pair);
    expect(newsOf(glasses, one)).toBeNull();
    expect(newsOf(vinyl, one)).toBe(EVERYWHERE.record);
    expect([newsOf(pose, none), newsOf(freeze, none)]).toEqual([null, null]);
    expect([gotWords(beanie, null), gotWords(glasses, null)]).toEqual(["It’s yours, and it’s on.", "They’re yours, and they’re on."]);
  });
});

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
 * The key under the mirror (app/shop/page.tsx): there is one of them, and the words on it
 * have the whole of where the thing in the mirror stands.
 */
describe("the one key", () => {
  const none = ownedFrom([]);
  const mine = ownedFrom([spend("shop:pose_speaking")]);
  const has = (over: Partial<Parameters<typeof stands>[1]> = {}) => ({ coins: 9, owned: none, held: 1, worn: null, ...over });

  it("says the deed and its price, or how far off it is", () => {
    expect(stands(pose, has())).toEqual({ does: "buy", says: "Get it for 8 coins" });
    expect(stands(freeze, has())).toEqual({ does: null, says: "5 more coins to go" });
    expect(stands(freeze, has({ coins: 13 })).says).toBe("1 more coin to go");
    expect(stands(freeze, has({ coins: 14 }))).toEqual({ does: "buy", says: "Get it for 14 coins" });
  });
  it("wears it once it is theirs, whatever they have left, and has nothing to do once it is on", () => {
    expect(stands(pose, has({ coins: 0, owned: mine }))).toEqual({ does: "wear", says: "Wear it" });
    expect(stands(pose, has({ coins: 0, owned: mine, worn: pose.id }))).toEqual({ does: null, says: "That’s you now" });
    /* wearing one does not make another worn, and nothing unowned is ever worn */
    expect(stands(pose, has({ owned: mine, worn: "pose_celebrate" })).does).toBe("wear");
    expect(stands(pose, has({ worn: pose.id })).does).toBe("buy");
  });
  it("sells no more days off than there is room for, and lets the server decide where how many did not load", () => {
    expect(stands(freeze, has({ coins: 99, held: 3 }))).toEqual({ does: null, says: "You have all 3" });
    expect(stands(freeze, has({ coins: 99, held: null })).does).toBe("buy");
  });
  it("waits for their coins, and for a signal where it would spend them; wearing one needs neither", () => {
    const now = (over: Partial<Parameters<typeof keyNow>[0]> = {}) => keyNow({ at: stands(pose, has()), online: true, busy: false, again: false, resting: false, ...over });
    expect(now()).toEqual({ says: "Get it for 8 coins", down: false });
    expect(now({ at: null })).toEqual({ says: "One moment", down: true });
    expect(now({ online: false })).toEqual({ says: "Needs a signal", down: true });
    expect(now({ at: { does: "wear", says: "Wear it" }, online: false }).down).toBe(false);
  });
  it("is the same thing once more where it did not go through, and rests once it did", () => {
    const now = (over: Partial<Parameters<typeof keyNow>[0]> = {}) => keyNow({ at: stands(freeze, has({ coins: 40 })), online: true, busy: false, again: false, resting: false, ...over });
    expect(now({ again: true })).toEqual({ says: "Try again", down: false });
    expect(now({ at: null, again: true })).toEqual({ says: "Try again", down: false });
    /* a thumb still pressing bought a second day off with the first */
    expect(now({ resting: true })).toEqual({ says: "It’s yours", down: true });
  });
  it("a tile has a tick once there is nothing left of it to get", () => {
    expect([theirs(pose, has()), theirs(pose, has({ owned: mine })), theirs(freeze, has({ held: 2 })), theirs(freeze, has({ held: PLACES })), theirs(freeze, has({ held: null }))]).toEqual([false, true, false, true, false]);
  });
});

describe("the line under its name", () => {
  it("says what it is, each its own, and never whose: trying one on after another moves nothing", () => {
    expect(lineOf(freeze, 1)).toBe("Covers a day you miss. You have 1 of 3.");
    expect(lineOf(freeze, null)).toBe("Covers a day you miss. You can hold 3.");
    const all = SHOP.map((i) => lineOf(i, 0)), poses = SHOP.filter((i) => i.kind === "cosmetic").map((i) => lineOf(i, 0));
    expect(new Set(all).size).toBe(all.length);
    for (const line of poses) expect(line).toMatch(/^Your picture, .*[.]$/);
  });
  it("stops at what a day off is once every place is full: the moons and the key both say the 3", () => {
    expect(lineOf(freeze, PLACES)).toBe("Covers a day you miss.");
    expect(lineOf(freeze, PLACES - 1)).toBe(`Covers a day you miss. You have ${PLACES - 1} of ${PLACES}.`);
  });
  it("never says the name again: no line has a word of its name in it but a small one", () => {
    /* "The moustache / A false moustache." said the name twice with one adjective (31 Dec). A picture's line begins "Your picture", which its name does not say. */
    for (const item of SHOP) {
      const named = item.name.toLowerCase().match(/[a-z]{4,}/g) ?? [];
      for (const word of named) expect(item.blurb.toLowerCase(), item.id).not.toContain(word);
    }
  });
});

describe("what is in the mirror as it opens", () => {
  const all = (...ids: string[]) => ownedFrom(ids.map((id) => spend(`shop:${id}`)));
  const has = (over: Partial<Parameters<typeof firstUp>[0]> = {}) => ({ coins: 9, owned: all(), held: 0, worn: null, ...over });
  const POSES = ["pose_speaking", "pose_workout", "pose_celebrate"], WEARS = SHOP.filter((i) => i.kind === "wear").map((i) => i.id);
  it("is the one they pressed to get here, whatever they can pay, and only if it is there", () => {
    expect(firstUp(has({ coins: 0 }), "pose_celebrate").id).toBe("pose_celebrate");
    expect(firstUp(has(), "pose_unknown").id).toBe("wear_moustache");
    expect(firstUp(has(), "wear_hat", FEW).id).toBe("pose_speaking");
  });
  it("is what their coins are nearest to, and never one there is nothing left of", () => {
    expect(firstUp(has()).id).toBe("wear_moustache");
    expect(firstUp(has({ owned: all("wear_moustache") })).id).toBe("pose_speaking");
    expect(firstUp(has({ owned: all("pose_speaking") }), null, FEW).id).toBe("pose_workout");
    expect(firstUp(has({ owned: all(...POSES), worn: "pose_workout" }), null, FEW).id).toBe("streak_freeze");
  });
  it("is what is on, once they have it all", () => {
    const full = { owned: all(...POSES, ...WEARS), held: 3 };
    expect(firstUp(has({ ...full, on: ["wear_hat", "wear_glasses"] })).id).toBe("wear_glasses");
    expect(firstUp(has({ ...full, worn: "pose_celebrate" })).id).toBe("pose_celebrate");
    expect(firstUp(has({ owned: all(...POSES), held: 3, worn: "photo" }), null, FEW).kind).toBe("cosmetic");
    expect(ALL_OF_IT).toBe("That’s everything. I look magnificent.");
  });
});

describe("when it does not go through", () => {
  it("never says the server's words", () => {
    expect(buyFailed("not enough coins")).toBe("Not enough coins yet.");
    for (const detail of ["PGRST301", "wrong price", "JWT expired", ""]) expect(buyFailed(detail)).toBe("That didn’t go through. Your coins are untouched.");
  });
  /* the server can spend them and its answer never arrive: "Your coins are untouched" was said of coins nobody had looked at */
  it("is never told their coins are untouched before somebody has looked, and one that did go through counts", () => {
    expect(buyFailed("", false)).toBe("That didn’t go through. Check your coins, then try again.");
    const row = (reason: string, kind = "spent") => ({ id: reason, kind, amount: 14, reason, earned_on: null, created_at: "2026-12-24T00:00:00Z" }) as CoinRow;
    const rows = [row(reasonFor(freeze)), row(reasonFor(pose)), row(reasonFor(freeze)), row(reasonFor(freeze), "earned")];
    expect([timesBought(rows, freeze), timesBought(rows, pose), timesBought([], freeze)]).toEqual([2, 1, 0]);
  });
});

describe("the moment it is theirs", () => {
  it("is said to somebody who cannot see it: a picture that it is on, a day off how many they have", () => {
    expect(gotWords(pose, null)).toBe("It’s yours, and it’s your picture now.");
    expect(gotWords(freeze, 2)).toBe("A day off is yours. You have 2 of 3.");
    /* where how many they have did not load, no number is made up */
    expect(gotWords(freeze, null)).toBe(FREEZE_BOUGHT);
  });
});

/* Pressed, the coins say where they came from, and what they say adds up to what was pressed. */
describe("where the coins came from", () => {
  let n = 0;
  const at = (day: number) => new Date(Date.UTC(2026, 11, day, 9, n++ % 60)).toISOString();
  const paid = (day: number, reason = "streak_day", amount = 1): CoinRow => ({ id: `p${n}`, kind: "earned", amount, reason, earned_on: `2026-12-${String(day).padStart(2, "0")}`, created_at: at(day) });
  const bought = (day: number, amount = 8): CoinRow => ({ id: `b${n}`, kind: "spent", amount, reason: "shop:pose_speaking", earned_on: null, created_at: at(day) });
  const run = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => paid(from + i));

  it("is a coin a day, and two more for coming back", () => {
    expect(cameFrom(run(1, 12))).toBe("12 days you spoke, a coin each.");
    expect(cameFrom([paid(1)])).toBe("1 day you spoke, a coin each.");
    expect(cameFrom([...run(1, 10), paid(10, "comeback", 2)])).toBe("10 days you spoke, and 2 for coming back.");
    expect(cameFrom([...run(1, 3), paid(3, "challenge_week", 1)])).toBe("3 days you spoke, and 1 more.");
  });
  it("is what was left, and what has come since something was bought", () => {
    expect(cameFrom([...run(1, 8), bought(9), ...run(10, 18)])).toBe("9 days you spoke since you last bought.");
    expect(cameFrom([...run(1, 12), bought(12), ...run(13, 17)])).toBe("4 left over, then 5 days you spoke.");
    expect(cameFrom([...run(1, 12), bought(12), ...run(13, 14), paid(14, "comeback", 2)])).toBe("4 left over, and 4 since.");
    expect(cameFrom([...run(1, 12), bought(12)])).toBe("4 left over from last time.");
  });
  it("is told how to get the next one where there are none", () => {
    expect(cameFrom([])).toBe("None yet. Talk today for the first one.");
    expect(cameFrom([...run(1, 8), bought(9)])).toBe("All spent. Talk today for the next one.");
  });
});

describe("the Shop's page", () => {
  const strip = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const page = strip("app/shop/page.tsx");

  it("sends the price that was on the key, from one place, and a press buys once", () => {
    /* and the one that asks for a thing for no coins, which buys nothing */
    expect(page.match(/spendCoins\(/g)).toHaveLength(2);
    expect(page).toMatch(/spendCoins\(reasonFor\(item\), item\.price\)/);
    expect(page).toMatch(/spendCoins\(ASK_FOR\.reason, ASK_FOR\.amount\)/);
    /* the key is down with its dots from the press until the server has answered, and rests before it offers them another of the same */
    expect(page).toMatch(/async function buy\(item: ShopItem, since: number \| null = null\) \{\s*setBusy\(true\);/);
    expect(page).toMatch(/<Key [^\n]*busy=\{busy\} disabled=\{down && !busy && !resting\}/);
    expect(page).toMatch(/if \(!seen \|\| !at \|\| resting\) return;/);
  });
  it("spends nothing on a second try until it has read whether the first went through", () => {
    /* the answer was lost and so was the look after it: "Try again" would have bought the same picture twice */
    const again = page.slice(page.indexOf("async function spend("), page.indexOf("spendCoins(reasonFor("));
    expect(again).toMatch(/const first = await readable\(fetchWholeLedger\);\s*if \(!first\.ok\) return \{ says: buyFailed\("", since === null\), since \};\s*if \(since !== null && timesBought\(first\.data, item\) > since\) return null;/);
    /* the server never asks whether it is theirs already: with the Shop open on two phones the same hat was paid for twice */
    expect(again).toMatch(/if \(since === null && item\.kind !== "utility" && ownedFrom\(first\.data\)\.ids\.has\(item\.id\)\) \{ setLedger\(first\.data\); return "had"; \}/);
    expect(page).toMatch(/if \(answer === "had"\) \{[\s\S]{0,160}return setNews\(HAD_IT\);/);
    expect(page).toMatch(/return \{ says: buyFailed\(res\.detail, sure\), since: sure \? null : before \};/);
    expect(page).toMatch(/again: \(\) => void buy\(item, answer\.since\)/);
  });
  it("never guesses a balance: nothing can be bought until it is read, and one that did not come is not a nought", () => {
    expect(page).toMatch(/const coins = ledger && balance\(ledger\);/);
    expect(page).toMatch(/const at = has && seen \? stands\(seen, has\) : null;/);
    expect(page).toMatch(/setLedger\(null\); setFailed\(true\)/);
    const purse = strip("components/shop/Purse.tsx");
    expect(purse).toMatch(/if \(coins === null\) return <p /);
    expect(purse).toMatch(/failed \? <Unknown label="Your coins didn’t load" \/> : /);
  });
  /* The answer came back while the coins were still going down, so a day off was in its place before it was paid for, and then there were two. */
  it("counts a thing once: what the server has made of it is read after the mirror has gone over, and never a read from before", () => {
    const buying = page.slice(page.indexOf("async function buy("), page.indexOf("/* the one key:"));
    expect(buying.match(/void load\(true\)/g)).toHaveLength(1);
    expect(buying).toMatch(/playSound\("ding"\); setNews\(said\); setBusy\(false\); void load\(true\); \}/);
    expect(buying.indexOf("asked.current++;")).toBeLessThan(buying.indexOf("setLedger("));
    expect(page).toMatch(/if \(mine !== asked\.current\) return;\s*if \(freezes\.ok\) setHeld\(freezes\.data\.equipped\);\s*setLedger\(rows\.data\);/);
  });
  it("asks once a visit what can be sold, never for a guest, and never again after a yes", () => {
    expect(page).toMatch(/if \(!asking \|\| !who \|\| who\.is_anonymous\) return null;\s*asking = false;/);
    expect(page).toMatch(/if \(before\) return;\s*void askWhatSells\(\)/);
  });
  it("puts a thing on as it is bought, and tells somebody who cannot see that", () => {
    expect(page).toMatch(/if \(item\.kind === "wear"\) dress\(item, false\);\s*else if \(item\.kind === "cosmetic"\) wear\(item\.id\);/);
    expect(page).toMatch(/<p role="status" className="sr-only">\{got \?/);
    expect(SHOP_PICTURE.bought).toBe("It’s yours, and it’s your picture now.");
    expect(FREEZE_BOUGHT).toBe("A day off is yours. It’ll wait until you need it.");
  });
  it("draws him in the booth in the same pose as the picture he becomes, and as his tile: one place says which, and both read it", () => {
    expect(strip("components/shop/ItemArt.tsx")).toMatch(/return POSE_STAGE\[id\] \? DRAWN\[POSE_STAGE\[id\]\] : DAY_OFF;/);
    for (const file of ["Mirror", "ItemArt"]) expect(strip(`components/shop/${file}.tsx`), file).toMatch(/looksOf\((?:item\?\.)?id\)/);
  });
  it("says nothing that suggests money buys coins", () => {
    for (const s of [page, ...["lib/shop.ts", "components/shop/Purse.tsx", "components/shop/Tiles.tsx", "components/shop/Mirror.tsx", "components/shop/ItemArt.tsx"].map(strip)]) expect(s).not.toMatch(/A\$|\$\d|[Gg]et more coins|top up|Premium/);
  });
});
