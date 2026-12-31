"use client";

import { useState } from "react";
import { LogSides } from "@/components/log/LogSides";
import { LogSwitch, useLogView } from "@/components/log/LogSwitch";
import { OutboxLandedToast } from "@/components/OutboxRetry";
import { JustDeleted } from "@/components/result/JustDeleted";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { againHref } from "@/lib/rep-href";
import { useWarm } from "@/lib/use-warm";

/**
 * The Log: every recording they have made (docs/duo/audit/tabs-pages.md 4.6).
 *
 * Daily is their score and the line of it all in its booth, a few numbers held under
 * that, and a month of days, each practised day a key that opens its recordings. Games
 * is every game they have played and how it went. The title and the switch are one row
 * (app/look/log.css), and stand still whatever is under them.
 */
export default function HistoryPage() {
  const warm = useWarm();
  const [view, setView, at] = useLogView(warm);
  /** the month the list is at, which the bar says in place of the page's name */
  const [month, setMonth] = useState<string | null>(null);
  return (
    <main className="log-page px-4 pb-[var(--nav-clear)] pt-7">
      <ScreenHeader title="Log" barTitle={month ?? undefined} />
      <LogSwitch view={view} onChange={setView} />
      <LogSides view={view} at={at} onMonth={setMonth} />
      {/* a recording that was waiting and has landed says so once, whichever side they are on */}
      <OutboxLandedToast again={againHref} passing />
      {/* and one that was deleted from its own page is missing from here, so it is offered back here */}
      <JustDeleted />
    </main>
  );
}
