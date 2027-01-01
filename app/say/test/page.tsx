"use client";

/**
 * Today's few, out loud (DECISIONS #507). Each is their own sentence from their own
 * recording with the better words in it. They read it, and as the mic opens the better
 * words go down through a rule and leave their first letters standing: it is theirs to
 * remember. The answer brings them up again.
 *
 * It is one screen from the first sentence to the last, and it is the recorder's own
 * (components/rep/Room.tsx `Booth`): the sentence over it is the page's one thing, and in
 * the booth are the line and the key with the time there is for one round it. Nothing in
 * it moves from Talk to the answer. Before they talk the row holds how they said it the
 * first time, unlit, and in the corner the clock will have is the key that plays that, and
 * lights it. What they say now stands up on the same row and spreads out to be all of it,
 * and where Talk and Stop were is the key that plays it, with the better words over the
 * moment they said them. He is not on it: he is the page after the last of them.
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
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { glide } from "@/components/hostile/moves";
import { useTake, type Heard, type Taken } from "@/components/hostile/use-take";
import { MicBlocked, useMicBlock } from "@/components/PermissionHelp";
import { boxOf, type Box } from "@/components/press/carry";
import { Flow, FlowBar, Foot, Go } from "@/components/press/Flow";
import { Key, KeyLink } from "@/components/press/Key";
import { HearIt, Player, useAlong, useRecording } from "@/components/press/Player";
import { Tick } from "@/components/press/icons";
import { SLOTS } from "@/components/press/Line";
import { still } from "@/components/press/still";
import { LeaveSheet } from "@/components/rep/LeaveSheet";
import { RecordKey, UnderKey } from "@/components/rep/Minute";
import { Booth } from "@/components/rep/Room";
import { Stage } from "@/components/rep/Stage";
import { OneLine, Sentence } from "@/components/say/parts";
import { useMoment, useMoments, type Ask } from "@/components/say/useMoments";
import { SupportSheet } from "@/components/SupportSheet";
import { ErrorState, useStuck } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { StandsOn } from "@/components/ui/StandsOn";
import { anotherWay } from "@/lib/another-way";
import { backRetraces, goBack } from "@/lib/back";
import { ENVELOPE_RATE } from "@/lib/envelope";
import { hapticAt } from "@/lib/haptics";
import { readable } from "@/lib/load";
import { playedLine, type PlayedWord } from "@/lib/player-line";
import { clock } from "@/lib/rep-screen";
import type { Moment } from "@/lib/say-moment";
import { afterTest, dayOf, nextDue, nextTestLine, sayLists, type LineCheck } from "@/lib/say";
import { fetchSay, heldSay, saveSwapState, type SayItem, type SayRead } from "@/lib/say-store";
import { LISTENING, READ_IT, againSays, answerSays, around, canRecord, endSays, gapOf, keptAs, shortHeard, troubleSays, wasSaid, wholeOf, type Answer, type Trouble } from "@/lib/say-view";
import { playSound } from "@/lib/sound";
import { sessionToken } from "@/lib/supabase-browser";
import { needsSupport } from "@/lib/support-line";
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

  /** what they said sounds like somebody thinking of harming themselves (lib/support-line.ts) */
  const [support, setSupport] = useState(false);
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
      /* Words like those are not an answer to anything: they are never read back, right or wrong, and the way on is out of here */
      if (needsSupport(body.text)) { setLine(null); setPhase("ask"); return setSupport(true); }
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
  /* What is on the row before they talk: how they said it the first time, and where no sound of that was kept the shape of the sentence, from its words. Until it is known which, dots. */
  const first = item ? at.get(item.swap.key) : undefined, gap = item && gapOf(item.swap.sentence ? around(item.swap.sentence, item.swap.said) : null, item.swap.said, item.swap.better);
  const whole = gap && wholeOf(gap);
  const shape = useMemo(() => (first ? { bars: first.bars, quiets: NO_QUIETS } : first === null && whole ? shapeOf(whole) : null), [first, whole]);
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

  /* From the last of them to how they did, and from there to another go: the key, and the booth over it, go from where they were. */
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

  const wrong = live || phase !== "ask" ? null : !online ? "offline" : trouble;
  const title = answered && item ? answerSays(phase, item.swap.said, check) : null;
  const says = title ?? (wrong ? troubleSays(wrong, rests && backAt(rests, new Date()).replace(/^at /, "")) : phase === "checking" ? LISTENING : READ_IT);
  return (
    <Flow ref={flow} data-live={live || take.state === "opening" ? "" : undefined}>
      <div hidden data-say-walk={take.blocked ? "blocked" : live ? "recording" : (wrong ?? phase)} data-say-result={answered ? phase : undefined} />
      {mic ? <MicBlocked {...mic} onAgain={take.start} onLeave={leave} leaveLabel={BACK} /> : (
        <>
          <FlowBar onClose={leave} label={live ? "Stop here" : BACK}>{total > 1 ? <p className="say-no">{i + 1} of {total}</p> : null}</FlowBar>
          <div className="say-words">
            {/* What there is to do, and then what came of it, in one place over the sentence. The answer takes the focus as it lands, so a screen reader starts there and Tab goes on to the keys. */}
            {title
              ? <Verdict key={phase} good={good}>{title}</Verdict>
              : <OneLine key={says} as="h1" sizes={ASKS} className={`say-asks ${says === READ_IT ? "" : "rise"}`} data-wrong={wrong ? "" : undefined}>{says}</OneLine>}
            {gap && item
              ? <div key={item.swap.key} className={i ? "rise" : undefined}><Sentence gap={gap} show={live || phase === "checking" ? "blank" : answered ? "told" : "read"} /></div>
              : <div aria-hidden="true"><Skeleton type="say-sentence" lines={["94%", "88%", "46%"]} /></div>}
          </div>
          <Booth className={`rec-booth say-booth${i > 0 || go || trouble ? " say-back" : ""}`} rings>
            {gap && item ? <First key={item.swap.key} moment={first} said={item.swap.said} row={take.row} away={take.state !== "ready" || phase === "checking" || (first === null && phase !== "ask")} /> : null}
            <Stage line={take.row} shape={live ? null : shape} live={live} seconds={live ? take.seconds : 0} end={LINE_MAX_S} late={live && LINE_MAX_S - take.seconds <= 3} short over={take.slow ? "Waiting for the mic" : ""}>
              {phase !== "ask" && line ? <Theirs url={url} line={line} checking={!answered} stoodAt={stoodAt} words={phase === "said" && item && check?.at != null ? { text: item.swap.better, at: check.at } : null} /> : null}
            </Stage>
            {phase === "ask" ? (
              <RecordKey
                keyRef={take.key}
                stops="Stop, and hear how it went"
                state={live ? "live" : take.state === "opening" ? "opening" : item && canRecord(trouble, online) ? "ready" : "off"}
                minute={{ seconds: live ? take.seconds : 0, of: LINE_MAX_S }}
                onRecord={() => { if (!item || !canRecord(trouble, online)) return; setTrouble(null); take.start(); }}
                onStop={take.stop}
              />
            ) : <div className="say-plays" />}
          </Booth>
          <div className="say-feet">
            {phase !== "ask" ? <Foot hidden={!answered}><Go key={`${i}${phase}`} ready={answered} after={ON_MS} onClick={next}>{i + 1 >= total ? "See how you did" : "Next one"}</Go></Foot>
              : live ? <UnderKey name="over" onClick={take.discard}>Start over</UnderKey> : item ? <UnderKey name="skip" onClick={skip}>Skip</UnderKey> : <UnderKey />}
          </div>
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
      {support ? <SupportSheet back="say" onClose={onLeave} /> : null}
    </Flow>
  );
}
const NONE: readonly SayItem[] = [];
const NO_QUIETS: ReadonlySet<number> = new Set();
/** A sentence nobody has said yet, as the recorder draws its own (components/rep/Warmup.tsx): a hump a word, as long as it takes to say. One word by itself is over in a moment, and is not the whole row. */
function shapeOf(sentence: string) {
  let at = 0;
  const words = sentence.split(/\s+/).map((text): PlayedWord => { const w = { text, at, len: 0.14 + text.length * 0.05 }; at += w.len + 0.05; return w; });
  return playedLine({ seconds: at, over: 1.6, words });
}
/** More letters than this and what they said is set a step smaller, so it is two lines at the most in the corner. */
const LONG = 28;
/** What is asked of them is small and grey, because the sentence is the page. What came of it is as big as the sentence. */
const ASKS = [17, 16, 15, 14];
const TITLES = [30, 28, 26, 24, 22, 20, 18, 16, 15];

/** How they said it the first time, in the corner of the booth that the clock has while they talk: a key that plays it, and lights it on the row as it goes; or where no sound of it was kept the words, struck through as they are on the list. Its place is kept, and nothing sounds into an open mic. */
function First({ moment, said, row, away }: { moment: Moment | null | undefined; said: string; row: RefObject<HTMLDivElement | null>; away: boolean }) {
  const sound = useMoment(moment);
  /* not one of the places there are: the row was the last phrase's as well, so the first look at it takes off whatever of that is still lit */
  const lit = useRef(-2);
  useAlong(sound, (where) => {
    const far = sound.on ? Math.floor((where / sound.seconds) * SLOTS) : -1;
    if (far === lit.current) return;
    lit.current = far;
    [...(row.current?.children ?? [])].forEach((place, i) => place.toggleAttribute("data-heard", i <= far));
  });
  return (
    <div className="say-first" data-away={away ? "" : undefined} inert={away}>
      {moment === null ? <p data-long={said.length > LONG ? "" : undefined}><span className="sr-only">You said </span><s>{curly(said)}</s></p> : <HearIt sound={sound} label="Hear how you said it the first time">How you said it</HearIt>}
    </div>
  );
}

/**
 * The line they have just said, where the row of dots was and as tall: what stood up on that
 * spreads out to be all of it. Its key is where Stop was. Where they said the better words it
 * is green, and those words stand over it on a pole: that is the moment, and he heard it there.
 */
function Theirs({ url, line, checking, stoodAt, words }: { url: string | null; line: Heard; checking: boolean; stoodAt: RefObject<Box | null>; /** the better words, and the second they were said at */ words: { text: string; at: number } | null }) {
  const el = useRef<HTMLDivElement>(null);
  const bars = useMemo(() => lineOf(line.levels), [line.levels]);
  /* the clock's seconds are whole ones, and a phrase is over in two or three: where a word is on the line is worked out from how long there was something to hear */
  const seconds = line.levels.length / ENVELOPE_RATE || line.seconds;
  const sound = useRecording(url, seconds);
  useLayoutEffect(() => {
    const row = el.current?.querySelector<HTMLElement>(".play-line"), from = stoodAt.current;
    stoodAt.current = null;
    if (!row || !from || still()) return;
    const to = boxOf(row);
    row.animate([{ transformOrigin: "0 0", transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})` }, { transformOrigin: "0 0", transform: "none" }], ride());
  }, [stoodAt]);
  const [text, at] = [words && shortHeard(words.text), words && Math.min(words.at, seconds)];
  const said = useMemo(() => (text === null || at === null ? undefined : [{ text, at, kind: "point" as const }]), [text, at]);
  const place = at === null ? 0 : Math.min(SLOTS - 1, Math.floor((at / seconds) * SLOTS));
  return (
    <>
      {/* it is one clock from Talk to the answer, stopped at how long that was, and then the corner is the first time's again */}
      {checking ? <p className="clock" data-on="" aria-hidden="true">{clock(line.seconds)}</p> : null}
      <div ref={el} className="stage-player" style={{ "--at": (place + 0.5) / SLOTS, "--up": bars[place] } as CSSProperties}>
        <Player sound={checking || !url ? { ...sound, none: false, coming: true, failed: 0 } : sound} name="what you said" bars={bars} words={said} />
      </div>
    </>
  );
}

/** What came of it, in the place of what they were asked. */
function Verdict({ good, children }: { good: boolean; children: string }) {
  const el = useRef<HTMLElement | null>(null);
  useEffect(() => { el.current?.focus({ preventScroll: true }); }, []);
  return <OneLine as="h1" sizes={TITLES} className="say-verdict rise" focusRef={(node) => { el.current = node; }} tabIndex={-1} data-good={good ? "" : undefined}>{children}{good ? <span className="land" style={{ animationDelay: `${TICK_MS - 60}ms`, animationFillMode: "backwards" }} aria-hidden="true"><Tick size={24} /></span> : null}</OneLine>;
}

/** What travels, travels like this (DESIGN.md, section 8). */
const ride = () => ({ duration: 400, easing: getComputedStyle(document.documentElement).getPropertyValue("--move").trim() || "ease-out" });

/** Where the key at the foot and the booth over it are, on the way from one of these screens to the other. */
interface Were { key: Box | null; booth: Box | null }
const KEY = ":is(.shelf, .flow-stands) > .key[data-tone='go']", BOOTH = ":is(.say-booth > .booth-fill, .stands-booth)";
const whereIs = (flow: HTMLElement | null): Were => { const [key, booth] = [KEY, BOOTH].map((w) => flow?.querySelector(w)); return { key: key ? boxOf(key) : null, booth: booth ? boxOf(booth) : null }; };
/** The booth they talked in is the one he stands in front of after the last of them, and the key at its foot is one key: both go from where they were, and he comes up from behind the key. */
function arrive(flow: HTMLElement | null, were: RefObject<Were | null>) {
  const was = were.current, [key, booth, him] = [KEY, BOOTH, ".stands-him"].map((w) => flow?.querySelector<HTMLElement>(w));
  were.current = null;
  if (!was || still()) return;
  if (booth && was.booth?.width) edgesFrom(booth, was.booth);
  if (him) {
    him.animate([{ transform: "translateY(100%)" }, { transform: "none" }], ride());
    him.parentElement?.animate([{ clipPath: OVER_KEY }, { clipPath: OVER_KEY }], ride());
  }
  if (!key || !was.key) return;
  glide(key, was.key);
  /* what stands under it is not there until the key is off it */
  flow?.querySelector(".stands-says")?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1 }], 360);
}
/** nothing of him is seen under the top of the key he comes up from behind */
const OVER_KEY = "inset(-100vh -100vw 0)";
/** A panel whose edges go from where they were: it is another size, and what is drawn on it is not stretched. One of the two is held by its margins, the other by its own four sides (app/globals.css `.stands-booth`, app/look/recorder.css `.booth-fill`). */
function edgesFrom(el: HTMLElement, was: Box) {
  const to = boxOf(el), side = el.matches(".stands-booth") ? "margin-" : "", now = getComputedStyle(el);
  const off = { top: was.top - to.top, left: was.left - to.left, right: to.left + to.width - was.left - was.width, bottom: to.top + to.height - was.top - was.height };
  const at = (k: number) => Object.fromEntries(Object.entries(off).map(([edge, by]) => [side ? `margin${edge[0].toUpperCase()}${edge.slice(1)}` : edge, `${(side ? parseFloat(now.getPropertyValue(side + edge)) || 0 : 0) + by * k}px`]));
  el.animate([at(1), at(0)], ride());
}

/** The ticks land one after another, once the number is up. */
const FIRST_MS = 220;
const EACH_MS = 130;
/** Today's are done: how many, as the biggest thing on the page, which of them, and the ones they did not say once more, for as long as he can hear them. Where they said none, the title has said what becomes of them, and the rows are only which. */
function End({ queue, results, were, again, onLeave }: { queue: readonly SayItem[]; results: Record<string, Answer>; were: RefObject<Were | null>; again: ((which: SayItem[], at: HTMLElement | null) => void) | null; onLeave: () => void }) {
  const flow = useRef<HTMLElement>(null);
  const left = queue.filter((q) => !wasSaid(results[q.swap.key]));
  const said = queue.length - left.length;
  /* "1 of 3, without looking": the figure, what it is out of, and what it is */
  const [count, how] = endSays(said, queue.length).split(", ");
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
    <Flow ref={flow} data-say-end={offers ? "again" : ""}>
      <FlowBar onClose={onLeave} label={BACK} />
      <div className="flow-stands">
        <div className="flow-stands-words">
          {how
            ? <h1 className="say-count rise"><b className="huge">{said}</b><span className="say-of">{count.slice(String(said).length)}</span><span className="sr-only">, </span><span className="say-how">{how}</span></h1>
            : <h1 className="say-title rise">{count}</h1>}
          <ul className="say-ends" data-say-end-list="">
            {queue.map((q, i) => {
              const theirs = wasSaid(results[q.swap.key]);
              return (
                <li key={q.swap.key} data-said={theirs ? "" : undefined} className="rise" style={{ "--i": i + 1 } as CSSProperties}>
                  <b>{curly(q.swap.better)}</b>
                  {theirs ? <span className="say-tick" style={{ animationDelay: `${FIRST_MS + k++ * EACH_MS}ms` }}><Tick size={24} /><span className="sr-only">Said without looking</span></span> : said > 0 ? <span className="say-later">Tomorrow</span> : null}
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
          <h1 className="say-title">Nothing to say again today</h1>
          {ahead ? <p className="tip mt-1.5">{nextTestLine(ahead, today)}.</p> : null}
        </div>
        <StandsOn pose="asleep"><KeyLink href={todayHrefHere()}>Talk for a minute</KeyLink></StandsOn>
      </div>
    </Flow>
  );
}
