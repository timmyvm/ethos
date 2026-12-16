"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { DemosArt } from "@/components/DemosArt";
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
  PREMIUM_PRODUCT_ID,
  accountId,
  buyPremium,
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
  remindLabel,
  reminderSetLine,
  sheetCancelAnswer,
  sheetDates,
  sheetRefundAnswer,
  timelineSteps,
  trialTerms,
  trialWords,
  worthAnswer,
  youreInFor,
  type PremiumWay,
  type ReminderReach,
  type ShelfKind,
  type SpineFacts,
  type TimelineStep,
  type YoureIn,
} from "@/lib/paywall-v2-copy";
import { APP_PAYWALL_COPY, APPLE_EULA_URL, PAYWALL_COPY, STORE_COPY, otherAccountLine, storeTerms } from "@/lib/plan-view";
import { formatHour } from "@/lib/time-label";
import { cancelBy, cancelByLabel, trialEnd, trialOffer } from "@/lib/trial";
import { ACTION_TONAL_CLASS } from "@/lib/ui";
import { authHref, withPaywall } from "@/lib/use-paywall-return";

/**
 * The app's Premium sheet, v2 (docs/paywall-v2/plan.md, section 3; WP5).
 * Drawn only where components/Paywall.tsx's gate says so: the iPhone
 * app, a build that carries the App Store's purchase, and the
 * `NEXT_PUBLIC_APP_PAYWALL_V2` stage for this shell. Everywhere else v1
 * stands, unchanged.
 *
 * Its frame is v1's: a plum `card-premium` sheet with a fixed head (the
 * grabber, the mark, the headline), a body that scrolls, and a fixed
 * shelf; under 640 tall the head scrolls with the body (lib/paywall-head.ts).
 *
 *   - The head's headline is the person's own record ("23 recordings
 *     since 12 Nov"), unless the opener brought its own.
 *   - The body: v1's four benefits, byte for byte (what the subscription
 *     provides, which Apple wants on the sign-up screen), the Log line
 *     (dropped under 640 tall before any benefit leaves the first
 *     screen), three Questions that open in place, and the mantra, moved
 *     here from v1's shelf.
 *   - The shelf holds everything Apple asks for about the price, never
 *     the body (plan 3.3): the name and length, StoreKit's price as the
 *     largest figure, the terms, the one filled tap, the cancel-by line
 *     while a trial shows, and Restore, Terms of Use, Privacy and Not yet.
 *     A trial also brings its charge timeline (today, the cancel-by date,
 *     the day the price starts) above the name, on screens 640 tall and
 *     over, where the first-screen fit still holds (plan 3.3).
 *
 * A trial is offered only when StoreKit says so (intro price 0 and
 * eligibility 2, lib/trial.ts `trialOffer`) and the rollback switch
 * (`NEXT_PUBLIC_APP_TRIAL_COPY=off`) is not set; nothing about a trial
 * shows before StoreKit answers. After a purchase, the trial's "You're
 * in" follows the server's verified answer, never the shelf: Demos
 * arrives (his one moment on the sheet), the cancel-by date, and the
 * reminder asked for from a tap. While it is up every other Demos on the
 * page steps off (`data-premium-moment`, app/globals.css). A paid or
 * unknown purchase gets v1's "You're in" and moves on after 900ms.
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
  const [product, setProduct] = useState<StoreProduct | null>(null);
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
    const out = await products([PREMIUM_PRODUCT_ID]);
    const found = out.status === "ok" ? out.products.find((p) => p.id === PREMIUM_PRODUCT_ID) ?? null : null;
    setProduct(found);
    setStore((s) => (s === "loading" ? (found ? "ready" : "noProduct") : s));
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

  /* The free trial, only as StoreKit offers it and the rollback allows. */
  const [copyOn] = useState(() => trialCopyOn());
  const offer = copyOn && product ? trialOffer(product) : null;
  const end = offer ? trialEnd(offer, now) : null;
  const byDate = end ? cancelBy(end, now) : null;
  const trial = offer
    ? {
        words: trialWords(offer.length),
        cancelBy: byDate ? cancelByLabel(byDate, now) : null,
        endShort: end ? cancelByLabel(end, now) : null,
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
  const steps: TimelineStep[] | null = dates && product ? timelineSteps({ ...dates, reach }) : null;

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
    const out = await buyPremium(me);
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

  /** "Remind me on {cancelBy}": books from this tap, asking iOS first if it never has (lib/native-reminders.ts). */
  async function remind() {
    if (unlocked?.kind !== "trial" || !unlocked.end || !unlocked.cancelBy || unlocked.booking) return;
    const { end, cancelBy: by, environment } = unlocked;
    setUnlocked({ ...unlocked, booking: "busy" });
    const out = await bookTrialReminder({ end, cancelBy: by, now: new Date(), environment });
    setUnlocked((u) => (u?.kind === "trial" ? { ...u, booking: out } : u));
  }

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
  const asking = canBook && (booked === null || booked === "busy");
  const inLine =
    booked === "booked" && inBy
      ? { look: "paywall-reminder-set", text: reminderSetLine(inBy, formatHour(TRIAL_REMINDER_HOUR)) }
      : booked === "denied" || (!canBook && reach === "denied")
        ? { look: "paywall-in-line", text: SHEET_V2_COPY.deniedLine }
        : asking
          ? null
          : { look: "paywall-in-line", text: SHEET_V2_COPY.absentLine };

  function shelf() {
    switch (kind) {
      case "inTrial":
        /* Demos's moment (plan 3.4): his hello on the plum, as the price
           drop's, the cancel-by date, then by what the phone can do the
           reminder's tap and Not now, or a line and Done. One filled tap. */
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
            {inLine && (
              <p role="status" data-look={inLine.look} className="arrive mt-2 text-center text-caption leading-relaxed text-balance text-cream/80">
                {inLine.text}
              </p>
            )}
            <button
              type="button"
              data-look={asking ? "paywall-remind" : "paywall-done"}
              onClick={() => (asking ? void remind() : moveOn())}
              aria-disabled={booked === "busy" || undefined}
              aria-busy={booked === "busy" || undefined}
              className={`${ACTION_TONAL_CLASS} relative mt-3`}
            >
              {booked === "busy" ? STORE_COPY.busy : asking && inBy ? remindLabel(inBy) : APP_PAYWALL_COPY.done}
              {booked !== "busy" && <TapTick moment="primary" />}
            </button>
            {asking && (
              <button type="button" onClick={moveOn} className="font-display mt-1 min-h-11 w-full text-link text-cream/70">
                {STORE_COPY.notNow}
              </button>
            )}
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
            {/* The trial's charge timeline: today, the cancel-by date, the
                day billing starts. Only true dates (lib/trial.ts), no price,
                and only where the first-screen fit holds with it (plan 3.3):
                not under 640 tall. */}
            {steps && <Timeline steps={steps} />}
            {/* The subscription's name and length over StoreKit's price, the
                sheet's largest figure (3.1.2), held while StoreKit answers. */}
            <section aria-labelledby="paywall-store-name" className="mb-3">
              <h3 id="paywall-store-name" className="detail-head text-cream">
                {STORE_COPY.name}
              </h3>
              {store === "noProduct" ? (
                <p role="alert" className="mt-1 text-body leading-snug text-cream/85">
                  {STORE_COPY.noProduct}
                </p>
              ) : (
                <p data-look="paywall-price" className="mt-1 flex items-baseline gap-2 text-cream">
                  {product ? (
                    <span className="font-display text-num-l tabular-nums">{product.displayPrice}</span>
                  ) : (
                    <span aria-hidden className="relative font-display text-num-l">
                      {/* A price's width, so "a month" stands where it will
                          when StoreKit's own lands (no figure typed here). */}
                      <span className="invisible inline-block w-[3.9em]">{"\u00a0"}</span>
                      <span className="absolute inset-y-[12%] left-0 w-full rounded-[6px] bg-cream/15 motion-safe:animate-pulse" />
                    </span>
                  )}
                  <span className="text-body text-cream/70">{STORE_COPY.perMonth}</span>
                </p>
              )}
            </section>
            {storeLine && (
              <p
                role={storeLine.alert ? "alert" : "status"}
                data-look="paywall-store-line"
                className={`arrive mb-3 text-caption leading-relaxed ${storeLine.alert ? "text-terracotta-300" : "text-cream/80"}`}
              >
                {storeLine.text}
              </p>
            )}
            {/* The terms, 8px over the tap that agrees to them, at StoreKit's
                own price. Three lines held while StoreKit answers, so nothing
                moves when they land, and no trial word before it has. */}
            {product ? (
              <p data-look="paywall-terms" className="mb-2 text-link font-medium text-white/72">
                {trial ? trialTerms(trial.words, product.displayPrice) : storeTerms(product.displayPrice)}
              </p>
            ) : loading ? (
              <div aria-hidden data-look="paywall-terms-hold" className="mb-2 flex h-[4.05em] flex-col justify-around text-link">
                {TERMS_BARS.map((w) => (
                  <span key={w} className={`block h-[0.8em] rounded-[4px] bg-cream/15 motion-safe:animate-pulse ${w}`} />
                ))}
              </div>
            ) : null}
            {/* Busy is aria-disabled, never disabled: a disabled button
                drops the keyboard's focus to <body>. */}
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
                    ? SHEET_V2_COPY.tryFree
                    : STORE_COPY.subscribe}
              {store === "ready" && <TapTick moment="primary" />}
            </button>
            {dates && (
              <p data-look="paywall-cancel-by" className="mt-2 text-center text-link text-cream/80">
                {cancelByLine(dates.cancelBy)}
              </p>
            )}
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
        ? { look: "forget", q: SHEET_V2_COPY.forget, a: forgetAnswer(dates.cancelBy, reach) }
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
          {/* What the subscription provides: v1's rows, byte for byte, first. */}
          <ul className={`${headStays ? "" : "mt-4 "}space-y-2 text-body leading-snug text-cream/85`}>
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

/** Three bars a line of terms, so the held block reads as words to come. */
const TERMS_BARS = ["w-full", "w-11/12", "w-3/5"];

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
 * The trial's charge timeline (Claude's addition to the plan, #774): three
 * steps on a rail, the date in the ledger's weight and what happens
 * beside it, no price. Left out under 640 tall: at 320x568 it would push
 * the second benefit off the first screen.
 */
function Timeline({ steps }: { steps: TimelineStep[] }) {
  return (
    <ol
      data-look="paywall-timeline"
      aria-label={SHEET_V2_COPY.timelineLabel}
      className="mb-3 space-y-1.5 [@media(max-height:639px)]:hidden"
    >
      {steps.map((s, i) => (
        <li key={s.key} className="relative flex items-start gap-2.5 pl-4 text-link">
          {/* The dot sits on the line's middle (13 on 1.35: 17.5px). */}
          <span
            aria-hidden
            className={`absolute top-[5px] left-0 size-[7px] rounded-full ${i === 0 ? "bg-cream" : "border border-cream/60"}`}
          />
          {/* The rail to the next dot, 2px clear of each: from under
              this one (12px) to above the next, one line and the 6px
              gap down (17.5 + 6 + 5). */}
          {i < steps.length - 1 && <span aria-hidden className="absolute top-[14px] -bottom-[9px] left-[3px] w-px bg-cream/30" />}
          <span className="font-display w-[5.5rem] shrink-0 whitespace-nowrap text-cream">{s.when}</span>
          <span className="min-w-0 font-normal text-cream/70">{s.what}</span>
        </li>
      ))}
    </ol>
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
