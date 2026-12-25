"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { KeyLink } from "@/components/press/Key";
import { SendNumber } from "@/components/tester/SendNumber";
import { TesterChip } from "@/components/tester/TesterChip";
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";
import { CONSENT, MATCH_COPY, PAUSED_COPY, TEST, TEST_COPY } from "@/content/tester";
import type { RepRow, RepSpine } from "@/lib/client-data";
import { isCurrentTester, showsMatchCheck } from "@/lib/tester";
import { testAsk, testRoad, zoneDayKey, type TestAsk, type TestSlot, type TodayAnswer } from "@/lib/tester-days";
import {
  fetchMatch,
  markLit,
  readLit,
  readSent,
  useTesterNumber,
  type TestPresence,
} from "@/lib/tester-client";

/** Their history as this reads it: in flight, failed, or landed. */
type TileRecordings = "loading" | "failed" | { reps: RepRow[]; spine: RepSpine[] };

/**
 * The test, on Today, for a tester from the test's first day to a week after
 * its last (#402): the Tester mark and their number, the days they have spoken
 * out of fourteen, those days as the line (a bar for one they spoke on, a dot
 * for one they have not, today's in the accent while it is waiting) with the
 * window's dates at its ends, and one ask, the first that applies: agree again
 * (paused), send the number to Timothy, speak today, answer today's "Did 665
 * feel right?", or the day is done. After the last day the line stands still and
 * the ask says the test is over.
 *
 * It is what a sheet over Today holds (components/home/Today.tsx), so its ask is
 * that sheet's one key. It mounts only on a device holding the tester hint
 * (lib/tester-client.ts useTestPresence), so nobody else's Today reads anything
 * new.
 */
export function TestTile({
  presence,
  recordings,
}: {
  presence: TestPresence;
  recordings: TileRecordings;
}) {
  const number = useTesterNumber();
  /* Whether this number was sent from this device; read before paint
     once the number is known, so the ask never flashes Send. */
  const [sentFlag, setSentFlag] = useState(false);
  useLayoutEffect(() => {
    if (number) setSentFlag(readSent(number));
  }, [number]);
  /* For 2s after a Send the ask stays and the key says Sent; then the
     day's ask arrives. */
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!held) return;
    const t = setTimeout(() => setHeld(false), 2000);
    return () => clearTimeout(t);
  }, [held]);
  const sent = sentFlag && !held;

  const row = typeof presence.tester === "object" ? presence.tester : null;
  const spine = typeof recordings === "object" ? recordings.spine : null;
  const road = useMemo(
    () =>
      testRoad({
        today: presence.today,
        joined: row?.created_at ?? null,
        spoken: recordings === "failed" ? null : (spine ?? []).map((r) => r.created_at),
        zone: presence.zone,
      }),
    [presence.today, presence.zone, row?.created_at, recordings, spine]
  );

  /* Today's question after the score: the newest of today's recordings
     the question is asked about, and whether it was answered. */
  const target = useMemo(() => {
    if (!row || !isCurrentTester(row) || presence.phase !== "on" || road.spokenToday !== true) return null;
    if (typeof recordings !== "object") return null;
    for (let i = recordings.reps.length - 1; i >= 0; i--) {
      const rep = recordings.reps[i];
      if (zoneDayKey(rep.created_at, presence.zone) !== presence.today) continue;
      if (showsMatchCheck({ tester: row, scorable: rep.ethos_index !== null, clientId: rep.client_id })) return rep;
    }
    return null;
  }, [row, presence.phase, presence.today, presence.zone, road.spokenToday, recordings]);
  const [given, setGiven] = useState<{ key: string; answer: TodayAnswer } | null>(null);
  useEffect(() => {
    if (!target?.client_id) return;
    const key = target.client_id;
    let live = true;
    fetchMatch(key)
      .then((g) => {
        if (!live) return;
        setGiven({
          key,
          answer: g?.answer ? { state: "answered" } : { state: "open", repId: target.id, index: target.ethos_index },
        });
      })
      .catch(() => {
        if (live) setGiven({ key, answer: { state: "failed" } });
      });
    return () => {
      live = false;
    };
  }, [target?.client_id, target?.id, target?.ethos_index]);
  /* A read about another recording, or none yet, is still loading. */
  const answer: TodayAnswer = !target
    ? { state: "none" }
    : given && given.key === target.client_id
      ? given.answer
      : { state: "loading" };

  const ready = recordings !== "loading" && presence.tester !== "loading" && number !== undefined;
  const ask = testAsk({
    phase: presence.phase === "after" ? "after" : presence.phase === "before" ? "before" : "on",
    day: presence.day,
    tester: presence.tester,
    number: number ?? null,
    sent,
    spokenToday: road.spokenToday,
    answer,
  });

  /* Today's bar grows once a day on this device, the first time this is
     opened with today spoken. Decided once, as the body lands. */
  const [land, setLand] = useState<boolean | null>(null);
  const firstKind = useRef<TestAsk["kind"] | null>(null);
  useLayoutEffect(() => {
    if (!ready || land !== null) return;
    firstKind.current = ask.kind;
    const lands = road.spokenToday === true && readLit() !== presence.today;
    setLand(lands);
    if (lands) markLit(presence.today);
  }, [ready, land, ask.kind, road.spokenToday, presence.today]);

  /* Focus across the ask's change after a Send: the key that held it
     unmounts when the next ask arrives, and focus fell to <body>,
     throwing a keyboard or VoiceOver user back to the top. It moves to
     the new ask's row, which reads it out. Only after a tap here, never
     when a read lands. */
  const askRow = useRef<HTMLDivElement>(null);
  const shownKind = useRef<TestAsk["kind"]>(ask.kind);
  const tapped = useRef(false);
  useLayoutEffect(() => {
    const was = shownKind.current;
    shownKind.current = ask.kind;
    if (was === ask.kind || was !== "send" || !tapped.current) return;
    tapped.current = false;
    const active = document.activeElement;
    const tile = askRow.current?.closest("[data-test]");
    if (!active || active === document.body || tile?.contains(active)) askRow.current?.focus();
  }, [ask.kind]);

  /* It has to have been a dot to be seen standing up. */
  const [up, setUp] = useState(false);
  useEffect(() => {
    if (land === null) return;
    const t = setTimeout(() => setUp(true), land ? 420 : 0);
    return () => clearTimeout(t);
  }, [land]);

  return (
    <section aria-label={CONSENT.title} data-test>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <TesterChip />
        {number ? <span className="text-row text-ink-2"><span className="sr-only">Tester number </span>{number}</span> : null}
      </div>
      {ready ? (
        <div key="ready" className="arrive">
          <TestNum n={road.spoken} />
          <Days slots={road.slots} waiting={land === true && !up} />
          <Ends />
          {/* Focusable only from code (after a Send): the global
              :focus-visible ring shows where focus went for a keyboard,
              never for a tap. */}
          <div ref={askRow} tabIndex={-1} data-test-ask className="mt-6">
            <Ask
              key={ask.kind}
              ask={ask}
              number={number ?? null}
              className={firstKind.current !== null && ask.kind !== firstKind.current ? "arrive" : ""}
              onSent={() => {
                tapped.current = true;
                setSentFlag(true);
                setHeld(true);
              }}
            />
          </div>
        </div>
      ) : (
        <SkeletonRegion label="Loading your test days">
          <Skeleton className="mt-2 h-10 w-40" />
          <Skeleton className="mt-4 h-11 w-full" />
          <Ends />
          <Skeleton className="mt-6 h-12 w-full" />
        </SkeletonRegion>
      )}
    </section>
  );
}

/** Days spoken out of the test's: "1 of 14 days spoken". Unknown says so and never nought. */
function TestNum({ n }: { n: number | null }) {
  return n === null ? <p className="mt-2 text-body text-ink-2">Your test days didn’t load.</p> : <p className="mt-2 flex items-baseline gap-2"><b className="text-num-l">{n}</b><span className="text-body text-ink-2">{TEST_COPY.unit}</span></p>;
}

/** The fourteen days as the line (components/press/Line.tsx). `waiting`: today's was spoken since this was last looked at, and has yet to stand up. */
function Days({ slots, waiting }: { slots: readonly TestSlot[]; waiting: boolean }) {
  return (
    <div aria-hidden className="line mt-3" style={{ height: 44, "--dot": "8px" } as CSSProperties}>
      {slots.map((s) => <i key={s.key} data-up={s.state === "spoken" && !(s.today && waiting) ? "" : undefined} style={{ "--h": 0.9, "--k": 0, ...(s.today ? { background: "var(--voice)" } : null) } as CSSProperties} />)}
    </div>
  );
}

/** The window's first and last days under the line's ends, in the phone's words ("2 Nov", "15 Nov"). */
function Ends() {
  const fmt = (key: string) => {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  };
  return <div aria-hidden className="ends"><span>{fmt(TEST.first)}</span><span>{fmt(TEST.last)}</span></div>;
}

function Ask({ ask, number, className, onSent }: { ask: TestAsk; number: string | null; className: string; onSent: () => void }) {
  const said = (text: string, key?: React.ReactNode) => (
    <div className={className}>
      <p className="text-lead text-pretty">{text}</p>
      {key ? <div className="mt-4">{key}</div> : null}
    </div>
  );
  switch (ask.kind) {
    case "wait":
      return <Skeleton className="h-6 w-48" />;
    case "none":
      return null;
    case "paused":
      /* Ranked above every other ask: nothing is kept until they agree. */
      return said(PAUSED_COPY.line, <KeyLink href="/tester?from=open&back=%2F">{PAUSED_COPY.action}</KeyLink>);
    case "send":
      return said(TEST_COPY.ask.send, number ? <SendNumber number={number} surface="tile" onSent={onSent} /> : null);
    case "record":
      return said(TEST_COPY.ask.record);
    case "answer":
      return said(MATCH_COPY.questionFor(ask.index), <KeyLink href={`/rep/${ask.repId}?from=today#match`}>{TEST_COPY.ask.answer}</KeyLink>);
    case "done":
      return said(TEST_COPY.ask.done(ask.day));
    case "last":
      return said(TEST_COPY.ask.last);
    case "over":
      return said(TEST_COPY.ask.over);
    case "soon":
      return said(TEST_COPY.ask.soon);
  }
}
