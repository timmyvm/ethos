"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { WEAR, isWear, putOn, useWorn } from "@/components/demos/wear";
import { Key } from "@/components/press/Key";
import { Mirror, TURN_MS, lookOf } from "@/components/shop/Mirror";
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
import { phoneUser } from "@/lib/phone-session";
import { deviceChoice } from "@/lib/picture-client";
import { adoptAccountPose, wearPose } from "@/lib/pose-save";
import { readPrefs, writePrefs } from "@/lib/prefs";
import { playSound } from "@/lib/sound";
import { ALL_OF_IT, HAD_IT, ASK_FOR, buyFailed, cameFrom, firstUp, gotWords, inShop, itemById, keyNow, lineOf, newsOf, ownedFrom, reasonFor, sellsFrom, stands, theirs, timesBought, type ShopItem } from "@/lib/shop";
import { useOnline } from "@/lib/use-online";

/** Two of them on one line where there is room, and never broken in the middle of the first. */
const sentences = (words: string) => (words.match(/[^.]+\.?/g) ?? []).map((s) => s.trim());

/** a key that has just got them something stays down this long before it offers them another */
const REST_MS = 1100;

/** The server is asked once a visit whether it has prices for the things to wear, and never by a guest, who has nothing to pay with (lib/shop.ts `ASK_FOR`). The page does not wait for an answer longer than this. */
const ANSWER_MS = 4000;
let asking = true;
async function askWhatSells(): Promise<boolean | null> {
  const who = phoneUser();
  if (!asking || !who || who.is_anonymous) return null;
  asking = false;
  const answer = spendCoins(ASK_FOR.reason, ASK_FOR.amount).then((r) => r.detail, () => "");
  const said = sellsFrom(await Promise.race([answer, new Promise<string>((late) => setTimeout(() => late(""), ANSWER_MS))]));
  asking = said === null;
  return said;
}

/**
 * The Shop, and it is a mirror: him, with whatever is pressed under it on. Trying one on
 * costs nothing, so pressing is the point of the page, and the one key under it says the
 * deed and the price, so nothing asks them again. Coins are earned by speaking, one a day,
 * and this is what they are for. What is bought to wear he then has on wherever he is
 * himself (components/demos/wear), and the same key takes it off again.
 *
 * Nothing here buys a number (lib/shop.test.ts holds it): a day off protects a day and
 * never counts as one, and a hat is a hat. Money buys none of it.
 *
 * A balance is the one number in the app that must never be guessed, because the key is
 * priced against it. Until it is read he is in the mirror as he came in, the things are under
 * it with nothing said of what they cost, and the key is down; and where it did not come,
 * everything can still be tried on, the line says so, and the key asks for it again.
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
  /** what he has on, on this phone, and whether they have only now taken off the one that is chosen */
  const wearing = useWorn();
  const [bare, setBare] = useState(false);
  /** whether what he can wear is sold yet: null until somebody has said */
  const [sells, setSells] = useState<boolean | null>(null);
  /** what is said of a thing that has just become theirs, in place of its own line */
  const [news, setNews] = useState<string | null>(null);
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
    /* It opens on what the server said last time, and a yes is for good: a price is never taken out. Nobody to ask, or no answer, is what the Shop has always had. */
    const before = readPrefs().wearSold;
    setSells(before);
    if (before) return;
    void askWhatSells().then((said) => { if (said !== null && said !== before) writePrefs({ wearSold: said }); setSells(said ?? before ?? false); });
  }, [load]);

  const coins = ledger && balance(ledger);
  const has = ledger && { coins: balance(ledger), owned: ownedFrom(ledger), held, worn, on: wearing };
  /* somebody who has one has been sold one, whoever did not answer */
  const some = wearing.length > 0 || (!!has && [...has.owned.ids].some(isWear));
  const things = useMemo(() => (sells === null && !failed && !some ? null : inShop(!!sells || some)), [sells, failed, some]);
  /* What is on as it opens, once there is something to choose by: the one that was pressed on the way here (components/picture/PictureChoices.tsx), or what their coins are for. */
  const known = !!things && (!!has || failed);
  useEffect(() => {
    if (!known || on || !things) return;
    const asked = new URLSearchParams(window.location.search).get("try");
    setOn(has ? firstUp(has, asked, things) : (things.find((i) => i.id === asked) ?? itemById(worn ?? "") ?? things[0]));
    if (has && things.every((i) => i.kind === "utility" || theirs(i, has))) setNews(ALL_OF_IT);
  });
  const look = useMemo(() => lookOf(on, wearing, bare), [on, wearing, bare]);

  const tryOn = (item: ShopItem) => {
    if (busy || (item === on && !bare)) return;
    setWrong(null);
    setNews(null);
    setBare(false);
    setOn(item);
  };
  /** Putting a thing on him and taking it off costs nothing, and is on this phone at once: there is nobody to tell. */
  const dress = (item: ShopItem, off: boolean) => {
    if (!isWear(item.id)) return;
    putOn(WEAR[item.id].place, off ? null : item.id);
    setNews(null);
    setBare(off);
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
   * Null when it is theirs, else what the line says. What the server has written down is read before a coin
   * is spent, because all it checks is the price and the coins: with the Shop open on a phone and on a
   * laptop the same hat could be paid for twice. `had` is one they got on the other. `since`: a first try's
   * answer was lost, and this is how many of it they had before that: it may have gone through, and then
   * nothing is spent again. If nobody can say, nothing is spent either.
   */
  async function spend(item: ShopItem, since: number | null): Promise<"had" | { says: string; since: number | null } | null> {
    const first = await readable(fetchWholeLedger);
    if (!first.ok) return { says: buyFailed("", since === null), since };
    if (since !== null && timesBought(first.data, item) > since) return null;
    if (since === null && item.kind !== "utility" && ownedFrom(first.data).ids.has(item.id)) { setLedger(first.data); return "had"; }
    const before = since ?? timesBought(first.data, item);
    const res = await spendCoins(reasonFor(item), item.price).catch(() => ({ ok: false, detail: "" }));
    if (res.ok) return null;
    if (res.detail === "already owned") { setLedger(first.data); return "had"; }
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
    if (answer === "had") {
      if (item.kind === "wear") dress(item, false);
      else wear(item.id);
      setBusy(false);
      return setNews(HAD_IT);
    }
    if (answer !== null) {
      haptic("error");
      setBusy(false);
      return setWrong({ says: answer.says, again: () => void buy(item, answer.since) });
    }
    /* The coins go down one at a time and the mirror goes over as the last of them do. What the server has made of it is read once it has: read before, a day off was in its place before it was paid for, and then there were two. */
    const wait = still() ? 0 : Math.max(0, item.price * COIN_MS - TURN_MS);
    const said = has && newsOf(item, has);
    asked.current++;
    setPaying(item.id);
    setLedger((rows) => [...(rows ?? []), { id: `here-${Date.now()}`, kind: "spent", amount: item.price, reason: reasonFor(item), earned_on: null, created_at: new Date().toISOString() }]);
    window.setTimeout(() => {
      setPaying(null);
      setGot((g) => ({ id: item.id, n: (g?.n ?? 0) + 1, resting: true }));
      /* A thing you have to go and put on reads as one that did not work, so it goes on. A day off waits until it is needed. */
      if (item.kind === "wear") dress(item, false);
      else if (item.kind === "cosmetic") wear(item.id);
      else setHeld((n) => (n === null ? null : n + 1));
      window.setTimeout(() => { haptic("purchaseDone"); playSound("ding"); setNews(said); setBusy(false); void load(true); }, still() ? 0 : TURN_MS);
      window.setTimeout(() => setGot((g) => g && { ...g, resting: false }), TURN_MS + REST_MS);
    }, wait);
  }

  /* the one key: what it does to the one he is wearing */
  const at = has && seen ? stands(seen, has) : null;
  const again = failed ? () => { setBusy(true); void load().finally(() => setBusy(false)); } : wrong?.again;
  const resting = !!got?.resting && got.id === seen?.id;
  const { says, down } = keyNow({ at, online, busy, again: !!again, resting, pair: seen?.pair });
  const mine = (item: ShopItem) => !!has && item.id !== paying && theirs(item, has);
  const press = () => {
    if (again) return again();
    if (!seen || !at || resting) return;
    if (at.does === "buy") void buy(seen);
    else if (seen.kind === "wear") dress(seen, at.does === "off");
    else if (at.does === "wear") wear(seen.id);
  };
  /* While they are going down it still says where these came from, and not that they are spent. */
  const from = useRef("");
  if (ledger && !busy) from.current = cameFrom(ledger);
  const line = failed ? `${readFailure("Your coins").title}. They’re safe.` : wrong?.says;
  const under = line ?? news ?? (seen ? lineOf(seen, held) : "");
  const purse = (small: boolean) => <Purse small={small} coins={coins} failed={failed} open={told} onPress={() => setTold((t) => !t)} />;
  return (
    <main className="shop" data-few={things && things.length <= 4 ? "" : undefined}>
      <ScreenHeader title="Shop" back={{ href: "/you", label: "You" }} trailing={purse(false)} barTrailing={purse(true)} subtitle={told && ledger ? from.current : "One coin for each day you speak."} />
      <p role="status" className="sr-only">{got ? gotWords(itemById(got.id)!, held) : ""}</p>
      {/* The mirror, what is in it and the key stay where they are, and the things go by between them where there is not room for all of it. */}
      <div className="shop-try">
        <div className="mirror-room">
          <Mirror look={look} mine={mine} held={held} turns={got?.n ?? 0} onSwap={setSeen} />
          <h2 className="mirror-name">{seen?.name ?? "\u00a0"}</h2>
          <p className="mirror-line" role={line ? "alert" : undefined} data-wrong={line ? "" : undefined} data-news={!line && news ? "" : undefined}>{sentences(under).map((said, i) => <Fragment key={i}>{i ? " " : ""}<span className="inline-block">{said}</span></Fragment>)}</p>
        </div>
        {things ? <Tiles things={things} on={known ? on : null} mine={mine} just={got?.id ?? null} onTry={tryOn} /> : null}
        <div className="shop-key">
          {/* What it has just done is said on it in green, and it is down until it can do something else. */}
          <Key tone={resting && !busy ? "good" : at?.does === "off" && !busy ? "plain" : "go"} data-held={resting && !busy ? "" : undefined} busy={busy} disabled={down && !busy && !resting} wants={says} onClick={press} felt={at?.does === "wear" || at?.does === "off" ? "toggle" : undefined}>{says}</Key>
        </div>
      </div>
    </main>
  );
}
