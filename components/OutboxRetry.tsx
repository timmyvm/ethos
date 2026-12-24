"use client";

import { useEffect, useRef, useState } from "react";
import { KeyLink } from "@/components/press/Key";
import { UNDO_MS } from "@/components/ui/Toast";
import { DURATION } from "@/lib/motion";
import { comingOfAge, flushOutbox as flush } from "@/lib/outbox-flush";
import { DROPPED_EVENT, LANDED_EVENT, giveBackLandings, landedLine, outboxAll, takeLandings, type Landing } from "@/lib/rep-outbox";

/**
 * Mounts the quiet half of the outbox (lib/outbox-flush.ts): on app load
 * and on every return to the network, re-send any recording the server
 * never confirmed.
 */

/** One tab flushes at a time; the others simply skip their turn. */
function flushLocked(): void {
  const locks = (
    navigator as Navigator & {
      locks?: {
        request: (
          name: string,
          opts: { ifAvailable: boolean },
          cb: (lock: unknown) => Promise<void>
        ) => Promise<void>;
      };
    }
  ).locks;
  if (locks) {
    void locks
      .request("ethos-outbox-flush", { ifAvailable: true }, async (lock) => {
        if (lock) await flush();
      })
      .catch(() => {});
  } else {
    void flush().catch(() => {});
  }
}

export function OutboxRetry() {
  useEffect(() => {
    /*
     * A flush now, and another when each take it skipped for being under
     * 20 s old comes of age (lib/outbox-flush.ts `comingOfAge`): offline
     * at Stop and back online 10 s later, the take still sends itself,
     * as its row on Today says it will.
     */
    const later = new Set<ReturnType<typeof setTimeout>>();
    let gone = false;
    const run = () => {
      flushLocked();
      void outboxAll()
        .then((takes) => {
          if (gone) return;
          for (const wait of new Set(comingOfAge(takes, Date.now()))) {
            const t = setTimeout(() => {
              later.delete(t);
              flushLocked();
            }, wait);
            later.add(t);
          }
        })
        .catch(() => {});
    };
    // Let the page settle first; an unsent recording has already waited
    // hours, three more seconds cost nothing.
    const t = setTimeout(run, 3_000);
    window.addEventListener("online", run);
    return () => {
      gone = true;
      clearTimeout(t);
      for (const l of later) clearTimeout(l);
      window.removeEventListener("online", run);
    };
  }, []);
  return null;
}

interface Strip {
  line: string;
  /** what can be done about it, and where that is */
  key: string;
  href: string;
  /** it is not coming back */
  lost: boolean;
  of: Landing[];
}
/** What has happened since they last looked, a loss first and each on its own; those that landed are one line however many. `again` is the recorder, on what one was about. */
export function stripsOf(fresh: Landing[], again: (lessonId: string | null) => string): Strip[] {
  const landed = fresh.filter((l) => !l.dropped);
  const strips = [
    ...fresh.filter((l) => l.dropped).map((l) => ({ line: landedLine([l]), key: "Record it again", href: again(l.lessonId ?? null), lost: true, of: [l] })),
    { line: landedLine(landed), key: landed.length > 1 ? "See them" : "See it", href: landed.length === 1 && landed[0].repId ? `/rep/${landed[0].repId}` : "/history", lost: false, of: landed },
  ];
  return strips.filter((s): s is Strip => s.line !== null);
}

/**
 * The line a held recording earns when it lands (the premium-states plan, S4): "Your
 * 0:34 recording scored 665.", with the key that opens it. It is the score they waited
 * for, so it does not go by itself: it stands on Today until it is pressed or they leave,
 * whether it landed while the screen was up or before it opened.
 *
 * One the server would never take is said there too, so nothing the wait called saved
 * goes without a word, and its key opens the recorder on what it was about.
 *
 * `passing` is the Log, where the recording itself has just come in at the top of the
 * list: there the strip only says so on its way by, and what was lost still stands.
 */
export function OutboxLandedToast({ again, passing = false }: { again: (lessonId: string | null) => string; passing?: boolean }) {
  const [landed, setLanded] = useState<Landing[]>([]);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const say = () => {
      const more = takeLandings();
      if (more.length) setLanded((was) => [...was, ...more]);
    };
    say();
    window.addEventListener(LANDED_EVENT, say);
    window.addEventListener(DROPPED_EVENT, say);
    return () => {
      window.removeEventListener(LANDED_EVENT, say);
      window.removeEventListener(DROPPED_EVENT, say);
    };
  }, []);
  const [now] = stripsOf(landed, again);
  const goes = passing && !!now && !now.lost;
  useEffect(() => {
    if (!goes) return;
    const out = window.setTimeout(() => setLeaving(true), UNDO_MS);
    const gone = window.setTimeout(() => { setLeaving(false); setLanded([]); }, UNDO_MS + DURATION.base);
    return () => { window.clearTimeout(out); window.clearTimeout(gone); };
  }, [goes, landed]);
  /* its key takes them away from here: what is behind it is said when they are back */
  const behind = useRef<Landing[]>([]);
  useEffect(() => { behind.current = now ? landed.filter((l) => !now.of.includes(l)) : []; });
  useEffect(() => () => giveBackLandings(behind.current), []);
  if (!now) return null;
  return (
    <div className="toast-dock">
      <div key={now.line} role="status" data-outbox-landed={now.lost ? "lost" : ""} className="toast" data-leaving={leaving || undefined}>
        <span className="toast-text">{now.line}</span>
        <KeyLink tone="plain" size="s" href={now.href}>{now.key}</KeyLink>
      </div>
    </div>
  );
}
