"use client";

import type { ReactElement, ReactNode } from "react";
import type { DemosPose } from "@/components/demos/Demos";
import { Chevron } from "@/components/press/icons";
import { Key } from "@/components/press/Key";
import { RedRow, type ConfirmProps } from "@/components/ui/Confirm";
import { portalHere, ladderHere } from "@/lib/app-money";
import { cancelByLine } from "@/lib/paywall-v2-copy";
import { CANCEL_COPY, DROPS_LINE, MANAGE_COPY, PLAN_PAGE, cancelAsk, keepLine, pictureLabel, stepLabels, wholeDates, type PlanSays, type PlanView, type Stands } from "@/lib/plan-view";
import { cancelBy, cancelByLabel } from "@/lib/trial";
import { Leaf } from "./Leaf";
import type { PlanActs } from "./plan-acts";
import { Steps } from "./Steps";
import { TrialReminder } from "./TrialReminder";

/**
 * Your plan, the same on its page in Settings and on the sheet You opens: under its name
 * and what comes next (lib/plan-view.ts `planSays`, whose title whoever draws it has
 * already said) stands the staircase with this month's step filled and its price on it,
 * and then what can be done, a row each. Cancelling is the last of them, in plain sight.
 *
 * Where something is the matter the page is the problem and the one key that mends it,
 * with him on it (`mends`, handed in as children), and the rows come after that.
 *
 * In the iPhone app (lib/app-money.ts) nothing here pays or agrees to: no price, no
 * staircase, no card, no Keep (3.1.1, 3.1.3). A plan the App Store sold is Apple's to
 * change, on the web too: one row opens Apple's own. What those two are about is a day,
 * so their page is that day (components/premium/Leaf.tsx).
 */
export function PlanBody({ view, says, today, native, acts, onCancel, page = false, children }: {
  view: PlanView;
  says: PlanSays;
  today: Date;
  native: boolean;
  acts: PlanActs;
  /** Ask whether they mean it (`askCancel`). Whoever draws this asks, because the plan is another one before the question has gone, and this row with it. */
  onCancel: () => void;
  /** it is a page, with room for its picture to be as tall as */
  page?: boolean;
  /** him, on the key that mends it */
  children?: ReactNode;
}) {
  const apple = view.kind === "apple";
  const steps = ladderHere(native) && !apple && says.stands === "runs";
  const working = acts.busy !== null;
  const { stands } = says;
  const pays = portalHere(native) && !apple;
  const until = stands === "trial" ? (view.apple?.until ?? null) : null;
  /* a trial that renews is about the day it can still be stopped by; anything else, about the day it renews or stops */
  const by = until ? cancelBy(until, today) : null;
  const day = by ?? view.periodEnd;
  const aDay = stands === "runs" || stands === "trial" || stands === "ending";
  return (
    <>
      {by ? <p data-look="plan-trial-line" className={`${page ? "mt-1 " : ""}text-lead text-balance`}>{wholeDates(cancelByLine(cancelByLabel(by, today)))}</p> : null}
      {/* the news first, and then what it comes to next */}
      {steps && view.kind === "active" ? <p data-look="plan-drops" className={`${page ? "mt-1 " : ""}mb-1 text-row text-balance`}>{DROPS_LINE}</p> : null}
      <p data-look="plan-line" className={`${page || by ? "mt-1 " : ""}text-body text-pretty text-ink-2`}>{wholeDates(says.line)}</p>
      {acts.wrong ? <p role="alert" data-look="plan-error" className="rise mt-2 text-row text-pretty text-bad-ink">{acts.wrong}</p> : null}
      {steps ? <Steps at={view.step} cents={view.priceCents} names={stepLabels(view.calendar)} label={pictureLabel(view, today)} late={page ? 60 : 240} className={page ? "stairs-tall" : "mt-2"} /> : null}
      {page && !steps && aDay && day ? <Leaf day={day} over={stands === "ending"} /> : null}
      {children}
      <div className="plan-rows">
        {native && by && until ? <TrialReminder end={until} by={by} environment={view.apple?.sandbox ? "Sandbox" : undefined} /> : null}
        {pays && stands === "ending" ? <OutRow look="plan-keep" label={MANAGE_COPY.keep} note={keepLine(view, today)} busy={acts.busy === "resume"} off={working} go={false} onClick={acts.resume} /> : null}
        {pays && (stands === "runs" || stands === "ending" || stands === "pending") ? <OutRow look="plan-receipts" label={MANAGE_COPY.receipts} note={MANAGE_COPY.receiptsNote} busy={acts.busy === "row"} off={working} onClick={() => acts.portal("row")} /> : null}
        {apple && stands !== "declined" && stands !== "ended" ? <OutRow look="plan-apple" label={MANAGE_COPY.apple} note={stands === "ending" ? MANAGE_COPY.appleBack : MANAGE_COPY.appleNote} busy={acts.busy === "apple"} off={working} onClick={acts.manageApple} /> : null}
        {!apple && (stands === "runs" || stands === "declined") ? <RedRow look="cancel-plan" onPress={onCancel}>{MANAGE_COPY.cancel}</RedRow> : null}
      </div>
    </>
  );
}

/** Where something is the matter, the one key that mends it, and him on it; `no` is for his head, each time it was looked for and was not mended. A plan that runs has nothing to press but its rows. */
export function mends(view: PlanView, stands: Stands, native: boolean, acts: PlanActs): { pose: DemosPose; key: ReactElement; no?: number } | null {
  if (stands === "pending") return { pose: "listen", key: <Key disabled>{MANAGE_COPY.wait}</Key> };
  if (stands !== "declined") return null;
  if (view.kind === "apple") return { pose: "unplugged", key: <Key data-look="plan-apple" busy={acts.busy === "apple"} onClick={acts.manageApple}>{MANAGE_COPY.apple}</Key> };
  /* in the app nothing pays for a plan bought on the web, so there is no key that says it does: only whether it has gone through by now */
  if (native) return { pose: "unplugged", no: acts.looks.no, key: <Key tone="plain" data-look="plan-look" busy={acts.looks.busy} onClick={acts.looks.look}>{PLAN_PAGE.again}</Key> };
  return { pose: "unplugged", key: <Key data-look="plan-card" busy={acts.busy === "card"} disabled={acts.busy !== null && acts.busy !== "card"} onClick={() => acts.portal("card")}>{MANAGE_COPY.updateCard}</Key> };
}

/** "Cancel Premium?", as every "are you sure" is asked. */
export function askCancel(view: PlanView, today: Date, native: boolean, acts: PlanActs): Omit<ConfirmProps, "onClose"> {
  const ask = cancelAsk(view, today, native);
  return { title: CANCEL_COPY.title, goes: wholeDates(ask.goes), stays: ask.stays, action: CANCEL_COPY.action, keep: CANCEL_COPY.keep, tone: ask.again ? "go" : "bad", look: "plan-cancel", onYes: acts.cancel };
}

/** A row that opens something outside, or asks for something. While it is out it says so in the line it already has, so nothing under it moves, and the rest wait, but are never `disabled`: that would drop the keyboard's place to the page behind. */
function OutRow({ label, note, busy, off, go = true, look, onClick }: { label: string; note?: ReactNode; busy: boolean; off: boolean; /** it goes somewhere */ go?: boolean; look: string; onClick: () => void }) {
  return (
    <button type="button" data-look={look} aria-disabled={(off && !busy) || undefined} aria-busy={busy || undefined} onClick={() => { if (!off) onClick(); }} className="go-row">
      <span className="min-w-0 flex-1">{label}{note ? <small>{busy && go ? MANAGE_COPY.busy : typeof note === "string" ? wholeDates(note) : note}</small> : null}</span>
      {busy ? <span className="dots" aria-hidden="true"><i /><i /><i /></span> : go ? <Chevron className="flex-none" /> : null}
    </button>
  );
}
