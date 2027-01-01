"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { AnalyzeResponse } from "@/app/api/analyze/route";
import { Floor, SLOTS, TOOK_MS, another, endOf, type At } from "@/components/hostile/Floor";
import { NoRound, NoSignal } from "@/components/hostile/NoRound";
import { Room, type Light } from "@/components/hostile/Room";
import { useTake, type Heard, type Taken } from "@/components/hostile/use-take";
import { Verdict } from "@/components/hostile/Verdict";
import { Paywall } from "@/components/LazyPaywall";
import { MicBlocked, useMicBlock } from "@/components/PermissionHelp";
import { arriveStep, comeFrom, crossTo, leaveAt, leaveCopy, leaveStep } from "@/components/press/carry";
import { Flow } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { still } from "@/components/press/still";
import { Kept } from "@/components/rep/Kept";
import { LeaveSheet } from "@/components/rep/LeaveSheet";
import { lieDown } from "@/components/rep/voice";
import { Groove } from "@/components/result/Groove";
import { Stripe } from "@/components/StreakMoment";
import { SupportSheet } from "@/components/SupportSheet";
import { aiConsentHere, askAiConsent, deviceConsentHeaders, isAiConsentRefusal } from "@/lib/ai-consent";
import { backRetraces, goBack } from "@/lib/back";
import { dayKey } from "@/lib/days";
import { fetchPracticeTakes, fetchProfile, fetchReps } from "@/lib/client-data";
import { hostileKey } from "@/lib/client-key";
import { haptic, hapticAt } from "@/lib/haptics";
import { HOSTILE_ROUNDS, HOSTILE_TAKE_ID, claimOfTheDay, hostileAllowance, hostileRecordOf, type HostilePrompt, type HostileQuestion, type HostileVerdict } from "@/lib/hostile";
import { holdJudged, lastJudged, letGoJudged, type Bank, type Round } from "@/lib/hostile-held";
import { LIKELY_MS, WAIT_LONG_MS, leaveRound, noVerdict, notEnough, notSent, openWith, overKey, questionNote, quoteOf, readSoFar, standOff, stoppedShort, takesOther, thinks, turnSeconds, type Side } from "@/lib/hostile-view";
import { sendWithRetry } from "@/lib/rep-outbox";
import { KEEP_FROM_S } from "@/lib/kept-take";
import { phoneAccount } from "@/lib/phone-session";
import { LATE_S, overSays } from "@/lib/rep-screen";
import { spendFresh } from "@/lib/result-fresh";
import { owedAfter, readBefore, type Before, type Owed } from "@/lib/round-owed";
import { holdAwake as holdSoundAwake, silenceAll } from "@/lib/sound";
import { ensureSession, sessionToken } from "@/lib/supabase-browser";
import { needsSupport } from "@/lib/support-line";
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
 * All of the round is one screen that never leaves (components/hostile/Floor.tsx), in a room of
 * its own (components/hostile/Room.tsx): a claim and two keys, and then the microphone, him, and
 * the line they make. The lamp in it is on whoever has to answer. What he asks is the page while
 * it stands. Then the lights come up, and the verdict is one more, with his notes on it, which
 * stays as it was for as long as the app is open (lib/hostile-held.ts).
 *
 * What is sent and when (app/api/hostile):
 *  - each recording goes as it is stopped, with the round so far, and the answer is
 *    his next question, or that there are no more; then the verdict is asked for by
 *    itself, so that one that fails is asked for again and no answer is ever sent twice;
 *  - the opening is also an ordinary recording (/api/analyze): the streak, a coin,
 *    the Log. It goes the moment it is taken, off to one side, and the verdict is
 *    filed on it, so the server is told its id if it has one within eight seconds.
 *    And what any recording is owed on the way out, this one is: the day's stripe
 *    where it was the first of the day, and then a badge if it won one
 *    (lib/round-owed.ts). Whichever way they leave, and never between two rounds;
 *  - nothing said is thrown away by a failure. A recording that did not go is still on
 *    this screen, playable, with the one thing that can work now under it, and it
 *    goes by itself when the network is back or when a limit says it can.
 *
 * Free is three rounds in any 24 hours (#478, lib/hostile.ts), counted by the server
 * and said here from what the phone has read. With none left there is no table to sit at:
 * the page says when there is. Unknown is never none: if the read failed, the server decides.
 */

type Phase = "floor" | "thinks" | "weighs" | "kept" | "verdict" | "stripe" | "badge";

/** A recording of theirs, on this screen. */
interface Held extends Taken { url: string }
const oneTime = (when: string) => when.replace(/(\d) (?=[ap]\.?m)/i, "$1\u00a0");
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

/** When his question starts, once he is where he asks it from: felt, his first word, and their line lying down are all this one moment. */
const LANDS_MS = 430;
/** What is on a screen goes, and the next one comes. */
const GOES_MS = 190;
/** He has asked it, and looks at them for this long before the lamp does. */
const HOLDS_MS = 420;
/** The line lies down before he begins on it. */
const LIES_MS = 300;
/** He is seen to think, however soon he has something: a page that is gone before it can be read is only a flash. */
const LEAST_MS = 1200;
const atLeast = (since: number) => new Promise((r) => setTimeout(r, Math.max(0, LEAST_MS - (performance.now() - since))));
/** The verdict waits this long to be told which recording it is filed on. */
const BANK_MS = 8000;
/** And the way out for what the opening is owed, where that is still being read. */
const OWED_MS = 2500;
/** There is one of him on a screen, and one line (DESIGN.md, 6), so what was where can be asked of the page. */
const one = (what: ".demos" | ".line") => document.querySelector<HTMLElement>(`main ${what}`);
const handOver = () => { const [line, him] = [one(".line"), one(".demos")]; leaveAt("line", line); leaveAt("him", him); /* the room goes by itself, or stays */ leaveCopy((line ?? him)?.closest<HTMLElement>(".flow") ?? null, line, him, ...document.querySelectorAll("main > :is(.game-room, .hq-over, .hq-front)")); };

/** Two short sentences over the mic, which only ever part between them. What comes after them (Switch) goes with the second. */
const Two = ({ children }: { children: string }) => { const at = children.indexOf(". ") + 1 || children.length; return <>{children.slice(0, at)} <span className="hq-one">{children.slice(at + 1)}</span></>; };

export default function HostilePage() {
  const router = useRouter();
  const online = useOnline();
  const clockLabel = useClockLabel();
  /* Games owns it; Today opens it too (`?from=today`). */
  const parent = useBackFrom("games");

  /** Null until this phone's own day has said which claim it is: a server's day is not the phone's, so nothing is drawn and then swapped. */
  const [prompt, setPrompt] = useState<HostilePrompt | null>(null);
  const [side, setSide] = useState<Side | null>(null);
  /** he has landed on the other one and said so, and the keys can go */
  const [taken, setTaken] = useState(false);
  const [phase, setPhase] = useState<Phase>("floor");
  /** his, waiting for an answer */
  const [question, setQuestion] = useState<HostileQuestion | null>(null);
  /** he is still asking it, so the lamp is on him */
  const [asks, setAsks] = useState(false);
  const [verdict, setVerdict] = useState<HostileVerdict | null>(null);
  /** they have come back to it */
  const [seen, setSeen] = useState(false);
  /** the round so far: read by whatever is on its way back from the server, so it is never a render behind */
  const round = useRef<Round>(newRound());
  const turn = round.current.said.length;

  /** the last one stopped: what was heard, and then the recording of it */
  const [heard, setHeard] = useState<Heard | null>(null);
  const [held, setHeld] = useState<Held | null>(null);
  /** too few words in it, or none */
  const [about, setAbout] = useState<{ title: string; line: string | null; take: Held } | null>(null);
  /** stopped before there was anything to hear: one line, where the line about what to do is */
  const [news, setNews] = useState<string | null>(null);
  const [failed, setFailed] = useState<{ at: "send" | "verdict"; status: number; data: unknown; online: boolean; when: Date } | null>(null);
  /** made in good faith and turned away: the server had counted a round this phone had not */
  const [away, setAway] = useState<Held | null>(null);
  /** the way out, asked about; `live` is that they were still talking. Or Start over (`over`), which stays here: `settled` is that they said so, and the sheet goes down by itself. */
  const [leaving, setLeaving] = useState<{ seconds: number; live: boolean; over?: true; settled?: true } | null>(null);
  const [going, setGoing] = useState(false);
  const [support, setSupport] = useState(false);
  /** what they said was about more than an argument: from then on he has nothing on, and nothing is won on the way out */
  const [plain, setPlain] = useState(false);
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
  const bump = () => tick((n) => n + 1);
  useLayoutEffect(() => {
    /* The round they left judged is as they left it. Else the claim of the day (#478); the key beside it rolls to the rest. */
    const last = lastJudged(phoneAccount());
    if (!last) return setPrompt(claimOfTheDay(dayKey(new Date())));
    round.current = last.round;
    bank.current = last.bank;
    if (last.bank) last.bank.tell = bump;
    setPrompt(last.prompt);
    setSide(last.side);
    setTaken(true);
    setVerdict(last.verdict);
    past.current = last.past;
    setSeen(true);
    setPhase("verdict");
  }, []);
  /** what there was before this round: whether today had been spoken, and the most they had ever held */
  const before = useRef<Promise<Before | null>>(Promise.resolve(null));
  const past = useRef<number | null>(null);
  useEffect(() => {
    fetchProfile().then((p) => setPremium(p?.premium ?? false)).catch(() => {});
    fetchReps().then(setRows).catch(() => {});
    before.current = readBefore();
    if (!lastJudged(phoneAccount())) fetchPracticeTakes().then((takes) => { past.current = takes.reduce<number | null>((most, t) => { const held = hostileRecordOf(t.round)?.verdict.held.score; return held === undefined ? most : Math.max(most ?? 0, held); }, null); }).catch(() => {});
  }, []);
  const now = rows !== null || serverNext !== null ? Date.now() : 0;
  const allowance = rows === null ? null : hostileAllowance([...rows, ...started.map((at) => ({ lesson_id: HOSTILE_TAKE_ID, created_at: at }))], new Date(now));
  const turnedDown = serverNext !== null && serverNext > now;
  const spent = premium !== true && (turnedDown || (premium === false && allowance?.left === 0));
  /* a time stays in one piece at the end of a line */
  const next = spent ? oneTime(backAt(new Date(Math.max(turnedDown ? serverNext! : 0, allowance?.nextAt?.getTime() ?? 0, now + 60_000)), new Date(now), clockLabel)) : null;
  const counted = premium === false;
  /* It comes back while they are looking at it. */
  useEffect(() => {
    if (!spent) return;
    const id = window.setInterval(bump, 60_000);
    return () => window.clearInterval(id);
  }, [spent]);

  /* ------------------------------------------------------------- the opening */
  const bank = useRef<Bank | null>(null);
  /** The opening as an ordinary recording, off to one side. One key for every try (#436), so one whose answer was lost and goes again is one recording. */
  async function sendOpening(b: Bank): Promise<string | null> {
    const form = new FormData();
    form.append("audio", b.blob, "rep.webm");
    form.append("lessonId", HOSTILE_TAKE_ID);
    form.append("captureMode", "voice");
    form.append("tzOffset", String(new Date().getTimezoneOffset()));
    form.append("clientId", b.key);
    try {
      const out = await sendWithRetry(form, (force) => (force ? sessionToken(true) : ensureSession()), undefined, 2);
      const take = out.data as AnalyzeResponse | null;
      if (out.ok) {
        if (take?.metrics) {
          b.stored = { take, at: new Date().toISOString() };
          /* read back with it in, off to one side as well: nobody is waiting for it yet */
          b.owing = before.current
            .then((was) => owedAfter({ take, lessonId: HOSTILE_TAKE_ID, before: was, voice: b.levels.length ? lineOf(b.levels).map((v) => Math.round(v * 100)) : null }))
            /* and it is what there was before the next one */
            .then((owed) => { b.owed = owed; before.current = readBefore(); }).catch(() => {}).finally(() => { b.owing = null; });
        }
        b.state = "stored";
        b.tell();
        return take?.repId ?? null;
      }
    } catch {}
    b.state = "lost";
    b.tell();
    return null;
  }
  const bankAgain = () => {
    if (!bank.current) return;
    bank.current.state = "sending";
    bank.current.id = sendOpening(bank.current);
    bump();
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
  /** Their line, which is still standing when his question comes. */
  const [stood, setStood] = useState<number[]>([]);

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
    const since = performance.now();
    const { status, ok, data } = await post(form);
    if (ok && data?.question) await atLeast(since);
    if (gone.current || mine !== sending.current) return;
    if (!ok || !data) {
      if (!data?.capped) return failure("send", status, data);
      /* only an account that counts its rounds is ever told it has none left, whatever this phone last read */
      setPremium(false);
      setServerNext(Date.now() + Math.max(60, data.retryAfterS ?? 0) * 1000);
      setAway(rec);
      haptic("warning");
      handOver();
      return setPhase("floor");
    }
    /* The round ends without an argument and is given back (#562). */
    if (data.support || needsSupport(data.transcript)) {
      startAgain();
      setPlain(true);
      setSupport(true);
      return;
    }
    if (data.tooShort) {
      haptic("warning");
      setAbout({ ...notEnough({ words: data.wordCount ?? null, seconds: rec.seconds }), take: rec });
      return setPhase("floor");
    }
    round.current.said.push({ transcript: data.transcript ?? "", seconds: rec.seconds, levels: rec.levels, url: rec.url });
    if (at === 0) {
      setStarted((s) => [...s, new Date().toISOString()]);
      const b: Bank = { blob: rec.blob, key: hostileKey(), levels: rec.levels, id: Promise.resolve(null), state: "going", stored: null, owed: null, owing: null, tell: bump };
      bank.current = b;
      b.id = sendOpening(b);
    } else {
      round.current.asked.push(question ?? { question: "", quoted: "" });
      round.current.numbers.push({ fillersPerMin: data.fillersPerMin ?? 0, midSentencePauses: data.midSentencePauses ?? 0 });
    }
    if (data.finished || !data.question) return judge();
    setStood(lineOf(rec.levels));
    setQuestion(data.question);
    setAsks(true);
    setPhase("floor");
  }

  async function judge() {
    if (!prompt || !side) return;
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
    const since = performance.now();
    const { status, ok, data } = await post(form);
    if (ok && data?.verdict) await atLeast(since);
    if (gone.current || mine !== sending.current) return;
    if (!ok || !data?.verdict) return failure("verdict", status, data);
    handOver();
    holdJudged({ who: phoneAccount(), prompt, side, round: round.current, verdict: data.verdict, bank: bank.current, past: past.current });
    setVerdict(data.verdict);
    setPhase("verdict");
  }

  /* ----------------------------------------------------------------- the mic */
  /** every recording made since the round began, to play and then to let go; the ones he has judged go with that (lib/hostile-held.ts) */
  const made = useRef(new Set<string>());
  const take = useTake({
    cap: turnSeconds(turn),
    onStop: (h) => {
      /* what they said lies down, and he goes through it */
      lieDown(take.row.current);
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
    onShort: (seconds) => setNews(stoppedShort(seconds)),
    /* The phone took the mic while the sheet was up. It has gone, as the sheet said it would. */
    onDropped: (seconds) => { setLeaving(null); setNews(stoppedShort(seconds)); },
  });
  const live = take.state === "live";
  const hot = take.state !== "ready";

  /** Everything this screen made is only this screen's: it goes with the round it was in, but for one that has been judged. */
  const forget = () => {
    const kept = new Set(lastJudged(phoneAccount())?.round.said.map((s) => s.url));
    for (const url of made.current) if (!kept.has(url)) URL.revokeObjectURL(url);
    made.current.clear();
  };
  useEffect(() => forget, []);
  function startAgain() {
    sending.current++;
    /* the most they have held now has this one in it, and what the opening of this one is owed is for whenever they leave */
    if (verdict) past.current = Math.max(past.current ?? 0, verdict.held.score);
    if (bank.current) debts.current.push(bank.current);
    letGoJudged();
    forget();
    round.current = newRound();
    bank.current = null;
    setQuestion(null);
    setAsks(false);
    setVerdict(null);
    setSeen(false);
    setHeard(null);
    setHeld(null);
    setAbout(null);
    setNews(null);
    setAway(null);
    setFailed(null);
    setSide(null);
    setTaken(false);
    take.clear();
    setPrompt((p) => another(p?.id ?? null));
    setPhase("floor");
  }

  /* The screen stays awake from the first word to the verdict (#440): it is spoken to and listened to, not touched. And so does the sound, or his voice is asleep by the time he has thought of something. */
  const between = phase === "thinks" || phase === "weighs";
  /** he has nothing more to ask, and has known it since they stopped */
  const weighing = phase === "weighs" || (phase === "thinks" && turn >= HOSTILE_ROUNDS);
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
  /* A round opened for the one that was turned away while they looked at it: the day came round, or they have a plan that does not count them. */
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
  /* One that nobody will ever take is not looked after: it is the microphone again, and what happened is said over it. */
  const refused = outcome && !outcome.kept ? outcome : null;
  const keep = outcome?.kept ? outcome : null;

  /* ---------------------------------------------------------------- the floor */
  const mic = useMicBlock(take.blocked, take.state === "opening");
  const says = refused && held ? { title: refused.title, line: refused.body, take: held } : about;
  const floor = phase === "floor" || !!refused || between;
  /** nobody can sit down: he is out of rounds, or there is no signal to argue over */
  const shut = !(phase === "floor" || refused) || turn > 0 || hot ? null : spent ? "spent" : !online && prompt ? "offline" : null;
  /** which screen it is, where they are not the one the round is played on */
  const page = phase === "verdict" || phase === "stripe" || phase === "badge" ? phase : keep ? "kept" : mic ? "blocked" : shut ?? "floor";
  const at: At = between ? "thinks" : live ? "live" : says ? "again" : turn > 0 ? (asks ? "asks" : "asked") : !side ? "lean" : taken ? "mic" : "hopped";
  useEffect(() => {
    if (!side || taken) return;
    const id = window.setTimeout(() => setTaken(true), TOOK_MS);
    return () => window.clearTimeout(id);
  }, [side, taken]);
  /** The lamp is on whoever has to answer: him while he reads and while he asks, and them from then on, at the end of the ledge that is theirs. Where something did not reach him it is out. And behind the support line the lights are up. */
  const light: Light | null = support || (page === "floor" && plain && !side) ? null : page === "floor" ? { at: at === "lean" || at === "thinks" || at === "asks" ? "middle" : endOf(side), on: true } : page === "kept" ? { at: "right", on: false } : page === "offline" || page === "spent" ? { at: "middle", on: false } : null;
  /* he has said the last of it, and lets it stand for a moment */
  const quiet = useRef(0);
  const asksOver = () => { window.clearTimeout(quiet.current); quiet.current = window.setTimeout(() => setAsks(false), HOLDS_MS); };
  useEffect(() => () => window.clearTimeout(quiet.current), []);
  const flow = useRef<HTMLElement>(null);
  /* Nothing teleports: he and the line come to each page from where the last one had them. */
  useLayoutEffect(() => {
    comeFrom("line", one(".line"));
    comeFrom("him", one(".demos"));
    queueMicrotask(() => arriveStep(flow.current));
  }, [page]);

  /* He goes through what they said for as long as it takes him, and how long he took over the last one is the best guess there is for this one. */
  const [read, setRead] = useState(0);
  const [long, setLong] = useState(false);
  const likely = useRef(LIKELY_MS);
  useEffect(() => {
    if (!between) return;
    const from = performance.now() + (still() ? 0 : LIES_MS);
    setRead(0);
    setLong(false);
    const id = window.setInterval(() => {
      const ms = performance.now() - from;
      /* a verdict is what they said and then all of it, so it is a longer read */
      setRead(readSoFar(ms, likely.current * (weighing ? 1.7 : 1), SLOTS));
      if (ms >= WAIT_LONG_MS) setLong(true);
    }, 80);
    return () => { window.clearInterval(id); likely.current = Math.min(12_000, Math.max(2500, performance.now() - from)); };
  }, [between, weighing]);

  /* His question lands. Their line is still standing when it does, and lies down under it. */
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!question) return;
    const lands = still() ? 0 : LANDS_MS;
    const off = hapticAt("cutIn", lands);
    const nod = window.setTimeout(() => { take.him.current?.beat("nod"); setStood([]); }, lands);
    head.current?.focus({ preventScroll: true });
    return () => { off(); window.clearTimeout(nod); };
    // Once for each question, as it lands.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question]);

  const over = overKey({ waiting: take.state === "opening" && take.slow, online });
  /** what he has asked already, so that it is not asked again when they come back to it */
  const asked = useRef("");
  const press = () => {
    if (!prompt || (turn === 0 && !side)) return;
    asked.current = question?.question ?? "";
    setAsks(false);
    setStood([]);
    setAbout(null);
    setNews(null);
    setFailed(null);
    if (refused) setPhase("floor");
    take.start();
  };
  const throwAway = () => take.discard();
  /* asked first once there is something to lose, as on the recorder (lib/take-state.ts) */
  const startOver = () => {
    const said = take.spoken();
    if (!said || said.seconds < KEEP_FROM_S) return throwAway();
    take.hold();
    setLeaving({ seconds: said.seconds, live: true, over: true });
  };

  /* ----------------------------------------------------------- on the way out */
  /** where they are going: up a step, or to make the account that would let it go */
  const to = useRef<string>(parent.href);
  /** the openings of the rounds before this one, whose stripe or badge nobody has seen yet */
  const debts = useRef<Bank[]>([]);
  const owes = (what: "stripe" | "badge") => (plain ? null : ([...debts.current, bank.current].find((b) => b?.owed?.[what])?.owed ?? null));
  /** the one that is on the screen, held: it is owed no longer, and it stays drawn until the page it hands on to is there */
  const paying = useRef<Owed | null>(null);
  const pay = (what: "stripe" | "badge") => {
    const owed = owes(what);
    if (!owed) return false;
    paying.current = { ...owed };
    owed[what] = null;
    turnTo(() => setPhase(what));
    return true;
  };
  const [waits, setWaits] = useState(false);
  /** Another claim was pressed, and it stays down until there is one */
  const [starts, setStarts] = useState(false);
  /** Off this screen. First what is owed on the way out, one page each, and then back a step where the one under it is where it goes, so that is found as it was left. */
  const leave = () => {
    if (going || pay("stripe") || pay("badge")) return;
    if (to.current === "/") crossTo("/");
    if (backRetraces(to.current)) goBack(); else router.push(to.current);
  };
  /** The same from the verdict, where it may still be on its way: they have only just been told, and it is a second at the most. */
  const done = () => {
    to.current = parent.href;
    const owing = bank.current?.owing;
    if (!owing) return leave();
    setWaits(true);
    void Promise.race([owing, new Promise((r) => setTimeout(r, OWED_MS))]).then(() => { if (!gone.current) { setWaits(false); leave(); } });
  };
  const wayOut = (href: string = parent.href) => {
    to.current = href;
    /* The phone is still being asked for its mic: that is called off, or it would open behind the sheet. */
    if (take.state === "opening") take.discard();
    const mid = take.spoken();
    if (live) {
      if (!mid && turn === 0) { take.discard(); return leave(); }
      take.hold();
    } else if (turn === 0 && (phase === "floor" || refused)) return leave();
    /* what they would be leaving: every turn he has, and the one that is on its way to him or never got there */
    const last = phase === "thinks" || (phase === "kept" && failed?.at === "send") ? (held ?? heard) : null;
    const all = [...round.current.said, ...(last ? [last] : [])];
    setLeaving({ seconds: mid?.seconds ?? all.reduce((n, s) => n + s.seconds, 0), live });
  };
  const goneFor = leaveRound({ turn, at: leaving?.live ? "live" : phase === "kept" ? "kept" : phase === "thinks" ? "sending" : "his", counted, inLog: bank.current?.state === "stored" ? true : bank.current?.state === "lost" ? false : null });

  /* --------------------------------------------------------------- the screens */
  const turnTo = (then: () => void, stays = true) => {
    silenceAll();
    if (still()) return then();
    /* he stays while the rest goes, and walks to where he is on the next one, as after any recording. But not back into his room: he leans there, and half of him is only ever behind the ledge, so he goes with the page and comes up from behind that (app/look/say.css) */
    if (stays) leaveStep(flow.current, "him");
    setGoing(true);
    window.setTimeout(() => { if (!gone.current) { then(); setGoing(false); } }, GOES_MS);
  };
  const whole = { levels: round.current.said.flatMap((s) => s.levels), seconds: round.current.said.reduce((n, s) => n + s.seconds, 0) };
  const claim = prompt ? curly(prompt.claim) : "";
  const thought = between ? thinks({ about: weighing ? "verdict" : "question", ms: long ? WAIT_LONG_MS : 0, lost: phase === "thinks" ? heard?.lost : null }) : null;
  const last = phase === "thinks" ? (heard?.levels ?? held?.levels ?? []) : [];
  const voice = between ? lineOf(weighing ? [...whole.levels, ...last] : last) : stood;

  let screen: ReactNode;
  if (page === "verdict" && verdict) screen = (
    <Verdict verdict={verdict} claim={claim} sides={side ? standOff(side) : ""} bars={whole.levels.length ? lineOf(whole.levels) : undefined} said={round.current.said} past={past.current} bank={bank.current} onBankAgain={bankAgain} seen={seen} bare={plain} foot={(ready) => (
      /* the round is over, so the way out takes nothing with it and asks nothing. With no more of them today it is the one key. */
      spent ? <Key disabled={!ready} busy={waits} onClick={done}>Done</Key> : (
        <>
          <Key disabled={!ready || starts} data-held={starts ? "" : undefined} onClick={() => { if (going) return; setStarts(true); turnTo(() => { setStarts(false); startAgain(); }, false); }}>Another claim</Key>
          <Key tone="quiet" busy={waits} disabled={!ready} style={{ visibility: ready ? undefined : "hidden" }} onClick={done}>Done</Key>
        </>
      )
    )} />
  );
  else if (page === "stripe" && paying.current?.stripe) screen = <Stripe key="stripe" moment={paying.current.stripe} coins={paying.current.coins} onContinue={leave} />;
  else if (page === "badge" && paying.current?.badge) screen = <Groove key="badge" {...paying.current.badge} lands="badge" go={{ label: "Continue", onClick: () => { spendFresh(); leave(); } }} />;
  else if (page === "blocked" && mic) screen = <MicBlocked {...mic} onAgain={press} onLeave={() => wayOut()} leaveLabel={turn > 0 ? "Leave" : `Back to ${parent.label}`} />;
  else if (page === "spent" && next) screen = <NoRound next={next} away={away} parent={parent} onLeave={() => wayOut()} onPremium={() => setPaywall(true)} />;
  else if (page === "offline") screen = <NoSignal parent={parent} onLeave={() => wayOut()} />;
  else if (page === "kept" && keep) {
    const all = failed?.at === "verdict";
    /* a way on that leaves this screen would leave this behind on it, so it asks like any other way out */
    const door = keep.tap.kind === "go" ? keep.tap.href : undefined;
    screen = <Kept outcome={door ? { ...keep, tap: { ...keep.tap, href: undefined } } : keep} levels={all ? whole.levels : (held?.levels ?? [])} seconds={all ? whole.seconds : (held?.seconds ?? 0)} audioUrl={all ? null : (held?.url ?? null)} onLeave={() => wayOut()} leaveLabel="Leave" onTap={() => (door ? wayOut(door) : again())} onLink={() => { handOver(); setFailed(null); setPhase("floor"); }} />;
  } else screen = (
    <Floor
      at={at}
      claim={prompt}
      onClaim={setPrompt}
      side={side}
      onSide={setSide}
      onSwitch={() => { setNews(null); setSide(null); setTaken(false); }}
      title={thought?.title ?? says?.title}
      onAsked={asksOver}
      question={!between && !says && question ? { say: curly(question.question), from: LANDS_MS, said: asked.current === question.question } : null}
      under={thought ? thought.line : says ? (says.line ?? (question ? curly(question.question) : `${claim}. You’re ${side} it.`)) : news ? <Two>{news}</Two> : question ? (question.quoted ? <>You said “{quoteOf(question.quoted)}”</> : null) : side ? <Two>{openWith(side)}</Two> : null}
      whose={question ? questionNote(turn) : undefined}
      voice={voice}
      stands={between ? read : stood.length ? SLOTS : 0}
      last={says ? { url: says.take.url, seconds: says.take.seconds, bars: lineOf(says.take.levels) } : null}
      silent={!!says?.line}
      seconds={live ? take.seconds : 0}
      late={live && turnSeconds(turn) - take.seconds <= LATE_S}
      mic={{ state: live ? "live" : take.state === "opening" ? "opening" : "ready", over: live ? "" : over.text, kind: live ? undefined : over.kind, stops: turn === 0 ? "Stop and send it" : "Stop and send your answer", onRecord: press, onStop: take.stop, onOver: startOver, key: take.key }}
      row={take.row}
      him={take.him}
      bare={plain}
      heading={head}
      onLeave={() => wayOut()}
      leaveLabel={live || between || turn > 0 ? "Leave" : `Back to ${parent.label}`}
    />
  );

  return (
    <>
      {/* `data-live` from the press on Record until it stops: nothing anywhere in the app is felt while it is there (PressRoot.tsx). */}
      <Flow ref={flow} data-room={light ? "hostile" : undefined} data-dark={light ? "" : undefined} data-hostile={floor && page === "floor" ? at : ""} data-live={hot ? "" : undefined} data-going={going ? "him" : undefined}>
        <Room light={light} />
        {screen}
        {/* What a step came to, said once. Always here, so a change is news. */}
        <p role="status" data-hostile-said="" className="sr-only">
          {outcome ? `${outcome.title}. ${outcome.body}` : page !== "floor" ? "" : says ? `${says.title}. ${says.line ?? ""}` : news ? news : weighing ? "Weighing it up." : phase === "thinks" ? "Thinking of a nasty one." : phase === "floor" && turn === 0 && side && !hot ? takesOther(side) : ""}
        </p>
      </Flow>
      {leaving ? (
        <LeaveSheet
          {...(leaving.over ? overSays(leaving.seconds) : goneFor)}
          hot={leaving.live}
          settled={leaving.settled}
          /* A breath after the press that closed it, so its haptic is over before the mic is listening again. */
          onStay={() => window.setTimeout(take.goOn, 80)}
          onGone={() => setLeaving(null)}
          /* where something is owed on the way out the sheet goes down over it by itself */
          onLeave={leaving.over ? () => { throwAway(); setLeaving({ ...leaving, settled: true }); } : () => { take.discard(); if (owes("stripe") || owes("badge")) setLeaving({ ...leaving, settled: true }); leave(); }}
        />
      ) : null}
      {/* nobody comes back from that to a new argument, with him glaring at them under a lamp: the way out of it is the way out of here */}
      {support ? <SupportSheet back="hostile" onClose={() => { setSupport(false); to.current = "/games"; leave(); }} /> : null}
      {paywall ? <Paywall reason="Hostile Q&A" headline="More Hostile Q&A" taste={next ? `With Premium, or your next round ${next}.` : undefined} first="games" go={{ label: "Another round", href: "/hostile" }} onClose={() => setPaywall(false)} onUnlocked={() => { setPaywall(false); setPremium(true); setServerNext(null); }} /> : null}
    </>
  );
}
