"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { DemosArt } from "@/components/DemosArt";
import { IconBoss, IconCheck, IconFlag, IconStopwatch, IconTrend } from "@/components/Icon";
import type { PaywallProps } from "@/components/Paywall";
import { PremiumMark } from "@/components/PremiumMark";
import { SpeechBubble } from "@/components/SpeechBubble";
import { Morph } from "@/components/premium/ManageSheet";
import { Disclosure } from "@/components/ui/Disclosure";
import { Overlay, useOverlayClose } from "@/components/ui/Overlay";
import { TapTick } from "@/components/ui/TapTick";
import { trialCopyOn } from "@/lib/app-money";
import { useAttempts } from "@/lib/attempt";
import { currentPath } from "@/lib/billing-client";
import { fetchProfile } from "@/lib/client-data";
import { haptic } from "@/lib/haptics";
import { forgetProfile } from "@/lib/held";
import { isNativeApp } from "@/lib/native";
import {
  TRIAL_REMINDER_HOUR,
  bookTrialReminder,
  permission,
  remindersOffered,
  trialReminderAt,
  type TrialBooking,
} from "@/lib/native-reminders";
import { problemMailto } from "@/content/settings-help";
import {
  PREMIUM_PRODUCT_IDS,
  STORE_CONFIRMED_EVENT,
  accountId,
  buyPremium,
  premiumOrder,
  products,
  restorePlan,
  type PlanOutcome,
  type StoreProduct,
} from "@/lib/native-store";
import { usePaywallHeadStays } from "@/lib/paywall-head";
import {
  MONEY_COPY,
  MONEY_KEPT_HELP,
  MONEY_LINES,
  MONEY_REFUSED_HELP,
  buyFailedLine,
  SHEET_V2_COPY,
  benefitLines,
  emailUsParts,
  cancelByLine,
  forgetAnswer,
  headlineFor,
  heldSpineFacts,
  readBusy,
  readPremiumWay,
  readSpineFacts,
  periodOfProduct,
  perMonthLine,
  planTerms,
  reminderSetLine,
  saveLine,
  sheetCancelAnswer,
  sheetDates,
  sheetRefundAnswer,
  timelineSteps,
  trialTap,
  trialWords,
  worthAnswer,
  yearlySaving,
  youreInFor,
  type MoneyLine,
  type PremiumWay,
  type ReminderReach,
  type SheetBenefit,
  type ShelfKind,
  type SpineFacts,
  type TimelineStep,
  type YoureIn,
} from "@/lib/paywall-v2-copy";
import { APP_PAYWALL_COPY, APPLE_EULA_URL, PAYWALL_COPY, STORE_COPY, otherAccountLine } from "@/lib/plan-view";
import { PERIOD_WORDS, PREMIUM_MONTHLY, PREMIUM_YEARLY } from "@/lib/premium-plans";
import { formatHour } from "@/lib/time-label";
import { cancelBy, cancelByLabel, trialDay, trialEnd, trialOffer } from "@/lib/trial";
import { ACTION_TONAL_CLASS } from "@/lib/ui";
import { useRovingRadio } from "@/lib/use-roving-radio";
import { authHref, withPaywall } from "@/lib/use-paywall-return";

/**
 * The app's Premium sheet, v2 (docs/paywall-v2/plan.md, section 3; WP5).
 * Drawn only where components/Paywall.tsx's gate says so: the iPhone
 * app, a build that carries the App Store's purchase, and
 * `NEXT_PUBLIC_APP_PAYWALL_V2` unset (every app shell, 17 Dec) or
 * "new-shell" in 1.0.1 on; "off" or "v1" rolls back to v1. The web
 * keeps its own sheet, unchanged.
 *
 * Its frame is v1's: a plum `card-premium` sheet with a fixed head (the
 * grabber, the mark, the headline), a body that scrolls, and a fixed
 * shelf; under 640 tall the head scrolls with the body (lib/paywall-head.ts).
 *
 * Laid out on 18 Dec against Charles Liu's four tests (Timothy: 4/10):
 * the price and the tap without a scroll, what you unlock, when you are
 * charged, and not too much text. At 390x844 and 430x932 everything that
 * sells is on the first screen; at 375x667 the three plans are, whole,
 * with the timeline's first step under the fade to say there is more,
 * and the terms and "No payment due now" say when you pay (narrowing
 * #835, which led with the timeline at every height).
 *
 *   - The head: the mark, cut from the plum, and a headline that says
 *     what Premium does ("Every recording scored, every day"), the same
 *     for a new account and an old one, over what free keeps ("Free
 *     plan: 3 a day"), unless the opener brought its own.
 *   - The body, where the sheet sells: what Premium adds in three short
 *     lines with their glyphs (the Log's says how many recordings the
 *     whole Log holds), then the three plans from StoreKit
 *     (lib/premium-plans.ts: Yearly picked on open, with its price a
 *     month and its saving against Monthly; the picked one wears a cream
 *     ring and a filled check, its billed price the largest money on the
 *     sheet), then the trial's timeline in three lines, one a step (Today
 *     full access, Day 12 we remind you, Day 14 you pay the picked
 *     plan's price), then three Questions that open in place, and the
 *     mantra where the shelf says no other negation.
 *   - The shelf: "No payment due now" over the trial's tap, the one filled
 *     tap ("Start 2-week free trial", its length StoreKit's, where the
 *     picked plan offers a trial; Subscribe otherwise), the terms under it
 *     (3.1.2: the trial and what it renews into, the picked plan's price
 *     and period, auto-renewal, where to cancel), and Restore, Terms of
 *     Use, Privacy and Not yet.
 *
 * A trial is offered only when StoreKit says so (intro price 0 and
 * eligibility 2, lib/trial.ts `trialOffer`) and the rollback switch
 * (`NEXT_PUBLIC_APP_TRIAL_COPY=off`) is not set; nothing about a trial
 * shows before StoreKit answers. After a purchase, the trial's "You're
 * in" follows the server's verified answer, never the shelf: Demos
 * arrives (his one moment on the sheet), the cancel-by date, and the
 * day-12 reminder booked by itself (iOS asked there if it never was;
 * the date to keep where it says no or can't ring), then Done. While it
 * is up every other Demos on the page steps off (`data-premium-moment`,
 * app/globals.css). A paid or unknown purchase gets v1's "You're in"
 * and moves on after 900ms.
 *
 * When money goes wrong (the premium-states plan, P4; S5), the sheet
 * says it in its own words (lib/paywall-v2-copy.ts `MONEY_LINES`; v1's
 * STORE_COPY stays v1's), in one status slot, cream, never terracotta:
 * what happened and what is safe, the tap set to what can work now, and
 * a person to email. Bought with Apple and not confirmed by the server is
 * its own state (`kept`, the B04 finding): no plans, no timeline, no
 * Questions, no second purchase invited; Check again sends the held
 * transaction again through Restore's path, and a confirm the shell makes
 * meanwhile turns Premium on here. Ask to Buy's tap is Done, which closes
 * the sheet. The rest are v1's: loading, the other account, restoring,
 * the account ask, and an account already unlocked.
 */
export function AppSheetV2({ headline, taste, onClose, onUnlocked, returnTo }: PaywallProps) {
  /* Dates are this device's, taken after the tap that opened the sheet
     and again whenever the app comes back to the front: a sheet left
     open past midnight shows a date a day early, which is safe (plan 4.1). */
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
  const [store, setStore] = useState<StorePhase>("loading");
  /* Premium's three plans as StoreKit gives them, in the sheet's order
     (yearly, monthly, weekly), and the one picked: Yearly on open
     (Timothy, 17 Dec), or the first StoreKit gave where it gave none. */
  const [plans, setPlans] = useState<StoreProduct[]>([]);
  const [picked, setPicked] = useState<string>(PREMIUM_YEARLY);
  const [first = null] = plans;
  const product = plans.find((p) => p.id === picked) ?? first;
  const productRef = useRef<StoreProduct | null>(null);
  productRef.current = product;
  /* The shelf's one status slot (the premium-states plan, S5): what
     happened and what is safe, with a person to email where the line
     offers one. `kind` marks a purchase still out: Ask to Buy, or bought
     with Apple and not confirmed by the server (`kept`, its own state). */
  const [storeLine, setStoreLine] = useState<(MoneyLine & { kind?: "pending" | "kept" | "refused" }) | null>(null);
  /** Flipped each time Check again finds the purchase still unconfirmed: the kept panel lands again, so the tap is seen to have run. */
  const [keptAgain, setKeptAgain] = useState(false);
  const [otherAccount, setOtherAccount] = useState<string | null>(null);
  const [needsAccount, setNeedsAccount] = useState(false);
  const [unlocked, setUnlocked] = useState<Unlocked | null>(null);
  const [here] = useState(() => withPaywall(returnTo ?? currentPath()));
  const attempts = useAttempts();
  const note = useRef<HTMLParagraphElement>(null);

  /* What the phone can do about a reminder, read without asking: the
     "forget" answer and the timeline's middle step say it. */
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

  /* The person's own numbers (plan 4.2): held from this visit's reads
     when a screen already has them, so the Log's line is there on the
     first frame; read otherwise, the line holding its place. */
  const [spine, setSpine] = useState<SpineFacts | null | undefined>(() => heldSpineFacts() ?? undefined);
  const [spineLate] = useState(() => spine === undefined);
  useEffect(() => {
    if (!spineLate) return;
    let live = true;
    void readSpineFacts().then((s) => {
      if (live) setSpine(s);
    });
    return () => {
      live = false;
    };
  }, [spineLate]);
  const [busy, setBusy] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    void readBusy(new Date()).then((n) => {
      if (live) setBusy(n);
    });
    return () => {
      live = false;
    };
  }, []);

  /* The App Store's price and its offer, and whether this account is
     already unlocked (then "You're in", never a second plan: 3.1.2(b)). */
  const loadProduct = useCallback(async () => {
    setStore("loading");
    const out = await products(PREMIUM_PRODUCT_IDS);
    const found = out.status === "ok" ? premiumOrder(out.products) : [];
    setPlans(found);
    setPicked((id) => (found.some((p) => p.id === id) ? id : (found[0]?.id ?? id)));
    setStore((s) => (s === "loading" ? (found.length > 0 ? "ready" : "noProduct") : s));
  }, []);
  /* With Premium already on, how it is cancelled and who refunds it
     depend on where it came from (#792, #796): undefined while that is
     read; a null in it where there is nothing to cancel, nobody was paid,
     or nothing is known. */
  const [way, setWay] = useState<PremiumWay | undefined>(undefined);
  useEffect(() => {
    let live = true;
    void loadProduct();
    fetchProfile()
      .then((p) => {
        if (!live || !p?.premium) return;
        setStore("have");
        void readPremiumWay(p).then((w) => {
          if (live) setWay(w);
        });
      })
      .catch(() => {
        // Unread, the sheet sells as it would; the server never sells a second plan.
      });
    return () => {
      live = false;
    };
  }, [loadProduct]);

  /* The free trial on the picked plan, only as StoreKit offers it and the
     rollback allows (one offer across the group: StoreKit decides who). */
  const [copyOn] = useState(() => trialCopyOn());
  const offer = copyOn && product ? trialOffer(product) : null;
  const end = offer ? trialEnd(offer, now) : null;
  const byDate = end ? cancelBy(end, now) : null;
  const trial = offer
    ? {
        words: trialWords(offer.length),
        tap: trialTap(offer.length),
        cancelBy: byDate ? cancelByLabel(byDate, now) : null,
        endShort: end ? cancelByLabel(end, now) : null,
        cancelDay: byDate ? trialDay(byDate, now) : 0,
        endDay: end ? trialDay(end, now) : 0,
      }
    : null;
  /* What the shelf is showing. Each kind has exactly one filled tap, but
     v1's own "You're in", which moves on by itself. */
  const kind: ShelfKind = unlocked
    ? unlocked.kind === "trial"
      ? "inTrial"
      : "inPaid"
    : store === "have"
      ? "have"
      : needsAccount
        ? "account"
        : store === "other"
          ? "other"
          : storeLine?.kind === "kept"
            ? "kept"
            : storeLine?.kind === "refused"
              ? "refused"
              : "sell";
  /* A purchase waiting on Ask to Buy, or bought and not confirmed: its
     start, and whether it was a trial, are not known, so no date is said
     about it (plan 3.4, #775), in the shelf or in the Questions. Nor once
     nothing here can start a trial: Premium already on, another
     account's plan, a purchase made (#784). Every date the sheet says
     comes through `dates`. */
  const outstanding = !!storeLine?.kind;
  /** Ask to Buy waiting on the Apple Account's approval. */
  const pending = storeLine?.kind === "pending";
  const dates = sheetDates({ kind, outstanding, cancelBy: trial?.cancelBy ?? null, endShort: trial?.endShort ?? null });
  const steps: TimelineStep[] | null =
    dates && product && trial
      ? timelineSteps({ ...dates, cancelDay: trial.cancelDay, endDay: trial.endDay, price: product.displayPrice, reach })
      : null;
  /* The plans are offered, and picked from, wherever the sheet still sells. */
  const selling = kind === "sell" || kind === "account";
  /* "No payment due now" over the trial's tap: true only while the shelf
     sells a trial it can date (nothing is charged at the purchase). It is
     the state's one negation, so the mantra stands only where it doesn't. */
  const reassure = kind === "sell" && !!trial && !!dates;

  // The scrolling part fades at its foot while there is more under it,
  // and at its top once it has been scrolled under the head.
  const scroller = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const [under, setUnder] = useState(false);
  const measure = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const pad = parseFloat(getComputedStyle(el).paddingBottom) || 0;
    setMore(el.scrollHeight - el.scrollTop - el.clientHeight > pad + 1);
    setUnder(el.scrollTop > 1);
  }, []);
  useEffect(() => {
    const el = scroller.current;
    measure();
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    for (const child of Array.from(el.children)) ro.observe(child);
    return () => ro.disconnect();
  }, [measure, store, storeLine, unlocked]);

  /* The account ask took Subscribe's place under the keyboard's focus:
     focus goes to the note, so a screen reader reads it; otherwise the
     shelf's live region says it once (as v1). */
  const [spoken, setSpoken] = useState("");
  useEffect(() => {
    if (!needsAccount) {
      setSpoken("");
      return;
    }
    const active = document.activeElement;
    if (!active || active === document.body) note.current?.focus({ preventScroll: true });
    else setSpoken(PAYWALL_COPY.needsAccount);
  }, [needsAccount]);

  /* The trial's "You're in" is Demos's moment: every other Demos on the
     page steps off while it is up (app/globals.css, `data-premium-moment`). */
  const trialIn = unlocked?.kind === "trial";
  useEffect(() => {
    if (!trialIn) return;
    const root = document.documentElement;
    root.setAttribute("data-premium-moment", "");
    return () => root.removeAttribute("data-premium-moment");
  }, [trialIn]);

  /* After a purchase the page behind reads again (v1's reload, or the
     opener's continuation), once, by whichever way the person leaves. */
  const moved = useRef(false);
  const unlockedRef = useRef(unlocked);
  unlockedRef.current = unlocked;
  const moveOn = useCallback(() => {
    if (moved.current) return;
    moved.current = true;
    if (onUnlocked) onUnlocked();
    else window.location.reload();
  }, [onUnlocked]);
  const close = useCallback(() => {
    onClose();
    if (unlockedRef.current) moveOn();
  }, [onClose, moveOn]);

  /** What a purchase or a restore came to (v1's `landStore`, with the trial's "You're in"). */
  function landStore(out: PlanOutcome, from: "buy" | "restore") {
    setStore((s) => (s === "busy" || s === "restoring" || s === "checking" ? (productRef.current ? "ready" : "noProduct") : s));
    switch (out.status) {
      case "on": {
        forgetProfile();
        haptic("purchaseDone");
        const youreIn = youreInFor(out, offer?.length ?? null, new Date());
        setUnlocked(youreIn);
        // v1's "You're in" moves on by itself; the trial's waits for an answer (plan D4).
        if (youreIn.kind === "plain") setTimeout(moveOn, 900);
        return;
      }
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
        /* Apple took it and the server hasn't confirmed it: a warning,
           never an error, since nothing failed that the person did. */
        haptic("warning");
        setStoreLine({ text: MONEY_COPY.kept, alert: false, help: MONEY_KEPT_HELP, kind: "kept" });
        return;
      case "refused":
        /* Apple completed it and Ethos's server turned it down: its own
           state, never the payment-method line (false here) and never a
           Subscribe (a second purchase). A person is the way on. */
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
        /* Offline (StoreKit's network error, or the phone says so) is the
           network's, never the payment method's (the review of the
           premium-states round). */
        setStoreLine(from === "buy" ? buyFailedLine(out.message, typeof navigator === "undefined" || navigator.onLine !== false) : MONEY_LINES.restoreFailed);
        return;
      default:
        haptic("error");
        setStoreLine(from === "buy" ? MONEY_LINES.failed : MONEY_LINES.restoreFailed);
    }
  }

  /**
   * Check again, from the kept state: the held transaction goes to the
   * server again through Restore's path (Apple's sync, then every current
   * and unfinished transaction, confirmed and finished on a 200). Premium
   * on, another account's, or an account needed: that state. Anything
   * else leaves the purchase as it was, kept, and says so again.
   */
  async function checkAgain() {
    if (store === "busy" || store === "restoring" || store === "checking") return;
    const id = attempts.start();
    setStore("checking");
    const out = await restorePlan();
    if (!attempts.live(id)) return;
    if (out.status === "on" || out.status === "other" || out.status === "needsAccount" || out.status === "testOnly") {
      setStoreLine(null);
      landStore(out, "restore");
      return;
    }
    setStore((s) => (s === "checking" ? (productRef.current ? "ready" : "noProduct") : s));
    /* Nothing to send any more: the shell's listener may have confirmed it already. */
    if (out.status === "none" && (await premiumNow())) {
      if (!attempts.live(id)) return;
      setStoreLine(null);
      landStore({ status: "on" }, "restore");
      return;
    }
    haptic("warning");
    setKeptAgain((k) => !k);
  }

  /* While kept, a confirm the shell made (its listener, a renewal, the
     next start) turns Premium on here, as the kept line says it will. */
  const keptNow = kind === "kept";
  useEffect(() => {
    if (!keptNow) return;
    let live = true;
    const heard = () => {
      void premiumNow().then((on) => {
        if (!live || !on) return;
        setStoreLine(null);
        setUnlocked({ kind: "plain" });
        haptic("purchaseDone");
        setTimeout(moveOn, 900);
      });
    };
    window.addEventListener(STORE_CONFIRMED_EVENT, heard);
    return () => {
      live = false;
      window.removeEventListener(STORE_CONFIRMED_EVENT, heard);
    };
  }, [keptNow, moveOn]);

  /** Subscribe or Try it free: StoreKit's sheet, then the server, then the transaction is finished. */
  async function subscribe() {
    if (store === "busy" || store === "restoring" || store === "checking" || store === "loading") return;
    if (!product) {
      if (store === "noProduct") void loadProduct();
      return;
    }
    const me = await accountId();
    if (!me) {
      setNeedsAccount(true);
      return;
    }
    const id = attempts.start();
    setStore("busy");
    setStoreLine(null);
    const out = await buyPremium(me, product.id);
    if (!attempts.live(id)) return;
    landStore(out, "buy");
  }

  /** Restore, from its tap only: Apple's sync may ask for the Apple Account's password. */
  async function restoreTap() {
    if (store === "busy" || store === "restoring" || store === "checking") return;
    const id = attempts.start();
    setStore("restoring");
    setStoreLine(null);
    const out = await restorePlan();
    if (!attempts.live(id)) return;
    landStore(out, "restore");
  }

  /* The day-12 reminder books itself once the server has verified a free
     trial (Timothy, 17 Dec: "we remind you" must be true): granted, it
     books; never asked, iOS is asked here, on "You're in", and a yes
     books it; denied or no plugin, nothing is asked and the line says the
     date to keep. Once per "You're in" (lib/native-reminders.ts, id 4390). */
  const booking = useRef(false);
  useEffect(() => {
    if (unlocked?.kind !== "trial" || !unlocked.end || !unlocked.cancelBy || unlocked.booking || booking.current) return;
    if (reach !== "granted" && reach !== "prompt") return;
    const { end, cancelBy: by, environment } = unlocked;
    if (trialReminderAt({ end, cancelBy: by, now: new Date() }) === null) return;
    booking.current = true;
    setUnlocked({ ...unlocked, booking: "busy" });
    void bookTrialReminder({ end, cancelBy: by, now: new Date(), environment }).then((out) =>
      setUnlocked((u) => (u?.kind === "trial" ? { ...u, booking: out } : u))
    );
  }, [unlocked, reach]);

  const headStays = usePaywallHeadStays();
  // The opener's own headline wins; then the sheet's, the same for every account.
  const title = headline ?? headlineFor({});
  const head = (
    <>
      <PremiumMark variant="chip" tone="plum" />
      <h2 data-look="paywall-v2-headline" className="font-display mt-2.5 text-title text-balance text-cream [@media(max-height:699px)]:mt-1.5">
        {taste && title.includes(". ") ? (
          <>
            <span className="block">{title.slice(0, title.indexOf(". ") + 1)}</span>{" "}
            <span className="block">{title.slice(title.indexOf(". ") + 2)}</span>
          </>
        ) : (
          title
        )}
      </h2>
      {/* What free keeps, under the sheet's own headline only (an opener's
          headline says its own reason, the capped take's is the allowance),
          and only while the sheet sells: once Premium is on it is not theirs. */}
      {!headline && selling && (
        <p data-look="paywall-allowance" className="mt-1 text-body text-cream/70 [@media(max-height:699px)]:mt-0.5 [@media(max-height:699px)]:text-caption">
          {SHEET_V2_COPY.allowance}
        </p>
      )}
      {taste && <p className="mt-1.5 text-body text-cream/80">{taste}</p>}
    </>
  );
  /* What Premium adds: the Log's line waits for the person's count, in its place. */
  const lines = benefitLines(spine ?? null, now);

  const loading = store === "loading";
  /* What the shelf holds, so a change glides (Morph): loading to the
     trial's shelf cross-fades, loading to v1's terms stays one shelf. */
  const morphId = kind === "sell" ? (trial ? "trial" : "buy") : kind;

  /* The trial's "You're in": what the phone can do decides the line and the tap. */
  const youreIn = unlocked?.kind === "trial" ? unlocked : null;
  const inBy = youreIn?.cancelBy ? cancelByLabel(youreIn.cancelBy, now) : null;
  const canBook =
    !!youreIn?.end &&
    !!youreIn.cancelBy &&
    (reach === "granted" || reach === "prompt") &&
    trialReminderAt({ end: youreIn.end, cancelBy: youreIn.cancelBy, now }) !== null;
  const booked = youreIn?.booking ?? null;
  /* Booked: its date and hour. Denied (now, or when asked here): the date
     above is the one to keep, and the way to cancel. Being booked: says so.
     No plugin, too late to ring, or iOS refused: the way to cancel. */
  const inLine =
    booked === "booked" && inBy
      ? { look: "paywall-reminder-set", text: reminderSetLine(inBy, formatHour(TRIAL_REMINDER_HOUR)) }
      : booked === "denied" || (!canBook && reach === "denied")
        ? { look: "paywall-in-line", text: SHEET_V2_COPY.deniedLine }
        : booked === "busy" || (booked === null && canBook)
          ? { look: "paywall-reminder-busy", text: SHEET_V2_COPY.setting }
          : { look: "paywall-in-line", text: SHEET_V2_COPY.absentLine };

  function shelf() {
    switch (kind) {
      case "inTrial":
        /* Demos's moment (plan 3.4): his hello on the plum, as the price
           drop's, the cancel-by date, then what the phone did about the
           reminder (booked by itself, Timothy, 17 Dec), and Done. One filled tap. */
        return (
          <div data-look="paywall-youre-in">
            <div role="status" className="arrive">
              <div className="flex items-center gap-2">
                <DemosArt pose="hello" size={112} className="!mx-0 -ml-1 max-[359px]:!h-[88px] max-[359px]:!w-[88px]" />
                {/* A sentence a line, so "I'll" never ends one: "You're in. /
                    I'll be listening." */}
                <SpeechBubble tail="left" material="plum" className="min-w-0 flex-1 text-pretty">
                  {SHEET_V2_COPY.demos.split(/(?<=\.) /).map((line, i) => (
                    <span key={line} className="block">
                      {/* The space a line break eats, so the words read as one
                          line to a screen reader and in the text. */}
                      {i > 0 && " "}
                      {line}
                    </span>
                  ))}
                </SpeechBubble>
              </div>
              {inBy && (
                <p data-look="paywall-cancel-by" className="mt-3 text-center text-link text-balance text-cream/80">
                  {cancelByLine(inBy)}
                </p>
              )}
            </div>
            {/* Its slot holds two lines, so the line that lands after the
                booking takes the place the busy line held. */}
            <p
              role="status"
              data-look={inLine.look}
              key={inLine.look}
              className="arrive mt-2 min-h-[2.9em] text-center text-caption leading-relaxed text-balance text-cream/80"
            >
              {inLine.text}
            </p>
            <button type="button" data-look="paywall-done" onClick={moveOn} className={`${ACTION_TONAL_CLASS} relative mt-3`}>
              {APP_PAYWALL_COPY.done}
              <TapTick moment="primary" />
            </button>
          </div>
        );
      case "inPaid":
        /* A paid or unverified purchase: v1's "You're in", moving on by itself. No tap. */
        return (
          <div role="status" data-look="paywall-youre-in" className="arrive rounded-card bg-cream/10 p-5 text-center">
            <div className="font-display text-title">{PAYWALL_COPY.unlockedTitle}</div>
            <p className="mt-1 text-caption text-cream/70">{PAYWALL_COPY.unlockedLine}</p>
          </div>
        );
      case "have":
        return (
          <>
            <div role="status" data-look="paywall-youre-in" className="arrive rounded-card bg-cream/10 p-5 text-center">
              <div className="font-display text-title">{PAYWALL_COPY.unlockedTitle}</div>
              <p className="mt-1 text-caption text-cream/70">{STORE_COPY.have}</p>
            </div>
            <SheetDone onClose={onClose} className={`${ACTION_TONAL_CLASS} mt-3`} />
          </>
        );
      case "account":
        return (
          <>
            <p
              ref={note}
              tabIndex={-1}
              className="arrive rounded-control bg-cream/10 p-4 text-body leading-snug text-cream/85 outline-none!"
            >
              {PAYWALL_COPY.needsAccount}
            </p>
            <Link href={authHref("signup", here)} className={`${ACTION_TONAL_CLASS} mt-3`}>
              {PAYWALL_COPY.createAccount}
            </Link>
            <Link
              href={authHref("signin", here)}
              className="font-display mt-1 flex min-h-11 w-full items-center justify-center text-link text-cream"
            >
              {PAYWALL_COPY.haveAccount}
            </Link>
            <NotYet onClose={onClose} className="font-display mt-1 min-h-11 w-full text-link text-cream/70" />
          </>
        );
      case "other":
        return (
          <>
            <p role="status" data-look="paywall-other" className="arrive rounded-control bg-cream/10 p-4 text-body leading-snug text-cream/85">
              {otherAccountLine(otherAccount)}
            </p>
            <Link href={authHref("signin", here)} className={`${ACTION_TONAL_CLASS} mt-3`}>
              {STORE_COPY.signInToIt}
            </Link>
            <NotYet onClose={onClose} label={STORE_COPY.notNow} className="font-display mt-1 min-h-11 w-full text-link text-cream/70" />
          </>
        );
      case "kept":
        /* Apple took the purchase and the server hasn't confirmed it (the
           B04 finding): the sheet stops selling, so a second purchase is
           never invited, says the one fact the phone holds, and offers
           what can work now. The panel is the other account's material;
           it lands again on every Check again that finds it still out. */
        return (
          <div data-look="paywall-kept">
            <div key={String(keptAgain)} role="status" className="arrive rounded-control bg-cream/10 p-4">
              <h3 className="font-display text-detail text-balance text-cream">{MONEY_COPY.keptHead}</h3>
              <p data-look="paywall-store-line" className="mt-1 text-caption leading-relaxed text-pretty text-cream/80">
                {MONEY_COPY.kept}
              </p>
            </div>
            <button
              type="button"
              data-look="paywall-check-again"
              onClick={() => void checkAgain()}
              aria-disabled={store === "checking" || undefined}
              aria-busy={store === "checking" || undefined}
              className={`${ACTION_TONAL_CLASS} relative mt-3`}
            >
              {store === "checking" ? MONEY_COPY.checking : MONEY_COPY.checkAgain}
              {store !== "checking" && <TapTick moment="primary" />}
            </button>
            <div className="mt-1 flex items-center justify-center gap-8">
              <EmailUs where={MONEY_KEPT_HELP} className={STORE_LINK} />
              <NotYet onClose={onClose} label={MONEY_COPY.close} className={STORE_LINK} />
            </div>
          </div>
        );
      case "refused":
        /* Apple took the purchase and Ethos's server refused it (the
           review of the premium-states round): the kept panel's recipe,
           headed with what the phone knows. The one tap is a person, since
           nothing on the phone can confirm it now; no Subscribe, so a
           second purchase is never invited. */
        return (
          <div data-look="paywall-refused">
            <div role="alert" className="arrive rounded-control bg-cream/10 p-4">
              <h3 className="font-display text-detail text-balance text-cream">{MONEY_COPY.refusedHead}</h3>
              <p data-look="paywall-store-line" className="mt-1 text-caption leading-relaxed text-pretty text-cream/80">
                {MONEY_COPY.refused}
              </p>
            </div>
            <a data-look="paywall-email" href={problemMailto(MONEY_REFUSED_HELP)} className={`${ACTION_TONAL_CLASS} relative mt-3`}>
              {MONEY_COPY.emailUs}
            </a>
            <div className="mt-1 flex items-center justify-center">
              <NotYet onClose={onClose} label={MONEY_COPY.close} className={STORE_LINK} />
            </div>
          </div>
        );
      case "sell":
        return (
          <>
            {store === "noProduct" && <MoneyLineView line={MONEY_LINES.noProduct} className="mb-3" />}
            {storeLine && <MoneyLineView line={storeLine} className="mb-3" />}
            {/* What a trial costs today, said over its tap (Charles Liu's
                third test: when you get charged). */}
            {reassure && (
              <p
                data-look="paywall-no-payment"
                className="mb-2.5 flex items-center justify-center gap-1.5 text-caption font-semibold text-cream [@media(max-height:699px)]:mb-2"
              >
                <span aria-hidden className="text-cream">
                  <IconCheck size={14} />
                </span>
                {SHEET_V2_COPY.noPaymentNow}
              </p>
            )}
            {/* The one filled tap: the trial's, its length StoreKit's, where
                the picked plan offers one; Subscribe otherwise. Busy is
                aria-disabled, never disabled: a disabled button drops the
                keyboard's focus to <body>. */}
            {/* Ask to Buy waiting: the tap is Done, which closes the sheet,
                so a second purchase is never invited (ShelfTap). */}
            <ShelfTap
              done={pending}
              onClose={onClose}
              onTap={() => void subscribe()}
              look="paywall-subscribe"
              disabled={loading || store === "busy" || store === "restoring" || store === "checking"}
              busy={store === "busy"}
              tick={store === "ready"}
              className={`${ACTION_TONAL_CLASS} relative`}
            >
              {store === "busy"
                ? STORE_COPY.busy
                : store === "noProduct"
                  ? STORE_COPY.tryAgain
                  : trial
                    ? trial.tap
                    : STORE_COPY.subscribe}
            </ShelfTap>
            {/* The terms under the tap that agrees to them (3.1.2): the
                trial and what it renews into, the picked plan's price and
                period, auto-renewal and where to cancel. Held while
                StoreKit answers, so nothing moves when they land, and no
                trial word before it has. Not under Ask to Buy's Done, which
                agrees to nothing: the purchase is made and waiting. */}
            {pending ? null : product ? (
              <p data-look="paywall-terms" className="mt-2 text-center text-link font-medium text-balance text-white/72 [@media(max-height:699px)]:mt-1.5">
                {planTerms({ trial: trial ? trial.words : null, price: product.displayPrice, period: periodOfProduct(product) })}
              </p>
            ) : loading ? (
              <div aria-hidden data-look="paywall-terms-hold" className="mt-2 flex h-[2.7em] flex-col items-center justify-around text-link">
                {TERMS_BARS.map((w) => (
                  <span key={w} className={`block h-[0.8em] rounded-[4px] bg-cream/15 motion-safe:animate-pulse ${w}`} />
                ))}
              </div>
            ) : null}
            {/* Restore (Apple wants it on the purchase screen), the Terms of
                Use and Privacy, which open over the sheet, and the way out. */}
            <div data-look="paywall-links" className="-mx-1 mt-1 flex items-center justify-between [@media(max-height:699px)]:mt-0.5">
              <button
                type="button"
                onClick={() => void restoreTap()}
                aria-disabled={store === "busy" || store === "restoring" || undefined}
                aria-busy={store === "restoring" || undefined}
                className={STORE_LINK}
              >
                {store === "restoring" ? STORE_COPY.restoring : STORE_COPY.restore}
              </button>
              <a href={APPLE_EULA_URL} target="_blank" rel="noopener noreferrer" className={STORE_LINK}>
                {STORE_COPY.termsOfUse}
              </a>
              <a href="/privacy" onClick={openOverSheet} className={STORE_LINK}>
                {STORE_COPY.privacy}
              </a>
              {/* While Ask to Buy waits, Done is the way out. */}
              {!pending && <NotYet onClose={onClose} className={STORE_LINK} />}
            </div>
          </>
        );
    }
  }

  const worth = worthAnswer({ busy, trial: trial?.words ?? null, cancelBy: dates?.cancelBy ?? null });
  /* The refund and third questions: held while their answers are read
     (null), left out where nothing true answers them (undefined: Premium
     from a code, or from a source that couldn't be read). */
  const wayHeld = kind === "have" && way === undefined;
  const cancel = sheetCancelAnswer(kind, !!trial, way?.cancel);
  const refundSaid = sheetRefundAnswer(kind, way?.source);
  const refund: Question | null | undefined = wayHeld
    ? null
    : refundSaid
      ? { look: "refund", q: SHEET_V2_COPY.refund, a: refundSaid }
      : undefined;
  const third: Question | null | undefined =
    loading || wayHeld
      ? null
      : dates
        ? { look: "forget", q: SHEET_V2_COPY.forget, a: forgetAnswer(dates.cancelBy, reach, formatHour(TRIAL_REMINDER_HOUR)) }
        : cancel
          ? { look: "cancel", q: SHEET_V2_COPY.cancel, a: cancel }
          : undefined;

  return (
    <Overlay label="Premium" onClose={close} onLeave={attempts.abandon} className="w-full max-w-[430px]">
      <div
        data-look="paywall-v2"
        className="card-premium paywall-glow flex max-h-[calc(100dvh-max(1rem,env(safe-area-inset-top)))] w-full max-w-[430px] flex-col overflow-hidden rounded-t-sheet text-cream"
      >
        <div className="shrink-0 px-6 pt-4">
          <div aria-hidden className={`mx-auto h-1 w-10 rounded-full bg-cream/30 ${headStays ? "mb-4 [@media(max-height:699px)]:mb-2.5" : "mb-3"}`} />
          {headStays && head}
        </div>
        <div
          ref={scroller}
          onScroll={measure}
          data-more={more || undefined}
          data-under={under || undefined}
          className={`paywall-scroll min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-6 pb-4 ${headStays ? "pt-3.5 [@media(min-height:840px)]:pt-4 [@media(max-height:699px)]:pt-3" : "pt-1"}`}
        >
          {!headStays && head}
          {/* What Premium adds (Charles Liu's second test), three lines on
              the first screen at every height. */}
          <Benefits lines={lines} held={spine === undefined} late={spineLate} className={headStays ? "" : "mt-4"} />
          {/* Where the sheet sells: the three plans, Yearly picked, then the
              trial's timeline in three lines, held while StoreKit answers. */}
          {/* Hidden while a purchase is out (Ask to Buy): a plan picked
              then would buy nothing. */}
          {selling && !outstanding && store !== "noProduct" && <PlanPicker plans={plans} picked={product?.id ?? null} onPick={setPicked} loading={loading} />}
          {selling && (steps ? <Timeline steps={steps} /> : loading && copyOn ? <TimelineHold /> : null)}
          {/* Not while a purchase is kept: the shelf says the one fact there is. */}
          {kind !== "kept" && kind !== "refused" && <Questions worth={worth} refund={refund} third={third} />}
          {/* The mantra, where the shelf says no other negation (COPY-RULES: one a screen). */}
          {!reassure && (
            <p className="mt-5 text-caption text-balance text-cream/60">{PAYWALL_COPY.closing}</p>
          )}
        </div>

        <div
          className={`shrink-0 border-t px-6 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] [@media(max-height:699px)]:pt-2.5 ${
            more ? "border-cream/15" : "border-transparent"
          }`}
        >
          <p role="status" className="sr-only">
            {spoken}
          </p>
          <Morph id={morphId}>{shelf()}</Morph>
        </div>
      </div>
    </Overlay>
  );
}

/** The App Store's part of the sheet's state, as v1 names it. */
type StorePhase = "loading" | "ready" | "noProduct" | "busy" | "restoring" | "checking" | "other" | "have";

/** After a purchase or a restore: v1's "You're in", or the trial's, with its dates and the reminder's answer. */
type Unlocked = YoureIn & { booking?: "busy" | TrialBooking };

/** Two bars, centred, so the held terms read as words to come. */
const TERMS_BARS = ["w-full", "w-3/4"];

/** One of the three Questions. */
interface Question {
  look: "worth" | "refund" | "forget" | "cancel";
  q: string;
  a: string;
}

/**
 * Questions (plan 3.1, row 5), under a quiet label like the plans', in
 * the parent's rhythm (28 under the block above, DESIGN rule 7: the
 * spacers that pushed it under the fold made empty plum bands, the
 * review of 18 Dec): three rows that open in place, each at least 44
 * tall, the answer dropping out of its row. The third is "What
 * if I forget to cancel?" while a trial shows and "How do I cancel?"
 * otherwise, held as a skeleton until StoreKit says which. With Premium
 * already on, the refund and the cancel rows are held until the sheet
 * knows where it came from, and either is left out (undefined) where
 * nothing true answers it.
 */
function Questions({ worth, refund, third }: { worth: string; refund: Question | null | undefined; third: Question | null | undefined }) {
  const head = useId();
  const rows: (Question | null)[] = [
    { look: "worth", q: SHEET_V2_COPY.worth, a: worth },
    ...(refund === undefined ? [] : [refund]),
    ...(third === undefined ? [] : [third]),
  ];
  return (
    <section data-look="paywall-questions" aria-labelledby={head} className="mt-7">
      <h3 id={head} className="text-link font-semibold text-cream/70">
        {SHEET_V2_COPY.questions}
      </h3>
      <ul className="mt-1">
        {rows.map((row, i) =>
          row ? (
            <QuestionRow key={row.look} row={row} />
          ) : (
            <li key={`hold-${i}`} aria-hidden data-look="paywall-q-hold" className="flex min-h-11 items-center border-t border-cream/15">
              <span className="block h-[0.8em] w-3/5 rounded-[4px] bg-cream/15 text-row motion-safe:animate-pulse" />
            </li>
          )
        )}
      </ul>
    </section>
  );
}

function QuestionRow({ row }: { row: Question }) {
  const [open, setOpen] = useState(false);
  const answer = useId();
  return (
    <li data-look={`paywall-q-${row.look}`} className="border-t border-cream/15 first:border-t-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={answer}
        onClick={() => setOpen((o) => !o)}
        className="press-row flex min-h-11 w-full items-center gap-3 py-2.5 text-left"
      >
        <span className="font-display min-w-0 flex-1 text-row text-cream">{row.q}</span>
        <span className={`dur-base transition-transform ${open ? "rotate-90" : ""}`}>
          <Disclosure className="text-cream/60" />
        </span>
      </button>
      {open && (
        <p id={answer} className="reveal pb-3 text-body leading-snug text-pretty text-cream/80">
          {row.a}
        </p>
      )}
    </li>
  );
}

/**
 * The trial's timeline (Timothy, 17 Dec), three lines, one a step (18 Dec):
 * Today, the cancel-by day and the day the plan starts, each a 22px node
 * on a short rail, its day and date in the ledger's weight and what
 * happens beside it, so it says when you are charged in 82px where it
 * took 200. The free span (today to the reminder) is drawn solid; the
 * last leg, to the charge, faint. Its head is for a screen reader: the
 * steps say it to the eye. A long step (notifications off) wraps under
 * its day. It stands 24 under the plans at every height: from 812 tall
 * it is whole above the fade, and at 375x667 its first step sits under
 * the fade as the sign there is more (the review of 18 Dec).
 */
function Timeline({ steps }: { steps: TimelineStep[] }) {
  const head = useId();
  return (
    <section aria-labelledby={head} className="mt-6">
      <h3 id={head} className="sr-only">
        {SHEET_V2_COPY.timelineLabel}
      </h3>
      <ol data-look="paywall-timeline">
        {steps.map((s, i) => (
          <li key={s.key} data-look={`paywall-step-${s.key}`} className="relative flex items-start gap-3 pb-2 last:pb-0">
            <span
              aria-hidden
              className={`grid size-[22px] shrink-0 place-items-center rounded-full ${
                i === 0 ? "bg-cream text-[#3c2043]" : "border border-cream/40 text-cream"
              }`}
            >
              {s.key === "start" ? <IconCheck size={13} /> : s.key === "cancel" ? <BellGlyph /> : <IconFlag size={12} />}
            </span>
            {i < steps.length - 1 && (
              <span aria-hidden className={`absolute top-[22px] bottom-0 left-[10px] w-0.5 ${i === 0 ? "bg-cream/70" : "bg-cream/25"}`} />
            )}
            <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3 pt-px">
              <span className="font-display text-row text-cream">{s.when}</span>
              <span className="text-caption text-pretty text-cream/80">{s.what}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** The timeline's room while StoreKit answers: three nodes beside bars, no word of a trial. */
function TimelineHold() {
  return (
    <div aria-hidden data-look="paywall-timeline-hold" className="mt-6">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-3 pb-2 last:pb-0">
          <span className="size-[22px] shrink-0 rounded-full bg-cream/10" />
          <span className="block h-3 w-2/5 rounded-[4px] bg-cream/15 motion-safe:animate-pulse" />
          <span className="ml-auto block h-3 w-1/4 rounded-[4px] bg-cream/10 motion-safe:animate-pulse" />
        </div>
      ))}
    </div>
  );
}

/** Each line of what Premium adds wears its own glyph: the Log's trend, the games' stopwatch, the boss's mark. */
const BENEFIT_GLYPHS: Record<SheetBenefit["key"], (p: { size?: number }) => React.ReactNode> = {
  log: IconTrend,
  games: IconStopwatch,
  boss: IconBoss,
};

/**
 * What Premium adds (lib/paywall-v2-copy.ts `benefitLines`): three short
 * lines, each its glyph bare in the cream and its words in the cream at
 * 500, the brightest body text on the sheet after the headline, 14
 * under 390 wide so the games' line holds one line at 375, and 13 under
 * 360 wide. The
 * Log's line holds its place, unseen, while the person's count is read,
 * and lands with `.arrive`.
 */
function Benefits({ lines, held, late, className }: { lines: SheetBenefit[]; held: boolean; late: boolean; className: string }) {
  return (
    <ul data-look="paywall-benefits" className={`space-y-2.5 [@media(max-height:699px)]:space-y-1.5 ${className}`}>
      {lines.map(({ key, text }) => {
        const Glyph = BENEFIT_GLYPHS[key];
        const waits = key === "log" && late;
        return (
          <li key={key} className="flex items-center gap-3">
            <span aria-hidden className="shrink-0 text-cream">
              <Glyph size={20} />
            </span>
            <span
              className={`min-w-0 text-body leading-snug font-medium text-balance text-cream max-[389px]:text-row max-[359px]:text-caption ${waits && held ? "invisible" : ""} ${waits && !held ? "arrive" : ""}`}
            >
              {text}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** A bell, the reminder's node: the app's glyph weight (components/Icon.tsx), drawn here for its one use. */
function BellGlyph() {
  return (
    <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z" />
      <path d="M10 21h4" />
    </svg>
  );
}

/**
 * The three plans (lib/premium-plans.ts), as StoreKit prices them: a radio
 * group, arrows moving the pick (lib/use-roving-radio.ts), under the
 * subscription's title (3.1.2). Each row says its name, StoreKit's price
 * and its period on one line; Yearly also its price a month and its
 * saving against twelve months of Monthly, both from StoreKit's own
 * prices and only when both are known, the saving a tab on the row's top
 * edge; under 360 wide the period stands under the price. The billed price is the row's
 * largest figure and the largest money on the sheet (3.1.2(c)); the price
 * a month is smaller, under the name. The picked row is the body's
 * brightest object (Charles Liu's first test: unmistakable), a cream ring
 * round a lifted fill with a filled check (`.plan-row-on`,
 * app/globals.css); the others a quiet ring. Three held rows while
 * StoreKit answers, at the rows' own heights.
 */
function PlanPicker({
  plans,
  picked,
  onPick,
  loading,
}: {
  plans: StoreProduct[];
  picked: string | null;
  onPick: (id: string) => void;
  loading: boolean;
}) {
  const head = useId();
  const yearly = plans.find((p) => p.id === PREMIUM_YEARLY) ?? null;
  const save = yearlySaving(yearly, plans.find((p) => p.id === PREMIUM_MONTHLY) ?? null);
  const ids = plans.map((p) => p.id);
  const { getItemProps } = useRovingRadio({ values: ids, value: picked, onChange: onPick });
  return (
    <section data-look="paywall-plans" aria-labelledby={head} className="mt-7 [@media(max-height:699px)]:mt-3.5">
      <h3 id={head} className="text-link font-semibold text-cream/70">
        {SHEET_V2_COPY.plans}
      </h3>
      {loading ? (
        <div aria-hidden data-look="paywall-plans-hold" className="mt-2 space-y-2 [@media(max-height:699px)]:space-y-1.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className={`rounded-control border border-cream/15 ${i === 0 ? "h-14" : "h-12"}`} />
          ))}
        </div>
      ) : (
        <div role="radiogroup" aria-labelledby={head} className="mt-2 space-y-2 [@media(max-height:699px)]:mt-1.5 [@media(max-height:699px)]:space-y-1.5">
          {plans.map((p, i) => {
            const on = p.id === picked;
            const words = PERIOD_WORDS[periodOfProduct(p)];
            const each = p.id === PREMIUM_YEARLY ? perMonthLine(p) : null;
            const badge = p.id === PREMIUM_YEARLY && save ? saveLine(save) : null;
            return (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={on}
                data-look={`paywall-plan-${periodOfProduct(p)}`}
                onClick={() => onPick(p.id)}
                {...getItemProps(p.id, i)}
                className={`${on ? "plan-row-on" : "plan-row"} press relative flex min-h-12 w-full items-center gap-3 rounded-control px-3.5 py-2 text-left [@media(max-height:699px)]:min-h-11 [@media(max-height:699px)]:py-1 transition-[background-color,border-color,box-shadow] dur-base`}
              >
                {/* The radio's mark: picked, a filled cream disc with the
                    sheet's plum check; otherwise a quiet ring. */}
                {on ? (
                  <span aria-hidden className="grid size-[22px] shrink-0 place-items-center rounded-full bg-cream text-[#3c2043]">
                    <IconCheck size={14} />
                  </span>
                ) : (
                  <span aria-hidden className="size-[22px] shrink-0 rounded-full border-2 border-cream/40" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="font-display block text-detail text-cream">{words.name}</span>
                  {/* The saving stands on the row's top edge, a tab on its
                      ring, so the name, its price a month and the price keep
                      one line each at 320 in any storefront's figures. Lit
                      plum, the sheet's glow, never cream: the tap is the
                      sheet's one pale filled object (the review of 18 Dec). */}
                  {badge && (
                    <span
                      data-look="paywall-save"
                      className="font-display absolute -top-2.5 right-3.5 rounded-full bg-[#8a4a95] px-2 py-px text-suffix text-cream"
                    >
                      {badge}
                    </span>
                  )}
                  {each && (
                    <span data-look="paywall-per-month" className="block text-caption text-cream/75">
                      {each}
                    </span>
                  )}
                </span>
                <span className="flex shrink-0 flex-wrap items-baseline justify-end gap-x-1 text-right max-[359px]:flex-col max-[359px]:items-end">
                  <span data-look="paywall-plan-price" className="font-display text-num-s text-cream">
                    {p.displayPrice}
                  </span>
                  <span className="text-caption text-cream/75">{words.per}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

/** Not yet (and Not now): leaves the way Escape, the scrim and a pull do (#445). */
function NotYet({ onClose, className, label = PAYWALL_COPY.notYet }: { onClose: () => void; className: string; label?: string }) {
  const close = useOverlayClose(onClose);
  return (
    <button type="button" onClick={close} className={className}>
      {label}
    </button>
  );
}

/** Done, for an account already unlocked when the sheet opened: the sheet closes as an information sheet does. */
function SheetDone({ onClose, className }: { onClose: () => void; className: string }) {
  const close = useOverlayClose(onClose);
  return (
    <button type="button" onClick={close} data-look="paywall-done" className={className}>
      {APP_PAYWALL_COPY.done}
    </button>
  );
}

/**
 * The sell shelf's one tap: the trial's or Subscribe (or Try again), and
 * Done while Ask to Buy waits, which closes the sheet the way every way
 * out of it does (#445). One button, so each state has one filled tap.
 */
function ShelfTap({
  done,
  onClose,
  onTap,
  look,
  disabled,
  busy,
  tick,
  className,
  children,
}: {
  done: boolean;
  onClose: () => void;
  onTap: () => void;
  look: string;
  disabled: boolean;
  busy: boolean;
  tick: boolean;
  className: string;
  children: React.ReactNode;
}) {
  const close = useOverlayClose(onClose);
  return (
    <button
      type="button"
      data-look={done ? "paywall-done" : look}
      onClick={done ? close : onTap}
      aria-disabled={(!done && disabled) || undefined}
      aria-busy={(!done && busy) || undefined}
      className={className}
    >
      {done ? MONEY_COPY.done : children}
      {(done || tick) && <TapTick moment="primary" />}
    </button>
  );
}

/** The support door (Help's own words), opening a mail to Ethos that says where it came from. */
function EmailUs({ where, className, children = MONEY_COPY.emailUs }: { where: string; className: string; children?: React.ReactNode }) {
  return (
    <a data-look="paywall-email" href={problemMailto(where)} className={className}>
      {children}
    </a>
  );
}

/**
 * The shelf's one status slot (the premium-states plan, S5): caption 13
 * in cream at 80%, an alert for a failure and a status otherwise, never
 * terracotta. A line that says "or email us." is its own door (the
 * phrase is the link); any other line that offers help ends on Email us.
 */
function MoneyLineView({ line, className = "" }: { line: MoneyLine; className?: string }) {
  const parts = emailUsParts(line.text);
  return (
    <p
      role={line.alert ? "alert" : "status"}
      data-look="paywall-store-line"
      className={`arrive text-caption leading-relaxed text-pretty text-cream/80 ${className}`}
    >
      {parts && line.help ? (
        <>
          {parts.before}
          <EmailUs where={line.help} className={INLINE_LINK}>
            {parts.link}
          </EmailUs>
          {parts.after}
        </>
      ) : (
        line.text
      )}
      {!parts && line.help && (
        <>
          {" "}
          <EmailUs where={line.help} className={INLINE_LINK} />
        </>
      )}
    </p>
  );
}

/** A door inside a sentence: the text link in the shelf's cream, underlined so it reads as one where words surround it. */
const INLINE_LINK = "text-link text-cream underline decoration-cream/45 underline-offset-2";

/** The link row: a 44px target each, in the shelf's quiet voice (v1's). */
const STORE_LINK = "font-display inline-flex min-h-11 shrink-0 items-center whitespace-nowrap px-1 text-link text-cream/70 aria-disabled:text-cream/40";

/** Privacy opens in the system browser's sheet over the app, as the Terms of Use do, so the sheet is still there after. */
function openOverSheet(e: React.MouseEvent<HTMLAnchorElement>) {
  if (!isNativeApp() || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  const url = new URL("/privacy", window.location.origin).href;
  void import("@capacitor/browser")
    .then(({ Browser }) => Browser.open({ url, presentationStyle: "popover" }))
    .catch(() => window.location.assign("/privacy"));
}

/** Whether the server says Premium is on now, read afresh (a confirm the shell made, or Check again's last look). */
async function premiumNow(): Promise<boolean> {
  forgetProfile();
  try {
    return !!(await fetchProfile())?.premium;
  } catch {
    return false;
  }
}
