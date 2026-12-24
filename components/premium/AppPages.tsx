"use client";

import { useId, useState, type MouseEvent, type ReactNode } from "react";
import type { PaywallAsk } from "@/components/Paywall";
import { Choices } from "@/components/press/Choices";
import { Key, KeyLink } from "@/components/press/Key";
import { Disclosure } from "@/components/ui/Disclosure";
import { Skeleton } from "@/components/ui/Skeleton";
import { problemMailto } from "@/content/settings-help";
import { isNativeApp } from "@/lib/native";
import { TRIAL_REMINDER_HOUR, trialReminderAt, type TrialBooking } from "@/lib/native-reminders";
import type { StoreProduct } from "@/lib/native-store";
import { appGives, type SpineFacts } from "@/lib/paywall-gives";
import {
  MONEY_COPY,
  MONEY_KEPT_HELP,
  MONEY_LINES,
  MONEY_REFUSED_HELP,
  SHEET_V2_COPY,
  cancelByLine,
  emailUsParts,
  forgetAnswer,
  perMonthLine,
  periodOfProduct,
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
  type MoneyLine,
  type PremiumWay,
  type ReminderReach,
  type SheetKind,
  type TimelineStep,
  type YoureIn,
} from "@/lib/paywall-v2-copy";
import { APPLE_EULA_URL, APP_PAYWALL_COPY, OTHER_ACCOUNT, PAYWALL_COPY, STORE_COPY } from "@/lib/plan-view";
import { PERIOD_WORDS, PREMIUM_MONTHLY, PREMIUM_YEARLY } from "@/lib/premium-plans";
import { formatHour } from "@/lib/time-label";
import { cancelBy, cancelByLabel, trialDay, trialEnd, trialOffer } from "@/lib/trial";
import { authHref } from "@/lib/use-paywall-return";
import { Gives } from "./Gives";
import { Done, NotNow, PremiumSheet } from "./PremiumSheet";
import { sheetTitle, underTitle } from "./title";
import { WinKey, WinStage, useWin } from "./Win";

/**
 * What the Premium sheet says in the iPhone app, from what is known. AppSheet.tsx is
 * the half that reads and buys; this half is only words and their order, so every
 * state it can be in is drawn, and held, by handing it the facts
 * (lib/premium-words.test.ts).
 *
 * What stands on it, in the order somebody deciding needs it (Timothy, 17 and 18
 * Dec): what Premium adds, the three plans with Yearly picked, the trial day by day
 * where there is one, and three questions that open in place. At the foot, whatever
 * is scrolled, what pressing the key agrees to, over the key (3.1.2: that nothing is
 * due today, the trial and what it turns into, the plan's price and period, that it
 * renews by itself, where to cancel, and the Terms of Use and Privacy it is under);
 * then the key, and under it Restore and the way out, as keys of their own. The
 * billed price is the largest money on the sheet (3.1.2(c)).
 *
 * A trial is said only when StoreKit offers one to this Apple Account
 * (lib/trial.ts) and NEXT_PUBLIC_APP_TRIAL_COPY is not "off", and never before
 * StoreKit has answered.
 *
 * What a purchase comes to takes the place of what was for sale (PremiumSheet's
 * `id`): bought and waiting on somebody's approval, bought and not yet confirmed by
 * our server, refused by it, another account's, in need of an account, already
 * theirs, and You're in. None of those can start a second purchase. What only
 * stopped it (offline, a declined payment, nothing to restore) is a line over the
 * key, in the place of what it stopped.
 */
export type Store = "loading" | "ready" | "noProduct" | "busy" | "restoring" | "checking" | "other" | "have";
export type StoreSays = MoneyLine & { /** a purchase that is still out */ kind?: "pending" | "kept" | "refused" };
export type Unlocked = YoureIn & { booking?: "busy" | TrialBooking };

export interface AppFacts extends Pick<PaywallAsk, "headline" | "taste" | "first"> {
  /** This phone's date, as it was last looked at. */
  now: Date;
  store: Store;
  /** StoreKit's plans, in the sheet's order. */
  plans: readonly StoreProduct[];
  picked: string;
  /** The one line over the key. */
  storeLine: StoreSays | null;
  /** Turned over each time Check again finds it still unconfirmed, so the press is seen to have done something. */
  asked: number;
  otherAccount: string | null;
  needsAccount: boolean;
  unlocked: Unlocked | null;
  /** What this phone can do about a reminder. */
  reach: ReminderReach;
  spine: SpineFacts | null;
  busyDays: number | null;
  /** With Premium already on, where it came from (#792, #796); undefined while that is read. */
  way: PremiumWay | undefined;
  /** NEXT_PUBLIC_APP_TRIAL_COPY. */
  copyOn: boolean;
  /** Where an account's doors bring them back to. */
  here: string;
}
interface AppActs {
  onClose: () => void;
  onLeave: () => void;
  onDone: () => void;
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
export function sheetKind({ unlocked, store, needsAccount, storeLine }: Pick<AppFacts, "unlocked" | "store" | "needsAccount" | "storeLine">): SheetKind {
  if (unlocked) return unlocked.kind === "trial" ? "inTrial" : "inPaid";
  if (store === "have") return "have";
  if (needsAccount) return "account";
  if (store === "other") return "other";
  return storeLine?.kind ?? "sell";
}

export function AppPages({ headline, taste, first, now, store, plans, picked, storeLine, asked, otherAccount, needsAccount, unlocked, reach, spine, busyDays, way, copyOn, here, onClose, onLeave, onDone, onPick, subscribe, restore, checkAgain }: AppFacts & AppActs) {
  const product = chosen(plans, picked);
  const kind = sheetKind({ unlocked, store, needsAccount, storeLine });
  const offer = offered(product, copyOn);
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
  /* A purchase that is out was a trial or was not, and started when Apple says: nothing here says a date about it (#775), nor once nothing here can start one (#784). Every date on the sheet comes through these. */
  const dates = sheetDates({ kind, cancelBy: trial?.cancelBy ?? null, endShort: trial?.endShort ?? null });
  const steps: TimelineStep[] | null = dates && product && trial ? timelineSteps({ ...dates, cancelDay: trial.cancelDay, endDay: trial.endDay, price: product.displayPrice, reach }) : null;
  /* True only while the key starts a trial it can date: nothing is charged at the purchase. It is this state's one "no", so the closing line gives way to it. */
  const nothingDue = !!steps;
  const loading = store === "loading";
  const working = store === "busy" || store === "restoring" || store === "checking";

  const gives = appGives(spine, now, first);
  const win = useWin(!!unlocked, gives.length);
  const frame = { onClose, onLeave };

  if (unlocked) {
    const inTrial = unlocked.kind === "trial" ? unlocked : null;
    const by = inTrial?.cancelBy ? cancelByLabel(inTrial.cancelBy, now) : null;
    const line = inTrial ? SHEET_V2_COPY.listening : PAYWALL_COPY.unlockedLine;
    return (
      <PremiumSheet {...frame} id="in" look="paywall-youre-in" cross={false} title={<span className="win-title">{PAYWALL_COPY.unlockedTitle}</span>} say={`${PAYWALL_COPY.unlockedTitle}. ${line}`} foot={<WinKey over={win.over} onDone={onDone}>{APP_PAYWALL_COPY.done}</WinKey>}>
        <p className="text-body text-ink-2">{line}</p>
        {inTrial ? <TrialFacts by={by} reach={reach} inTrial={inTrial} now={now} /> : null}
        <WinStage rows={gives} shown={win.shown} />
      </PremiumSheet>
    );
  }

  if (kind === "account") {
    return (
      <PremiumSheet
        {...frame}
        id="account"
        title={PAYWALL_COPY.needsAccountHead}
        say={`${PAYWALL_COPY.needsAccountHead}. ${PAYWALL_COPY.needsAccount}`}
        foot={
          <>
            <KeyLink tone="card" href={authHref("signup", here)}>{PAYWALL_COPY.createAccount}</KeyLink>
            <KeyLink tone="plain" href={authHref("signin", here)}>{PAYWALL_COPY.haveAccount}</KeyLink>
            <NotNow onClose={onClose} />
          </>
        }
      >
        <p className="text-body text-ink-2">{PAYWALL_COPY.needsAccount}</p>
      </PremiumSheet>
    );
  }

  if (kind === "other") {
    return (
      <PremiumSheet
        {...frame}
        id="other"
        look="paywall-other"
        title={OTHER_ACCOUNT}
        say={`${OTHER_ACCOUNT}. ${otherAccount ?? ""}`}
        foot={
          <>
            <KeyLink tone="card" href={authHref("signin", here)}>{STORE_COPY.signInToIt}</KeyLink>
            <NotNow onClose={onClose} />
          </>
        }
      >
        {otherAccount ? <p className="text-body text-ink-2">{otherAccount}</p> : null}
      </PremiumSheet>
    );
  }

  if (kind === "kept") {
    return (
      <PremiumSheet
        {...frame}
        id="kept"
        look="paywall-kept"
        title={MONEY_COPY.keptHead}
        say={`${MONEY_COPY.keptHead}. ${MONEY_COPY.kept}`}
        foot={
          <>
            <Key tone="card" data-look="paywall-check-again" busy={store === "checking"} onClick={checkAgain}>{MONEY_COPY.checkAgain}</Key>
            <div className="grid grid-cols-2 gap-2">
              <KeyLink tone="quiet" data-look="paywall-email" href={problemMailto(MONEY_KEPT_HELP)}>{MONEY_COPY.emailUs}</KeyLink>
              <NotNow onClose={onClose}>{MONEY_COPY.close}</NotNow>
            </div>
          </>
        }
      >
        <p key={asked} role="status" data-look="paywall-store-line" className="rise text-body text-ink-2">{MONEY_COPY.kept}</p>
      </PremiumSheet>
    );
  }

  if (kind === "refused") {
    return (
      <PremiumSheet
        {...frame}
        id="refused"
        look="paywall-refused"
        title={MONEY_COPY.refusedHead}
        say={`${MONEY_COPY.refusedHead}. ${MONEY_COPY.refused}`}
        foot={
          <>
            <KeyLink tone="card" data-look="paywall-email" href={problemMailto(MONEY_REFUSED_HELP)}>{MONEY_COPY.emailUs}</KeyLink>
            <NotNow onClose={onClose}>{MONEY_COPY.close}</NotNow>
          </>
        }
      >
        <p data-look="paywall-store-line" className="text-body text-ink-2">{MONEY_COPY.refused}</p>
      </PremiumSheet>
    );
  }

  /* The questions: held while what answers them is read (null), and left out where nothing true does (undefined). */
  const wayHeld = kind === "have" && way === undefined;
  const cancel = sheetCancelAnswer(kind, !!trial, way?.cancel);
  const refund = sheetRefundAnswer(kind, way?.source);
  const questions = (
    <Questions
      rows={[
        /* bought already: whether it is worth it is not what anybody is asking */
        kind === "pending" ? undefined : { look: "worth", q: SHEET_V2_COPY.worth, a: worthAnswer({ busy: busyDays, trial: trial?.words ?? null, cancelBy: dates?.cancelBy ?? null }) },
        wayHeld ? null : refund ? { look: "refund", q: SHEET_V2_COPY.refund, a: refund } : undefined,
        (kind === "sell" && loading) || wayHeld
          ? null
          : dates
            ? { look: "forget", q: SHEET_V2_COPY.forget, a: forgetAnswer(dates.cancelBy, reach, formatHour(TRIAL_REMINDER_HOUR)) }
            : cancel
              ? { look: "cancel", q: SHEET_V2_COPY.cancel, a: cancel }
              : undefined,
      ]}
    />
  );
  const closing = <p data-look="paywall-closing" className="text-caption text-ink-2">{PAYWALL_COPY.closing}</p>;
  const legal = (
    <span data-look="paywall-links" className="whitespace-nowrap">
      <a href={APPLE_EULA_URL} target="_blank" rel="noopener noreferrer" className={LEGAL}>{STORE_COPY.termsOfUse}</a>, <a href="/privacy" onClick={overTheSheet} className={LEGAL}>{STORE_COPY.privacy}</a>
    </span>
  );
  const restoring = <Key tone="quiet" busy={store === "restoring"} disabled={working && store !== "restoring"} onClick={restore}>{STORE_COPY.restore}</Key>;

  if (kind === "have") {
    return (
      <PremiumSheet {...frame} id="have" look="paywall-youre-in" title={PAYWALL_COPY.unlockedTitle} say={`${PAYWALL_COPY.unlockedTitle}. ${STORE_COPY.have}`} foot={<Done onClose={onClose}>{APP_PAYWALL_COPY.done}</Done>}>
        <div className="sell">
          <p className="text-body text-ink-2">{STORE_COPY.have}</p>
          <Gives rows={gives} />
          {questions}
          {closing}
        </div>
      </PremiumSheet>
    );
  }

  if (kind === "pending") {
    return (
      <PremiumSheet {...frame} id="pending" look="paywall-pending" title={MONEY_COPY.pendingHead} say={MONEY_LINES.pending.text} foot={<><Done onClose={onClose}>{MONEY_COPY.done}</Done>{restoring}</>}>
        <div className="sell">
          <p key={asked} role="status" data-look="paywall-store-line" className="rise text-body text-ink-2">{MONEY_COPY.pending}</p>
          {questions}
          {closing}
          <p className="text-caption text-ink-2">{legal}</p>
        </div>
      </PremiumSheet>
    );
  }

  const under = underTitle(headline ?? SHEET_V2_COPY.headline, taste);
  const yearly = plans.find((p) => p.id === PREMIUM_YEARLY) ?? null;
  const save = yearlySaving(yearly, plans.find((p) => p.id === PREMIUM_MONTHLY) ?? null);
  return (
    <PremiumSheet
      {...frame}
      id="sell"
      look="paywall-app"
      title={sheetTitle(headline ?? SHEET_V2_COPY.headline)}
      foot={
        <>
          {storeLine ? <StoreLine line={storeLine} /> : store === "noProduct" ? <StoreLine line={MONEY_LINES.noProduct} /> : null}
          {loading ? <div aria-hidden="true" data-look="paywall-terms-hold" className="grid gap-[5px] py-[3px]"><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-3/4" /></div> : null}
          <p className="text-caption text-ink-2">
            {nothingDue ? <><b data-look="paywall-no-payment" className="font-bold text-ink">{SHEET_V2_COPY.noPaymentNow}.</b> </> : null}
            {product ? <><span data-look="paywall-terms">{planTerms({ trial: trial ? trial.words : null, price: product.displayPrice, period: periodOfProduct(product) })}</span> </> : null}
            {legal}
          </p>
          <Key tone="card" data-look="paywall-subscribe" busy={store === "busy"} disabled={loading || store === "restoring"} onClick={subscribe}>
            {store === "noProduct" ? STORE_COPY.tryAgain : trial ? trial.tap : STORE_COPY.subscribe}
          </Key>
          <div className="grid grid-cols-2 gap-2">
            {restoring}
            <NotNow onClose={onClose} />
          </div>
        </>
      }
    >
      {/* What free keeps, under the sheet's own headline only: an opener's says its own reason. */}
      <div className="sell">
        {!headline ? <p data-look="paywall-allowance" className="text-body text-ink-2">{SHEET_V2_COPY.allowance}</p> : under ? <p className="text-body text-ink-2">{under}</p> : null}
        <Gives rows={gives} />
        {store === "noProduct" ? null : (
          <section data-look="paywall-plans" aria-labelledby="paywall-plans-head">
            {/* The subscription's own title (3.1.2). */}
            <h3 id="paywall-plans-head" className="mb-2 text-row">{SHEET_V2_COPY.plans}</h3>
            {loading ? (
              <div aria-hidden="true" data-look="paywall-plans-hold" className="grid gap-2.5"><Skeleton className="h-16 w-full" /><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></div>
            ) : (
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
                    note: each ? <span data-look="paywall-per-month">{each}</span> : undefined,
                    aside: <><b data-look="paywall-plan-price">{p.displayPrice}</b> {words.per}{saves ? <small data-look="paywall-save">{saves}</small> : null}</>,
                  };
                })}
              />
            )}
          </section>
        )}
        {steps ? <TrialDays steps={steps} /> : loading && copyOn ? <div aria-hidden="true" data-look="paywall-timeline-hold" className="grid gap-2.5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-5 w-4/5" />)}</div> : null}
        {questions}
        {!nothingDue ? closing : null}
      </div>
    </PremiumSheet>
  );
}

/**
 * The trial, day by day, as the app draws anything that has or has not happened: a
 * bar for today, a dot for the day we remind them and a dot for the day they pay
 * (Timothy, 17 Dec: when you are charged). Its name is for a screen reader.
 */
function TrialDays({ steps }: { steps: TimelineStep[] }) {
  const head = useId();
  return (
    <section aria-labelledby={head}>
      <h3 id={head} className="sr-only">{SHEET_V2_COPY.timelineLabel}</h3>
      <ol data-look="paywall-timeline" className="days">
        {steps.map((s) => (
          <li key={s.key} data-look={`paywall-step-${s.key}`}><b>{s.when}</b> <span>{s.what}</span></li>
        ))}
      </ol>
    </section>
  );
}

/** Under "You're in", for a trial: the date it stays free by, and what the phone did about reminding them. The second line holds its place while iOS is asked. */
function TrialFacts({ by, reach, inTrial, now }: { by: string | null; reach: ReminderReach; inTrial: Extract<Unlocked, { kind: "trial" }>; now: Date }) {
  const canBook = !!inTrial.end && !!inTrial.cancelBy && (reach === "granted" || reach === "prompt") && trialReminderAt({ end: inTrial.end, cancelBy: inTrial.cancelBy, now }) !== null;
  const booked = inTrial.booking ?? null;
  const line =
    booked === "booked" && by
      ? { look: "paywall-reminder-set", text: reminderSetLine(by, formatHour(TRIAL_REMINDER_HOUR)) }
      : booked === "denied" || (!canBook && reach === "denied")
        ? { look: "paywall-in-line", text: SHEET_V2_COPY.deniedLine }
        : booked === "busy" || (booked === null && canBook)
          ? { look: "paywall-reminder-busy", text: SHEET_V2_COPY.setting }
          : { look: "paywall-in-line", text: SHEET_V2_COPY.absentLine };
  return (
    <div className="mt-4">
      {by ? <p data-look="paywall-cancel-by" className="text-row">{cancelByLine(by)}</p> : null}
      <p key={line.look} role="status" data-look={line.look} className="mt-1 min-h-[42px] text-caption text-ink-2">{line.text}</p>
    </div>
  );
}

interface Question {
  look: "worth" | "refund" | "forget" | "cancel";
  q: string;
  a: string;
}

/** Three questions that open in place. Undefined is one nothing true answers; null is one whose answer is still being read. */
function Questions({ rows }: { rows: readonly (Question | null | undefined)[] }) {
  const head = useId();
  return (
    <section data-look="paywall-questions" aria-labelledby={head}>
      <h3 id={head} className="text-row">{SHEET_V2_COPY.questions}</h3>
      <ul>
        {rows.map((row, i) =>
          row === undefined ? null : row === null ? (
            <li key={`hold-${i}`} aria-hidden="true" data-look="paywall-q-hold" className="flex min-h-14 items-center"><Skeleton className="h-5 w-3/5" /></li>
          ) : (
            <QuestionRow key={row.look} row={row} />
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
    <li data-look={`paywall-q-${row.look}`}>
      <button type="button" aria-expanded={open} aria-controls={answer} onClick={() => setOpen((o) => !o)} className="go-row">
        <span className="min-w-0 flex-1">{row.q}</span>
        <span className="turns" data-open={open ? "" : undefined}><Disclosure /></span>
      </button>
      {open ? <p id={answer} className="rise pb-3 text-body text-ink-2">{row.a}</p> : null}
    </li>
  );
}

/** Why nothing was bought or restored, over the key it stopped. "or email us." is its own door; a line that only offers help ends on one. */
function StoreLine({ line }: { line: MoneyLine }) {
  const parts = emailUsParts(line.text);
  const mail = (children: ReactNode) => <a data-look="paywall-email" href={problemMailto(line.help ?? "")} className="font-bold underline underline-offset-4">{children}</a>;
  return (
    <p key={line.text} role={line.alert ? "alert" : "status"} data-look="paywall-store-line" className="rise text-caption">
      {parts && line.help ? <>{parts.before}{mail(parts.link)}{parts.after}</> : line.text}
      {!parts && line.help ? <> {mail(MONEY_COPY.emailUs)}</> : null}
    </p>
  );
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
