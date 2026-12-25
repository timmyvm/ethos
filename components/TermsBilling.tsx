"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { ladderHere, premiumOffered } from "@/lib/app-money";
import {
  APP_STORE_PLAN_TERMS,
  APP_STORE_TRIAL_TERMS,
  TERMS_HELD_LEADS,
  TERMS_HELD_SHAPES,
  heldShape,
  introReadOf,
  offerProduct,
  termsLinesFor,
  type IntroRead,
  type TermsLines,
} from "@/lib/app-store-terms";
import { isNativeApp } from "@/lib/native";
import { INTRO_READ_TIMEOUT_MS, PREMIUM_PRODUCT_IDS, premiumOrder, products, storeAvailable } from "@/lib/native-store";
import { DAILY_GRANT } from "@/lib/metering";
import { APP_PAYWALL_COPY, APPLE_EULA_URL, MANAGE_COPY } from "@/lib/plan-view";
import {
  FIRST_PRICE_CENTS,
  FLOOR_MONTH,
  FLOOR_PRICE_CENTS,
  LADDER_CENTS,
  formatAud,
  totalForMonths,
} from "@/lib/pricing";

/*
 * Terms' "Premium and billing" (app/(marketing)/terms/page.tsx), drawn on the client
 * because the page is static and cannot ask the server which shell opened it. The
 * server's HTML says only that talking is free and that money never buys what it earns;
 * no price is in the page before this knows where it is. Until it does, the web's terms
 * hold their place as dots, every line as long as it will be and no word of it there to
 * be read (lib/app-store-terms.ts `heldShape`), so nothing under them moves when they
 * come. Then, before the hydrated page paints:
 *  - on the web, our price month by month and its terms, as Stripe charges them;
 *  - in the iPhone app, where ours is not for sale (lib/app-money.ts, App Review
 *    3.1.1(a)), the App Store's terms: an auto-renewing subscription, weekly, monthly
 *    or yearly (lib/premium-plans.ts), at the price the App Store shows, billed,
 *    renewed, cancelled and refunded by Apple, deleting the account leaving it
 *    billing until it is cancelled with Apple, and Apple's standard licence beside
 *    ours. A build without the App Store's purchase keeps the one line, "Premium
 *    can't be bought in this version of the app."
 *    Wherever StoreKit says Premium has an introductory offer, and once that read has
 *    failed or outlived its ceiling, Billing, Renewal and Cancelling say what a trial
 *    does, in lines true with or without one; while it is out inside the ceiling they
 *    are held, their leads over dots that carry no words (lib/app-store-terms.ts).
 *
 * Every App Store claim is checked against the code: the products and their periods
 * (lib/native-store.ts PREMIUM_PRODUCT_IDS); cancel through Manage it with Apple
 * (components/premium/PlanBody.tsx); Premium to the end of the paid period and on
 * through Apple's grace period (lib/apple-plan.ts `appleEntitledUntil`); deletion
 * never cancels it (app/api/account/route.ts).
 *
 * The page's own type (app/(marketing)/legal.tsx), said here again: that file is the
 * server's.
 */
const READ = "mt-3 text-read";
const POINTS = "list-disc space-y-2 pl-5 text-read marker:text-ink-3";

/** What a point is about, before what it says. */
function Lead({ children }: { children: React.ReactNode }) {
  return <span className="font-semibold">{children}</span>;
}
/** Words that are not here yet: dots as long as they will be, that nobody can find, select or hear. */
const Held = ({ of }: { of: string }) => <span aria-hidden className="skeleton skeleton-text tracking-[0.018em] select-none">{heldShape(of)}</span>;

/** "Talking is free, and so are your first three numbers a day." The number is the meter's. */
const FREE = `Talking is free, and so are your first ${["", "one", "two", "three", "four", "five"][DAILY_GRANT] ?? DAILY_GRANT} numbers a day.`;
const WEB_PLAN = "Premium is one plan, billed monthly in Australian dollars with GST included, and its price drops each month you keep it.";

/*
 * Our price as the terms state it, built from lib/pricing.ts so this section can
 * never disagree with what Stripe charges (the same reason lib/billing.ts builds
 * Checkout's disclosure from LADDER_CENTS). The claims under it are checked against
 * the server:
 *  - one plan, AUD, GST included: lib/billing.ts verifies every Price
 *    is AUD, the ladder's amount and tax_behavior "inclusive"
 *  - renews on its start day, clamped: Stripe's billing anchor
 *  - months in a row, retries keep the place, an ended plan starts at
 *    month 1: lib/billing.ts syncCustomer, lib/pricing.ts
 *  - cancel runs to the end of the paid month: lib/billing.ts cancelPlan
 *    sets cancel_at_period_end; a declined plan's cancel ends it now and
 *    voids the renewal being retried
 *  - deleting the account cancels first: app/api/account/route.ts
 */
const LADDER_ROWS = LADDER_CENTS.map((cents, i) => ({ month: i + 1 === FLOOR_MONTH ? `${FLOOR_MONTH} on` : String(i + 1), price: formatAud(cents) }));
const FIRST_YEAR = formatAud(totalForMonths(12));
const WEB_TERMS: readonly (readonly [lead: string, words: string])[] = [
  ["Renewal.", "The plan renews each month on the day you started it, until you cancel. In a shorter month it renews on the last day. Stripe charges your card on that day."],
  ["Months in a row.", `Your price goes by the months you’ve paid in a row on one plan. From month\u00a0${FLOOR_MONTH} it stays at ${formatAud(FLOOR_PRICE_CENTS)} for as long as you keep it.`],
  ["Cancelling.", `Cancel any time: Settings, Plan, then ${MANAGE_COPY.cancel}. Premium stays on to the end of the month you’ve paid for, then the plan ends. If a payment was declined, the plan ends as soon as you cancel, and the declined charge is cancelled.`],
  ["A declined payment.", "We retry it for about two weeks. Premium stays on while we do, and your plan keeps its month and its price. If the payment still fails, the plan ends."],
  ["Starting again.", `If a plan ends, the next one starts at month\u00a01, ${formatAud(FIRST_PRICE_CENTS)}.`],
  ["Price changes.", "If our prices change, we’ll email you at least 30 days before. A change never touches a month you’ve already paid for."],
  ["Refunds.", "We don’t refund part of a month, except where the Australian Consumer Law says we must."],
  ["Bought in the iPhone app.", "Apple bills that plan, under the App Store’s terms, and it is cancelled in your Apple Account’s subscriptions."],
];

type Where = "unknown" | "web" | "app";

export function TermsBilling() {
  /* Unknown on the server and in the hydrating render, so both agree;
     the layout effect settles it before the hydrated page paints, so the
     app never shows the ladder for a frame. */
  const [where, setWhere] = useState<Where>("unknown");
  /** The app's build sells Premium through the App Store. */
  const [store, setStore] = useState(false);
  /** What StoreKit says of Premium's introductory offer, once the store is known to sell. */
  const [intro, setIntro] = useState<IntroRead>("unknown");
  /** The read is out and inside its ceiling: Billing, Renewal and Cancelling are held (#797). */
  const [waiting, setWaiting] = useState(true);
  useLayoutEffect(() => {
    const native = isNativeApp();
    setWhere(ladderHere(native) ? "web" : "app");
    setStore(native && storeAvailable() && premiumOffered(native));
  }, []);
  useEffect(() => {
    if (!store) return;
    let live = true;
    // The plan surfaces' own ceiling (#783): past it the trial's conditional lines stand, and a later answer still lands.
    const ceiling = setTimeout(() => {
      if (live) setWaiting(false);
    }, INTRO_READ_TIMEOUT_MS);
    void products(PREMIUM_PRODUCT_IDS).then((r) => {
      if (!live) return;
      setIntro(introReadOf(r.status === "ok" ? offerProduct(premiumOrder(r.products)) : undefined));
      setWaiting(false);
    });
    return () => {
      live = false;
      clearTimeout(ceiling);
    };
  }, [store]);

  return (
    <section
      data-terms-billing={where}
      data-terms-store={where === "app" ? (store ? "app-store" : "none") : undefined}
      data-terms-intro={where === "app" && store ? intro : undefined}
    >
      <h2 className="section-head">Premium and billing</h2>
      <p className={READ}>
        {FREE}
        {where === "unknown" && <> <Held of={WEB_PLAN} /></>}
        {where === "web" && <> {WEB_PLAN}</>}
        {where === "app" && !store && <> {APP_PAYWALL_COPY.unavailable}</>}
        {where === "app" && store && (
          <>
            {" "}
            In the iPhone app, Premium is an auto-renewing subscription sold
            through the App Store, weekly, monthly or yearly, at the price the
            App Store shows before you subscribe.
          </>
        )}
      </p>

      {where === "app" && store && <AppStoreTerms lines={termsLinesFor(intro, waiting)} />}
      {where !== "app" && <WebTerms held={where === "unknown"} />}

      <p className={READ}>
        Coins, stars, days in a row and scores are never for sale. You earn
        every one of them by practising.
      </p>
    </section>
  );
}

/**
 * Premium bought in the iPhone app: the App Store's terms. With `lines` "trial" (an
 * introductory offer exists, or the read failed or outlived its ceiling), Billing,
 * Renewal and Cancelling are the free trial's (lib/app-store-terms.ts); "plain", the
 * plans' own; "held", while StoreKit's read is out, their leads over bars that keep
 * the trial's words' wrap without their words (`TERMS_HELD_SHAPES`, no-break spaces at
 * the words' widths, #801): nothing to find, select or copy, the list busy and the bars
 * hidden from a screen reader. The other lines never wait.
 */
export function AppStoreTerms({ lines }: { lines: TermsLines }) {
  const said = lines === "trial" ? APP_STORE_TRIAL_TERMS : APP_STORE_PLAN_TERMS;
  return (
    <ul data-look="terms-app-store" aria-busy={lines === "held" || undefined} className={`${POINTS} mt-3`}>
      {lines === "held" ? (
        TERMS_HELD_LEADS.map((lead, i) => (
          <li key={lead} data-look="terms-held">
            <Lead>{lead}</Lead>{" "}
            <span aria-hidden className="skeleton skeleton-text tracking-[0.018em] select-none">{TERMS_HELD_SHAPES[i]}</span>
          </li>
        ))
      ) : (
        <>
          <li><Lead>Billing.</Lead> {said.billing}</li>
          <li><Lead>Renewal.</Lead> {said.renewal}</li>
          <li><Lead>Cancelling.</Lead> {said.cancelling}</li>
        </>
      )}
      <li>
        <Lead>A declined payment.</Lead> Apple retries it, and Premium stays
        on through Apple’s grace period while it does.
      </li>
      <li>
        <Lead>Refunds.</Lead> Apple handles refunds for purchases made in the
        app, under Apple’s own rules.
      </li>
      <li>
        <Lead>Deleting your account.</Lead> Premium goes with the account.
        The subscription keeps billing until you cancel it with Apple.
      </li>
      <li>
        <Lead>Apple’s terms.</Lead> A purchase in the app is also under
        Apple’s{" "}
        <a href={APPLE_EULA_URL} className={LINK} target="_blank" rel="noopener noreferrer">
          standard licence agreement
        </a>
        .
      </li>
    </ul>
  );
}

/** An inline link, the way the page's own are drawn. */
const LINK = "font-semibold text-ink underline decoration-go decoration-2 underline-offset-4";

/** The web's plan: its price month by month, and the terms Stripe bills under. `held`: where they will be, as dots. */
export function WebTerms({ held = false }: { held?: boolean }) {
  const cell = (words: string) => (held ? <Held of={words} /> : words);
  return (
    <div aria-busy={held || undefined}>
      <table className="terms-prices" aria-hidden={held || undefined}>
        {held ? null : <caption className="sr-only">Premium’s price for each month in a row on one plan</caption>}
        <thead>
          <tr>
            <th scope="col">{cell("Month")}</th>
            <th scope="col">{cell("Price")}</th>
          </tr>
        </thead>
        <tbody>
          {LADDER_ROWS.map((row) => (
            <tr key={row.month}>
              <th scope="row">{cell(row.month)}</th>
              <td>{cell(row.price)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">{cell("Your first 12 months")}</th>
            <td>{cell(FIRST_YEAR)}</td>
          </tr>
        </tfoot>
      </table>

      <ul className={`${POINTS} mt-6`}>
        {WEB_TERMS.map(([lead, words]) => <li key={lead}>{held ? <Held of={`${lead} ${words}`} /> : <><Lead>{lead}</Lead> {words}</>}</li>)}
      </ul>
    </div>
  );
}
