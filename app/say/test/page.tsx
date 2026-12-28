"use client";

/**
 * Today's few, out loud (DECISIONS #507). Each is their own sentence from their own
 * recording with the better words in it. They read it, and as the mic opens the better
 * words go down through a rule and leave their first letters standing: it is theirs to
 * remember. The answer brings them up again.
 *
 * It is one screen from the first sentence to the last (components/rep/Stage.tsx is the
 * recorder's own). The sentence never moves. The line and him go down to the foot when the
 * talking is done and come up again for the next one, and what they said goes from the row
 * it was made on to a line that plays.
 *
 * Whisper listens through a short path of its own (/api/say), and nothing said here
 * is kept: no recording in the Log, no XP, no stars, no day in a row, and it never
 * counts towards "on your own". The first answer to each is kept as it is given (lib/say.ts
 * afterTest: 1, 3, 7, then 14 days, and tomorrow for a miss), so leaving part way
 * keeps what was done. "Skip" is for a room with people in it.
 *
 * The mic is the one every spoken game opens (components/hostile/use-take.ts):
 * nothing sounds or buzzes while it is open, one press is one line, and leaving with
 * something said waits while they are asked.
 */

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { glide, walk } from "@/components/hostile/moves";
import { useTake, type Heard, type Taken } from "@/components/hostile/use-take";
import { MicBlocked, useMicBlock } from "@/components/PermissionHelp";
import { boxOf, type Box } from "@/components/press/carry";
import { Flow, FlowBar, Foot, Go } from "@/components/press/Flow";
import { Key, KeyLink } from "@/components/press/Key";
import { HearIt, Player, useRecording } from "@/components/press/Player";
import { Tick } from "@/components/press/icons";
import { still } from "@/components/press/still";
import { LeaveSheet } from "@/components/rep/LeaveSheet";
import { RecordKey, UnderKey } from "@/components/rep/Minute";
import { Desk } from "@/components/rep/Room";
import { Stage } from "@/components/rep/Stage";
import { OneLine, Sentence } from "@/components/say/parts";
import { useMoment, useMoments, type Ask } from "@/components/say/useMoments";
import { ErrorState, UNPLUGGED, useStuck } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { StandsOn } from "@/components/ui/StandsOn";
import { anotherWay } from "@/lib/another-way";
import { backRetraces, goBack } from "@/lib/back";
import { hapticAt } from "@/lib/haptics";
import { readable } from "@/lib/load";
import type { Moment } from "@/lib/say-moment";
import { afterTest, dayOf, nextDue, nextTestLine, sayLists, type LineCheck } from "@/lib/say";
import { fetchSay, heldSay, saveSwapState, type SayItem, type SayRead } from "@/lib/say-store";
import { LISTENING, READ_IT, againSays, answerSays, around, canRecord, endSays, gapOf, keptAs, troubleSays, wasSaid, wholeOf, type Answer, type Trouble } from "@/lib/say-view";
import { playSound } from "@/lib/sound";
import { sessionToken } from "@/lib/supabase-browser";
import { backAt } from "@/lib/time-label";
import { todayHrefHere } from "@/lib/today-here";
import { curly } from "@/lib/typeset";
import { useOnline } from "@/lib/use-online";
import { useRevalidate } from "@/lib/use-revalidate";
import { lineOf } from "@/lib/voice-line";
import { holdAwake } from "@/lib/wake-lock";

/** A line is a sentence: fifteen seconds is room for one said slowly. */
const LINE_MAX_S = 15;
/** When the answer is up: the tick lands and is heard on one frame, and the way on comes after it. */
const TICK_MS = 260;
const ON_MS = 700;
/** The mic goes down behind the foot of the phone as the way on comes up. */
const MIC_GOES_MS = 190;
/** A page left with the mic held lets go of it as it goes, and at the latest after this. */
const MIC_LATE_MS = 600;

/** `ask` is the recorder; the rest are what came of a line, on the line itself. */
type Phase = "ask" | "checking" | Answer;
const HOME = "/say";
const BACK = "Back to Say it better";

export default function SayTest() {
  const router = useRouter();
  const online = useOnline();
  const [read, setRead] = useState<SayRead | null>(() => heldSay());
  /** The few are fixed at the first read: answering never reshuffles them. */
  const [queue, setQueue] = useState<SayItem[] | null>(() => { const held = heldSay(); return held && sayLists(held.items, dayOf(new Date())).due; });
  const fixed = useRef(queue !== null);
  const [failed, setFailed] = useState(false);
  const stuck = useStuck(failed || (!online && queue === null), queue !== null);
  const load = useCallback(async () => {
    setFailed(false);
    const got = await readable(() => fetchSay());
    if (!got.ok) return setFailed(!fixed.current);
    setRead(got.data);
    if (fixed.current) return;
    fixed.current = true;
    setQueue(sayLists(got.data.items, dayOf(new Date())).due);
  }, []);
  useEffect(() => { void load(); }, [load]);
  useRevalidate(() => { if (!fixed.current) void load(); });

  const home = useCallback(() => (backRetraces(HOME) ? goBack() : router.replace(HOME)), [router]);
  /* A phone with no network says so now, and goes on asking all the same. */
  if (stuck) return <Flow><FlowBar onClose={home} label={BACK} /><ErrorState {...stuck} className="say-stuck" title="Today’s phrases didn’t load" body="They’re all still on your list." where="Today’s phrases" onRetry={load} /></Flow>;
  if (queue?.length === 0) return <NothingToday read={read} onLeave={home} />;
  return <Aloud queue={queue} takes={read?.takes} online={online} onLeave={home} />;
}

/** Every one of today's, one after another, and then how it went. */
function Aloud({ queue, takes, online, onLeave }: { queue: SayItem[] | null; takes: SayRead["takes"] | undefined; online: boolean; onLeave: () => void }) {
  /** The ones of this go: all of them, and then those they did not say. */
  const [go, setGo] = useState<{ which: SayItem[]; second: boolean } | null>(null);
  const some = go?.which ?? queue;
  const [i, setI] = useState(0);
  const [phase, setPhase] = useState<Phase>("ask");
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [results, setResults] = useState<Record<string, Answer>>({});
  const [check, setCheck] = useState<LineCheck | null>(null);
  const [done, setDone] = useState(false);
  /** when he can hear them again, once they have had all the lines there are for now */
  const [rests, setRests] = useState<Date | null>(null);
  /** the line they have just said: how it stood, how loud it was, and how it sounds */
  const [line, setLine] = useState<(Heard & { url: string | null }) | null>(null);
  /** they are being asked whether to stop here, or have said yes and the question is on its way down */
  const [leaving, setLeaving] = useState<"asked" | "yes" | null>(null);
  /** a recording of theirs is sounding, and he is listening to it */
  const [hears, setHears] = useState(false);
  const item = some?.[i] ?? null;
  const total = some?.length ?? 0;

  /* How they said each of them first, where that can be heard. */
  const at = useMoments(takes, (queue ?? NONE).map((item): Ask => ({ key: item.swap.key, item, of: "old" })));

  const answer = useCallback((result: Answer) => {
    if (!item) return;
    setResults((r) => ({ ...r, [item.swap.key]: result }));
    setTrouble(null);
    /* Kept as it is given: on this phone at once, then the account. A second go is for them: the day it comes round again was settled by the first. */
    if (!go?.second) void saveSwapState(item.swap, afterTest(item.state, keptAs(result), dayOf(new Date()))).catch(() => {});
  }, [item, go]);

  /** Back to the recorder, with what there is to say about it over the sentence. */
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
      /* The room is spent: say when there is more of it, rather than a retry that fails again. */
      if (res.status === 429) {
        const after = Number(((await res.json().catch(() => null)) as { retryAfterS?: unknown } | null)?.retryAfterS);
        setRests(after > 0 ? new Date(Date.now() + after * 1000) : null);
        return back("limited");
      }
      if (!res.ok) return back("failed");
      const body = (await res.json()) as LineCheck;
      if (!body.text.trim() || (taken.lost && !body.heard)) return quiet();
      setCheck(body);
      const { said, sentence } = item.swap;
      const came: Answer = body.heard ? "said" : !body.old && anotherWay(body.text, sentence && around(sentence, said), said) ? "own" : "missed";
      answer(came);
      setPhase(came);
    } catch {
      back(navigator.onLine === false ? "offline" : "failed");
    }
  }, [item, answer, back]);

  const floor = useRef<HTMLDivElement>(null);
  /** where what they had said stood on the row, for the line it becomes */
  const stoodAt = useRef<Box | null>(null);
  const take = useTake({
    cap: LINE_MAX_S,
    onStop: (heard) => {
      const row = take.row.current;
      if (row && heard.at.to > 0) { const [a, b] = [boxOf(row.children[0]), boxOf(row.children[heard.at.to - 1])], all = boxOf(row); stoodAt.current = { left: a.left, top: all.top, width: b.left + b.width - a.left, height: all.height }; }
      setLine({ ...heard, url: null });
      setCheck(null);
      setPhase("checking");
    },
    onTaken: (taken) => void send(taken),
    onShort: () => setTrouble("short"),
    /* The phone took the mic while they were being asked: the sheet has nothing left to ask about. */
    onDropped: () => { if (leaving !== "yes") { setLeaving(null); setTrouble("cut"); } },
  });
  const live = take.state === "live";
  const mic = useMicBlock(take.blocked, take.state === "opening");
  /* The screen stays awake while a line is said (#440). */
  useEffect(() => (live ? holdAwake() : undefined), [live]);
  /* The sound of a line goes with it. */
  const url = line?.url ?? null;
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  /* Said, ours or their own: the tick lands and the ding lands on it. A miss is silent. Moved on before it sounded, it never does. */
  const answered = phase !== "ask" && phase !== "checking";
  const good = answered && wasSaid(phase);
  const won = good && item ? `${item.swap.key}${go?.second ? "again" : ""}` : null;
  useLayoutEffect(() => {
    if (won === null) return;
    const ms = still() ? 0 : TICK_MS;
    const ding = playSound("ding", { delayS: ms / 1000 });
    const felt = hapticAt("ding", ms);
    return () => { ding?.drop(); felt(); };
  }, [won]);

  useFloor(floor, phase === "ask" ? "mic" : "key", stoodAt);
  /* From the last of them to how they did, and from there to another go: he walks, and is never in two places. */
  const flow = useRef<HTMLElement>(null);
  const were = useRef<Were | null>(null);
  useLayoutEffect(() => { if (!done) arrive(flow.current, were); }, [done]);

  /* Something said and not finished is asked about. It waits while they are. */
  const leave = () => {
    if (!live || !take.spoken()) { take.discard(); return onLeave(); }
    take.hold();
    setLeaving("asked");
  };
  /* The question goes first and the page after it: while a sheet is up, going back is the sheet's own (lib/back-closes.ts). The page stays as it was until it is gone, and the mic is let go with it, or before long where the next page is slow. */
  const stopHere = () => { onLeave(); window.setTimeout(take.discard, MIC_LATE_MS); };
  const next = () => {
    setCheck(null);
    setLine(null);
    setTrouble(null);
    take.clear();
    if (i + 1 < total) { setI(i + 1); return setPhase("ask"); }
    were.current = whereIs(flow.current);
    setDone(true);
  };
  const skip = () => { take.discard(); answer("shown"); next(); };
  const again = (which: SayItem[], at: HTMLElement | null) => { were.current = whereIs(at); setGo({ which, second: true }); setI(0); setPhase("ask"); setDone(false); };

  if (done && queue) return <End queue={queue} results={results} were={were} again={online && !(rests && rests > new Date()) ? again : null} onLeave={onLeave} />;

  const gap = item && gapOf(item.swap.sentence ? around(item.swap.sentence, item.swap.said) : null, item.swap.said, item.swap.better);
  const wrong = live || phase !== "ask" ? null : !online ? "offline" : trouble;
  const title = answered && item ? answerSays(phase, item.swap.said, check) : null;
  const says = title ?? (wrong ? troubleSays(wrong, rests && backAt(rests, new Date()).replace(/^at /, "")) : phase === "checking" ? LISTENING : READ_IT);
  return (
    <Flow ref={flow} data-live={live || take.state === "opening" ? "" : undefined}>
      <Desk on={phase === "ask" && !mic} />
      <div hidden data-say-walk={take.blocked ? "blocked" : live ? "recording" : (wrong ?? phase)} data-say-result={answered ? phase : undefined} />
      {mic ? <MicBlocked {...mic} onAgain={take.start} onLeave={leave} leaveLabel={BACK} /> : (
        <>
          <FlowBar onClose={leave} label={live ? "Stop here" : BACK}>{total > 1 ? <p className="say-no">{i + 1} of {total}</p> : null}</FlowBar>
          <div className="say-words">
            {/* What there is to do, and then what came of it, in one place over the sentence. The answer takes the focus as it lands, so a screen reader starts there and Tab goes on to the keys. */}
            {title
              ? <Verdict key={phase} good={good}>{title}</Verdict>
              : <OneLine key={says} as="h1" sizes={ASKS} className={`say-asks ${says === READ_IT ? "" : "rise"}`} data-wrong={wrong ? "" : undefined}>{says}</OneLine>}
            {gap && item ? (
              <div key={item.swap.key} className={i ? "rise" : undefined}>
                <Sentence gap={gap} show={live || phase === "checking" ? "blank" : answered ? "told" : "read"} />
                <First moment={at.get(item.swap.key)} away={phase !== "ask" || take.state !== "ready"} onSound={setHears} />
              </div>
            ) : <div aria-hidden="true"><Skeleton type="say-sentence" lines={["94%", "88%", "46%"]} /></div>}
          </div>
          <div ref={floor} className="say-floor" data-answer={phase === "ask" ? undefined : ""}>
            <Stage
              at={phase !== "ask" || live || wrong ? "end" : "middle"}
              big={answered || !!wrong}
              pose={hears ? "listen" : good ? "celebrate" : answered ? "neutral" : wrong === "limited" ? "asleep" : wrong ? UNPLUGGED : live || phase === "checking" ? "listen" : "waiting"}
              him={take.him}
              line={take.row}
              live={live}
              seconds={live ? take.seconds : 0}
              end={LINE_MAX_S}
              late={live && LINE_MAX_S - take.seconds <= 3}
              short
            >
              {phase !== "ask" && line ? <Theirs url={url} line={line} checking={!answered} onSound={setHears} /> : null}
            </Stage>
          </div>
          <Feet mic={phase === "ask"} key_={
            <Foot hidden={!answered}><Go key={`${i}${phase}`} ready={answered} after={ON_MS} onClick={next}>{i + 1 >= total ? "See how you did" : "Next one"}</Go></Foot>
          }>
            <RecordKey
              keyRef={take.key}
              stops="Stop, and hear how it went"
              state={live ? "live" : take.state === "opening" ? "opening" : item && canRecord(trouble, online) ? "ready" : "off"}
              over={take.slow ? "Waiting for the mic" : ""}
              onRecord={() => { if (!item || !canRecord(trouble, online)) return; setTrouble(null); take.start(); }}
              onStop={take.stop}
            />
            {live ? <UnderKey name="over" onClick={take.discard}>Start over</UnderKey> : item ? <UnderKey name="skip" onClick={skip}>Skip</UnderKey> : <UnderKey />}
          </Feet>
        </>
      )}
      <p role="status" className="sr-only">{answered && gap ? wholeOf(gap) : wrong ? says : ""}</p>
      {leaving ? (
        <LeaveSheet
          title="Stop here?"
          line="This phrase stays on your list."
          go="Stop"
          stay="Keep going"
          settled={leaving === "yes"}
          onStay={() => { if (leaving === "asked") window.setTimeout(take.goOn, 80); }}
          onGone={() => { if (leaving === "yes") stopHere(); else setLeaving(null); }}
          onLeave={() => setLeaving("yes")}
        />
      ) : null}
    </Flow>
  );
}
const NONE: readonly SayItem[] = [];
/** What is asked of them is small and grey, because the sentence is the page. What came of it is as big as the sentence. */
const ASKS = [18, 17, 16, 15, 14];
const TITLES = [27, 25, 23, 21, 19, 17, 15];

/** Says so while something sounds, and that it has stopped when what was sounding goes. */
function useTell(on: boolean, tell: (on: boolean) => void) {
  useEffect(() => { tell(on); return () => tell(false); }, [on, tell]);
}

/** How they said it the first time, under the sentence it was. It keeps its place while a mic is open, and nothing sounds into that. */
function First({ moment, away, onSound }: { moment: Moment | null | undefined; away: boolean; onSound: (on: boolean) => void }) {
  const sound = useMoment(moment);
  useTell(sound.on, onSound);
  if (moment === null) return null;
  return <div className="say-first" data-away={away ? "" : undefined} inert={away}><HearIt sound={sound} label="Hear how you said it the first time">How you said it</HearIt></div>;
}

/** The line they have just said. Nothing about it is news while he listens back, but that he is. */
function Theirs({ url, line, checking, onSound }: { url: string | null; line: Heard; checking: boolean; onSound: (on: boolean) => void }) {
  const bars = useMemo(() => lineOf(line.levels), [line.levels]);
  const sound = useRecording(url, line.seconds);
  useTell(sound.on, onSound);
  return <div className="stage-player"><Player sound={checking || !url ? { ...sound, none: false, coming: true, failed: 0 } : sound} name="what you said" bars={bars} /></div>;
}

/** What came of it, in the place of what they were asked. */
function Verdict({ good, children }: { good: boolean; children: string }) {
  const el = useRef<HTMLElement | null>(null);
  useEffect(() => { el.current?.focus({ preventScroll: true }); }, []);
  return <OneLine as="h1" sizes={TITLES} className="say-verdict rise" focusRef={(node) => { el.current = node; }} tabIndex={-1} data-good={good ? "" : undefined}>{children}{good ? <span className="land" style={{ animationDelay: `${TICK_MS - 60}ms`, animationFillMode: "backwards" }} aria-hidden="true"><Tick size={24} /></span> : null}</OneLine>;
}

/** The foot of it: the mic for as long as there is something to say, and then the way on, which comes up as the mic goes down. */
function Feet({ mic, key_, children }: { mic: boolean; key_: React.ReactNode; children: React.ReactNode }) {
  const [going, setGoing] = useState(false);
  const was = useRef(mic);
  const last = useRef(children);
  if (mic) last.current = children;
  useLayoutEffect(() => {
    if (was.current === mic) return;
    was.current = mic;
    if (mic || still()) return setGoing(false);
    setGoing(true);
    const id = window.setTimeout(() => setGoing(false), MIC_GOES_MS);
    return () => window.clearTimeout(id);
  }, [mic]);
  return (
    <div className="say-feet">
      {mic ? <div key="mic" className="say-mic">{children}</div> : going ? <div key="mic" className="say-mic" data-out="" inert>{last.current}</div> : null}
      {mic ? null : key_}
    </div>
  );
}

/** How he walks from one place on the line to another (components/rep/Stage.tsx `along`). */
const HIS_WALK = { duration: 420, easing: "cubic-bezier(0.42, 0, 0.3, 1)" };
/**
 * The line and him go down as the mic does, and up again as it comes back. He walks there by
 * himself where he is going to another place on the line (components/rep/Stage.tsx), so then he
 * is left alone; and what they said goes from the row it was made on to the line that plays.
 */
function useFloor(floor: React.RefObject<HTMLDivElement | null>, foot: "mic" | "key", stoodAt: React.RefObject<Box | null>) {
  const last = useRef<{ el: HTMLElement; foot: string; bottom: number; him: string | undefined } | null>(null);
  useLayoutEffect(() => {
    const el = floor.current;
    if (!el) return;
    const him = el.querySelector<HTMLElement>(".stage-him"), bottom = el.getBoundingClientRect().bottom, was = last.current;
    last.current = { el, foot, bottom, him: him?.dataset.at };
    /* one that is new here comes from another screen (`arrive`) */
    if (was?.el !== el || was.foot === foot || still()) return;
    /* walking, he takes his own time, and the line under his feet takes the same */
    const walks = was.him !== him?.dataset.at;
    const move = walks ? HIS_WALK : ride();
    const rides = [{ transform: `translateY(${was.bottom - bottom}px)` }, { transform: "none" }];
    for (const thing of [el.querySelector(".stage-line"), walks ? null : him]) thing?.animate(rides, move);
    const line = el.querySelector<HTMLElement>(".play-line"), from = stoodAt.current;
    stoodAt.current = null;
    if (!line || !from) return;
    const to = boxOf(line);
    line.animate([{ transformOrigin: "0 0", transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})` }, { transformOrigin: "0 0", transform: "none" }], move);
  });
}

/** What travels, travels like this (DESIGN.md, section 8). */
const ride = () => ({ duration: 400, easing: getComputedStyle(document.documentElement).getPropertyValue("--move").trim() || "ease-out" });

/** Where he and the key at the foot are, on the way from one of these screens to the other. */
interface Were { him: Box | null; key: Box | null }
const HIM = ":is(.stage-him, .stands-him)", KEY = ":is(.shelf, .flow-stands) > .key[data-tone='go']";
const whereIs = (flow: HTMLElement | null): Were => { const [him, key] = [HIM, KEY].map((w) => flow?.querySelector(w)); return { him: him ? boxOf(him) : null, key: key ? boxOf(key) : null }; };
function arrive(flow: HTMLElement | null, were: React.RefObject<Were | null>) {
  const was = were.current, [him, key] = [HIM, KEY].map((w) => flow?.querySelector<HTMLElement>(w));
  were.current = null;
  if (!was || still()) return;
  if (him && was.him) {
    /* and the line comes up under his feet */
    const to = boxOf(him), line = flow?.querySelector(".stage-line");
    line?.animate([{ transform: `translateY(${was.him.top + was.him.height - to.top - to.height}px)` }, { transform: "none" }], ride());
    walk(him, was.him);
  }
  if (!key || !was.key) return;
  glide(key, was.key);
  /* what stands under it is not there until the key is off it */
  flow?.querySelector(".stands-says")?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1 }], 360);
}

/** The ticks land one after another, once he is on his way. */
const FIRST_MS = 220;
const EACH_MS = 130;
/** Today's are done: how many, which of them, and the ones they did not say once more, for as long as he can hear them. Where they said none, the title has said what becomes of them, and the rows are only which. */
function End({ queue, results, were, again, onLeave }: { queue: readonly SayItem[]; results: Record<string, Answer>; were: React.RefObject<Were | null>; again: ((which: SayItem[], at: HTMLElement | null) => void) | null; onLeave: () => void }) {
  const flow = useRef<HTMLElement>(null);
  const left = queue.filter((q) => !wasSaid(results[q.swap.key]));
  const said = queue.length - left.length;
  const offers = left.length > 0 && again !== null;
  useLayoutEffect(() => arrive(flow.current, were), [were]);
  useEffect(() => {
    const at = (k: number) => (still() ? 0 : FIRST_MS + k * EACH_MS);
    const offs = Array.from({ length: said }, (_, k) => hapticAt("detent", at(k)));
    /* all of them: it is heard as well */
    if (said > 1 && left.length === 0) { const won = at(said) + 60, sound = playSound("round", { delayS: won / 1000 }); offs.push(hapticAt("roundWon", won), () => sound?.drop()); }
    return () => offs.forEach((off) => off());
    // Once, as it comes up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  let k = 0;
  return (
    <Flow ref={flow} data-say-end="">
      <FlowBar onClose={onLeave} label={BACK} />
      <div className="flow-stands">
        <div className="flow-stands-words">
          <h1 className="topic rise" data-size="m">{endSays(said, queue.length)}</h1>
          <ul className="say-ends" data-say-end-list="">
            {queue.map((q, i) => {
              const theirs = wasSaid(results[q.swap.key]);
              return (
                <li key={q.swap.key} data-said={theirs ? "" : undefined} className="rise" style={{ "--i": i + 1 } as React.CSSProperties}>
                  <b>{curly(q.swap.better)}</b>
                  {theirs ? <span className="say-tick" style={{ animationDelay: `${FIRST_MS + k++ * EACH_MS}ms` }}><Tick size={20} /><span className="sr-only">Said without looking</span></span> : said > 0 ? <span className="say-later">Tomorrow</span> : null}
                </li>
              );
            })}
          </ul>
        </div>
        <StandsOn pose={left.length === 0 ? "celebrate" : said > 0 ? "pleased" : "neutral"} open={offers} says={offers ? <Key tone="quiet" onClick={onLeave}>Done</Key> : null}>
          {offers ? <Key onClick={() => again(left, flow.current)}>{againSays(left.length, queue.length)}</Key> : <Key onClick={onLeave}>Done</Key>}
        </StandsOn>
      </div>
    </Flow>
  );
}

/** Nothing of today's is left. */
function NothingToday({ read, onLeave }: { read: SayRead | null; onLeave: () => void }) {
  const today = dayOf(new Date());
  const ahead = read && nextDue(read.items, today);
  return (
    <Flow>
      <FlowBar onClose={onLeave} label={BACK} />
      <div className="flow-stands">
        <div className="flow-stands-words">
          <h1 className="topic" data-size="m">Nothing to say again today</h1>
          {ahead ? <p className="tip mt-1.5">{nextTestLine(ahead, today)}.</p> : null}
        </div>
        <StandsOn pose="asleep"><KeyLink href={todayHrefHere()}>Talk for a minute</KeyLink></StandsOn>
      </div>
    </Flow>
  );
}
