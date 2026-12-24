"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Chevron } from "@/components/press/icons";
import { Key } from "@/components/press/Key";
import { still } from "@/components/press/still";
import { useOverlayClose } from "@/components/ui/Overlay";
import { SheetPage } from "@/components/ui/SheetPage";
import { webGives } from "@/lib/paywall-gives";
import { APP_PAYWALL_COPY, CHECKOUT_COPY, MANAGE_COPY, PAYWALL_COPY, dropWords, pictureLabel, stepLabels, wholeDates, type PlanView } from "@/lib/plan-view";
import { videoOffered } from "@/lib/pose-client";
import { formatAud } from "@/lib/pricing";
import { PlanFace } from "./PlanCard";
import { PremiumSheet } from "./PremiumSheet";
import { Price } from "./Price";
import { PriceLine } from "./PriceLine";
import { WinKey, WinStage, useWin } from "./Win";

/**
 * Back from paying on the web, on You: "You're in", once, on the sheet they left
 * from, and the plan in its place on the page under it, which opens it in Settings.
 */
export function CheckoutReturn({ view, today }: { view: PlanView; today: Date }) {
  const [up, setUp] = useState(true);
  const [gives] = useState(() => webGives(videoOffered(false)));
  const win = useWin(up, gives.length);
  return (
    <>
      <Link href="/settings/plan" data-look="checkout-return" className="go-row plan-row">
        <PlanFace view={view} today={today} />
        <Chevron className="mt-1 flex-none" />
      </Link>
      {up ? (
        <PremiumSheet id="in" look="paywall-youre-in" cross={false} title={<span className="win-title">{PAYWALL_COPY.unlockedTitle}</span>} onClose={() => setUp(false)} foot={<WinKey over={win.over} onDone={() => setUp(false)}>{APP_PAYWALL_COPY.done}</WinKey>}>
          <p className="text-body text-ink-2">{CHECKOUT_COPY.on}</p>
          <WinStage rows={gives} shown={win.shown} />
        </PremiumSheet>
      ) : null}
    </>
  );
}

/** Once the sheet has landed and the bars have stood up, the price goes down. */
const DROPS_MS = 1050;
const DROP_TITLE = "Your price dropped";

/**
 * The month the price goes down, once: last month's price, then this month's, the
 * digits turning as the line moves on a month. It comes by itself, so it is one
 * sentence and one key, and it stands on the page's own ground: nothing is being sold.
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
  const [names] = useState(() => stepLabels(view.calendar));
  const [fell, setFell] = useState(still);
  useEffect(() => {
    if (fell) return;
    const id = window.setTimeout(() => setFell(true), DROPS_MS);
    return () => window.clearTimeout(id);
  }, [fell]);
  return (
    <SheetPage id="drop" look="price-drop" label={DROP_TITLE} title={DROP_TITLE} onClose={onClose} foot={<DoneKey onClose={onClose} />}>
      <p role="status" className="sr-only">{fell ? `Month ${Math.max(1, view.month)} is ${formatAud(words.toCents)}.` : ""}</p>
      <p className="text-body text-ink-2">{wholeDates(`${words.when} ${words.next}`)}</p>
      <p aria-hidden="true" className="mt-5"><Price cents={fell ? words.toCents : words.fromCents} size="xl" roll /></p>
      <PriceLine size="l" at={fell ? words.line.to : words.line.from} names={names} bleed={16} late={320} label={pictureLabel(view, today)} className="mt-5 mb-1" />
    </SheetPage>
  );
}

function DoneKey({ onClose }: { onClose: () => void }) {
  const close = useOverlayClose(onClose);
  return <Key onClick={close}>{MANAGE_COPY.done}</Key>;
}
