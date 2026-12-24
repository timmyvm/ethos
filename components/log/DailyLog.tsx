"use client";

import { memo, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { AiConsentGate } from "@/components/AiConsentGate";
import { Paywall } from "@/components/LazyPaywall";
import type { PaywallAsk } from "@/components/Paywall";
import { LogEmpty } from "@/components/log/LogEmpty";
import { LogList, useGoTo, type LogRep } from "@/components/log/LogList";
import { LogRowGhost } from "@/components/log/LogRow";
import { LogTop } from "@/components/log/LogTop";
import { useLog } from "@/components/log/useLog";
import { Key, KeyLink } from "@/components/press/Key";
import { Line } from "@/components/press/Line";
import { DownIcon } from "@/components/press/icons";
import { Groove } from "@/components/record/Groove";
import { ErrorLine, ErrorState } from "@/components/ui/ErrorState";
import { SkeletonRegion } from "@/components/ui/Skeleton";
import { UndoToast } from "@/components/ui/Toast";
import { held, hold } from "@/lib/held";
import { WAITING_DELETE, heldWords, waitingAction, waitingState, type WaitingState } from "@/lib/home-modes";
import { readFailureLine } from "@/lib/load";
import type { Said } from "@/lib/life";
import type { Listed } from "@/lib/log";
import { wentWrong } from "@/lib/log-held";
import { MIN_WORDS_TO_SCORE } from "@/lib/metrics";
import { poolHere } from "@/lib/pool";
import { TAKE_DELETED } from "@/lib/take-outcome";
import { curly } from "@/lib/typeset";
import { usePaywallReturn } from "@/lib/use-paywall-return";
import { useWarm } from "@/lib/use-warm";
import { tabStore } from "@/lib/store";
import { useDeleteWaiting, useSendWaiting, useWaitingTakes, type WaitingTake } from "@/lib/waiting-takes";

/** Where the Log was scrolled when a recording was opened from it. */
const PLACE_KEY = "ethos.log.place";
function keepPlace() {
  tabStore.setItem(PLACE_KEY, String(window.scrollY));
}

/** What was waiting to be sent when the Log was last looked at: reading it again takes a moment, and the list must not jump down under a thumb for it on every visit. Held with everything else of theirs (lib/held.ts), so it goes when the account does. */
const WAITING = "log-waiting";

/** More than a screenful: day one is a long way down, so there is a key to it. */
const A_SCREENFUL = 7;

/** "4 Oct" */
const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/**
 * The Daily side of the Log: their number and the line of it all, then every
 * recording, newest first, each with its own groove. It is where day one is
 * played back, so there is always a way to it.
 */
export const DailyLog = memo(function DailyLog({ onMonth }: { /** the month that is under the bar, as they go down the list */ onMonth: (name: string | null) => void }) {
  const log = useLog();
  const waiting = useWaitingTakes(poolHere);
  const send = useSendWaiting(waiting.refresh);
  const remove = useDeleteWaiting(waiting.refresh);
  const [paywall, setPaywall] = useState<PaywallAsk | null>(null);
  /* Back from the paywall's account doors or Checkout's back arrow: the sheet opens again where it was. */
  usePaywallReturn(() => setPaywall({ reason: "Premium" }));
  const [found, goTo] = useGoTo();
  /* The topic a lesson's practice was on is this phone's pool's (#492), as the recorder had it. */
  const pool = useMemo(() => (log.known ? poolHere() : undefined), [log.known]);

  /*
   * The Log's place, kept across opening a recording. Both ways back (the
   * recording's own, and the browser's, whose restore runs against the short page
   * the Log is while it reads) landed near the top. Read and cleared once, after
   * the rows are there, so it is measured against the real page; opening the Log
   * from its tab still starts where the tab was.
   */
  const { known } = log;
  useEffect(() => {
    if (!known) return;
    const y = Number(tabStore.getItem(PLACE_KEY));
    tabStore.removeItem(PLACE_KEY);
    if (Number.isFinite(y) && y > 0) window.scrollTo({ top: y });
  }, [known]);

  /* never while the server's page wakes up: that was drawn without it, and the two have to agree */
  const warm = useWarm();
  const [before] = useState<readonly WaitingTake[]>(() => (warm ? held<WaitingTake[]>(WAITING) ?? [] : []));
  useEffect(() => { if (waiting.takes) hold(WAITING, waiting.takes); }, [waiting.takes]);
  const take = (waiting.takes ?? before)[0] ?? null;
  const { list, line } = log;
  /* with nothing in it, what is waiting on the phone is looked for before it is called empty */
  const reading = log.reading || (log.empty && !waiting.takes);

  let body: ReactNode;
  /* A failure and an empty Log are never the same page: one of them says they have done nothing. */
  if (log.failed && !known) body = <ErrorState className="mt-3" {...wentWrong("Your Log")} help={readFailureLine("Your Log", "the Log, a read that failed").help} onRetry={log.retry} />;
  else if (!reading && log.empty && !take) {
    body = (
      <LogEmpty title="Every minute you talk ends up here" body={"With its number, and yours to play back. Day\u00a01 is the one you’ll want."}>
        <KeyLink href="/">Talk for a minute</KeyLink>
      </LogEmpty>
    );
  } else {
    body = (
      <>
        {/* one object from the first frame: the bars stand up out of the dots it is read on */}
        {reading || line ? <LogTop line={reading ? null : line} up={log.up} /> : <NoNumber waiting={!!take && list.total === 0} />}
        {reading ? <ListGhost /> : recordings()}
      </>
    );
  }
  return (
    <>
      {body}
      {remove.undo ? <UndoToast key={remove.undo.key} message={TAKE_DELETED} onUndo={() => void remove.undo?.put()} onDone={remove.undo.done} /> : null}
      {paywall ? <Paywall {...paywall} onClose={() => setPaywall(null)} /> : null}
      {/* one that is held for the yes to the AI services asks for it here, and is sent from here */}
      <AiConsentGate place="recorder" stay />
    </>
  );

  function recordings() {
    const state = take ? waitingState({ sending: take.sending || send.sending === take.id, consent: take.consent, online: waiting.online, failed: send.failed === take.id }) : null;
    return (
      <section aria-labelledby="log-recordings" className="log-list">
        <div className="log-head">
          <h2 id="log-recordings" className="section-head">Recordings{list.total ? <span className="section-head-count">{list.total}</span> : null}</h2>
          {list.dayOne && list.rows.length > A_SCREENFUL ? <Key tone="plain" size="s" felt="select" aria-label="Go to day 1" onClick={() => goTo(list.dayOne!)}>Day 1 <DownIcon /></Key> : null}
        </div>
        {/* from the last visit: what is here is theirs and safe, and there may be newer ones */}
        {!log.failed ? null : waiting.online ? <ErrorLine className="mb-2" onRetry={log.retry}>The newest ones didn’t load.</ErrorLine> : <p className="mb-2 text-body text-ink-2">From the last time you were online.</p>}
        <LogList
          list={list}
          said={log.said}
          read={log.whole}
          order={log.order}
          pool={pool}
          now={log.now}
          best={log.best}
          beaten={log.beaten}
          landed={log.landed}
          found={found}
          onOpen={keepPlace}
          onMonth={onMonth}
          waiting={take && state ? <Waiting take={take} state={state} onSend={() => void send.send(take)} onDelete={() => void remove.remove(take)} /> : null}
          older={log.premium === false && list.hidden > 0 ? <Older list={list} held={log.held} order={log.order} onPress={() => setPaywall({ reason: "Full history · premium", headline: list.hidden === 1 ? "It’s still here" : `All ${list.hidden} are still here`, first: "log" })} /> : null}
        />
      </section>
    );
  }
});

/** Where the free plan's seven days run out: how many there are past here, the newest three of them, and what opens the rest. */
function Older({ list, held, order, onPress }: { list: Listed<LogRep>; held: readonly Said[]; order: ReadonlyMap<string, number>; onPress: () => void }) {
  return (
    <button type="button" data-press="row" className="go-row log-row" onClick={onPress}>
      <span className="log-pile">{held.map((r, i) => <span key={r.id} style={{ "--k": i } as CSSProperties}><Groove of={r} no={order.get(r.id)} size={34} /></span>)}</span>
      <span className="min-w-0 flex-1">
        <span className="log-title">{list.hidden} older recording{list.hidden === 1 ? "" : "s"}</span>
        <small>back to {shortDate(list.back!)}</small>
      </span>
      <span className="log-paid">Premium</span>
    </button>
  );
}

/** One made and not sent, over the ones it will join: the recorder's own dots on it, where its groove will go, and a key to send it. */
function Waiting({ take, state, onSend, onDelete }: { take: WaitingTake; state: WaitingState; onSend: () => void; onDelete: () => void }) {
  const { line, key, can } = heldWords(state);
  return (
    <div className="log-held" data-log-waiting="" data-state={state}>
      <Groove of="waiting" />
      <div className="min-w-0 flex-1">
        <p className="log-title">{curly(take.topic)}</p>
        <p className="log-held-line" role="status">{line}</p>
        <div className="mt-2.5 flex gap-2">
          <Key tone="plain" size="s" busy={state === "sending"} disabled={!can} aria-label={`${waitingAction(take, key)}. ${take.topic}`} onClick={onSend}>{key}</Key>
          {state === "sending" ? null : <Key tone="plain" size="s" danger data-waiting-delete="" aria-label={`${WAITING_DELETE} this recording`} onClick={onDelete}>{WAITING_DELETE}</Key>}
        </div>
      </div>
    </div>
  );
}

/** Recordings, and none of them has a number yet: what it takes to get one. */
function NoNumber({ waiting }: { waiting: boolean }) {
  return (
    <section className="log-top" data-no-score="">
      <h2 className="text-title">{waiting ? "Your number’s on its way" : "No Ethos number yet"}</h2>
      <p className="mt-2 text-read text-ink-2">{waiting ? "It’s worked out once this is sent." : `It takes ${MIN_WORDS_TO_SCORE} words to work one out.`}</p>
      <Line bars={[]} to={0} height={40} className="mt-5" />
    </section>
  );
}

/** The list while it is read, at the heights it will be. */
const ListGhost = () => (
  <SkeletonRegion label="Loading your Log" className="log-list">
    <div className="log-head" aria-hidden="true"><span className="skeleton h-[22px] w-32 rounded-[6px]" /></div>
    {["w-3/4", "w-2/3", "w-4/5"].map((w) => <LogRowGhost key={w} wide={w} />)}
  </SkeletonRegion>
);
