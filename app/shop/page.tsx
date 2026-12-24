"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Purse } from "@/components/shop/Purse";
import { BuySheet, Thing } from "@/components/shop/Thing";
import { ErrorLine } from "@/components/ui/ErrorState";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { fetchProfile, fetchRepSpine, fetchReps, fetchWholeLedger, spendCoins, updateEquippedPose } from "@/lib/client-data";
import { syncCoins } from "@/lib/coin-sync";
import { balance, type CoinRow } from "@/lib/coins";
import { syncFreezes } from "@/lib/freeze-sync";
import { haptic } from "@/lib/haptics";
import { readFailure, readable } from "@/lib/load";
import { PICTURE_COPY } from "@/lib/picture";
import { deviceChoice } from "@/lib/picture-client";
import { adoptAccountPose, wearPose } from "@/lib/pose-save";
import { FREEZE_BOUGHT, SHOP, SHOP_PICTURE, buyFailed, gotWords, itemById, ownedFrom, reasonFor, stands, timesBought, unread, type ShopItem } from "@/lib/shop";

/**
 * The Shop: four things, each a row on the ground, and what they have to spend at the
 * top right. Coins are earned by speaking, one a day, and this is what they are for.
 *
 * Nothing here buys a number (lib/shop.test.ts holds it): a freeze protects a day and
 * never counts as one, and a pose is a picture. Money buys none of it.
 *
 * A balance is the one number in the app that must never be guessed, because every
 * key on this screen is priced against it: nothing can be pressed until it is read,
 * and one that did not come is a failure and never a nought. The four things did not
 * come from anywhere, so they stay where they are, with their keys down.
 */
export default function ShopPage() {
  const [ledger, setLedger] = useState<CoinRow[] | null>(null);
  const [held, setHeld] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [worn, setWorn] = useState<string | null>(null);
  /** the one being asked about */
  const [asked, setAsked] = useState<ShopItem | null>(null);
  /** the last one bought here: its row says so and lands, until another picture is put on, and somebody who cannot see that is told */
  const [got, setGot] = useState<string | null>(null);
  /** a picture that did not reach the account, said on its own row */
  const [wrong, setWrong] = useState<string | null>(null);

  /** `quiet`: over a page that is already drawn, where a read that fails leaves it alone. */
  const load = useCallback(async (quiet = false) => {
    if (!quiet) setFailed(false);
    const fail = () => { if (!quiet) { setLedger(null); setFailed(true); } };
    const reps = await readable(fetchReps);
    if (!reps.ok) return fail();
    /* Pay out anything owed before showing a balance to spend. */
    await readable(() => syncCoins(reps.data.map((r) => new Date(r.created_at))));
    /* The whole ledger: the balance and what was bought are counted over every row, as spend_coins counts them. */
    const rows = await readable(fetchWholeLedger);
    if (!rows.ok) return fail();
    setLedger(rows.data);
    /* The freezes held are earned from the longest run, which only every recording's date can give. */
    const freezes = await readable(async () => syncFreezes(await fetchRepSpine()));
    if (freezes.ok) setHeld(freezes.data.equipped);
  }, []);
  useEffect(() => {
    /* The picture they wear: this phone's copy first, then the account's, unless a choice made here is still on its way there (lib/pose-save.ts). */
    setWorn(deviceChoice());
    fetchProfile().then((p) => { if (p) setWorn(adoptAccountPose(p.equipped_pose)); }).catch(() => {});
    void load();
  }, [load]);

  /** Which choice is the latest, so an older save's failure stays quiet. */
  const turn = useRef(0);
  /** Wearing is free, and it is on this phone at once. A save that fails twice puts the account's picture back and says so. */
  function wear(id: string) {
    setWorn(id);
    setWrong(null);
    setGot((g) => (g === id ? g : null));
    const mine = ++turn.current;
    void wearPose(id, updateEquippedPose).then((saved) => {
      if (saved || mine !== turn.current) return;
      setWrong(id);
      fetchProfile().then((p) => { if (p && mine === turn.current) setWorn(adoptAccountPose(p.equipped_pose)); }).catch(() => {});
    });
  }

  /** Null when it is theirs, else what to say over the key. */
  async function buy(item: ShopItem): Promise<string | null> {
    const before = timesBought(ledger ?? [], item);
    const res = await spendCoins(reasonFor(item), item.price).catch(() => ({ ok: false, detail: "" }));
    if (!res.ok) {
      const short = res.detail === "not enough coins";
      /* The answer can be lost after the server has done it, so what it has written down is read before anybody is told their coins are untouched. */
      const rows = short ? null : await readable(fetchWholeLedger);
      if (!rows?.ok || timesBought(rows.data, item) <= before) {
        haptic("error");
        if (short) void load(true);
        return buyFailed(res.detail, short || !!rows?.ok);
      }
    }
    haptic("purchaseDone");
    setGot(item.id);
    /* On the page at once, as the server has it, and read again behind that. */
    setLedger((rows) => [...(rows ?? []), { id: `here-${Date.now()}`, kind: "spent", amount: item.price, reason: reasonFor(item), earned_on: null, created_at: new Date().toISOString() }]);
    /* A picture you have to go and put on reads as one that did not work, so it goes on. A freeze waits until it is needed. */
    if (item.kind === "cosmetic") wear(item.id);
    else setHeld((n) => (n === null ? null : n + 1));
    void load(true);
    return null;
  }

  const coins = ledger && balance(ledger);
  const has = ledger && { coins: balance(ledger), owned: ownedFrom(ledger), held, worn };
  return (
    <main className="px-4 pb-[var(--nav-clear)] pt-7">
      <ScreenHeader title="Shop" back={{ href: "/you", label: "You" }} trailing={<Purse coins={coins} failed={failed} />} subtitle="One coin for each day you speak." />
      <p role="status" className="sr-only">{got ? (itemById(got)?.kind === "cosmetic" ? SHOP_PICTURE.bought : FREEZE_BOUGHT) : ""}</p>
      {failed ? <ErrorLine className="mt-4" onRetry={() => void load()}>{`${readFailure("Your coins").title}. They’re safe.`}</ErrorLine> : null}
      <ul role="list" aria-busy={ledger || failed ? undefined : true} className="things">
        {SHOP.map((item) => <Thing key={item.id} item={item} state={has ? stands(item, has) : failed ? unread(item, worn) : null} got={got === item.id ? gotWords(item, held) : null} wrong={wrong === item.id ? PICTURE_COPY.failed : null} onBuy={() => setAsked(item)} onWear={() => wear(item.id)} />)}
      </ul>
      {asked && has ? <BuySheet item={asked} coins={has.coins} held={held} onBuy={() => buy(asked)} onClose={() => setAsked(null)} /> : null}
    </main>
  );
}
