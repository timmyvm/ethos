"use client";

/**
 * Today's few, out loud (DECISIONS #507). Each is their own sentence from their own
 * recording, with what they said struck and dots where something better goes. They
 * say it again; the recorder's own screen hears it (components/rep/Minute.tsx), and
 * the line they made stays where it is for the answer: the better words are green in
 * it, where they said them.
 *
 * Whisper listens through a short path of its own (/api/say), and nothing said here
 * is kept: no recording in the Log, no XP, no stars, no day in a row, and it never
 * counts towards "on your own". Every answer is kept as it is given (lib/say.ts
 * afterTest: 1, 3, 7, then 14 days, and tomorrow for a miss), so leaving part way
 * keeps what was done. "Show me" is for a room with people in it.
 *
 * The mic is the one every spoken game opens (components/hostile/use-take.ts):
 * nothing sounds or buzzes while it is open, one press is one line, and leaving with
 * something said waits while they are asked.
 */

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useTake, type Heard, type Taken } from "@/components/hostile/use-take";
import { OnKey } from "@/components/demos/OnKey";
import { PermissionHelp } from "@/components/PermissionHelp";
import { Bubble, plainLine } from "@/components/press/Bubble";
import { Flow, FlowBar, FlowBody, Foot, Go } from "@/components/press/Flow";
import { Key, KeyLink } from "@/components/press/Key";
import { SLOTS } from "@/components/press/Line";
import { Stand } from "@/components/press/Stand";
import { Tick } from "@/components/press/icons";
import { still } from "@/components/press/still";
import { LeaveSheet } from "@/components/rep/LeaveSheet";
import { Blocked, Minute, RecordKey, Said, UnderKey } from "@/components/rep/Minute";
import { PlayTake } from "@/components/rep/PlayTake";
import { TakeStage } from "@/components/rep/TakeStage";
import { Few, MomentKey, Pair, Swapped, sounds } from "@/components/say/parts";
import { LEAD_S, TAIL_S, useMoments } from "@/components/say/useMoments";
import { Skeleton } from "@/components/ui/Skeleton";
import { anotherWay } from "@/lib/another-way";
import { backRetraces, goBack } from "@/lib/back";
import { ENVELOPE_RATE } from "@/lib/envelope";
import { hapticAt } from "@/lib/haptics";
import { readable } from "@/lib/load";
import { afterTest, clock, dayOf, endLine, nextDue, nextTestLine, phraseAt, sayLists, type LineCheck, type TimedWord } from "@/lib/say";
import { begunWith, fetchSay, fetchTakeWords, heldSay, saveSwapState, type SayItem } from "@/lib/say-store";
import { answerWords, around, askOver, beginning, canRecord, hisLine, keptAs, onDay, sizeOf, slotsOf, troubleWords, type Answer, type Trouble } from "@/lib/say-view";
import { playSound } from "@/lib/sound";
import { sessionToken } from "@/lib/supabase-browser";
import { todayHrefHere } from "@/lib/today-here";
import { curly } from "@/lib/typeset";
import { useOnline } from "@/lib/use-online";
import { useRevalidate } from "@/lib/use-revalidate";
import { holdAwake } from "@/lib/wake-lock";

/** A line is a sentence: fifteen seconds is room for one said slowly. */
const LINE_MAX_S = 15;
/** When the answer is up: the tick lands and is heard on one frame, and the way on comes after it. */
const TICK_MS = 260;
const ON_MS = 700;

/** `ask` is the recorder; the rest are what came of a line, on the line itself. */
type Phase = "ask" | "checking" | Answer;
const HOME = "/say";

export default function SayTest() {
  const router = useRouter();
  const online = useOnline();
  const [queue, setQueue] = useState<SayItem[] | null>(() => {
    const held = heldSay();
    return held ? beginning(sayLists(held.items, dayOf(new Date())).due, begunWith()) : null;
  });
  /** when the next one is, for a day with none */
  const [ahead, setAhead] = useState<string | null>(null);
  const [failedRead, setFailedRead] = useState(false);
  const [again, setAgain] = useState(false);
  const [i, setI] = useState(0);
  const [phase, setPhase] = useState<Phase>("ask");
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [results, setResults] = useState<Record<string, Answer>>({});
  const [due, setDue] = useState("");
  const [check, setCheck] = useState<LineCheck | null>(null);
  const [done, setDone] = useState(false);
  const [words, setWords] = useState<Map<string, TimedWord[] | null>>(new Map());
  /** the line they have just said: how it stood, how loud it was, and how it sounds */
  const [line, setLine] = useState<(Heard & { url: string | null }) | null>(null);
  const [leaving, setLeaving] = useState<{ seconds: number; bars: number[]; to: number } | null>(null);
  const player = useMoments();
  const today = dayOf(new Date());
  const item = queue?.[i] ?? null;
  const total = queue?.length ?? 0;

  /** The queue is fixed at the first read: answering never reshuffles the walk. */
  const fixed = useRef(queue !== null);
  const load = useCallback(async () => {
    const got = await readable(() => fetchSay());
    setAgain(false);
    if (!got.ok) return setFailedRead(!fixed.current);
    setFailedRead(false);
    const now = dayOf(new Date());
    setAhead(nextDue(got.data.items, now));
    if (fixed.current) return;
    fixed.current = true;
    setQueue(beginning(sayLists(got.data.items, now).due, begunWith()));
  }, []);
  useEffect(() => { void load(); }, [load]);
  useRevalidate(() => { if (!fixed.current) void load(); });

  /* When each of them was said, from the recordings they came from. */
  useEffect(() => {
    if (!queue || queue.length === 0) return;
    const ids = queue.map((q) => q.swap.repId).filter((x): x is string => !!x);
    fetchTakeWords(ids).then(setWords, () => {});
  }, [queue]);

  const answer = useCallback((result: Answer) => {
    if (!item) return;
    const next = afterTest(item.state, keptAs(result), dayOf(new Date()));
    setResults((r) => ({ ...r, [item.swap.key]: result }));
    setDue(next.due);
    setTrouble(null);
    setPhase(result);
    /* Kept as it is given: on this phone at once, then the account. */
    void saveSwapState(item.swap, next).catch(() => {});
  }, [item]);

  /** Back to the recorder, with what there is to say about it where the clock is. */
  const back = useCallback((why: Trouble) => { setTrouble(why); setPhase("ask"); }, []);

  const send = useCallback(async (taken: Taken) => {
    if (!item) return;
    setLine((l) => (l ? { ...l, url: URL.createObjectURL(taken.blob) } : l));
    /* Nothing stood up on the line: the mic heard a room and nobody in it. One the phone cut off is neither that nor a miss. */
    const quiet = () => back(taken.lost ? "cut" : taken.at.bars.some((b) => b > 0) ? "unclear" : "unheard");
    try {
      const token = await sessionToken();
      const form = new FormData();
      form.append("audio", taken.blob, taken.blob.type.includes("mp4") ? "line.mp4" : "line.webm");
      form.append("better", item.swap.better);
      form.append("said", item.swap.said);
      const res = await fetch("/api/say", { method: "POST", headers: token ? { Authorization: `Bearer ${token}` } : {}, body: form });
      if (res.status === 502) return quiet();
      /* The room is spent: say when, rather than a retry that fails again. */
      if (res.status === 429) return back("limited");
      if (!res.ok) return back("failed");
      const body = (await res.json()) as LineCheck;
      if (!body.text.trim() || (taken.lost && !body.heard)) return quiet();
      setCheck(body);
      const { said, sentence } = item.swap;
      answer(body.heard ? "said" : !body.old && anotherWay(body.text, sentence && around(sentence, said), said) ? "own" : "missed");
    } catch {
      back(navigator.onLine === false ? "offline" : "failed");
    }
  }, [item, answer, back]);

  const take = useTake({
    cap: LINE_MAX_S,
    onStop: (heard) => { setLine({ ...heard, url: null }); setCheck(null); setPhase("checking"); },
    onTaken: (taken) => void send(taken),
    onShort: () => setTrouble("short"),
    /* The phone took the mic while they were being asked: the sheet has nothing left to ask about. */
    onDropped: () => { setLeaving(null); setTrouble("cut"); },
  });
  const live = take.state === "live";
  /* The screen stays awake while a line is said (#440). */
  useEffect(() => (live ? holdAwake() : undefined), [live]);
  /* The sound of a line goes with it. */
  const url = line?.url ?? null;
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  /* Said, ours or their own: the tick lands and the ding lands on it. A miss is silent. Moved on before it sounded, it never does. */
  const good = phase === "said" || phase === "own";
  const won = good ? (item?.swap.key ?? null) : null;
  useLayoutEffect(() => {
    if (won === null) return;
    const ms = still() ? 0 : TICK_MS;
    const ding = playSound("ding", { delayS: ms / 1000 });
    const felt = hapticAt("ding", ms);
    return () => { ding?.drop(); felt(); };
  }, [won]);

  const home = () => (backRetraces(HOME) ? goBack() : router.replace(HOME));
  /* Something said and not finished is asked about. It waits while they are. */
  const leave = () => {
    const said = live ? take.spoken() : null;
    if (!said) { take.discard(); return home(); }
    take.hold();
    setLeaving(said);
  };
  const next = () => {
    player.stop();
    setCheck(null);
    setLine(null);
    setTrouble(null);
    take.clear();
    if (i + 1 >= total) return setDone(true);
    setI(i + 1);
    setPhase("ask");
  };

  /* A phone with no network says so now, and goes on asking all the same. */
  if (failedRead || (!online && queue === null)) return <Nothing title="Today’s phrases didn’t load" line={online ? "They’re all still on your list." : "You’re offline. They’ll be here when you’re back."} onLeave={home}><Key tone="plain" busy={again} onClick={() => { setAgain(true); void load(); }}>Try again</Key></Nothing>;
  if (queue && total === 0) return <Nothing title="Nothing to try today" line={ahead ? `${nextTestLine(ahead, today)}. Or say one in a recording, and it counts.` : "Say one in a recording, and it counts."} onLeave={home}><KeyLink href={todayHrefHere()}>Talk for a minute</KeyLink></Nothing>;
  if (done && queue) return <End queue={queue} results={results} onLeave={home} />;

  const said = item?.swap.sentence ? around(item.swap.sentence, item.swap.said) : (item?.swap.said ?? "");
  const src = item?.swap.repId ? phraseAt(words.get(item.swap.repId), item.swap.said) : null;
  const from = item?.swap.repId ?? "";
  const answered = phase !== "ask" && phase !== "checking";
  const say = answered && item ? answerWords(phase, { said: item.swap.said, check, due, today }) : null;
  const about = trouble && !live ? troubleWords(trouble, line?.seconds ?? 0) : !online && phase === "ask" && !live ? troubleWords("offline", 0) : null;

  return (
    <Flow data-live={live || take.state === "opening" ? "" : undefined}>
      {player.element}
      <div hidden data-say-walk={take.blocked ? "blocked" : live ? "recording" : (trouble ?? phase)} />
      <FlowBar onClose={leave} label={live ? "Leave" : "Back to Say it better"}>
        {total > 1 && queue ? <Few of={total} i={i} results={queue.map((q) => { const r = results[q.swap.key]; return r && keptAs(r); })} now={live ? take.seconds / LINE_MAX_S : phase === "checking" ? 1 : 0} /> : null}
      </FlowBar>
      {phase === "ask" ? (
        <>
          {take.blocked ? (
            <Blocked><PermissionHelp video={false} missing={take.blocked.missing} /></Blocked>
          ) : (
            <>
              <div className="flex-none" style={{ padding: "min(10px, 1.2cqh) var(--gutter) 0" }}>
                {item ? (
                  <>
                    <div className="flex min-h-10 items-center gap-3">
                      <p className="tip" style={{ fontSize: 17, lineHeight: "24px" }}>You said this {onDay(item.saidOn)}</p>
                      {src && take.state === "ready" ? <MomentKey on={sounds(player, from)} lost={player.lost.has(from)} label={`Hear what you said at ${clock(src.start)}`} onClick={() => (sounds(player, from) ? player.stop() : player.play({ repId: from, from: Math.max(0, src.start - LEAD_S), until: src.end + TAIL_S }))}>{clock(src.start)}</MomentKey> : null}
                    </div>
                    <h1 data-say-sentence="" className="topic mt-1" data-size={sizeOf(said)}><Swapped quoted sentence={item.swap.sentence ? said : null} said={item.swap.said} better={item.swap.better} show="gap" /></h1>
                  </>
                ) : <div aria-hidden="true"><Skeleton className="mt-3 h-4 w-32" /><Skeleton className="mt-5 h-7 w-full" /><Skeleton className="mt-3 h-7 w-3/4" /></div>}
              </div>
              <Minute
                seconds={live ? take.seconds : 0}
                end={LINE_MAX_S}
                live={live}
                late={live && LINE_MAX_S - take.seconds <= 3}
                words={about ? <Said title={about.title}>{about.line}{trouble === "unclear" && url ? <span className="mt-2 flex"><PlayTake audioUrl={url} seconds={line!.seconds}>Hear it back</PlayTake></span> : null}</Said> : null}
                pose={trouble === "unheard" && !live ? "think" : "listen"}
                him={take.him}
                line={take.row}
                nothing={trouble === "unheard" && !live ? Math.max(2, Math.min(SLOTS, Math.round(((line?.seconds ?? 1) / LINE_MAX_S) * SLOTS))) : 0}
              />
            </>
          )}
          <RecordKey
            keyRef={take.key}
            stops="Stop and check this line"
            state={live ? "live" : take.state === "opening" ? "opening" : item && canRecord(trouble, online) ? "ready" : "off"}
            over={live ? "" : take.slow ? "Waiting for the mic" : take.blocked ? "Press to try again" : item ? askOver(item.swap.said) : ""}
            onRecord={() => { if (!item || !canRecord(trouble, online)) return; player.stop(); setTrouble(null); take.start(); }}
            onStop={take.stop}
          />
          {live ? <UnderKey name="over" onClick={take.discard}>Start over</UnderKey> : item ? <UnderKey name="show" onClick={() => { take.discard(); setLine(null); answer("shown"); }}>Show me</UnderKey> : <UnderKey />}
        </>
      ) : (
        <>
          <FlowBody>
            {/* The sentence stays where it is from Stop to the answer, and the better words come in where the dots were. */}
            <div className="flex flex-1 flex-col" data-say-result={answered ? phase : undefined}>
              {phase === "shown" && item && say ? (
                <Shown lead={say.title} say={hisLine(item.swap.sentence ? said : null, item.swap.said, item.swap.better)} line={say.line} />
              ) : (
                <>
                  <Verdict key={answered ? phase : "checking"} title={say?.title ?? "Listening back"} good={good} lead={say?.lead} />
                  {item ? <p className="say-line mt-3"><Swapped quoted key={answered ? "told" : "gap"} sentence={item.swap.sentence ? said : null} said={item.swap.said} better={item.swap.better} show={!answered ? "gap" : phase === "said" ? "said" : "answer"} lands={answered} /></p> : null}
                  {say ? <p className="tip rise mt-3">{say.line}</p> : null}
                  <div className="min-h-6 flex-1" />
                </>
              )}
              {line && item ? (
                <TakeStage
                  levels={line.levels}
                  seconds={line.seconds}
                  from={line.at}
                  reading={!answered}
                  pose={good ? "pleased" : "listen"}
                  hues={phase === "said" && check ? greenAt(check, item.swap.better, line) : undefined}
                >
                  <div className="mt-3.5 flex min-h-10 items-center">{answered ? <PlayTake audioUrl={url} seconds={line.seconds}>Hear it back</PlayTake> : null}</div>
                </TakeStage>
              ) : null}
            </div>
          </FlowBody>
          <Foot hidden={!answered}><Go key={`${i}${phase}`} ready={answered} after={ON_MS} onClick={next}>{i + 1 >= total ? "See how you did" : "Next one"}</Go></Foot>
        </>
      )}
      {/* The answer is the heading, and takes the focus as it lands; this is what is under it. */}
      <p role="status" className="sr-only">{say && item ? (say.lead ? `${say.lead} ${plainLine(hisLine(item.swap.sentence ? said : null, item.swap.said, item.swap.better))} ${say.line}` : say.line) : about ? `${about.title}. ${about.line}` : ""}</p>
      {leaving ? (
        <LeaveSheet
          seconds={leaving.seconds}
          bars={leaving.bars}
          to={leaving.to}
          title="Leave this one?"
          line="Nothing you say here is kept, so this one goes. It’ll be here when you’re back."
          onStay={() => window.setTimeout(take.goOn, 80)}
          onGone={() => setLeaving(null)}
          onLeave={() => { take.discard(); home(); }}
        />
      ) : null}
    </Flow>
  );
}

/** Where the better words are in the line they made, in the colour of something earned. */
function greenAt(check: LineCheck, better: string, line: Heard): ReadonlyMap<number, string> | undefined {
  const at = slotsOf(check, better, line.levels.length / ENVELOPE_RATE, SLOTS);
  return at ? new Map(Array.from({ length: at[1] - at[0] + 1 }, (_, k) => [at[0] + k, "var(--good-ink)"])) : undefined;
}

/** What came of it, at the top left. The answer takes the focus as it lands, so a screen reader starts there and Tab goes on to the keys. */
function Verdict({ title, good, lead }: { title: string; good: boolean; /** said between the heading and the sentence */ lead?: string }) {
  const el = useRef<HTMLHeadingElement>(null);
  useEffect(() => { el.current?.focus({ preventScroll: true }); }, []);
  return (
    <>
      <h1 ref={el} tabIndex={-1} className={`topic rise flex items-center gap-2.5 outline-none! ${good ? "text-good-ink" : ""}`} data-size={sizeOf(title) ?? "m"}>{curly(title)}{good ? <span className="land" style={{ animationDelay: `${TICK_MS - 60}ms`, animationFillMode: "backwards" }} aria-hidden="true"><Tick size={26} /></span> : null}</h1>
      {lead ? <p className="tip rise mt-3">{lead}</p> : null}
    </>
  );
}

/** Shown: he says it himself, and it is the heading, as everything he says is. */
function Shown({ lead, say, line }: { lead: string; say: string; line: string }) {
  const el = useRef<HTMLHeadingElement>(null);
  const [talking, setTalking] = useState(false);
  useEffect(() => { el.current?.focus({ preventScroll: true }); }, []);
  return (
    <>
      <p className="tip rise">{lead}</p>
      <h1 ref={el} tabIndex={-1} className="sr-only">{plainLine(say)}</h1>
      <div className="say-shown mt-2" aria-hidden="true"><Bubble say={say} bare told from={260} onTalk={setTalking} /></div>
      <p className="tip rise mt-3">{line}</p>
      <Stand pose="speak" arrive={false} talking={talking} />
    </>
  );
}

/** Today's are done: what he makes of it, each of them with how it went, and the place they count. */
function End({ queue, results, onLeave }: { queue: readonly SayItem[]; results: Record<string, Answer>; onLeave: () => void }) {
  const said = queue.filter((q) => ["said", "own"].includes(results[q.swap.key])).length;
  const pose = said === queue.length ? "celebrate" : said > 0 ? "pleased" : "neutral";
  return (
    <Flow data-say-end="">
      <FlowBar onClose={onLeave} label="Back to Say it better" />
      <FlowBody>
        <h1 className="topic rise" data-size="m">{curly(endLine(said, queue.length))}</h1>
        <p className="tip rise mt-1.5">Say one in a recording, and it counts.</p>
        <ul className="mt-4" data-say-end-list="">
          {queue.map((q) => (
            <li key={q.swap.key} className="go-row" style={{ cursor: "default" }}>
              <span className="min-w-0 flex-1"><Pair said={q.swap.said} better={q.swap.better} /></span>
              {/* the better half beside it is ours, and a tick next to that would say they had said it */}
              {results[q.swap.key] === "own" ? <span className="aside">Your way</span> : null}
              {["said", "own"].includes(results[q.swap.key]) ? <span className="flex-none text-good-ink"><Tick size={19} /><span className="sr-only">Said out loud</span></span> : <span className="aside">Tomorrow</span>}
            </li>
          ))}
        </ul>
        <div className="flex-1" />
      </FlowBody>
      <div className="shelf flex flex-none flex-col gap-2">
        <OnKey pose={pose} size="min(210px, 27cqh)">
          <KeyLink href={todayHrefHere()}>Talk for a minute</KeyLink>
        </OnKey>
      </div>
    </Flow>
  );
}

/** Nothing here to try: said, and the one thing there is to do about it. */
function Nothing({ title, line, onLeave, children }: { title: string; line: string; onLeave: () => void; children: ReactNode }) {
  return (
    <Flow>
      <FlowBar onClose={onLeave} label="Back to Say it better" />
      <FlowBody>
        <h1 className="topic" data-size="m">{title}</h1>
        <p className="tip mt-2 max-w-[31ch] text-balance">{line}</p>
        <div className="flex-1" />
      </FlowBody>
      <div className="shelf flex-none"><OnKey pose="asleep" size="min(330px, 86%)">{children}</OnKey></div>
    </Flow>
  );
}
