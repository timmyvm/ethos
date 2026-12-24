/**
 * The shop (DECISIONS #90 reopened on Timothy's call, 11 Aug): what coins are
 * for. It sells nothing Premium sells.
 *
 * One rule shapes the whole list: **money never buys
 * stars, streaks, or scores.** Coins aren't money (they're earned by
 * speaking, one per day) but the rule behind it still applies. Nothing
 * here buys a number. Freezes buy *convenience* (a day you protected,
 * which is why a frozen day still doesn't count toward the streak), and
 * poses buy *nothing at all*, which is what makes them the safest thing
 * in the shop.
 *
 * Prices anchor to #78: one coin a day, so 14 = about two weeks of
 * practice. That was fixed before the shop existed precisely so the
 * first item couldn't be trivially affordable on day one.
 */

import type { CoinRow } from "./coins";
import { MAX_EQUIPPED_FREEZES } from "./streak";

type ShopKind = "utility" | "cosmetic";

export interface ShopItem {
  id: string;
  name: string;
  price: number;
  kind: ShopKind;
  blurb: string;
}

/** Ledger reason for a purchase. Matches the `^shop:[a-z0-9_-]+$` guard. */
export function reasonFor(item: ShopItem): string {
  return `shop:${item.id}`;
}

/**
 * What the Shop says about a pose. A pose is a picture (#488): bought, it is worn as
 * yours, which every screen that shows a picture of you draws (lib/picture.ts). Each
 * is said once, on its row: what it is for, that it is yours, that it is on; and
 * `bought` is what somebody hears who cannot see the row change.
 */
export const SHOP_PICTURE = {
  blurb: "Wear it as your picture.",
  yours: "It’s yours.",
  worn: "Your picture now.",
  bought: "It’s yours, and it’s your picture now.",
} as const;
/** The same for a day off, which the code and the ledger still call a freeze. "Streak freeze" is another app's name for it. */
export const FREEZE_BOUGHT = "A day off is yours. It’ll wait until you need it.";
const FREEZE = "Covers a day you miss.";

export const SHOP: ShopItem[] = [
  {
    id: "streak_freeze",
    name: "A day off",
    price: 14,
    kind: "utility",
    blurb: `${FREEZE} You can hold ${MAX_EQUIPPED_FREEZES}.`,
  },
  {
    /*
     * The id is a ledger key, kept for the reason `pose_workout` keeps
     * its own (below). The name was "Demos, mid-sentence" until #496:
     * since #490 "mid-sentence" is the app's word for the pause that
     * does not count, so a pose wearing it read as a fault. Talking is
     * what the pose shows.
     */
    id: "pose_speaking",
    name: "Demos, talking",
    price: 8,
    kind: "cosmetic",
    blurb: SHOP_PICTURE.blurb,
  },
  {
    /*
     * The id is a LEDGER key (it is written into the coin ledger when
     * somebody buys it), so it stays `pose_workout` for the same reason
     * routes keep "rep" (#164): nobody reads it aloud, and renaming it
     * would orphan every purchase. The art it points at is the part a
     * user sees: once a panda lifting a dumbbell (#249), then a stopwatch
     * the stage never drew, and now the alarm-clock pose, worn as a
     * picture since #488.
     */
    id: "pose_workout",
    name: "Demos, on the clock",
    price: 8,
    kind: "cosmetic",
    blurb: SHOP_PICTURE.blurb,
  },
  {
    id: "pose_celebrate",
    name: "Demos, celebrating",
    price: 12,
    kind: "cosmetic",
    blurb: SHOP_PICTURE.blurb,
  },
];

export function itemById(id: string): ShopItem | undefined {
  return SHOP.find((i) => i.id === id);
}

/**
 * The pose a bought cosmetic is. It is worn as your picture (#488): his
 * head and shoulders in a coin, on a ground no other pose has
 * (lib/picture.ts `DRAWN`), and the Shop's slot draws that same coin
 * (`components/shop/ItemArt.tsx`), so what you buy is what you wear.
 */
export type StagePose = "speaking" | "clock" | "celebrate";
export const POSE_STAGE: Record<string, StagePose> = {
  pose_speaking: "speaking",
  pose_workout: "clock", // "the alarm-clock pose", Practice's boss
  pose_celebrate: "celebrate",
};

interface Owned {
  /** Item ids bought at least once. */
  ids: Set<string>;
  /** Freezes bought, which the freeze balance has to know about. */
  freezes: number;
}

/**
 * What's owned, read off the ledger rather than a separate table: same
 * property that makes coins safe to re-sync: derived, never incremented,
 * so a dropped write heals instead of double-granting.
 *
 * A spend proves a purchase only when it is for an item on sale and paid
 * its price in full. Until migration 0015, spend_coins charged whatever
 * amount the caller sent, so the ledger can hold a one-coin freeze; that
 * row proves nothing. No price has ever changed; if one rises, purchases
 * made at the old price have to keep counting here.
 */
export function ownedFrom(
  ledger: { kind: string; reason: string; amount: number }[]
): Owned {
  const ids = new Set<string>();
  let freezes = 0;
  for (const row of ledger) {
    if (row.kind !== "spent" || !row.reason.startsWith("shop:")) continue;
    const item = itemById(row.reason.slice(5));
    if (!item || row.amount < item.price) continue;
    ids.add(item.id);
    if (item.id === "streak_freeze") freezes++;
  }
  return { ids, freezes };
}

/**
 * Can this be bought right now? Cosmetics are once-only; freezes are
 * capped by how many you can equip, so the shop refuses the sale rather
 * than taking coins for something that evaporates.
 */
export function canBuy(
  item: ShopItem,
  balance: number,
  owned: Owned,
  freezesEquipped: number,
  maxFreezes: number
): { ok: boolean; reason?: string } {
  if (item.kind === "cosmetic" && owned.ids.has(item.id)) {
    return { ok: false, reason: "Owned" };
  }
  if (item.id === "streak_freeze" && freezesEquipped >= maxFreezes) {
    return { ok: false, reason: `${maxFreezes} of ${maxFreezes} held` };
  }
  if (balance < item.price) {
    return { ok: false, reason: `${item.price - balance} more coins` };
  }
  return { ok: true };
}

/* ------------------------------------------------- what a row in the Shop says */

/** Where one thing stands with somebody. `is` is what its key does, `off` is said under a key that is down, and `line` is its second line. */
export type Stands =
  | { is: "buy" | "wear" | "worn" | "unread"; line: string }
  | { is: "short" | "full"; line: string; off: string };

interface Has {
  coins: number;
  owned: Owned;
  /** freezes they are holding, or null where that did not load */
  held: number | null;
  /** the picture they wear, by its id */
  worn: string | null;
}

export function stands(item: ShopItem, { coins, owned, held, worn }: Has): Stands {
  if (item.kind === "cosmetic" && owned.ids.has(item.id)) return worn === item.id ? { is: "worn", line: SHOP_PICTURE.worn } : { is: "wear", line: SHOP_PICTURE.yours };
  const line = item.kind === "cosmetic" || held === null ? item.blurb : `${FREEZE} You have ${held} of ${MAX_EQUIPPED_FREEZES}.`;
  const may = canBuy(item, coins, owned, held ?? 0, MAX_EQUIPPED_FREEZES);
  if (may.ok) return { is: "buy", line };
  return held !== null && item.id === "streak_freeze" && held >= MAX_EQUIPPED_FREEZES ? { is: "full", line, off: `all ${MAX_EQUIPPED_FREEZES} held` } : { is: "short", line, off: `${item.price - coins} to go` };
}

/** The same while their coins could not be read: what it is and what it costs were never the server's to say, and the picture they have on is this phone's. */
export const unread = (item: ShopItem, worn: string | null): Stands => (worn === item.id ? { is: "worn", line: SHOP_PICTURE.worn } : { is: "unread", line: item.blurb });

/** Before it is bought: what happens when it is theirs, and what it leaves. */
export function buyWords(item: ShopItem, coins: number, held: number | null): { what: string; cost: string } {
  const left = coins - item.price;
  return {
    what: item.kind === "cosmetic" ? "He goes straight on as your picture. The one you have now stays in your list." : `It covers one day you miss, by itself. That day isn’t counted, and your run goes on.${held ? ` You have ${held} of ${MAX_EQUIPPED_FREEZES}.` : ""}`,
    cost: left > 0 ? `${item.price} of your ${coins} coins. That leaves ${left}.` : `That’s all ${coins} of your coins.`,
  };
}

/** What its row says the moment it is theirs, until they do something else here. */
export const gotWords = (item: ShopItem, held: number | null): string => (item.kind === "cosmetic" ? SHOP_PICTURE.bought : held === null ? FREEZE_BOUGHT : `It’s yours. You have ${held} of ${MAX_EQUIPPED_FREEZES}.`);

/** Over the key while there is no network to buy it on: it is down, and comes up by itself. */
export const BUY_OFFLINE = "You’re offline. Your coins are untouched.";

/** How many times this has been bought, by what the server has written down. */
export const timesBought = (rows: readonly CoinRow[], item: ShopItem): number => rows.filter((r) => r.kind === "spent" && r.reason === reasonFor(item)).length;

/** What a purchase that did not go through says. The server's own words never reach anybody. `sure`: their coins have been read since, so nothing is said of them that is only likely. */
export const buyFailed = (detail: string, sure = true): string => (detail === "not enough coins" ? "Not enough coins yet." : sure ? "That didn’t go through. Your coins are untouched." : "That didn’t reach us. Look at your coins before you try again.");
