"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { DemosArt } from "@/components/DemosArt";
import { IconCheck, IconFlag } from "@/components/Icon";
import { benefitsFor, type PaywallProps } from "@/components/Paywall";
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
import {
  PREMIUM_PRODUCT_IDS,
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
  SHEET_V2_COPY,
  cancelByLine,
  forgetAnswer,
  headlineFor,
  heldSpineFacts,
  logLine,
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
  type PremiumWay,
  type ReminderReach,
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
 *   - The head's headline is the person's own record ("23 recordings
 *     since 12 Nov"), unless the opener brought its own.
 *   - The body, where the sheet sells (Timothy's calls of 17 Dec): the
 *     trial's timeline first, at every height (Today full access, Day 12
 *     we remind you, Day 14 the picked plan's price), then the three
 *     plans from StoreKit (lib/premium-plans.ts: Yearly picked on open,
 *     with its price a month and its saving against Monthly), then v1's
 *     four benefits, byte for byte (what the subscription provides), the
 *     Log line (dropped under 640 tall), three Questions that open in
 *     place, and the mantra, moved here from v1's shelf.
 *   - The shelf: the one filled tap ("Start 2-week free trial", its length
 *     StoreKit's, where the picked plan offers a trial; Subscribe
 *     otherwise), the terms under it (3.1.2: the trial and what it renews
 *     into, the picked plan's price and period, auto-renewal, where to
 *     cancel), and Restore, Terms of Use, Privacy and Not yet.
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
 * Every other state is v1's: loading, no product, Ask to Buy, bought and
 * not confirmed, the other account, a failure, test only, restoring,
 * nothing restored, the account ask, and an account already unlocked.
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
  const [benefits] = useState(() => benefitsFor(false));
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
  const [storeLine, setStoreLine] = useState<{ text: string; alert: boolean; kind?: "pending" | "kept" } | null>(null);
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
     when a screen already has them, so the headline is there on the
     first frame; read otherwise, the slot holding its height. */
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
          : "sell";
  /* A purchase waiting on Ask to Buy, or bought and not confirmed: its
     start, and whether it was a trial, are not known, so no date is said
     about it (plan 3.4, #775), in the shelf or in the Questions. Nor once
     nothing here can start a trial: Premium already on, another
     account's plan, a purchase made (#784). Every date the sheet says
     comes through `dates`. */
  const outstanding = !!storeLine?.kind;
  const dates = sheetDates({ kind, outstanding, cancelBy: trial?.cancelBy ?? null, endShort: trial?.endShort ?? null });
  const steps: TimelineStep[] | null =
    dates && product && trial
      ? timelineSteps({ ...dates, cancelDay: trial.cancelDay, endDay: trial.endDay, price: product.displayPrice, reach })
      : null;
  /* The plans are offered, and picked from, wherever the sheet still sells. */
  const selling = kind === "sell" || kind === "account";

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
    setStore((s) => (s === "busy" || s === "restoring" ? (productRef.current ? "ready" : "noProduct") : s));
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
        setStoreLine({ text: STORE_COPY.none, alert: false });
        return;
      case "testOnly":
        setStoreLine({ text: STORE_COPY.testOnly, alert: false });
        return;
      case "pending":
        setStoreLine({ text: STORE_COPY.pending, alert: false, kind: "pending" });
        return;
      case "kept":
        setStoreLine({ text: out.error ?? STORE_COPY.kept, alert: false, kind: "kept" });
        return;
      case "cancelled":
        return;
      case "unavailable":
        setStoreLine({ text: APP_PAYWALL_COPY.unavailable, alert: false });
        return;
      default:
        haptic("error");
        setStoreLine({ text: from === "buy" ? STORE_COPY.failed : STORE_COPY.restoreFailed, alert: true });
    }
  }

  /** Subscribe or Try it free: StoreKit's sheet, then the server, then the transaction is finished. */
  async function subscribe() {
    if (store === "busy" || store === "restoring" || store === "loading") return;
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
    if (store === "busy" || store === "restoring") return;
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
  // The opener's own headline wins; then the person's numbers; never a 0.
  const title = headline ?? (spine === undefined ? null : headlineFor({ opener: null, spine, today: now }));
  const head = (
    <>
      <PremiumMark variant="chip" />
      <h2
        data-look="paywall-v2-headline"
        aria-busy={title === null || undefined}
        className={`font-display mt-2.5 text-title text-balance text-cream ${spineLate && !headline ? "min-h-[2.3em]" : ""}`}
      >
        {title === null ? null : (
          <span className={`block ${spineLate && !headline ? "arrive" : ""}`}>
            {taste && title.includes(". ") ? (
              <>
                <span className="block">{title.slice(0, title.indexOf(". ") + 1)}</span>{" "}
                <span className="block">{title.slice(title.indexOf(". ") + 2)}</span>
              </>
            ) : (
              title
            )}
          </span>
        )}
      </h2>
      {taste && <p className="mt-1.5 text-body text-cream/80">{taste}</p>}
    </>
  );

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
      case "sell":
        return (
          <>
            {store === "noProduct" && (
              <p role="alert" className="mb-3 text-body leading-snug text-cream/85">
                {STORE_COPY.noProduct}
              </p>
            )}
            {storeLine && (
              <p
                role={storeLine.alert ? "alert" : "status"}
                data-look="paywall-store-line"
                className={`arrive mb-3 text-caption leading-relaxed ${storeLine.alert ? "text-terracotta-300" : "text-cream/80"}`}
              >
                {storeLine.text}
              </p>
            )}
            {/* The one filled tap: the trial's, its length StoreKit's, where
                the picked plan offers one; Subscribe otherwise. Busy is
                aria-disabled, never disabled: a disabled button drops the
                keyboard's focus to <body>. */}
            <button
              type="button"
              data-look="paywall-subscribe"
              onClick={() => void subscribe()}
              aria-disabled={loading || store === "busy" || store === "restoring" || undefined}
              aria-busy={store === "busy" || undefined}
              className={`${ACTION_TONAL_CLASS} relative`}
            >
              {store === "busy"
                ? STORE_COPY.busy
                : store === "noProduct"
                  ? STORE_COPY.tryAgain
                  : trial
                    ? trial.tap
                    : STORE_COPY.subscribe}
              {store === "ready" && <TapTick moment="primary" />}
            </button>
            {/* The terms under the tap that agrees to them (3.1.2): the
                trial and what it renews into, the picked plan's price and
                period, auto-renewal and where to cancel. Held while
                StoreKit answers, so nothing moves when they land, and no
                trial word before it has. */}
            {product ? (
              <p data-look="paywall-terms" className="mt-2 text-center text-link font-medium text-balance text-white/72">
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
            <div data-look="paywall-links" className="-mx-1 mt-1 flex items-center justify-between">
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
              <NotYet onClose={onClose} className={STORE_LINK} />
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
  const showLog = headStays && spine !== undefined;

  return (
    <Overlay label="Premium" onClose={close} onLeave={attempts.abandon} className="w-full max-w-[430px]">
      <div
        data-look="paywall-v2"
        className="card-premium flex max-h-[calc(100dvh-max(1rem,env(safe-area-inset-top)))] w-full max-w-[430px] flex-col overflow-hidden rounded-t-sheet text-cream"
      >
        <div className="shrink-0 px-6 pt-4">
          <div aria-hidden className={`mx-auto h-1 w-10 rounded-full bg-cream/30 ${headStays ? "mb-4" : "mb-3"}`} />
          {headStays && head}
        </div>
        <div
          ref={scroller}
          onScroll={measure}
          data-more={more || undefined}
          data-under={under || undefined}
          className={`paywall-scroll min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-6 pb-4 ${headStays ? "pt-3" : "pt-1"}`}
        >
          {!headStays && head}
          {/* Where the sheet sells: the trial's timeline (Timothy, 17 Dec),
              first at every height, held while StoreKit answers; then the
              three plans, Yearly picked. */}
          {selling && (steps ? <Timeline steps={steps} first={headStays} /> : loading && copyOn ? <TimelineHold first={headStays} /> : null)}
          {selling && store !== "noProduct" && (
            <PlanPicker
              plans={plans}
              picked={product?.id ?? null}
              onPick={setPicked}
              loading={loading}
              first={headStays && !steps && !(loading && copyOn)}
            />
          )}
          {/* What the subscription provides: v1's rows, byte for byte. */}
          {selling && <h3 className="detail-head mt-6 text-cream">{SHEET_V2_COPY.adds}</h3>}
          <ul className={`${selling ? "mt-2.5 " : headStays ? "" : "mt-4 "}space-y-2 text-body leading-snug text-cream/85`}>
            {benefits.map(({ Glyph, text }, i) => (
              <li key={i} className="flex items-start gap-3">
                <span aria-hidden className="mt-px shrink-0 text-cream/60">
                  <Glyph size={18} />
                </span>
                <span className="min-w-0 text-balance">{text}</span>
              </li>
            ))}
          </ul>
          {/* The Log line, from their own count and first date. Under 640
              tall it is the first thing dropped, so the first two benefits
              stay on the first screen (plan 3.3). */}
          {headStays && (
            <p
              data-look="paywall-log-line"
              className={`mt-4 text-body leading-snug text-pretty text-cream/80 ${spineLate ? "min-h-[2.75em]" : ""}`}
            >
              {showLog && <span className={spineLate ? "arrive block" : undefined}>{logLine(spine, now)}</span>}
            </p>
          )}
          <Questions worth={worth} refund={refund} third={third} />
          {/* The screen's one negation, moved here from v1's shelf. */}
          <p className="mt-5 text-caption text-balance text-cream/60">{PAYWALL_COPY.closing}</p>
        </div>

        <div
          className={`shrink-0 border-t px-6 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] ${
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
type StorePhase = "loading" | "ready" | "noProduct" | "busy" | "restoring" | "other" | "have";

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
 * Questions (plan 3.1, row 5): three rows that open in place, each at
 * least 44 tall, the answer dropping out of its row. The third is "What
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
    <section data-look="paywall-questions" aria-labelledby={head} className="mt-6">
      <h3 id={head} className="detail-head text-cream">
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
 * The trial's timeline (Timothy, 17 Dec): three steps on a vertical rail,
 * Today, the cancel-by day and the day the plan starts, each a node, its
 * day and date in the ledger's weight and what happens under it. The
 * free span (today to the reminder) is the rail drawn solid; the last leg,
 * to the charge, is drawn faint. At every height: it is the sheet's first
 * block, so it is on the first screen at 320x568 too.
 */
function Timeline({ steps, first }: { steps: TimelineStep[]; first: boolean }) {
  const head = useId();
  return (
    <section aria-labelledby={head} className={first ? "" : "mt-4"}>
      <h3 id={head} className="detail-head text-cream">
        {SHEET_V2_COPY.timelineLabel}
      </h3>
      <ol data-look="paywall-timeline" className="mt-3 [@media(max-height:639px)]:mt-2.5">
        {steps.map((s, i) => (
          <li key={s.key} data-look={`paywall-step-${s.key}`} className="relative flex gap-3 pb-3 last:pb-0 [@media(max-height:639px)]:pb-2">
            <span aria-hidden className="relative flex w-7 shrink-0 justify-center">
              <span
                className={`relative z-[1] grid size-7 place-items-center rounded-full ${
                  i === 0 ? "bg-cream text-[#3c2043]" : "border border-cream/35 text-cream"
                }`}
              >
                {s.key === "start" ? <IconCheck size={16} /> : s.key === "cancel" ? <BellGlyph /> : <IconFlag size={15} />}
              </span>
              {i < steps.length - 1 && (
                <span className={`absolute top-7 -bottom-px w-0.5 rounded-full ${i === 0 ? "bg-cream/70" : "bg-cream/25"}`} />
              )}
            </span>
            <span className="min-w-0 flex-1 pt-0.5">
              <span className="font-display block text-row text-cream">{s.when}</span>
              <span className="mt-0.5 block text-caption text-pretty text-cream/75">{s.what}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** The timeline's room while StoreKit answers: its head and three nodes over bars, no word of a trial. */
function TimelineHold({ first }: { first: boolean }) {
  return (
    <div aria-hidden data-look="paywall-timeline-hold" className={first ? "" : "mt-4"}>
      <span className="block h-[1.375rem] w-1/2 rounded-[6px] bg-cream/10 motion-safe:animate-pulse" />
      <div className="mt-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex gap-3 pb-3 last:pb-0">
            <span className="size-7 shrink-0 rounded-full bg-cream/10" />
            <span className="flex-1 space-y-1.5 pt-1">
              <span className="block h-3 w-2/5 rounded-[4px] bg-cream/15 motion-safe:animate-pulse" />
              <span className="block h-3 w-3/5 rounded-[4px] bg-cream/10 motion-safe:animate-pulse" />
            </span>
          </div>
        ))}
      </div>
    </div>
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
 * group, arrows moving the pick (lib/use-roving-radio.ts). Each row says
 * its name, StoreKit's price and its period; Yearly also its price a month
 * and its saving against twelve months of Monthly, both from StoreKit's
 * own prices and only when both are known. The billed price is the row's
 * largest figure (3.1.2(c)); the price a month is smaller, under the name.
 * Three held rows while StoreKit answers.
 */
function PlanPicker({
  plans,
  picked,
  onPick,
  loading,
  first,
}: {
  plans: StoreProduct[];
  picked: string | null;
  onPick: (id: string) => void;
  loading: boolean;
  first: boolean;
}) {
  const head = useId();
  const yearly = plans.find((p) => p.id === PREMIUM_YEARLY) ?? null;
  const save = yearlySaving(yearly, plans.find((p) => p.id === PREMIUM_MONTHLY) ?? null);
  const ids = plans.map((p) => p.id);
  const { getItemProps } = useRovingRadio({ values: ids, value: picked, onChange: onPick });
  return (
    <section data-look="paywall-plans" aria-labelledby={head} className={first ? "" : "mt-6"}>
      <h3 id={head} className="detail-head text-cream">
        {SHEET_V2_COPY.plans}
      </h3>
      {loading ? (
        <div aria-hidden data-look="paywall-plans-hold" className="mt-2.5 space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className={`rounded-control border border-cream/15 ${i === 0 ? "h-[3.75rem]" : "h-12"}`} />
          ))}
        </div>
      ) : (
        <div role="radiogroup" aria-labelledby={head} className="mt-2.5 space-y-2">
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
                className={`press flex min-h-12 w-full items-center gap-3 rounded-control border px-3.5 py-2 text-left transition-colors dur-base ${
                  on ? "border-cream bg-cream/[0.12] shadow-[inset_0_0_0_1px_var(--color-cream)]" : "border-cream/20 bg-transparent"
                }`}
              >
                {/* The radio's mark: a ring, and picked, a thick cream ring
                    round the sheet's own plum, as iOS draws a radio. */}
                <span aria-hidden className={`size-5 shrink-0 rounded-full ${on ? "border-[6px] border-cream" : "border-2 border-cream/45"}`} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-display text-detail text-cream">{words.name}</span>
                    {badge && (
                      <span data-look="paywall-save" className="font-display rounded-full bg-cream px-2 py-px text-suffix text-[#3c2043]">
                        {badge}
                      </span>
                    )}
                  </span>
                  {each && (
                    <span data-look="paywall-per-month" className="mt-0.5 block text-caption text-cream/70">
                      {each}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-right">
                  <span data-look="paywall-plan-price" className="font-display block text-num-s text-cream">
                    {p.displayPrice}
                  </span>
                  <span className="block text-caption text-cream/70">{words.per}</span>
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
