"use client";

import type { CSSProperties, MouseEvent, ReactNode } from "react";
import type { PaywallAsk } from "@/components/Paywall";
import { Choices } from "@/components/press/Choices";
import { Key, KeyLink } from "@/components/press/Key";
import { Skeleton } from "@/components/ui/Skeleton";
import { problemMailto } from "@/content/settings-help";
import { isNativeApp } from "@/lib/native";
import { TRIAL_REMINDER_HOUR, trialReminderAt, type TrialBooking } from "@/lib/native-reminders";
import type { StoreProduct } from "@/lib/native-store";
import { FREE_GIVES, appGives, type SpineFacts } from "@/lib/paywall-gives";
import {
  CANCEL_ANSWER,
  MONEY_COPY,
  SHEET_V2_COPY,
  forgetAnswer,
  moneyLetter,
  perMonthLine,
  periodOfProduct,
  planTerms,
  saveLine,
  sheetDates,
  trialDates,
  trialLine,
  trialTap,
  trialTitle,
  trialWords,
  worthAnswer,
  yearlySaving,
  type InFor,
  type MoneyLine,
  type ReminderReach,
  type SheetKind,
} from "@/lib/paywall-v2-copy";
import { APPLE_EULA_URL, PAYWALL_COPY, STORE_COPY, shortDate, wholeDates } from "@/lib/plan-view";
import { PERIOD_WORDS, PREMIUM_MONTHLY, PREMIUM_YEARLY } from "@/lib/premium-plans";
import { formatHour } from "@/lib/time-label";
import { cancelBy, cancelByLabel, trialEnd, trialOffer } from "@/lib/trial";
import { authHref } from "@/lib/use-paywall-return";
import { Crate } from "./Crate";
import { Fold } from "./Fold";
import { Held } from "./Held";
import { Away, ForSale, HisKey, NotNow, PremiumSheet } from "./PremiumSheet";
import { Rest } from "./Rest";
import { Restore } from "./Restore";
import { RollNumber } from "./RollNumber";
import { Said } from "./Said";
import { onTwoLines, sheetTitle, underTitle } from "./title";
import { YoureIn } from "./YoureIn";

/**
 * What the Premium sheet says in the iPhone app, from what is known. AppSheet.tsx is
 * the half that reads and buys; this half is only words and their order, so every
 * state it can be in is drawn, and held, by handing it the facts
 * (lib/premium-words.test.ts).
 *
 * Where there is a trial the title is the offer, how long it is free and what it costs
 * after that in one size, and it turns to the plan that is picked. Under it what opens, as
 * a crate of records (Crate.tsx), the trial's dates in a sentence, and the three plans with
 * Yearly picked. All of that goes by whole under a thumb. At the foot, whatever is scrolled,
 * what pressing the key agrees to (3.1.2: that nothing is due today, the trial and what it
 * turns into, the plan's price and period, that it renews by itself, where to cancel, and
 * the Terms of Use and Privacy it is under), a line of its own for whatever went wrong, the
 * key, and the way out. Further down is only what the crate did not say: what free gives,
 * the one thing that did not fit in it, the questions, and Restore.
 *
 * A trial is said only when StoreKit offers one to this Apple Account
 * (lib/trial.ts) and NEXT_PUBLIC_APP_TRIAL_COPY is not "off", and never before
 * StoreKit has answered.
 *
 * What a purchase comes to takes the place of what was for sale (PremiumSheet's
 * `id`): waiting for somebody's yes, taken by Apple and not yet seen by our server,
 * refused by it, another account's, in need of an account, and You're in, which is also
 * what somebody who had it already is shown. None of those can start a second purchase.
 */
export type Store = "loading" | "ready" | "noProduct" | "busy" | "restoring" | "checking" | "other" | "have";
/** A purchase that is out: what of, since when, and how often it has been looked for again. */
export interface Out { kind: "pending" | "kept" | "refused"; at: Date; looks: number }
export type Unlocked = InFor & { booking?: "busy" | TrialBooking };

export interface AppFacts extends Pick<PaywallAsk, "headline" | "taste" | "first" | "go"> {
  /** This phone's date, as it was last looked at. */
  now: Date;
  store: Store;
  /** StoreKit's plans, in the sheet's order. */
  plans: readonly StoreProduct[];
  picked: string;
  /** The one line over the key. */
  line: MoneyLine | null;
  /** StoreKit has had nothing for them more than once. */
  lostAgain: boolean;
  /** What Restore came to, under its own name. */
  restored: string | null;
  out: Out | null;
  otherAccount: string | null;
  needsAccount: boolean;
  unlocked: Unlocked | null;
  /** What this phone can do about a reminder. */
  reach: ReminderReach;
  spine: SpineFacts | null;
  busyDays: number | null;
  /** NEXT_PUBLIC_APP_TRIAL_COPY. */
  copyOn: boolean;
  /** Where an account's doors bring them back to. */
  here: string;
}
interface AppActs {
  onClose: () => void;
  onLeave: () => void;
  onDone: () => void;
  onGo: (href: string) => void;
  onPick: (id: string) => void;
  subscribe: () => void;
  restore: () => void;
  checkAgain: () => void;
}

/** The plan that is picked, or the first there is. */
export const chosen = (plans: readonly StoreProduct[], picked: string): StoreProduct | null => plans.find((p) => p.id === picked) ?? plans[0] ?? null;
/** The free trial on a plan, only as StoreKit offers it. */
export const offered = (product: StoreProduct | null, copyOn: boolean) => (copyOn && product ? trialOffer(product) : null);

/** What the sheet is saying. */
export function sheetKind({ unlocked, store, needsAccount, out }: Pick<AppFacts, "unlocked" | "store" | "needsAccount" | "out">): SheetKind {
  if (unlocked) return unlocked.kind === "trial" ? "inTrial" : "inPaid";
  if (store === "have") return "have";
  if (needsAccount) return "account";
  if (store === "other") return "other";
  return out?.kind ?? "sell";
}

export function AppPages({ headline, taste, first, go, now, store, plans, picked, line, lostAgain, restored, out, otherAccount, needsAccount, unlocked, reach, spine, busyDays, copyOn, here, onClose, onLeave, onDone, onGo, onPick, subscribe, restore, checkAgain }: AppFacts & AppActs) {
  const product = chosen(plans, picked);
  const kind = sheetKind({ unlocked, store, needsAccount, out });
  const frame = { onClose, onLeave };

  if (unlocked || kind === "have") {
    const said = unlocked?.kind === "trial" ? trialLine({ end: unlocked.end, by: unlocked.cancelBy, rings: rings(unlocked, reach, now) }) : null;
    return <YoureIn {...frame} go={go} onDone={onDone} onGo={onGo} more={said ? <p role="status" data-look="paywall-in-line" className="in-line text-read text-balance">{onTwoLines(said)}</p> : null} />;
  }

  if (kind === "account") {
    return (
      <PremiumSheet
        {...frame}
        id="account"
        title={PAYWALL_COPY.accountHead}
        say={`${PAYWALL_COPY.accountHead}. ${PAYWALL_COPY.accountLine}`}
        foot={
          <>
            <KeyLink tone="card" href={authHref("signup", here)}>{PAYWALL_COPY.createAccount}</KeyLink>
            <KeyLink tone="quiet" href={authHref("signin", here)}>{PAYWALL_COPY.haveAccount}</KeyLink>
          </>
        }
      >
        <p className="text-body text-ink-2">{PAYWALL_COPY.accountLine}</p>
      </PremiumSheet>
    );
  }

  if (kind === "other") {
    const title = MONEY_COPY.otherHead(otherAccount);
    return (
      <PremiumSheet
        {...frame}
        id="other"
        look="paywall-other"
        title={<span className="whole-address">{title}</span>}
        say={`${title}. ${MONEY_COPY.other}`}
        foot={
          <>
            <KeyLink tone="card" href={authHref("signin", here)}>{MONEY_COPY.otherKey}</KeyLink>
            <NotNow onClose={onClose} />
          </>
        }
      >
        <p className="text-body text-pretty text-ink-2">{MONEY_COPY.other}</p>
      </PremiumSheet>
    );
  }

  if (out?.kind === "pending") {
    return (
      <PremiumSheet {...frame} id="pending" look="paywall-pending" title={MONEY_COPY.pendingHead} say={`${MONEY_COPY.pendingHead}. ${MONEY_COPY.pending}`} foot={<HisKey pose="listen" room={260}><Away onClose={onClose}>{MONEY_COPY.done}</Away></HisKey>}>
        <p className="text-body text-ink-2">{MONEY_COPY.pending}</p>
      </PremiumSheet>
    );
  }

  if (out) {
    /* Apple has the money. The one thing that can work now is on the key: looking for it again, or somebody to write to, with when it was bought in the letter already. */
    const refused = out.kind === "refused";
    const letter = problemMailto(moneyLetter(refused ? "refused" : "not confirmed", out.at));
    const says = refused ? MONEY_COPY.refused : out.looks ? MONEY_COPY.stillKept : MONEY_COPY.kept;
    return (
      <PremiumSheet
        {...frame}
        id={out.kind}
        look={`paywall-${out.kind}`}
        title={MONEY_COPY.safeHead}
        say={`${MONEY_COPY.safeHead}. ${says}`}
        foot={
          <>
            <HisKey pose="unplugged" no={out.looks} room={330}>
              {refused ? <KeyLink tone="card" data-look="paywall-email" href={letter}>{MONEY_COPY.writeToUs}</KeyLink> : <Key tone="card" data-look="paywall-check-again" busy={store === "checking"} onClick={checkAgain}>{MONEY_COPY.lookAgain}</Key>}
            </HisKey>
            {refused ? <NotNow onClose={onClose} /> : <KeyLink tone="quiet" data-look="paywall-email" href={letter}>{MONEY_COPY.writeToUs}</KeyLink>}
          </>
        }
      >
        <p key={out.looks} role="status" data-look="paywall-store-line" className="his-words rise text-body text-pretty text-ink-2">{says}</p>
      </PremiumSheet>
    );
  }

  if (store === "noProduct") {
    /* The App Store did not answer, so there is nothing to sell: it is said as any page that did not load is. */
    return (
      <PremiumSheet
        {...frame}
        id="lost"
        look="paywall-lost"
        title={MONEY_COPY.lostHead}
        say={`${MONEY_COPY.lostHead}. ${MONEY_COPY.lost}`}
        foot={
          <>
            <HisKey pose="unplugged" room={lostAgain ? 300 : 270}><Key tone="card" data-look="paywall-subscribe" onClick={subscribe}>{STORE_COPY.tryAgain}</Key></HisKey>
            {lostAgain ? <KeyLink tone="quiet" data-look="paywall-email" href={problemMailto(MONEY_COPY.lostLetter)}>{MONEY_COPY.writeToUs}</KeyLink> : null}
          </>
        }
      >
        <p role="alert" data-look="paywall-store-line" className="text-body text-ink-2">{lostAgain ? MONEY_COPY.lostAgain : MONEY_COPY.lost}</p>
      </PremiumSheet>
    );
  }

  const offer = offered(product, copyOn);
  const end = offer ? trialEnd(offer, now) : null;
  const byDate = end ? cancelBy(end, now) : null;
  /* Every date on the sheet comes through here, and there is none once nothing on it can start a trial. */
  const dates = sheetDates({ kind, cancelBy: byDate ? cancelByLabel(byDate, now) : null, endShort: end ? cancelByLabel(end, now) : null });
  const when = dates && byDate && end ? trialDates({ cancelBy: shortDate(byDate, now), endShort: shortDate(end, now), reach }) : null;
  const trial = offer ? trialWords(offer.length) : null;
  const loading = store === "loading";
  /* Before StoreKit has answered nothing says a trial, but the sheet has the shape it will most likely have: most people who open it have never had one. */
  const hopes = loading && copyOn;
  const working = store === "busy" || store === "restoring" || store === "checking";
  /* where nothing they pressed names the sheet and there is no trial, its own name is the first thing Premium gives */
  const named = !headline && !trial && !hopes;
  const gives = appGives(spine, now, first, named ? "scored" : undefined);
  const yearly = plans.find((p) => p.id === PREMIUM_YEARLY) ?? null;
  /* "IDR 799,000.00" is twice as long as "A$79.99", and as true: the plans' prices are the size the longest of them has room for */
  const longest = Math.max(0, ...plans.map((p) => p.displayPrice.length));
  const save = yearlySaving(yearly, plans.find((p) => p.id === PREMIUM_MONTHLY) ?? null);
  const legal = (
    <span data-look="paywall-links" className="whitespace-nowrap">
      <a href={APPLE_EULA_URL} target="_blank" rel="noopener noreferrer" className={LEGAL}>{STORE_COPY.termsOfUse}</a>, <a href="/privacy" onClick={overTheSheet} className={LEGAL}>{STORE_COPY.privacy}</a>
    </span>
  );
  return (
    <ForSale
      {...frame}
      look="paywall-app"
      title={trial && product ? <Offer {...offerOf(product, trial)} value={product.price} longest={Math.max(...plans.map((p) => { const o = offerOf(p, trial); return `${o.then} ${o.price}${o.after}`.length; }))} /> : hopes ? <OfferToCome /> : sheetTitle(headline ?? SHEET_V2_COPY.headline)}
      foot={
        <>
          {loading ? <p className="law"><Held now of={hopes ? LAW_TO_COME : LAW_WITHOUT} /></p> : (
            <p className="law">
              {when ? <><b data-look="paywall-no-payment">{SHEET_V2_COPY.noPaymentNow}.</b> </> : null}
              {/* the subscription's own title is on the crate over its plans, and is said here too where a short phone has them further down */}
              {product ? <><span className="no-room">{SHEET_V2_COPY.plans}, </span><span data-look="paywall-terms">{planTerms({ trial: trial && trial.replace(" ", "\u00a0"), price: product.displayPrice, period: periodOfProduct(product) })}</span> </> : null}
              {legal}
            </p>
          )}
          <Said look="paywall-store-line" wrong={line?.alert ? <StoreLine line={line} /> : null} news={line && !line.alert ? line.text : null} />
          <Key tone="card" data-look="paywall-subscribe" busy={store === "busy"} disabled={loading || store === "restoring"} onClick={subscribe}>
            {line?.alert ? STORE_COPY.tryAgain : offer ? trialTap(offer.length) : STORE_COPY.subscribe}
          </Key>
          <NotNow onClose={onClose} />
        </>
      }
      more={
        <>
          <Rest {...gives} free={!named} />
          <section data-look="paywall-questions" aria-labelledby="paywall-questions-head">
            <h3 id="paywall-questions-head" className="pt-5 text-row">{SHEET_V2_COPY.questions}</h3>
            <Question look="worth" q={SHEET_V2_COPY.worth} a={worthAnswer({ busy: busyDays, trial, cancelBy: dates?.cancelBy ?? null })} />
            <Question look="refund" q={SHEET_V2_COPY.refund} a={SHEET_V2_COPY.refundAnswer} />
            {dates ? <Question look="forget" q={SHEET_V2_COPY.forget} a={forgetAnswer(dates.cancelBy, reach, formatHour(TRIAL_REMINDER_HOUR))} /> : <Question look="cancel" q={SHEET_V2_COPY.cancel} a={`${CANCEL_ANSWER}`} />}
          </section>
          <Restore busy={store === "restoring"} off={working || loading} said={restored} onRestore={restore} />
          <p data-look="paywall-closing" className="mt-3 text-caption text-ink-2">{PAYWALL_COPY.closing}</p>
        </>
      }
    >
      {/* The subscription's own title (3.1.2) is painted on it, and names the plans. */}
      <Crate rows={gives.crate} title={SHEET_V2_COPY.plans} id="paywall-plans-head" />
      {when ? <p data-look="paywall-timeline" className="sell-says">{lastOnItsOwn(wholeDates(when))}</p> : hopes ? <p aria-hidden="true" data-look="paywall-timeline-hold" className="sell-says">{lastOnItsOwn(WHEN_TO_COME, (words) => <Held now of={words} />)}</p> : (
        <p data-look="paywall-allowance" className="sell-says">{named ? FREE_GIVES : underTitle(headline, taste)}</p>
      )}
      <section data-look="paywall-plans" aria-labelledby="paywall-plans-head" data-long={longest > 10 ? "" : undefined} style={{ "--price": longest || undefined } as CSSProperties}>
        {loading ? <PlansToCome /> : (
          <Choices
            label={SHEET_V2_COPY.plans}
            value={product ? [product.id] : []}
            onPick={onPick}
            options={plans.map((p) => {
              const words = PERIOD_WORDS[periodOfProduct(p)];
              const each = p.id === PREMIUM_YEARLY ? perMonthLine(p) : null;
              const saves = p.id === PREMIUM_YEARLY && save ? saveLine(save) : null;
              return {
                id: p.id,
                look: `paywall-plan-${periodOfProduct(p)}`,
                label: words.name,
                /* what it saves is about the plan, and stands under its name; the money is one column, so a long price has the whole of the line and never folds the short one */
                note: saves ? <span data-look="paywall-save">{saves}</span> : undefined,
                aside: <><b data-look="paywall-plan-price">{p.displayPrice}</b> {words.per}{each ? <small data-look="paywall-per-month">{each}</small> : null}</>,
              };
            })}
          />
        )}
      </section>
    </ForSale>
  );
}

/**
 * The offer, all of it in one size: how long it is free, and under that, on one line, what
 * it costs after. When another plan is picked only the figures that changed turn, and no
 * word goes to another line: the size is the one the longest of the plans has room for.
 */
function Offer({ free, then, price, after, value, longest }: { free: string; then: string; price: string; after: string; value: number; longest: number }) {
  const [, before, figure, behind] = /^(\D*)(.*\d)(\D*)$/.exec(price) ?? ["", "", price, ""];
  return (
    <span data-look="paywall-offer" className="offer" style={{ "--chars": longest } as CSSProperties}>
      <span>{free}</span> <span>{then} {before}<RollNumber text={figure} value={value} />{behind}<i key={after}>{after}</i></span>
    </span>
  );
}

const offerOf = (p: StoreProduct, trial: string) => trialTitle({ trial, price: p.displayPrice, period: periodOfProduct(p) });

/** The same before StoreKit has answered: two lines of dots, as long as they will be. */
const OfferToCome = () => <Skeleton now type="text-offer" lines={[190, 262]} />;

/** What stopping it costs has a line of its own, wherever the first of them ends. */
function lastOnItsOwn(words: string, draw: (words: string) => ReactNode = (w) => w): ReactNode {
  const at = words.lastIndexOf(". ", words.length - 2);
  return <><span className="inline-block">{draw(words.slice(0, at + 1))}</span> <span className="inline-block">{draw(words.slice(at + 2))}</span></>;
}

/** As long as the trial's dates will be, where this phone may be asked to ring. */
const WHEN_TO_COME = trialDates({ cancelBy: "6 Jan", endShort: "8 Jan", reach: "prompt" });

/** As long as what the key agrees to will be, with a trial and without. */
const LAW_WITHOUT = `${planTerms({ trial: null, price: "A$79.99", period: "year" })} ${STORE_COPY.termsOfUse}, ${STORE_COPY.privacy}`;
const LAW_TO_COME = `${SHEET_V2_COPY.noPaymentNow}. ${planTerms({ trial: "2 weeks", price: "A$79.99", period: "year" })} ${STORE_COPY.termsOfUse}, ${STORE_COPY.privacy}`;

/** Where the plans will be: three answers, the first with its second line, each with its dots and as tall as it will be. */
const PlansToCome = () => (
  <div aria-hidden="true" data-look="paywall-plans-hold" className="plans-to-come">
    {[0, 1, 2].map((i) => <span key={i} className="choice" aria-disabled="true" data-tall={i ? undefined : ""}><Skeleton now className="h-5 w-20" /><Skeleton now className="ml-auto h-5 w-28" /></span>)}
  </div>
);

/** Whether something will ring on the day to cancel by: null while iOS is being asked. */
function rings(inTrial: Extract<Unlocked, { kind: "trial" }>, reach: ReminderReach, now: Date): boolean | null {
  if (inTrial.booking === "booked") return true;
  if (inTrial.booking && inTrial.booking !== "busy") return false;
  const can = !!inTrial.end && !!inTrial.cancelBy && (reach === "granted" || reach === "prompt") && trialReminderAt({ end: inTrial.end, cancelBy: inTrial.cancelBy, now }) !== null;
  return can ? null : false;
}

const Question = ({ look, q, a }: { look: string; q: string; a: string }) => <Fold label={q} look={`paywall-q-${look}`}><p className="pb-3 text-body text-pretty text-ink-2">{a}</p></Fold>;

/** Why nothing was bought, over the key it stopped; the second time, with somebody to write to. */
function StoreLine({ line }: { line: MoneyLine }): ReactNode {
  return line.help ? <>{line.text} <a data-look="paywall-email" href={problemMailto(line.help)} className="text-link">{MONEY_COPY.writeToUs}</a></> : line.text;
}

/** A document named inside a sentence: as tall as a finger, and the sentence no taller for it. */
const LEGAL = "-my-3 inline-block py-3 font-semibold text-ink underline underline-offset-4";

/** Privacy opens in the phone's own browser over the app, as the Terms of Use do, so the sheet is still here after. */
function overTheSheet(e: MouseEvent<HTMLAnchorElement>) {
  if (!isNativeApp() || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  const url = new URL("/privacy", window.location.origin).href;
  void import("@capacitor/browser")
    .then(({ Browser }) => Browser.open({ url, presentationStyle: "popover" }))
    .catch(() => window.location.assign("/privacy"));
}
