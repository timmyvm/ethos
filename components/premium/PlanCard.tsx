"use client";

import type { ReactNode } from "react";
import { Chevron } from "@/components/press/icons";
import { Skeleton } from "@/components/ui/Skeleton";
import { ladderHere } from "@/lib/app-money";
import {
  DECLINED,
  MANAGE_COPY,
  appCardLabel,
  appPlanPeriod,
  appPlanWords,
  appSettingsLine,
  cardWords,
  pictureLabel,
  settingsLine,
  wholeDates,
  type PlanView,
} from "@/lib/plan-view";
import { formatAud } from "@/lib/pricing";
import { useNativeApp } from "@/lib/use-native";
import { PriceLine, TALL } from "./PriceLine";

/**
 * Where somebody's plan stands, in the two places they look for it: on You, and as
 * Settings' "Manage plan". Both are rows, because both open your plan (ManageSheet):
 * flat, edge to edge, dipping under a finger.
 *
 * On You it is a sentence and a picture: this month's price and the next one's, the
 * line with the months already paid, and how far off the lowest price is. A plan that
 * is ending, declined or waiting says that first, and the line shows it.
 *
 * In the iPhone app a plan bought on the web says no price, no month and no line
 * (lib/app-money.ts), and a plan the App Store bills says none anywhere: when it
 * renews or ends, and whose it is.
 */

const Said = ({ title, aside, children }: { title: ReactNode; aside?: ReactNode; children?: ReactNode }) => (
  <span className="block min-w-0 flex-1">
    <span className="flex items-baseline justify-between gap-3">
      <span className="min-w-0 text-row">{title}</span>
      {aside ? <span className="shrink-0 text-caption font-normal text-ink-2">{aside}</span> : null}
    </span>
    {children}
  </span>
);
const strong = (text: string) => <b className="font-semibold text-ink">{text}</b>;

/** What the row says and shows, without the row: the words, the line, and how far there is to go. */
export function PlanFace({ view, today }: { view: PlanView; today: Date }) {
  const native = useNativeApp();
  if (!ladderHere(native) || view.kind === "apple") {
    const w = appPlanWords(view, today);
    return w ? <Said title={wholeDates(w.title)} aside={appPlanPeriod(view)}><small>{wholeDates(w.line)}</small></Said> : null;
  }
  const w = cardWords(view, today);
  if (!w) return null;
  const prices = "title" in w.left ? null : (
    <>{strong(formatAud(w.left.cents))} {w.left.caption.toLowerCase()}{w.right ? <>, {strong(formatAud(w.right.cents))} {wholeDates(w.right.caption).replace(/^\w/, (c) => c.toLowerCase())}</> : null}</>
  );
  return (
    <Said title={"title" in w.left ? wholeDates(w.left.title) : "Premium"} aside={w.month}>
      {prices ? <small>{prices}</small> : null}
      <PriceLine size="s" at={view.kind === "incomplete" ? null : view.step} never={w.ghostAfter} label={pictureLabel(view, today)} className="mt-3" />
      <small className="mt-2.5">{wholeDates(w.foot)}</small>
    </Said>
  );
}

/** You's plan row. Free, from a code and ended draw none: that is the page's to say. */
export function PlanCard({ view, today, onOpen }: { view: PlanView; today: Date; onOpen: () => void }) {
  const native = useNativeApp();
  const app = !ladderHere(native) || view.kind === "apple";
  if (app ? !appPlanWords(view, today) : !cardWords(view, today)) return null;
  const label = app ? appCardLabel(view, today) : `Premium plan. ${view.declined ? `${DECLINED}. ` : ""}${pictureLabel(view, today)} ${MANAGE_COPY.manage}.`;
  return (
    <button type="button" data-look="plan-card" aria-haspopup="dialog" aria-label={label ?? undefined} onClick={onOpen} className="go-row plan-row">
      <PlanFace view={view} today={today} />
      <Chevron className="mt-1 flex-none" />
    </button>
  );
}

/** Its place while the plan is unknown: the same lines at the same height, never the free door and never A$0.00. `status` is a return from paying, said in the last line. */
export function PlanCardSkeleton({ status }: { status?: string }) {
  const native = useNativeApp();
  const ladder = ladderHere(native);
  return (
    <div aria-hidden="true" className="go-row plan-row">
      <Said title={<Skeleton className="my-1 h-4 w-24" />}>
        <small className="flex h-[21px] items-center"><Skeleton className="h-3.5 w-56" /></small>
        {ladder ? <span className="mt-3 block" style={{ height: TALL.s }}><Skeleton className="h-full w-full" /></span> : null}
        {ladder || status ? <small className={`flex min-h-[21px] items-center ${ladder ? "mt-2.5" : "mt-1"}`}>{status ?? <Skeleton className="h-3.5 w-64" />}</small> : null}
      </Said>
    </div>
  );
}

/** Settings' row: "Manage plan", which is what Help calls it, over where the plan stands. `arrive`: how it lands after the read, the whole row where nothing held its place, or only its line over the bones that did. */
export function SettingsPlanRow({ view, today, onOpen, arrive }: { view: PlanView; today: Date; onOpen: () => void; arrive?: "row" | "line" }) {
  const native = useNativeApp();
  const line = ladderHere(native) ? settingsLine(view, today) : appSettingsLine(view, today);
  if (line === null) return null;
  return (
    <button type="button" data-look="manage-plan" aria-haspopup="dialog" onClick={onOpen} className={`go-row ${arrive === "row" ? "rise" : ""}`}>
      <span className="min-w-0 flex-1">{MANAGE_COPY.manage}<small className={arrive === "line" ? "fade-in" : undefined}>{wholeDates(line)}</small></span>
      <Chevron className="flex-none" />
    </button>
  );
}

/** The row's place on a phone that last saw a plan (lib/plan-hint.ts), so what is under it never moves. */
export function SettingsPlanRowSkeleton() {
  return (
    <div aria-hidden="true" data-look="manage-plan-skeleton" className="go-row">
      <span className="min-w-0 flex-1">{MANAGE_COPY.manage}<small className="flex h-[21px] items-center"><Skeleton className="h-3.5 w-48" /></small></span>
      <Chevron className="flex-none" />
    </div>
  );
}
