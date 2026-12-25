"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { useAsking } from "@/components/AiConsentGate";
import { Flow, FlowBar, FlowBody, Foot } from "@/components/press/Flow";
import { Key, KeyLink } from "@/components/press/Key";
import { boxOf, comeFrom, leaveAt, leaveCopy, type Box } from "@/components/press/carry";
import { still } from "@/components/press/still";
import { Wait } from "@/components/rep/Wait";
import { RepResult } from "@/components/RepResult";
import { useTakeAudio } from "@/components/TakeAudio";
import { StandsOn } from "@/components/ui/StandsOn";
import type { AnalyzeResponse } from "@/app/api/analyze/route";
import { backRetraces, goBack } from "@/lib/back";
import { uploadKey } from "@/lib/client-key";
import { fetchReps, type RepRow } from "@/lib/client-data";
import { fileVoice } from "@/lib/file-voice";
import { haptic } from "@/lib/haptics";
import { grooveFor } from "@/lib/life";
import { markRulesNoteTold, rulesNoteForAnswer, rulesNoteShown, rulesNoteTold } from "@/lib/pause-rules";
import { ladder, sendWithRetry } from "@/lib/rep-outbox";
import { playSound } from "@/lib/sound";
import { ensureSession, sessionToken } from "@/lib/supabase-browser";
import { needsSupport } from "@/lib/support-line";
import { tooBig, tooLong, sendProblem, uploadTooBig, uploadTooLong, UPLOAD_ASK, type UploadProblem } from "@/lib/upload";
import { useOnline } from "@/lib/use-online";
import { lineOf } from "@/lib/voice-line";
import { GO_ANYWAY, nextWait, OUT_MS, readBack, SAY_MS, TURN_MS, WAIT_START, waitSays, type WaitState } from "@/lib/wait";

const GAMES = "/games";

type Phase = "pick" | "listening" | "done";

const one = (what: string) => document.querySelector<HTMLElement>(`main ${what}`);
/** The number is on the page, and is heard and felt. */
const LANDS_MS = 300;

/**
 * It has come back. Their words, which have been there for a while, go down to where they are on
 * this page (`was` is where they were), what he caught lit in them, and in the room that leaves
 * over them the record comes in from the side, still turning, and the number lands.
 */
function arrive(was: Box | null) {
  const comes = (el: Element | null | undefined, from: Keyframe, delay: number, duration = 420, easing = "cubic-bezier(0.23, 1, 0.32, 1)") => void el?.animate([{ opacity: 0, ...from }, { transform: "none", opacity: 1 }], { delay, duration, easing, fill: "backwards" });
  const [said, words, top] = [one(".take-said"), one(".take-said .words"), one(".take-top")];
  comes(said, was && words ? { transform: `translateY(${was.top - boxOf(words).top}px)`, opacity: 1 } : { transform: "translateY(10px)" }, 0);
  comes(one(".take-hint"), {}, 260, 200);
  comes(top?.querySelector(".take-record"), { transform: "translateX(70%)" }, 100);
  top?.querySelector(".take-record .rc-spin")?.animate([{ transform: "rotate(260deg)" }, { transform: "none" }], { delay: 100, duration: 760, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: "backwards" });
  comes(top?.querySelector(".huge, .take-says"), { transform: "translateY(12px) scale(0.92)" }, LANDS_MS - 90, 260, "cubic-bezier(0.34, 1.56, 0.64, 1)");
  top?.querySelectorAll(".stars > span").forEach((star, i) => comes(star, { transform: "scale(0.4)" }, LANDS_MS + 60 + i * 70, 260, "cubic-bezier(0.34, 1.56, 0.64, 1)"));
  top?.querySelectorAll(".take-under, .take-earned").forEach((line) => comes(line, {}, LANDS_MS + 120, 200));
  comes(one(".shelf"), { transform: "translateY(56px)" }, 80, 340);
}

/** How long a file runs, without sending it. Null is not known (some webm files say Infinity), and not known goes ahead. */
function readDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const a = new Audio();
    const done = (v: number | null) => {
      window.clearTimeout(timer);
      URL.revokeObjectURL(url);
      resolve(v);
    };
    const timer = window.setTimeout(() => done(null), 5000);
    a.onloadedmetadata = () => done(Number.isFinite(a.duration) ? a.duration : null);
    a.onerror = () => done(null);
    a.src = url;
  });
}

/**
 * A recording made somewhere else (DECISIONS #185): a voice memo, a
 * run-through from the camera roll, a bit of a meeting, through the same engine
 * every recording gets. Three screens, one thing each: choose it; he listens to it,
 * which is the same page as the wait after a recording (components/rep/Wait.tsx);
 * what it came to, which is the same page a recording has in the Log.
 *
 * It banks as a recording (lesson `upload`), so it counts as today's practice.
 * The loudness of a file is never sent, and the engine scores that honestly
 * (#122: absent evidence, not guessed evidence); the line on the wait is read
 * off the file on the phone (lib/file-voice.ts) and is only a picture.
 *
 * What goes wrong is said where the file was chosen, on the same page, in the place
 * of what is asked for there: what happened, him on the key, and on the key the one
 * thing that would help (lib/upload.ts). A file that can go again is still in hand,
 * so nobody has to find it twice.
 */
export default function UploadPage() {
  const router = useRouter();
  const online = useOnline();
  const [phase, setPhase] = useState<Phase>("pick");
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<UploadProblem | null>(null);
  /** where the server is with it, and its words once they are written down */
  const [wait, setWait] = useState<WaitState>(WAIT_START);
  const [levels, setLevels] = useState<number[]>([]);
  const [seconds, setSeconds] = useState(0);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  /** a file is over the page, on a computer */
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  /* The file's one audio element (#424): the record and a pressed word play through it. */
  const take = useTakeAudio(audioUrl, result?.metrics.durationS ?? 0);
  /*
   * The first take under #476's pause rules (#491): an upload is a take, stored
   * with the mark, so when it is the account's first its delta reads high from
   * the rule and says so here, as the recorder's score does; after it, no later
   * take says it. The history is read while a file is picked, so the note is
   * there with the result. No "Best yet" stands on this screen, so only the
   * delta's note shows.
   */
  const priorRef = useRef<RepRow[] | null>(null);
  const [rulesText, setRulesText] = useState<string | null>(null);
  useEffect(() => {
    if (phase !== "pick") return;
    let live = true;
    fetchReps()
      .then((rows) => {
        if (live) priorRef.current = rows;
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [phase]);
  useEffect(() => {
    if (rulesText) markRulesNoteTold();
  }, [rulesText]);
  /* The clip is this page's own: it goes when the page does. */
  useEffect(() => () => { if (audioUrl) URL.revokeObjectURL(audioUrl); }, [audioUrl]);
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => { here.current = false; };
  }, []);

  /* Left while it is still listened to, the number is said where they are when it comes, as a recording's is (lib/rep-outbox.ts). */
  useEffect(() => ladder.watch(), []);

  /* One of the three takes the place of another in one frame. What is on both goes from where it was to where it is: he does, and their words. The rest of the last one goes from over it. */
  const shown = useRef<Phase>("pick");
  const words = useRef<Box | null>(null);
  const [came, setCame] = useState(false);
  const turn = (to: Phase) => {
    if (to === shown.current) return;
    shown.current = to;
    const [he, text] = [one(".demos"), one(".wait-words > p")];
    words.current = text && boxOf(text);
    if (to !== "done") leaveAt("him", he);
    leaveCopy(document.querySelector<HTMLElement>("main.flow"), to === "done" ? text : he);
    /* what stood at the foot goes down out of the way of what comes up there */
    document.querySelectorAll(".last-page :is(.key, .wait-stage, .wait-says)").forEach((el) => el.animate([{ transform: "none" }, { transform: "translateY(64px)" }], { duration: 150, easing: "cubic-bezier(0.4, 0, 1, 0.6)", fill: "forwards" }));
    setCame(true);
    setPhase(to);
  };
  useLayoutEffect(() => {
    if (phase !== "done") comeFrom("him", one(".demos"));
  }, [phase]);

  function stop(why: UploadProblem) {
    setProblem(why);
    turn("pick");
  }

  async function analyze(chosen: File) {
    setFile(chosen);
    setProblem(null);
    // The real ceiling is the platform's, before the route runs (lib/upload.ts).
    if (uploadTooBig(chosen.size)) return stop(tooBig(chosen.size));
    const length = await readDuration(chosen);
    if (!here.current) return;
    if (length !== null && uploadTooLong(length)) return stop(tooLong(length));
    setSeconds(length ?? 0);
    setLevels([]);
    setWait(WAIT_START);
    turn("listening");
    void fileVoice(chosen).then((heard) => { if (here.current) setLevels(heard); });
    let status = 0;
    try {
      const form = new FormData();
      form.append("audio", chosen, chosen.name || "upload.webm");
      form.append("lessonId", "upload");
      form.append("captureMode", "voice");
      form.append("tzOffset", String(new Date().getTimezoneOffset()));
      /* The file's own key (#436): every try of this file carries it, so
         the server stores it once. One quiet retry rides on that (a
         dropped connection, a gateway 5xx), and the same file picked
         again after a send that landed without its answer opens the
         recording already stored instead of filing a second. */
      form.append("clientId", uploadKey(chosen));
      const out = await sendWithRetry(
        form,
        (force) => (force ? sessionToken(true) : ensureSession()),
        undefined,
        2,
        (event) => { if (here.current) setWait((w) => nextWait(w, event)); }
      );
      status = out.status;
      const data = out.data as
        | (AnalyzeResponse & { error?: string; duplicate?: boolean })
        | null;
      if (!here.current) return;
      if (!out.ok || !data || data.error) return stop(sendProblem({ status, data, online: navigator.onLine !== false }));
      if (data.duplicate && data.repId) {
        router.replace(`/rep/${data.repId}`);
        return;
      }
      setResult(data);
      setRulesText(
        rulesNoteShown(rulesNoteForAnswer(data, priorRef.current, rulesNoteTold()), {
          scorable: data.scorable !== false,
          earned: null,
        })
      );
      setAudioUrl(URL.createObjectURL(chosen));
      turn("done");
    } catch {
      if (here.current) stop(sendProblem({ status, online: navigator.onLine !== false }));
    }
  }

  const choose = () => input.current?.click();
  const another = () => {
    turn("pick");
    setResult(null);
    setRulesText(null);
    setAudioUrl(null);
    setFile(null);
  };
  const leave = () => {
    if (backRetraces(GAMES)) goBack();
    else router.push(GAMES);
  };

  const m = result?.metrics;
  /* words the support line comes up for (components/RepResult.tsx): no more is asked for */
  const heavy = useMemo(() => needsSupport(result?.transcript), [result]);
  const groove = useMemo(
    () => (result && m ? grooveFor({ id: result.repId ?? "upload", created_at: "", lesson_id: "upload", duration_s: m.durationS, fillers: m.fillers, pauses: m.pauses, voice: levels.length ? lineOf(levels).map((v) => Math.round(v * 100)) : null }) : null),
    [result, m, levels]
  );

  /* it lands once, as it comes, and not at all on words like those */
  const lands = phase === "done" && !!result && !heavy;
  const counts = result?.ethosIndex != null;
  useLayoutEffect(() => { if (lands && !still()) arrive(words.current); }, [lands]);
  useEffect(() => {
    if (!lands || !counts) return;
    const id = window.setTimeout(() => { playSound("ding"); haptic("ding"); }, still() ? 0 : LANDS_MS);
    return () => window.clearTimeout(id);
  }, [lands, counts]);

  if (phase === "listening") return <Flow><Listening wait={wait} levels={levels} seconds={seconds} onLeave={leave} /></Flow>;

  if (phase === "done" && result && m && groove) {
    return (
      <Flow>
        <FlowBar onClose={leave} label="Back to Games" />
        <FlowBody>
          <h1 className="under rise" style={{ "--i": 3 } as CSSProperties}>{heavy ? "Your recording" : "Here’s how it went"}</h1>
          {take.element}
          <RepResult result={result} take={take} groove={groove} rulesNote={rulesText} where="An upload" />
        </FlowBody>
        <Foot>
          <KeyLink href="/history">See it in the Log</KeyLink>
          {heavy ? null : <Key tone="quiet" onClick={another}>Another file</Key>}
        </Foot>
      </Flow>
    );
  }

  const again = problem?.helps === "again" && file ? file : null;
  const { title, body } = problem ?? UPLOAD_ASK;
  /* With no internet nothing can be sent: the key is down and says so, and comes up by itself when there is. */
  const net = { disabled: !online, wants: "You’re offline" };
  const late = problem?.helps === "later", signs = problem?.helps === "account";
  return (
    <Flow
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={(e) => { if (e.currentTarget === e.target) setOver(false); }}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f) void analyze(f);
      }}
    >
      <FlowBar onClose={leave} label="Back to Games" />
      <div className="flow-stands" data-says={online ? undefined : "offline"}>
        {/* what the last page said goes first */}
        <div key={title} className={`flow-stands-words ${problem ? "rise" : ""}`} style={{ "--i": came ? 3 : 0 } as CSSProperties} role={problem ? "alert" : undefined}>
          <h1 className="under">{over ? "Drop it here" : title}</h1>
          <p className="mt-1 text-body text-pretty text-ink-2">{body}</p>
        </div>
        <StandsOn pose={over ? "listen" : problem ? problem.pose : online ? "peek" : "unplugged"} says={again ? <Key tone="quiet" onClick={choose}>Choose another</Key> : null} open={online}>
          {signs ? <KeyLink href="/signup">Create an account</KeyLink>
            : late ? <Key onClick={leave}>Back to Games</Key>
            : again ? <Key {...net} onClick={() => void analyze(again)}>Send it again</Key>
            : <Key {...net} onClick={choose}>{problem ? "Choose another" : "Choose a file"}</Key>}
        </StandsOn>
      </div>
      <input
        ref={input}
        id="upload-file"
        type="file"
        accept="audio/*,video/webm,video/mp4"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          /* the same file again is still a choice */
          e.target.value = "";
          if (f) void analyze(f);
        }}
      />
    </Flow>
  );
}

/** He has it, and goes through it. What he is doing is what the server has said it is, one thing at a time, and after a while in turns with the way out of here. */
function Listening({ wait, levels, seconds, onLeave }: { wait: WaitState; levels: number[]; seconds: number; onLeave: () => void }) {
  const asking = useAsking();
  const { nextAt, attempt } = useSyncExternalStore(ladder.subscribe, ladder.get, ladder.get);
  /* one try did not get to him, and the next is on its way */
  const again = !asking && wait.stage === "sending" && (nextAt !== null || attempt > 0);
  const says = useMemo(() => waitSays(wait), [wait]);
  const last = says.length - 1;
  const [at, setAt] = useState(0);
  const [late, setLate] = useState(false);
  useEffect(() => { setAt(0); }, [says[0]]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setAt((n) => Math.min(n, last)); }, [says, last]);
  useEffect(() => {
    if (asking || again || late) return;
    const id = window.setTimeout(() => setLate(true), OUT_MS);
    return () => window.clearTimeout(id);
  }, [asking, again, late]);
  useEffect(() => {
    if (asking || again || (at >= last && !late)) return;
    const id = window.setTimeout(() => setAt((n) => n + 1), at < last ? SAY_MS : TURN_MS);
    return () => window.clearTimeout(id);
  }, [asking, again, late, at, last]);
  const doing = says[Math.min(at, last)];
  return (
    <Wait
      title="Got it"
      says={again ? "Trying again" : late && at > last && (at - last) % 2 === 1 ? GO_ANYWAY : doing}
      aloud={again ? undefined : doing}
      words={readBack(wait)}
      coming={!wait.early && !again}
      levels={levels}
      seconds={seconds}
      pose={again ? "unplugged" : "listen"}
      listens={!again}
      under={asking}
      onLeave={onLeave}
      leaveLabel="Back to Games"
    />
  );
}
