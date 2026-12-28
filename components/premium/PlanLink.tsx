"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Paywall } from "@/components/LazyPaywall";
import { Coming } from "@/components/press/Coming";
import { Chevron } from "@/components/press/icons";
import { Skeleton } from "@/components/ui/Skeleton";
import { onFree, planPresses, planRow, wholeDates } from "@/lib/plan-view";
import { useNativeApp } from "@/lib/use-native";
import type { Plan } from "@/lib/use-plan";
import { FreeSheet } from "./FreeSheet";
import { YoureIn } from "./YoureIn";

const PLAN_PAGE_HREF = "/settings/plan";

/**
 * The row "Plan" on the front page of Settings. It says Premium or Free at its right end;
 * and where a card was declined or a payment is still with the bank it stands first in its
 * group and says that under its name, a declined one in red. A plan has a page, and it goes
 * there. The free one is three facts, so it opens a sheet (FreeSheet.tsx).
 *
 * The page asks for it in both places, and each draws nothing where it is the other's turn:
 *
 *   <PlanLink plan={plan} at="top" />  …  <PlanLink plan={plan} at="foot" />
 */
export function PlanLink({ plan, at }: { plan: Plan; at: "top" | "foot" }) {
  const native = useNativeApp();
  const { view, settled, today } = plan;
  /** Its sheet is up. Bought on it, or let through by a parent while it waited, there is a plan before anybody has read "You’re in", and the row that held the sheet went with the sheet in it. */
  const [open, setOpen] = useState(false);
  const first = !!today && planPresses(view);
  const known = !!today && view.kind !== "unknown";
  const free = known && onFree(view, settled);
  if (!open && first !== (at === "top")) return null;
  if (free || open) return <FreeRow says={free ? "Free" : "Premium"} onUp={setOpen} />;
  const row = today ? planRow(view, today, native) : null;
  /* set to end on a card that was declined, it is still on until then */
  const has = known && (settled.kind === "settling" || view.kind === "code" || view.kind === "ending" || (!!row && !row.wrong));
  return (
    <Link href={PLAN_PAGE_HREF} className="go-row" data-look="settings-plan">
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

/**
 * Free, and what that is. From here to what is for sale, where anything is, is one sheet
 * that says the next thing. Once Premium is on, bought or restored, they have a plan, and it
 * is on its page.
 */
function FreeRow({ says, onUp }: { says: string; onUp: (up: boolean) => void }) {
  const router = useRouter();
  const [up, setUp] = useState<"free" | "sell" | "in" | null>(null);
  /* /settings/plan sends somebody here who has no plan to see there (app/settings/plan/page.tsx) */
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("plan")) return;
    url.searchParams.delete("plan");
    try {
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // A browser that refuses the rewrite still opens the sheet.
    }
    setUp("free");
  }, []);
  useEffect(() => { onUp(up !== null); }, [up, onUp]);
  const shut = () => setUp(null);
  const theirs = () => router.push(PLAN_PAGE_HREF);
  return (
    <>
      <button type="button" aria-haspopup="dialog" className="go-row" data-look="settings-plan" onClick={() => setUp("free")}>
        <span className="go-words"><span>Plan</span><span className="aside">{says}</span></span>
        <Chevron className="flex-none" />
      </button>
      {up === "free" ? <FreeSheet onClose={shut} onSell={() => setUp("sell")} onIn={() => setUp("in")} /> : null}
      {up === "sell" ? <Paywall reason="Plan" returnTo={PLAN_PAGE_HREF} onUnlocked={theirs} onClose={shut} /> : null}
      {up === "in" ? <YoureIn onClose={theirs} onDone={theirs} /> : null}
    </>
  );
}
