"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Paywall, PriceDropSheet } from "@/components/LazyPaywall";
import type { PaywallAsk } from "@/components/Paywall";
import { Chevron } from "@/components/press/icons";
import { ManageSheet } from "@/components/premium/ManageSheet";
import { YoureIn } from "@/components/premium/YoureIn";
import { LinkRow } from "@/components/settings/Rows";
import { ErrorLine } from "@/components/ui/ErrorState";
import { OnItsWay } from "@/components/ui/OnItsWay";
import { Skeleton } from "@/components/ui/Skeleton";
import { problemMailto } from "@/content/settings-help";
import { SEE_PREMIUM } from "@/lib/allowance-copy";
import { moneyLetter } from "@/lib/paywall-v2-copy";
import { readPlanHint } from "@/lib/plan-hint";
import { CODE_EXPLORE, CODE_LINE, MANAGE_COPY, NEWS_COPY, hasPlan, planPresses, planRow, wholeDates } from "@/lib/plan-view";
import { markCheckoutSeen } from "@/lib/price-drop";
import { useAccount } from "@/lib/use-account";
import { useNativeApp } from "@/lib/use-native";
import { useOnSale } from "@/lib/use-on-sale";
import { usePaywallReturn } from "@/lib/use-paywall-return";
import { usePlan, usePriceDrop, useStripeReturn, useStripeReturns, type Plan, type ProfileRead } from "@/lib/use-plan";
import { useWarm } from "@/lib/use-warm";

/**
 * Everything about the plan on You (app/you/page.tsx), so the page itself says nothing
 * about money but where these stand:
 *
 *   const money = useYourPlan({ profile, failed, clear, setPremium, again });
 *   <PlanNews money={money} />       the first thing on the page: a payment on its way, or nothing
 *   <PlanRow money={money} at="top" />  …  <PlanRow money={money} at="foot" />   its row, first where it needs them
 *   <PlanSheets money={money} />     your plan, the price that dropped, “You’re in”, and what is for sale
 */

/** How often a payment that has not shown yet is looked for, and after how long it is taking longer than it should. */
const LOOK_MS = 4000;
const LONG_MS = 120_000;

type Up = { is: "plan" } | { is: "in" } | { is: "sell"; ask: PaywallAsk } | null;

export interface Money {
  plan: Plan;
  /** Something is for sale here (lib/app-money.ts `onSaleHere`). */
  onSale: boolean;
  /** Nothing of this is up over the page. */
  clear: boolean;
  /** Open what is for sale. Nothing happens where nothing is. */
  ask: (ask: PaywallAsk) => void;
  /** A payment that is on its way: since when, and whether that is too long. */
  news: { since: Date; slow: boolean } | null;
  up: Up;
  open: (up: Up) => void;
  drop: ReturnType<typeof usePriceDrop>;
  /** The page has said that nothing loaded, so the row does not say it again. */
  failed: boolean;
  again: () => void;
  setPremium: (on: boolean) => void;
  /** Premium came on, on a sheet that is still up: the page is right before the sheet goes. */
  nowOn: () => void;
}

export function useYourPlan({ profile, failed, clear, setPremium, again }: {
  /** The profile as the page has read it. */
  profile: ProfileRead;
  /** The page has said already that nothing loaded. */
  failed: boolean;
  /** Nothing of the page's own is up over it. */
  clear: boolean;
  /** A payment, or its end, moved the account's Premium. */
  setPremium: (on: boolean) => void;
  /** Read the profile again. */
  again: () => unknown;
}): Money {
  const onSale = useOnSale();
  const plan = usePlan(profile);
  const from = useStripeReturn();
  const { arrival } = useStripeReturns(from, plan, setPremium);
  const [up, open] = useState<Up>(null);
  const ask = useCallback((what: PaywallAsk) => open({ is: "sell", ask: what }), []);
  /* back from making an account for a plan, or from Checkout's back arrow: the sheet opens again where it was */
  usePaywallReturn(() => ask({ reason: "Premium" }));

  /* Back from paying. One sync is asked of Stripe (lib/use-plan.ts); after that their own row is read until it is there, because that costs nobody anything and it is the longest minute in the app. */
  const [since, setSince] = useState<Date | null>(null);
  const [slow, setSlow] = useState(false);
  const paid = from === "checkout";
  const on = plan.view.live && plan.view.month === 1 && hasPlan(plan.view);
  const waiting = paid && !on && (arrival === "switching" || arrival === "slow");
  useEffect(() => { if (paid) setSince((s) => s ?? new Date()); }, [paid]);
  const { reread } = plan;
  const looking = waiting || (paid && plan.view.kind === "incomplete");
  useEffect(() => {
    if (!looking) return;
    const look = window.setInterval(() => void reread(), LOOK_MS);
    const long = window.setTimeout(() => setSlow(true), LONG_MS);
    return () => { window.clearInterval(look); window.clearTimeout(long); };
  }, [looking, reread]);
  const told = useRef(false);
  useEffect(() => {
    if (!paid || !on || told.current) return;
    told.current = true;
    markCheckoutSeen();
    setPremium(true);
    open({ is: "in" });
  }, [paid, on, setPremium]);

  /* what comes up by itself waits until nothing else is up, and never comes over the news of a payment */
  const drop = usePriceDrop(plan.view, clear && up === null && from !== undefined && !paid);
  const { retry } = plan;
  return {
    plan, onSale, ask, up, open, drop, failed, setPremium,
    clear: up === null && !drop.open,
    news: waiting && since ? { since, slow } : null,
    again: () => { retry(); if (profile === "failed") void again(); },
    nowOn: () => { setPremium(true); void again(); void reread(); },
  };
}

/** The first thing under their name for as long as somebody has paid and it has not shown: what is happening to it, and after two minutes somebody to write to, with when it was and whose it is in the letter already. */
export function PlanNews({ money }: { money: Money }) {
  const { account } = useAccount();
  const { news } = money;
  if (!news) return null;
  const letter = `${moneyLetter("slow", news.since)}${account?.kind === "account" && account.email ? `, on ${account.email}` : ""}`;
  return (
    <OnItsWay
      look="plan-news"
      className="mb-4"
      title={NEWS_COPY.title}
      line={news.slow ? <>{NEWS_COPY.slow} <a className="text-link" href={problemMailto(letter)}>{NEWS_COPY.write}</a></> : NEWS_COPY.soon}
      right={news.slow ? undefined : "dots"}
    />
  );
}

/** The plan's row. It stands first in its group where a card was declined or the bank is still looking, and last otherwise; asked for in both places, it draws in one. */
export function PlanRow({ money, at }: { money: Money; at: "top" | "foot" }) {
  const native = useNativeApp();
  /* what this phone last knew holds the row's place from the first frame, in the picture of the tab a thumb pulls in as well (components/TabPictures.tsx) */
  const warm = useWarm();
  const [hint, setHint] = useState(() => warm && readPlanHint());
  useEffect(() => setHint(readPlanHint()), []);
  const { plan, onSale, news } = money;
  const { view, today } = plan;
  const known = !!today && view.kind !== "unknown";
  if ((known && planPresses(view)) !== (at === "top")) return null;
  /* The box at the top is saying it, and the way to the plans would be selling one to somebody who has just paid. */
  if (news) return null;
  if (plan.failed) return money.failed ? null : <ErrorLine className="py-4" onRetry={money.again}>Your plan didn’t load.</ErrorLine>;
  if (!known) return hint ? <LinkRow href="/settings/plan" label={MANAGE_COPY.row} note={<Skeleton className="h-3 w-40" />} /> : onSale ? <LinkRow href="/settings/plan" label="Plan" value={null} /> : null;
  const row = planRow(view, today, native);
  if (row) return <Row look="plan-row" label={MANAGE_COPY.row} note={<span className={row.wrong ? "text-bad-ink" : undefined}>{wholeDates(row.line)}</span>} onOpen={() => money.open({ is: "plan" })} />;
  if (view.kind === "code") return <Row look="premium-explore" label={CODE_LINE} value={CODE_EXPLORE} onOpen={() => money.open({ is: "in" })} />;
  return onSale ? <Row look="premium-door" label="Plan" value={SEE_PREMIUM} onOpen={() => money.ask({ reason: "Premium" })} /> : null;
}

/** What the plan puts up over the page, one at a time. */
export function PlanSheets({ money }: { money: Money }) {
  const router = useRouter();
  const { plan, up, open, drop, setPremium } = money;
  const shut = () => open(null);
  if (up?.is === "in") return <YoureIn go={GAMES} onClose={shut} onDone={shut} onGo={(href) => { shut(); router.push(href); }} />;
  if (up?.is === "sell") return <Paywall {...up.ask} onIn={money.nowOn} onUnlocked={shut} onClose={shut} />;
  if (up?.is === "plan" && plan.today) return <ManageSheet view={plan.view} today={plan.today} onClose={shut} onPlan={(row, premium) => { plan.adopt(row, premium); setPremium(premium); }} />;
  if (drop.open && plan.today) return <PriceDropSheet view={plan.view} today={plan.today} from={drop.from} onClose={drop.close} />;
  return null;
}
/** What somebody who has it, and came for nothing in particular, can go and do with it. */
const GAMES = { label: "Go to Games", href: "/games" };

/** A row that opens a sheet about the plan. */
const Row = ({ look, label, value, note, onOpen }: { look: string; label: string; value?: string; note?: ReactNode; onOpen: () => void }) => (
  <button type="button" data-look={look} aria-haspopup="dialog" onClick={onOpen} className="go-row">
    <span className="go-words"><span>{label}</span>{value ? <span className="aside you-paid">{value}</span> : null}{note ? <small>{note}</small> : null}</span>
    <Chevron className="flex-none" />
  </button>
);
