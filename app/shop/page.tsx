"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { Key } from "@/components/press/Key";
import { Mirror, TURN_MS } from "@/components/shop/Mirror";
import { COIN_MS, Purse } from "@/components/shop/Purse";
import { Tiles } from "@/components/shop/Tiles";
import { still } from "@/components/press/still";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { AVATAR_COPY } from "@/lib/avatar";
import { fetchProfile, fetchRepSpine, fetchReps, fetchWholeLedger, spendCoins, updateEquippedPose } from "@/lib/client-data";
import { syncCoins } from "@/lib/coin-sync";
import { balance, type CoinRow } from "@/lib/coins";
import { syncFreezes } from "@/lib/freeze-sync";
import { haptic } from "@/lib/haptics";
import { readFailure, readable } from "@/lib/load";
import { deviceChoice } from "@/lib/picture-client";
import { adoptAccountPose, wearPose } from "@/lib/pose-save";
import { playSound } from "@/lib/sound";
import { SHOP, buyFailed, cameFrom, firstUp, gotWords, itemById, keyNow, lineOf, ownedFrom, reasonFor, stands, theirs, timesBought, type ShopItem } from "@/lib/shop";
import { useOnline } from "@/lib/use-online";

/** Two of them on one line where there is room, and never broken in the middle of the first. */
const sentences = (words: string) => (words.match(/[^.]+\.?/g) ?? []).map((s) => s.trim());

/** a key that has just got them something stays down this long before it offers them another */
const REST_MS = 1100;

/**
 * The Shop, and it is a mirror: them, with whatever is pressed under it on. Trying one on
 * costs nothing, so pressing is the point of the page, and the one key under it says the
 * deed and the price, so nothing asks them again. Coins are earned by speaking, one a day,
 * and this is what they are for.
 *
 * Nothing here buys a number (lib/shop.test.ts holds it): a day off protects a day and
 * never counts as one, and a pose is a picture. Money buys none of it.
 *
 * A balance is the one number in the app that must never be guessed, because the key is
 * priced against it. Until it is read there are only discs and a key that is down; and
 * where it did not come, everything can still be tried on, the line says so, and the key
 * asks for it again.
 */
export default function ShopPage() {
  const [ledger, setLedger] = useState<CoinRow[] | null>(null);
  const [held, setHeld] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [worn, setWorn] = useState<string | null>(null);
  /** the one they have pressed, and the one he has come up in: the words under him are the second one's */
  const [on, setOn] = useState<ShopItem | null>(null);
  const [seen, setSeen] = useState<ShopItem | null>(null);
  /** what went wrong with the one that is on, said where its line is */
  const [wrong, setWrong] = useState<{ says: string; again: () => void } | null>(null);
  const [busy, setBusy] = useState(false);
  /** one that is theirs and is still being paid for, a coin at a time: nothing says so until the mirror goes over */
  const [paying, setPaying] = useState<string | null>(null);
  /** the last one they got: the mirror goes over for it, and its key rests */
  const [got, setGot] = useState<{ id: string; n: number; resting: boolean } | null>(null);
  const [told, setTold] = useState(false);
  const online = useOnline();

  /** Which read is the latest: one that was asked for before they got something would put back what it cost. */
  const asked = useRef(0);
  /** `quiet`: over a page that is already drawn, where a read that fails leaves it alone. */
  const load = useCallback(async (quiet = false) => {
    const mine = ++asked.current;
    const fail = () => { if (!quiet) { setLedger(null); setFailed(true); } };
    const reps = await readable(fetchReps);
    if (!reps.ok) return fail();
    /* Pay out anything owed before showing a balance to spend. */
    await readable(() => syncCoins(reps.data.map((r) => new Date(r.created_at))));
    /* The whole ledger: the balance and what was bought are counted over every row, as spend_coins counts them. */
    const rows = await readable(fetchWholeLedger);
    if (!rows.ok) return fail();
    /* The days off they hold are earned from the longest run, which only every recording's date can give. */
    const freezes = await readable(async () => syncFreezes(await fetchRepSpine()));
    if (mine !== asked.current) return;
    if (freezes.ok) setHeld(freezes.data.equipped);
    setLedger(rows.data);
    setFailed(false);
  }, []);
  useEffect(() => {
    /* The picture they wear: this phone's copy first, then the account's, unless a choice made here is still on its way there (lib/pose-save.ts). */
    setWorn(deviceChoice());
    fetchProfile().then((p) => { if (p) setWorn(adoptAccountPose(p.equipped_pose)); }).catch(() => {});
    void load();
  }, [load]);

  const coins = ledger && balance(ledger);
  const has = ledger && { coins: balance(ledger), owned: ownedFrom(ledger), held, worn };
  /* What is on as it opens, once there is something to choose by: the one that was pressed on the way here (components/picture/PictureChoices.tsx), or what their coins are for. */
  const known = !!has || failed;
  useEffect(() => {
    if (!known || on) return;
    const asked = itemById(new URLSearchParams(window.location.search).get("try") ?? "");
    const first = asked ?? (has ? firstUp(has) : (itemById(worn ?? "") ?? SHOP[0]));
    setOn(first);
    setSeen(first);
  });

  const tryOn = (item: ShopItem) => {
    if (item === on || busy) return;
    setWrong(null);
    setOn(item);
  };

  /** Which choice is the latest, so an older save's failure stays quiet. */
  const turn = useRef(0);
  /** Wearing is free, and it is on this phone at once. A save that fails twice puts the account's picture back and says so. */
  function wear(id: string) {
    setWorn(id);
    setWrong(null);
    const mine = ++turn.current;
    void wearPose(id, updateEquippedPose).then((saved) => {
      if (saved || mine !== turn.current) return;
      setWrong({ says: AVATAR_COPY.notWorn, again: () => wear(id) });
      fetchProfile().then((p) => { if (p && mine === turn.current) setWorn(adoptAccountPose(p.equipped_pose)); }).catch(() => {});
    });
  }

  /**
   * Null when it is theirs, else what the line says. `since`: a first try's answer was lost, and this is how
   * many of it they had before that. It may have gone through, so what the server has written down is read
   * first: if it is theirs, nothing is spent again, and if nobody can say, nothing is spent either.
   */
  async function spend(item: ShopItem, since: number | null): Promise<{ says: string; since: number | null } | null> {
    const before = since ?? timesBought(ledger ?? [], item);
    if (since !== null) {
      const first = await readable(fetchWholeLedger);
      if (!first.ok) return { says: buyFailed("", false), since };
      if (timesBought(first.data, item) > since) return null;
    }
    const res = await spendCoins(reasonFor(item), item.price).catch(() => ({ ok: false, detail: "" }));
    if (res.ok) return null;
    const short = res.detail === "not enough coins";
    /* The answer can be lost after the server has done it, so what it has written down is read before anybody is told their coins are untouched. */
    const rows = short ? null : await readable(fetchWholeLedger);
    if (rows?.ok && timesBought(rows.data, item) > before) return null;
    if (short) void load(true);
    const sure = short || !!rows?.ok;
    return { says: buyFailed(res.detail, sure), since: sure ? null : before };
  }
  async function buy(item: ShopItem, since: number | null = null) {
    setBusy(true);
    setWrong(null);
    const answer = await spend(item, since);
    if (answer !== null) {
      haptic("error");
      setBusy(false);
      return setWrong({ says: answer.says, again: () => void buy(item, answer.since) });
    }
    /* The coins go down one at a time and the mirror goes over as the last of them do. What the server has made of it is read once it has: read before, a day off was in its place before it was paid for, and then there were two. */
    const wait = still() ? 0 : Math.max(0, item.price * COIN_MS - TURN_MS);
    asked.current++;
    setPaying(item.id);
    setLedger((rows) => [...(rows ?? []), { id: `here-${Date.now()}`, kind: "spent", amount: item.price, reason: reasonFor(item), earned_on: null, created_at: new Date().toISOString() }]);
    window.setTimeout(() => {
      setPaying(null);
      setGot((g) => ({ id: item.id, n: (g?.n ?? 0) + 1, resting: true }));
      /* A picture you have to go and put on reads as one that did not work, so it goes on. A day off waits until it is needed. */
      if (item.kind === "cosmetic") wear(item.id);
      else setHeld((n) => (n === null ? null : n + 1));
      window.setTimeout(() => { haptic("purchaseDone"); playSound("ding"); setBusy(false); void load(true); }, still() ? 0 : TURN_MS);
      window.setTimeout(() => setGot((g) => g && { ...g, resting: false }), TURN_MS + REST_MS);
    }, wait);
  }

  /* the one key: what it does to the one he is wearing */
  const at = has && seen ? stands(seen, has) : null;
  const again = failed ? () => { setBusy(true); void load().finally(() => setBusy(false)); } : wrong?.again;
  const resting = !!got?.resting && got.id === seen?.id;
  const { says, down } = keyNow({ at, online, busy, again: !!again, resting });
  const mine = (item: ShopItem) => !!has && item.id !== paying && theirs(item, has);
  const press = () => {
    if (again) return again();
    if (!seen || !at || resting) return;
    if (at.does === "buy") void buy(seen);
    if (at.does === "wear") wear(seen.id);
  };
  /* While they are going down it still says where these came from, and not that they are spent. */
  const from = useRef("");
  if (ledger && !busy) from.current = cameFrom(ledger);
  const line = failed ? `${readFailure("Your coins").title}. They’re safe.` : wrong?.says;
  return (
    <main className="shop">
      <ScreenHeader title="Shop" back={{ href: "/you", label: "You" }} trailing={<Purse coins={coins} failed={failed} open={told} onPress={() => setTold((t) => !t)} />} subtitle={told && ledger ? from.current : "One coin for each day you speak."} />
      <p role="status" className="sr-only">{got ? gotWords(itemById(got.id)!, held) : ""}</p>
      <div className="mirror-room">
        <Mirror item={on} mine={mine} held={held} turns={got?.n ?? 0} onSwap={setSeen} />
        <h2 className="mirror-name">{seen?.name ?? "\u00a0"}</h2>
        <p className="mirror-line" role={line ? "alert" : undefined} data-wrong={line ? "" : undefined}>{sentences(line ?? (seen ? lineOf(seen, held) : "")).map((said, i) => <Fragment key={i}>{i ? " " : ""}<span className="inline-block">{said}</span></Fragment>)}</p>
      </div>
      <Tiles on={on} mine={mine} just={got?.id ?? null} onTry={tryOn} />
      {/* What it has just done is said on it in green, and it is down until it can do something else. */}
      <Key tone={resting && !busy ? "good" : "go"} data-held={resting && !busy ? "" : undefined} busy={busy} disabled={down && !busy && !resting} wants={says} onClick={press} felt={at?.does === "wear" ? "toggle" : undefined}>{says}</Key>
    </main>
  );
}
