"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { still } from "@/components/press/still";
import { SupportSheet } from "@/components/SupportSheet";
import { Strip } from "@/components/ui/Strip";
import { resting } from "@/lib/account-gate";
import { settleYes } from "@/lib/ai-consent";
import { newsNow, noNews, onNews, said, sayingOf } from "@/lib/landed";
import { comingOfAge, flushOutbox as flush, keepTrying } from "@/lib/outbox-flush";
import { outboxAll, type Landing } from "@/lib/rep-outbox";
import { watchSignal } from "@/lib/signal-watch";

/**
 * Mounts the quiet half of the outbox (lib/outbox-flush.ts): on app load,
 * on every return to the network, and each time Ethos is looked at again,
 * re-send any recording the server never confirmed.
 */

/** One tab flushes at a time; the others simply skip their turn. */
function flushLocked(again = false): void {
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
        if (lock) await flush(again);
      })
      .catch(() => {});
  } else {
    void flush(again).catch(() => {});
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
    const run = (again = false) => {
      /* a yes to the two services said with no signal, too: it may have been said in Settings, with nothing waiting for it */
      void settleYes().catch(() => {});
      flushLocked(again);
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
    const back = () => run();
    window.addEventListener("online", back);
    /* and somebody tells it so where the phone does not (lib/signal-watch.ts) */
    const unwatch = watchSignal();
    const enough = keepTrying(() => run(true));
    return () => {
      gone = true;
      unwatch();
      enough();
      clearTimeout(t);
      for (const l of later) clearTimeout(l);
      window.removeEventListener("online", back);
    };
  }, []);
  return null;
}

/** How long the number takes to get there, from nothing: it is the score they waited for, and they see it land. */
const COUNT_MS = 620;
/** Before it starts: the strip is up. */
const UP_MS = 220;
function Lands({ n }: { n: number }) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (still()) return setAt(n);
    const from = performance.now() + UP_MS;
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, Math.max(0, now - from) / COUNT_MS);
      setAt(Math.round(n * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [n]);
  /* as wide as it will be from the first, and said once */
  return <span className="lands"><span className="sr-only">{n} out of 1000.</span><span aria-hidden="true">{n}</span><span aria-hidden="true">{at}</span></span>;
}

/** What has been said on the strip, or answered in Today's row, is done with; all the rest waits for the next page that can say it. */
const useNews = (): Landing[] => useSyncExternalStore(onNews, newsNow, noNews);

/** The Log has read the list again by now, and the recording is in it. */
const LISTED_MS = 1100;
/** The bar that has the page's name. */
const BAR = 110;
/** Between that and the tabs: all of it, or for a number any of it. */
const shows = (el: Element | null, all = true): boolean => {
  const r = el?.getBoundingClientRect();
  return !!r && r.height > 0 && (all ? r.top : r.bottom) > BAR && r.bottom < window.innerHeight - (document.querySelector("nav.tabs")?.clientHeight ?? 0);
};
/** Whether one of these can be seen on the page as it is: in a list, as the day of the month it has just landed on, or as the score over the line, which is its own now. */
const inSight = (of: Landing[]): boolean => of.some(({ repId, ethosIndex }) => {
  if (!repId) return false;
  const id = CSS.escape(repId), number = document.querySelector('main .log-top[data-look="daily"] .log-wheels');
  return shows(document.querySelector(`main a[data-rep="${id}"], main a[href^="/rep/${id}"], main .log-day[data-arriving]`)) || (ethosIndex !== null && number?.textContent === String(ethosIndex) && shows(number, false));
});

/**
 * A recording that went on without them (lib/landed.ts). It is the score they waited for,
 * so it is said as one: the number, and which one it was, and pressing it opens it. It does
 * not go by itself: it stands on Today until it is pressed or they leave, whether it landed
 * while the screen was up or before it opened.
 *
 * `passing` is the Log, where the recording itself has just come in at the top of the
 * list, with its number over it. The strip says it only to somebody who cannot see that
 * (they are further down, or on the games), and on its way by; what was lost still stands.
 *
 * Where its words sound like somebody thinking of harming themselves the support line comes up
 * first, as it does on the wait and over the results: this is the first page they are on since
 * those words were read. Then it is said, and its number is only there: nothing counts up at them.
 */
export function OutboxLandedToast({ again, passing = false }: { again: (lessonId: string | null) => string; passing?: boolean }) {
  const news = useNews();
  const [say] = sayingOf(news, { again, now: new Date(), page: passing ? "log" : "today" });
  /* what has been up when they leave has been said, but for one nobody could be heard in: that is Today's row until they answer it */
  const up = useRef<Landing[]>([]);
  useEffect(() => () => { said(up.current.filter((l) => !l.unheard)); up.current = []; }, []);
  const key = say?.of.map((l) => l.id ?? l.at).join() ?? null;
  const [unseen, setUnseen] = useState<string | null>(null);
  const [shut, setShut] = useState<string | null>(null);
  const support = !!say?.of.some((l) => l.heavy) && shut !== key;
  const waits = passing && !!say && !say.again && unseen !== key && !support;
  useEffect(() => {
    if (!waits) return;
    const id = window.setTimeout(() => (inSight(say.of) ? said(say.of) : setUnseen(key)), LISTED_MS);
    return () => window.clearTimeout(id);
    // the news it is about is what `key` is
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waits, key]);
  if (support) return <SupportSheet back={passing ? "log" : "today"} onClose={() => setShut(key)} />;
  if (!say || waits) return null;
  return (
    <Strip
      key={key}
      look={say.again ? "lost" : "landed"}
      number={say.number === null ? undefined : resting() ? say.number : <Lands n={say.number} />}
      title={say.title}
      line={say.line}
      href={say.href ?? undefined}
      act={say.again ? { says: "Say it again", href: say.again } : undefined}
      stays={!passing || say.again !== null}
      onUp={() => { up.current = say.of; }}
      onGone={() => { up.current = []; said(say.of); }}
    />
  );
}

/** The newest one nobody could be heard in, for the row on Today that offers it again, and how the row says it has been answered. */
export function useUnheard(): { landing: Landing | null; done: () => void } {
  const landing = useNews().findLast((l) => l.unheard) ?? null;
  const done = useCallback(() => said(newsNow().filter((l) => l.unheard)), []);
  return { landing, done };
}
