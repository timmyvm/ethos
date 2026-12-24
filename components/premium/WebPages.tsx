"use client";

import { useState, type RefObject } from "react";
import type { PaywallAsk } from "@/components/Paywall";
import { Key, KeyLink } from "@/components/press/Key";
import type { Give } from "@/lib/paywall-gives";
import { APP_PAYWALL_COPY, MANAGE_COPY, PAYWALL_COPY, PENDING_LINE, calendarFromToday, ladderSentence, paywallStep, pictureLabel, stepLabels, unpaidLine, wholeDates, type PlanView } from "@/lib/plan-view";
import { authHref } from "@/lib/use-paywall-return";
import { Gives } from "./Gives";
import { NotNow, PremiumSheet } from "./PremiumSheet";
import { Price } from "./Price";
import { PriceLine } from "./PriceLine";
import { sheetTitle, underTitle } from "./title";
import { WinKey, WinStage, useWin } from "./Win";

/**
 * What the Premium sheet says on the web, from what is known. WebSheet.tsx is the half
 * that reads, asks Stripe and takes a code; this half is only words and their order, so
 * every state it can be in is drawn, and held, by handing it the facts
 * (lib/premium-words.test.ts).
 *
 * What Premium gives, the price and how it goes down, and at the foot, whatever is
 * scrolled: that it renews until it is cancelled and what a new plan starts at, the key
 * that agrees to it, and the way out. Until Checkout opens there is nothing to agree to:
 * it says so, the key is for an invite code, and no month has a day.
 */
export type Phase = "ready" | "busy" | "error" | "needsAccount" | "code";

export interface WebFacts extends Pick<PaywallAsk, "headline" | "taste"> {
  today: Date;
  /** Checkout is open here. Until it is, the white key is the invite code's. */
  checkout: boolean;
  gives: readonly Give[];
  /** The month being looked at, 1 to 7. */
  month: number;
  phase: Phase;
  /** Busy because they already have a plan, and its card and receipts are opening. */
  opening: boolean;
  error: string | null;
  /** An account whose plan is held (unpaid, or a first payment pending): it is offered its card, never a second plan. */
  held: PlanView | null;
  code: string;
  redeeming: boolean;
  codeError: string | null;
  unlocked: boolean;
  /** Where an account's doors bring them back to. */
  here: string;
}
interface WebActs {
  onClose: () => void;
  onLeave: () => void;
  onDone: () => void;
  onMonth: (month: number) => void;
  onCode: (code: string) => void;
  openCode: () => void;
  start: () => void;
  openCard: () => void;
  redeem: () => void;
  field: RefObject<HTMLInputElement | null>;
}

/** The bars stand up once the sheet has nearly landed. */
const STAND_MS = 260;

export function WebPages({ headline, taste, today, checkout, gives, month, phase, opening, error, held, code, redeeming, codeError, unlocked, here, onClose, onLeave, onDone, onMonth, onCode, openCode, start, openCard, redeem, field }: WebFacts & WebActs) {
  const starts = checkout ? today : null;
  const readout = paywallStep(month, starts);
  const [names] = useState(() => stepLabels(starts && calendarFromToday(starts)));
  const win = useWin(unlocked, gives.length);
  const frame = { onClose, onLeave };

  if (unlocked) {
    return (
      <PremiumSheet {...frame} id="in" look="paywall-youre-in" cross={false} title={<span className="win-title">{PAYWALL_COPY.unlockedTitle}</span>} say={`${PAYWALL_COPY.unlockedTitle}. ${PAYWALL_COPY.unlockedLine}`} foot={<WinKey over={win.over} onDone={onDone}>{APP_PAYWALL_COPY.done}</WinKey>}>
        <p className="text-body text-ink-2">{PAYWALL_COPY.unlockedLine}</p>
        <WinStage rows={gives} shown={win.shown} />
      </PremiumSheet>
    );
  }

  if (phase === "needsAccount") {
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

  if (phase === "code") {
    return (
      <PremiumSheet
        {...frame}
        id="code"
        title={PAYWALL_COPY.codeHead}
        foot={
          <>
            <Key tone="card" type="submit" form="premium-code-form" busy={redeeming} disabled={!code.trim()}>{PAYWALL_COPY.unlock}</Key>
            {/* The code is the second way in: the first is still a press away. */}
            {checkout ? <Key tone="quiet" onClick={start}>{PAYWALL_COPY.start}</Key> : null}
            <NotNow onClose={onClose} />
          </>
        }
      >
        <form id="premium-code-form" onSubmit={(e) => { e.preventDefault(); redeem(); }}>
          <label className="sr-only" htmlFor="premium-code">{PAYWALL_COPY.codeHead}</label>
          <input
            id="premium-code"
            name="invite-code"
            ref={field}
            value={code}
            onChange={(e) => onCode(e.target.value)}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            aria-invalid={!!codeError}
            aria-describedby={codeError ? "premium-code-error" : undefined}
            className="field"
          />
          {codeError ? <p id="premium-code-error" role="alert" className="mt-2 text-caption">{codeError}</p> : null}
        </form>
      </PremiumSheet>
    );
  }

  const under = underTitle(headline, taste);
  return (
    <PremiumSheet
      {...frame}
      id="sell"
      title={sheetTitle(headline)}
      toEnd={!!held || !!error}
      foot={
        <>
          {held ? <p role="status" data-look="paywall-held" className="text-caption">{held.kind === "unpaid" ? wholeDates(unpaidLine(held, today)) : PENDING_LINE}</p> : null}
          {phase === "busy" && opening ? <p role="status" className="text-caption">{PAYWALL_COPY.heldOpening}</p> : null}
          {phase === "error" && error ? <p role="alert" data-look="paywall-error" className="text-caption">{error}</p> : null}
          {/* The renewal and the reset, over the key that agrees to them (D40). */}
          {!held ? <p data-look="paywall-terms" className="text-caption text-ink-2">{checkout ? PAYWALL_COPY.caption : PAYWALL_COPY.shut}</p> : null}
          <Key tone="card" data-look="paywall-start" busy={phase === "busy"} onClick={held ? openCard : start}>
            {held ? (held.kind === "unpaid" ? PAYWALL_COPY.updateCard : MANAGE_COPY.update) : checkout ? PAYWALL_COPY.start : PAYWALL_COPY.shutKey}
          </Key>
          {checkout ? (
            <div className="grid grid-cols-2 gap-2">
              <Key tone="quiet" onClick={openCode}>{PAYWALL_COPY.haveCode}</Key>
              <NotNow onClose={onClose} />
            </div>
          ) : (
            <NotNow onClose={onClose} />
          )}
        </>
      }
    >
      <div className="sell">
        {under ? <p className="text-body text-ink-2">{under}</p> : null}
        <Gives rows={gives} />
        <section aria-labelledby="paywall-price-head">
          <h3 id="paywall-price-head" className="text-row">{PAYWALL_COPY.head}</h3>
          {held ? (
            /* Their own plan's line, at the month it holds: a new one would not start for them today. */
            <PriceLine size="l" at={held.kind === "incomplete" ? null : held.step} names={stepLabels(held.calendar)} bleed={16} label={pictureLabel(held, today)} className="mt-3" />
          ) : (
            <>
              {/* The slider says all of this itself (its valuetext). */}
              <div aria-hidden="true" data-look="paywall-price" className="readout">
                <Price cents={readout.cents} roll />
                <p><b key={readout.dateLine}>{readout.dateLine}</b><small key={readout.monthLine}>{readout.monthLine}</small></p>
              </div>
              <PriceLine size="l" at={month} onPick={onMonth} names={names} bleed={16} late={STAND_MS} label={PAYWALL_COPY.sliderLabel} valueText={(n) => paywallStep(n, starts).valueText} summary={ladderSentence()} />
            </>
          )}
        </section>
        <p data-look="paywall-closing" className="text-caption text-ink-2">{PAYWALL_COPY.closing}</p>
      </div>
    </PremiumSheet>
  );
}
