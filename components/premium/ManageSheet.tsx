"use client";

import { useState } from "react";
import { Key } from "@/components/press/Key";
import { GoesAndStays } from "@/components/ui/Confirm";
import { SheetPage } from "@/components/ui/SheetPage";
import { CANCEL_COPY, IN_COPY, MANAGE_COPY, planSays, type PlanView } from "@/lib/plan-view";
import { useNativeApp } from "@/lib/use-native";
import { usePlanActs, type OnPlan, type PlanActs } from "./plan-acts";
import { PlanBody, askCancel, mends } from "./PlanBody";
import { Away, HisKey } from "./PremiumSheet";

/**
 * Your plan, opened from You: what Settings, Plan has on a page of its own, on a sheet
 * (components/premium/PlanBody.tsx). "Cancel Premium?" is another page of the same sheet,
 * and so is what it came to, because the sheet only ever says what the plan now is.
 */
export function ManageSheet({ view, today, onClose, onPlan }: { view: PlanView; today: Date; onClose: () => void; onPlan: OnPlan }) {
  const native = useNativeApp();
  const acts = usePlanActs(onPlan);
  return <PlanSheet {...{ view, today, native, acts, onClose }} />;
}

/** The same, handed its facts, so every state of it is drawn and held without a browser (lib/premium-words.test.ts). */
export function PlanSheet({ view, today, native, acts, onClose, asks = false }: { view: PlanView; today: Date; native: boolean; acts: PlanActs; onClose: () => void; asks?: boolean }) {
  const [asking, setAsking] = useState(asks);
  const [cancelling, setCancelling] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);
  const frame = { label: MANAGE_COPY.row, onClose, onLeave: acts.leave };
  const says = planSays(view, today, native);

  if (asking) {
    const ask = askCancel(view, today, native, acts);
    const yes = async () => {
      setCancelling(true);
      setWrong(null);
      const why = await acts.cancel();
      setCancelling(false);
      if (why === null) setAsking(false);
      else setWrong(why);
    };
    return (
      <SheetPage
        {...frame}
        id="asking"
        look="plan-cancel"
        cross={false}
        title={CANCEL_COPY.title}
        say={CANCEL_COPY.title}
        foot={
          <>
            <Key tone={ask.tone} data-look="cancel-now" busy={cancelling} onClick={() => void yes()}>{CANCEL_COPY.action}</Key>
            <Key tone="quiet" data-look="cancel-keep" disabled={cancelling} onClick={() => { setWrong(null); setAsking(false); }}>{CANCEL_COPY.keep}</Key>
          </>
        }
      >
        <GoesAndStays goes={ask.goes} stays={ask.stays} />
        {wrong ? <p role="alert" data-look="plan-error" className="mt-4 text-row text-pretty text-bad-ink">{wrong}</p> : null}
      </SheetPage>
    );
  }

  const it = mends(view, says.stands, native, acts);
  /* a plan that is over, or one the app cannot mend, has nothing to press but the way out */
  const over = says.stands === "ended" || (says.stands === "declined" && !it);
  return (
    <SheetPage {...frame} id={`plan-${says.stands}`} look="plan-sheet" title={says.title} say={`${says.title}. ${says.line}`} foot={over ? <Away tone="go" look="plan-done" onClose={onClose}>{IN_COPY.done}</Away> : undefined}>
      <PlanBody view={view} says={says} today={today} native={native} acts={acts} onCancel={() => setAsking(true)}>
        {it ? <HisKey pose={it.pose} room={320} tall={240}>{it.key}</HisKey> : null}
      </PlanBody>
    </SheetPage>
  );
}
