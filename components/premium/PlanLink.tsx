"use client";

import Link from "next/link";
import { Coming } from "@/components/press/Coming";
import { Chevron } from "@/components/press/icons";
import { Skeleton } from "@/components/ui/Skeleton";
import { planPresses, planRow, wholeDates } from "@/lib/plan-view";
import { useNativeApp } from "@/lib/use-native";
import type { Plan } from "@/lib/use-plan";

/**
 * The row "Plan" on the front page of Settings, which goes to the plan. It says Premium
 * or Free at its right end; and where a card was declined or a payment is still with the
 * bank it stands first in its group and says that under its name, a declined one in red.
 * The page asks for it in both places, and each draws nothing where it is the other's
 * turn:
 *
 *   <PlanLink plan={plan} at="top" />  …  <PlanLink plan={plan} at="foot" />
 */
export function PlanLink({ plan, at }: { plan: Plan; at: "top" | "foot" }) {
  const native = useNativeApp();
  const { view, settled, today } = plan;
  const first = !!today && planPresses(view);
  if (first !== (at === "top")) return null;
  const row = today ? planRow(view, today, native) : null;
  const known = !!today && view.kind !== "unknown";
  /* set to end on a card that was declined, it is still on until then */
  const has = known && (settled.kind === "settling" || view.kind === "code" || view.kind === "ending" || (!!row && !row.wrong));
  return (
    <Link href="/settings/plan" className="go-row" data-look="settings-plan">
      <span className="go-words">
        <span>Plan</span>
        {first ? null : <span className="aside">{plan.failed ? "Didn’t load" : known ? (has ? "Premium" : "Free") : <Skeleton className="h-3.5 w-14" />}</span>}
        {row && (first || row.wrong) ? <small className={row.wrong ? "text-bad-ink!" : undefined}>{wholeDates(row.line)}</small> : null}
      </span>
      <Chevron className="flex-none" />
      <Coming />
    </Link>
  );
}
