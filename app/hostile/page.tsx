"use client";

import { AiReport } from "@/components/AiReport";
import Image from "next/image";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useRef, useState, type CSSProperties, type Ref } from "react";
import { TapTick } from "@/components/ui/TapTick";
import { DemosFigure } from "@/components/DemosClip";
import { RollNumber } from "@/components/premium/RollNumber";
import { Says } from "@/components/Says";
import { SpeechBubble } from "@/components/SpeechBubble";
import { IconCheck, IconShuffle } from "@/components/Icon";
import { Disclosure } from "@/components/ui/Disclosure";
import { FooterShelf } from "@/components/ui/FooterShelf";
import { BackLink } from "@/components/ui/ScreenHeader";
import { setAudioSession } from "@/lib/audio-session";
import { fetchProfile, fetchReps } from "@/lib/client-data";
import { dayKey } from "@/lib/challenge";
import { hostileKey } from "@/lib/client-key";
import { sendWithRetry } from "@/lib/rep-outbox";
import { ensureSession, sessionToken } from "@/lib/supabase-browser";
import { problemMailto } from "@/content/settings-help";
import { ScoringWave } from "@/components/ScoringWave";
import { clock } from "@/lib/say";
import { ACTION_CLASS, DISABLED_CLASS, WAITING_TAP_CLASS } from "@/lib/ui";
import { AllowanceMeter } from "@/components/ui/Allowance";
import { TakeAtRest } from "@/components/rep/TakeAtRest";
import { PremiumDoor } from "@/components/PremiumMark";
import { Paywall } from "@/components/LazyPaywall";
import { SEE_PREMIUM, nextRound, roundsUsed } from "@/lib/allowance-copy";
import { backAt, useClockLabel } from "@/lib/time-label";
import { usePaywallReturn } from "@/lib/use-paywall-return";
import { useBackFrom } from "@/lib/use-back-from";
import {
  ANSWER_SECONDS,
  HOSTILE_LINE,
  HOSTILE_PROMPTS,
  HOSTILE_ROUNDS,
  HOSTILE_TAKE_ID,
  TAKE_SECONDS,
  HOSTILE_FREE_ROUNDS,
  claimOfTheDay,
  hostileAllowance,
  hostileFailure,
  type HostileFailedAt,
  type HostilePrompt,
} from "@/lib/hostile";
import { ALL_FILLERS, WORDS_A_MINUTE, pausesBetween } from "@/lib/metric-labels";
import { WPM_ZONE } from "@/lib/log";
import { PermissionHelp } from "@/components/PermissionHelp";
import { haptic, hapticAt } from "@/lib/haptics";
import { prefersReducedMotion } from "@/lib/prefs";
import { playSound, silenceAll, unlockSound } from "@/lib/sound";
import { hostileWon } from "@/lib/sound-recipes";
import { BAND_WORD } from "@/lib/dimension-rows";
import { holdAwake } from "@/lib/wake-lock";
import { speechRecorder } from "@/lib/speech-recorder";
import { SupportSheet } from "@/components/SupportSheet";
import { LONG_TOPIC, LONGER_TOPIC } from "@/lib/topics";
import type { AnalyzeResponse } from "@/app/api/analyze/route";

/**
 * Hostile Q&A, the interrogation (DECISIONS #183). Sixty seconds on a
 * claim, then Demos comes back at the actual argument, twice, quoting
 * the speaker's own words. A verdict scores how the position held.
 *
 * The take banks through /api/analyze as a normal recording (streak,
 * coin, XP), fired in the background the moment it's transcribed. The
 * verdict is stored on that recording (`reps.round`, by /api/hostile,
 * only on the caller's own take), so a later screen can read it; the
 * Log names the take "Hostile Q&A".
 *
 * Delivery (the games plan, item 15; F8): the question is said, in
 * order. "You said" lands a word at a time, then, 300ms later, the
 * question as the screen's title, while Record is live from the first
 * frame. The verdict's three rows land one at a time, 300ms apart, each
 * number rolling, then Demos's line. A claim held at the Strong band
 * (70) wins the round, and its row lands on the round's sound (#505,
 * Timothy: "give them the dopamine"); a claim that did not hold is
 * silent, never a buzzer. The end offers another claim
 * when a round is left, and goes back where you came from: Today since
 * #478 opens it as well as Practice (`?from=today`).
 *
 * Free for everyone since #478: a free account has three rounds in any
 * 24 hours, said under Record my take before the take on the allowance
 * meter the recorder counts its scores with (components/ui/Allowance.tsx:
 * "1 of 3 rounds used"; the review of the premium-states round), and at
 * the cap Record stands disabled over "3 of 3 rounds used" and "Next round
 * tomorrow at 4:12 pm.", with See Premium under it, as the capped glance
 * has. The server holds the count (app/api/hostile).
 */

/** When "You said" starts landing, after the screen arrives. */
const QUOTE_LEAD_MS = 150;
/** Says lands any line in about this long (components/Says.tsx). */
const SAYS_LINE_MS = 220;
/** The beat between the quote and the question, and between verdict rows. */
const BEAT_MS = 300;
/** The verdict's first row, after the screen arrives. */
const ROW_LEAD_MS = 250;
/**
 * A held claim's check (plan S9): it stamps in with its row, 0.6 to
 * full size on an ease-in, reaching it this long after the row lands,
 * on the round's DING (its glass D6, `SOUND_HITS.round.land`), then
 * settles. The stamp's whole run.
 */
const CHECK_HIT_MS = 100;
const CHECK_MS = 200;
/** WP5's stamp curve (the star's): falls onto its hit. */
const STAMP_EASE = "cubic-bezier(0.55, 0, 0.85, 0.35)";

/**
 * A send the server refused or never answered. `said` is the server's
 * own sentence where it wrote one to be shown (a limit, a take too long);
 * anything else (a 5xx, a dropped connection) is said in the screen's
 * words, never the network's (lib/hostile.ts `hostileFailure`).
 */
class NotSent extends Error {
  /** `said`: the server's own sentence to show; `failed`: the server answered, with a failure (never "didn't answer"). */
  constructor(readonly said: string | null, readonly failed = true) {
    super("not sent");
  }
}

/** One recording as the screen holds it: its length and its level trace, for the panel that shows it kept. */
interface HeldTake {
  seconds: number;
  levels: number[];
}

type Phase =
  | "intro"
  | "recording"
  | "thinking"
  | "question"
  | "judging"
  | "verdict"
  | "error";

interface RoundState {
  question: string;
  quoted: string;
  answer: string;
}

interface VerdictDim {
  score: number;
  citedMoment: string;
  improve: string;
}

interface VerdictView {
  held: VerdictDim;
  answered: VerdictDim;
  composed: VerdictDim;
  coachLine: string;
}

export default function HostilePage() {
  // Deterministic first render (the server prerenders this component),
  // then a random claim on mount: a random initializer would hydrate
  // against a different server pick.
  const [prompt, setPrompt] = useState<HostilePrompt>(HOSTILE_PROMPTS[0]);
  /* modes-26: the server's pick is never shown. The claim holds its
     space invisibly until the mount effect has chosen, so the first
     claim no longer flashes and swaps. */
  const [ready, setReady] = useState(false);
  /*
   * modes-6, #280: the allowance is said BEFORE the take, so nobody
   * speaks for a minute into a refusal. Since #478 it is the free plan's
   * three rounds in any 24 hours, counted from the takes banked in that
   * window (`hostileAllowance`, as the limiter counts them) plus the
   * rounds started on this visit, read on mount. Unknown stays unknown:
   * if either read fails nothing is held here and the server decides,
   * the route's own degrade-open rule; its refusal is said in its place.
   */
  const [premium, setPremium] = useState<boolean | null>(null);
  const [banks, setBanks] = useState<{ lesson_id: string | null; created_at: string }[] | null>(null);
  /** Rounds this visit started (a take the server took): counted with the banked ones. */
  const [started, setStarted] = useState<string[]>([]);
  /** When the server, turning a take away at the cap, said the next round opens. */
  const [serverNext, setServerNext] = useState<number | null>(null);
  /** Re-read the clock each minute at the cap, so the round reopens on screen. */
  const [, setTick] = useState(0);
  const parent = useBackFrom("games");
  useEffect(() => {
    /* Today's claim of the day first (#478), the one its tile shows; the
       shuffle and Another claim walk the rest. */
    setPrompt(claimOfTheDay(dayKey(new Date())));
    setReady(true);
    fetchProfile()
      .then((p) => setPremium(p?.premium ?? false))
      .catch(() => setPremium(null));
    fetchReps()
      .then(setBanks)
      .catch(() => setBanks(null));
  }, []);
  const nowMs = banks !== null || serverNext !== null ? Date.now() : 0;
  const allowance =
    banks === null
      ? null
      : hostileAllowance(
          [...banks, ...started.map((at) => ({ lesson_id: HOSTILE_TAKE_ID, created_at: at }))],
          new Date(nowMs)
        );
  const serverHeld = serverNext !== null && serverNext > nowMs;
  /** The free plan at its cap: Record stands disabled under the plain line. */
  const capped = premium !== true && (serverHeld || (premium === false && allowance?.left === 0));
  /** When the next round opens, at the cap: the later of the server's word and the count's. */
  const nextAtMs = capped ? Math.max(serverHeld ? serverNext! : 0, allowance?.nextAt?.getTime() ?? 0, nowMs + 60_000) : 0;
  useEffect(() => {
    if (!capped) return;
    const t = window.setInterval(() => setTick((n) => n + 1), 60_000);
    return () => window.clearInterval(t);
  }, [capped]);
  const [phase, setPhase] = useState<Phase>("intro");
  /* The support line is up (#562): raised when a round ended on words
     that sounded like someone thinking of harming themselves. */
  const [support, setSupport] = useState(false);
  /* The screen stays awake from the take to the verdict (#440): the
     session is spoken and listened to, not touched. */
  const sessionLive = phase === "recording" || phase === "thinking" || phase === "question" || phase === "judging";
  useEffect(() => (sessionLive ? holdAwake() : undefined), [sessionLive]);
  /** The mic did not open: this phone's own steps stand where the error line would. */
  const [micBlocked, setMicBlocked] = useState(false);
  const [seconds, setSeconds] = useState(0);
  /** A line under the take or the answer (too few words): the step can be taken again where it stands. */
  const [error, setError] = useState<string | null>(null);
  /**
   * Where the round stopped (the premium-states plan, P4): a send that
   * didn't go through, or the verdict that didn't come back. The failure
   * screen's one tap does the one thing that can work from there: a send
   * is sent again from the recording it holds, the verdict is asked for
   * again (never the round, which would count it twice).
   */
  const failedAt = useRef<HostileFailedAt | null>(null);
  /** The server's own sentence for a refused send, where it wrote one to be shown. */
  const [failSaid, setFailSaid] = useState<string | null>(null);
  /** The server answered the failed send, with a failure: said as that, never "didn't answer". */
  const [failAnswered, setFailAnswered] = useState(false);
  /** The take that didn't send, playable on its panel at rest (an object URL of `lastBlob`). */
  const [heldUrl, setHeldUrl] = useState<string | null>(null);
  useEffect(() => () => {
    if (heldUrl) URL.revokeObjectURL(heldUrl);
  }, [heldUrl]);
  /** The capped lobby's See Premium opens the sheet over it; a return from the sheet's account doors reopens it (paywall=1). */
  const [paywall, setPaywall] = useState(false);
  usePaywallReturn(() => setPaywall(true));
  const clockLabel = useClockLabel();
  /** Whether the phone says it is online: offline, the failure's tap waits for a connection. */
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const read = () => setOnline(navigator.onLine !== false);
    read();
    window.addEventListener("online", read);
    window.addEventListener("offline", read);
    return () => {
      window.removeEventListener("online", read);
      window.removeEventListener("offline", read);
    };
  }, []);
  const [pending, setPending] = useState<{
    question: string;
    quoted: string;
  } | null>(null);
  /* When the question's first word lands: after the quote line, when there is one. */
  const questionLead = pending?.quoted ? QUOTE_LEAD_MS + SAYS_LINE_MS + BEAT_MS : QUOTE_LEAD_MS;
  const [verdict, setVerdict] = useState<VerdictView | null>(null);
  /* How much of the verdict has landed: 1 to 3 rows, then 4 is Demos's
     line. Reduced motion shows the end state at once. */
  const [landed, setLanded] = useState(0);
  /* Reduced motion (or lite): the numbers stand at their value, unrolled. */
  const [still, setStill] = useState(false);
  const [banked, setBanked] = useState(false);
  /** The take's full engine result: the speech numbers the daily
   *  debrief gets, reported missing here by Timothy. */
  const [takeResult, setTakeResult] = useState<AnalyzeResponse | null>(null);

  const take = useRef<string | null>(null);
  const rounds = useRef<RoundState[]>([]);
  const roundNumbers = useRef<
    { fillersPerMin: number; midSentencePauses: number }[]
  >([]);
  const rec = useRef<{
    recorder: MediaRecorder;
    stream: MediaStream;
    chunks: Blob[];
    timer: ReturnType<typeof setInterval>;
    /** When the mic opened (performance.now()), so the length is the recording's own. */
    startedAt: number;
  } | null>(null);
  const lastBlob = useRef<Blob | null>(null);
  /** The last recording made (what a failed send still holds), and the ones the server took, in order: the take, then each answer. */
  const lastTake = useRef<HeldTake | null>(null);
  const sentTakes = useRef<HeldTake[]>([]);
  /** The live level, kept as it is drawn: the held take's trace. */
  const levelTrace = useRef<number[]>([]);
  /** The banked take's id, once /api/analyze has stored it: the verdict is filed on it. */
  const bank = useRef<Promise<string | null> | null>(null);
  /** Live mic level 0–1 (#193): the proof on screen that it's
   *  listening. Reported by Timothy: a bare countdown read as
   *  think-time, and he prepped silently into a hot mic. */
  const audioCtx = useRef<AudioContext | null>(null);
  const [level, setLevel] = useState(0);

  const isTake = take.current === null;
  const cap = isTake ? TAKE_SECONDS : ANSWER_SECONDS;

  const teardown = useCallback(() => {
    const r = rec.current;
    void audioCtx.current?.close().catch(() => {});
    audioCtx.current = null;
    setLevel(0);
    if (!r) return;
    rec.current = null;
    clearInterval(r.timer);
    try {
      if (r.recorder.state !== "inactive") r.recorder.stop();
    } catch {}
    r.stream.getTracks().forEach((t) => t.stop());
  }, []);

  useEffect(() => teardown, [teardown]);

  /** Bank the take as a normal recording, off the critical path. */
  function bankTake(blob: Blob) {
    /* The take's own key (#436), made once and sent with both tries: a
       bank whose answer was lost and goes again stores one recording.
       The second try is what the key buys, for a dropped connection or
       a gateway 5xx. */
    const key = hostileKey();
    bank.current = (async (): Promise<string | null> => {
      try {
        const form = new FormData();
        form.append("audio", blob, "rep.webm");
        form.append("lessonId", HOSTILE_TAKE_ID);
        form.append("captureMode", "voice");
        form.append("tzOffset", String(new Date().getTimezoneOffset()));
        form.append("clientId", key);
        const out = await sendWithRetry(
          form,
          (force) => (force ? sessionToken(true) : ensureSession()),
          undefined,
          2
        );
        if (out.ok) {
          setBanked(true);
          const data = out.data as AnalyzeResponse | null;
          if (data?.metrics) setTakeResult(data);
          return data?.repId ?? null;
        }
      } catch {
        // The interrogation stands on its own; a failed bank only means
        // the log shows nothing, and the debrief doesn't claim it does.
      }
      return null;
    })();
  }

  const submit = useCallback(
    async (blob: Blob) => {
      lastBlob.current = blob;
      failedAt.current = null;
      setPhase("thinking");
      setError(null);
      try {
        const token = await ensureSession();
        const form = new FormData();
        form.append("phase", "question");
        form.append("promptId", prompt.id);
        form.append("audio", blob, "hostile.webm");
        form.append(
          "context",
          JSON.stringify({
            take: take.current ?? undefined,
            rounds: rounds.current.map((r) => ({
              question: r.question,
              answer: r.answer,
            })),
            pendingQuestion: pending?.question,
            pendingQuoted: pending?.quoted,
          })
        );
        const res = await fetch("/api/hostile", {
          method: "POST",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          body: form,
        });
        const data = (await res.json().catch(() => null)) as {
          error?: string;
          capped?: boolean;
          retryAfterS?: number;
          tooShort?: boolean;
          transcript?: string;
          fillersPerMin?: number;
          midSentencePauses?: number;
          question?: { question: string; quoted: string } | null;
          finished?: boolean;
          /** The words sounded like someone thinking of harming themselves (#562). */
          support?: boolean;
        } | null;

        if (!res.ok || !data) {
          /* The free plan's cap, from the server's own count (#478): a
             take this screen counted as allowed (one banked elsewhere, or
             a bank that failed). Its line stands over a disabled Record. */
          if (data?.capped) {
            setServerNext(Date.now() + Math.max(60, data.retryAfterS ?? 0) * 1000);
            setPhase("intro");
            return;
          }
          /* A sentence the server wrote to be shown (a limit, a take too
             long) is said as it came; anything else in the screen's words. */
          throw new NotSent((res.status === 429 || res.status === 413) && typeof data?.error === "string" ? data.error : null);
        }

        /* The round ends without an argument and is given back (#562):
           the support line rises over a fresh intro. */
        if (data.support) {
          anotherClaim();
          setSupport(true);
          return;
        }

        if (data.tooShort) {
          haptic("warning");
          setError(
            take.current === null
              ? `Too few words for Demos to argue with. Use more of your ${TAKE_SECONDS} seconds.`
              : `Too few words to count as an answer. Use more of your ${ANSWER_SECONDS} seconds.`
          );
          setPhase(take.current === null ? "intro" : "question");
          return;
        }

        const wasTake = take.current === null;
        const sent = lastTake.current ?? { seconds: 0, levels: [] };
        sentTakes.current = wasTake ? [sent] : [...sentTakes.current, sent];
        if (wasTake) {
          take.current = data.transcript ?? "";
          // A round started: the allowance counts it from here (#478).
          setStarted((s) => [...s, new Date().toISOString()]);
          bankTake(blob);
        } else {
          rounds.current = [
            ...rounds.current,
            {
              question: pending?.question ?? "",
              quoted: pending?.quoted ?? "",
              answer: data.transcript ?? "",
            },
          ];
          roundNumbers.current = [
            ...roundNumbers.current,
            {
              fillersPerMin: data.fillersPerMin ?? 0,
              midSentencePauses: data.midSentencePauses ?? 0,
            },
          ];
        }

        if (data.finished || !data.question) {
          await judge();
          return;
        }
        setPending(data.question);
        haptic("cutIn");
        setPhase("question");
      } catch (e) {
        /* Never the error's own words ("Failed to fetch"): the failure
           screen says what happened and that the recording is still here. */
        haptic("error");
        failedAt.current = "send";
        setFailSaid(e instanceof NotSent ? e.said : null);
        setFailAnswered(e instanceof NotSent && e.failed);
        setHeldUrl(lastBlob.current ? URL.createObjectURL(lastBlob.current) : null);
        setPhase("error");
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [prompt.id, pending]
  );

  async function judge() {
    failedAt.current = null;
    setPhase("judging");
    try {
      const token = await ensureSession();
      /* The take was banked two answers ago; its id files the verdict.
         A bank still out after a few seconds is not waited on: the
         verdict is shown either way, and only its storing is skipped. */
      const repId = await Promise.race([
        bank.current ?? Promise.resolve(null),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 8000)),
      ]);
      const form = new FormData();
      form.append("phase", "verdict");
      form.append("promptId", prompt.id);
      form.append(
        "context",
        JSON.stringify({
          take: take.current,
          rounds: rounds.current.map((r) => ({
            question: r.question,
            answer: r.answer,
            quoted: r.quoted,
          })),
          roundNumbers: roundNumbers.current,
          repId: repId ?? undefined,
        })
      );
      const res = await fetch("/api/hostile", {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: form,
      });
      const data = (await res.json().catch(() => null)) as {
        verdict?: VerdictView;
        error?: string;
      } | null;
      if (!res.ok || !data?.verdict) throw new NotSent(null, true);
      setVerdict(data.verdict);
      // No haptic and no sound here: the rows are a model's read (F8).
      setPhase("verdict");
    } catch {
      haptic("error");
      failedAt.current = "verdict";
      setFailSaid(null);
      setPhase("error");
    }
  }

  async function startRecording() {
    setError(null);
    setMicBlocked(false);
    // The take is the counted part; an answer mid-session never is.
    if (take.current === null && capped) return;
    try {
      // Nothing of the kit plays into the mic (plan section 4): what is
      // still ringing or waiting is called off on the press, and the
      // take's start is felt now, before the mic opens, so its motor
      // never lands in the answer's first frames (the recorder's rule).
      // Then the tap licenses the verdict's sound later (#505), and the
      // browser's own audio session, which has a microphone
      // (lib/audio-session.ts).
      silenceAll();
      haptic("recordStart");
      unlockSound();
      setAudioSession("auto");
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });
      // Speech at 32 kbps (#508), as the daily take records.
      const recorder = speechRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.start(1000);
      setSeconds(0);
      levelTrace.current = [];
      const timer = setInterval(() => {
        setSeconds((s) => {
          if (s + 1 >= cap) void stopRecording();
          return s + 1;
        });
      }, 1000);
      rec.current = { recorder, stream, chunks, timer, startedAt: performance.now() };

      // The live level (#193). The dot and bar move with the actual
      // mic, which is the one signal a countdown can't fake.
      try {
        const ctx = new AudioContext();
        ctx.createMediaStreamSource(stream).connect(
          (() => {
            const an = ctx.createAnalyser();
            an.fftSize = 512;
            const data = new Uint8Array(an.frequencyBinCount);
            let last = 0;
            const loop = () => {
              if (!rec.current) return;
              requestAnimationFrame(loop);
              const now = performance.now();
              if (now - last < 90) return;
              last = now;
              an.getByteTimeDomainData(data);
              let sum = 0;
              for (let i = 0; i < data.length; i++) {
                const d = (data[i] - 128) / 128;
                sum += d * d;
              }
              const v = Math.min(1, Math.sqrt(sum / data.length) * 4);
              levelTrace.current.push(v);
              setLevel(v);
            };
            requestAnimationFrame(loop);
            return an;
          })()
        );
        audioCtx.current = ctx;
      } catch {
        // The meter is an affordance; its absence never blocks the boss.
      }

      setPhase("recording");
    } catch {
      // The steps for this phone, not a shrug (#440); the screen's own
      // tap is the check.
      setMicBlocked(true);
      haptic("error");
    }
  }

  async function stopRecording() {
    const r = rec.current;
    if (!r) return;
    rec.current = null;
    void audioCtx.current?.close().catch(() => {});
    audioCtx.current = null;
    setLevel(0);
    clearInterval(r.timer);
    const blob = await new Promise<Blob>((resolve) => {
      r.recorder.onstop = () =>
        resolve(new Blob(r.chunks, { type: r.recorder.mimeType }));
      r.recorder.stop();
    });
    r.stream.getTracks().forEach((t) => t.stop());
    haptic("recordStop");
    lastTake.current = {
      seconds: Math.min(cap, Math.round((performance.now() - r.startedAt) / 1000)),
      levels: levelTrace.current,
    };
    await submit(blob);
  }

  /* The verdict lands in order: each row 300ms after the last, its
     number rolling, then Demos's line. Reduced motion shows the end, and
     keeps the sound: the switch silences, motion does not. A held claim
     wins the round (#505): "Held the claim" lands as the round's sound
     starts, laid on the audio clock so it holds its time whatever the
     page is drawing, and its check stamps on the sound's DING, 100ms on,
     where the round is felt (plan S9). */
  const heldCheck = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (phase !== "verdict" || !verdict) return;
    const won = hostileWon(verdict.held.score);
    const reduced = prefersReducedMotion();
    if (reduced) {
      setStill(true);
      setLanded(4);
    } else setLanded(0);
    const lead = reduced ? 0 : ROW_LEAD_MS;
    const timers = reduced
      ? []
      : [1, 2, 3, 4].map((n) => setTimeout(() => setLanded(n), ROW_LEAD_MS + (n - 1) * BEAT_MS));
    /* The sound and the haptic go with a held claim only: the rows are a
       model's read (F8), and a claim that did not hold lands unheard and
       unfelt, never a buzzer. */
    const ring = won ? playSound("round", { delayS: lead / 1000 }) : null;
    const felt = won ? hapticAt("roundWon", lead) : null;
    /* The stamp runs on the same clock as the sound, from this same
       moment, rather than a render later. */
    const stamp =
      won && !reduced
        ? heldCheck.current?.animate?.(
            [
              { transform: "scale(0.6)", opacity: 0, easing: STAMP_EASE },
              { transform: "scale(1)", opacity: 1, offset: CHECK_HIT_MS / CHECK_MS, easing: "ease-out" },
              { transform: "scale(0.94)", opacity: 1, offset: 0.75, easing: "ease-in-out" },
              { transform: "scale(1)", opacity: 1 },
            ],
            { duration: CHECK_MS, delay: lead, fill: "backwards" }
          )
        : undefined;
    return () => {
      timers.forEach(clearTimeout);
      /* Left before it started (Another claim, Back): it never sounds. */
      ring?.drop();
      felt?.();
      stamp?.cancel();
    };
  }, [phase, verdict]);

  /* Another claim is offered while a round is left: always on Premium,
     and on the free plan until its three in 24 hours are spent (#478).
     Unknown offers it, and the server decides, its own degrade-open rule. */
  const takeLeft = !capped;

  /** A fresh claim, the session cleared, back to the intro. */
  function anotherClaim() {
    teardown();
    take.current = null;
    rounds.current = [];
    roundNumbers.current = [];
    lastBlob.current = null;
    lastTake.current = null;
    sentTakes.current = [];
    failedAt.current = null;
    setFailSaid(null);
    bank.current = null;
    setPending(null);
    setVerdict(null);
    setLanded(0);
    setBanked(false);
    setTakeResult(null);
    setError(null);
    setPrompt((p) => {
      const pool = HOSTILE_PROMPTS.filter((x) => x.id !== p.id);
      return pool[Math.floor(Math.random() * pool.length)] ?? p;
    });
    setPhase("intro");
    window.scrollTo(0, 0);
  }

  const answeredSoFar = rounds.current.length;

  /* The failure, as the screen says it (lib/hostile.ts): Not sent, or the
     verdict that didn't come back; offline, the tap waits for a
     connection and no one is offered by email for what is the phone's. */
  const failure = failedAt.current
    ? hostileFailure({ at: failedAt.current, answer: take.current !== null, offline: !online, said: failSaid, failed: failAnswered })
    : null;
  /** What the failure screen still holds: the recording that didn't send, or every one the server took. */
  const keptTakes = failedAt.current === "verdict" ? sentTakes.current : lastTake.current ? [lastTake.current] : [];

  /* The failure's one tap. A verdict is asked for again from what the
     server already holds; only a send is sent again, from its recording. */
  function retryFailed() {
    if (!online) return;
    if (failedAt.current === "verdict") {
      void judge();
    } else if (lastBlob.current) void submit(lastBlob.current);
    else setPhase("intro");
  }

  /**
   * A new recording in place of the one that didn't send: the take, or the
   * answer to the same question. The failure stands until the mic opens
   * (a blocked mic shows its steps under it); the send clears it.
   */
  function recordAgain() {
    void startRecording();
  }

  /** The shape of the boss as numbers, not a paragraph (modes-13). */
  const shape: { label: string; seconds: number }[] = [
    { label: "Your take", seconds: TAKE_SECONDS },
    ...Array.from({ length: HOSTILE_ROUNDS }, (_, i) => ({
      label: `Question ${i + 1}`,
      seconds: ANSWER_SECONDS,
    })),
  ];

  return (
    <main
      className={`flex min-h-dvh flex-col px-5 pt-[env(safe-area-inset-top)] ${
        /* The intro's and the failure's shelf clear the home indicator themselves. */
        phase === "intro" || phase === "error" ? "" : "pb-safe"
      }`}
    >
      {/* Practice owns this door (modes-1) and Today opens it too since
          #478 (`?from=today`): back returns to whichever it was. */}
      <BackLink href={parent.href} label={parent.label} />

      {support && <SupportSheet back="hostile" onClose={() => setSupport(false)} />}

      {phase === "intro" && (
        <>
          {/* The title says the mode and the claim card says the rule
              ("Argue either side."): the line that explained it a second
              time between them went in #494 (the morning tour). */}
          {/* What Demos cannot take goes over the title (#565), as on the
              question screen (#564): his room grows first and stops where
              his widest stands under the title. */}
          <div aria-hidden className="flex-[1_1_0%]" />
          <p className="eyebrow mt-4">Hostile Q&amp;A</p>
          <h1 className="font-display mt-1.5 text-title">{HOSTILE_LINE}</h1>

          {/* R3 (principle 7): the free height is Demos's. He stands on
              the claim card's top edge, as he does on the recording
              screen's topic card (TopicCard), the full-body render with
              its contact shadow and his idle clip, as big as the room
              between the title and the card allows (112 at the least, up
              to 330 or the column, as the question's Demos below), so the
              screen has no band of empty ground and the title's "Demos" is
              the biggest thing on it. At 264 he left 114pt of bare ground
              under the title at 390x844 once the subtitle went (#494
              review). The room is a size container over a flex-grown slot
              (the `.demos-fit` pattern), so he reads its height. His widest
              is 110% of the column since #565, his body the column's width
              (at 330 it left 128pt under the title at 430x932); under 600
              tall his least is 76 (the room's 64), with the shape row's
              step, so the row is not under Record at 320x568. */}
          <div
            aria-hidden
            className="relative mt-3 min-h-[100px] flex-[1000_1_0%] max-h-[calc((min(100vw,430px)-40px)*1.06)] [@media(max-height:600px)]:min-h-[64px]"
          >
            <div className="absolute inset-0 [container-type:size]">
              <div data-demos="" className="topic-demos pointer-events-none absolute -bottom-3 left-1/2 w-[clamp(76px,calc(100cqh+12px),110cqw)] -translate-x-1/2">
                <span className="rep-ground" />
                <DemosFigure
                  pose="speaking"
                  src="/demos-onboard-speaking.webp"
                  width={528}
                  height={528}
                  delayMs={900}
                  className="demos relative block h-auto w-full"
                />
              </div>
            </div>
          </div>

          {/* The claim card no longer holds the tap (it is docked at the
              foot below), so it is the standard card at level 1 at the
              headliner's sheet radius (/boss). Another claim is a bare
              glyph on its eyebrow row, Today's floor-card grammar. */}
          <section aria-label="The claim" className="card relative rounded-sheet p-5">
            <div className="flex min-h-[22px] items-center gap-2">
              <p className="eyebrow min-w-0 flex-1">The claim</p>
              <button
                type="button"
                aria-label="Another claim"
                onClick={() =>
                  setPrompt((p) => {
                    const pool = HOSTILE_PROMPTS.filter((x) => x.id !== p.id);
                    return pool[Math.floor(Math.random() * pool.length)] ?? p;
                  })
                }
                className="press -my-3 -mr-3 grid size-11 shrink-0 place-items-center rounded-control text-stone-500"
              >
                <IconShuffle size={20} />
              </button>
            </div>
            <div className="font-display mt-2 min-h-[3.75rem] text-title font-extrabold">
              <span
                key={prompt.id}
                className={`arrive dur-fast block text-balance ${
                  ready ? "" : "invisible"
                }`}
              >
                {prompt.claim}
              </span>
            </div>
            {/* The one rule that changes how you answer, at reading
                size rather than in a caps rider (modes-25). The free
                plan's allowance is said before the take (modes-6) on the
                recorder's own meter under Record my take since the review
                of the premium-states round. No tier mark on the card
                (#494): Hostile is free for every plan (#478); the door to
                Premium stands only at the cap, under its count. */}
            <div className="mt-2 flex min-h-6 items-center justify-between gap-3">
              <p className="text-caption text-stone-500">Argue either side.</p>
            </div>
          </section>

          {micBlocked ? (
            <div className="mt-4">
              <PermissionHelp video={false} missing={false} />
            </div>
          ) : (
            <ErrorNote>{error}</ErrorNote>
          )}

          {/* The boss's shape, flat on the ground: three numbers and
              their stat labels, no card. */}
          <dl className="mt-7 grid grid-cols-3 gap-3 pb-4 [@media(max-height:600px)]:mt-4 [@media(max-height:600px)]:pb-2">
            {shape.map((s) => (
              <div key={s.label} className="flex flex-col-reverse">
                <dt className="label-micro mt-1">{s.label}</dt>
                <dd className="font-display text-num-m tabular-nums">
                  {s.seconds}s
                </dd>
              </div>
            ))}
          </dl>

          {/* R3: the one tap docked at the foot, as on every flow (B6's
              offer): the shelf holds it at one y whatever the claim's
              length, and it clears the home indicator itself. */}
          <FooterShelf hairline={false}>
            <button
              type="button"
              onClick={() => void startRecording()}
              disabled={capped}
              className={`${ACTION_CLASS} ${DISABLED_CLASS}`}
            >
              Record my take
              {!capped && <TapTick moment="primary" />}
            </button>
            {/* The free plan's rounds on the recorder's own meter (the
                review of the premium-states round: one pattern, used, on
                every screen that counts): under the tap, as the recorder's
                stands under Record. At the cap, when the next round opens
                on this device's clock, and the door past the cap. */}
            {((premium === false && allowance) || capped) && (
              <div role="status" className="mt-2 flex flex-col items-center">
                <AllowanceMeter
                  className="arrive"
                  used={capped ? HOSTILE_FREE_ROUNDS : HOSTILE_FREE_ROUNDS - (allowance?.left ?? HOSTILE_FREE_ROUNDS)}
                  of={HOSTILE_FREE_ROUNDS}
                  count={roundsUsed(capped ? HOSTILE_FREE_ROUNDS : HOSTILE_FREE_ROUNDS - (allowance?.left ?? HOSTILE_FREE_ROUNDS), HOSTILE_FREE_ROUNDS)}
                  back={capped}
                  backLine={`${nextRound(backAt(new Date(nextAtMs), new Date(nowMs), clockLabel))}.`}
                />
                {capped && (
                  <button type="button" data-hostile-premium="" onClick={() => setPaywall(true)} className="text-link mt-1.5 text-plum-700">
                    <PremiumDoor>{SEE_PREMIUM}</PremiumDoor>
                  </button>
                )}
              </div>
            )}
          </FooterShelf>
          {paywall && <Paywall reason="Hostile Q&A" onClose={() => setPaywall(false)} />}
        </>
      )}

      {phase === "recording" && (
        <div className="flex flex-1 flex-col">
          <p className="eyebrow mt-4">
            {isTake
              ? "Your take"
              : `Answer ${answeredSoFar + 1} of ${HOSTILE_ROUNDS}`}
          </p>
          {/* The clock is the hero while the mic is hot, so the claim
              steps back to the bold body line LessonBody uses when the
              name isn't the instruction. */}
          <h1 className="font-display mt-1.5 text-body font-bold">
            {isTake ? prompt.claim : (pending?.question ?? "")}
          </h1>
          <div className="flex flex-1 flex-col items-center justify-center">
            {/* The mic is HOT and the screen has to say so (#193): a
                bare countdown read as think-time. The dot and bar are
                driven by the live level, so they move when you speak,
                which is the only proof of listening a screen can give. */}
            <div className="flex items-center gap-2">
              {/* Live is rust, as a warning is (#448): terracotta on this
                  screen is Done, and nothing else. */}
              <span
                aria-hidden
                className="h-2.5 w-2.5 rounded-full bg-rust"
                style={{
                  transform: `scale(${1 + level * 1.4})`,
                  opacity: 0.55 + level * 0.45,
                }}
              />
              <span className="label-micro !text-rust">
                recording
              </span>
            </div>
            <div className="font-display mt-3 text-num-hero tabular-nums figures-fixed">
              {Math.max(0, cap - seconds)}
            </div>
            <div className="label-micro mt-2">seconds left</div>
            {/* Bars are square, trough and fill (#234), and the level
                reads in the loop's own meter colour: terracotta-500 is
                the one tap on this screen and it is the Done button. */}
            <div className="mt-5 h-1.5 w-full max-w-[220px] overflow-hidden bg-sand">
              <div
                className="h-full bg-stone-400"
                style={{ width: `${Math.round(level * 100)}%` }}
              />
            </div>
            <Image
              src="/demos-listening.webp"
              alt="Demos is listening"
              width={72}
              height={72}
              className="demos mt-7 w-[72px]"
            />
          </div>
          <button
            type="button"
            onClick={() => void stopRecording()}
            className={`${ACTION_CLASS} mt-7`}
          >
            Done
            {/* Done plays `recordStop` once the mic is closed. */}
            <TapTick moment={null} />
          </button>
        </div>
      )}

      {(phase === "thinking" || phase === "judging") && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-1 flex-col items-center justify-center text-center"
        >
          {/* Demos's sprite matches what he's DOING (#194): listening
              while you speak, working while he thinks. There is no
              thinking pose in the set; the working pose is the honest
              stand-in, and it's the app's idea of thinking anyway. */}
          <Image
            src="/demos-practice.webp"
            alt=""
            width={140}
            height={140}
            className="demos w-[140px]"
          />
          <p className="mt-4 text-body text-stone-500">
            {phase === "judging"
              ? "Demos is weighing it up…"
              : "Demos is chewing on that…"}
          </p>
        </div>
      )}

      {phase === "question" && pending && (
        <div className="flex flex-1 flex-col">
          {/* What Demos cannot take goes over the question, never between
              it and him (#564): his room grows first (1000 to 1) and stops
              where his widest stands 12 under the label, so a short
              question on a tall phone sits over his head, not over bare
              ground, and the three read as one picture. */}
          <div aria-hidden className="flex-[1_1_0%]" />
          <p className="eyebrow mt-4">
            Question {answeredSoFar + 1} of {HOSTILE_ROUNDS}
          </p>
          {/* Said in order (F8): what you said lands first, then, a beat
              later, his question as the screen's title. Record is live
              from the first frame; nothing waits on the words. */}
          {pending.quoted && (
            <QuoteLine
              key={`q:${pending.question}`}
              quoted={pending.quoted}
              lead={QUOTE_LEAD_MS}
              className="mt-3 text-body text-stone-500"
            />
          )}
          {/* The question is this screen's one thing (#564): on a phone
              740 tall and up it takes Today's topic sizes, 40, then 34
              past 40 characters, then 28 past 60 (lib/topics.ts), so a
              short question fills the room a 26px one left bare. */}
          <Says
            key={pending.question}
            as="h1"
            text={pending.question}
            lead={questionLead}
            className={`hostile-question font-display mt-3 text-title text-balance${
              pending.question.length > LONGER_TOPIC
                ? " hostile-question-longer"
                : pending.question.length > LONG_TOPIC
                  ? " hostile-question-long"
                  : ""
            }`}
          />
          {/* Whose question it is (#563, the register's risk 5): the
              verdict says "AI-generated feedback", so the question says
              the same, landing as its last word does. */}
          <p
            className="mt-2 text-caption text-stone-400"
            style={{ "--says-lead": `${questionLead + SAYS_LINE_MS}ms` } as CSSProperties}
          >
            <span className="says-word">AI-generated question</span>
          </p>
          {micBlocked ? (
            <div className="mt-4">
              <PermissionHelp video={false} missing={false} />
            </div>
          ) : (
            <ErrorNote>{error}</ErrorNote>
          )}
          {/* The free height is his (principle 7), as on the intro: Demos
              speaking, as big as the room allows, standing on the claim
              you are defending. His widest is 110% of the column (#564):
              the render's body is 91% of its square, so at 110% his tail
              and paw meet the column's edges; capped at 330 his body was
              300 of a 350 column and the question stood over about 115pt
              of bare ground at 390x844. His least is 116 (#563); a room
              under 104, a long question on a 320x568 phone, has no Demos
              (`.hostile-q-room`), so Record stays on the screen. */}
          <div
            aria-hidden
            className="hostile-q-room relative mt-3 flex-[1000_1_0%] max-h-[calc((min(100vw,430px)-40px)*1.06)]"
          >
            <div className="absolute inset-0 [container-type:size]">
              <div data-demos="" className="topic-demos pointer-events-none absolute -bottom-3 left-1/2 w-[clamp(116px,calc(100cqh+12px),110cqw)] -translate-x-1/2">
                <span className="rep-ground" />
                <DemosFigure
                  pose="speaking"
                  src="/demos-onboard-speaking.webp"
                  width={528}
                  height={528}
                  className="demos relative block h-auto w-full"
                />
              </div>
            </div>
          </div>
          <section aria-label="The claim" className="card relative rounded-sheet px-5 py-4">
            <p className="eyebrow">The claim</p>
            <p className="font-display mt-1 text-detail font-bold text-balance">{prompt.claim}</p>
          </section>
          <button
            type="button"
            onClick={() => void startRecording()}
            className={`${ACTION_CLASS} mt-4`}
          >
            Record my answer · {ANSWER_SECONDS}s
            <TapTick moment="primary" />
          </button>
        </div>
      )}

      {phase === "verdict" && verdict && (
        <>
          <p className="eyebrow mt-4">The verdict</p>
          <h1 className="font-display mt-1.5 text-title">{prompt.claim}</h1>

          {/* Three judged dimensions, so the dimension card's grammar:
              one card, rows under hairlines (#234). They are a model's
              read, never a measurement, and the label over them says
              whose read it is (map 2.4). The rows land one at a time,
              each number rolling up from zero. */}
          <p className="mt-7 text-caption text-stone-500">Demos&apos;s read, out of 100</p>
          <div className="card mt-2 px-4 py-1">
            <VerdictRow
              name="Held the claim"
              dim={verdict.held}
              shown={landed >= 1}
              still={still}
              held={hostileWon(verdict.held.score)}
              checkRef={heldCheck}
            />
            <VerdictRow name="Answered the question" dim={verdict.answered} shown={landed >= 2} still={still} />
            <VerdictRow name="Stayed steady" dim={verdict.composed} shown={landed >= 3} still={still} />
          </div>

          {/* Demos speaks the way he does on results (A4): his voice in
              the one bubble, beside him, with no terracotta wash. He
              comes in after the rows, and his line lands a word at a
              time; the bubble holds its size from the first frame. */}
          <div className={`mt-7 flex items-start gap-3 ${landed >= 4 ? "arrive" : "opacity-0"}`}>
            <Image
              src="/demos-speaking.webp"
              alt="Demos"
              width={62}
              height={62}
              className="demos w-[62px] shrink-0"
            />
            <div className="min-w-0 flex-1">
              <SpeechBubble tail="left">
                {landed >= 4 ? (
                  <Says text={verdict.coachLine} lead={120} />
                ) : (
                  <p className="invisible">{verdict.coachLine}</p>
                )}
              </SpeechBubble>
              <p className="mt-2 pl-1 text-caption text-stone-400">
                AI-generated feedback
                <br />
                <AiReport where="Hostile Q&A, the verdict" id={takeResult?.repId} />
              </p>
            </div>
          </div>

          {/* The speech numbers the daily debrief gets (#194): the take
              ran the full engine, so its measurements belong here too. */}
          {takeResult && (
            <div className="card mt-7 p-4">
              <p className="eyebrow">Your take, measured</p>
              <div className="mt-3 flex gap-3">
                <TakeStat
                  label={ALL_FILLERS}
                  value={String(takeResult.metrics.fillerCount)}
                  /* "a minute" held together: at 375 it broke as "3.9 a / minute". */
                  note={`${takeResult.metrics.fillersPerMin} a\u00a0minute`}
                />
                {/* The results walk's own words for the pace band, one
                    line in a column of four ("target 130-160" broke at
                    its hyphen at 390). */}
                <TakeStat
                  label={WORDS_A_MINUTE}
                  value={String(takeResult.metrics.wpm)}
                  note={
                    takeResult.metrics.wpm > WPM_ZONE.high
                      ? "sprinting"
                      : takeResult.metrics.wpm >= WPM_ZONE.low
                        ? "in the zone"
                        : "strolling"
                  }
                />
                {/* The pauses the Pausing trait counts, between sentences, over
                    the take (#495): every pause of 0.8s or more counted the
                    mid-sentence ones too, the fault Demos names, in sage. */}
                <TakeStat
                  label="Pauses"
                  value={String(pausesBetween(takeResult.metrics.pauses))}
                  note="between sentences"
                />
                {takeResult.ethosIndex !== null && (
                  <TakeStat
                    label="Ethos"
                    value={String(takeResult.ethosIndex)}
                    note="/1000"
                  />
                )}
              </div>
              {/* A door, so the row's chevron, never a typed arrow and
                  never the tap colour: the foot holds this screen's tap. */}
              <Link
                href="/history"
                className="text-link press mt-1 inline-flex min-h-11 items-center gap-1.5"
              >
                Full debrief in the Log
                <Disclosure />
              </Link>
            </div>
          )}

          <p className="mt-3 text-caption leading-relaxed text-stone-500">
            {banked
              ? "Your take is saved in the Log as a recording."
              : "This debrief is on this screen only."}
          </p>

          <div className="flex-1" />
          {/* The end (F8): another claim while a round is left, with the
              way back as the quiet way out; with none left, the way back
              is the tap. Back is where you came from: Practice, or Today
              since #478. */}
          {takeLeft ? (
            <>
              <button
                type="button"
                onClick={anotherClaim}
                className={`${ACTION_CLASS} mt-7`}
              >
                Another claim
              </button>
              <Link
                href={parent.href}
                className="text-link press mx-auto mt-1 inline-flex min-h-11 items-center"
              >
                Back to {parent.label}
              </Link>
            </>
          ) : (
            <Link href={parent.href} className={`${ACTION_CLASS} mt-7`}>
              Back to {parent.label}
            </Link>
          )}
        </>
      )}

      {phase === "error" && failure && (
        <>
          {/* What happened, what is safe, one action (the premium-states
              plan, P4): the claim stays the screen's title, the recording
              the screen still holds stands on the recorder's warm panel
              (the take as the scoring wait and the felt check show it),
              and the tap does the one thing that can work. */}
          <p className="eyebrow mt-4">Hostile Q&amp;A</p>
          <h1 className="font-display mt-1.5 text-title text-balance">{prompt.claim}</h1>
          {failedAt.current === "send" ? (
            /* A take or an answer that didn't send: the recorder's own
               object for the same moment (components/rep/TakeAtRest.tsx;
               the review of the premium-states round), "Recorded", its
               length at the hero size, its wave at rest and Play on the
               take itself, then the title and what happened. */
            <div data-look="hostile-failure" className="mt-5 flex flex-1 flex-col">
              <div data-look="hostile-held" className="flex flex-1 flex-col">
                <TakeAtRest
                  audioUrl={heldUrl}
                  seconds={keptTakes[0]?.seconds ?? 0}
                  levels={keptTakes[0]?.levels ?? []}
                  play="Play"
                  title={failure.title}
                  body={failure.body}
                />
              </div>
            </div>
          ) : (
            <>
              {/* The verdict's round: every recording the server holds, as
                  the lobby says the round's shape (three figures, their
                  labels), on the same warm panel. */}
              <section
                aria-label={`${failure.held}, ${keptTakes.map((t) => clock(t.seconds)).join(", ")}`}
                data-look="hostile-held"
                className="topic-card scoring-panel mt-5 flex min-h-[148px] flex-1 flex-col justify-between overflow-hidden rounded-sheet px-5 pt-5 pb-4"
              >
                <dl aria-hidden className="grid grid-cols-3 gap-3">
                  {keptTakes.map((t, i) => (
                    <div key={i} className="flex flex-col-reverse">
                      <dt className="label-data topic-eyebrow mt-1">{i === 0 ? "Your take" : `Answer ${i}`}</dt>
                      <dd className="font-display text-num-m tabular-nums figures-fixed text-ink">{clock(t.seconds)}</dd>
                    </div>
                  ))}
                </dl>
                <div aria-hidden className="relative -mx-1 mt-3 max-h-[200px] min-h-10 flex-1">
                  <div className="absolute inset-0 flex items-center">
                    <ScoringWave levels={keptTakes.flatMap((t) => t.levels)} height="100%" still />
                  </div>
                </div>
              </section>
              <div data-look="hostile-failure" className="mt-5">
                <FocusTitle>{failure.title}</FocusTitle>
                <p className="mt-1 text-body text-pretty text-stone-600">{failure.body}</p>
              </div>
            </>
          )}
          {micBlocked && (
            <div className="mt-4">
              <PermissionHelp video={false} missing={false} />
            </div>
          )}
          <FooterShelf hairline={false}>
            {/* Offline the tap waits, and says what for (aria-disabled,
                never disabled: the keyboard keeps its place on it). */}
            <button
              type="button"
              data-look="hostile-retry"
              onClick={retryFailed}
              aria-disabled={failure.waiting ? true : undefined}
              className={failure.waiting ? WAITING_TAP_CLASS : ACTION_CLASS}
            >
              {failure.waiting ?? failure.tap}
              {!failure.waiting && <TapTick moment="primary" />}
            </button>
            {(failure.again || failure.help) && (
              <div className="mt-1 flex justify-center gap-6">
                {failure.again && (
                  <button type="button" data-look="hostile-again" onClick={recordAgain} className="text-link press inline-flex min-h-11 items-center">
                    {failure.again}
                  </button>
                )}
                {failure.help && (
                  <a data-look="hostile-email" href={problemMailto(failure.help)} className="text-link press inline-flex min-h-11 items-center">
                    Email us
                  </a>
                )}
              </div>
            )}
          </FooterShelf>
        </>
      )}

      {/* What a failed step came to, said once (DESIGN rule 10; the review
          of the premium-states round): always mounted, so a change is news. */}
      <p role="status" data-hostile-said="" className="sr-only">
        {phase === "error" && failure ? `${failure.title}. ${failure.body}` : ""}
      </p>
    </main>
  );
}

/** A failure's title, which takes the focus as it lands (tabIndex -1, no ring), so a screen reader starts there. */
function FocusTitle({ children }: { children: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, [children]);
  return (
    <h2 ref={ref} tabIndex={-1} className="detail-head text-balance outline-none">
      {children}
    </h2>
  );
}

/**
 * A failure in the error grammar (system-10, #246): the control surface
 * with rust words, as the auth forms and Upload draw it. Never
 * the tap's fill, which means go, and never the coach's wash, which reads
 * as Demos talking.
 */
function ErrorNote({ children }: { children: string | null }) {
  if (!children) return null;
  return (
    <p
      role="alert"
      className="mt-3 rounded-control border border-edge bg-surface px-4 py-3 text-caption leading-relaxed text-rust"
    >
      {children}
    </p>
  );
}

/** A tile's label inside a card is the micro register, and its column
 *  reserves two lines so four numbers share one baseline. */
function TakeStat({
  label,
  value,
  note,
  earned = false,
}: {
  label: string;
  value: string;
  note: string;
  earned?: boolean;
}) {
  return (
    <div className="min-w-0 flex-1">
      <div className="label-micro block min-h-[26px] leading-[1.3]">
        {label}
      </div>
      <div
        className={`font-display mt-1 text-num-m leading-none tabular-nums ${earned ? "text-sage-700" : ""}`}
      >
        {value}
      </div>
      {/* The note reserves two lines so a wrapping one never leaves
          the row of four ragged. */}
      <div className="mt-1.5 min-h-[34px] text-caption leading-snug text-stone-500">
        {note}
      </div>
    </div>
  );
}

function VerdictRow({
  name,
  dim,
  shown,
  still = false,
  held = false,
  checkRef,
}: {
  name: string;
  dim: VerdictDim;
  /** Landed: the row arrives and its number rolls up from zero. */
  shown: boolean;
  /** Reduced motion: the number is simply there. */
  still?: boolean;
  /** The claim held, at the Strong band: the round is won, and the row says so with a sage check. */
  held?: boolean;
  /** The check, which the verdict's clock stamps on the round's DING. */
  checkRef?: Ref<HTMLSpanElement>;
}) {
  return (
    <div
      className={`border-b border-hairline py-3 last:border-b-0 ${shown ? "arrive" : "opacity-0"}`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <div className="font-display text-row leading-tight">{name}</div>
          {held && (
            /* Earned, so sage (DESIGN principle 2), and said in words
               too: a shape is never the whole message (principle 10). */
            <span
              ref={checkRef}
              role="img"
              aria-label={BAND_WORD.strong}
              className="flex size-5 shrink-0 items-center justify-center self-center rounded-full bg-sage-600 text-white"
            >
              <IconCheck size={13} />
            </span>
          )}
        </div>
        <div className="font-display shrink-0 text-num-m leading-none tabular-nums">
          <RollNumber text={shown ? String(dim.score) : "0"} value={shown ? dim.score : 0} instant={still} />
        </div>
      </div>
      <p className="mt-2 text-caption leading-relaxed text-stone-500">
        {dim.citedMoment}
      </p>
      <p className="mt-1 text-caption leading-relaxed text-stone-600">
        {dim.improve}
      </p>
    </div>
  );
}

/**
 * "You said: “…”", landing a word at a time on Says's clock
 * (components/Says.tsx, the same `.says-word` and its variables), with
 * the quote in ink: Says sets one style for a line, and this one has
 * two. Screen readers get the sentence once, whole.
 */
function QuoteLine({
  quoted,
  lead,
  className,
}: {
  quoted: string;
  lead: number;
  className?: string;
}) {
  const words = [
    ...["You", "said:"].map((w) => ({ w, quote: false })),
    ...`“${quoted}”`.split(" ").map((w) => ({ w, quote: true })),
  ];
  const step = Math.min(30, SAYS_LINE_MS / words.length);
  return (
    <p
      className={className}
      style={
        {
          "--says-step": `${step.toFixed(1)}ms`,
          "--says-lead": `${lead}ms`,
        } as CSSProperties
      }
    >
      <span className="sr-only">You said: “{quoted}”</span>
      <span aria-hidden>
        {words.map(({ w, quote }, i) => (
          <Fragment key={i}>
            {i > 0 && " "}
            <span
              className={`says-word ${quote ? "font-semibold text-ink" : ""}`}
              style={{ "--i": i } as CSSProperties}
            >
              {w}
            </span>
          </Fragment>
        ))}
      </span>
    </p>
  );
}
