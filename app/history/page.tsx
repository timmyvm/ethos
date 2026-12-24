"use client";

import { useState } from "react";
import { DailyLog } from "@/components/log/DailyLog";
import { GamesLog } from "@/components/log/GamesLog";
import { LogSwitch, useLogView } from "@/components/log/LogSwitch";
import { OutboxLandedToast } from "@/components/OutboxRetry";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { againHref } from "@/lib/rep-config";
import { useWarm } from "@/lib/use-warm";

/**
 * The Log: every recording they have made (docs/duo/audit/tabs-pages.md 4.6).
 *
 * Daily is their number, the line of it all, and every recording newest first,
 * each with its own groove. Games is each game, how far up it they have got, and
 * its rounds. The title and the switch stand still whatever is under them.
 */
export default function HistoryPage() {
  const warm = useWarm();
  const [view, setView] = useLogView(warm);
  /** the month the list is at, which the bar says in place of the page's name */
  const [month, setMonth] = useState<string | null>(null);
  return (
    <main className="log-page px-4 pb-[var(--nav-clear)] pt-7">
      <ScreenHeader title="Log" barTitle={month ?? undefined} />
      <LogSwitch view={view} onChange={setView} />
      {view === "games" ? <GamesLog /> : <DailyLog onMonth={setMonth} />}
      {/* a recording that was waiting and has landed says so once, whichever side they are on */}
      <OutboxLandedToast again={againHref} passing />
    </main>
  );
}
