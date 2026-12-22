"use client";

import { Fragment, useEffect, useState } from "react";
import { IconMic } from "@/components/Icon";
import { UNDO_MS } from "@/components/ui/Toast";
import { DURATION } from "@/lib/motion";
import { comingOfAge, flushOutbox as flush } from "@/lib/outbox-flush";
import { DROPPED_EVENT, LANDED_EVENT, landedLine, outboxAll, takeLandings } from "@/lib/rep-outbox";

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

/**
 * The line a held take's landing earns (the premium-states plan, S4):
 * "Your 0:34 recording scored 665. It's in your Log." Shown once, on
 * Today or the Log, as the undo toast floats (components/ui/Toast.tsx,
 * AiConsentKeptToast's recipe: one capsule over the tab bar, the mic
 * marking it a note about the take, a status that takes no focus, gone
 * by itself), whether it landed while the screen was up or before it
 * opened (lib/rep-outbox.ts `takeLandings`, said once). A take the
 * server would never take is said the same way, so nothing the wait
 * called saved leaves the screen without a word.
 */
export function OutboxLandedToast() {
  const [line, setLine] = useState<string | null>(null);
  const [shown, setShown] = useState(0);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const say = () => {
      const next = landedLine(takeLandings());
      if (!next) return;
      setLine(next);
      setLeaving(false);
      setShown((n) => n + 1);
    };
    say();
    window.addEventListener(LANDED_EVENT, say);
    window.addEventListener(DROPPED_EVENT, say);
    return () => {
      window.removeEventListener(LANDED_EVENT, say);
      window.removeEventListener(DROPPED_EVENT, say);
    };
  }, []);
  useEffect(() => {
    if (shown === 0) return;
    const go = window.setTimeout(() => setLeaving(true), UNDO_MS);
    const gone = window.setTimeout(() => setLine(null), UNDO_MS + DURATION.base);
    return () => {
      window.clearTimeout(go);
      window.clearTimeout(gone);
    };
  }, [shown]);
  if (!line) return null;
  return (
    <div className="toast-dock">
      {/* Its padding and its wrap are set here: `.toast` (unlayered,
          globals.css) outranks a utility, and its text is cut to one line
          for an Undo beside it; this line has no action, and two lines of
          it at 320 beat an ellipsis through the score. */}
      <div
        key={shown}
        role="status"
        data-outbox-landed
        className="toast"
        style={{ gap: 8, padding: "8px 18px 8px 14px" }}
        data-leaving={leaving || undefined}
      >
        <span aria-hidden className="flex shrink-0 opacity-70">
          <IconMic size={18} />
        </span>
        <span className="toast-text" style={{ whiteSpace: "normal" }}>
          {/* A sentence to a line where two will not fit as one: the score
              stays with "scored" ("Your 0:12 recording scored 665." / "It's
              in your Log."), never broken from it. */}
          {line.split(/(?<=\.) (?=[A-Z])/).map((part, i) => (
            <Fragment key={i}>
              {i > 0 ? " " : null}
              <span className="inline-block">{part}</span>
            </Fragment>
          ))}
        </span>
      </div>
    </div>
  );
}
