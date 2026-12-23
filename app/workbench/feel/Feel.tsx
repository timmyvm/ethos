"use client";

/**
 * The feel prototype: the introduction, a first recording, its score, the first
 * groove on their record, the first stripe on his tail, the home, and the states
 * around them, built from components/press, components/demos and
 * components/record and nothing else.
 *
 * Its flow, layout and pacing are Duolingo's on purpose (Timothy asked for
 * that). Its pictures, props and words are Ethos's, and three of them run the
 * whole way through: the line (dots that turn into your voice), the record
 * (that line, bent round into a groove, and the key you press to make the next)
 * and his tail (a stripe a day).
 *
 * It touches no account, no microphone and no server: the recording is acted
 * and its numbers are examples. The sounds and haptics are the app's own kit
 * (lib/sound.ts, lib/haptics.ts). It exists so the direction can be pressed on
 * a phone before the app is rebuilt on it. Nothing in the live app imports it.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Demos } from "@/components/demos/Demos";
import { art } from "@/components/press/art";
import { attachPress } from "@/components/press/engine";
import { Line, SLOTS } from "@/components/press/Line";
import { Choices, Key, Sheet, still, type Option } from "@/components/press/parts";
import { Walk, type WalkStep } from "@/components/press/Walk";
import { Disc } from "@/components/record/Disc";
import { AGE_FLOOR, AGE_STOP } from "@/lib/age-gate";
import { haptic } from "@/lib/haptics";
import type { Groove } from "@/lib/record";
import { playPick, unlockIntroSound } from "@/lib/intro-sound";
import { FIRST, Home, LIVES, Soon, Tabs, You, recordAt, type Life, type Tab, type Waiting } from "./Home";
import { AppIcon, TOP, Wordmark } from "./pieces";
import { Recorder } from "./Recorder";
import { FOCUS, orderFrom } from "./records";
import { Cut, Days, READ_MS, Read, Results, Save } from "./Results";
import { TAKES, barsOf, clock, grooveOfTake, type Take } from "./takes";
import "@/components/press/press.css";

/* ------------------------------------------------------------- the words */

const GOALS: (Option & { reply: string })[] = [
  { id: "sharper", label: "Be sharper at work or class", art: art.paw, reply: "Work and class. Where ums go to multiply." },
  { id: "present", label: "Hold a room when I present", art: art.stage, reply: "The slides are the easy half." },
  { id: "feet", label: "Think on my feet when asked", art: art.feet, reply: "I ask rude questions. You’ll be fine." },
  { id: "anyone", label: "Talk to anyone off the cuff", art: art.people, reply: "Off the cuff takes practice. Annoying, I know." },
];
const LEVELS: (Option & { reply: string })[] = [
  { id: "never", label: "Never", art: art.voice([6, 6, 6, 6, 6]), reply: "Good. No bad habits to undo." },
  { id: "some", label: "A bit: a class, a few talks", art: art.voice([6, 18, 10, 6, 6]), reply: "So you know the feeling." },
  { id: "often", label: "Often, I present most weeks", art: art.voice([14, 30, 40, 24, 12]), reply: "Then I’ll point you at the harder one." },
];
const PAINS: (Option & { reply: string })[] = [
  { id: "fillers", label: "Um, like, you know", art: art.um, reply: "I’ll count every filler. Nothing personal." },
  { id: "rushing", label: "I rush", art: art.rush, reply: "I’ll clock your words a minute." },
  { id: "trailing", label: "I trail off", art: art.trail, reply: "I’ll count every sentence you restart." },
  { id: "freezing", label: "I freeze on the spot", art: art.freeze, reply: "I’ll mark where every pause falls." },
  { id: "flat", label: "I repeat myself", art: art.flat, reply: "I’ll count the words you repeat." },
  { id: "rambling", label: "I ramble", art: art.ramble, reply: "One claim, one example, an ending." },
];
const AGES: Option[] = [
  AGE_FLOOR, { id: "u18", label: "16 or 17" }, { id: "18_24", label: "18 to 24" }, { id: "25_34", label: "25 to 34" }, { id: "35", label: "35 and up" },
];
/** What that much talking is, because nobody knows how long a minute is. */
const DAILY: Option[] = [
  { id: "1", label: "1 minute", aside: "a good answer" }, { id: "2", label: "2 minutes", aside: "a toast" }, { id: "3", label: "3 minutes", aside: "a pitch" },
];
const STARTS = (level?: string): Option[] => [
  { id: "easy", label: TAKES.easy.short, note: "Easy. Breakfast counts.", art: art.length("0:30", 5), his: level !== "often" },
  { id: "level", label: TAKES.level.short, note: "Real. You have to pick a side.", art: art.length("1:00", 10), his: level === "often" },
];
const WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

type Step =
  | "splash" | "landing" | "young" | "hello" | "quick" | "goal" | "building" | "level" | "pains" | "age" | "routine" | "daily" | "projection"
  | "remind" | "months" | "start" | "ready" | "record" | "scoring" | "score" | "read" | "cut" | "days" | "save" | "home" | "settings" | "games" | "log";
const TAB: Partial<Record<Step, Tab>> = { home: "today", games: "games", log: "log", settings: "you" };
const ORDER: Step[] = ["splash", "landing", "hello", "quick", "goal", "building", "level", "pains", "age", "routine", "daily", "projection", "remind", "months", "start", "ready", "record", "scoring", "score", "read", "cut", "days", "save", "home"];
/** The line opens with a few bars up and takes the rest in equal steps, and he never says how many are left. */
const BARRED: Step[] = ["goal", "level", "pains", "age", "routine", "daily", "projection", "remind", "months", "start"];
const fill = (s: Step) => (BARRED.includes(s) ? 0.1 + (BARRED.indexOf(s) * 0.86) / BARRED.length : undefined);
/** The six questions, in the order he counts them. */
const ASKED: Step[] = ["goal", "level", "pains", "age", "daily", "start"];

type Popup = null | "leave" | "offline" | "silent";

/* ------------------------------------------------------------- the shell */

export function Feel({ first = "splash", dark = false, bubbles = false, day = 1 }: { first?: Step; dark?: boolean; /** the questions as Duolingo asks them, to compare (components/press/Walk.tsx) */ bubbles?: boolean; /** the home on another day: 12, 40, 90, 365 */ day?: number }) {
  const [step, setStep] = useState<Step>(first);
  const [goal, setGoal] = useState<string[]>([]);
  const [level, setLevel] = useState<string[]>([]);
  const [pains, setPains] = useState<string[]>([]);
  const [age, setAge] = useState<string[]>([]);
  const [daily, setDaily] = useState<string[]>([]);
  const [begin, setBegin] = useState<string[]>([]);
  const [beat, setBeat] = useState(0);
  /** the screen before this one: straight from a recording, the record on the home is still down and comes up */
  const steps = useRef<[was: Step, is: Step]>([first, first]);
  if (steps.current[1] !== step) steps.current = [steps.current[1], step];
  /** came here through the walk: the home is on its first day */
  const walked = useRef(false);
  if (step === "goal") walked.current = true;
  const [popup, setPopup] = useState<Popup>(null);
  /** how far in he was when X was pressed: the sheet says the real number */
  const [left, setLeft] = useState(14);
  const [on_, setDay] = useState(day);
  useEffect(() => setDay(day), [day]);
  /** what they have recorded here, on top of the example life of that day. Their own first run starts from nothing. */
  const [own, setOwn] = useState<readonly Groove[]>([]);
  /** seconds of one they walked away from, still on the phone */
  const [kept, setKept] = useState(0);
  /** and how much of it they are going on from */
  const [from, setFrom] = useState(0);
  const [named, setNamed] = useState(false);
  /** a topic chosen on the home, and the lesson when they picked one */
  const [topic, setTopic] = useState<string>();
  const [cue, setCue] = useState<string>();
  /** outside the walk, one screen gives way to the next behind a key that stays down */
  const [going, setGoing] = useState(false);

  useEffect(() => {
    /* Felt on the way down, as the key hits the bottom. Never while the mic is hot: the motor is a sound it would hear. */
    const off = attachPress(document, (el) => {
      if (document.querySelector("[data-live]")) return;
      haptic(el.matches(".rec,.key[data-tone='go']") ? "primary" : el.matches(".key") ? "tap" : "select");
    });
    /* A phone plays nothing until a tap asks for it. */
    const wake = () => { if (!document.querySelector("[data-live]")) unlockIntroSound(); };
    document.addEventListener("click", wake, true);
    return () => { off(); document.removeEventListener("click", wake, true); };
  }, []);
  useEffect(() => { setStep(first); setPopup(null); }, [first]);
  /** pressed with a keyboard: the next screen's key takes the focus the last one is about to lose */
  const keyed = useRef(false);
  const go = useCallback((to: Step) => { keyed.current = !!document.activeElement?.matches(":focus-visible"); setPopup(null); setStep(to); }, []);
  /* Under 16 stops here, before any recording (lib/age-gate.ts). */
  const young = age[0] === "u16";
  /* One stripe a day is all there is, and the account is asked for once. */
  const next = useCallback(() => setStep((s) => {
    if (s === "age" && young) return "young";
    if (s === "young") return "landing";
    if (!walked.current && (s === "days" || (s === "cut" && own.length > 1))) return "home";
    return ORDER[Math.min(ORDER.length - 1, ORDER.indexOf(s) + 1)];
  }), [young, own]);
  useEffect(() => {
    if (!keyed.current) return;
    keyed.current = false;
    /* from tab to tab the tab keeps it; everywhere else it goes to the thing the screen is for */
    const [was, is] = steps.current.map((s) => !!TAB[s]);
    (document.querySelector<HTMLElement>(was && is ? ".feel .tab[aria-current]" : ".feel .rec, .feel .shelf .key, .feel button.rc-disc") ?? document.querySelector<HTMLElement>(".feel .key"))?.focus({ preventScroll: true });
  }, [step]);
  const on = useCallback(() => { keyed.current = !!document.activeElement?.matches(":focus-visible"); setGoing(true); window.setTimeout(() => { setGoing(false); next(); }, 190); }, [next]);
  const back = () => {
    let i = ORDER.indexOf(step) - 1;
    if (ORDER[i] === "building" || ORDER[i] === "scoring") i--;
    setStep(ORDER[Math.max(1, i)]);
  };
  useEffect(() => {
    /* The reading gives way to the score in place: the line and Demos never leave the screen. */
    const [ms, then] = step === "splash" ? [1500, on] : step === "scoring" ? [READ_MS + 420, next] : [0, null];
    if (!then) return;
    const id = window.setTimeout(then, ms);
    return () => window.clearTimeout(id);
  }, [step, on, next]);

  const one = (set: (v: string[]) => void) => (id: string) => { playPick(); set([id]); setBeat((b) => b + 1); };
  /* The home on another day: it goes there layer by layer, so it has to be on the screen first. */
  const now = useRef(step);
  now.current = step;
  const asked = useRef(0);
  const showDay = useCallback((d: number) => {
    window.clearTimeout(asked.current);
    setOwn([]);
    setKept(0);
    setNamed(true);
    walked.current = false;
    if (now.current === "home") return setDay(d);
    go("home");
    asked.current = window.setTimeout(() => setDay(d), 620);
  }, [go]);
  useEffect(() => { if (step === "goal") { setDay(0); setOwn([]); setKept(0); setNamed(false); } }, [step]);

  const take: Take = walked.current && begin[0] !== "level" ? "easy" : "level";
  const groove = useMemo(() => grooveOfTake(take), [take]);
  const lastPain = PAINS.find((p) => p.id === pains.at(-1));
  const minutes = Number(daily[0] ?? 2);
  /** One click of the counter for every question behind them, and one for this one when it has an answer. */
  const answers: Partial<Record<Step, string[]>> = { goal, level, pains, age, daily, start: begin };
  const count = ASKED.filter((s) => ORDER.indexOf(s) < ORDER.indexOf(step)).length + (answers[step]?.length ? 1 : 0);

  const q = (id: Step, o: Omit<WalkStep, "id" | "at" | "pose" | "bar">): WalkStep => ({ id, at: "corner", pose: "count", bar: fill(id), count, ...o });
  const walk: Partial<Record<Step, WalkStep>> = {
    hello: { id: "hello", at: "middle", pose: "hello", say: "Hi, I’m Demos.\nI listen for a living." },
    quick: { id: "quick", at: "middle", pose: "count", count: 0, say: `**${ASKED.length === 6 ? "Six" : ASKED.length} questions.**\nThen you talk and I count.` },
    goal: q("goal", {
      say: GOALS.find((g) => g.id === goal[0])?.reply ?? "What do you want to be able to do?",
      body: <Choices label="What do you want to be able to do?" options={GOALS} value={goal} onPick={one(setGoal)} />, ready: goal.length > 0,
    }),
    building: { id: "building", at: "middle", pose: "think", wait: { say: "365 topics. I’m picking you two.", ms: 3300, show: <Wheel /> } },
    level: q("level", {
      say: LEVELS.find((l) => l.id === level[0])?.reply ?? "Talked to a room before?",
      body: <Choices label="Talked to a room before?" options={LEVELS} value={level} onPick={one(setLevel)} />, ready: level.length > 0,
    }),
    pains: q("pains", {
      say: lastPain?.reply ?? "What do you notice when you talk?",
      body: <Choices label="What do you notice when you talk?" multi options={PAINS} value={pains} onPick={(id) => { playPick(); setPains((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id])); setBeat((n) => n + 1); }} />, ready: pains.length > 0,
    }),
    age: q("age", { say: age.length && !young ? "Thanks.\nI’m four, if anyone asks." : "How old are you?", body: <Choices label="How old are you?" options={AGES} value={age} onPick={one(setAge)} />, ready: age.length > 0 }),
    young: { id: "young", at: "middle", pose: "hello", last: true, say: `**${AGE_STOP.title}.**\n${AGE_STOP.line}`, cta: AGE_STOP.action },
    routine: { id: "routine", at: "middle", pose: "neutral", bar: fill("routine"), say: "Right. Let’s find\nyou a minute." },
    daily: q("daily", { say: "How long will you talk each day?", body: <Choices label="How long will you talk each day?" options={DAILY} value={daily} onPick={one(setDaily)} />, ready: daily.length > 0, cta: "Count me in" }),
    projection: q("projection", { say: `##${minutes * 7} minutes## out loud by ${WEEK[(new Date().getDay() + 6) % 7]}.`, body: <FirstWeek minutes={minutes} /> }),
    remind: q("remind", { say: "Can I knock at 6?\nOnce a day, no more.", body: <Knock />, cta: "Go on then" }),
    months: q("months", { say: "In three months you can play day one back.", body: <InMonths minutes={minutes} /> }),
    start: q("start", { say: "An easy one first,\nor a real one?", body: <div style={{ paddingTop: 18 }}><Choices label="An easy one first, or a real one?" big options={STARTS(level[0])} value={begin} onPick={one(setBegin)} /></div>, ready: begin.length > 0 }),
    ready: { id: "ready", at: "middle", pose: "mic", say: begin[0] === "level" ? "One question, one minute.\nLet’s find your number." : "The first one’s never perfect.\nThat’s why I count from it.", cta: "Let’s hear it", note: "Your phone will ask to use the mic." },
  };
  const here = walk[step];
  const base = LIVES[on_] ?? LIVES[1];
  /** what the number does with one more is acted too: up nine */
  const life = useMemo<Life>(() => (own.length ? { recordings: base.recordings + own.length, days: base.days + 1, score: base.recordings ? base.score + 9 * own.length : FIRST + 9 * (own.length - 1) } : base), [base, own]);
  /* what they said they notice comes first on a record that is theirs from the start */
  const order = useMemo(() => orderFrom(on_ === 0 ? FOCUS[pains[0]] : undefined), [on_, pains]);
  const record = useMemo(() => recordAt(life.recordings, own.length ? own : [groove], order), [life.recordings, own, groove, order]);
  const at = TAB[step];
  const tabs = at ? <Tabs at={at} landing={!TAB[steps.current[0]]} onTab={(to) => go(to === "you" ? "settings" : to === "today" ? "home" : to)} /> : null;
  const note: Waiting | undefined = popup === "offline" ? { title: "1:02 is safe on this phone", line: "It sends itself when you’re back online" } : kept ? { title: `${clock(kept)} is still here`, line: "Yours until midnight. Pick it up again", onPress: () => { setFrom(kept); setKept(0); go("record"); } } : undefined;

  let screen: ReactNode;
  if (step === "splash") screen = <Splash />;
  else if (step === "landing") screen = <Landing onStart={on} onLogin={() => { setDay(12); setNamed(true); go("home"); }} going={going} />;
  else if (here) screen = <Walk step={here} beat={beat} bubbles={bubbles} onNext={step === "ready" ? on : next} onBack={back} />;
  else if (step === "record") screen = <Recorder key={take} take={take} topic={topic} cue={cue} from={from} held={popup === "leave"} silent={popup === "silent"} left={walked.current ? undefined : Math.max(0, 3 - own.length)} onStart={() => setPopup(null)} onDone={() => { setFrom(0); setOwn((o) => [...o, groove]); next(); }} onLeave={(s) => { if (s < 1) return go("home"); setLeft(s); setPopup("leave"); }} />;
  else if (step === "scoring" || step === "score") screen = <Results key="results" take={take} score={life.score} scored={step === "score"} onNext={on} />;
  else if (step === "read") screen = <Read take={take} bubbles={bubbles} topic={topic ?? TAKES[take].topic} onNext={on} />;
  else if (step === "cut") screen = <Cut recordings={life.recordings} on={record} onNext={on} />;
  else if (step === "days") screen = <Days days={life.days} onNext={on} />;
  else if (step === "save") screen = <Save take={take} score={life.score} hue={record.grooves.at(-1)!.hue} onNamed={() => { setNamed(true); on(); }} onNext={on} />;
  else if (step === "settings") screen = <You minutes={minutes} skill={record.skill.name} named={named} onName={() => go("save")}>{tabs}</You>;
  else if (step === "games" || step === "log") screen = <Soon tab={step}>{tabs}</Soon>;
  else screen = <Home own={own} life={life} order={order} minutes={minutes} fresh={walked.current && own.length > 0} rise={["cut", "days", "save"].includes(steps.current[0])} last={topic} note={note} onStart={(t, c) => { walked.current = false; setTopic(t); setCue(c); setFrom(0); setKept(0); go("record"); }}>{tabs}</Home>;

  return (
    <div className="feel relative flex h-full flex-col overflow-hidden" data-dark={dark ? "" : undefined} data-bubbles={bubbles ? "" : undefined} data-going={going ? "" : undefined} data-step={step}>
      {screen}
      {popup === "leave" ? (
        <Sheet label="Leave this one?" onClose={() => setPopup(null)}>
          {/* What they would be leaving is on the sheet, and he is not: a face at the way out is a plea. */}
          <div className="flex items-center" style={{ gap: 16 }}>
            <b className="clock" data-on="" style={{ fontSize: 40, lineHeight: "48px", flex: "none" }}>{clock(left)}</b>
            <Line bars={barsOf(take)} to={Math.max(2, Math.round((left / TAKES[take].goal) * SLOTS))} dot={3} height={54} />
          </div>
          <h2 className="head" style={{ fontSize: 25, marginTop: 20 }}>Leave this one?</h2>
          <p className="tip" style={{ margin: "6px 0 24px", maxWidth: 330 }}>Your {clock(left)} stays on this phone until midnight, if you want it back.</p>
          <Key onClick={() => setPopup(null)}>Keep talking</Key>
          <div style={{ height: 8 }} />
          <Key tone="quiet" onClick={() => { setKept(left); go("home"); }} style={{ "--on": "var(--bad-ink)" } as CSSProperties}>Leave</Key>
        </Sheet>
      ) : null}
      <Hook open={setPopup} day={showDay} />
    </div>
  );
}

/** Lets the camera and the plan's page put a popup up, or the home on another day. */
function Hook({ open, day }: { open: (p: Popup) => void; day: (d: number) => void }) {
  useEffect(() => {
    const popup = (e: Event) => open((e as CustomEvent<Popup>).detail);
    const said = (e: MessageEvent) => { if (typeof e.data?.day === "number") day(e.data.day); };
    window.addEventListener("feel:popup", popup);
    window.addEventListener("message", said);
    return () => { window.removeEventListener("feel:popup", popup); window.removeEventListener("message", said); };
  }, [open, day]);
  return null;
}

/* ------------------------------------------------------------- the way in */

/** The name, and the line under it saying something once. He is not on it: he arrives on the next one. */
function Splash() {
  const [to, setTo] = useState(0);
  useEffect(() => { const id = window.setTimeout(() => setTo(SLOTS), still() ? 0 : 240); return () => window.clearTimeout(id); }, []);
  return (
    <div className="flex flex-1 flex-col items-center justify-center" role="img" aria-label="ethos" style={{ background: "var(--go)", gap: 24 }}>
      <Wordmark size={78} color="#fff" />
      <div className="spoken" style={{ width: 198 }}><Line to={to} dot={2.6} height={44} tone="#fff" /></div>
    </div>
  );
}

/** What Ethos does, done to a sentence everybody has said. */
const PITCH: [string, number?][][] = [[["Um,", 1], [" so"], [" I,"]], [["like,", 2], [" just"]], [["wanted"], [" to"]], [["um,", 3], [" say"]]];
function Landing({ onStart, onLogin, going }: { onStart: () => void; onLogin: () => void; going: boolean }) {
  let i = -1;
  return (
    <>
      <div className="relative flex-1" style={{ padding: `${TOP} 16px 0`, minHeight: 0, overflow: "hidden", borderBottom: "2px solid var(--edge)" }}>
        <Wordmark size="min(34px, 4.4cqh)" color="var(--go)" />
        <h1 className="pitch" aria-label="Um, so I, like, just wanted to um, say" style={{ marginTop: "min(54px, 5.4cqh)" }}>
          {PITCH.map((row, r) => (
            <span key={r} aria-hidden="true" style={{ display: "block", animation: "none" }} className="row">
              {row.map(([w, n]) => { i++; return n ? <span key={w + r} style={{ "--i": i } as CSSProperties}><mark style={{ "--i": i } as CSSProperties}><em>{w}</em><b>{n}</b></mark></span> : <span key={w + r} style={{ "--i": i } as CSSProperties}>{w}</span>; })}
            </span>
          ))}
        </h1>
        <p className="rise" style={{ "--i": 34, font: "400 min(19px, 5.3cqw)/1.47 var(--font-lexend)", color: "var(--ink-2)", marginTop: "min(22px, 2.4cqh)", maxWidth: 214, textWrap: "balance" } as CSSProperties}>Speaking practice that counts your ums.</p>
        <div style={{ position: "absolute", right: "max(-10px, -2cqw)", bottom: "max(-34px, -4cqh)" }}><Demos pose="listen" size="min(212px, calc(30cqh - 43px))" arrive /></div>
      </div>
      <div className="shelf flex flex-col" style={{ gap: 8, position: "relative", zIndex: 2 }}>
        <Key onClick={onStart} disabled={going}>Get started</Key>
        <Key tone="plain" onClick={onLogin}>Log in</Key>
      </div>
    </>
  );
}

/** The wait, with the real thing being chosen: topics go by, slow down, and stop on the one they are about to be offered. */
const REEL = ["What makes a good apology", "The best advice you ignored", "Whether small talk is a skill", "A rule you’d scrap tomorrow", "Who you’d call at 3 am", "A film you’d defend", "The worst gift you’ve given", "Something you’re bad at", "What your job is really like", "A place you’d go back to", "The last thing you quit", TAKES.easy.short, "Whether you’d want fame", "A smell you remember"];
const STOP = REEL.length - 3;
function Wheel() {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const lines = [...(box.current?.children ?? [])] as HTMLElement[];
    const draw = (at: number) => lines.forEach((el, i) => {
      const d = i - at;
      const far = Math.min(1, Math.abs(d));
      el.style.transform = `translateY(${d * 40 - Math.sign(d) * far * 2}px) scale(${1 - 0.2 * far})`;
      el.style.opacity = String(Math.max(0, 1 - Math.abs(d) * 0.42));
    });
    if (still()) return draw(STOP);
    let raf = 0;
    const t0 = performance.now() + 380;
    const step = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - t0) / 2100));
      draw(STOP * (1 - (1 - p) ** 3.2));
      if (p < 1) raf = requestAnimationFrame(step);
      else haptic("reelLand");
    };
    draw(0);
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <>
      <div ref={box} className="wheel">{REEL.map((t) => <p key={t}>{t}</p>)}</div>
      <p className="tip" style={{ padding: "14px 24px 0" }}>365 topics. I&rsquo;m picking you two.</p>
    </>
  );
}

/** The first reminder itself, word for word (lib/reminder-copy.ts, before there is a recording to quote), never a drawing of the phone's own question. */
function Knock() {
  return (
    <div style={{ paddingTop: 40 }} aria-hidden="true">
      <div className="flat ring-in flex items-center" style={{ gap: 13, padding: "13px 15px", borderRadius: 22 }}>
        <AppIcon size={46} />
        <span className="min-w-0" style={{ flex: 1 }}>
          <span className="flex" style={{ font: "700 16px/21px var(--font-lexend)", justifyContent: "space-between" }}>6 pm, ears on<span style={{ font: "400 14px/21px var(--font-lexend)", color: "var(--ink-2)" }}>now</span></span>
          <span style={{ display: "block", font: "400 15px/21px var(--font-lexend)", color: "var(--ink-2)" }}>About a minute. Demos does the counting.</span>
        </span>
      </div>
      <p className="tip" style={{ fontSize: 16, lineHeight: "24px", textAlign: "center", textWrap: "balance", marginTop: 20 }}>Only on a day you haven&rsquo;t talked yet.</p>
    </div>
  );
}

/** The sum, drawn: a bar a minute, a column a day from today. Pale, because none of it has happened yet. */
function FirstWeek({ minutes }: { minutes: number }) {
  const today = new Date().getDay();
  return (
    <div className="flex" aria-hidden="true" style={{ padding: "40px 2px 0", alignItems: "flex-end" }}>
      {WEEK.map((_, i) => (
        <span key={i} className="flex flex-1 flex-col items-center" style={{ gap: 5 }}>
          {Array.from({ length: minutes }, (_, k) => <span key={k} className="land" style={{ width: 36, height: 15, borderRadius: 8, background: "var(--go-mute)", animationDelay: `${760 + (i * minutes + minutes - 1 - k) * (minutes > 1 ? 46 : 90)}ms` }} />)}
          <span style={{ font: "700 15px/19px var(--font-lexend)", color: "var(--ink-2)", marginTop: 6 }}>{WEEK[(today + i) % 7][0]}</span>
        </span>
      ))}
    </div>
  );
}

/** Three months of what they just said they would do: a minute is a groove, and forty five fill a record. The first time anybody sees one, it is theirs. */
const COUNT = ["", "", "two", "", "four", "", "six"];
function InMonths({ minutes }: { minutes: number }) {
  const all = minutes * 90;
  const on = useMemo(() => recordAt(all), [all]);
  return (
    <div className="flex flex-col" style={{ position: "absolute", inset: 0 }}>
      <p className="tip" style={{ padding: "min(16px, 1.8cqh) min(150px, 38cqw) 0 16px", fontSize: 16, lineHeight: "23px", textWrap: "pretty" }}>Each minute is one groove, and 45 fill a record. {all} minutes is {COUNT[minutes * 2]} of them.</p>
      <div className="rc-deck" style={{ paddingBottom: "min(20px, 2.4cqh)" }}><Disc grooves={on.grooves} gold={on.golds} him={false} plain label={`${COUNT[minutes * 2]} whole records`}><b style={{ animation: "none", fontSize: all > 99 ? "calc(var(--u) * 44)" : undefined }}>{all}</b></Disc></div>
    </div>
  );
}

export const FEEL_STEPS = [...ORDER, "settings", "games", "log"] as const;
export type FeelStep = (typeof FEEL_STEPS)[number];
