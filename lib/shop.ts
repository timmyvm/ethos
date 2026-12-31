/**
 * The shop (DECISIONS #90 reopened on Timothy's call, 11 Aug): what coins are
 * for. It sells nothing Premium sells.
 *
 * One rule shapes the whole list: **money never buys
 * stars, streaks, or scores.** Coins aren't money (they're earned by
 * speaking, one per day) but the rule behind it still applies. Nothing
 * here buys a number. Freezes buy *convenience* (a day you protected,
 * which is why a frozen day still doesn't count toward the streak), and
 * a picture, a hat and a blue record buy *nothing at all*, which is what
 * makes them the safest things in the shop.
 *
 * Prices anchor to #78: one coin a day, so 14 = about two weeks of
 * practice. That was fixed before the shop existed precisely so the
 * first item couldn't be trivially affordable on day one.
 */

import { WEAR, isWear, type WearId } from "@/components/demos/wear/things";
import type { CoinRow } from "./coins";
import { MAX_EQUIPPED_FREEZES } from "./streak";

/** a day off; a picture of them; and a thing Demos then has on wherever he is himself (components/demos/wear) */
type ShopKind = "utility" | "cosmetic" | "wear";

export interface ShopItem {
  id: string;
  name: string;
  price: number;
  kind: ShopKind;
  /** one line under its name, and it never says the name again: a picture is said to be one, a day off to be what it is for, and of a thing he wears he says the one thing its name leaves out, which is true of its drawing */
  blurb: string;
  /** there are two of it, as with glasses: every line that would say "it" says "them" */
  pair?: true;
}

/** Ledger reason for a purchase. Matches the `^shop:[a-z0-9_-]+$` guard. */
export function reasonFor(item: ShopItem): string {
  return `shop:${item.id}`;
}

/** What somebody hears who cannot see the mirror turn over: what they got, and that it is on them. */
export const SHOP_PICTURE = { bought: "It’s yours, and it’s your picture now." } as const;
/** The same for a day off, which the code and the ledger still call a freeze. "Streak freeze" is another app's name for it. */
export const FREEZE_BOUGHT = "A day off is yours. It’ll wait until you need it.";

/** One thing to wear: its id is also the name of its drawing, so nothing can be sold that is not drawn. */
const wear = (id: WearId, name: string, price: number, blurb: string, pair?: true): ShopItem => ({ id, name, price, kind: "wear", blurb, pair });

/** In the order they stand: what he can wear, the least first, the three pictures, the record, and a day off, which is not a thing, last. */
export const SHOP: ShopItem[] = [
  wear("wear_moustache", "The moustache", 5, "It’s false. Don’t tell anyone."),
  wear("wear_glasses", "The round glasses", 9, "They’re tortoiseshell, and for show.", true),
  wear("wear_bowtie", "The bow tie", 10, "It clips on."),
  wear("wear_beanie", "The beanie", 13, "It’s knitted, and my ears stay out."),
  wear("wear_scarf", "The long scarf", 16, "It reaches my feet, fringe and all."),
  wear("wear_phones", "The big headphones", 20, "They’re bigger than the pair I work in.", true),
  wear("wear_hat", "The jazz hat", 24, "It’s felt, and I wear it at an angle."),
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
    blurb: "Your picture, with a lot to say.",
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
    blurb: "Your picture, keeping time.",
  },
  {
    id: "pose_celebrate",
    name: "Demos, celebrating",
    price: 12,
    kind: "cosmetic",
    blurb: "Your picture, with both paws in the air.",
  },
  wear("wear_vinyl", "Midnight vinyl", 30, "Your record, in the darkest blue."),
  {
    id: "streak_freeze",
    name: "A day off",
    price: 14,
    kind: "utility",
    blurb: "Covers a day you miss.",
  },
];

/* ------------------------------------------------------------ what can be sold yet */

/**
 * The server sells only what has a price in it, and the prices of the things to wear are
 * a migration of their own (0045), so until that has been run they are not in the Shop at
 * all: nothing grey, and no "soon". The way to know is to ask for one of them for nothing.
 * No price is nought (the table will not hold one), so it can never be charged, and the
 * refusal says which it is. All eight come together, so one is asked for and no more.
 */
export const ASK_FOR = { reason: reasonFor(SHOP[0]), amount: 0 } as const;
/** What the refusal means: they have a price, they have none, or (null) nobody has said. */
export const sellsFrom = (detail: string): boolean | null => (detail === "wrong price" ? true : detail === "unknown item" ? false : null);
/** What is in the Shop. */
export const inShop = (sells: boolean): ShopItem[] => (sells ? SHOP : SHOP.filter((i) => i.kind !== "wear"));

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
 * Can this be bought right now? Everything but a day off is once-only; freezes are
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
  if (item.kind !== "utility" && owned.ids.has(item.id)) {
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

/* --------------------------------------------- what is in the mirror, and its key */

/** What the one key does to the thing in the mirror, and the words on it. Where it does nothing it is down, and the words say what would bring it up, or that there is nothing left to do. */
export interface Stands {
  does: "buy" | "wear" | "off" | null;
  says: string;
}

interface Has {
  coins: number;
  owned: Owned;
  /** days off they are holding, or null where that did not load */
  held: number | null;
  /** the picture they wear, by its id */
  worn: string | null;
  /** what he has on, by its id */
  on?: readonly string[];
}

/** How many days off can wait at once: the places under him while he sleeps. */
export const PLACES = MAX_EQUIPPED_FREEZES;

const coinsOf = (n: number) => `${n} ${n === 1 ? "coin" : "coins"}`;
const it = (item: ShopItem) => (item.pair ? "them" : "it");

export function stands(item: ShopItem, { coins, owned, held, worn, on = [] }: Has): Stands {
  if (item.kind === "wear" && owned.ids.has(item.id)) return on.includes(item.id) ? { does: "off", says: `Take ${it(item)} off` } : { does: "wear", says: `Put ${it(item)} on` };
  if (item.kind === "cosmetic" && owned.ids.has(item.id)) return worn === item.id ? { does: null, says: "That’s you now" } : { does: "wear", says: "Wear it" };
  if (canBuy(item, coins, owned, held ?? 0, PLACES).ok) return { does: "buy", says: `Get ${it(item)} for ${coinsOf(item.price)}` };
  if (item.kind === "utility" && held !== null && held >= PLACES) return { does: null, says: `You have all ${PLACES}` };
  const short = item.price - coins;
  return { does: null, says: `${short} more ${short === 1 ? "coin" : "coins"} to go` };
}

/** Whether there is nothing left of it to get: its tile has a tick where its price was. */
export const theirs = (item: ShopItem, { owned, held }: Pick<Has, "owned" | "held">): boolean => (item.kind === "utility" ? held !== null && held >= PLACES : owned.ids.has(item.id));

/** The line under its name. It says what the thing is, and never whose, so trying one on after another moves nothing. A day off says how many they hold until every place is full: then the moons over him and the key both say so, and the line stops at what it is. */
export const lineOf = (item: ShopItem, held: number | null): string => (item.kind !== "utility" || (held !== null && held >= PLACES) ? item.blurb : `${item.blurb} ${held === null ? `You can hold ${PLACES}.` : `You have ${held} of ${PLACES}.`}`);

/** Said under the first thing they ever get him, because nobody would think to look for it: he has it on wherever he is. A record is not on him, so it says what has changed. */
export const EVERYWHERE = { him: "I’ve got it on everywhere now.", pair: "I’ve got them on everywhere now.", record: "Your records are this blue now." } as const;
/** Said where they got it on another phone a moment ago, and pressed the key here: nothing was spent. */
export const HAD_IT = "That one’s yours already.";
/** And, once, by him, when there is nothing left in the Shop to get. */
export const ALL_OF_IT = "That’s everything. I look magnificent.";
/** What is said under a thing to wear as it becomes theirs, or null where its own line stays. */
export const newsOf = (item: ShopItem, before: Pick<Has, "owned">): string | null =>
  item.kind !== "wear" ? null : isWear(item.id) && WEAR[item.id].place === "record" ? EVERYWHERE.record : [...before.owned.ids].some((id) => isWear(id) && WEAR[id].place !== "record") ? null : item.pair ? EVERYWHERE.pair : EVERYWHERE.him;

/**
 * What is in the mirror as the Shop opens: what they pressed to get here, or the first
 * thing they have the coins for, or the one they are nearest to. With nothing left to get
 * it is what they have on.
 */
export function firstUp(has: Has, asked: string | null = null, things: readonly ShopItem[] = SHOP): ShopItem {
  const want = asked === null ? undefined : things.find((i) => i.id === asked);
  if (want) return want;
  const left = things.filter((i) => !theirs(i, has));
  const cheapest = (all: ShopItem[]) => all.reduce<ShopItem | undefined>((a, i) => (!a || i.price < a.price ? i : a), undefined);
  return cheapest(left) ?? things.find((i) => has.on?.includes(i.id)) ?? things.find((i) => i.id === has.worn) ?? things.find((i) => i.kind === "cosmetic")!;
}

/** Said when it is theirs, to somebody who cannot see it. */
export const gotWords = (item: ShopItem, held: number | null): string => (item.kind === "wear" ? (item.pair ? "They’re yours, and they’re on." : "It’s yours, and it’s on.") : item.kind === "cosmetic" ? SHOP_PICTURE.bought : held === null ? FREEZE_BOUGHT : `A day off is yours. You have ${held} of ${PLACES}.`);

/** The key while there is no network to buy on: it comes up by itself with the connection. */
export const BUY_OFFLINE = "Needs a signal";

/**
 * The key as it is this moment. `at` is null while their coins are read. `again`: the last
 * thing did not go through, and the key is that thing once more. `resting`: it has just got
 * them this, and a thumb that was still pressing does not get them another.
 */
export function keyNow({ at, online, busy, again, resting, pair = false }: { at: Stands | null; online: boolean; busy: boolean; again: boolean; resting: boolean; /** what it has just got them is two of a thing */ pair?: boolean }): { says: string; down: boolean } {
  if (again) return { says: "Try again", down: false };
  if (!at) return { says: "One moment", down: true };
  if (resting) return { says: pair ? "They’re yours" : "It’s yours", down: true };
  if (at.does === "buy" && !online && !busy) return { says: BUY_OFFLINE, down: true };
  return { says: at.says, down: at.does === null };
}

/** How many times this has been bought, by what the server has written down. */
export const timesBought = (rows: readonly CoinRow[], item: ShopItem): number => rows.filter((r) => r.kind === "spent" && r.reason === reasonFor(item)).length;

/** What a purchase that did not go through says. The server's own words never reach anybody. `sure`: their coins have been read since, so nothing is said of them that is only likely. */
export const buyFailed = (detail: string, sure = true): string => (detail === "not enough coins" ? "Not enough coins yet." : sure ? "That didn’t go through. Your coins are untouched." : "That didn’t go through. Check your coins, then try again.");

/* ------------------------------------------------------ where their coins came from */

const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;
const worth = (rows: readonly CoinRow[]) => rows.reduce((n, r) => n + (r.kind === "earned" ? r.amount : -r.amount), 0);
/**
 * Pressed, the coins at the top say where they came from: one for each day somebody
 * spoke, and two more on a day they came back. After something was bought it is what was
 * left then, and what has come since. It is read off the same rows as the number they are
 * pressing, so the two always agree.
 */
export function cameFrom(ledger: readonly CoinRow[]): string {
  const when = (r: CoinRow) => Date.parse(r.created_at);
  const bought = Math.max(-Infinity, ...ledger.filter((r) => r.kind === "spent").map(when));
  const left = worth(ledger.filter((r) => when(r) <= bought));
  const since = ledger.filter((r) => when(r) > bought);
  const came = worth(since);
  const spoke = since.filter((r) => r.reason === "streak_day").length;
  if (left + came <= 0) return bought > 0 ? "All spent. Talk today for the next one." : "None yet. Talk today for the first one.";
  if (left > 0) return came === 0 ? `${left} left over from last time.` : came === spoke ? `${left} left over, then ${days(spoke)} you spoke.` : `${left} left over, and ${came} since.`;
  /* some have more in them from a weekly challenge there once was */
  const more = came - spoke;
  if (more > 0) return `${days(spoke)} you spoke, and ${more} ${worth(since.filter((r) => r.reason === "comeback")) === more ? "for coming back" : "more"}.`;
  return bought > 0 ? `${days(spoke)} you spoke since you last bought.` : `${days(spoke)} you spoke, a coin each.`;
}
