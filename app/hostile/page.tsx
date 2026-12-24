"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { AnalyzeResponse } from "@/app/api/analyze/route";
import { AiReport } from "@/components/AiReport";
import { Notes, type Banked, type Source } from "@/components/hostile/Notes";
import { Sides } from "@/components/hostile/Sides";
import { Thinks } from "@/components/hostile/Thinks";
import { Turns } from "@/components/hostile/Turns";
import { useTake, type Heard, type Taken } from "@/components/hostile/use-take";
import { Verdict } from "@/components/hostile/Verdict";
import { Paywall } from "@/components/LazyPaywall";
import { PermissionHelp } from "@/components/PermissionHelp";
import { Bubble, plainLine } from "@/components/press/Bubble";
import { arriveStep, comeFrom, leaveAt, leaveCopy, leaveStep } from "@/components/press/carry";
import { Flow, FlowBar } from "@/components/press/Flow";
import { SwapIcon } from "@/components/press/icons";
import { Key, KeyLink } from "@/components/press/Key";
import { SLOTS } from "@/components/press/Line";
import { Stand } from "@/components/press/Stand";
import { still } from "@/components/press/still";
import { Kept } from "@/components/rep/Kept";
import { LeaveSheet } from "@/components/rep/LeaveSheet";
import { Blocked, Minute, RecordKey, Said, UnderKey } from "@/components/rep/Minute";
import { PlayTake } from "@/components/rep/PlayTake";
import { lieDown } from "@/components/rep/voice";
import { SupportSheet } from "@/components/SupportSheet";
import { aiConsentHere, askAiConsent, deviceConsentHeaders, isAiConsentRefusal } from "@/lib/ai-consent";
import { SEE_PREMIUM } from "@/lib/allowance-copy";
import { backRetraces, goBack } from "@/lib/back";
import { dayKey } from "@/lib/days";
import { fetchProfile, fetchReps } from "@/lib/client-data";
import { hostileKey } from "@/lib/client-key";
import { haptic, hapticAt } from "@/lib/haptics";
import { HOSTILE_PROMPTS, HOSTILE_TAKE_ID, claimOfTheDay, hostileAllowance, roundsLeft, type HostilePrompt, type HostileQuestion, type HostileVerdict } from "@/lib/hostile";
import { AI_QUESTION, ANSWER_WITH, TAKE_A_SIDE, WORN_OUT, leaveRound, noVerdict, notEnough, notSent, openWith, overKey, quoteOf, standOff, stoppedShort, takesOther, turnSeconds, turnedAway, type Side } from "@/lib/hostile-view";
import { sendWithRetry } from "@/lib/rep-outbox";
import { KEEP_FROM_S } from "@/lib/kept-take";
import { LATE_S, overSays, type AboutMinute } from "@/lib/rep-screen";
import { holdAwake as holdSoundAwake, silenceAll } from "@/lib/sound";
import { ensureSession, sessionToken } from "@/lib/supabase-browser";
import type { TakeOutcome } from "@/lib/take-outcome";
import { backAt, useClockLabel } from "@/lib/time-label";
import { curly } from "@/lib/typeset";
import { useBackFrom } from "@/lib/use-back-from";
import { useOnline } from "@/lib/use-online";
import { usePaywallReturn } from "@/lib/use-paywall-return";
import { lineOf } from "@/lib/voice-line";
import { holdAwake } from "@/lib/wake-lock";

/**
 * Hostile Q&A: they take a side, Demos takes the other, and he comes at what they
 * actually said, twice, in their own words. Then a verdict on how it held.
 *
 * It is one page that never leaves, and it is the recorder's (components/rep): the
 * claim or his question at the top left, the minute, the red key, all of it where
 * the recorder has it. Every turn is that screen, and between turns he stands on
 * the line they made and thinks. When his next question lands, the line lies down
 * under it and is there to be said again.
 *
 * What is sent and when (app/api/hostile):
 *  - each recording goes as it is stopped, with the round so far, and the answer is
 *    his next question, or that there are no more; then the verdict is asked for by
 *    itself, so that one that fails is asked for again and no answer is ever sent twice;
 *  - the opening is also an ordinary recording (/api/analyze): the streak, a coin,
 *    the Log. It goes the moment it is taken, off to one side, and the verdict is
 *    filed on it, so the server is told its id if it has one within eight seconds;
 *  - nothing said is thrown away by a failure. A recording that did not go is still on
 *    this screen, playable, with the one thing that can work now under it, and it
 *    goes by itself when the network is back or when a limit says it can.
 *
 * Free is three rounds in any 24 hours (#478, lib/hostile.ts), counted by the server
 * and said here from what the phone has read: at none left the key is down and says
 * when it comes back up. Unknown is never none: if the read failed, the server decides.
 */

type Phase = "floor" | "thinks" | "weighs" | "kept" | "verdict" | "notes";

/** A recording of theirs, on this screen. */
interface Held extends Taken { url: string }
/** One that he has. */
interface Turn extends Source { levels: number[] }
interface Round { said: Turn[]; asked: HostileQuestion[]; numbers: { fillersPerMin: number; midSentencePauses: number }[] }
const newRound = (): Round => ({ said: [], asked: [], numbers: [] });

/** What /api/hostile says back to a recording. */
interface Answer {
  error?: string;
  capped?: boolean;
  retryAfterS?: number;
  tooShort?: boolean;
  wordCount?: number;
  transcript?: string;
  fillersPerMin?: number;
  midSentencePauses?: number;
  question?: HostileQuestion | null;
  finished?: boolean;
  /** the words sounded like somebody thinking of harming themselves (#562) */
  support?: boolean;
  verdict?: HostileVerdict;
}

/** When his question starts, once he and the line are back where the minute is: felt, his first word, and the line going flat are all this one moment. */
const LANDS_MS = 430;
/** What is on a screen goes, and the next one comes. */
const GOES_MS = 190;
/** The verdict waits this long to be told which recording it is filed on. */
const BANK_MS = 8000;
/** There is one of him on a screen, and one line (DESIGN.md, 6), so what was where can be asked of the page. */
const one = (what: ".demos" | ".line") => document.querySelector<HTMLElement>(`main ${what}`);
const handOver = () => { const [line, him] = [one(".line"), one(".demos")]; leaveAt("line", line); leaveAt("him", him); leaveCopy((line ?? him)?.closest<HTMLElement>(".flow") ?? null, line, him); };
const sizeOf = (words: string) => (words.length > 74 ? "s" : words.length > 42 ? "m" : undefined);
const another = (than: HostilePrompt | null): HostilePrompt => {
  const pool = HOSTILE_PROMPTS.filter((p) => p.id !== than?.id);
  return pool[Math.floor(Math.random() * pool.length)];
};

export default function HostilePage() {
  const router = useRouter();
  const online = useOnline();
  const clockLabel = useClockLabel();
  /* Games owns it; Today opens it too (`?from=today`). */
  const parent = useBackFrom("games");

  /** Null until this phone's own day has said which claim it is: a server's day is not the phone's, so nothing is drawn and then swapped. */
  const [prompt, setPrompt] = useState<HostilePrompt | null>(null);
  const [side, setSide] = useState<Side | null>(null);
  const [phase, setPhase] = useState<Phase>("floor");
  /** his, waiting for an answer */
  const [question, setQuestion] = useState<HostileQuestion | null>(null);
  const [verdict, setVerdict] = useState<HostileVerdict | null>(null);
  const [talking, setTalking] = useState(false);
  /** the round so far: read by whatever is on its way back from the server, so it is never a render behind */
  const round = useRef<Round>(newRound());
  const turn = round.current.said.length;

  /** the last one stopped: what was heard, and then the recording of it */
  const [heard, setHeard] = useState<Heard | null>(null);
  const [held, setHeld] = useState<Held | null>(null);
  /** a minute that came to nothing, said where the minute is */
  const [about, setAbout] = useState<(AboutMinute & { nothing?: boolean; take?: Held }) | null>(null);
  const [failed, setFailed] = useState<{ at: "send" | "verdict"; status: number; data: unknown; online: boolean; when: Date } | null>(null);
  /** made in good faith and turned away: the server had counted a round this phone had not */
  const [away, setAway] = useState<Held | null>(null);
  /** the way out, asked about; `live` is that they were still talking. Or Start over (`over`), which stays here: `settled` is that they said so, and the sheet goes down by itself. */
  const [leaving, setLeaving] = useState<{ seconds: number; bars: number[]; to: number; live: boolean; over?: true; settled?: true } | null>(null);
  const [going, setGoing] = useState(false);
  const [support, setSupport] = useState(false);
  const [paywall, setPaywall] = useState(false);
  usePaywallReturn(() => setPaywall(true));

  /* ------------------------------------------------ the rounds that are left */
  const [premium, setPremium] = useState<boolean | null>(null);
  const [rows, setRows] = useState<{ lesson_id: string | null; created_at: string }[] | null>(null);
  /** the ones started since those were read */
  const [started, setStarted] = useState<string[]>([]);
  /** when the server, turning one away, said the next opens */
  const [serverNext, setServerNext] = useState<number | null>(null);
  const [, tick] = useState(0);
  useEffect(() => {
    /* The claim of the day first (#478); the key beside it walks the rest. */
    setPrompt(claimOfTheDay(dayKey(new Date())));
    fetchProfile().then((p) => setPremium(p?.premium ?? false)).catch(() => {});
    fetchReps().then(setRows).catch(() => {});
  }, []);
  const now = rows !== null || serverNext !== null ? Date.now() : 0;
  const allowance = rows === null ? null : hostileAllowance([...rows, ...started.map((at) => ({ lesson_id: HOSTILE_TAKE_ID, created_at: at }))], new Date(now));
  const turnedDown = serverNext !== null && serverNext > now;
  const spent = premium !== true && (turnedDown || (premium === false && allowance?.left === 0));
  const next = spent ? backAt(new Date(Math.max(turnedDown ? serverNext! : 0, allowance?.nextAt?.getTime() ?? 0, now + 60_000)), new Date(now), clockLabel) : null;
  const counted = premium === false;
  /* It comes back while they are looking at it. */
  useEffect(() => {
    if (!spent) return;
    const id = window.setInterval(() => tick((n) => n + 1), 60_000);
    return () => window.clearInterval(id);
  }, [spent]);

  /* ------------------------------------------------------------- the opening */
  const [banked, setBanked] = useState<Banked["state"] | "sending">("going");
  const [stored, setStored] = useState<{ take: AnalyzeResponse; at: string } | null>(null);
  const bank = useRef<{ blob: Blob; key: string; id: Promise<string | null> } | null>(null);
  /** The opening as an ordinary recording, off to one side. One key for every try (#436), so one whose answer was lost and goes again is one recording. */
  function sendOpening(blob: Blob, key: string): Promise<string | null> {
    return (async () => {
      const form = new FormData();
      form.append("audio", blob, "rep.webm");
      form.append("lessonId", HOSTILE_TAKE_ID);
      form.append("captureMode", "voice");
      form.append("tzOffset", String(new Date().getTimezoneOffset()));
      form.append("clientId", key);
      const mine = () => bank.current?.key === key;
      try {
        const out = await sendWithRetry(form, (force) => (force ? sessionToken(true) : ensureSession()), undefined, 2);
        const take = out.data as AnalyzeResponse | null;
        if (out.ok) {
          if (mine()) {
            if (take?.metrics) setStored({ take, at: new Date().toISOString() });
            setBanked("stored");
          }
          return take?.repId ?? null;
        }
      } catch {}
      if (mine()) setBanked("lost");
      return null;
    })();
  }
  const bankAgain = () => {
    if (!bank.current) return;
    setBanked("sending");
    bank.current.id = sendOpening(bank.current.blob, bank.current.key);
  };

  /* ------------------------------------------------------------ to him and back */
  const gone = useRef(false);
  const sending = useRef(0);
  useEffect(() => { gone.current = false; return () => { gone.current = true; }; }, []);

  async function post(form: FormData): Promise<{ status: number; ok: boolean; data: Answer | null }> {
    const send = async (token: string | null) => {
      const res = await fetch("/api/hostile", { method: "POST", headers: token ? { Authorization: `Bearer ${token}` } : deviceConsentHeaders(), body: form });
      return { status: res.status, ok: res.ok, data: (await res.json().catch(() => null)) as Answer | null };
    };
    try {
      const got = await send(await ensureSession());
      if (!isAiConsentRefusal(got.status, got.data)) return got;
      /* The yes to the AI services is asked as they come in (app/hostile/layout.tsx); this is one that ran out since. A yes already given is only newer than this token. */
      const had = await aiConsentHere();
      if (!had && !(await askAiConsent("hostile"))) return got;
      return await send(had ? await sessionToken(true) : await ensureSession());
    } catch {
      /* the network's words are never ours: no answer is a status of its own */
      return { status: 0, ok: false, data: null };
    }
  }
  const failure = (at: "send" | "verdict", status: number, data: unknown) => {
    /* kept on this screen and not lost: a warning, as the recorder has it (#571) */
    haptic("warning");
    handOver();
    setFailed({ at, status, data, online: navigator.onLine !== false, when: new Date() });
    setPhase("kept");
  };
  /** The next turn: his question lands on it, or it is the same one again. */
  const fell = useRef<number[] | null>(null);
  const toFloor = () => { handOver(); setPhase("floor"); };

  async function submit(rec: Held) {
    if (!prompt) return;
    const mine = ++sending.current;
    const at = round.current.said.length;
    setFailed(null);
    setAbout(null);
    setAway(null);
    setPhase("thinks");
    const form = new FormData();
    form.append("phase", "question");
    form.append("promptId", prompt.id);
    form.append("audio", rec.blob, "hostile.webm");
    form.append("context", JSON.stringify({
      take: round.current.said[0]?.transcript,
      rounds: round.current.said.slice(1).map((s, i) => ({ question: round.current.asked[i]?.question ?? "", answer: s.transcript })),
      pendingQuestion: question?.question,
      pendingQuoted: question?.quoted,
    }));
    const { status, ok, data } = await post(form);
    if (gone.current || mine !== sending.current) return;
    if (!ok || !data) {
      if (!data?.capped) return failure("send", status, data);
      /* only an account that counts its rounds is ever told it has none left, whatever this phone last read */
      setPremium(false);
      setServerNext(Date.now() + Math.max(60, data.retryAfterS ?? 0) * 1000);
      setAway(rec);
      haptic("warning");
      return toFloor();
    }
    /* The round ends without an argument and is given back (#562). */
    if (data.support) {
      startAgain();
      setSupport(true);
      return;
    }
    if (data.tooShort) {
      haptic("warning");
      setAbout({ ...notEnough({ words: data.wordCount ?? null, seconds: rec.seconds, turn: at }), take: rec });
      return toFloor();
    }
    round.current.said.push({ transcript: data.transcript ?? "", seconds: rec.seconds, levels: rec.levels, url: rec.url });
    if (at === 0) {
      setStarted((s) => [...s, new Date().toISOString()]);
      const key = hostileKey();
      bank.current = { blob: rec.blob, key, id: Promise.resolve(null) };
      bank.current.id = sendOpening(rec.blob, key);
    } else {
      round.current.asked.push(question ?? { question: "", quoted: "" });
      round.current.numbers.push({ fillersPerMin: data.fillersPerMin ?? 0, midSentencePauses: data.midSentencePauses ?? 0 });
    }
    if (data.finished || !data.question) return judge();
    fell.current = lineOf(rec.levels);
    setQuestion(data.question);
    toFloor();
  }

  async function judge() {
    if (!prompt) return;
    const mine = ++sending.current;
    setFailed(null);
    setPhase("weighs");
    const repId = await Promise.race([bank.current?.id ?? null, new Promise<null>((r) => setTimeout(() => r(null), BANK_MS))]);
    const { said, asked, numbers } = round.current;
    const form = new FormData();
    form.append("phase", "verdict");
    form.append("promptId", prompt.id);
    form.append("context", JSON.stringify({
      take: said[0]?.transcript ?? "",
      rounds: said.slice(1).map((s, i) => ({ question: asked[i]?.question ?? "", answer: s.transcript, quoted: asked[i]?.quoted ?? "" })),
      roundNumbers: numbers,
      repId: repId ?? undefined,
    }));
    const { status, ok, data } = await post(form);
    if (gone.current || mine !== sending.current) return;
    if (!ok || !data?.verdict) return failure("verdict", status, data);
    handOver();
    setVerdict(data.verdict);
    setPhase("verdict");
  }

  /* ----------------------------------------------------------------- the mic */
  /** every recording made since the round began, to play and then to let go */
  const made = useRef(new Set<string>());
  const take = useTake({
    cap: turnSeconds(turn),
    onStop: (h) => {
      /* The line and Demos go on from exactly where they are. */
      handOver();
      setHeard(h);
      setHeld(null);
      setPhase("thinks");
    },
    onTaken: (t) => {
      const rec = { ...t, url: URL.createObjectURL(t.blob) };
      made.current.add(rec.url);
      setHeld(rec);
      void submit(rec);
    },
    onShort: (seconds) => setAbout(stoppedShort(seconds, turn)),
    /* The phone took the mic while the sheet was up. It has gone, as the sheet said it would. */
    onDropped: (seconds) => { setLeaving(null); setAbout(stoppedShort(seconds, turn)); },
  });
  const live = take.state === "live";
  const hot = take.state !== "ready";

  /** Everything this screen made is only this screen's: it goes with the round it was in. */
  const forget = () => {
    for (const url of made.current) URL.revokeObjectURL(url);
    made.current.clear();
  };
  useEffect(() => forget, []);
  function startAgain() {
    sending.current++;
    forget();
    round.current = newRound();
    bank.current = null;
    setBanked("going");
    setStored(null);
    setQuestion(null);
    setVerdict(null);
    setHeard(null);
    setHeld(null);
    setAbout(null);
    setAway(null);
    setFailed(null);
    setSide(null);
    take.clear();
    setPrompt(another);
    setPhase("floor");
  }

  /* The screen stays awake from the first word to the verdict (#440): it is spoken to and listened to, not touched. And so does the sound, or his voice is asleep by the time he has thought of something. */
  const between = phase === "thinks" || phase === "weighs";
  const awake = hot || between || (phase === "floor" && turn > 0);
  useEffect(() => (awake ? holdAwake() : undefined), [awake]);
  useEffect(() => (between ? holdSoundAwake() : undefined), [between]);

  /* ----------------------------------------------------- when it did not go */
  const outcome: TakeOutcome | null = phase !== "kept" || !failed ? null
    : failed.at === "verdict" ? noVerdict({ online, status: failed.status, data: failed.data, now: failed.when, clock: clockLabel })
    : notSent({ status: failed.status, data: failed.data, online: failed.online && online, now: failed.when, seconds: held?.seconds ?? 0, clock: clockLabel, leave: parent });
  function again() {
    if (failed?.at === "verdict") void judge();
    else if (held) void submit(held);
  }
  const retry = useRef(again);
  retry.current = again;
  /* A round opened for the one that was turned away: the day came round, or they have a plan that does not count them. */
  const goes = useRef(() => {});
  goes.current = () => { if (!away) return; handOver(); setHeld(away); setHeard(away); void submit(away); };
  useEffect(() => { if (away && !spent) goes.current(); }, [away, spent]);
  /* It was only ever waiting for the network, or for the time: neither needs a press. */
  useEffect(() => {
    if (phase !== "kept") return;
    const go = () => retry.current();
    window.addEventListener("online", go);
    return () => window.removeEventListener("online", go);
  }, [phase]);
  const sendsAt = outcome?.sendsAt?.getTime() ?? null;
  useEffect(() => {
    if (sendsAt === null) return;
    const id = window.setTimeout(() => retry.current(), Math.min(2_147_483_647, Math.max(0, sendsAt - Date.now())));
    return () => window.clearTimeout(id);
  }, [sendsAt]);
  /* One that nobody will ever take is not looked after: it is the recorder again, and what happened is said where the minute is. */
  const refused = outcome && !outcome.kept ? outcome : null;
  const keep = outcome?.kept ? outcome : null;

  /* ---------------------------------------------------------------- the floor */
  const onFloor = phase === "floor" || !!refused;
  const says: (AboutMinute & { nothing?: boolean; take?: Held }) | null = refused ? { title: refused.title, line: refused.body, take: held ?? undefined } : about;
  const blocked = onFloor ? take.blocked : null;
  const worn = onFloor && spent && turn === 0 && !hot;
  /** what is between the words and the key */
  const middle = worn ? "worn" : blocked ? "blocked" : turn === 0 && !hot && !says ? "sides" : "minute";
  const flow = useRef<HTMLElement>(null);
  /* Nothing teleports: he and the line come to each screen from where the last one had them. */
  useLayoutEffect(() => {
    comeFrom("line", one(".line"));
    comeFrom("him", one(".demos"));
    queueMicrotask(() => arriveStep(flow.current));
  }, [phase, middle, turn]);

  /* His question lands. Their line is still standing when it does, and lies down under it. */
  const falls = useRef(0);
  const flat = () => { window.clearTimeout(falls.current); falls.current = 0; lieDown(take.row.current); };
  useLayoutEffect(() => {
    const bars = fell.current;
    fell.current = null;
    if (!question || phase !== "floor" || !bars) return;
    const off = hapticAt("cutIn", still() ? 0 : LANDS_MS);
    const nod = window.setTimeout(() => take.him.current?.beat("nod"), LANDS_MS);
    const row = take.row.current;
    if (row && !still()) {
      /* standing already, and flat the moment it is let go: no bar of it has anywhere to get to by itself */
      row.dataset.stood = "";
      for (const [i, bar] of [...row.children].entries()) { (bar as HTMLElement).dataset.up = ""; (bar as HTMLElement).style.setProperty("--h", String(bars[i] ?? 0)); }
      falls.current = window.setTimeout(flat, LANDS_MS);
    }
    return () => { off(); window.clearTimeout(nod); };
    // Once for each question, as it lands.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question]);
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (question) head.current?.focus({ preventScroll: true }); }, [question]);

  const over = overKey({ waiting: take.state === "opening" && take.slow, blocked: !!blocked, next: worn ? next : null, online, turn, side });
  const off = !prompt || worn || (turn === 0 && (!side || !online));
  /** what he has said already, so that it is not said again when they come back to it */
  const spokenLine = useRef("");
  const press = () => {
    if (off) return;
    spokenLine.current = speaks;
    /* Pressed before his line had finished landing: it is flat now, because the next one starts now. */
    if (falls.current) flat();
    if (middle === "sides") leaveAt("him", one(".demos"));
    back.current = false;
    setAbout(null);
    setFailed(null);
    if (refused) setPhase("floor");
    take.start();
  };
  /** he is on his way back to the table, from listening to one that came to nothing, or from his notes */
  const back = useRef(false);
  const toTable = () => { leaveAt("him", one(".demos")); back.current = true; };
  const throwAway = () => { if (turn === 0) toTable(); take.discard(); };
  /* asked first once there is something to lose, as on the recorder (lib/take-state.ts) */
  const startOver = () => {
    const said = take.spoken();
    if (!said || said.seconds < KEEP_FROM_S) return throwAway();
    take.hold();
    setLeaving({ ...said, live: true, over: true });
  };

  /* ----------------------------------------------------------- on the way out */
  /** where they are going: up a step, or to make the account that would let it go */
  const to = useRef<string>(parent.href);
  /** Off this screen: back a step where the one under it is where it goes, so that is found as it was left. */
  const leave = () => (backRetraces(to.current) ? goBack() : router.push(to.current));
  const wayOut = (href: string = parent.href) => {
    to.current = href;
    /* The phone is still being asked for its mic: that is called off, or it would open behind the sheet. */
    if (take.state === "opening") take.discard();
    const mid = take.spoken();
    if (live) {
      if (!mid && turn === 0) { take.discard(); return leave(); }
      take.hold();
    } else if (turn === 0 && phase === "floor" && !away) return leave();
    /* what they would be leaving: every turn he has, and the one that is on its way to him or never got there */
    const last = away ?? (phase === "thinks" || (phase === "kept" && failed?.at === "send") ? (held ?? heard) : null);
    const all = [...round.current.said, ...(last ? [last] : [])];
    const said = mid ?? { seconds: all.reduce((n, s) => n + s.seconds, 0), bars: lineOf(all.flatMap((s) => s.levels)), to: SLOTS };
    setLeaving({ ...said, live });
  };
  const goneFor = leaveRound({ turn, at: leaving?.live ? "live" : phase === "kept" || away ? "kept" : phase === "thinks" ? "sending" : "his", counted: counted && !away, inLog: banked === "stored" ? true : banked === "lost" ? false : null });

  /* --------------------------------------------------------------- the screens */
  const turnTo = (then: () => void) => {
    silenceAll();
    if (still()) return then();
    /* he stays while the rest goes, and walks to where he is on the next one, as after any recording */
    leaveStep(flow.current, "him");
    setGoing(true);
    window.setTimeout(() => { if (!gone.current) { then(); setGoing(false); } }, GOES_MS);
  };
  const whole = { levels: round.current.said.flatMap((s) => s.levels), seconds: round.current.said.reduce((n, s) => n + s.seconds, 0) };
  const tip = turn > 0 ? (hot ? ANSWER_WITH : AI_QUESTION) : live || take.state === "opening" || middle === "minute" ? openWith(side ?? "for") : side ? takesOther(side) : TAKE_A_SIDE;
  const speaks = worn ? WORN_OUT : question ? curly(question.question) : prompt ? curly(prompt.claim) : "";

  let screen: ReactNode;
  if (phase === "verdict" && verdict) screen = <Verdict verdict={verdict} claim={prompt ? curly(prompt.claim) : ""} sides={side ? standOff(side) : ""} bars={whole.levels.length ? lineOf(whole.levels) : undefined} go={() => turnTo(() => setPhase("notes"))} note={<p className="num-note" style={{ marginTop: 10 }}>AI-generated feedback. <AiReport where="Hostile Q&A, the verdict" id={stored?.take.repId} /></p>} />;
  else if (phase === "notes" && verdict) {
    const at: Banked = banked === "lost" || banked === "sending" ? { state: "lost", again: bankAgain, busy: banked === "sending" } : banked === "stored" && stored ? { state: "stored", ...stored } : { state: banked === "stored" ? "nowhere" : "going" };
    screen = (
      /* The round is over, so the way out takes nothing with it and asks nothing. */
      <Notes verdict={verdict} said={round.current.said} banked={at} onLeave={() => { to.current = parent.href; leave(); }} leaveLabel={`Back to ${parent.label}`} foot={
        spent ? <KeyLink href={parent.href}>Back to {parent.label}</KeyLink> : <Key onClick={() => { back.current = true; turnTo(startAgain); }}>Another claim</Key>
      } />
    );
  } else if (keep) {
    const all = failed?.at === "verdict";
    /* a way on that leaves this screen would leave this behind on it, so it asks like any other way out */
    const door = keep.tap.kind === "go" ? keep.tap.href : undefined;
    screen = <Kept outcome={door ? { ...keep, tap: { ...keep.tap, href: undefined } } : keep} levels={all ? whole.levels : (held?.levels ?? [])} seconds={all ? whole.seconds : (held?.seconds ?? 0)} audioUrl={all ? null : (held?.url ?? null)} onLeave={() => wayOut()} leaveLabel="Leave" onTap={() => (door ? wayOut(door) : again())} onLink={() => { handOver(); setFailed(null); setPhase("floor"); }} />;
  } else if (between) {
    screen = (
      <>
        <FlowBar onClose={() => wayOut()} label="Leave"><Turns said={turn} now={phase === "weighs" ? 0 : 1} /></FlowBar>
        {phase === "weighs"
          ? <Thinks key="weighs" about="verdict" levels={whole.levels} seconds={whole.seconds} />
          : <Thinks key={`thinks-${turn}`} about="question" levels={heard?.levels ?? held?.levels ?? []} seconds={heard?.seconds ?? held?.seconds ?? 0} from={heard?.at ?? null} lost={heard?.lost ?? null} />}
      </>
    );
  } else {
    screen = (
      <>
        <FlowBar onClose={() => wayOut()} label={live || turn > 0 ? "Leave" : `Back to ${parent.label}`}>
          {turn > 0 || hot ? <Turns said={turn} now={live ? take.seconds / turnSeconds(turn) : 0} />
            : counted && allowance && !worn && !blocked ? <p className="tip" data-allowance="" style={{ fontSize: 16 }}>{roundsLeft(allowance.left)}</p> : null}
        </FlowBar>
        {blocked ? <Blocked><PermissionHelp video={false} missing={blocked.missing} /></Blocked> : (
          <>
            <div style={{ flex: "none", padding: "min(10px, 1.2cqh) var(--gutter) 0" }}>
              {question?.quoted ? <p key={question.quoted} className="you-said rise" data-long={says || sizeOf(question.question) === "s" ? "" : undefined}>You said <b>“{quoteOf(question.quoted)}”</b></p> : null}
              <h1 ref={head} tabIndex={-1} className="sr-only">{plainLine(speaks)}</h1>
              <div className="flex items-start" style={{ gap: 12 }}>
                <div aria-hidden="true" className="topic min-w-0 flex-1" data-size={sizeOf(speaks)}>
                  {speaks ? <Bubble key={speaks} say={speaks} bare told said={spokenLine.current === speaks} from={question ? LANDS_MS : 140} onTalk={setTalking} style={{ font: "inherit", letterSpacing: "inherit" }} /> : "\u00a0"}
                </div>
                {turn === 0 && !worn ? <Key tone="plain" size="sq" felt="spin" aria-label="Another claim" disabled={!prompt} style={hot ? { visibility: "hidden" } : undefined} onClick={() => { if (middle === "minute") toTable(); setSide(null); setAbout(null); setPrompt(another); }}><SwapIcon /></Key> : null}
              </div>
              <div className="tip" style={{ marginTop: "min(8px, 0.9cqh)", textWrap: "balance" }}>
                {worn ? (away ? turnedAway(away.seconds) : "\u00a0") : (
                  <span className="keeps">
                    {(turn > 0 ? [ANSWER_WITH] : [TAKE_A_SIDE, takesOther("for"), openWith("against")]).filter((t) => t !== tip).map((t) => <span key={t} className="invisible" aria-hidden="true">{t}</span>)}
                    <span key={tip} className={side ? "rise" : undefined}>{tip === AI_QUESTION ? <span className="num-note">{tip}</span> : tip}</span>
                  </span>
                )}
              </div>
              {worn && away ? <div className="flex" style={{ marginTop: 10 }}><PlayTake audioUrl={away.url} seconds={away.seconds}>Play it</PlayTake></div> : null}
            </div>
            {middle === "worn" ? <div className="flex min-h-0 flex-1 flex-col" style={{ padding: "0 var(--gutter)" }}><Stand pose="asleep" arrive={false} /></div>
              : middle === "sides" ? (prompt ? <Sides side={side} onPick={setSide} talking={talking} here={back.current} /> : <div className="flex-1" />)
              : (
                <Minute
                  seconds={live ? take.seconds : 0}
                  end={turnSeconds(turn)}
                  live={live}
                  late={live && turnSeconds(turn) - take.seconds <= LATE_S}
                  words={!hot && says ? <Said title={says.title}>{says.line}{says.take ? <span className="mt-2 flex"><PlayTake audioUrl={says.take.url} seconds={says.take.seconds}>Play it</PlayTake></span> : null}</Said> : null}
                  pose={says?.nothing ? "think" : hot || turn === 0 ? "listen" : "focused"}
                  talking={talking && !hot}
                  him={take.him}
                  line={take.row}
                  nothing={!hot && says?.nothing && says.take ? Math.max(2, Math.min(SLOTS, Math.round((says.take.seconds / turnSeconds(turn)) * SLOTS))) : 0}
                />
              )}
          </>
        )}
        <RecordKey keyRef={take.key} stops={turn === 0 ? "Stop and send it to Demos" : "Stop and send your answer"} state={live ? "live" : take.state === "opening" ? "opening" : off ? "off" : "ready"} kind={live ? undefined : over.kind} over={live ? "" : over.text} onRecord={press} onStop={take.stop} />
        {live ? <UnderKey name="over" onClick={startOver}>Start over</UnderKey>
          : worn ? <UnderKey name="premium" on="var(--royal-ink)" onClick={() => setPaywall(true)}>{SEE_PREMIUM}</UnderKey>
          /* once a round has begun there is one way out of it, at the top left, and it asks */
          : turn > 0 ? <UnderKey /> : <UnderKey name="not-now" onClick={() => wayOut()}>Not now</UnderKey>}
      </>
    );
  }

  return (
    <>
      {/* `data-live` from the press on Record until it stops: nothing anywhere in the app is felt while it is there (PressRoot.tsx). */}
      <Flow ref={flow} data-hostile={onFloor && turn > 0 && !hot && !says ? "asks" : ""} data-live={hot ? "" : undefined} data-going={going ? "him" : undefined}>
        {screen}
        {/* What a step came to, said once. Always here, so a change is news. */}
        <p role="status" data-hostile-said="" className="sr-only">
          {outcome ? `${outcome.title}. ${outcome.body}` : says ? `${says.title}. ${says.line}` : phase === "thinks" ? "Demos is thinking." : phase === "weighs" ? "Demos is weighing it up." : worn ? (away ? `${turnedAway(away.seconds)} ${over.text}.` : "") : phase === "floor" && turn === 0 && side && !hot ? takesOther(side) : ""}
        </p>
      </Flow>
      {leaving ? (
        <LeaveSheet
          seconds={leaving.seconds}
          bars={leaving.bars}
          to={leaving.to}
          {...(leaving.over ? overSays(leaving.seconds) : goneFor)}
          settled={leaving.settled}
          /* A breath after the press that closed it, so its haptic is over before the mic is listening again. */
          onStay={() => window.setTimeout(take.goOn, 80)}
          onGone={() => setLeaving(null)}
          onLeave={leaving.over ? () => { throwAway(); setLeaving({ ...leaving, settled: true }); } : () => { take.discard(); leave(); }}
        />
      ) : null}
      {support ? <SupportSheet back="hostile" onClose={() => setSupport(false)} /> : null}
      {paywall ? <Paywall reason="Hostile Q&A" headline="More Hostile Q&A" taste={next ? `With Premium, or your next round ${next}.` : undefined} first="games" onClose={() => setPaywall(false)} onUnlocked={() => { setPaywall(false); setPremium(true); setServerNext(null); }} /> : null}
    </>
  );
}
