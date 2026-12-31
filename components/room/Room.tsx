"use client";

/**
 * The practice interview (#475, app/interview): a scene, played. lib/room-script.ts
 * holds what is said and components/room/RoomArt.tsx draws where.
 *
 *   door      the room behind its glass, what he wants said over it, and one key
 *   scene     the glass has opened out to the whole phone. His lines stream into
 *             his bubble; your turns open the mic
 *   ending    Demos stands on the edge of the desk and says how it went, and the key
 *             under him is up from his first word: pressed, he stops and it goes
 *   blocked   there is no mic to hear anybody with, so nobody is turned down: it is the
 *             page the whole app has for that (components/PermissionHelp.tsx)
 *
 * The cross is where it was at the door from the first frame to the last, microphone
 * open or not: your turn is when somebody on a train wants it. There is one moment
 * without it, in the iPhone app and only the first time: a screen of ours that says why
 * and also has a way out may not stand right before iOS's own question about the mic
 * (App Review, 5.1.1(iv)), so it steps out until that has been answered.
 *
 * Everything that is not the drawing lives here: the asks the key carries, the
 * script's timing, the streamed text and its pops, the mic and its level, the
 * verdict. No server is called, nothing is recorded and nothing is sent. The mic
 * is open for your turns and for nothing else (lib/room-media.ts).
 */

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { Demos } from "@/components/demos/Demos";
import { MicBlocked, useMicBlock, type MicBlock } from "@/components/PermissionHelp";
import { Bubble } from "@/components/press/Bubble";
import { comeFrom } from "@/components/press/carry";
import { Flow, FlowBar, Foot } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { Line as VoiceLine, SLOTS } from "@/components/press/Line";
import { still } from "@/components/press/still";
import { setAudioSession } from "@/lib/audio-session";
import { closeIntroSound, unlockIntroSound } from "@/lib/intro-sound";
import { isNativeApp } from "@/lib/native";
import { askMic, askMotion, openMic, whenVisible, type Ask } from "@/lib/room-media";
import { Under } from "@/components/result/Under";
import { INTERVIEW, ROOM_COPY, keptHim, ruleOf, saysNow, type RoomBeat, type RoomMood } from "@/lib/room-script";
import { createPopper, type Popper } from "@/lib/room-sound";
import { createVoiceGate, roomTimes, roomVerdict, type LevelSample, type TurnTrace } from "@/lib/room-verdict";
import { stepFor } from "@/lib/talk";
import { holdFor, planStream, playStream, type StreamPlan } from "@/lib/text-stream";
import { todayHrefHere } from "@/lib/today-here";
import { HisBubble, type Line } from "./HisBubble";
import type { RoomArtProps } from "./RoomArt";
import { TiltedArt, createTiltStore, useRoomTilt } from "./tilt";

/** The frame opening out, before his first line. */
const ENTER_MS = 900;
const OPEN_MS = 620;
/** the way everything that travels across a screen here travels (components/press/Walk.tsx) */
const TRAVEL = "cubic-bezier(0.5, 0, 0.18, 1)";
/** Between your turn ending and his next line. */
const AFTER_TURN_MS = 650;
/**
 * In the app, "Your turn" standing before the mic is asked for: most of its rise
 * and all of reduced motion's fade, so iOS's prompt comes up over the panel that
 * says why, not over one still arriving.
 */
const TURN_ASK_MS = 320;
/** The foot of the screen coming up with Demos on it, before he speaks. */
const DEMOS_IN_MS = 620;
/** What was at the door, going. */
const DOOR_FADE_MS = 200;
/** The panel going back down. */
const PANEL_OUT_MS = 200;

type Stage = "door" | "scene" | "ending";
/** A turn heard. `spoke`: there was a voice in it. `cut`: the page was put away before it ended. */
type Heard = { trace: TurnTrace; spoke: boolean; cut: boolean };

/** How many times he has been sold his pen since the app was opened: from the second on he has more to say. */
let goes = 0;

/** A store that never changes: read once per render, from the phone after hydration. */
const unchanging = () => () => {};

const script = INTERVIEW;

export function Room() {
  const router = useRouter();
  /* Read from the phone, never in the server's frame: the door is drawn by the
     server and hydrated, so both start from the server's answer. */
  const reduced = useSyncExternalStore(unchanging, still, () => false);
  const [store] = useState(createTiltStore);
  const frame = useRef<HTMLDivElement>(null);
  const recentre = useRoomTilt(store, frame, reduced);
  /* The card they pressed is the wall of his office: it grows to be the picture of it, he is in it when it is there, and only then is anything said (app/globals.css). */
  useLayoutEffect(() => comeFrom("cover", frame.current), []);

  const [stage, setStage] = useState<Stage>("door");
  const [doorGoing, setDoorGoing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  /** the last page's main key was pressed: it stays down in its own colour */
  const [on, setOn] = useState(false);
  const [who, setWho] = useState<RoomArtProps["who"]>(null);
  const [mood, setMood] = useState<RoomMood>("idle");
  const [his, setHis] = useState<Line | null>(null);
  const [beat, setBeat] = useState<string>("door");
  const [turn, setTurn] = useState<string | null>(null);
  const [mic, setMic] = useState<Ask | "asking" | null>(null);
  const [said, setSaid] = useState("");
  /** What Demos has to say, and how much of it he has got to. */
  const [demos, setDemos] = useState<{ lines: readonly string[]; upTo: number; /** how long they kept him, once he has said the rest */ fact: string | null; froze: boolean }>({ lines: [], upTo: 0, fact: null, froze: false });
  const [talking, setTalking] = useState(false);
  const [ready, setReady] = useState(false);
  /** the phone said no, or has none */
  const [noMic, setNoMic] = useState<MicBlock | null>(null);
  const [asking, setAsking] = useState(false);
  const blocked = useMicBlock(noMic, asking);
  /** iOS is about to ask about the mic, or is asking */
  const [iosAsks, setIosAsks] = useState(false);

  const popper = useRef<Popper | null>(null);
  const abort = useRef<AbortController | null>(null);
  /* Ends the turn now: Done, leaving, or the page put away ("hidden"). */
  const endTurn = useRef<((why?: "hidden") => void) | null>(null);
  const row = useRef<HTMLDivElement>(null);
  const doneKey = useRef<HTMLButtonElement>(null);
  const onKey = useRef<HTMLButtonElement>(null);
  const keys = useRef(0);
  /* Finishes the line streaming now, if one is (#501). */
  const finishLine = useRef<(() => void) | null>(null);

  /* Leaving, by any door: every timer, the mic and the sound let go. */
  useEffect(
    () => () => {
      abort.current?.abort();
      popper.current?.close();
      popper.current = null;
      setAudioSession("auto");
      closeIntroSound();
    },
    []
  );

  /* A hidden page ends a turn rather than listening to a pocket, and the
     mic with it; the scene waits for the page to come back (`direct`),
     and the turn cut short is asked again then. */
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") endTurn.current?.("hidden");
    };
    const onPageHide = () => endTurn.current?.("hidden");
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, []);

  /* Someone who came in from the keyboard is handed the one control as it
     comes: Done for each turn, then the way on. A finger is not: a ring drawn
     round a key nobody reached for reads as a fault. */
  const fromKeys = useRef(false);
  useEffect(() => {
    if (ready && fromKeys.current) onKey.current?.focus({ preventScroll: true });
  }, [ready]);

  const leave = (to = "/games") => {
    if (leaving) return;
    abort.current?.abort();
    endTurn.current?.();
    setLeaving(true);
    router.push(to);
  };

  /**
   * A line, streamed chunk by chunk with a pop under each. A press anywhere
   * while it streams finishes it at once (#501): the rest of the words land
   * together, without their pops, and the line is still held its reading time
   * before the scene moves on.
   */
  const stream = (text: string, signal: AbortSignal) =>
    new Promise<StreamPlan>((resolve) => {
      const plan = planStream(text, { reduced });
      const shown = (n: number) => setHis((h) => (h ? { ...h, shown: n } : h));
      setHis({ key: ++keys.current, plan, shown: 0 });
      setSaid(text);
      let over = false;
      const end = () => {
        if (over) return;
        over = true;
        finishLine.current = null;
        resolve(plan);
      };
      const stop = playStream(
        plan,
        (i) => {
          shown(i + 1);
          popper.current?.pop("him");
        },
        end
      );
      finishLine.current = () => {
        stop();
        shown(plan.chunks.length);
        end();
      };
      signal.addEventListener("abort", () => { stop(); end(); }, { once: true });
    });

  const sleep = (ms: number, signal: AbortSignal) =>
    new Promise<void>((resolve) => {
      const t = setTimeout(resolve, ms);
      signal.addEventListener("abort", () => { clearTimeout(t); resolve(); }, { once: true });
    });

  /**
   * One turn: the mic open, its level read every frame, until the turn
   * ends. `cut` when the page was put away mid-turn: what was heard is
   * dropped and the turn is asked again once the page is back.
   */
  const listen = (b: Extract<RoomBeat, { kind: "turn" }>, signal: AbortSignal): Promise<Heard | null> =>
    openMic(popper.current?.context ?? null).then(
      (m) =>
        new Promise<Heard | null>((resolve) => {
          if (signal.aborted) {
            m.close();
            resolve(null);
            return;
          }
          /* Put away while the phone was opening the mic: let it go again
             before a frame is heard, and ask for the turn once back. */
          if (document.visibilityState === "hidden") {
            m.close();
            resolve({ trace: { samples: [] }, spoke: false, cut: true });
            return;
          }
          const rule = ruleOf(b);
          const gate = createVoiceGate(rule);
          const samples: LevelSample[] = [];
          const t0 = performance.now();
          let raf = 0;
          let over = false;
          let spoke = false;
          const finish = (why?: "hidden") => {
            if (over) return;
            over = true;
            cancelAnimationFrame(raf);
            m.close();
            endTurn.current = null;
            setTurn(null);
            resolve({ trace: { samples }, spoke, cut: why === "hidden" });
          };
          endTurn.current = finish;
          signal.addEventListener("abort", () => finish(), { once: true });
          setTurn(b.id);
          setSaid(ROOM_COPY.yourTurn);
          /* The row stands for the longest a turn can be. A place stands up as
             tall as the loudest thing said in it, the way the recorder's does,
             and nothing of it is kept once the turn is over. */
          let at_ = -1;
          let tall = 0;
          const tick = () => {
            const at = performance.now() - t0;
            const level = m.level();
            samples.push({ at, level });
            const g = gate.push(level, at);
            spoke = g.started;
            const place = Math.min(SLOTS - 1, Math.floor((at / rule.capMs) * SLOTS));
            if (place !== at_) { at_ = place; tall = 0; }
            tall = Math.max(tall, g.voiced ? 0.16 + 0.84 * g.meter : 0);
            const bar = row.current?.children[place] as HTMLElement | undefined;
            if (bar) {
              bar.dataset.up = "";
              bar.style.setProperty("--h", tall.toFixed(3));
            }
            if (g.ended) return finish();
            raf = requestAnimationFrame(tick);
          };
          raf = requestAnimationFrame(tick);
        }),
      () => null
    );

  /**
   * The scene, beat by beat, then Demos. `keyAsk` is the mic asked inside the
   * press that opened the room (the web); null in the app, where the first turn
   * asks for it.
   */
  const direct = async (keyAsk: Promise<Ask> | null, go: number, signal: AbortSignal) => {
    await sleep(reduced ? 300 : ENTER_MS, signal);
    const traces: TurnTrace[] = [];
    /** they have said something, at some turn */
    let spoke = false;
    /* The mic's answer, when it comes: the first line streams while the
       phone is still asking, and only a turn waits for it. */
    const asked: { answer: Ask | null; pending: Promise<Ask> | null } = { answer: null, pending: null };
    const ask = (p: Promise<Ask>) => {
      asked.pending = p;
      void p.then((a) => {
        asked.answer = a;
        setMic(a);
        setIosAsks(false);
        /* The prompt's stream is let go: the pops follow the switch again. */
        setAudioSession("ambient");
      });
    };
    /* Nobody is turned down for a turn they never had: with no mic it stops here, and the page is about that. */
    const nobody = async (missing: boolean) => {
      setTurn(null);
      setWho(null);
      setMic(missing ? "unavailable" : "denied");
      await sleep(PANEL_OUT_MS, signal);
      if (!signal.aborted) setNoMic({ missing });
    };
    if (keyAsk) ask(keyAsk);
    for (const b of script.beats) {
      /* A phone put away waits here: nothing streams to a pocket. */
      await whenVisible(document, signal);
      if (signal.aborted) return;
      setBeat(b.id);
      if (b.kind === "line") {
        const now = saysNow(b, { spoke: spoke || !traces.length, go });
        setMood(now.mood);
        setWho("interviewer");
        const plan = await stream(now.text, signal);
        setWho(null);
        await sleep(plan.holdMs, signal);
        continue;
      }
      setMood(b.mood);
      /*
       * The app's first turn (C11 of the App Store plan; App Review
       * 5.1.1(iv)): "Your turn" rises, then the mic is asked for, so
       * iOS's prompt stands over the panel that says why. Done pressed
       * while it asks ends the turn before it begins.
       */
      const early = { done: false };
      if (!asked.pending) {
        /* on the page before the wait begins, however busy the phone is */
        flushSync(() => {
          setIosAsks(isNativeApp());
          setWho("you");
          setTurn(b.id);
          setSaid(ROOM_COPY.yourTurn);
        });
        endTurn.current = (why) => {
          if (why !== "hidden") early.done = true;
        };
        await sleep(TURN_ASK_MS, signal);
        await whenVisible(document, signal);
        if (signal.aborted) return;
        setMic("asking");
        ask(askMic());
      }
      const a = asked.answer ?? (await asked.pending!);
      if (signal.aborted) return;
      endTurn.current = null;
      if (a !== "granted") return nobody(a === "unavailable");
      setWho("you");
      let got: Heard | null;
      if (early.done) {
        setTurn(null);
        got = { trace: { samples: [] }, spoke: false, cut: false };
      } else {
        got = await listen(b, signal);
      }
      /* Put away mid-turn: the mic closed with the page, and the turn is
         asked again, whole, once the page is back. */
      while (got?.cut && !signal.aborted) {
        await whenVisible(document, signal);
        if (signal.aborted) return;
        got = await listen(b, signal);
      }
      setWho(null);
      if (signal.aborted) return;
      if (!got) return nobody(true);
      traces.push(got.trace);
      spoke ||= got.spoke;
      await sleep(AFTER_TURN_MS, signal);
    }
    await whenVisible(document, signal);
    if (signal.aborted) return;

    /* Demos steps up. What he will say is known before he says it, so its
       room is held from the first frame and nothing moves as he talks. */
    const times = roomTimes(traces), fact = keptHim(times), froze = times.froze;
    const lines = froze ? [script.froze] : [script.verdict[roomVerdict(traces)], ...script.after];
    setDemos({ lines, upTo: 0, fact, froze });
    setBeat("demos");
    setWho(null);
    setStage("ending");
    await sleep(reduced ? 200 : DEMOS_IN_MS, signal);
    for (let k = 0; k < lines.length; k++) {
      await whenVisible(document, signal);
      if (signal.aborted) return;
      setDemos({ lines, upTo: k + 1, fact, froze });
      setSaid(lines[k]);
      /* the way on is up from his first word: whoever reads faster than he talks goes */
      setReady(true);
      const n = lines[k].split(/\s+/).length;
      await sleep((reduced ? 0 : stepFor(n) * n) + (k < lines.length - 1 ? holdFor(lines[k]) : 260), signal);
    }
    if (signal.aborted || !fact) return;
    setDemos({ lines, upTo: lines.length + 1, fact, froze });
    setSaid(fact);
  };

  /**
   * Inside the press: the sound and the tilt asked, the mic on the web, then the
   * scene. In the iPhone app the mic waits for "Your turn" (`direct`), because App
   * Review wants the reason for it on the screen as it is asked for (5.1.1(iv)).
   * The tilt still needs this press, and the app grants it without a prompt
   * (Capacitor answers WebKit's ask); the mic needs no gesture in WebKit, and its
   * prompt is iOS's own.
   */
  const enter = (e: MouseEvent) => {
    /* No finger and no mouse: it was a keyboard, or somebody's screen reader. */
    fromKeys.current = e.detail === 0;
    popper.current ??= createPopper(unlockIntroSound());
    popper.current.wake();
    const micAnswer = isNativeApp() ? null : askMic();
    void askMotion();
    play(micAnswer);
  };
  /** Try again, on the page that says there is no mic: asked for inside the press, and the scene from the top once there is one. */
  const tryMic = async () => {
    setNoMic(null);
    setAsking(true);
    const answer = await askMic();
    setAsking(false);
    setAudioSession("ambient");
    if (answer === "granted") play(Promise.resolve(answer));
    else setNoMic({ missing: answer === "unavailable" });
  };
  const play = (micAnswer: Promise<Ask> | null) => {
    setMic(micAnswer ? "asking" : null);
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    recentre();
    if (stage === "door") {
      const room = frame.current?.querySelector("[data-room-stage]");
      was.current = frame.current && room ? { frame: frame.current.getBoundingClientRect(), room: room.getBoundingClientRect() } : null;
      setDoorGoing(true);
      window.setTimeout(() => setDoorGoing(false), DOOR_FADE_MS);
    }
    setHis(null);
    setNoMic(null);
    setReady(false);
    setOn(false);
    setMood("idle");
    setStage("scene");
    setBeat("enter");
    void direct(micAnswer, ++goes, ctl.signal);
  };

  /*
   * Stepping in: the frame opens out to the edges of the phone and the room comes
   * up to its own size, from exactly where both were. The art fills whatever holds
   * it, so what is behind the frame before and after is the same picture.
   */
  const was = useRef<{ frame: DOMRect; room: DOMRect } | null>(null);
  useLayoutEffect(() => {
    const el = frame.current;
    const from = was.current;
    was.current = null;
    const room = el?.querySelector("[data-room-stage]");
    if (!el || !room || !from || reduced || typeof el.animate !== "function") return;
    const [to, at] = [el.getBoundingClientRect(), room.getBoundingClientRect()];
    const x = from.room.left + from.room.width / 2 - (at.left + at.width / 2);
    const y = from.room.top + from.room.height / 2 - (at.top + at.height / 2);
    const how = { duration: OPEN_MS, easing: TRAVEL };
    el.animate([{ clipPath: `inset(${from.frame.top - to.top}px ${to.right - from.frame.right}px ${to.bottom - from.frame.bottom}px ${from.frame.left - to.left}px round 16px)` }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }], how);
    room.animate([{ transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(${from.room.width / at.width})` }, { transform: "translate(-50%, -50%) scale(1)" }], how);
  }, [stage, reduced]);

  /* What comes up at the foot may be taller than the desk is low, so the room goes up with it until whoever stands on the desk is over the edge of it. */
  const foot = useRef<HTMLDivElement>(null);
  const [tall, setTall] = useState(0);
  useLayoutEffect(() => { setTall(stage === "ending" ? foot.current?.offsetHeight ?? 0 : 0); }, [stage, demos.lines]);

  /* The panel is still there while it goes back down. */
  const [panel, setPanel] = useState<{ id: string; out: boolean } | null>(null);
  const standing = panel !== null && !panel.out;
  useEffect(() => {
    if (standing && fromKeys.current) doneKey.current?.focus({ preventScroll: true });
  }, [standing]);
  useEffect(() => {
    if (turn) return setPanel({ id: turn, out: false });
    setPanel((p) => (p ? { ...p, out: true } : p));
    const t = window.setTimeout(() => setPanel(null), PANEL_OUT_MS);
    return () => window.clearTimeout(t);
  }, [turn]);

  const talk = () => { setOn(true); leave(todayHrefHere()); };
  const door = stage === "door";
  if (blocked) return (
    <Flow><MicBlocked {...blocked} onAgain={() => void tryMic()} onLeave={() => leave()} leaveLabel={ROOM_COPY.out} /></Flow>
  );
  return (
    <Flow
      className="room"
      /* A press anywhere finishes the line streaming (#501). Capture, so one on
         the cross finishes it on its way. */
      onPointerDownCapture={() => finishLine.current?.()}
      data-stage={stage}
      data-beat={beat}
      data-turn={turn ?? undefined}
      data-mic={mic ?? undefined}
      data-live={turn ? "" : undefined}
      style={{ "--panel": `${tall}px` } as CSSProperties}
    >
      <h1 className="sr-only">{script.name}</h1>
      {/* Every line, once, whole, as it begins. */}
      <p className="sr-only" aria-live="polite" aria-atomic="true">{said}</p>
      <div className="room-bar"><FlowBar onClose={() => leave()} label={ROOM_COPY.out} hidden={iosAsks} /></div>

      <div className="room-door" data-out={door ? undefined : ""} style={door || doorGoing ? undefined : { visibility: "hidden" }}>
        <Bubble bare say={ROOM_COPY.guide} />
      </div>
      <div className="room-slot">
        <div ref={frame} className="room-window" data-grows="room" aria-hidden={stage === "ending" ? undefined : true}>
          <TiltedArt
            store={store} who={who} mood={mood} reduceMotion={reduced}
            bubble={his && stage === "scene" ? <HisBubble key={his.key} line={his} /> : undefined}
            guest={stage === "ending" ? <Demos pose="neutral" size="100%" talking={talking} arrive /> : undefined}
          />
        </div>
      </div>
      <div className="room-foot" data-out={door ? undefined : ""} style={door || doorGoing ? undefined : { visibility: "hidden" }}>
        <p className="tip" style={{ fontSize: 16, lineHeight: "23px", padding: "12px var(--gutter) 0" }}>{ROOM_COPY.quiet}</p>
        <Foot><Key onClick={enter} disabled={!door} data-held={door ? undefined : ""} data-room-enter="">{ROOM_COPY.enter}</Key></Foot>
      </div>

      {panel ? (
        /* the mic is open, so it is a booth: the one that comes up at the foot of the room */
        <div className="room-panel booth" data-dark="" data-room-turn={panel.id} data-out={panel.out ? "" : undefined}>
          <p className="head">{ROOM_COPY.yourTurn}</p>
          <p className="tip">{ROOM_COPY.turnHint}</p>
          <VoiceLine key={panel.id} ref={row} live to={0} height="min(80px, 11cqh)" dot={5} style={{ margin: "min(16px, 1.8cqh) 0 min(20px, 2.2cqh)" }} />
          <Key ref={doneKey} disabled={panel.out} onClick={() => endTurn.current?.()}>{ROOM_COPY.done}</Key>
        </div>
      ) : null}

      {stage === "ending" ? (
        <div ref={foot} className="room-panel" data-room-ending="">
          <div data-room-demos="">
            {demos.lines.map((line, k) => (k < demos.upTo
              ? <Bubble key={line} told bare say={line} from={40} onTalk={setTalking} />
              : <div key={line} className="bub" data-bare="" aria-hidden="true" style={{ visibility: "hidden" }}><span className="said">{line}</span></div>))}
            {/* its room is there from the start as well */}
            {demos.fact ? <p className={demos.upTo > demos.lines.length ? "room-fact bento rise" : "room-fact bento"} style={{ visibility: demos.upTo > demos.lines.length ? undefined : "hidden" }}><Held>{demos.fact}</Held></p> : null}
          </div>
          {/* whoever froze has one thing to do, and it is that again; everybody else is told what the next one is for */}
          <div className="flex flex-col" style={{ gap: 8, marginTop: "min(22px, 2.6cqh)" }}>
            <Key ref={onKey} disabled={!ready || leaving} data-held={on ? "" : undefined} onClick={demos.froze ? enter : talk}>{demos.froze ? ROOM_COPY.again : ROOM_COPY.talk}</Key>
            <Under><Key tone="plain" size="s" disabled={!ready || leaving} onClick={demos.froze ? talk : enter}>{demos.froze ? ROOM_COPY.talk : ROOM_COPY.again}</Key></Under>
          </div>
        </div>
      ) : null}
    </Flow>
  );
}

/** What was measured. It is one sentence (lib/room-script.ts `keptHim`), and that is what is on the page to be read out or read back; drawn, each of its two numbers is held with what it is under it (app/look/say.css). */
function Held({ children: fact }: { children: string }) {
  const at = /^(.+?) (\d+:\d\d)\. (\S+) (.+?)\.$/.exec(fact);
  if (!at) return fact;
  const [, him, kept, quiet, silence] = at;
  return <><span className="sr-only">{fact}</span>{[[kept, him], [quiet, silence]].map(([figure, is]) => <span key={is} className="pane" aria-hidden="true" data-figure={figure} data-is={is} />)}</>;
}
