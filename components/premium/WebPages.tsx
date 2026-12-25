"use client";

import { useState } from "react";
import type { PaywallAsk } from "@/components/Paywall";
import { Chevron } from "@/components/press/icons";
import { Key, KeyLink } from "@/components/press/Key";
import type { Given } from "@/lib/paywall-gives";
import { SHEET_V2_COPY } from "@/lib/paywall-v2-copy";
import { CODE_COPY, MANAGE_COPY, PAYWALL_COPY, calendarFromToday, ladderSentence, paywallStep, planSays, stepLabels, wholeDates, type PlanView } from "@/lib/plan-view";
import { authHref } from "@/lib/use-paywall-return";
import { CodePage, type Code } from "./Code";
import { Crate } from "./Crate";
import { ForSale, HisKey, NotNow, PremiumSheet } from "./PremiumSheet";
import { PriceLine } from "./PriceLine";
import { Rest } from "./Rest";
import { Said } from "./Said";
import { YoureIn } from "./YoureIn";

/**
 * What the Premium sheet says on the web, from what is known. WebSheet.tsx is the half
 * that reads and asks Stripe; this half is only words and their order, so every state it
 * can be in is drawn, and held, by handing it the facts (lib/premium-words.test.ts).
 *
 * The title is the price, what Premium opens is a crate of records (Crate.tsx), and under
 * it is how the price goes down. All of that goes by whole under a thumb. At the foot,
 * whatever is scrolled: that it renews until it is cancelled and what a new plan starts at,
 * a line of its own for whatever went wrong, the key that agrees to it, and the way out. The
 * price is in the title and in the small print, and nowhere else but on its own step.
 * Further down are what free gives, what did not fit in the crate, and the row for a code.
 *
 * Somebody whose plan is held is told what is the matter, and there is no list and no
 * price on that page at all.
 */
export type Phase = "ready" | "busy" | "error" | "needsAccount" | "code";

export interface WebFacts extends Pick<PaywallAsk, "go"> {
  today: Date;
  gives: Given;
  /** The month being looked at, 1 to 7. */
  month: number;
  phase: Phase;
  /** Busy because they already have a plan, and its card and receipts are opening. */
  opening: boolean;
  error: string | null;
  /** An account whose plan is held (its card failed for good, or a first payment is pending): it is offered its card, never a second plan. */
  held: PlanView | null;
  /** Premium came on, by a code or by the bank's yes. */
  taken: boolean;
  code: Pick<Code, "code" | "setCode" | "busy" | "wrong" | "redeem" | "field" | "leave">;
  /** Where an account's doors bring them back to. */
  here: string;
}
interface WebActs {
  onClose: () => void;
  onLeave: () => void;
  onDone: () => void;
  onGo: (href: string) => void;
  onMonth: (month: number) => void;
  onCode: (open: boolean) => void;
  start: () => void;
  openCard: () => void;
}

/** The steps stand up once the sheet has nearly landed. */
const STAND_MS = 260;

export function WebPages({ go, today, gives, month, phase, opening, error, held, taken, code, here, onClose, onLeave, onDone, onGo, onMonth, onCode, start, openCard }: WebFacts & WebActs) {
  const readout = paywallStep(month, today);
  const [names] = useState(() => stepLabels(calendarFromToday(today)));
  const frame = { onClose, onLeave };

  if (taken) return <YoureIn {...frame} go={go} onDone={onDone} onGo={onGo} />;

  if (phase === "code") return <CodePage code={code} back={() => onCode(false)} onClose={onClose} />;

  if (phase === "needsAccount") {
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

  if (held) {
    /* cancelled as well or not, its card is what this page is about: there is no second plan to start */
    const says = planSays({ ...held, cancelling: false }, today, false);
    const asks = says.stands === "declined";
    return (
      <PremiumSheet
        {...frame}
        id="held"
        look="paywall-held"
        title={says.title}
        say={`${says.title}. ${says.line}`}
        foot={
          <>
            <HisKey pose={asks ? "unplugged" : "listen"} room={asks ? 330 : 300}>
              {asks ? <Key tone="card" data-look="paywall-card" busy={phase === "busy"} onClick={openCard}>{error ? "Try again" : MANAGE_COPY.updateCard}</Key> : <Key tone="card" disabled>{MANAGE_COPY.wait}</Key>}
            </HisKey>
            <NotNow onClose={onClose} />
          </>
        }
      >
        <p className="text-body text-pretty text-ink-2">{says.line}</p>
        {asks ? <Said wrong={error} /> : null}
      </PremiumSheet>
    );
  }

  return (
    <ForSale
      {...frame}
      look="paywall-web"
      title={<span data-look="paywall-price"><span className="block">{PAYWALL_COPY.offer.price}</span> <span className="block">{PAYWALL_COPY.offer.then}</span></span>}
      foot={
        <>
          {/* The renewal and the reset, over the key that agrees to them (D40). */}
          <p data-look="paywall-terms" className="law">{PAYWALL_COPY.caption}</p>
          <Said wrong={phase === "error" ? error : null} news={phase === "busy" && opening ? PAYWALL_COPY.heldOpening : null} />
          <Key tone="card" data-look="paywall-start" busy={phase === "busy"} onClick={start}>{phase === "error" ? "Try again" : PAYWALL_COPY.start}</Key>
          <NotNow onClose={onClose} />
        </>
      }
      more={
        <>
          <Rest {...gives} />
          <button type="button" data-look="paywall-code" className="go-row mt-3" onClick={() => onCode(true)}>
            <span className="min-w-0 flex-1">{CODE_COPY.row}</span>
            <Chevron className="flex-none" />
          </button>
          <p data-look="paywall-closing" className="mt-3 text-caption text-ink-2">{PAYWALL_COPY.closing}</p>
        </>
      }
    >
      <Crate rows={gives.crate} title={SHEET_V2_COPY.plans} id="paywall-crate-head" />
      <section aria-labelledby="paywall-price-head">
        <h3 id="paywall-price-head" className="text-row">{PAYWALL_COPY.head}</h3>
        {/* The slider says this itself (its valuetext), and the price is on the step it is on. */}
        <p aria-hidden="true" key={readout.line} data-look="paywall-month" className="sell-says month-is">{wholeDates(readout.line)}</p>
        <PriceLine at={month} onPick={onMonth} names={names} late={STAND_MS} label={PAYWALL_COPY.sliderLabel} valueText={(n) => paywallStep(n, today).valueText} summary={ladderSentence()} />
      </section>
    </ForSale>
  );
}
