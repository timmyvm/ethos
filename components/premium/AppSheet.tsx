"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import type { PaywallProps } from "@/components/Paywall";
import { trialCopyOn } from "@/lib/app-money";
import { useAttempts } from "@/lib/attempt";
import { currentPath } from "@/lib/billing-client";
import { bought, buy, onBought, owe, told } from "@/lib/bought";
import { fetchProfile } from "@/lib/client-data";
import { triedAgain, tryOnce } from "@/lib/again";
import { haptic } from "@/lib/haptics";
import { forgetProfile } from "@/lib/held";
import { bookTrialReminder, permission, remindersOffered, trialReminderAt } from "@/lib/native-reminders";
import { PREMIUM_PRODUCT_IDS, STORE_CONFIRMED_EVENT, accountId, buyPremium, premiumOrder, products, restorePlan, type PlanOutcome, type StoreProduct } from "@/lib/native-store";
import type { SpineFacts } from "@/lib/paywall-gives";
import { MONEY_LINES, buyFailedLine, heldSpineFacts, readBusy, readSpineFacts, restoreSays, youreInFor, type MoneyLine, type ReminderReach } from "@/lib/paywall-v2-copy";
import { PREMIUM_YEARLY } from "@/lib/premium-plans";
import type { PeriodLike } from "@/lib/trial";
import { withPaywall } from "@/lib/use-paywall-return";
import { AppPages, chosen, offered, sheetKind, type Out, type Store, type Unlocked } from "./AppPages";

/** StoreKit's plans, as this visit last had them. */
let kept: StoreProduct[] = [];
/**
 * Asked for once the app is idle, so the sheet is whole in its first frame: the offer, the
 * plans and their prices, and not dots that turn into them (components/LazyPaywall.tsx).
 * They are asked for again each time it opens, because a price or a trial can change.
 */
export async function warmPlans(): Promise<void> {
  const out = await products(PREMIUM_PRODUCT_IDS);
  if (out.status === "ok") kept = premiumOrder(out.products);
}

/** What is tried again here, as lib/again.ts counts it. */
const PRODUCTS = "Premium from the App Store";
const BUYING = "Buying Premium";

/**
 * The Premium sheet in the iPhone app, where the App Store sells it (3.1.1):
 * StoreKit's three plans at StoreKit's prices, never one of ours, and nothing here
 * reaches Stripe, a code or the web's price line. This half reads and buys; what it
 * says, and in what order, is AppPages.tsx.
 *
 * It can be put away at any moment of a purchase, and the purchase goes on without
 * it: that is kept in lib/bought.ts, and said by whichever sheet is up next.
 */
export function AppSheet({ headline, taste, first, go, onClose, onIn, onUnlocked, returnTo }: PaywallProps) {
  const router = useRouter();
  /* This phone's own dates, taken again whenever the app comes back to the front: a sheet left open past midnight is a day early, which is the safe way to be wrong. */
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const fresh = () => {
      if (document.visibilityState !== "hidden") setNow(new Date());
    };
    window.addEventListener("focus", fresh);
    document.addEventListener("visibilitychange", fresh);
    return () => {
      window.removeEventListener("focus", fresh);
      document.removeEventListener("visibilitychange", fresh);
    };
  }, []);

  const [store, setStore] = useState<Store>(() => (!kept.length ? "loading" : bought() ? "busy" : "ready"));
  const [plans, setPlans] = useState<StoreProduct[]>(kept);
  const [picked, setPicked] = useState<string>(PREMIUM_YEARLY);
  const product = chosen(plans, picked);
  const productRef = useRef<StoreProduct | null>(null);
  productRef.current = product;
  /** The one line over the key. */
  const [line, setLine] = useState<MoneyLine | null>(null);
  /** StoreKit has had nothing for them more than once. */
  const [lostAgain, setLostAgain] = useState(false);
  /** What Restore came to, under its own name. */
  const [restored, setRestored] = useState<string | null>(null);
  /** A purchase that is out, since when, and how often it has been looked for. */
  const [out, setOut] = useState<Out | null>(null);
  const [otherAccount, setOtherAccount] = useState<string | null>(null);
  const [needsAccount, setNeedsAccount] = useState(false);
  const [unlocked, setUnlocked] = useState<Unlocked | null>(null);
  const [here] = useState(() => withPaywall(returnTo ?? currentPath()));
  const attempts = useAttempts();

  /* What this phone can do about a reminder, read without asking. */
  const [reach, setReach] = useState<ReminderReach>(() => (remindersOffered() === "no" ? "absent" : "prompt"));
  useEffect(() => {
    if (remindersOffered() === "no") return;
    let live = true;
    void permission().then((p) => {
      if (live) setReach(p === "unavailable" ? "absent" : p);
    });
    return () => {
      live = false;
    };
  }, []);

  /* Their own numbers: what a screen already holds is there in the first frame, and the rest is read. */
  const [spine, setSpine] = useState<SpineFacts | null>(() => heldSpineFacts());
  const [busyDays, setBusyDays] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    if (!spine) void readSpineFacts().then((s) => live && setSpine(s));
    void readBusy(new Date()).then((n) => live && setBusyDays(n));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* StoreKit's plans, and whether this account has Premium already (then it is never sold a second one: 3.1.2(b)). */
  const load = useCallback(async () => {
    const out = await products(PREMIUM_PRODUCT_IDS);
    const now = out.status === "ok" ? premiumOrder(out.products) : [];
    /* what it had is still true where it could not be asked again, so the sheet has its prices either way */
    const found = now.length ? now : kept;
    kept = found;
    setPlans(found);
    setPicked((id) => (found.some((p) => p.id === id) ? id : (found[0]?.id ?? id)));
    /* A purchase that is still out, from a sheet since put away, holds this one's key down too. */
    setStore((s) => (s !== "loading" ? s : found.length === 0 ? "noProduct" : bought() ? "busy" : "ready"));
    if (!found.length) setLostAgain(triedAgain(PRODUCTS) > 0);
  }, []);
  useEffect(() => {
    let live = true;
    void load();
    fetchProfile()
      .then((p) => {
        if (live && p?.premium) setStore("have");
      })
      .catch(() => {
        // Unread, the sheet sells as it would; the server never sells a second plan.
      });
    return () => {
      live = false;
    };
  }, [load]);

  const [copyOn] = useState(() => trialCopyOn());
  const offer = offered(product, copyOn);
  const kind = sheetKind({ unlocked, store, needsAccount, out });
  const loading = store === "loading";
  const working = store === "busy" || store === "restoring" || store === "checking";

  /* After a purchase the page behind reads again, once: as “You’re in” comes up where it can, and otherwise by whichever way they leave. So it does for somebody who had it already, because what is behind did not know. */
  const moved = useRef(false);
  const inNow = useRef(false);
  const theirs = !!unlocked || store === "have";
  inNow.current = theirs;
  useEffect(() => {
    if (theirs) onIn?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theirs]);
  const moveOn = useCallback(() => {
    if (moved.current) return;
    moved.current = true;
    if (onUnlocked) onUnlocked();
    else window.location.reload();
  }, [onUnlocked]);
  const close = useCallback(() => (inNow.current ? moveOn() : onClose()), [onClose, moveOn]);

  /** What a purchase or a restore came to. `length`: the trial it was offered with. */
  function land(came: PlanOutcome, from: "buy" | "restore", length: PeriodLike | null = offer?.length ?? null) {
    setStore((s) => (s === "busy" || s === "restoring" || s === "checking" ? (productRef.current ? "ready" : "noProduct") : s));
    switch (came.status) {
      case "on":
        forgetProfile();
        setOut(null);
        setUnlocked(youreInFor(came, length, new Date()));
        return;
      case "other":
        setOtherAccount(came.account);
        setStore("other");
        return;
      case "needsAccount":
        setNeedsAccount(true);
        return;
      case "pending":
        setOut({ kind: "pending", at: new Date(), looks: 0 });
        return;
      case "kept":
        /* Apple took it and our server has not confirmed it: a warning, never an error, since nothing they did failed. */
        haptic("warning");
        setOut({ kind: "kept", at: new Date(), looks: 0 });
        return;
      case "refused":
        /* Apple completed it and our server turned it down: never the payment's fault, and never a second purchase. A person is the way on. */
        haptic("error");
        setOut({ kind: "refused", at: new Date(), looks: 0 });
        return;
      case "cancelled":
      case "unavailable":
        return;
      case "testOnly":
      case "none":
      case "failed":
        if (from === "restore") return setRestored(restoreSays(came));
        if (came.status !== "failed") return setLine(MONEY_LINES.testOnly);
        haptic("error");
        /* No network is the network's, never the payment method's. */
        setLine(buyFailedLine(came.message, typeof navigator === "undefined" || navigator.onLine !== false, tryOnce(BUYING) > 1));
        return;
      default:
        if (from === "restore") return setRestored(restoreSays({ status: "failed", message: "" }));
        haptic("error");
        setLine(MONEY_LINES.failed);
    }
  }

  /** The key: StoreKit's sheet, then our server, then the transaction is finished. */
  function subscribe() {
    if (working || loading) return;
    if (!product) {
      if (store !== "noProduct") return;
      tryOnce(PRODUCTS);
      setStore("loading");
      void load();
      return;
    }
    const id = attempts.start();
    /* Down from the press itself, before the account is read; and `buy` takes one at a time, so a second press inside that moment asks nobody. */
    setStore("busy");
    setLine(null);
    void buy(async () => {
      const me = await accountId();
      /* Put away before Apple was asked: Apple is not asked. */
      if (!attempts.live(id)) return { status: "cancelled" };
      return me ? buyPremium(me, product.id) : { status: "needsAccount" };
    }, offer?.length ?? null);
  }

  /* What it came to, said here, before this sheet is next drawn: one brought back up to say it never shows a price first. A sheet on its way out leaves it to the next. */
  const sale = useSyncExternalStore(onBought, bought, () => null);
  const going = useRef(false);
  useLayoutEffect(() => {
    if (!sale?.out || going.current || bought() !== sale) return;
    told();
    setLine(null);
    land(sale.out, "buy", sale.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sale]);
  const leave = () => {
    going.current = true;
    attempts.abandon();
  };

  /** Restore, from its own press only: Apple may ask for the Apple Account's password. */
  async function restore() {
    if (working) return;
    const id = attempts.start();
    setStore("restoring");
    setRestored(null);
    const came = await restorePlan();
    if (!attempts.live(id)) return left(came);
    land(came, "restore");
  }

  /** Walked away from, and it worked: Premium is on, so that is owed. Anything else is as it was. */
  function left(came: PlanOutcome) {
    if (came.status === "on") owe(came, offer?.length ?? null);
  }

  /** Look again, while it is kept: the held transaction goes to our server again by Restore's way. Anything short of an answer leaves it kept. */
  async function checkAgain() {
    if (working) return;
    const id = attempts.start();
    setStore("checking");
    const came = await restorePlan();
    if (!attempts.live(id)) return left(came);
    if (came.status === "on" || came.status === "other" || came.status === "needsAccount") {
      setOut(null);
      land(came, "restore");
      return;
    }
    setStore((s) => (s === "checking" ? (productRef.current ? "ready" : "noProduct") : s));
    /* Nothing to send any more: the shell's own listener may have had it confirmed. */
    if (came.status === "none" && (await premiumNow())) {
      if (!attempts.live(id)) return;
      setOut(null);
      land({ status: "on" }, "restore");
      return;
    }
    haptic("warning");
    setOut((o) => (o ? { ...o, looks: o.looks + 1 } : o));
  }

  /* While it is kept, or waits for a yes, a confirm the shell makes turns Premium on here, as the line says it will. */
  const keptNow = kind === "kept" || kind === "pending";
  useEffect(() => {
    if (!keptNow) return;
    let live = true;
    const heard = () => {
      void premiumNow().then((on) => {
        /* a trial's own answer comes by lib/bought.ts, with its dates */
        if (!live || !on || inNow.current) return;
        setOut(null);
        setUnlocked({ kind: "plain" });
      });
    };
    window.addEventListener(STORE_CONFIRMED_EVENT, heard);
    return () => {
      live = false;
      window.removeEventListener(STORE_CONFIRMED_EVENT, heard);
    };
  }, [keptNow]);

  /* The trial's reminder books itself once our server has read the trial as one ("we remind you" has to be true): granted, it books; never asked, iOS is asked here and a yes books it; denied or no plugin, nothing is asked. Once (lib/native-reminders.ts, id 4390). */
  const booking = useRef(false);
  useEffect(() => {
    if (unlocked?.kind !== "trial" || !unlocked.end || !unlocked.cancelBy || unlocked.booking || booking.current) return;
    if (reach !== "granted" && reach !== "prompt") return;
    const { end, cancelBy: by, environment } = unlocked;
    if (trialReminderAt({ end, cancelBy: by, now: new Date() }) === null) return;
    booking.current = true;
    setUnlocked({ ...unlocked, booking: "busy" });
    void bookTrialReminder({ end, cancelBy: by, now: new Date(), environment }).then((came) => setUnlocked((u) => (u?.kind === "trial" ? { ...u, booking: came } : u)));
  }, [unlocked, reach]);

  return (
    <AppPages
      {...{ headline, taste, first, go, now, store, plans, picked, line, lostAgain, restored, out, otherAccount, needsAccount, unlocked, reach, spine, busyDays, copyOn, here }}
      onClose={close}
      onLeave={leave}
      onDone={moveOn}
      onGo={(href) => { onClose(); router.push(href); }}
      onPick={(id) => { setPicked(id); setLine(null); }}
      subscribe={subscribe}
      restore={() => void restore()}
      checkAgain={() => void checkAgain()}
    />
  );
}

/** Whether our server says Premium is on now, read afresh. */
async function premiumNow(): Promise<boolean> {
  forgetProfile();
  try {
    return !!(await fetchProfile())?.premium;
  } catch {
    return false;
  }
}
