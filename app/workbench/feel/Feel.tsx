"use client";

/**
 * The feel prototype: the introduction, a first recording, its score, the
 * streak, the road, and the states around them (a popup, an error, settings),
 * built from components/press and components/demos and nothing else.
 *
 * It touches no account, no microphone and no server: the recording is acted
 * and its numbers are examples. It exists so the direction can be pressed on a
 * phone before the app is rebuilt on it. Nothing in the live app imports it.
 */

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Demos, type DemosHandle } from "@/components/demos/Demos";
import { Face, art } from "@/components/press/art";
import { attachPress } from "@/components/press/engine";
import { Ask, Beat, Bubble, Choices, Climb, CloseIcon, Key, Meter, Panel, Sheet, type Option } from "@/components/press/parts";
import { Walk, type WalkStep } from "@/components/press/Walk";
import "@/components/press/press.css";

const hue = (name: string): CSSProperties => ({ "--hue": `var(--${name})`, "--hue-lip": `var(--${name}-lip)` }) as CSSProperties;

/* ------------------------------------------------------------- the words */

const GOALS: (Option & { reply: string })[] = [
  { id: "sharper", label: "Sharper at work or class", art: art.work, reply: "Work and class. Where ums go to multiply." },
  { id: "present", label: "Hold a room when I present", art: art.stage, reply: "The slides are the easy half." },
  { id: "feet", label: "Think on my feet when asked", art: art.feet, reply: "I ask rude questions. You'll be fine." },
  { id: "anyone", label: "Talk to anyone off the cuff", art: art.people, reply: "Off the cuff takes practice. Annoying, I know." },
];
const LEVELS: (Option & { reply: string })[] = [
  { id: "never", label: "Never practised", art: art.bars(0), reply: "You get 30 seconds to think first." },
  { id: "some", label: "A bit, a class or a few talks", art: art.bars(1), reply: "Good. We start a step up." },
  { id: "often", label: "Often, I present most weeks", art: art.bars(3), reply: "Then we skip the easy ones." },
];
const PAINS: (Option & { reply: string })[] = [
  { id: "fillers", label: "Um, like, you know", art: art.um, reply: "I'll count every filler. Nothing personal." },
  { id: "rushing", label: "I rush", art: art.rush, reply: "I'll clock your words a minute." },
  { id: "trailing", label: "I trail off", art: art.trail, reply: "I'll check whether you end on your point." },
  { id: "freezing", label: "I freeze on the spot", art: art.freeze, reply: "I'll mark where every pause falls." },
  { id: "flat", label: "I sound flat", art: art.flat, reply: "I'll count the words you repeat." },
  { id: "rambling", label: "I ramble", art: art.ramble, reply: "One claim, one example, an ending." },
];
const AGES: Option[] = [
  { id: "u16", label: "Under 16" }, { id: "u18", label: "16 or 17" }, { id: "18_24", label: "18 to 24" }, { id: "25_34", label: "25 to 34" }, { id: "35", label: "35 and up" },
];
const DAILY: Option[] = [
  { id: "1", label: "1 minute a day", aside: "Casual" }, { id: "2", label: "2 minutes a day", aside: "Regular" }, { id: "3", label: "3 minutes a day", aside: "Serious" },
];
const STARTS = (level?: string): Option[] => [
  { id: "easy", label: "Start with an easy one", note: "Your day so far, for 30 seconds", art: art.easy, tag: level === "often" ? undefined : "Recommended" },
  { id: "level", label: "Find my level", note: "A real question, for a minute", art: art.level, tag: level === "often" ? "Recommended" : undefined },
];
const THREE_MONTHS = [
  { art: art.count, title: "Every um, counted", note: "With the second you said it" },
  { art: art.tapes, title: "90 recordings of you", note: "One a day, kept in your Log" },
  { art: art.line, title: "A line from day one", note: "Your Ethos score, out of 1000" },
];

type Step =
  | "splash" | "landing" | "hello" | "quick" | "goal" | "building" | "level" | "pains" | "age" | "routine" | "daily" | "projection"
  | "remind" | "months" | "start" | "ready" | "record" | "scoring" | "score" | "read" | "habit" | "streak" | "save" | "road" | "settings";
const ORDER: Step[] = ["splash", "landing", "hello", "quick", "goal", "building", "level", "pains", "age", "routine", "daily", "projection", "remind", "months", "start", "ready", "record", "scoring", "score", "read", "habit", "streak", "save", "road"];
/** The bar opens a tenth full and takes the rest in equal steps, and he never says how many are left. */
const BARRED: Step[] = ["goal", "level", "pains", "age", "routine", "daily", "projection", "remind", "months", "start"];
const fill = (s: Step) => (BARRED.includes(s) ? 0.1 + (BARRED.indexOf(s) * 0.86) / BARRED.length : undefined);

const TOPIC = "Whether you'd rather be respected or liked";

/* ------------------------------------------------------------- the shell */

export function Feel({ first = "splash", dark = false }: { first?: Step; dark?: boolean }) {
  const [step, setStep] = useState<Step>(first);
  const [goal, setGoal] = useState<string[]>([]);
  const [level, setLevel] = useState<string[]>([]);
  const [pains, setPains] = useState<string[]>([]);
  const [age, setAge] = useState<string[]>([]);
  const [daily, setDaily] = useState<string[]>([]);
  const [begin, setBegin] = useState<string[]>([]);
  const [beat, setBeat] = useState(0);
  /** came here through the walk: the road is on its first day */
  const walked = useRef(false);
  if (step === "goal") walked.current = true;
  const [popup, setPopup] = useState<null | "leave" | "offline" | "silent">(null);

  useEffect(() => attachPress(document), []);
  useEffect(() => { setStep(first); setPopup(null); }, [first]);
  const go = useCallback((to: Step) => { setPopup(null); setStep(to); }, []);
  const next = useCallback(() => setStep((s) => ORDER[Math.min(ORDER.length - 1, ORDER.indexOf(s) + 1)]), []);
  const back = () => {
    let i = ORDER.indexOf(step) - 1;
    if (ORDER[i] === "building" || ORDER[i] === "scoring") i--;
    setStep(ORDER[Math.max(1, i)]);
  };
  useEffect(() => {
    const wait = { splash: 1500, scoring: 2600 }[step as "splash"];
    if (!wait) return;
    const id = window.setTimeout(next, wait);
    return () => window.clearTimeout(id);
  }, [step, next]);

  const one = (set: (v: string[]) => void) => (id: string) => { set([id]); setBeat((b) => b + 1); };
  const lastPain = PAINS.find((p) => p.id === pains.at(-1));

  const q = (id: Step, o: Omit<WalkStep, "id" | "at" | "pose" | "bar">): WalkStep => ({ id, at: "corner", pose: "clipboard", bar: fill(id), ...o });
  const walk: Partial<Record<Step, WalkStep>> = {
    hello: { id: "hello", at: "middle", pose: "hello", say: "Hi, I'm Demos. I listen for a living." },
    quick: { id: "quick", at: "middle", pose: "celebrate", say: "Just **6 quick questions** before your first recording." },
    goal: q("goal", {
      say: GOALS.find((g) => g.id === goal[0])?.reply ?? "What do you want to be good at?",
      body: <Choices label="What do you want to be good at?" options={GOALS} value={goal} onPick={one(setGoal)} />, ready: goal.length > 0,
    }),
    building: { id: "building", at: "middle", pose: "build", wait: { head: "Building your road", line: "45 practices, 365 topics and one red panda who counts every um.", ms: 2900 } },
    level: q("level", {
      say: LEVELS.find((l) => l.id === level[0])?.reply ?? "How much have you practised?",
      body: <Choices label="How much have you practised?" options={LEVELS} value={level} onPick={one(setLevel)} />, ready: level.length > 0,
    }),
    pains: q("pains", {
      say: lastPain?.reply ?? "What do you notice when you talk?",
      body: <Choices label="What do you notice when you talk?" multi options={PAINS} value={pains} onPick={(id) => { setPains((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id])); setBeat((n) => n + 1); }} />, ready: pains.length > 0,
    }),
    age: q("age", { say: age.length ? "Thanks. That picks your topics." : "How old are you?", body: <Choices label="How old are you?" options={AGES} value={age} onPick={one(setAge)} />, ready: age.length > 0 }),
    routine: q("routine", { say: "Now let's set up a routine." }),
    daily: q("daily", { say: "What's your daily goal?", body: <Choices label="What's your daily goal?" options={DAILY} value={daily} onPick={one(setDaily)} />, ready: daily.length > 0, cta: "I'm committed" }),
    projection: q("projection", { say: `That's ##${Number(daily[0] ?? 3) * 7} minutes## out loud in your first week.` }),
    remind: q("remind", { say: "I'll remind you, so it turns into a habit.", body: <RingPreview />, cta: "Remind me to practise" }),
    months: q("months", { say: "Here's what three months looks like.", body: <Months /> }),
    start: q("start", { say: "Where do you want to start?", body: <div style={{ paddingTop: 10 }}><Choices label="Where do you want to start?" big options={STARTS(level[0])} value={begin} onPick={one(setBegin)} /></div>, ready: begin.length > 0 }),
    ready: { id: "ready", at: "middle", pose: "mic", say: begin[0] === "level" ? "One question, one minute. Let's find your number." : "The first one's never perfect. That's why I count from it.", cta: "Let's hear it" },
  };
  const here = walk[step];

  let screen: ReactNode;
  if (step === "splash") screen = <Splash />;
  else if (step === "landing") {
    screen = (
      <div className="flex flex-1 flex-col">
        <div className="flex flex-1 flex-col items-center justify-center">
          <Demos pose="hello" size="min(214px, 32cqh)" arrive />
          <p className="rise" style={{ "--i": 6, font: "800 50px/54px var(--font-lexend)", letterSpacing: "-0.035em", color: "var(--demos)", marginTop: 8 } as CSSProperties}>ethos</p>
          <p className="rise" style={{ "--i": 8, font: "400 18px/26px var(--font-lexend)", color: "var(--ink-2)", marginTop: 4, textAlign: "center", textWrap: "balance", padding: "0 24px" } as CSSProperties}>Speaking practice that counts your ums.</p>
        </div>
        <div className="shelf flex flex-col" style={{ gap: 12 }}>
          <Key onClick={next}>Get started</Key>
          <Key tone="plain" onClick={() => go("road")}>I already have an account</Key>
        </div>
      </div>
    );
  } else if (here) screen = <Walk step={here} beat={beat} onNext={next} onBack={back} />;
  else if (step === "record") screen = <Recorder onDone={next} onLeave={() => setPopup("leave")} />;
  else if (step === "scoring") screen = <Loading pose="listen" head="Counting" line="Reading 142 words for ums, pauses and pace." />;
  else if (step === "score") screen = <Score onNext={next} />;
  else if (step === "read") screen = <Read onNext={next} />;
  else if (step === "habit") screen = (<><Bar /><Beat say="Now let's make it a habit. One a day does it." pose="proud" /><Foot><Key onClick={next}>Continue</Key></Foot></>);
  else if (step === "streak") screen = <Streak onNext={next} />;
  else if (step === "save") {
    screen = (<><Bar /><Beat say="Make a profile, so your numbers don't live on one phone." pose="clipboard" /><Foot><div className="flex flex-col" style={{ gap: 12 }}><Key onClick={next}>Create a profile</Key><Key tone="quiet" onClick={next}>Later</Key></div></Foot></>);
  } else if (step === "settings") screen = <Settings onTab={go} />;
  else screen = <Road onStart={() => go("record")} onTab={go} fresh={walked.current} />;

  return (
    <div className="feel relative flex h-full flex-col overflow-hidden" data-dark={dark ? "" : undefined} data-step={step}>
      {screen}
      {popup === "leave" ? (
        <Sheet label="Leave this one?" onClose={() => setPopup(null)}>
          <div className="flex flex-col items-center" style={{ textAlign: "center" }}>
            <Demos pose="think" size="min(132px, 19cqh)" />
            <h2 style={{ font: "800 24px/30px var(--font-lexend)", letterSpacing: "-0.012em", marginTop: 10 }}>Leave this one?</h2>
            <p style={{ font: "400 17px/25px var(--font-lexend)", color: "var(--ink-2)", margin: "8px 12px 22px" }}>Your 0:14 stays on this phone until midnight, if you want it back.</p>
            <Key onClick={() => setPopup(null)}>Keep talking</Key>
            <div style={{ height: 10 }} />
            <Key tone="quiet" onClick={() => go("road")} style={{ "--on": "var(--bad-ink)" } as CSSProperties}>Leave</Key>
          </div>
        </Sheet>
      ) : null}
      {popup === "offline" ? <Panel tone="gold" title="Saved on this phone" action="Got it" onAction={() => setPopup(null)}>You&apos;re offline. It sends itself when you&apos;re back.</Panel> : null}
      {popup === "silent" ? <Panel tone="bad" title="No speech heard" action="Try again" onAction={() => setPopup(null)}>The mic was on for 0:06 and heard nothing. Check that nothing covers it.</Panel> : null}
      <PopupHook open={setPopup} />
    </div>
  );
}

/** lets the camera and the jump list raise a popup on whatever screen is up */
function PopupHook({ open }: { open: (p: "leave" | "offline" | "silent") => void }) {
  useEffect(() => {
    const on = (e: Event) => open((e as CustomEvent<"leave" | "offline" | "silent">).detail);
    window.addEventListener("feel:popup", on);
    return () => window.removeEventListener("feel:popup", on);
  }, [open]);
  return null;
}

/* ------------------------------------------------------------- the pieces */

const TOP = "calc(max(env(safe-area-inset-top), var(--head, 0px)) + 8px)";

function Bar({ fill, onClose }: { fill?: number; onClose?: () => void }) {
  return (
    <div className="flex items-center" style={{ gap: 18, padding: `${TOP} 16px 0`, minHeight: 44, boxSizing: "content-box" }}>
      {onClose ? <button type="button" className="ico" aria-label="Leave" onClick={onClose}><CloseIcon /></button> : null}
      {fill === undefined ? null : <Meter value={fill} label="How far through" />}
    </div>
  );
}
function Foot({ children }: { children: ReactNode }) {
  const el = useRef<HTMLDivElement>(null);
  const [ruled, setRuled] = useState(false);
  useEffect(() => {
    const over = el.current?.previousElementSibling;
    if (!over) return;
    const look = () => setRuled(over.scrollHeight - over.clientHeight > 1);
    const watch = new ResizeObserver(look);
    watch.observe(over);
    look();
    return () => watch.disconnect();
  });
  return <div ref={el} className="shelf" data-ruled={ruled ? "" : undefined}>{children}</div>;
}

const FaceMark = ({ width }: { width: number }) => (
  <svg viewBox="60 84 280 196" width={width} height={width * 0.7} aria-hidden="true">
    <path d="M122 170c-10 26-4 62 28 92l22-4c-32-26-38-58-26-82zM278 170c10 26 4 62-28 92l-22-4c32-26 38-58 26-82z" fill="#c64828" />
    <path d="M92 172c-22 12-26 50-2 70 22 16 48 20 56 12-24-22-32-54-24-78-8-10-22-10-30-4zM308 172c22 12 26 50 2 70-22 16-48 20-56 12 24-22 32-54 24-78 8-10 22-10 30-4zM200 176c34 0 62 22 62 52 0 28-28 42-62 42s-62-14-62-42c0-30 28-52 62-52z" fill="#fff3e3" />
    <ellipse cx="137" cy="108" rx="25" ry="12" fill="#fff3e3" transform="rotate(15 137 108)" /><ellipse cx="263" cy="108" rx="25" ry="12" fill="#fff3e3" transform="rotate(-15 263 108)" />
    <ellipse cx="146" cy="163" rx="28" ry="32" fill="#fff" /><ellipse cx="254" cy="163" rx="28" ry="32" fill="#fff" /><ellipse cx="146" cy="164" rx="20" ry="25" fill="#2a1310" /><ellipse cx="254" cy="164" rx="20" ry="25" fill="#2a1310" />
    <circle cx="139" cy="154" r="8" fill="#fff" /><circle cx="247" cy="154" r="8" fill="#fff" /><path d="M176 196q24-9 48 0q3 15-17 26q-7 4-14 0q-20-11-17-26z" fill="#2a1310" /><path d="M179 236q11 13 21 2q10 11 21-2" fill="none" stroke="#2a1310" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

function Splash() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center" style={{ background: "var(--demos)" }}>
      <div style={{ marginTop: 40 }}><FaceMark width={272} /></div>
      <p style={{ position: "absolute", bottom: 84, font: "800 46px/50px var(--font-lexend)", letterSpacing: "-0.035em", color: "#fff" }}>ethos</p>
    </div>
  );
}

function Loading({ pose, head, line }: { pose: "listen"; head: string; line: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center" style={{ textAlign: "center", paddingBottom: 40 }} role="status">
      <Demos pose={pose} size="min(184px, 28cqh)" arrive />
      <p className="caps" style={{ color: "var(--ink-3)", fontSize: 17, marginTop: 26 }}>{head}<span className="dots" aria-hidden="true">...</span></p>
      <p style={{ font: "400 18px/28px var(--font-lexend)", color: "var(--ink-2)", maxWidth: 312, marginTop: 10 }}>{line}</p>
    </div>
  );
}

/** The reminder itself, as it will arrive (lib/reminder-copy.ts), never a drawing of the phone's own question. */
function RingPreview() {
  return (
    <div style={{ paddingTop: 44 }} aria-hidden="true">
      <div className="flat ring-in flex items-center" style={{ gap: 13, padding: "13px 15px", borderRadius: 22 }}>
        <span style={{ display: "grid", placeItems: "center", width: 46, height: 46, borderRadius: 12, background: "var(--demos)", flex: "none", overflow: "hidden" }}><FaceMark width={40} /></span>
        <span className="min-w-0" style={{ flex: 1 }}>
          <span className="flex" style={{ font: "700 16px/21px var(--font-lexend)", justifyContent: "space-between" }}>6 pm, ears on<span style={{ font: "400 14px/21px var(--font-lexend)", color: "var(--ink-3)" }}>now</span></span>
          <span style={{ display: "block", font: "400 15px/21px var(--font-lexend)", color: "var(--ink-2)" }}>Last time: 4 fillers in 62 seconds. Fancy 3?</span>
        </span>
      </div>
      <p style={{ font: "400 16px/24px var(--font-lexend)", color: "var(--ink-2)", textAlign: "center", textWrap: "balance", marginTop: 20 }}>One a day, and only if you haven&apos;t practised yet.</p>
    </div>
  );
}

function Months() {
  return (
    <ul className="flex flex-col" style={{ gap: 26, padding: "18px 12px 0", listStyle: "none" }}>
      {THREE_MONTHS.map((m, i) => (
        <li key={m.title} className="rise flex items-center" style={{ gap: 20, "--i": i * 4 + 3 } as CSSProperties}>
          <span style={{ width: 46, height: 46, flex: "none" }}>{m.art}</span>
          <span><b style={{ display: "block", font: "700 18px/24px var(--font-lexend)" }}>{m.title}</b><span style={{ font: "400 15px/21px var(--font-lexend)", color: "var(--ink-2)" }}>{m.note}</span></span>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------ recording */

const GOAL_S = 60;
function Recorder({ onDone, onLeave }: { onDone: () => void; onLeave: () => void }) {
  const [live, setLive] = useState(false);
  const [ms, setMs] = useState(0);
  const him = useRef<DemosHandle>(null);
  const key = useRef<HTMLButtonElement>(null);
  const wave = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!live) return;
    const t0 = performance.now();
    let raf = 0;
    let last = 0;
    let lvl = 0;
    const heard: number[] = Array(34).fill(0.05);
    const tick = (t: number) => {
      const s = (t - t0) / 1000;
      // an acted voice: phrases with breaths between them
      const phrase = Math.sin(s * 1.35) > -0.45 ? 1 : 0.06;
      const target = phrase * (0.45 + 0.35 * Math.sin(s * 11.3) + 0.28 * Math.sin(s * 23.7 + 1));
      lvl += (Math.max(0.03, target) - lvl) * 0.34;
      him.current?.level(lvl);
      key.current?.style.setProperty("--level", lvl.toFixed(3));
      if (t - last > 70) {
        last = t;
        heard.shift();
        heard.push(lvl);
        const bars = wave.current?.children;
        if (bars) for (let i = 0; i < bars.length; i++) (bars[i] as HTMLElement).style.transform = `scaleY(${Math.max(0.07, heard[i]).toFixed(3)})`;
        setMs(t - t0);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [live]);
  const s = Math.floor(ms / 1000);
  return (
    <>
      <Bar onClose={onLeave} fill={live ? Math.max(0.05, ms / 1000 / GOAL_S) : 0.05} />
      <div className="flex flex-1 flex-col" style={{ padding: "8px 16px 0" }}>
        <h1 className="topic">{TOPIC}</h1>
        <div className="flex items-center" style={{ gap: 16, marginTop: "min(14px, 1.6cqh)" }}>
          <Demos ref={him} pose="listen" size="min(112px, 15.5cqh)" />
          <Bubble key={live ? "live" : "idle"} say={live ? "I'm all ears." : "Pause where the **um** would go."} />
        </div>
        <div className="flex flex-1 items-center justify-center" style={{ minHeight: 28, overflow: "hidden" }}>
          <div ref={wave} className="flex items-center" style={{ gap: 5, height: "min(84px, 100%)", opacity: live ? 1 : 0.28, transition: "opacity 200ms" }} aria-hidden="true">
            {Array.from({ length: 34 }, (_, i) => <span key={i} style={{ width: 5, height: "100%", borderRadius: 3, background: "var(--go)", transform: "scaleY(.07)" }} />)}
          </div>
        </div>
        <p className={live ? "figures-fixed" : "caps"} style={{ textAlign: "center", height: 38, marginBottom: "min(16px, 1.7cqh)", ...(live ? { font: "800 32px/38px var(--font-digits, sans-serif), var(--font-lexend)", color: "var(--ink)" } : { lineHeight: "38px", fontSize: 15, color: "var(--ink-3)" }) }} role={live ? "timer" : undefined}>{live ? `0:${String(s).padStart(2, "0")}` : "Tap to speak"}</p>
        <button ref={key} type="button" className="rec" aria-pressed={live} aria-label={live ? "Stop" : "Record"} onClick={() => (live ? onDone() : setLive(true))}><span className="halo" /><span className="dot" /></button>
        <div style={{ padding: "min(18px, 2cqh) 0 calc(6px + max(env(safe-area-inset-bottom), var(--foot, 0px)))" }}><Key tone="quiet" style={{ "--on": "var(--ink-3)" } as CSSProperties} onClick={live ? () => { setLive(false); setMs(0); } : onLeave}>{live ? "Start over" : "Can't talk now"}</Key></div>
      </div>
    </>
  );
}

function Score({ onNext }: { onNext: () => void }) {
  const stats = [
    { tab: "Ethos", n: 612, h: "go", ink: "var(--go-ink)", pic: art.level }, { tab: "Fillers", n: 4, h: "pink", ink: "var(--pink-ink)", pic: art.um }, { tab: "Words a min", n: 148, h: "leaf", ink: "var(--good-ink)", pic: art.rush },
  ];
  return (
    <>
      <div className="flex flex-1 flex-col items-center justify-center" style={{ paddingTop: "4cqh", minHeight: 0 }}>
        <Demos pose="celebrate" size="min(208px, 27cqh)" arrive />
        <h1 className="rise" style={{ "--i": 3, font: "800 31px/38px var(--font-lexend)", letterSpacing: "-0.018em", color: "var(--cheer)", marginTop: 16 } as CSSProperties}>First one done!</h1>
        <p className="rise" style={{ "--i": 4, font: "400 18px/26px var(--font-lexend)", color: "var(--ink-2)", marginTop: 4 } as CSSProperties}>612 is the number to beat.</p>
        <div className="flex" style={{ gap: 10, width: "100%", padding: "min(28px, 3.4cqh) 16px 0" }}>
          {stats.map((x, i) => (
            <div key={x.tab} className="stat" style={{ ...hue(x.h), "--i": i, "--hue-ink": x.ink } as CSSProperties}><em>{x.tab}</em><b><span aria-hidden="true">{x.pic}</span><Climb to={x.n} wait={420 + i * 180} /></b></div>
          ))}
        </div>
      </div>
      <Foot><div className="flex flex-col" style={{ gap: 12 }}><Key onClick={onNext}>Continue</Key><Key tone="plain">Every number</Key></div></Foot>
    </>
  );
}

function Read({ onNext }: { onNext: () => void }) {
  const um = (w: string) => <mark style={{ background: "#ffd9e8", color: "#a01e52", borderRadius: 5, padding: "0 4px", fontWeight: 700 }}>{w}</mark>;
  return (
    <>
      <Bar fill={0.96} />
      <div className="flex flex-1 flex-col overflow-y-auto" style={{ padding: "4px 16px 18px", minHeight: 0 }}>
        <div style={{ paddingTop: "min(14px, 1.6cqh)" }}><Ask say="**4 ums**, and the first one was your first word." /></div>
        <div className="flat rise" style={{ marginTop: 16, padding: 16, "--i": 5 } as CSSProperties}>
          <div className="flex items-center" style={{ gap: 14 }}>
            <Key size="sq" aria-label="Play from 0:01"><svg width="18" height="20" viewBox="0 0 18 20" aria-hidden="true"><path d="M2 2.6v14.8a1.4 1.4 0 0 0 2.1 1.2l12.3-7.4a1.4 1.4 0 0 0 0-2.4L4.1 1.4A1.4 1.4 0 0 0 2 2.6z" fill="currentColor" /></svg></Key>
            <span style={{ font: "700 17px/22px var(--font-lexend)" }}>Hear it<span style={{ display: "block", font: "400 15px/20px var(--font-lexend)", color: "var(--ink-2)" }}>0:01, 0:09, 0:22 and 0:31</span></span>
          </div>
          <p style={{ font: "400 18px/31px var(--font-lexend)", marginTop: 14 }}>{um("Um")} so I got up late, and then I had, {um("um")} toast. Which is not a story. But then my housemate walks in and says&hellip;</p>
        </div>
        <div className="rise" style={{ marginTop: 20, padding: "0 4px", "--i": 9 } as CSSProperties}>
          <p className="caps" style={{ color: "var(--go-ink)" }}>Tomorrow</p>
          <p style={{ font: "700 20px/28px var(--font-lexend)", letterSpacing: "-0.008em", marginTop: 4 }}>Start with silence. One breath, then your first word.</p>
        </div>
      </div>
      <Foot><Key onClick={onNext}>Continue</Key></Foot>
    </>
  );
}

const DAYS = ["We", "Th", "Fr", "Sa", "Su", "Mo", "Tu"];
function Streak({ onNext }: { onNext: () => void }) {
  return (
    <>
      <div className="flex flex-1 flex-col items-center justify-center" style={{ paddingTop: 30 }}>
        <div className="relative" style={{ width: 190, height: 212, animation: "d-arrive .55s cubic-bezier(.25,.7,.35,1) both", transformOrigin: "50% 100%" }}>
          <svg viewBox="0 0 96 96" width="190" height="190" aria-hidden="true"><path d={FLAME} fill="var(--fire)" /></svg>
          <svg viewBox="0 0 190 212" width="190" height="212" style={{ position: "absolute", inset: 0, overflow: "visible" }} aria-hidden="true"><text x="95" y="196" textAnchor="middle" fill="#fff" stroke="var(--fire)" strokeWidth="26" strokeLinejoin="round" paintOrder="stroke" style={{ font: "900 124px var(--font-lexend)" }}>1</text></svg>
        </div>
        <h1 style={{ font: "800 32px/40px var(--font-lexend)", letterSpacing: "-0.018em", color: "var(--cheer)", marginTop: 6 }}>day streak</h1>
        <div className="flat" style={{ width: "calc(100% - 32px)", marginTop: 26, overflow: "hidden" }}>
          <div className="flex" style={{ padding: "16px 14px 14px" }}>
            {DAYS.map((d, i) => (
              <span key={d} className="flex flex-1 flex-col items-center" style={{ gap: 7, font: "700 14px/18px var(--font-lexend)", color: i ? "var(--ink-3)" : "var(--fire)" }}>
                {d}
                <span style={{ display: "grid", placeItems: "center", width: 30, height: 30, borderRadius: "50%", background: i ? "var(--off)" : "var(--fire)" }}>{i ? null : <svg width="16" height="13" viewBox="0 0 15 12" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M2 6.4 5.6 10 13 2" /></svg>}</span>
              </span>
            ))}
          </div>
          <hr className="rule" />
          <p style={{ font: "400 17px/25px var(--font-lexend)", textAlign: "center", padding: "14px 18px 16px" }}>A flame has to start somewhere.</p>
        </div>
      </div>
      <Foot><Key onClick={onNext}>Continue</Key></Foot>
    </>
  );
}

/* ------------------------------------------------------------- the road */

/** A lesson's glyph as a mask, so the key picks its ink. A single-file build hands the drawings in as data. */
const glyphSrc = (id: string) => (globalThis as { __glyphs?: Record<string, string> }).__glyphs?.[id] ?? `/lessons/${id}.svg`;
const GLYPH = (id: string) => ({ width: 34, height: 34, background: "currentColor", WebkitMask: `url("${glyphSrc(id)}") center/contain no-repeat`, mask: `url("${glyphSrc(id)}") center/contain no-repeat`, position: "relative" }) as CSSProperties;
/** content/lessons.ts as it stands: five skills, three lessons each, three practices a lesson, and nothing locked. */
interface Stop { id: string; title: string; line: string; done: number }
const UNITS: { n: number; name: string; line: string; hue: string; stops: Stop[] }[] = [
  { n: 1, name: "Fillers", line: "Say it without the um", hue: "pink", stops: [
    { id: "the-cold-open", title: "Your first sentence", line: "Plan your first sentence. Most ums happen in the first five seconds.", done: 3 },
    { id: "closed-mouth", title: "The closed mouth", line: "Close your mouth between sentences. An open mouth says um on its own.", done: 2 },
    { id: "the-crutch", title: "The word you overuse", line: "Everyone overuses one word. The recording finds yours.", done: 0 },
    { id: "boss", title: "Weekly boss", line: "El Ni\u00f1o. Read it for 90 seconds, then explain it.", done: 0 },
  ] },
  { n: 2, name: "Pausing", line: "Finish, then go quiet", hue: "teal", stops: [
    { id: "the-landing", title: "Finish, then go quiet", line: "Finish your sentence, then stay silent for a second or two.", done: 0 },
    { id: "inside-or-after", title: "Pause between sentences", line: "Pause at the end of a sentence, not in the middle.", done: 0 },
    { id: "the-long-one", title: "The two-second pause", line: "Hold a two-second pause, then hear how calm it sounds.", done: 0 },
  ] },
];
const DRIFT = [0, -46, -70, -40, 0, 44, 66];

function Ring({ done, of, color }: { done: number; of: number; color: string }) {
  const r = 45;
  const c = 2 * Math.PI * r;
  const gap = 13;
  const seg = c / of - gap;
  return (
    <svg className="ring" viewBox="0 0 98 98" aria-hidden="true">
      {Array.from({ length: of }, (_, i) => (
        <circle key={i} cx="49" cy="49" r={r} fill="none" stroke={i < done ? color : "var(--off)"} strokeWidth="7" strokeLinecap="round" strokeDasharray={`${seg} ${c - seg}`} strokeDashoffset={-(i * (c / of) + gap / 2)} transform="rotate(-90 49 49)" />
      ))}
    </svg>
  );
}

const FLAME = "M47.35 92A28.6 28.6 0 0 1 25.66 82.04A49.96 49.96 0 0 1 17.09 67.85A64.08 64.08 0 0 1 18.84 16.7A3.9 3.9 0 0 1 25.76 16.46A20.82 20.82 0 0 1 27.89 21.85A24.44 24.44 0 0 0 30.39 28.21A4.68 4.68 0 0 0 38.79 27.68A73.3 73.3 0 0 1 53.44 5.13A3.64 3.64 0 0 1 59.65 8.36A63.19 63.19 0 0 0 61.35 40.21A5.2 5.2 0 0 0 71.44 39.44A26.04 26.04 0 0 1 75.78 28.64A4.16 4.16 0 0 1 83.25 31.93A45.26 45.26 0 0 0 82.83 49.71A36.05 36.05 0 0 1 47.35 92Z";
function Stats({ streak, level, left }: { streak: number; level: number; left: number }) {
  const items: [string, ReactNode, string, string][] = [
    [`${streak} day streak`, <svg key="f" viewBox="0 0 96 96" width="26" height="26"><path d={FLAME} fill="var(--fire)" /><path d="M34 88A30 30 0 0 1 22 62C24 70 30 74 38 72C46 69 44 58 52 52C50 62 62 66 62 78A20 20 0 0 1 47 92A28 28 0 0 1 34 88Z" fill="var(--gold)" /></svg>, String(streak), "var(--fire-ink)"],
    [`Level ${level}`, <svg key="x" viewBox="0 0 24 24" width="25" height="25"><path d="M14.6 1.8 4.7 12.4c-.7.8-.2 2 .9 2h4.6l-1.7 6.7c-.3 1.2 1.1 2 2 1.1l9.9-10.7c.7-.8.2-2-.9-2h-4.6l1.7-6.6c.3-1.2-1.1-2-2-1.1z" fill="var(--violet)" /></svg>, String(level), "var(--violet)"],
    [`${left} scored recordings left today`, <span key="m" style={{ width: 25, height: 25 }}>{art.mic}</span>, String(left), "var(--bad-ink)"],
  ];
  return (
    <div className="flex items-center" style={{ padding: `${TOP} 16px 10px`, justifyContent: "space-between" }}>
      {items.map(([name, i, n, color]) => <button type="button" key={name} data-press="" className="ico" aria-label={name} style={{ display: "flex", alignItems: "center", gap: 7, width: "auto", margin: 0, padding: "0 8px", font: "800 18px/20px var(--font-lexend)", color }}>{i}{n}</button>)}
    </div>
  );
}

const BossGlyph = () => <svg width="37" height="37" viewBox="0 0 48 48" style={{ position: "relative" }} aria-hidden="true"><path d="M4 41 18.5 17c1-1.6 3.3-1.6 4.3 0l5 8 2.6-4c1-1.5 3.2-1.5 4.2 0L45 41z" fill="currentColor" /><path d="M20.6 17V5l10 4.5-10 4.5" fill="none" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" /></svg>;

function Road({ onStart, onTab, fresh = false }: { onStart: () => void; onTab: (s: Step) => void; fresh?: boolean }) {
  // On day one the first lesson has one practice in it: the one just done.
  const units = fresh ? UNITS.map((u) => ({ ...u, stops: u.stops.map((s, i) => ({ ...s, done: u.n === 1 && i === 0 ? 1 : 0 })) })) : UNITS;
  const now = units.flatMap((u) => u.stops).find((s) => s.done < 3 && s.id !== "boss")?.id;
  const [open, setOpen] = useState<string | null>(now ?? null);
  const road = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = road.current;
    const card = box?.querySelector(".pop");
    if (!box || !card) return;
    const under = card.getBoundingClientRect().bottom + 16 - box.getBoundingClientRect().bottom;
    if (under > 0) box.scrollTo({ top: box.scrollTop + under, behavior: "smooth" });
  }, [open]);
  return (
    <>
      <Stats streak={fresh ? 1 : 6} level={fresh ? 1 : 7} left={fresh ? 2 : 3} />
      <div ref={road} className="flex-1 overflow-y-auto" style={{ padding: "0 16px 40px" }} data-road="">
        {units.map((u, ui) => (
          <section key={u.n} style={hue(u.hue)}>
            <div className="banner" style={{ position: "sticky", top: 0, zIndex: 3, marginTop: ui ? 34 : 0 }}>
              <div style={{ flex: 1, padding: "13px 16px 14px" }}>
                <p className="caps" style={{ opacity: 0.86 }}>Unit {u.n}, {u.name}</p>
                <p style={{ font: "700 19px/25px var(--font-lexend)", letterSpacing: "-0.008em", marginTop: 3 }}>{u.line}</p>
              </div>
              <button type="button" className="book" data-press="" aria-label={`How to do ${u.name}`}><svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6zM6 3v18M3.5 7.5H7M3.5 12H7M3.5 16.5H7M11 8.5h5M11 13h5" /></svg></button>
            </div>
            <div className="flex flex-col items-center" style={{ paddingTop: 34, gap: 22 }}>
              {u.stops.map((s, i) => {
                const x = DRIFT[(i + ui * 3) % DRIFT.length];
                const here = s.id === now;
                const shown = open === s.id;
                const state = here ? "now" : s.done === 3 ? "done" : "open";
                return (
                  <div key={s.id} className="relative" style={{ width: "100%" }}>
                    {/* he stands where you are, on whichever side the road leaves free */}
                    {here ? <div style={{ position: "absolute", top: -34, [x > 0 ? "left" : "right"]: 14 }}><Demos pose={fresh ? "proud" : "neutral"} size={104} /></div> : null}
                    <div className="relative" style={{ width: 70, margin: "0 auto", transform: `translateX(${x}px)`, zIndex: shown ? 2 : 1, padding: here ? "10px 0" : 0 }}>
                      {here ? <div style={{ position: "absolute", left: 0, right: 0, top: 10, height: 57 }}><Ring done={s.done} of={3} color="var(--hue)" /></div> : null}
                      <button type="button" className="node" data-state={state} aria-expanded={shown} aria-label={`${s.title}, ${s.id === "boss" ? "once a week" : `${s.done} of 3 done`}`} onClick={() => setOpen(shown ? null : s.id)}>
                        {state === "open" ? null : <span className="shine" />}
                        {s.id === "boss" ? <BossGlyph /> : <span style={GLYPH(s.id)} />}
                      </button>
                      {here && !shown ? <span className="start caps" aria-hidden="true">Start</span> : null}
                    </div>
                    {shown ? (
                      <div className="pop" style={{ "--at": `calc(50% + ${x}px)`, marginTop: here ? 21 : 20 } as CSSProperties}>
                        <p className="caps" style={{ opacity: 0.88 }}>{here ? `Today, ${s.title}, ${s.done + 1} of 3` : s.done === 3 ? "Done, 3 of 3" : s.id === "boss" ? "Once a week" : "3 practices"}</p>
                        <p style={{ font: "800 21px/27px var(--font-lexend)", letterSpacing: "-0.012em", margin: "5px 0 0" }}>{here ? TOPIC : s.title}</p>
                        {here ? null : <p style={{ font: "400 16px/23px var(--font-lexend)", marginTop: 5 }}>{s.line}</p>}
                        <div style={{ height: 15 }} />
                        <Key tone="card" style={{ "--card-ink": "var(--hue-lip)", "--card-lip-on": "var(--hue-lip)" } as CSSProperties} onClick={onStart}>{here ? "Start, about 1 min" : s.done === 3 ? "Do it again" : "Start here instead"}</Key>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
      <Tabs at="road" onTab={onTab} />
    </>
  );
}

function Tabs({ at, onTab }: { at: "road" | "you"; onTab: (s: Step) => void }) {
  const tabs: [string, ReactNode, Step][] = [["Road", art.road, "road"], ["Games", art.games, "road"], ["Log", art.log, "road"], ["You", <Face key="y" size={33} />, "settings"]];
  return (
    <nav className="tabs" aria-label="Sections">
      {tabs.map(([name, pic, to], i) => {
        const on = (at === "road" && i === 0) || (at === "you" && i === 3);
        return <button key={name} type="button" className="tab" aria-current={on ? "page" : undefined} onClick={() => onTab(to)}><span><span style={{ width: 29, height: 29, display: "grid", placeItems: "center" }}>{pic}</span><small>{name}</small></span></button>;
      })}
    </nav>
  );
}

/* --------------------------------------------------------- a dull page */

function Settings({ onTab }: { onTab: (s: Step) => void }) {
  const [on, setOn] = useState<Record<string, boolean>>({ Sound: true, Haptics: true, "Daily reminder": true });
  const Row = ({ name, value, last = false }: { name: string; value?: string; last?: boolean }) => (
    <>
      <button type="button" data-press="row" className="set-row flex w-full items-center" style={{ minHeight: 58, padding: "0 16px", gap: 10, font: "600 17px/22px var(--font-lexend)", textAlign: "left", background: "none", border: 0, color: "inherit" }} onClick={() => name in on && setOn((o) => ({ ...o, [name]: !o[name] }))} role={name in on ? "switch" : undefined} aria-checked={name in on ? on[name] : undefined}>
        <span style={{ flex: 1 }}>{name}</span>
        {value ? <span style={{ font: "400 16px/22px var(--font-lexend)", color: "var(--ink-2)" }}>{value}</span> : null}
        {name in on ? <span className="sw" data-on={on[name] ? "" : undefined} /> : <svg width="11" height="18" viewBox="0 0 11 18" fill="none" stroke="var(--ink-3)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m2 2 7 7-7 7" /></svg>}
      </button>
      {last ? null : <hr className="rule" />}
    </>
  );
  return (
    <>
      <div className="flex-1 overflow-y-auto" style={{ padding: `${TOP} 16px 32px` }}>
        <h1 style={{ font: "800 30px/38px var(--font-lexend)", letterSpacing: "-0.018em", padding: "12px 0 14px" }}>Settings</h1>
        <h2 className="caps" style={{ color: "var(--ink-3)", padding: "8px 4px 10px" }}>Practice</h2>
        <div className="flat" style={{ overflow: "hidden" }}><Row name="Daily goal" value="3 min" /><Row name="Daily reminder" /><Row name="Focus" value="Fillers" last /></div>
        <h2 className="caps" style={{ color: "var(--ink-3)", padding: "26px 4px 10px" }}>Feel</h2>
        <div className="flat" style={{ overflow: "hidden" }}><Row name="Sound" /><Row name="Haptics" /><Row name="Appearance" value="System" last /></div>
        <h2 className="caps" style={{ color: "var(--ink-3)", padding: "26px 4px 10px" }}>Account</h2>
        <div className="flat" style={{ overflow: "hidden" }}><Row name="Profile" value="Timothy" /><Row name="Plan" value="Free" /><Row name="Privacy and data" last /></div>
        <div style={{ height: 24 }} />
        <Key tone="plain">Sign out</Key>
      </div>
      <Tabs at="you" onTab={onTab} />
      <style>{`.set-row{transition:background-color 120ms}.set-row[data-down]{background:var(--well)!important}
      .sw{position:relative;width:54px;height:32px;border-radius:16px;background:var(--off);transition:background-color 160ms;flex:none}
      .sw::after{content:"";position:absolute;left:3px;top:2px;width:26px;height:25px;border-radius:13px;background:#fff;box-shadow:0 3px 0 #c9c4c0;transition:transform 220ms var(--pop),box-shadow 160ms}
      .sw[data-on]{background:var(--go)}.sw[data-on]::after{transform:translateX(22px);box-shadow:0 3px 0 var(--go-lip)}`}</style>
    </>
  );
}

export const FEEL_STEPS = [...ORDER, "settings"] as const;
export type FeelStep = (typeof FEEL_STEPS)[number];
