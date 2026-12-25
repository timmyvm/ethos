"use client";

import { useEffect, useMemo, useState } from "react";
import { still } from "@/components/press/still";
import { SheetPage } from "@/components/ui/SheetPage";
import { dropWords, wholeDates, type PlanView } from "@/lib/plan-view";
import { formatAud } from "@/lib/pricing";
import { Away, HisKey } from "./PremiumSheet";
import { Price } from "./Price";

/** Once the sheet has landed and he is on his feet, the price goes down. */
const DROPS_MS = 760;
const DROP_TITLE = "Your price dropped";

/**
 * The month the price goes down, once: what they paid, and the figures turning into what
 * they pay now, with the old one struck through beside it. It is a present, so he is
 * pleased about it, and it is said once. It comes by itself, so it is one sentence and one
 * key, and it stands on the page's own ground: nothing is being sold.
 */
export function PriceDropSheet({ view, today, from, onClose }: {
  view: PlanView;
  today: Date;
  /** The month this device last saw: the price goes from there (usePriceDrop). */
  from: number | null;
  onClose: () => void;
}) {
  /* The words are the moment's: a plan that changes behind the sheet does not rewrite what it is about. */
  const words = useMemo(() => dropWords(view, today, from), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [fell, setFell] = useState(still);
  useEffect(() => {
    if (fell) return;
    const id = window.setTimeout(() => setFell(true), DROPS_MS);
    return () => window.clearTimeout(id);
  }, [fell]);
  return (
    <SheetPage id="drop" look="price-drop" label={DROP_TITLE} title={DROP_TITLE} onClose={onClose} foot={<HisKey pose="pleased" room={370} tall={240}><Away tone="go" look="drop-nice" onClose={onClose}>Nice</Away></HisKey>}>
      <p role="status" className="sr-only">{fell ? `It was ${formatAud(words.fromCents)}. Now it’s ${formatAud(words.toCents)}.` : ""}</p>
      <p aria-hidden="true" className="dropped" data-fell={fell ? "" : undefined}>
        {/* the first is what it will be, unseen: it holds the place, so what it was can be the wider of the two and nothing moves when it goes */}
        <span className="dropped-now"><Price cents={words.toCents} size="xl" /><Price cents={fell ? words.toCents : words.fromCents} size="xl" roll /></span>
        <s>{formatAud(words.fromCents)}</s>
      </p>
      <p className="mt-2 text-body text-pretty text-ink-2">{wholeDates(`${words.when} ${words.next}`)}</p>
    </SheetPage>
  );
}
