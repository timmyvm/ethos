"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { ladderHere, premiumOffered } from "@/lib/app-money";
import {
  APP_STORE_TRIAL_TERMS,
  TERMS_HELD_LEADS,
  introReadOf,
  termsLinesFor,
  type IntroRead,
  type TermsLines,
} from "@/lib/app-store-terms";
import { isNativeApp } from "@/lib/native";
import { INTRO_READ_TIMEOUT_MS, PREMIUM_PRODUCT_ID, products, storeAvailable } from "@/lib/native-store";
import { APP_PAYWALL_COPY, APPLE_EULA_URL } from "@/lib/plan-view";
import {
  FIRST_PRICE_CENTS,
  FLOOR_MONTH,
  FLOOR_PRICE_CENTS,
  LADDER_CENTS,
  formatAud,
  totalForMonths,
} from "@/lib/pricing";

/*
 * Terms' "Premium and billing" (app/(marketing)/terms/page.tsx), drawn on
 * the client because the page is static and so cannot ask the server
 * which shell opened it (plan P1). The server's HTML says only that the
 * core loop is free and that money never buys what practice earns; no
 * price, so nothing priced is in the page before this knows where it is.
 * Then, before the hydrated page paints:
 *  - on the web, the ladder and its terms, as Stripe charges them;
 *  - in the iPhone app, where the ladder is not for sale (lib/app-money.ts,
 *    App Review 3.1.1(a)), the App Store's terms (plan C1; audit M7): an
 *    auto-renewing monthly subscription at the price the App Store shows,
 *    billed, renewed, cancelled and refunded by Apple, deleting the
 *    account leaving it billing until it is cancelled with Apple (C10),
 *    and Apple's standard licence beside ours (C13). A build without the
 *    App Store's purchase (5.1 and 7 on TestFlight), or fallback B, keeps
 *    the one line, "Premium can't be bought in this version of the app."
 *    Wherever StoreKit says Premium has an introductory offer, in any
 *    shell and under any flag (lib/app-store-terms.ts `termsLinesFor`,
 *    #785, #793), and once that read has failed or outlived its 4 s
 *    ceiling, Billing, Renewal and Cancelling say what a trial does, in
 *    lines true with or without one; while it is out inside the ceiling
 *    they are held, their leads over bars (#797); where StoreKit says
 *    there is none, the section is the one 1.0.0 was reviewed with, byte
 *    for byte (check-app-money's Terms golden).
 *
 * Every App Store claim is checked against the code: the product and its
 * month (lib/native-store.ts PREMIUM_PRODUCT_ID, App Store Connect's
 * "Premium" group); cancel through Manage subscription
 * (components/premium/ManageSheet.tsx); Premium to the end of the paid
 * month and on through Apple's grace period (lib/apple-plan.ts
 * `appleEntitledUntil`); deletion never cancels it (plan C10,
 * app/api/account/route.ts).
 *
 * The page's own section classes, repeated here: a client module's
 * constants reach a server component as references, never as strings.
 */
const HEAD = "section-head mt-8";
const READ = "mt-3 text-read text-stone-800";

/** A list item's lead, the way Privacy's "What we store" names each one. */
function Lead({ children }: { children: React.ReactNode }) {
  return <span className="font-semibold text-ink">{children}</span>;
}

/*
 * The ladder as the terms state it, built from lib/pricing.ts so this
 * section can never disagree with what Stripe charges (the same reason
 * lib/billing.ts builds Checkout's disclosure from LADDER_CENTS). The
 * claims under it are checked against the server:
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
const LADDER_ROWS = LADDER_CENTS.map((cents, i) => ({
  month: i + 1 === FLOOR_MONTH ? `${FLOOR_MONTH} on` : String(i + 1),
  price: formatAud(cents),
  /* The bar's length against month 1, so the floor reads as 54% of it,
     the Stair's own proportion (docs/ladder-spec.md). */
  share: (cents / FIRST_PRICE_CENTS) * 100,
}));
const FIRST_YEAR = formatAud(totalForMonths(12));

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
    void products([PREMIUM_PRODUCT_ID]).then((r) => {
      if (!live) return;
      setIntro(introReadOf(r.status === "ok" ? (r.products.find((p) => p.id === PREMIUM_PRODUCT_ID) ?? null) : undefined));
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
      <h2 className={HEAD}>Premium and billing</h2>
      <p className={READ}>
        The core loop is free.
        {where === "web" && (
          <>
            {" "}
            Premium is one plan, billed monthly in Australian dollars with GST
            included, and its price drops each month you keep it.
          </>
        )}
        {where === "app" && !store && <> {APP_PAYWALL_COPY.unavailable}</>}
        {where === "app" && store && (
          <>
            {" "}
            In the iPhone app, Premium is a monthly subscription sold through
            the App Store, at the price the App Store shows before you
            subscribe.
          </>
        )}
      </p>

      {where === "app" && store && <AppStoreTerms lines={termsLinesFor(intro, waiting)} />}
      {where === "web" && <WebLadder />}

      <p className={READ}>
        Coins, stars, streaks and scores are never for sale. You earn every
        one of them by practising.
      </p>
    </section>
  );
}

/** The held lines' words: the trial's, the longer of the two, so the bars hold the most room either answer takes. */
const HELD_WORDS = [APP_STORE_TRIAL_TERMS.billing, APP_STORE_TRIAL_TERMS.renewal, APP_STORE_TRIAL_TERMS.cancelling];

/**
 * Premium bought in the iPhone app: the App Store's terms (plan C1). With
 * `lines` "trial" (an introductory offer exists, or the read failed or
 * outlived its ceiling), Billing, Renewal and Cancelling are the free
 * trial's (lib/app-store-terms.ts); "v1", each line is v1's as it was;
 * "held", while StoreKit's read is out, their leads over bars that keep
 * the words' wrap (`skeleton-text`), the list busy and the words hidden
 * from a screen reader. The other lines never wait.
 */
function AppStoreTerms({ lines }: { lines: TermsLines }) {
  const trial = lines === "trial";
  return (
    <ul
      data-look="terms-app-store"
      aria-busy={lines === "held" || undefined}
      className="mt-5 list-disc space-y-2 pl-5 text-read text-stone-800 marker:text-stone-300"
    >
      {lines === "held" ? (
        TERMS_HELD_LEADS.map((lead, i) => (
          <li key={lead} data-look="terms-held">
            <Lead>{lead}</Lead>{" "}
            <span aria-hidden className="skeleton skeleton-text">
              {HELD_WORDS[i]}
            </span>
          </li>
        ))
      ) : (
        <>
          {trial ? (
            <li>
              <Lead>Billing.</Lead> {APP_STORE_TRIAL_TERMS.billing}
            </li>
          ) : (
            <li>
              <Lead>Billing.</Lead> Apple charges your Apple Account when you
              confirm the purchase, then again each month on the day it renews.
            </li>
          )}
          {trial ? (
            <li>
              <Lead>Renewal.</Lead> {APP_STORE_TRIAL_TERMS.renewal}
            </li>
          ) : (
            <li>
              <Lead>Renewal.</Lead> It renews automatically until you turn renewal
              off, at least 24 hours before the end of the month you&apos;ve paid
              for.
            </li>
          )}
          {trial ? (
            <li>
              <Lead>Cancelling.</Lead> {APP_STORE_TRIAL_TERMS.cancelling}
            </li>
          ) : (
            <li>
              <Lead>Cancelling.</Lead> In Ethos, Settings, Plan, Manage plan, then
              Manage subscription opens your Apple Account&apos;s subscriptions,
              where you cancel. Premium stays on to the end of the month
              you&apos;ve paid for.
            </li>
          )}
        </>
      )}
      <li>
        <Lead>A declined payment.</Lead> Apple retries it, and Premium stays
        on through Apple&apos;s grace period while it does.
      </li>
      <li>
        <Lead>Refunds.</Lead> Apple handles refunds for purchases made in the
        app, under Apple&apos;s own rules.
      </li>
      <li>
        <Lead>Deleting your account.</Lead> Premium goes with the account.
        The subscription keeps billing until you cancel it with Apple.
      </li>
      <li>
        <Lead>Apple&apos;s terms.</Lead> A purchase in the app is also under
        Apple&apos;s{" "}
        <a href={APPLE_EULA_URL} className={LINK} target="_blank" rel="noopener noreferrer">
          standard licence agreement
        </a>
        .
      </li>
    </ul>
  );
}

/** An inline link, the way the page's own are drawn. */
const LINK =
  "font-semibold text-terracotta-700 underline decoration-[color-mix(in_srgb,currentColor_40%,transparent)] underline-offset-2 hover:decoration-current";

/** The web's plan: the ladder table and the terms Stripe bills under. */
function WebLadder() {
  return (
    <>
      <div className="card mt-4 px-4 pb-1 pt-2">
        <table className="w-full border-collapse">
          <caption className="sr-only">
            Premium&apos;s price for each month in a row on one plan
          </caption>
          <thead>
            <tr>
              <th scope="col" className="label-micro pb-2 pt-1 text-left">
                Month
              </th>
              <td aria-hidden className="w-full p-0" />
              <th scope="col" className="label-micro pb-2 pt-1 text-right">
                Price
              </th>
            </tr>
          </thead>
          <tbody>
            {LADDER_ROWS.map((row) => (
              <tr key={row.month} className="border-t border-hairline">
                <th
                  scope="row"
                  className="font-display whitespace-nowrap py-2 pr-4 text-left text-row text-stone-500"
                >
                  {row.month}
                </th>
                <td aria-hidden className="py-2 pr-4">
                  <span
                    className="block h-1 bg-stone-400"
                    style={{ width: `${row.share}%` }}
                  />
                </td>
                <td className="font-display whitespace-nowrap py-2 text-right text-num-s">
                  {row.price}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-edge">
              <th
                scope="row"
                colSpan={2}
                className="whitespace-nowrap py-3 text-left text-body font-normal text-stone-500"
              >
                Your first 12 months
              </th>
              <td className="font-display whitespace-nowrap py-3 text-right text-num-s">
                {FIRST_YEAR}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <ul className="mt-5 list-disc space-y-2 pl-5 text-read text-stone-800 marker:text-stone-300">
        <li>
          <Lead>Renewal.</Lead> The plan renews each month on the day you
          started it, until you cancel. In a shorter month it renews on the
          last day. Stripe charges your card on that day.
        </li>
        <li>
          <Lead>Months in a row.</Lead> Your price goes by the months
          you&apos;ve paid in a row on one plan. From month&nbsp;{FLOOR_MONTH} it
          stays at {formatAud(FLOOR_PRICE_CENTS)} for as long as you keep it.
        </li>
        <li>
          <Lead>Cancelling.</Lead> Cancel any time in the app: tap Premium
          on You, or Manage plan in Settings, then Cancel plan. Premium stays
          on to the end of the month you&apos;ve paid for, then the plan ends.
          If a payment was declined, the plan ends as soon as you cancel, and
          the declined charge is cancelled.
        </li>
        <li>
          <Lead>A declined payment.</Lead> We retry it for about two weeks.
          Premium stays on while we do, and your plan keeps its month and its
          price. If the payment still fails, the plan ends.
        </li>
        <li>
          <Lead>Starting again.</Lead> If a plan ends, the next one starts at
          month&nbsp;1, {formatAud(FIRST_PRICE_CENTS)}.
        </li>
        <li>
          <Lead>Price changes.</Lead> If our prices change, we&apos;ll email
          you at least 30 days before. A change never touches a month
          you&apos;ve already paid for.
        </li>
        <li>
          <Lead>Refunds.</Lead> We don&apos;t refund part of a month, except
          where the Australian Consumer Law says we must.
        </li>
        <li>
          <Lead>Bought in the iPhone app.</Lead> Apple bills that plan, under
          the App Store&apos;s terms, and it is cancelled in your Apple
          Account&apos;s subscriptions.
        </li>
      </ul>
    </>
  );
}
