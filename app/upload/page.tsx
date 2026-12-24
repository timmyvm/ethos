"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AudioScrubber } from "@/components/AudioScrubber";
import { Flow, FlowBar, FlowBody, Foot } from "@/components/press/Flow";
import { Key, KeyLink } from "@/components/press/Key";
import { Stand } from "@/components/press/Stand";
import { TakeStage } from "@/components/rep/TakeStage";
import { RepResult } from "@/components/RepResult";
import { OneGroove } from "@/components/result/OneGroove";
import { useTakeAudio } from "@/components/TakeAudio";
import type { AnalyzeResponse } from "@/app/api/analyze/route";
import { backRetraces, goBack } from "@/lib/back";
import { uploadKey } from "@/lib/client-key";
import { fetchReps, type RepRow } from "@/lib/client-data";
import { fileVoice } from "@/lib/file-voice";
import { grooveFor } from "@/lib/life";
import { markRulesNoteTold, rulesNoteForAnswer, rulesNoteShown, rulesNoteTold } from "@/lib/pause-rules";
import { sendWithRetry } from "@/lib/rep-outbox";
import { ensureSession, sessionToken } from "@/lib/supabase-browser";
import { needsSupport } from "@/lib/support-line";
import { takeClock } from "@/lib/take-outcome";
import { backAt, useClockLabel } from "@/lib/time-label";
import { BACK, HELD, OFFLINE, UPLOAD_MAX_MB, UPLOAD_MAX_MINUTES, sendProblem, tooBig, tooLong, uploadTooBig, uploadTooLong, type UploadProblem } from "@/lib/upload";
import { curly } from "@/lib/typeset";
import { useOnline } from "@/lib/use-online";
import { lineOf } from "@/lib/voice-line";

const GAMES = "/games";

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
 * along the line their own voice makes; what it came to.
 *
 * It banks as a recording (lesson `upload`), so it counts as today's practice.
 * The loudness of a file is never sent, and the engine scores that honestly
 * (#122: absent evidence, not guessed evidence); the line on the wait is read
 * off the file on the phone (lib/file-voice.ts) and is only a picture.
 *
 * What goes wrong is said where the file was chosen, in the place of what is
 * asked for there (lib/upload.ts), and the number it broke is the one that turns
 * red. A file that can go again is still in hand: nobody has to find it twice,
 * and at a limit nobody has to press anything either: it goes when the limit lets it.
 */
export default function UploadPage() {
  const router = useRouter();
  const online = useOnline();
  const clock = useClockLabel();
  const [phase, setPhase] = useState<"pick" | "listening" | "done">("pick");
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<UploadProblem | null>(null);
  const [levels, setLevels] = useState<number[]>([]);
  const [seconds, setSeconds] = useState(0);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  /** a file is over the page, on a computer */
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  /* The file's one audio element (#424): Hear it back and a pressed word play through it. */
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

  function stop(why: UploadProblem) {
    setProblem(why);
    setPhase("pick");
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
    setPhase("listening");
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
        2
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
      setPhase("done");
    } catch {
      if (here.current) stop(sendProblem({ status, online: navigator.onLine !== false }));
    }
  }

  /* The limit opens, and the file goes, for as long as they are still here. */
  const goes = useRef(() => {});
  goes.current = () => { if (file) void analyze(file); };
  const sendsAt = phase === "pick" && online ? problem?.at?.getTime() : undefined;
  useEffect(() => {
    if (sendsAt === undefined) return;
    const id = window.setTimeout(() => goes.current(), Math.min(2_147_483_647, Math.max(0, sendsAt - Date.now())));
    return () => window.clearTimeout(id);
  }, [sendsAt]);

  const choose = () => input.current?.click();
  const another = () => {
    setPhase("pick");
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
  /* words the support line comes up for (components/RepResult.tsx): nothing on the line is marked, and no more is asked for */
  const heavy = useMemo(() => needsSupport(result?.transcript), [result]);
  const groove = useMemo(
    () => (result && m ? grooveFor({ id: result.repId ?? "upload", created_at: "", lesson_id: "upload", duration_s: m.durationS, fillers: m.fillers, pauses: m.pauses, voice: levels.length ? lineOf(levels).map((v) => Math.round(v * 100)) : null }) : null),
    [result, m, levels]
  );

  if (phase === "listening") {
    return (
      <Flow>
        <FlowBar onBack={leave} label="Back to Games" />
        <FlowBody>
          <h1 className="topic rise" data-size="m">Listening to it</h1>
          <div className="flex-1" />
          <TakeStage levels={levels} seconds={seconds} reading>
            <p role="status" className="tip" style={{ minHeight: "min(62px, 8cqh)", marginTop: "min(14px, 1.6cqh)" }}>A long one takes a little while.</p>
          </TakeStage>
        </FlowBody>
        {/* Its place is kept: the keys come up here, and nothing above them moves. */}
        <Foot hidden><span style={{ height: 48 }} /></Foot>
      </Flow>
    );
  }

  if (phase === "done" && result && m && groove) {
    return (
      <Flow>
        <FlowBar onBack={leave} label="Back to Games" />
        <FlowBody>
          <h1 className="head">Your recording</h1>
          {take.element}
          <RepResult
            result={result}
            take={take}
            rulesNote={rulesText}
            beside={result.scorable !== false ? <OneGroove groove={groove} size="min(132px, 31vw)" label={`Its groove, ${takeClock(m.durationS)}`}><b style={{ font: "800 min(21px, 5.4vw)/1 var(--font-lexend)", letterSpacing: "-0.005em" }}>{takeClock(m.durationS)}</b></OneGroove> : null}
            player={audioUrl ? <AudioScrubber take={take} durationS={m.durationS} fillers={heavy ? [] : m.fillers} pauses={m.pauses} bars={levels.length ? lineOf(levels) : undefined} /> : undefined}
          />
        </FlowBody>
        <Foot>
          <KeyLink href="/history">See it in the Log</KeyLink>
          {heavy ? null : <Key tone="quiet" onClick={another}>Another file</Key>}
        </Foot>
      </Flow>
    );
  }

  const again = problem?.again && file ? file : null;
  /* With no internet nothing can be sent: the key is down, and comes up by itself when there is. */
  const said = !online ? (again ? HELD : OFFLINE) : problem === HELD ? BACK : problem;
  /* What a file may be is said until one is chosen, and to somebody whose own was over it. Anywhere else it is beside the point. */
  const half = (which: "length" | "size") => (said?.over === which ? "font-bold text-bad-ink" : undefined);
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
      <FlowBar onBack={leave} label="Back to Games" />
      <FlowBody>
        <div key={said?.title ?? "ask"} className={said ? "rise" : undefined} role={said ? "alert" : undefined}>
          <h1 className="head">{over ? "Drop it here" : said ? said.title : "One you made earlier"}</h1>
          <p className="tip mt-2">{said ? curly(said.body) : "A voice memo, a run-through, a bit of a meeting. It counts as today’s practice."}</p>
        </div>
        <Stand pose={said && said !== BACK ? "think" : "listen"} />
      </FlowBody>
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
      <Foot>
        {!said || said.over ? <p className="text-caption text-ink-2" data-upload-limits="">Up to <span className={half("length")}>{UPLOAD_MAX_MINUTES}{"\u00a0"}minutes</span> and <span className={half("size")}>{UPLOAD_MAX_MB}{"\u00a0"}MB</span></p> : null}
        {said?.account ? (
          <KeyLink href="/signup">Create an account</KeyLink>
        ) : again && said?.at ? (
          <Key disabled>Sends {backAt(said.at, new Date(), clock)}</Key>
        ) : again ? (
          <>
            <Key tone={said === BACK ? "go" : "plain"} disabled={!online} onClick={() => void analyze(again)}>Send it again</Key>
            {said?.any ? null : <Key tone="quiet" onClick={choose}>Choose another</Key>}
          </>
        ) : (
          <Key disabled={!online} onClick={choose}>{problem ? "Choose another" : "Choose a file"}</Key>
        )}
      </Foot>
    </Flow>
  );
}
