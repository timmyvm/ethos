"use client";

/**
 * The practice interview (#475, app/interview): a scene, played. lib/room-script.ts
 * holds what is said and components/room/RoomArt.tsx draws where.
 *
 *   door      the room in a frame, Demos on top of it, and one key
 *   scene     the frame has opened out to the whole phone. His lines stream into
 *             his bubble; your turns open the mic
 *   ending    Demos comes up on the foot of the screen and says how it went, and
 *             the key under him is the next recording. With no mic it comes at the
 *             first turn there would have been, and says how to let him have it
 *
 * Everything that is not the drawing lives here: the asks the key carries, the
 * script's timing, the streamed text and its pops, the mic and its level, the
 * verdict. No server is called, nothing is recorded, nothing is sent (Timothy,
 * 12 Nov). The mic is open for your turns and for nothing else
 * (lib/room-media.ts), and there is no way out on the screen while it is.
 */

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from "react";
import { Demos } from "@/components/demos/Demos";
import { Bubble } from "@/components/press/Bubble";
import { Flow, FlowBar, Foot } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { Line as VoiceLine, SLOTS } from "@/components/press/Line";
import { still } from "@/components/press/still";
import { setAudioSession } from "@/lib/audio-session";
import { closeIntroSound, unlockIntroSound } from "@/lib/intro-sound";
import { isNativeApp } from "@/lib/native";
import { browserFamily, permissionSteps } from "@/lib/permission-help";
import { askPlatform } from "@/lib/reminder-ask";
import { askMic, askMotion, openMic, whenVisible, type Ask } from "@/lib/room-media";
import { INTERVIEW, ROOM_COPY, ruleOf, type RoomBeat, type RoomMood, type RoomVerdict } from "@/lib/room-script";
import { createPopper, type Popper } from "@/lib/room-sound";
import { createVoiceGate, roomVerdict, type LevelSample, type TurnTrace } from "@/lib/room-verdict";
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
/** Where a turn would be, when there is no mic to hear it. */
const NO_MIC_BEAT_MS = 900;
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
/** A turn heard. `cut`: the page was put away before it ended. */
type Heard = { trace: TurnTrace; cut: boolean };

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
  const [verdict, setVerdict] = useState<RoomVerdict | null>(null);
  /** What Demos has to say, and how much of it he has got to. */
  const [demos, setDemos] = useState<{ lines: readonly string[]; upTo: number }>({ lines: [], upTo: 0 });
  const [talking, setTalking] = useState(false);
  const [ready, setReady] = useState(false);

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
            resolve({ trace: { samples: [] }, cut: true });
            return;
          }
          const rule = ruleOf(b);
          const gate = createVoiceGate(rule);
          const samples: LevelSample[] = [];
          const t0 = performance.now();
          let raf = 0;
          let over = false;
          const finish = (why?: "hidden") => {
            if (over) return;
            over = true;
            cancelAnimationFrame(raf);
            m.close();
            endTurn.current = null;
            setTurn(null);
            resolve({ trace: { samples }, cut: why === "hidden" });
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
  const direct = async (keyAsk: Promise<Ask> | null, signal: AbortSignal) => {
    await sleep(reduced ? 300 : ENTER_MS, signal);
    const traces: TurnTrace[] = [];
    let heard = true;
    /* The mic's answer, when it comes: the first line streams while the
       phone is still asking, and only a turn waits for it. */
    const asked: { answer: Ask | null; pending: Promise<Ask> | null } = { answer: null, pending: null };
    const ask = (p: Promise<Ask>) => {
      asked.pending = p;
      void p.then((a) => {
        asked.answer = a;
        setMic(a);
        /* The prompt's stream is let go: the pops follow the switch again. */
        setAudioSession("ambient");
      });
    };
    if (keyAsk) ask(keyAsk);
    for (const b of script.beats) {
      /* A phone put away waits here: nothing streams to a pocket. */
      await whenVisible(document, signal);
      if (signal.aborted) return;
      setBeat(b.id);
      if (b.kind === "line") {
        setMood(b.mood);
        setWho("interviewer");
        const plan = await stream(b.text, signal);
        setWho(null);
        await sleep(plan.holdMs, signal);
        continue;
      }
      setMood(b.mood);
      /*
       * The app's first turn (C11 of the App Store plan; App Review
       * 5.1.1(iv)): "Your turn" rises, then the mic is asked for, so
       * iOS's prompt stands over the panel that says why and nothing of
       * ours with a way out comes right before it (the cross goes while a
       * turn stands). Done pressed while it asks ends the turn before it
       * begins.
       */
      const early = { done: false };
      if (!asked.pending) {
        setWho("you");
        setTurn(b.id);
        setSaid(ROOM_COPY.yourTurn);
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
      if (a !== "granted" || !heard) {
        heard = false;
        setTurn(null);
        setWho(null);
        /* Nobody is turned down for a turn they never had: with no mic it stops here, and says so. */
        if (!traces.length) { await sleep(PANEL_OUT_MS, signal); break; }
        await sleep(NO_MIC_BEAT_MS, signal);
        continue;
      }
      setWho("you");
      let got: Heard | null;
      if (early.done) {
        setTurn(null);
        got = { trace: { samples: [] }, cut: false };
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
      if (!got) {
        heard = false;
        setTurn(null);
        setMic("unavailable");
        if (!traces.length) break;
      } else {
        traces.push(got.trace);
      }
      await sleep(AFTER_TURN_MS, signal);
    }
    await whenVisible(document, signal);
    if (signal.aborted) return;

    /* Demos comes up. What he will say is known before he says it, so its
       room is held from the first frame and nothing moves as he talks. */
    const call = heard ? roomVerdict(traces) : null;
    const lines = call ? [script.verdict[call], ...script.after] : script.noMic;
    setVerdict(call);
    setDemos({ lines, upTo: 0 });
    setBeat("demos");
    setWho(null);
    setStage("ending");
    await sleep(reduced ? 200 : DEMOS_IN_MS, signal);
    for (let k = 0; k < lines.length; k++) {
      await whenVisible(document, signal);
      if (signal.aborted) return;
      setDemos({ lines, upTo: k + 1 });
      setSaid(lines[k]);
      const n = lines[k].split(/\s+/).length;
      await sleep((reduced ? 0 : stepFor(n) * n) + (k < lines.length - 1 ? holdFor(lines[k]) : 260), signal);
    }
    if (signal.aborted) return;
    setReady(true);
  };

  /**
   * Inside the press: the sound and the tilt asked, the mic on the web, then the
   * scene. In the iPhone app the mic waits for "Your turn" (`direct`): at the
   * door, the last thing of ours before iOS's prompt would be a way out, and App
   * Review rejects a custom screen with an exit right before the permission
   * request (5.1.1(iv)). The tilt still needs this press, and the app grants it
   * without a prompt (Capacitor answers WebKit's ask); the mic needs no gesture
   * in WebKit, and its prompt is iOS's own.
   */
  const enter = (e: MouseEvent) => {
    /* No finger and no mouse: it was a keyboard, or somebody's screen reader. */
    fromKeys.current = e.detail === 0;
    popper.current ??= createPopper(unlockIntroSound());
    popper.current.wake();
    const micAnswer = isNativeApp() ? null : askMic();
    void askMotion();
    setMic(micAnswer ? "asking" : null);
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    recentre();
    if (stage === "door") {
      was.current = frame.current?.getBoundingClientRect() ?? null;
      setDoorGoing(true);
      window.setTimeout(() => setDoorGoing(false), DOOR_FADE_MS);
    }
    setHis(null);
    setVerdict(null);
    setReady(false);
    setMood("idle");
    setStage("scene");
    setBeat("enter");
    void direct(micAnswer, ctl.signal);
  };

  /*
   * Stepping in: the frame opens out to the edges of the phone and the room comes
   * up to its own size, from exactly where both were. The art fills whatever holds
   * it, so what is behind the frame before and after is the same picture.
   */
  const was = useRef<DOMRect | null>(null);
  useLayoutEffect(() => {
    const el = frame.current;
    const from = was.current;
    was.current = null;
    if (!el || !from || reduced || typeof el.animate !== "function") return;
    const to = el.getBoundingClientRect();
    const across = (w: number, h: number) => Math.max(w, h * 0.5625);
    const small = across(from.width, from.height) / across(to.width, to.height);
    const x = from.left + from.width / 2 - (to.left + to.width / 2);
    const y = from.top + from.height / 2 - (to.top + to.height / 2);
    const how = { duration: OPEN_MS, easing: TRAVEL };
    el.animate([{ clipPath: `inset(${from.top - to.top}px ${to.right - from.right}px ${to.bottom - from.bottom}px ${from.left - to.left}px round 16px)` }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }], how);
    el.querySelector("[data-room-stage]")?.animate([{ transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(${small})` }, { transform: "translate(-50%, -50%) scale(1)" }], how);
  }, [stage, reduced]);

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

  const door = stage === "door";
  /* On a short phone his last line reaches up into the cross's row, and it is over in a moment. */
  const last = beat === script.beats[script.beats.length - 1]?.id;
  /* The last of them is always "come back and try", which is the key under them. */
  const steps = mic === "denied" && stage === "ending" ? permissionSteps(browserFamily(navigator.userAgent, askPlatform().standalone), false).filter((s) => !/^(Come back|Reload)/.test(s)) : [];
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
      data-verdict={verdict ?? undefined}
      data-live={turn ? "" : undefined}
    >
      <h1 className="sr-only">{script.name}</h1>
      {/* Every line, once, whole, as it begins. */}
      <p className="sr-only" aria-live="polite" aria-atomic="true">{said}</p>
      <div className="room-bar"><FlowBar onClose={() => leave()} label={ROOM_COPY.out} hidden={!!turn || last} /></div>

      <div className="room-door" data-out={door ? undefined : ""} style={door || doorGoing ? undefined : { visibility: "hidden" }}>
        <Bubble bare say={ROOM_COPY.guide} onTalk={setTalking} />
        <div className="room-him"><Demos pose="hello" size="100%" talking={door && talking} arrive /></div>
      </div>
      <div className="room-slot">
        <div ref={frame} className="room-window" aria-hidden="true">
          <TiltedArt store={store} who={who} mood={mood} reduceMotion={reduced} bubble={his && stage === "scene" ? <HisBubble key={his.key} line={his} /> : undefined} />
        </div>
        {/* beside the picture and over its edge: inside it, the picture's own colour showed round the corners */}
        {door ? <i className="room-frame" aria-hidden="true" /> : null}
      </div>
      <div className="room-foot" data-out={door ? undefined : ""} style={door || doorGoing ? undefined : { visibility: "hidden" }}>
        <p className="tip" style={{ fontSize: 16, lineHeight: "23px", padding: "12px var(--gutter) 0" }}>{ROOM_COPY.quiet}</p>
        <Foot><Key onClick={enter} disabled={!door} data-room-enter="">{ROOM_COPY.enter}</Key></Foot>
      </div>

      {panel ? (
        <div className="room-panel" data-room-turn={panel.id} data-out={panel.out ? "" : undefined}>
          <p className="head">{ROOM_COPY.yourTurn}</p>
          <p className="tip" style={{ fontSize: 16, lineHeight: "23px", marginTop: 2 }}>{ROOM_COPY.turnHint}</p>
          <VoiceLine key={panel.id} ref={row} live to={0} height="min(64px, 10cqh)" dot={4.5} style={{ margin: "min(14px, 1.6cqh) 0 min(18px, 2cqh)" }} />
          <Key ref={doneKey} disabled={panel.out} onClick={() => endTurn.current?.()}>{ROOM_COPY.done}</Key>
        </div>
      ) : null}

      {stage === "ending" ? (
        <div className="room-panel" data-room-ending="">
          <div className="room-him"><Demos pose={verdict === "alright" ? "pleased" : verdict ? "speak" : "listen"} size="100%" talking={talking} arrive /></div>
          <div data-room-demos="">
            {demos.lines.map((line, k) => (k < demos.upTo
              ? <Bubble key={line} told bare say={line} from={40} onTalk={setTalking} />
              : <div key={line} className="bub" data-bare="" aria-hidden="true" style={{ visibility: "hidden" }}><span className="said">{line}</span></div>))}
          </div>
          {steps.length ? <ol className="room-steps">{steps.slice(0, 4).map((s, i) => <li key={s}><b aria-hidden="true">{i + 1}</b>{s}</li>)}</ol> : null}
          <div className="flex flex-col" style={{ gap: 8, marginTop: "min(22px, 2.6cqh)" }}>
            {verdict ? (
              <>
                <Key ref={onKey} disabled={!ready || leaving} data-held={on ? "" : undefined} onClick={() => { setOn(true); leave(todayHrefHere()); }}>{ROOM_COPY.talk}</Key>
                <Key tone="quiet" disabled={!ready || leaving} onClick={enter}>{ROOM_COPY.again}</Key>
              </>
            ) : <Key ref={onKey} disabled={!ready || leaving} data-held={leaving ? "" : undefined} onClick={enter}>{ROOM_COPY.again}</Key>}
          </div>
        </div>
      ) : null}
    </Flow>
  );
}
