"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ladderHere, portalHere } from "./app-money";
import { syncPlan } from "./billing-client";
import { fetchApplePlan, fetchBilling, heldApplePlan, heldBilling, type AppleRead, type BillingRow, type ProfileRow } from "./client-data";
import { BILLING_KEY, hold } from "./held";
import { READ_TIMEOUT_MS, whileSignal, withTimeout } from "./load";
import { isNativeApp } from "./native";
import { STORE_CONFIRMED_EVENT, heldIntroPeriod, onIntroPeriod, premiumIntroPeriod } from "./native-store";
import { planView, settledPlan, type PlanView, type SettledPlan } from "./plan-view";
import { markCheckoutSeen, takeDrop } from "./price-drop";
import { checkoutOutcome, readReturn, withoutReturn, type Arrival, type StripeReturn } from "./plan-return";
import { rowTrialEnd, sandboxTrialRow, type PeriodLike } from "./trial";

/**
 * The plan as a page holds it (docs/ladder-spec.md, surfaces 2 to 5):
 * the billing row read after mount, "today" taken after mount (never on
 * the server: the React #418 guard), and the view lib/plan-view.ts makes
 * of the two. You, Settings and Today each mount it; the manage sheet
 * hands back what the billing routes answer through `adopt`, so the
 * plan behind the sheet changes with it.
 *
 * `profile` is the profile read when the page already makes one (You
 * reads it for the name): "loading" until it lands, "failed" if it did
 * not. A page that only needs a live plan (Settings' row, Today's drop)
 * passes nothing: a live billing row decides alone.
 *
 * An App Store plan (plan C1) is read beside the billing row, in the same
 * read, so the two land together: Apple's row never throws (a failed read
 * is "couldn't tell", or "billed" when the profile says the App Store
 * wrote its Premium), and a purchase the app's shell confirms while the
 * page is open (`STORE_CONFIRMED_EVENT`) reads both again.
 */
export type ProfileRead = ProfileRow | null | "loading" | "failed";

/** A sync that has not answered by now is reported as slow; the spec's one re-read waits this long. */
const REREAD_AFTER_MS = 4000;

export interface Plan {
  view: PlanView;
  /**
   * The plan as Settings, Plan says it (lib/plan-view.ts `settledPlan`,
   * #809, #810): `view`, except where planView reads a code: an App Store
   * plan past its end that Apple may still renew is Billed by Apple, and
   * Premium with an end and no plan that runs is `settling`, so the page
   * and Help say the same for the same account.
   */
  settled: SettledPlan;
  /** This device's today, from the first effect on; null on the server render. */
  today: Date | null;
  /**
   * The plan could not be decided: the billing read failed or timed out,
   * or the profile read the page passed failed and no live billing row
   * decides alone (`planFailed`).
   */
  failed: boolean;
  /** Read the row again, showing the skeleton while it comes. */
  retry: () => void;
  /** Read the row again quietly: what is on screen stays until it lands. */
  reread: () => Promise<BillingRow | null | undefined>;
  /**
   * Take a billing route's answer as the row, over any read still in
   * flight, and its word on the account's Premium over the profile read
   * the page made at mount (`planProfile`).
   */
  adopt: (row: BillingRow | null, premium?: boolean) => void;
}

/**
 * The billing read with the page-level ceiling (lib/load.ts): a read
 * that never answers rejects after eight seconds, and soon after the phone
 * says it has no signal, so the plan's skeleton always ends, in the plan or
 * in the line that says why there is none.
 */
export function readBilling(
  read: () => Promise<BillingRow | null> = fetchBilling,
  ms: number = READ_TIMEOUT_MS
): Promise<BillingRow | null> {
  return withTimeout(whileSignal(read()), ms);
}

/** The App Store row with the same ceiling; a read that fails or hangs is "couldn't tell" (undefined), never a failure. */
function readApple(
  read: () => Promise<AppleRead | undefined> = fetchApplePlan,
  ms: number = READ_TIMEOUT_MS
): Promise<AppleRead | undefined> {
  return withTimeout(whileSignal(read()), ms).catch(() => undefined);
}

/**
 * Whether the plan has failed: only while it is still unknown. A live
 * billing row decides alone (planView), so a profile that failed never
 * hides a card already decided; a quiet re-read that fails over a row
 * on screen leaves the row.
 */
export function planFailed(
  view: PlanView,
  billingFailed: boolean,
  billing: BillingRow | null | undefined,
  profile: ProfileRead
): boolean {
  if (view.kind !== "unknown") return false;
  return (billingFailed && billing === undefined) || profile === "failed";
}

/**
 * The profile the plan reads: the page's own read (unknown while it is
 * out or failed), with Premium as a billing route last said it. A plan
 * that a 409 found ended answers premium false, and a mount-time read
 * that said true (a paid plan's Premium) would otherwise draw the
 * invite-code line over an account with no Premium at all.
 */
export function planProfile(profile: ProfileRead, premium: boolean | undefined): ProfileRow | null | undefined {
  const base = profile === "loading" || profile === "failed" ? undefined : profile;
  return base && premium !== undefined ? { ...base, premium } : base;
}

/**
 * Whether this plan asks StoreKit for the offer's period (#779): a free trial
 * running in Sandbox, in the app. The web, a customer's Production row and every
 * other row never ask.
 */
export function asksIntroPeriod(row: AppleRead | undefined, native: boolean): boolean {
  return sandboxTrialRow(row) && native;
}

/** The plan held as not ready: what every surface draws before "today" (its skeleton). */
const HELD_VIEW: PlanView = planView(null, undefined, new Date(0));

/**
 * The plan as a surface may draw it now (#783). While a Sandbox trial
 * that asks StoreKit for its period is still `waiting` for it, a plan
 * that would draw that trial is held as not ready, the unknown view with
 * no "today", so Settings, Plan, You's card and the manage sheet hold
 * their skeleton instead of drawing Apple's 3-minute end first. Any other
 * plan, and the trial once the period is read (or the read gave up, when
 * Apple's end stands), is drawn as it is.
 */
export function planNow(drawn: PlanView, today: Date | null, waiting: boolean): { view: PlanView; today: Date | null } {
  if (waiting && drawn.kind === "apple" && drawn.apple?.trial) return { view: HELD_VIEW, today: null };
  return { view: drawn, today };
}

/**
 * Whether the plan listens for StoreKit's period beyond its own read
 * (#791): for as long as it asks and has no period, the read's timeout
 * included. Apple's end is drawn once the read gives up, and the
 * customer's replaces it when the late answer lands, on the same page.
 */
export function listensForLatePeriod(asks: boolean, intro: { period: PeriodLike | null } | undefined): boolean {
  return asks && !intro?.period;
}

export function usePlan(profile: ProfileRead = null): Plan {
  /* A row this visit already read draws in the first frame (#468), and
     the read below still runs. Only ever on a move inside the app: a
     cold load holds nothing, so the server's render and the first
     client one agree (the React #418 guard on "today"). */
  const [billing, setBilling] = useState<BillingRow | null | undefined>(() => heldBilling());
  const [apple, setApple] = useState<AppleRead | undefined>(() => heldApplePlan());
  const [today, setToday] = useState<Date | null>(() => (heldBilling() === undefined ? null : new Date()));
  const [failed, setFailed] = useState(false);
  /** A billing route's word on Premium, and the profile read it overrides. */
  const [said, setSaid] = useState<{ premium: boolean; over: ProfileRead } | null>(null);
  const profileRef = useRef(profile);
  profileRef.current = profile;
  /** The newest read wins; a route's answer outranks every read before it. */
  const seq = useRef(0);

  const reread = useCallback(async () => {
    const n = ++seq.current;
    try {
      const [row, appleRow] = await Promise.all([readBilling(), readApple()]);
      if (n === seq.current) {
        setBilling(row);
        setApple(appleRow);
        setFailed(false);
      }
      return row;
    } catch {
      if (n === seq.current) setFailed(true);
      return undefined;
    }
  }, []);

  const retry = useCallback(() => {
    setFailed(false);
    setBilling(undefined);
    void reread();
  }, [reread]);

  const adopt = useCallback((row: BillingRow | null, premium?: boolean) => {
    seq.current += 1;
    hold(BILLING_KEY, row);
    setBilling(row);
    setFailed(false);
    if (premium !== undefined) setSaid({ premium, over: profileRef.current });
  }, []);

  useEffect(() => {
    setToday(new Date());
    void reread();
  }, [reread]);

  // The app's shell confirmed a purchase this page didn't start (a
  // renewal, an approved Ask to Buy, one left from last time).
  useEffect(() => {
    const again = () => void reread();
    window.addEventListener(STORE_CONFIRMED_EVENT, again);
    return () => window.removeEventListener(STORE_CONFIRMED_EVENT, again);
  }, [reread]);

  // A free trial in Sandbox (TestFlight, App Review): Apple's row ends it
  // in minutes, so the plan draws the customer's end, the trial's start
  // plus StoreKit's period, as the sheet's "You're in" did (#779). Only
  // such a row asks StoreKit, and only in a shell that draws v2 (a 1.0.0
  // shell keeps v1's lines and asks nothing new); a customer's phone
  // never does here. The period StoreKit already said on this page load
  // is there from the first frame (`heldIntroPeriod`); until it is said,
  // the trial is held as not ready (`planNow`, #783), and a read that
  // answers nothing, or not in time, lets Apple's end stand until a late
  // answer lands, when the customer's replaces it on this page (#791).
  // `intro` undefined is unread; `{ period: null }` is read and none.
  const [intro, setIntro] = useState<{ period: PeriodLike | null } | undefined>(() => {
    const p = heldIntroPeriod();
    return p ? { period: p } : undefined;
  });
  // A Sandbox trial row is never there in the server render or the
  // hydrating one (a cold load holds no row), so the bridge and the agent
  // are read only after mount, or on a move inside the app.
  const asks = asksIntroPeriod(apple, isNativeApp());
  const waiting = asks && intro === undefined;
  useEffect(() => {
    if (!waiting) return;
    let live = true;
    void premiumIntroPeriod().then((period) => {
      if (live) setIntro({ period });
    });
    return () => {
      live = false;
    };
  }, [waiting]);
  // StoreKit's answer after the read gave up still lands on this page.
  const listens = listensForLatePeriod(asks, intro);
  useEffect(() => {
    if (!listens) return;
    return onIntroPeriod((period) => setIntro({ period }));
  }, [listens]);
  const introPeriod = intro?.period ?? null;
  const trialShown = useMemo(() => (today ? rowTrialEnd(apple, introPeriod) : null), [apple, introPeriod, today]);

  // A fresh profile read is newer than any route's earlier word.
  const premiumNow = said && said.over === profile ? said.premium : undefined;
  const profileRow = useMemo(() => planProfile(profile, premiumNow), [profile, premiumNow]);
  const drawn = useMemo(
    () => planView(profileRow, today ? billing : undefined, today ?? new Date(0), today ? apple : undefined, trialShown),
    [profileRow, billing, today, apple, trialShown]
  );
  const now = useMemo(() => planNow(drawn, today, waiting), [drawn, today, waiting]);
  const settled = useMemo(
    () => (now.today ? settledPlan(now.view, profileRow, apple, now.today) : now.view),
    [now, profileRow, apple]
  );

  // Failed is the drawn plan's: a trial held for its period has been read.
  return { view: now.view, settled, today: now.today, failed: planFailed(drawn, failed, billing, profile), retry, reread, adopt };
}

/**
 * A return from Stripe as a page takes it: inside the iPhone app there is
 * none (Checkout and the portal never open there, lib/app-money.ts), so a
 * `?checkout=done` or `?portal=1` typed or linked into the app neither
 * syncs nor celebrates the first month's price.
 */
export function stripeReturnIn(native: boolean, read: StripeReturn): StripeReturn {
  return portalHere(native) ? read : null;
}

/**
 * Whether the month's price drop may open: on the web, while nothing
 * holds it back. Never in the app, where the ladder is not for sale
 * (lib/app-money.ts `ladderHere`); Today's and You's drop sheets stay
 * shut there without either page asking.
 */
export function priceDropAllowed(native: boolean, enabled: boolean): boolean {
  return enabled && ladderHere(native);
}

/**
 * Which return from Stripe this visit is, read once after mount and
 * taken out of the address straight away, so a reload never syncs or
 * celebrates twice. Undefined until read; null in the app
 * (`stripeReturnIn`).
 */
export function useStripeReturn(): StripeReturn | undefined {
  const [kind, setKind] = useState<StripeReturn | undefined>(undefined);
  // A ref, so the development double effect reads the flag the first
  // pass already took out of the address.
  const got = useRef<StripeReturn | undefined>(undefined);
  useEffect(() => {
    if (got.current === undefined) {
      const here = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      const read = readReturn(here);
      got.current = stripeReturnIn(isNativeApp(), read);
      if (read) {
        try {
          window.history.replaceState(window.history.state, "", withoutReturn(here));
        } catch {
          // A browser that refuses the rewrite still gets its one sync.
        }
      }
    }
    setKind(got.current);
  }, []);
  return kind;
}

/**
 * Back from Stripe: one sync, never a poll (the route asks Stripe and is
 * rate limited).
 *
 * - From the portal: the row is taken quietly; a failure leaves the
 *   page's own read standing.
 * - From Checkout: `switching` while sync is out, then the moment (`on`)
 *   for a plan live in its first month, or `slow` with one re-read of
 *   the row after four seconds (lib/plan-return.ts `checkoutOutcome`).
 *   Month 1 is remembered, so the first step is never a price drop.
 *
 * `onPremium` hears the server's word on the account's Premium.
 */
export function useStripeReturns(
  ret: StripeReturn | undefined,
  plan: Pick<Plan, "adopt" | "reread">,
  onPremium?: (premium: boolean) => void
): { arrival: Arrival; rereading: boolean } {
  const [arrival, setArrival] = useState<Arrival>(null);
  const [rereading, setRereading] = useState(false);
  const started = useRef(false);
  const alive = useRef(true);
  const premiumRef = useRef(onPremium);
  premiumRef.current = onPremium;
  const planRef = useRef(plan);
  planRef.current = plan;

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    if (!ret || started.current) return;
    started.current = true;
    if (ret === "checkout") setArrival("switching");
    void (async () => {
      const r = await syncPlan();
      if (r.ok) {
        planRef.current.adopt(r.billing, r.premium);
        premiumRef.current?.(r.premium);
      }
      if (ret === "portal" || !alive.current) return;
      const first = checkoutOutcome(r.ok ? planView(null, r.billing, new Date()) : null);
      if (first.arrival === "on") markCheckoutSeen();
      setArrival(first.arrival);
      if (!first.reread) return;
      setRereading(first.arrival === "slow");
      setTimeout(async () => {
        if (!alive.current) return;
        const row = await planRef.current.reread();
        if (!alive.current) return;
        const last = checkoutOutcome(row === undefined ? null : planView(null, row, new Date()), true);
        if (last.arrival === "on") markCheckoutSeen();
        setArrival(last.arrival);
        setRereading(false);
      }, REREAD_AFTER_MS);
    })();
  }, [ret]);

  return { arrival, rereading };
}

/** Before a page's own opening is over: a link that opens it on a sheet has opened it by now. */
const OPENED_MS = 300;

/**
 * The monthly price drop (surface 5): true once, the first time a page
 * sees a new month whose price fell. `enabled` holds it back (during a
 * checkout return, or while another sheet is up): it is never over one,
 * and it comes once that is put away, because a month held back is not
 * used up. The decision is taken once per month per mount, and the stored
 * month keeps it to once across Today and You.
 */
export function usePriceDrop(
  view: PlanView,
  enabled = true
): { open: boolean; from: number | null; close: () => void } {
  const [open, setOpen] = useState(false);
  /** The month this device last saw, which the sheet rolls from. */
  const [from, setFrom] = useState<number | null>(null);
  const decided = useRef<number | null>(null);
  useEffect(() => {
    if (!priceDropAllowed(isNativeApp(), enabled) || view.kind === "unknown") return;
    if (decided.current === view.month) return;
    /* A plan already read this visit is known in the first render, before the page has opened what its address asks for. */
    const id = window.setTimeout(() => {
      decided.current = view.month;
      const seen = takeDrop(view);
      if (seen === null) return;
      setFrom(seen);
      setOpen(true);
    }, OPENED_MS);
    return () => window.clearTimeout(id);
  }, [enabled, view]);
  const close = useCallback(() => setOpen(false), []);
  /* Its code can still be on its way when something else opens. */
  return { open: open && enabled, from, close };
}
