"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { IconBoss, IconBubble, IconMic, IconStopwatch, IconTrend } from "@/components/Icon";
import { PremiumMark } from "@/components/PremiumMark";
import { Morph } from "@/components/premium/ManageSheet";
import { Price } from "@/components/premium/PlanCard";
import { Stair } from "@/components/premium/Stair";
import { Overlay, useOverlayClose } from "@/components/ui/Overlay";
import { TapTick } from "@/components/ui/TapTick";
import { FREE_ALLOWANCE, SCORED_BENEFIT } from "@/lib/allowance-copy";
import { AppSheetV2 } from "@/components/premium/AppSheetV2";
import { checkoutHere, codeHere, ladderHere, paywallV2Here, portalHere, premiumOffered } from "@/lib/app-money";
import { useAttempts } from "@/lib/attempt";
import { currentPath, openPortal, startCheckout } from "@/lib/billing-client";
import {
  APP_PAYWALL_COPY,
  APPLE_EULA_URL,
  MANAGE_COPY,
  PAYWALL_COPY,
  PENDING_LINE,
  STORE_COPY,
  calendarFromToday,
  heldPlan,
  ladderSentence,
  paywallStep,
  planView,
  otherAccountLine,
  stepLabels,
  storeTerms,
  unpaidLine,
  type PlanView,
} from "@/lib/plan-view";
import { fetchProfile } from "@/lib/client-data";
import { haptic } from "@/lib/haptics";
import { forgetProfile } from "@/lib/held";
import { isNativeApp } from "@/lib/native";
import {
  PREMIUM_PRODUCT_ID,
  accountId,
  buyPremium,
  products,
  restorePlan,
  storeAvailable,
  type PlanOutcome,
  type StoreProduct,
} from "@/lib/native-store";
import { videoOffered } from "@/lib/pose-client";
import { usePaywallHeadStays } from "@/lib/paywall-head";
import { withPortalReturn } from "@/lib/plan-return";
import { prefersReducedMotion } from "@/lib/prefs";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { ACTION_TONAL_CLASS } from "@/lib/ui";
import { authHref, withPaywall } from "@/lib/use-paywall-return";
import { readBilling } from "@/lib/use-plan";

/**
 * The Premium sheet (docs/ladder-spec.md, surface 1). It only ever
 * appears AFTER visible progress or on a deliberate tap into locked
 * content, never at install and never as a quiz (mechanics.md).
 *
 * The sheet is plum (`.card-premium`, practice-tab-4): the tier's own
 * surface, so tapping the plum wall on Practice lands on plum. No sage on
 * it, the PremiumMark once as its eyebrow, and the one tap cut from the
 * plum (#459, `.tap-tonal`): a premium card's action is a pale tint of
 * the card with the plum for its word, as a tap on any coloured card is.
 *
 * Kept from before: the grabber, the mark, the reason line, the headline,
 * the five benefits (ordered by expected demand, #199) and the closing
 * line, the screen's one negation. New: the price ladder (#377). One
 * plan, A$12.99 in month 1 and a dollar less every month you stay, to
 * A$6.99 from month 7. The staircase says it before any sentence does:
 * scrub it and the readout rolls to each month's price and the day it
 * starts, the step lights, and the steps behind it press flat. No Paw
 * here (notes1): the lit step and the readout carry the selection.
 * The caption says the renewal and the reset once, as facts.
 *
 * Checkout opens only when NEXT_PUBLIC_CHECKOUT_OPEN is "1" (read once,
 * here). Off, the tap opens the invite code exactly as before. On, the
 * tap goes to Stripe Checkout (or, for an account already on a plan, the
 * portal); an anonymous session is asked for an account first, through
 * doors that bring it back to this sheet (paywall=1,
 * lib/use-paywall-return.ts), and the code moves to a secondary.
 *
 * Inside the iPhone app none of that is drawn (lib/app-money.ts, plan
 * P1): no ladder, no Start, no code, no Stripe, whatever the flag says,
 * because the App Store sells Premium there or nothing does (3.1.1).
 *
 * On a build that carries the App Store's purchase (lib/native-store.ts
 * `storeAvailable`, plan C1; design.md A13; App Review 3.1.2) the sheet
 * sells it: the benefits, less "Presence on video" (never offered on an
 * iPhone or iPad), then where the stair stands on the web the
 * subscription's name and length over StoreKit's price, the sheet's
 * largest figure; in the shelf the renewal over Subscribe, then Restore,
 * the Terms of Use (Apple's standard licence, plan C13), Privacy and Not
 * yet in one row, both legal pages opening over the sheet. An account
 * already unlocked sees "You're in" and no Subscribe. A plan the server
 * finds on another Ethos account says whose (masked) with "Sign in to
 * it". A build without it (5.1 and 7 on TestFlight) keeps the one line,
 * "Premium can't be bought in this version of the app.", closed with
 * Done.
 */

/** What a surface asks the sheet to say: its name, and what continues. */
export interface PaywallAsk {
  reason: string;
  headline?: string;
  /** One line under the headline, after a taste of a Premium game ("Play it any day."). */
  taste?: string;
}

/** Live checkout, read once at module level: on only when it is exactly "1". */
const CHECKOUT_OPEN = process.env.NEXT_PUBLIC_CHECKOUT_OPEN === "1";

/** A phrase that wraps whole, so a line never breaks "(free: 3 / a day)". */
const keep = (s: string) => <span className="whitespace-nowrap">{s}</span>;

/**
 * What premium is, in expected-demand order (#199), each led by its own
 * glyph (practice-tab-5, -20, -21). No end punctuation. Each holds one
 * line in the 327px text column of a 375 phone (E40): the first keeps
 * the free allowance, the last names the modes Practice's Premium card
 * lists, so the Stair stands 40px higher on a short phone. On a 320
 * phone a line may still break, balanced, and only between its phrases:
 * the benefit holds together, and so does the allowance. The first is
 * the free plan's rule (#514, lib/allowance-copy.ts): every recording
 * scored, where free scores 3 a day.
 */
export const BENEFITS = [
  { Glyph: IconBubble, text: <>{keep(SCORED_BENEFIT)} {keep(FREE_ALLOWANCE)}</> },
  { Glyph: IconMic, text: "Presence on video, moment by moment" },
  { Glyph: IconTrend, text: "Your whole history, all nine skills" },
  /* The boss as Premium plays it (the reel's build 4, 26 Nov), as
     app/boss/page.tsx gives it: free takes the week's topic or one of two
     spins and runs it once a week; Premium spins freely, picks from the
     whole library and runs it any time. It took the row that sold "Every
     word you've earned, kept": Say it better is free and uncapped since
     #507, so that row sold something free and implied a saved phrase was
     held for pay. */
  { Glyph: IconBoss, text: "Weekly boss: any topic, any time" },
  /* The games in one row (#403, Timothy's pick): a sixth row put the
     Stair's last prices under the fold at 375x667 (regression review,
     edges F4). Their levels are said on Practice's tiles. Hostile Q&A
     is free since #478, three rounds a day; Premium is more of it, and
     the row says so in the one line it holds at 375. The boss's mark is
     the boss's row's now; the games wear the clock. */
  { Glyph: IconStopwatch, text: <>Speed rush, Interview, more Hostile Q&amp;A</> },
];

/**
 * "Presence on video": only where a take can be Voice + Video at all
 * (lib/pose-client.ts `videoOffered`), which is never on an iPhone or
 * iPad and never in the app. The sheet sells nothing the device it is on
 * cannot give (2.3.1(a), 3.1.1; plan C1), so there it has four rows.
 */
export const VIDEO_BENEFIT = BENEFITS[1];

/** The rows this device's sheet shows: all five where video is offered, four elsewhere. */
export function benefitsFor(video: boolean): typeof BENEFITS {
  return video ? BENEFITS : BENEFITS.filter((b) => b !== VIDEO_BENEFIT);
}

/**
 * The line under the mark: what was tapped, without saying "premium" a
 * second time and without a ' · ' compound (PRINCIPLES 4). The surfaces
 * pass strings like "Full history · premium", "Tight timer · premium
 * mod" and "Premium games".
 */
export function reasonLine(reason: string): string {
  const parts = reason
    .split(" · ")
    .map((p) => p.trim())
    .flatMap((p, i) => {
      if (/^premium$/i.test(p)) return [];
      // "Premium games" names a thing; "premium mod" only restates the tier.
      if (/^premium\s/i.test(p)) return i === 0 ? [p.replace(/^premium\s+/i, "")] : [];
      return p ? [p] : [];
    });
  const line = parts.join(", ");
  return line ? line[0].toUpperCase() + line.slice(1) : "";
}

type Phase = "ready" | "busy" | "error" | "needsAccount" | "code";

/**
 * The App Store's sheet, inside the app (plan C1): the product loading,
 * ready, missing; a purchase or a restore out; Ask to Buy waiting; the
 * plan on another account; an account already unlocked.
 */
type StorePhase = "loading" | "ready" | "noProduct" | "busy" | "restoring" | "other" | "have";

/** The paywall's ladder rises once the sheet has nearly settled. */
const LADDER_RISE_DELAY_MS = 180;

/** A code typed into the sheet and not yet sent. Memory only: a reload starts clean. */
let keptCode = "";

/** What every opener hands the sheet, v1 or v2. */
export interface PaywallProps {
  /**
   * What was tapped ("Premium games", "Full history · premium"). The
   * sheet no longer prints it under the mark (D40); every opener still
   * names itself, for the day a line earns its place again.
   */
  reason: string;
  /**
   * Names what continues or deepens, keyed to the surface that opened
   * the sheet: the cap moment talks about coaching, the archive about
   * the recording it holds. Never about what the user lacks.
   */
  headline?: string;
  /**
   * The ask after the taste (the games plan, item 13): one line under a
   * headline built from the round just played ("Speed rush, level 1.
   * 2.6s to spare."), saying what Premium changes about it.
   */
  taste?: string;
  onClose: () => void;
  /**
   * After a successful unlock. The default reloads, so every premium
   * read behind the sheet refreshes. A surface mid-flow (the debrief,
   * the day-3 moment) passes its own continuation instead: a reload
   * on /rep threw the debrief away and landed on an empty Record
   * screen (DECISIONS #220).
   */
  onUnlocked?: () => void;
  /**
   * The page the account doors and Checkout's back arrow bring someone
   * back to, with the sheet open again (`paywall=1`). This page by
   * default. A page whose state does not survive a reload (the debrief
   * on /rep) names one that does: the stored recording, or You.
   */
  returnTo?: string;
}

/**
 * The gate (paywall v2 plan, section 6): the app's Premium sheet v2
 * (components/premium/AppSheetV2.tsx) where `NEXT_PUBLIC_APP_PAYWALL_V2`
 * draws it (lib/app-money.ts `paywallV2Here`: the app, a build that
 * carries the App Store's purchase, Premium offered, and the flag's stage
 * for this shell's version); v1, below and unchanged, everywhere else,
 * the web included. Decided once, when the sheet mounts, as v1 decides
 * `native` and `sells`: the sheet only ever renders on the client, after
 * a tap or a return (LazyPaywall, ssr off). With the flag unset this
 * draws v1 byte for byte (scripts/check-app-money.mjs, the golden).
 */
export function Paywall(p: PaywallProps) {
  const [v2] = useState(
    () => isNativeApp() && storeAvailable() && premiumOffered(true) && paywallV2Here(true, navigator.userAgent)
  );
  return v2 ? <AppSheetV2 {...p} /> : <PaywallV1 {...p} />;
}

/** The Premium sheet as it was before v2: the web's, and the app's wherever v2 is not drawn. */
function PaywallV1({
  headline = "Premium opens everything",
  taste,
  onClose,
  onUnlocked,
  returnTo,
}: PaywallProps) {
  // Dates are this device's, read once when the sheet opens: the sheet
  // only ever renders on the client, after a tap.
  const [today] = useState(() => new Date());
  // Inside the iPhone app, read once as the sheet opens. The sheet is only
  // ever drawn on the client after a tap or a return (LazyPaywall loads it
  // with ssr off), so there is no server render to agree with, and the
  // ladder is never drawn in the app for even one frame.
  const [native] = useState(isNativeApp);
  const checkout = checkoutHere(native, CHECKOUT_OPEN);
  // The App Store sells Premium here: the app, on a build that carries the
  // store's plugin, unless fallback B has taken Premium out of the app.
  const [sells] = useState(() => native && storeAvailable() && premiumOffered(native));
  const [benefits] = useState(() => benefitsFor(!native && videoOffered(false)));
  const [store, setStore] = useState<StorePhase>("loading");
  const [product, setProduct] = useState<StoreProduct | null>(null);
  const productRef = useRef<StoreProduct | null>(null);
  productRef.current = product;
  /** The shelf's one line about the store: waiting, kept, nothing to restore, a failure. */
  const [storeLine, setStoreLine] = useState<{ text: string; alert: boolean } | null>(null);
  const [otherAccount, setOtherAccount] = useState<string | null>(null);
  const [step, setStep] = useState(1);
  const [phase, setPhase] = useState<Phase>("ready");
  const [error, setError] = useState<string | null>(null);
  // A code typed and not yet sent outlives the sheet (#445): a sheet goes
  // down under a stray swipe, and what was typed is still in its field
  // when it comes back up.
  const [code, setCodeState] = useState(() => keptCode);
  const setCode = (next: string) => {
    keptCode = next;
    setCodeState(next);
  };
  const [redeeming, setRedeeming] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const codeRef = useRef<HTMLInputElement>(null);
  const readout = paywallStep(step, today);
  // Which way the readout's lines turn: later months come from above, as
  // the digits do when the price goes down.
  const [turn, setTurn] = useState({ step, dir: "" as "" | "up" | "down" });
  if (turn.step !== step) setTurn({ step, dir: step > turn.step ? "down" : "up" });
  const [labels] = useState(() => stepLabels(calendarFromToday(today)));
  // Where the account doors and Checkout's back arrow bring them: this
  // page, with the sheet open again.
  const [here] = useState(() => withPaywall(returnTo ?? currentPath()));
  // Start's request, abandoned by every way off it: "Not yet", Escape,
  // the scrim, "I have a code", the sheet unmounting. An answer that
  // lands after that never sends the browser to Stripe.
  const attempts = useAttempts();
  const note = useRef<HTMLParagraphElement>(null);
  /*
   * With checkout open, an account whose plan is held (unpaid, or a
   * first payment pending) is offered its card, never "Start at
   * A$12.99": Checkout would only answer it with the portal. Read once
   * when the sheet opens; it changes the shelf only while nothing has
   * been tapped. Whatever the read says, a Start that Checkout answers
   * with the portal says so before the browser leaves (`opening`).
   */
  const [held, setHeld] = useState<PlanView | null>(null);
  const [opening, setOpening] = useState(false);
  const phaseNow = useRef(phase);
  phaseNow.current = phase;
  useEffect(() => {
    if (!checkout) return;
    let live = true;
    readBilling()
      .then((row) => {
        if (!live || phaseNow.current !== "ready") return;
        const v = planView(null, row, today);
        setHeld(heldPlan(v) ? v : null);
      })
      .catch(() => {
        // Unread, Start stays; Checkout still never sells a second plan.
      });
    return () => {
      live = false;
    };
  }, [today, checkout]);
  /* The App Store's price, and whether this account already has Premium
     (then "You're in", never Subscribe: 3.1.2(b)). */
  const loadProduct = useCallback(async () => {
    setStore("loading");
    const out = await products([PREMIUM_PRODUCT_ID]);
    const found = out.status === "ok" ? out.products.find((p) => p.id === PREMIUM_PRODUCT_ID) ?? null : null;
    setProduct(found);
    setStore((s) => (s === "loading" ? (found ? "ready" : "noProduct") : s));
  }, []);
  useEffect(() => {
    if (!sells) return;
    let live = true;
    void loadProduct();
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
  }, [sells, loadProduct]);

  // The scrolling part fades at its foot while there is more under it.
  const scroller = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  // And at its top while it has been scrolled under the head.
  const [under, setUnder] = useState(false);
  const measure = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    /* More means content under the edge, not the part's own foot
       padding: with the terms in the shelf (D40) a 320x844 screen hid
       10px of padding and the fade washed the month labels over it. */
    const pad = parseFloat(getComputedStyle(el).paddingBottom) || 0;
    setMore(el.scrollHeight - el.scrollTop - el.clientHeight > pad + 1);
    setUnder(el.scrollTop > 1);
  }, []);
  // A state that grows the shelf (the code, the account ask, an error,
  // a held plan's note) keeps the ladder in sight just above it: the
  // part scrolls to its end.
  useEffect(() => {
    if (phase !== "code" && phase !== "needsAccount" && phase !== "error" && !held && !storeLine && store !== "other") return;
    const el = scroller.current;
    if (!el) return;
    const frame = requestAnimationFrame(() =>
      el.scrollTo({ top: el.scrollHeight, behavior: prefersReducedMotion() ? "auto" : "smooth" })
    );
    return () => cancelAnimationFrame(frame);
  }, [phase, held, storeLine, store]);

  useEffect(() => {
    const el = scroller.current;
    measure();
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    for (const child of Array.from(el.children)) ro.observe(child);
    return () => ro.disconnect();
  }, [measure, phase, unlocked, store, storeLine]);

  // Back from Stripe through the browser's back/forward cache, the page
  // is restored as it was left: "One moment…" on a sheet nobody is
  // waiting on. Give the tap back (the Google button's lesson, #307).
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) setPhase((p) => (p === "busy" ? "ready" : p));
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  // Start's button gave way to the account ask under the keyboard's
  // focus: the focus goes to the note that replaced it, so a screen
  // reader reads it and the next Tab is "Create an account".
  // Otherwise (a tap that never focused it) the sheet's live region,
  // in the DOM before the words arrive, says it once.
  const [spoken, setSpoken] = useState("");
  useEffect(() => {
    if (phase !== "needsAccount") {
      setSpoken("");
      return;
    }
    const active = document.activeElement;
    if (!active || active === document.body) note.current?.focus({ preventScroll: true });
    else setSpoken(PAYWALL_COPY.needsAccount);
  }, [phase]);

  function openCode() {
    attempts.abandon();
    setPhase("code");
    setError(null);
    // After the reveal renders, not before.
    requestAnimationFrame(() => codeRef.current?.focus());
  }

  async function start() {
    // Asked again at the tap: the app never reaches Stripe or the code,
    // whatever drew the button.
    const inApp = native || isNativeApp();
    if (!checkoutHere(inApp, CHECKOUT_OPEN)) {
      if (codeHere(inApp)) openCode();
      return;
    }
    if (phase === "busy") return;
    const id = attempts.start();
    setPhase("busy");
    setError(null);
    const out = await startCheckout({ returnTo: here });
    // Walked away while it was out: the answer goes nowhere.
    if (!attempts.live(id)) return;
    if (out.ok && out.kind === "checkout") {
      // Busy until the browser has left.
      window.location.assign(out.url);
      return;
    }
    if (out.ok) {
      // Already on a plan: its card and receipts, never a second plan,
      // said before the browser leaves for them. The portal comes back
      // to You flagged, so the plan is asked for once as Stripe now has
      // it (a fixed card switches Premium back on).
      setOpening(true);
      const portal = await openPortal({ returnTo: withPortalReturn("/you") });
      if (!attempts.live(id)) return;
      if (portal.ok) {
        window.location.assign(portal.url);
        return;
      }
      setOpening(false);
      setError(portal.error);
      setPhase("error");
      return;
    }
    if (out.needsAccount || out.status === 401) {
      setPhase("needsAccount");
      return;
    }
    setError(out.error);
    setPhase("error");
  }

  /** A held plan's tap: straight to its card and receipts. */
  async function openCard() {
    if (phase === "busy" || !portalHere(native || isNativeApp())) return;
    const id = attempts.start();
    setPhase("busy");
    setError(null);
    const portal = await openPortal({ returnTo: withPortalReturn("/you") });
    if (!attempts.live(id)) return;
    if (portal.ok) {
      window.location.assign(portal.url);
      return;
    }
    setError(portal.error);
    setPhase("error");
  }

  /** Premium is on: said in the sheet, felt, then the page behind it reads again. */
  function landUnlocked() {
    setUnlocked(true);
    forgetProfile();
    haptic("purchaseDone");
    setTimeout(() => (onUnlocked ? onUnlocked() : window.location.reload()), 900);
  }

  /** What a purchase or a restore came to, said in the shelf. */
  function landStore(out: PlanOutcome, from: "buy" | "restore") {
    // Back to where the product's read left it (a restore can land while it is still out).
    setStore((s) => (s === "busy" || s === "restoring" ? (productRef.current ? "ready" : "noProduct") : s));
    switch (out.status) {
      case "on":
        landUnlocked();
        return;
      case "other":
        setOtherAccount(out.account);
        setStore("other");
        return;
      case "needsAccount":
        setPhase("needsAccount");
        return;
      case "none":
        setStoreLine({ text: STORE_COPY.none, alert: false });
        return;
      case "testOnly":
        setStoreLine({ text: STORE_COPY.testOnly, alert: false });
        return;
      case "pending":
        setStoreLine({ text: STORE_COPY.pending, alert: false });
        return;
      case "kept":
        setStoreLine({ text: out.error ?? STORE_COPY.kept, alert: false });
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

  /**
   * Subscribe: StoreKit's sheet, then the server, then the transaction is
   * finished (lib/native-store.ts `buyPremium`). The purchase runs to its
   * end whatever happens to this sheet; leaving it only stops the words.
   */
  async function subscribe() {
    if (store === "busy" || store === "restoring") return;
    if (!product) {
      if (store === "noProduct") void loadProduct();
      return;
    }
    const me = await accountId();
    if (!me) {
      setPhase("needsAccount");
      return;
    }
    const id = attempts.start();
    setStore("busy");
    setStoreLine(null);
    const out = await buyPremium(me);
    if (!attempts.live(id)) return;
    landStore(out, "buy");
  }

  /** Restore, from its tap only: Apple's sync may ask for the Apple Account's password (design.md A10). */
  async function restoreTap() {
    if (store === "busy" || store === "restoring") return;
    const id = attempts.start();
    setStore("restoring");
    setStoreLine(null);
    const out = await restorePlan();
    if (!attempts.live(id)) return;
    landStore(out, "restore");
  }

  async function redeem(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim() || redeeming || !codeHere(native || isNativeApp())) return;
    setRedeeming(true);
    setCodeError(null);
    try {
      const db = supabaseBrowser();
      const token = db ? (await db.auth.getSession()).data.session?.access_token : null;
      if (!token) {
        setCodeError(PAYWALL_COPY.codeFirst);
        return;
      }
      const res = await fetch("/api/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ code: code.trim() }),
      });
      const body = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !body?.ok) {
        setCodeError(body?.error ?? PAYWALL_COPY.codeFailed);
        return;
      }
      setUnlocked(true);
      keptCode = "";
      forgetProfile();
      // Every premium read on the page behind this sheet is stale now;
      // a reload is the honest refresh.
      setTimeout(() => (onUnlocked ? onUnlocked() : window.location.reload()), 900);
    } catch {
      setCodeError("The server didn't answer. Try again.");
    } finally {
      setRedeeming(false);
    }
  }

  // With checkout live, a second row under the shelf: the code (or, in
  // the code's own form, the way back to Start) beside "Not yet".
  const twoUp = checkout && !unlocked && phase !== "needsAccount";

  /* What the App Store's shelf holds, so a change glides (ShelfMorph). */
  const shelfId = unlocked || store === "have" ? "in" : phase === "needsAccount" ? "account" : store === "other" ? "other" : "buy";

  // The tier's own mark, once, then what was tapped. The reason never
  // says "premium" again (reasonLine). Above the scroll where the screen
  // has room for it, inside it where it does not (lib/paywall-head.ts).
  const headStays = usePaywallHeadStays();
  const head = (
    <>
      <PremiumMark variant="chip" />
      {/* No source line under the mark (D40): it said "Games" over a
          tab called Practice, and the headline already names the ask. */}
      <h2 className="font-display mt-2.5 text-title text-cream">
        {/* After a taste the headline is the game and its level, then the
            round's number: one sentence a line, so the number never
            breaks from its unit. */}
        {taste && headline.includes(". ") ? (
          <>
            <span className="block">{headline.slice(0, headline.indexOf(". ") + 1)}</span>{" "}
            <span className="block">{headline.slice(headline.indexOf(". ") + 2)}</span>
          </>
        ) : (
          headline
        )}
      </h2>
      {taste && <p className="mt-1.5 text-body text-cream/80">{taste}</p>}
    </>
  );

  return (
    // The panel is the sheet's own width, as the other two sheets'
    // are: a flex item sized by its content grew past a 320 screen the
    // moment the code's field and Unlock joined it.
    <Overlay label="Premium" onClose={onClose} onLeave={attempts.abandon} className="w-full max-w-[430px]">
      {/* Three parts: the head and the tap stay put, and what Premium
          is and what it costs scroll between them, so on a short phone
          the tap is never below the fold. When everything fits, the
          seams are invisible. */}
      <div className="card-premium flex max-h-[calc(100dvh-max(1rem,env(safe-area-inset-top)))] w-full max-w-[430px] flex-col overflow-hidden rounded-t-sheet text-cream">
        {/* The head never scrolls, as an iOS sheet's bar never does, so a
            finger on it always drags the sheet, scrolled or not (notes1).
            On a short screen only the grabber's strip stays. */}
        <div className="shrink-0 px-6 pt-4">
          {/* The grabber: the sheet already follows a finger down
              (Overlay), and this is how a thumb knows (practice-tab-23). */}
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
          {/* D40: the terms moved into the shelf, 43px taller, so the
              body gives back 24 (2px a benefit, 4 over the ladder, 4 at
              the top, 8 under the shelf): at 375x667 the stair stands
              where it stood before the move. */}
          <ul className={`${headStays ? "" : "mt-4 "}space-y-2 text-body leading-snug text-cream/85`}>
            {benefits.map(({ Glyph, text }, i) => (
              <li key={i} className="flex items-start gap-3">
                <span aria-hidden className="mt-px shrink-0 text-cream/60">
                  <Glyph size={18} />
                </span>
                {/* Balanced: where a 320 phone breaks one, the halves
                    match ("Presence on video, / moment by moment"),
                    instead of a lone "by moment". */}
                <span className="min-w-0 text-balance">{text}</span>
              </li>
            ))}
          </ul>

          {!unlocked && ladderHere(native) && (
            /* The ladder: a head, the readout the stair drives, the
               stair. The facts stand over the tap, in the shelf (D40).
               Never in the app (lib/app-money.ts). */
            <section aria-labelledby="paywall-ladder-head" className="mt-4 border-t border-cream/15 pt-4">
              <h3 id="paywall-ladder-head" className="detail-head text-cream">
                {PAYWALL_COPY.head}
              </h3>
              {/* The slider speaks for the readout (its valuetext). The
                  price is the ladder's one Price, its gap the same as the
                  manage sheet's; "Month 1" sits on the price's baseline
                  (the last baseline of each side, so "Today" over it
                  never decides). */}
              <div aria-hidden className="mt-2 flex items-baseline-last justify-between gap-3">
                <p className="text-cream">
                  <Price cents={readout.cents} size="l" tone="plum" roll />
                </p>
                <div className="min-w-0 overflow-hidden text-right">
                  <p key={readout.dateLine} data-dir={turn.dir || undefined} className="roll-line font-display text-row text-cream">
                    {readout.dateLine}
                  </p>
                  <p key={readout.monthLine} data-dir={turn.dir || undefined} className="roll-line mt-0.5 text-caption text-cream/70">
                    {readout.monthLine}
                  </p>
                </div>
              </div>
              <Stair
                tone="plum"
                size="lg"
                at={1}
                selected={step}
                onSelect={(n) => setStep(n)}
                paw={false}
                labels={labels}
                bleed={24}
                riseDelay={LADDER_RISE_DELAY_MS}
                label={PAYWALL_COPY.sliderLabel}
                valueText={(n) => paywallStep(n, today).valueText}
                summary={ladderSentence()}
                className="mt-3"
              />
            </section>
          )}
        </div>

        {/* The shelf is a surface the body scrolls under: 12px of air
            and, while there is more under its edge, a hairline, so on a
            short phone the terms never read as printed on the stair's
            bar tops (375x667). The air is always there and only the
            hairline's colour changes, so reaching the end moves nothing. */}
        <div
          className={`shrink-0 border-t px-6 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] ${
            more ? "border-cream/15" : "border-transparent"
          }`}
        >
          <p role="status" className="sr-only">
            {spoken}
          </p>
          <ShelfMorph on={sells} id={shelfId}>
          {native && !sells ? (
            /* The app, while this build sells nothing: the one fact where
               the renewal terms stand on the web, and the sheet's way out
               as its one tap, the way an information sheet closes. No
               closing line under it: with nothing for sale it would be
               the screen's second negation (COPY-RULES.md). */
            <>
              <p data-look="paywall-app-line" className="mb-3 text-body leading-snug text-balance text-cream/85">
                {APP_PAYWALL_COPY.unavailable}
              </p>
              <SheetDone onClose={onClose} />
            </>
          ) : unlocked || store === "have" ? (
            <>
              <div role="status" data-look="paywall-youre-in" className="arrive rounded-card bg-cream/10 p-5 text-center">
                <div className="font-display text-title">{PAYWALL_COPY.unlockedTitle}</div>
                <p className="mt-1 text-caption text-cream/70">{unlocked ? PAYWALL_COPY.unlockedLine : STORE_COPY.have}</p>
              </div>
              {!unlocked && <SheetDone onClose={onClose} className="mt-3" />}
            </>
          ) : sells && phase !== "needsAccount" ? (
            store === "other" ? (
              <>
                {/* The plan is another Ethos account's: whose, masked, and
                    the way to it, which brings them back to this sheet. */}
                <p role="status" data-look="paywall-other" className="arrive rounded-control bg-cream/10 p-4 text-body leading-snug text-cream/85">
                  {otherAccountLine(otherAccount)}
                </p>
                <Link href={authHref("signin", here)} className={`${ACTION_TONAL_CLASS} mt-3`}>
                  {STORE_COPY.signInToIt}
                </Link>
                <NotYet onClose={onClose} label={STORE_COPY.notNow} className="font-display mt-1 min-h-11 w-full text-link text-cream/70" />
              </>
            ) : (
              <>
                {/* The App Store's subscription, in the shelf so the price,
                    Subscribe and the row under it share the first screen on
                    the smallest phone: its name and length over StoreKit's
                    price, the largest figure on the sheet (3.1.2: "the
                    amount that will be billed must be the most prominent
                    pricing element"). The price's line is held while
                    StoreKit answers, so nothing moves. */}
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
                          <span className="invisible">A$12.99</span>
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
                {/* The renewal and who bills it, 8px over the tap that
                    agrees to them, at StoreKit's own price. */}
                {product && (
                  <p data-look="paywall-terms" className="mb-2 text-link font-medium text-white/72">
                    {storeTerms(product.displayPrice)}
                  </p>
                )}
                {/* Busy is aria-disabled, never disabled: a disabled
                    button drops the keyboard's focus to <body>. */}
                <button
                  type="button"
                  data-look="paywall-subscribe"
                  onClick={() => void subscribe()}
                  aria-disabled={store === "loading" || store === "busy" || store === "restoring" || undefined}
                  aria-busy={store === "busy" || undefined}
                  className={`${ACTION_TONAL_CLASS} relative`}
                >
                  {store === "busy" ? STORE_COPY.busy : store === "noProduct" ? STORE_COPY.tryAgain : STORE_COPY.subscribe}
                  {store === "ready" && <TapTick moment="primary" />}
                </button>
                {/* One row under the tap (design.md A13): Restore (Apple
                    wants it on the purchase screen), the Terms of Use and
                    Privacy, which open over the sheet so it stays, and
                    the sheet's way out. */}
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
            )
          ) : phase === "code" ? (
            <form onSubmit={redeem} className="reveal">
              {!checkout && <p className="text-caption leading-relaxed text-cream/70">{PAYWALL_COPY.codeSoon}</p>}
              <label className="sr-only" htmlFor="premium-code">
                Invite code
              </label>
              <div className={`${checkout ? "" : "mt-2.5 "}flex gap-2`}>
                <input
                  id="premium-code"
                  name="invite-code"
                  ref={codeRef}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  autoComplete="off"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="go"
                  aria-invalid={!!codeError}
                  aria-describedby={codeError ? "premium-code-error" : undefined}
                  placeholder="Invite code…"
                  className="min-h-12 w-0 min-w-0 flex-1 rounded-control border border-cream/25 bg-cream/10 px-4 text-read text-cream placeholder:text-cream/50 focus:border-terracotta-500 focus:shadow-[inset_0_0_0_1px_var(--color-terracotta-500)] focus-visible:outline-none!"
                />
                {/* On plum a tap is cut from the plum (#459, `.tap-tonal`).
                    Disabled, the fill steps back to the field's own
                    cream/10, never a faded tint. */}
                <button
                  type="submit"
                  disabled={redeeming || !code.trim()}
                  className="press font-display tap-tonal min-h-12 shrink-0 rounded-tap px-6 text-body font-bold transition-colors disabled:bg-cream/10 disabled:text-cream/60 disabled:shadow-none"
                >
                  {redeeming ? PAYWALL_COPY.unlockBusy : PAYWALL_COPY.unlock}
                </button>
              </div>
              {codeError && (
                <p id="premium-code-error" role="alert" className="mt-2.5 text-caption leading-relaxed text-terracotta-300">
                  {codeError}
                </p>
              )}
              {/* The code is the second way in, never the only one: a
                  mis-tap on it keeps Start a tap away, as text, so the
                  sheet still has one tap (Unlock). */}
              {twoUp && (
                <div className="mt-1 grid grid-cols-2">
                  <button type="button" onClick={() => void start()} className="font-display min-h-11 text-link text-cream">
                    {PAYWALL_COPY.start}
                  </button>
                  <NotYet onClose={onClose} className="font-display min-h-11 text-link text-cream/70" />
                </div>
              )}
            </form>
          ) : phase === "needsAccount" ? (
            <>
              {/* Where the tap was: what it needs, and the way there,
                  which brings them back to this sheet. */}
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
            </>
          ) : (
            <>
              {/* A held plan: what holds it, where the account ask's note
                  would stand, then its card as the tap. */}
              {held && (
                <p role="status" className="arrive mb-3 rounded-control bg-cream/10 p-4 text-body leading-snug text-cream/85">
                  {held.kind === "unpaid" ? unpaidLine(held, today) : PENDING_LINE}
                </p>
              )}
              {phase === "busy" && opening && (
                <p role="status" className="mb-3 text-caption leading-relaxed text-cream/70">
                  {PAYWALL_COPY.heldOpening}
                </p>
              )}
              {phase === "error" && error && (
                <p role="alert" className="mb-3 text-caption leading-relaxed text-terracotta-300">
                  {error}
                </p>
              )}
              {/* The renewal and the reset, 8px over the tap that agrees
                  to them (D40): in the scroll they sat faded under this
                  shelf at the moment of purchase. 13/500 white at 72%,
                  8.07:1 on the plum; two lines at most at 320. */}
              {!held && (
                <p data-look="paywall-terms" className="mb-2 text-link font-medium text-white/72">
                  {PAYWALL_COPY.caption}
                </p>
              )}
              {/* Busy is aria-disabled, never disabled: a disabled button
                  drops the keyboard's focus to <body>, behind the modal.
                  start() itself refuses a second press. */}
              <button
                type="button"
                onClick={() => void (held ? openCard() : start())}
                aria-disabled={phase === "busy" || undefined}
                aria-busy={phase === "busy" || undefined}
                className={ACTION_TONAL_CLASS}
              >
                {phase === "busy"
                  ? PAYWALL_COPY.busy
                  : held
                    ? held.kind === "unpaid"
                      ? PAYWALL_COPY.updateCard
                      : MANAGE_COPY.update
                    : PAYWALL_COPY.start}
              </button>
              {/* With checkout live the code is the second way in, on one
                  row with "Not yet" so the sheet still fits a phone; with
                  it off, the tap above already is the code (#171). */}
              {twoUp && (
                <div className="mt-1 grid grid-cols-2">
                  <button type="button" onClick={openCode} className="font-display min-h-11 text-link text-cream">
                    {PAYWALL_COPY.haveCode}
                  </button>
                  <NotYet onClose={onClose} className="font-display min-h-11 text-link text-cream/70" />
                </div>
              )}
            </>
          )}
          </ShelfMorph>

          {!twoUp && !unlocked && (!native || (sells && phase === "needsAccount")) && (
            <NotYet onClose={onClose} className="font-display mt-1 min-h-11 w-full text-link text-cream/70" />
          )}
          {/* 2px under "Not yet"'s 44px hit area, whose own air already
              parts them: the caption read at 13 (E08) took a pixel from
              the scroll over this shelf, and on a 375x667 phone the
              stair's columns stand right at its edge. */}
          {(!native || sells) && (
            <p className={`${unlocked || store === "have" ? "mt-3" : "mt-0.5"} text-center text-caption text-balance text-cream/60`}>{PAYWALL_COPY.closing}</p>
          )}
        </div>
      </div>
    </Overlay>
  );
}

/**
 * "Not yet" leaves the way Escape, the scrim and a pull do (#445): the
 * sheet goes back down, then closes. It called `onClose` itself, so the
 * one way out with a name on it was the one that cut to nothing. The
 * sheet's own exit abandons a request in flight (Overlay's `onLeave`).
 */
function NotYet({ onClose, className, label = PAYWALL_COPY.notYet }: { onClose: () => void; className: string; label?: string }) {
  const close = useOverlayClose(onClose);
  return (
    <button type="button" onClick={close} className={className}>
      {label}
    </button>
  );
}

/**
 * The app's sheet closes as an information sheet does where there is
 * nothing to buy (this build sells nothing, or the account already has
 * Premium): Done, the way Not yet leaves.
 */
function SheetDone({ onClose, className = "" }: { onClose: () => void; className?: string }) {
  const close = useOverlayClose(onClose);
  return (
    <button type="button" onClick={close} data-look="paywall-done" className={`${ACTION_TONAL_CLASS} ${className}`}>
      {APP_PAYWALL_COPY.done}
    </button>
  );
}

/**
 * The App Store's shelf changes in place (Subscribe to "You're in", the
 * plan on another account, the account ask): its height glides and its
 * contents cross-fade (Morph, the manage sheet's), so the sheet's top
 * edge never jumps. The web's shelf is as it was.
 */
function ShelfMorph({ on, id, children }: { on: boolean; id: string; children: React.ReactNode }) {
  return on ? <Morph id={id}>{children}</Morph> : <>{children}</>;
}

/** The App Store sheet's link row: a 44px target each, in the shelf's quiet voice. */
const STORE_LINK = "font-display inline-flex min-h-11 shrink-0 items-center whitespace-nowrap px-1 text-link text-cream/70 aria-disabled:text-cream/40";

/**
 * Privacy, from the App Store sheet: in the app it opens in the system
 * browser's sheet over the app, as the Terms of Use do, so the Premium
 * sheet is still there when it closes. Anywhere else it is a link.
 */
function openOverSheet(e: React.MouseEvent<HTMLAnchorElement>) {
  if (!isNativeApp() || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  const url = new URL("/privacy", window.location.origin).href;
  void import("@capacitor/browser")
    .then(({ Browser }) => Browser.open({ url, presentationStyle: "popover" }))
    .catch(() => window.location.assign("/privacy"));
}
