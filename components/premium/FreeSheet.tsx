"use client";

import { useLayoutEffect, useState } from "react";
import { Key } from "@/components/press/Key";
import { SheetPage } from "@/components/ui/SheetPage";
import { LESSONS } from "@/content/lessons";
import { FREE_DAYS, SEE_PREMIUM } from "@/lib/allowance-copy";
import { carriesStore, premiumOffered } from "@/lib/app-money";
import { forgetProfile } from "@/lib/held";
import { DAILY_GRANT } from "@/lib/metering";
import { restorePlan } from "@/lib/native-store";
import { restoreSays } from "@/lib/paywall-v2-copy";
import { PLAN_PAGE } from "@/lib/plan-view";
import { useOnSale } from "@/lib/use-on-sale";
import { Restore } from "./Restore";

/** What the free plan gives, from the numbers the app keeps, a fact to a line where the phone has the width for it. */
export const FREE_PLAN = [
  `${DAILY_GRANT} scores a day, and stars after that.`,
  `The last ${FREE_DAYS} days of your Log, and day\u00a01.`,
  `All ${LESSONS.length} lessons, and games every day.`,
] as const;

/**
 * Settings, Plan for somebody who is on none: what they have, in one breath, and nothing
 * about what they have not. Where nothing is for sale that is all of it, and no word on it
 * is about Premium. Where something is, its key opens that sheet in this one's place, and in
 * the app, on a build that carries the App Store's purchase (lib/app-money.ts `carriesStore`),
 * Restore purchases stands over it, because App Review looks for it here and so does somebody
 * on a new phone: it asks Apple, sends what Apple holds to the server, and says what came of
 * it under its own name (design.md A10; between two guest accounts the plan moves to this
 * one, C15).
 */
export function FreeSheet({ onClose, onSell, onIn }: { onClose: () => void; /** open what is for sale */ onSell: () => void; /** Restore found it: Premium is on */ onIn: () => void }) {
  const onSale = useOnSale();
  const [store, setStore] = useState(false);
  useLayoutEffect(() => setStore(carriesStore() && premiumOffered(true)), []);
  const [restoring, setRestoring] = useState(false);
  /** What the last Restore came to. */
  const [restored, setRestored] = useState<string | null>(null);
  async function restore() {
    if (restoring) return;
    setRestoring(true);
    setRestored(null);
    const out = await restorePlan();
    setRestoring(false);
    if (out.status === "on") {
      /* what this visit has read of them says that they have none */
      forgetProfile();
      return onIn();
    }
    setRestored(restoreSays(out));
  }
  return (
    <SheetPage id="free" look="free-plan" label={PLAN_PAGE.free} title={PLAN_PAGE.free} onClose={onClose} foot={onSale ? <Key tone="royal" data-look="premium-door" onClick={onSell}>{SEE_PREMIUM}</Key> : undefined}>
      <p data-look="free-gives" className="free-gives">{FREE_PLAN.map((line) => <span key={line}>{line} </span>)}</p>
      {store ? <Restore busy={restoring} off={false} said={restored} onRestore={() => void restore()} /> : null}
    </SheetPage>
  );
}
