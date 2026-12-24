"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { PaywallProps } from "@/components/Paywall";
import { trialCopyOn } from "@/lib/app-money";
import { useAttempts } from "@/lib/attempt";
import { currentPath } from "@/lib/billing-client";
import { bought, buy, onBought, owe, told } from "@/lib/bought";
import { fetchProfile } from "@/lib/client-data";
import { haptic } from "@/lib/haptics";
import { forgetProfile } from "@/lib/held";
import { bookTrialReminder, permission, remindersOffered, trialReminderAt } from "@/lib/native-reminders";
import { PREMIUM_PRODUCT_IDS, STORE_CONFIRMED_EVENT, accountId, buyPremium, premiumOrder, products, restorePlan, type PlanOutcome, type StoreProduct } from "@/lib/native-store";
import type { SpineFacts } from "@/lib/paywall-gives";
import { MONEY_COPY, MONEY_KEPT_HELP, MONEY_LINES, MONEY_REFUSED_HELP, buyFailedLine, heldSpineFacts, readBusy, readPremiumWay, readSpineFacts, youreInFor, type PremiumWay, type ReminderReach } from "@/lib/paywall-v2-copy";
import { APP_PAYWALL_COPY } from "@/lib/plan-view";
import { PREMIUM_YEARLY } from "@/lib/premium-plans";
import type { PeriodLike } from "@/lib/trial";
import { withPaywall } from "@/lib/use-paywall-return";
import { AppPages, chosen, offered, sheetKind, type Store, type StoreSays, type Unlocked } from "./AppPages";

/**
 * The Premium sheet in the iPhone app, where the App Store sells it (3.1.1):
 * StoreKit's three plans at StoreKit's prices, never one of ours, and nothing here
 * reaches Stripe, a code or the web's price line. This half reads and buys; what it
 * says, and in what order, is AppPages.tsx.
 *
 * It can be put away at any moment of a purchase, and the purchase goes on without
 * it: that is kept in lib/bought.ts, and said by whichever sheet is up next.
 */
export function AppSheet({ headline, taste, first, onClose, onUnlocked, returnTo }: PaywallProps) {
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

  const [store, setStore] = useState<Store>("loading");
  const [plans, setPlans] = useState<StoreProduct[]>([]);
  const [picked, setPicked] = useState<string>(PREMIUM_YEARLY);
  const product = chosen(plans, picked);
  const productRef = useRef<StoreProduct | null>(null);
  productRef.current = product;
  const [storeLine, setStoreLine] = useState<StoreSays | null>(null);
  const [asked, setAsked] = useState(0);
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
    const found = out.status === "ok" ? premiumOrder(out.products) : [];
    setPlans(found);
    setPicked((id) => (found.some((p) => p.id === id) ? id : (found[0]?.id ?? id)));
    /* A purchase that is still out, from a sheet since put away, holds this one's key down too. */
    setStore((s) => (s !== "loading" ? s : found.length === 0 ? "noProduct" : bought() ? "busy" : "ready"));
  }, []);
  /* With Premium already on, how it is cancelled and who refunds it depend on where it came from (#792, #796): undefined while that is read. */
  const [way, setWay] = useState<PremiumWay | undefined>(undefined);
  useEffect(() => {
    let live = true;
    void load();
    fetchProfile()
      .then((p) => {
        if (!live || !p?.premium) return;
        setStore("have");
        void readPremiumWay(p).then((w) => live && setWay(w));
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
  const kind = sheetKind({ unlocked, store, needsAccount, storeLine });
  const loading = store === "loading";
  const working = store === "busy" || store === "restoring" || store === "checking";

  /* After a purchase the page behind reads again, once, by whichever way they leave. */
  const moved = useRef(false);
  const inNow = useRef(false);
  inNow.current = !!unlocked;
  const moveOn = useCallback(() => {
    if (moved.current) return;
    moved.current = true;
    if (onUnlocked) onUnlocked();
    else window.location.reload();
  }, [onUnlocked]);
  const close = useCallback(() => (inNow.current ? moveOn() : onClose()), [onClose, moveOn]);

  /** What a purchase or a restore came to. `length`: the trial it was offered with. */
  function land(out: PlanOutcome, from: "buy" | "restore", length: PeriodLike | null = offer?.length ?? null) {
    setStore((s) => (s === "busy" || s === "restoring" || s === "checking" ? (productRef.current ? "ready" : "noProduct") : s));
    switch (out.status) {
      case "on":
        forgetProfile();
        haptic("purchaseDone");
        setUnlocked(youreInFor(out, length, new Date()));
        return;
      case "other":
        setOtherAccount(out.account);
        setStore("other");
        return;
      case "needsAccount":
        setNeedsAccount(true);
        return;
      case "none":
        setStoreLine(MONEY_LINES.none);
        return;
      case "testOnly":
        setStoreLine(MONEY_LINES.testOnly);
        return;
      case "pending":
        setStoreLine({ ...MONEY_LINES.pending, kind: "pending" });
        return;
      case "kept":
        /* Apple took it and our server has not confirmed it: a warning, never an error, since nothing they did failed. */
        haptic("warning");
        setStoreLine({ text: MONEY_COPY.kept, alert: false, help: MONEY_KEPT_HELP, kind: "kept" });
        return;
      case "refused":
        /* Apple completed it and our server turned it down: never the payment's fault, and never a second purchase. A person is the way on. */
        haptic("error");
        setStoreLine({ text: MONEY_COPY.refused, alert: true, help: MONEY_REFUSED_HELP, kind: "refused" });
        return;
      case "cancelled":
        return;
      case "unavailable":
        setStoreLine({ text: APP_PAYWALL_COPY.unavailable, alert: false, help: null });
        return;
      case "failed":
        haptic("error");
        /* No network is the network's, never the payment method's. */
        setStoreLine(from === "buy" ? buyFailedLine(out.message, typeof navigator === "undefined" || navigator.onLine !== false) : MONEY_LINES.restoreFailed);
        return;
      default:
        haptic("error");
        setStoreLine(from === "buy" ? MONEY_LINES.failed : MONEY_LINES.restoreFailed);
    }
  }

  /** The key: StoreKit's sheet, then our server, then the transaction is finished. */
  function subscribe() {
    if (working || loading) return;
    if (!product) {
      if (store !== "noProduct") return;
      setStoreLine(null);
      setStore("loading");
      void load();
      return;
    }
    const id = attempts.start();
    /* Down from the press itself, before the account is read; and `buy` takes one at a time, so a second press inside that moment asks nobody. */
    setStore("busy");
    setStoreLine(null);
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
    setStoreLine(null);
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
    const waiting = storeLine?.kind === "pending";
    setStore("restoring");
    if (!waiting) setStoreLine(null);
    const out = await restorePlan();
    if (!attempts.live(id)) return left(out);
    /* Nothing to restore, because it is still waiting to be approved: it says so again, and sells nothing. */
    if (waiting && out.status === "none") {
      setStore(productRef.current ? "ready" : "noProduct");
      setAsked((n) => n + 1);
      return;
    }
    land(out, "restore");
  }

  /** Walked away from, and it worked: Premium is on, so that is owed. Anything else is as it was. */
  function left(out: PlanOutcome) {
    if (out.status === "on") owe(out, offer?.length ?? null);
  }

  /** Check again, while it is kept: the held transaction goes to our server again by Restore's way. Anything short of an answer leaves it kept. */
  async function checkAgain() {
    if (working) return;
    const id = attempts.start();
    setStore("checking");
    const out = await restorePlan();
    if (!attempts.live(id)) return left(out);
    if (out.status === "on" || out.status === "other" || out.status === "needsAccount" || out.status === "testOnly") {
      setStoreLine(null);
      land(out, "restore");
      return;
    }
    setStore((s) => (s === "checking" ? (productRef.current ? "ready" : "noProduct") : s));
    /* Nothing to send any more: the shell's own listener may have had it confirmed. */
    if (out.status === "none" && (await premiumNow())) {
      if (!attempts.live(id)) return;
      setStoreLine(null);
      land({ status: "on" }, "restore");
      return;
    }
    haptic("warning");
    setAsked((n) => n + 1);
  }

  /* While it is kept, a confirm the shell makes turns Premium on here, as the line says it will. */
  const keptNow = kind === "kept";
  useEffect(() => {
    if (!keptNow) return;
    let live = true;
    const heard = () => {
      void premiumNow().then((on) => {
        /* a trial's own answer comes by lib/bought.ts, with its dates */
        if (!live || !on || inNow.current) return;
        haptic("purchaseDone");
        setStoreLine(null);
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
    void bookTrialReminder({ end, cancelBy: by, now: new Date(), environment }).then((out) => setUnlocked((u) => (u?.kind === "trial" ? { ...u, booking: out } : u)));
  }, [unlocked, reach]);

  return (
    <AppPages
      {...{ headline, taste, first, now, store, plans, picked, storeLine, asked, otherAccount, needsAccount, unlocked, reach, spine, busyDays, way, copyOn, here }}
      onClose={close}
      onLeave={leave}
      onDone={moveOn}
      onPick={setPicked}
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
