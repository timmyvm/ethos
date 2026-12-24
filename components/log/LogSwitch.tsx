"use client";

import { useCallback, useEffect, useState } from "react";
import { Segmented } from "@/components/ui/Segmented";
import {
  logViewSearch,
  readLogView,
  storedLogView,
  storeLogView,
  type LogView,
} from "@/lib/log-view";

/**
 * Which side of the Log shows: the address's `?view=`, then what this phone
 * last chose, then Daily (lib/log-view.ts). Read during the first render only on
 * a warm mount (`warm`, lib/use-warm.ts), whose page the server never drew; a
 * page the server drew wakes up on Daily, as the server had it, and turns to the
 * remembered side on mount, before any number has landed.
 *
 * Choosing a side keeps it on this phone and writes it into the address in place
 * (no new history entry), so a recording opened from it comes back to it, and a
 * reload keeps it.
 */
export function useLogView(warm: boolean): [LogView, (view: LogView) => void] {
  const [view, setView] = useState<LogView>(() =>
    warm ? readLogView(window.location.search, storedLogView()) : "daily"
  );
  useEffect(() => {
    const search = window.location.search;
    const next = readLogView(search, storedLogView());
    // A link that named a side (from Games) is a choice too.
    if (new URLSearchParams(search).has("view")) storeLogView(next);
    setView(next);
  }, []);
  const choose = useCallback((next: LogView) => {
    setView(next);
    storeLogView(next);
    try {
      const { pathname, search, hash } = window.location;
      window.history.replaceState(window.history.state, "", `${pathname}${logViewSearch(search, next)}${hash}`);
    } catch {}
  }, []);
  return [view, choose];
}

/** The switch under the Log's title, in Timothy's words: Daily, and Games (the games and the week's boss, components/log/GamesLog.tsx). */
export function LogSwitch({ view, onChange }: { view: LogView; onChange: (view: LogView) => void }) {
  return (
    <Segmented
      label="Log"
      className="mt-2"
      value={view}
      onChange={onChange}
      options={[
        { value: "daily", label: "Daily" },
        { value: "games", label: "Games" },
      ]}
    />
  );
}
