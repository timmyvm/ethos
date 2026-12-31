"use client";

import { useCallback, useEffect, useState } from "react";
import { Segmented } from "@/components/ui/Segmented";
import {
  askedFor,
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
 *
 * The last of the three is the recording it was asked to open at, which the address says once:
 * after that it is the Log's own again, and coming back from a recording is as ever.
 */
export function useLogView(warm: boolean): [LogView, (view: LogView) => void, string | null] {
  const [view, setView] = useState<LogView>(() =>
    warm ? readLogView(window.location.search, storedLogView()) : "daily"
  );
  const [at, setAt] = useState<string | null>(() => (warm ? askedFor(window.location.search) : null));
  useEffect(() => {
    const search = window.location.search;
    const next = readLogView(search, storedLogView());
    // A link that named a side (from Games) is a choice too.
    if (new URLSearchParams(search).has("view")) storeLogView(next);
    setView(next);
    if (!askedFor(search)) return;
    setAt(askedFor(search));
    address(next);
  }, []);
  const choose = useCallback((next: LogView) => {
    setView(next);
    storeLogView(next);
    address(next);
  }, []);
  return [view, choose, at];
}

/** The address of a side, in place of the one that is there. */
function address(view: LogView) {
  try {
    const { pathname, search, hash } = window.location;
    window.history.replaceState(window.history.state, "", `${pathname}${logViewSearch(search, view)}${hash}`);
  } catch {}
}

/** The Log's two sides: Daily, and Games (every game they have played, components/log/GamesList.tsx). It follows the title in the page, and is drawn as two small keys at the other end of the title's row (app/look/log.css). */
export function LogSwitch({ view, onChange }: { view: LogView; onChange: (view: LogView) => void }) {
  return (
    <Segmented
      label="Log"
      className="log-halves"
      value={view}
      onChange={onChange}
      options={[
        { value: "daily", label: "Daily" },
        { value: "games", label: "Games" },
      ]}
    />
  );
}
