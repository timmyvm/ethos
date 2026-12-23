"use client";

/**
 * The feel prototype: the introduction, a first recording, its score, the
 * streak, the road, and the states around them (a popup, an error, settings),
 * built from components/press and components/demos and nothing else.
 *
 * It touches no account, no microphone and no server: the recording is acted
 * and its numbers are examples. The sounds and haptics are the app's own kit
 * (lib/sound.ts, lib/haptics.ts). It exists so the direction can be pressed on
 * a phone before the app is rebuilt on it. Nothing in the live app imports it.
 */

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Demos, type DemosHandle } from "@/components/demos/Demos";
import { Face, art } from "@/components/press/art";
import { attachPress } from "@/components/press/engine";
import { Ask, Beat, Bubble, Choices, CloseIcon, Key, Meter, Panel, Reel, Sheet, still, useBeats, type Option } from "@/components/press/parts";
import { Walk, type WalkStep } from "@/components/press/Walk";
import { AGE_FLOOR, AGE_STOP } from "@/lib/age-gate";
import { haptic } from "@/lib/haptics";
import { playPick, unlockIntroSound } from "@/lib/intro-sound";
import { playSound, silenceAll } from "@/lib/sound";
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
  { id: "some", label: "A bit, a class or a few talks", art: art.bars(2), reply: "Good. We start a step up." },
  { id: "often", label: "Often, I present most weeks", art: art.bars(4), reply: "Then we skip the easy ones." },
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
  AGE_FLOOR, { id: "u18", label: "16 or 17" }, { id: "18_24", label: "18 to 24" }, { id: "25_34", label: "25 to 34" }, { id: "35", label: "35 and up" },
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
  | "splash" | "landing" | "young" | "hello" | "quick" | "goal" | "building" | "level" | "pains" | "age" | "routine" | "daily" | "projection"
  | "remind" | "months" | "start" | "ready" | "record" | "scoring" | "score" | "read" | "habit" | "streak" | "save" | "road" | "settings";
const ORDER: Step[] = ["splash", "landing", "hello", "quick", "goal", "building", "level", "pains", "age", "routine", "daily", "projection", "remind", "months", "start", "ready", "record", "scoring", "score", "read", "habit", "streak", "save", "road"];
/** The bar opens a tenth full and takes the rest in equal steps, and he never says how many are left. */
const BARRED: Step[] = ["goal", "level", "pains", "age", "routine", "daily", "projection", "remind", "months", "start"];
const fill = (s: Step) => (BARRED.includes(s) ? 0.1 + (BARRED.indexOf(s) * 0.86) / BARRED.length : undefined);

/** Two first recordings, because he offers two ways to start. Both are acted. */
const um = (w: string) => <mark key={w} style={{ background: "var(--um)", color: "var(--um-ink)", borderRadius: 5, padding: "0 4px", fontWeight: 700 }}>{w}</mark>;
const TAKES = {
  easy: { topic: "Tell me about your day so far", goal: 30, words: 74, heard: <>{um("Um")} so I got up late, and then I had, {um("um")} toast. Which is not a story. But then my housemate walks in and says&hellip;</> },
  level: { topic: "Whether you'd rather be respected or liked", goal: 60, words: 148, heard: <>{um("Um")} respected. Because, {um("um")} liked is lovely until somebody has to make a decision. Then the whole room goes quiet and&hellip;</> },
};
type Take = keyof typeof TAKES;
/** What each star was for: lib/metrics.ts starGoals, in its own words. */
const STAR_GOALS = ["20+ words", "Under 12 slips", "Under 4 slips"];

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
  /** how far in he was when X was pressed: the popup says the real number */
  const [left, setLeft] = useState(14);
  /** outside the walk, one screen gives way to the next behind a key that stays down */
  const [going, setGoing] = useState(false);

  useEffect(() => {
    /* Felt on the way down, as the key hits the bottom. Never while the mic is hot: the motor is a sound it would hear. */
    const off = attachPress(document, (el) => {
      if (document.querySelector("[data-live]")) return;
      haptic(el.matches(".rec,.key[data-tone='go'],.key[data-tone='card']") ? "primary" : el.matches(".key") ? "tap" : "select");
    });
    /* A phone plays nothing until a tap asks for it. */
    const wake = () => { if (!document.querySelector("[data-live]")) unlockIntroSound(); };
    document.addEventListener("click", wake, true);
    return () => { off(); document.removeEventListener("click", wake, true); };
  }, []);
  useEffect(() => { setStep(first); setPopup(null); }, [first]);
  const go = useCallback((to: Step) => { setPopup(null); setStep(to); }, []);
  /* Under 16 stops here, before any recording (lib/age-gate.ts). */
  const young = age[0] === "u16";
  const next = useCallback(() => setStep((s) => (s === "age" && young ? "young" : s === "young" ? "landing" : ORDER[Math.min(ORDER.length - 1, ORDER.indexOf(s) + 1)])), [young]);
  /** pressed with a keyboard: the next screen's key takes the focus the last one is about to lose */
  const keyed = useRef(false);
  useEffect(() => {
    if (!keyed.current) return;
    keyed.current = false;
    document.querySelector<HTMLElement>(".feel .rec, .feel .shelf .key")?.focus({ preventScroll: true });
  }, [step]);
  const on = useCallback(() => { keyed.current = !!document.activeElement?.matches(":focus-visible"); setGoing(true); window.setTimeout(() => { setGoing(false); next(); }, 190); }, [next]);
  const back = () => {
    let i = ORDER.indexOf(step) - 1;
    if (ORDER[i] === "building" || ORDER[i] === "scoring") i--;
    setStep(ORDER[Math.max(1, i)]);
  };
  useEffect(() => {
    const wait = { splash: 1500, scoring: 2600 }[step as "splash"];
    if (!wait) return;
    const id = window.setTimeout(on, wait);
    return () => window.clearTimeout(id);
  }, [step, on]);

  const one = (set: (v: string[]) => void) => (id: string) => { playPick(); set([id]); setBeat((b) => b + 1); };
  const take: Take = walked.current && begin[0] !== "level" ? "easy" : "level";
  const lastPain = PAINS.find((p) => p.id === pains.at(-1));

  const q = (id: Step, o: Omit<WalkStep, "id" | "at" | "pose" | "bar">): WalkStep => ({ id, at: "corner", pose: "clipboard", bar: fill(id), ...o });
  const walk: Partial<Record<Step, WalkStep>> = {
    hello: { id: "hello", at: "middle", pose: "hello", say: "Hi, I'm Demos.\nI listen for a living." },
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
      body: <Choices label="What do you notice when you talk?" multi options={PAINS} value={pains} onPick={(id) => { playPick(); setPains((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id])); setBeat((n) => n + 1); }} />, ready: pains.length > 0,
    }),
    age: q("age", { say: age.length ? "Thanks.\nThat picks your topics." : "How old are you?", body: <Choices label="How old are you?" options={AGES} value={age} onPick={one(setAge)} />, ready: age.length > 0 }),
    young: { id: "young", at: "middle", pose: "hello", last: true, say: `**${AGE_STOP.title}.**\n${AGE_STOP.line}`, cta: AGE_STOP.action },
    routine: q("routine", { say: "Now let's\nset up a routine." }),
    daily: q("daily", { say: "What's your daily goal?", body: <Choices label="What's your daily goal?" options={DAILY} value={daily} onPick={one(setDaily)} />, ready: daily.length > 0, cta: "I'm committed" }),
    projection: q("projection", { say: `That's ##${Number(daily[0] ?? 3) * 7} minutes##\nout loud in week one.`, body: <FirstWeek minutes={Number(daily[0] ?? 3)} /> }),
    remind: q("remind", { say: "I'll remind you,\nso it turns into a habit.", body: <RingPreview />, cta: "Remind me to practise" }),
    months: q("months", { say: "Here's what three\nmonths looks like.", body: <Months /> }),
    start: q("start", { say: "Where do you want to start?", body: <div style={{ paddingTop: 10 }}><Choices label="Where do you want to start?" big options={STARTS(level[0])} value={begin} onPick={one(setBegin)} /></div>, ready: begin.length > 0 }),
    ready: { id: "ready", at: "middle", pose: "mic", say: begin[0] === "level" ? "One question, one minute.\nLet's find your number." : "The first one's never perfect.\nThat's why I count from it.", cta: "Let's hear it" },
  };
  const here = walk[step];

  let screen: ReactNode;
  if (step === "splash") screen = <Splash />;
  else if (step === "landing") {
    screen = (
      <div className="flex flex-1 flex-col">
        <div className="flex flex-1 flex-col items-center justify-center">
          <Demos pose="hello" size="min(214px, 32cqh)" arrive />
          <h1 className="rise" aria-label="ethos" style={{ "--i": 6, marginTop: 8 } as CSSProperties}><Wordmark size={50} color="var(--demos)" /></h1>
          <p className="rise" style={{ "--i": 8, font: "400 18px/26px var(--font-lexend)", color: "var(--ink-2)", marginTop: 4, textAlign: "center", textWrap: "balance", padding: "0 24px" } as CSSProperties}>Speaking practice that counts your ums.</p>
        </div>
        <div className="shelf flex flex-col" style={{ gap: 8 }}>
          <Key onClick={on} disabled={going}>Get started</Key>
          <Key tone="plain" onClick={() => go("road")}>I already have an account</Key>
        </div>
      </div>
    );
  } else if (here) screen = <Walk step={here} beat={beat} onNext={step === "ready" ? on : next} onBack={back} />;
  else if (step === "record") screen = <Recorder key={take} take={take} held={popup === "leave"} covered={popup === "silent"} onDone={on} onLeave={(s) => { if (s < 1) return go("road"); setLeft(s); setPopup("leave"); }} />;
  else if (step === "scoring") screen = <Loading pose="listen" head="Counting" line={`Reading ${TAKES[take].words} words for ums, pauses and pace.`} />;
  else if (step === "score") screen = <Score onNext={on} />;
  else if (step === "read") screen = <Read take={take} onNext={on} />;
  else if (step === "habit") screen = (<><Bar /><Beat say={"Now let's make it a habit.\nOne a day does it."} pose="proud" /><Foot><Go onClick={on}>Continue</Go></Foot></>);
  else if (step === "streak") screen = <Streak onNext={on} />;
  else if (step === "save") {
    screen = (<><Bar /><Beat say={"Keep your numbers.\nMake a profile."} pose="clipboard" /><Foot><div className="flex flex-col" style={{ gap: 8 }}><Go onClick={on}>Create a profile</Go><Key tone="quiet" onClick={on}>Later</Key></div></Foot></>);
  } else if (step === "settings") screen = <Settings goal={daily[0] ?? "3"} onTab={go} />;
  else screen = <Road onStart={() => go("record")} onTab={go} fresh={walked.current} />;

  return (
    <div className="feel relative flex h-full flex-col overflow-hidden" data-dark={dark ? "" : undefined} data-going={going ? "" : undefined} data-step={step}>
      {screen}
      {popup === "leave" ? (
        <Sheet label="Leave this one?" onClose={() => setPopup(null)}>
          <div className="flex flex-col items-center" style={{ textAlign: "center" }}>
            <Demos pose="think" size="min(132px, 19cqh)" />
            <h2 style={{ font: "800 23px/30px var(--font-lexend)", letterSpacing: "-0.012em", marginTop: 14 }}>Leave this one?</h2>
            <p style={{ font: "400 17px/25px var(--font-lexend)", color: "var(--ink-2)", margin: "8px 12px 26px" }}>Your {clock(left)} stays on this phone until midnight, if you want it back.</p>
            <Key onClick={() => setPopup(null)}>Keep talking</Key>
            <div style={{ height: 8 }} />
            <Key tone="quiet" onClick={() => go("road")} style={{ "--on": "var(--bad-ink)" } as CSSProperties}>Leave</Key>
          </div>
        </Sheet>
      ) : null}
      {popup === "offline" ? <Panel tone="gold" title="Saved on this phone" action="Got it" ride={step === "road" || step === "settings"} onAction={() => setPopup(null)}>You&apos;re offline. It sends itself when you&apos;re back.</Panel> : null}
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
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** The way on: it comes up once the screen has settled, and when it is pressed it goes down for good. */
function Go({ after = 380, ready = true, onClick, children }: { after?: number; ready?: boolean; onClick: () => void; children: ReactNode }) {
  const [up, setUp] = useState(false);
  const [spent, setSpent] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const id = window.setTimeout(() => setUp(true), after);
    return () => window.clearTimeout(id);
  }, [ready, after]);
  return <Key disabled={!up || spent} onClick={() => { setSpent(true); onClick(); }}>{children}</Key>;
}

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

/** His face on a ground of his own colour: the ears stand up out of it, because a red panda is known by its ears. */
const FaceMark = ({ width }: { width: number }) => (
  <svg viewBox="40 6 320 280" width={width} height={width * 0.875} aria-hidden="true">
    <path d="M80 122C54 76 50 30 72 16c22-12 70 12 92 48zM320 122c26-46 30-92 8-106-22-12-70 12-92 48z" fill="#fbcfa2" />
    <path d="M94 108C80 76 76 48 88 41c14-6 40 13 54 37zM306 108c14-32 18-60 6-67-14-6-40 13-54 37z" fill="#6e2518" />
    <path d="M200 46C278 46 332 92 339 158C340 170 346 178 358 183C351 193 343 197 335 198C337 207 333 215 324 219C304 252 256 272 200 272C144 272 96 252 76 219C67 215 63 207 65 198C57 197 49 193 42 183C54 178 60 170 61 158C68 92 122 46 200 46Z" fill="var(--demos)" />
    <path d="M122 170C112 196 118 226 146 248L172 250C140 230 134 200 146 176ZM278 170C288 196 282 226 254 248L228 250C260 230 266 200 254 176Z" fill="#c64828" />
    <path d="M92 172c-22 12-26 50-2 70 22 16 48 20 56 12-24-22-32-54-24-78-8-10-22-10-30-4zM308 172c22 12 26 50 2 70-22 16-48 20-56 12 24-22 32-54 24-78 8-10 22-10 30-4zM200 176c34 0 62 22 62 52 0 28-28 42-62 42s-62-14-62-42c0-30 28-52 62-52z" fill="#fff3e3" />
    <ellipse cx="137" cy="108" rx="25" ry="12" fill="#fff3e3" transform="rotate(15 137 108)" /><ellipse cx="263" cy="108" rx="25" ry="12" fill="#fff3e3" transform="rotate(-15 263 108)" />
    <ellipse cx="146" cy="163" rx="28" ry="32" fill="#fff" /><ellipse cx="254" cy="163" rx="28" ry="32" fill="#fff" /><ellipse cx="146" cy="164" rx="20" ry="25" fill="#2a1310" /><ellipse cx="254" cy="164" rx="20" ry="25" fill="#2a1310" />
    <circle cx="139" cy="154" r="8" fill="#fff" /><circle cx="247" cy="154" r="8" fill="#fff" /><path d="M176 196q24-9 48 0q3 15-17 26q-7 4-14 0q-20-11-17-26z" fill="#2a1310" /><path d="M179 236q11 13 21 2q10 11 21-2" fill="none" stroke="#2a1310" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** The name, with its letters set by eye: "e" and "o" sit too close to what follows them at this weight. */
const Wordmark = ({ size, color }: { size: number; color: string }) => (
  <span aria-hidden="true" style={{ font: `800 ${size}px/1.08 var(--font-lexend)`, letterSpacing: "-0.035em", color }}><span style={{ letterSpacing: "0.005em" }}>e</span>th<span style={{ letterSpacing: "0.015em" }}>o</span>s</span>
);

function Splash() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center" role="img" aria-label="ethos" style={{ background: "var(--demos)" }}>
      <div style={{ marginTop: 12 }}><FaceMark width={272} /></div>
      <p style={{ position: "absolute", bottom: 84 }}><Wordmark size={46} color="#fff" /></p>
    </div>
  );
}

function Loading({ pose, head, line }: { pose: "listen"; head: string; line: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center" style={{ textAlign: "center", padding: "0 24px 40px" }} role="status">
      <Demos pose={pose} size="min(184px, 28cqh)" arrive />
      <p className="caps" style={{ color: "var(--ink-2)", fontSize: 17, marginTop: 26 }}>{head}<span className="dots" aria-hidden="true">...</span></p>
      <p style={{ font: "400 18px/28px var(--font-lexend)", color: "var(--ink-2)", maxWidth: 312, marginTop: 10, textWrap: "balance" }}>{line}</p>
    </div>
  );
}

/** The first reminder itself, word for word (lib/reminder-copy.ts, before there is a recording to quote), never a drawing of the phone's own question. */
function RingPreview() {
  return (
    <div style={{ paddingTop: 44 }} aria-hidden="true">
      <div className="flat ring-in flex items-center" style={{ gap: 13, padding: "13px 15px", borderRadius: 22 }}>
        <span style={{ display: "grid", placeItems: "center", width: 46, height: 46, borderRadius: 12, background: "var(--demos)", flex: "none", overflow: "hidden" }}><FaceMark width={40} /></span>
        <span className="min-w-0" style={{ flex: 1 }}>
          <span className="flex" style={{ font: "700 16px/21px var(--font-lexend)", justifyContent: "space-between" }}>6 pm, ears on<span style={{ font: "400 14px/21px var(--font-lexend)", color: "var(--ink-2)" }}>now</span></span>
          <span style={{ display: "block", font: "400 15px/21px var(--font-lexend)", color: "var(--ink-2)" }}>About a minute. Demos does the counting.</span>
        </span>
      </div>
      <p style={{ font: "400 16px/24px var(--font-lexend)", color: "var(--ink-2)", textAlign: "center", textWrap: "balance", marginTop: 20 }}>One a day, and only if you haven&apos;t practised yet.</p>
    </div>
  );
}

/** The sum, drawn: a bar a minute, a column a day. Pale, because none of it has happened yet. */
function FirstWeek({ minutes }: { minutes: number }) {
  return (
    <div className="flex" aria-hidden="true" style={{ padding: "40px 6px 0", alignItems: "flex-end" }}>
      {DAYS.map((d, i) => (
        <span key={d} className="flex flex-1 flex-col items-center" style={{ gap: 5 }}>
          {Array.from({ length: minutes }, (_, k) => <span key={k} className="land" style={{ width: 34, height: 14, borderRadius: 7, background: "var(--go-mute)", animationDelay: `${760 + (i * minutes + minutes - 1 - k) * (minutes > 1 ? 46 : 90)}ms` }} />)}
          <span style={{ font: "700 14px/18px var(--font-lexend)", color: "var(--ink-2)", marginTop: 6 }}>{d}</span>
        </span>
      ))}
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

const BARS = 24;
const Mic = () => <svg className="mic" viewBox="0 0 48 48" fill="none" stroke="#fff" strokeWidth="4.8" strokeLinecap="round" aria-hidden="true"><rect x="16.5" y="4" width="15" height="24" rx="7.5" fill="#fff" stroke="none" /><path d="M9.5 21.5a14.5 14.5 0 0 0 29 0M24 36.5V43M16.5 43.5h15" /></svg>;

/** `held`: the leave popup is up, so the take waits. `covered`: a verdict stands where Record does, so Record makes way for it. */
function Recorder({ take, held, covered, onDone, onLeave }: { take: Take; held: boolean; covered: boolean; onDone: () => void; onLeave: (seconds: number) => void }) {
  const { topic, goal } = TAKES[take];
  const [live, setLive] = useState(false);
  const [ms, setMs] = useState(0);
  /** how much is on the tape already, for a take that was held and goes on */
  const said = useRef(0);
  const him = useRef<DemosHandle>(null);
  const key = useRef<HTMLButtonElement>(null);
  const wave = useRef<HTMLDivElement>(null);
  /* A jump straight to the leave popup needs a take to leave. */
  useEffect(() => { if (held && !live) { said.current = 14_000; setMs(14_000); setLive(true); } }, [held, live]);
  useEffect(() => {
    if (!live || held) return;
    const t0 = performance.now() - said.current;
    let raf = 0;
    let last = 0;
    let lvl = 0;
    const heard: number[] = Array(BARS).fill(0);
    const tick = (t: number) => {
      const s = (t - t0) / 1000;
      // an acted voice: phrases with breaths between them
      const phrase = Math.sin(s * 1.35) > -0.45 ? 1 : 0;
      const target = phrase * (0.45 + 0.35 * Math.sin(s * 11.3) + 0.28 * Math.sin(s * 23.7 + 1));
      lvl += (Math.max(0, target) - lvl) * 0.34;
      said.current = t - t0;
      him.current?.level(lvl);
      key.current?.style.setProperty("--level", lvl.toFixed(3));
      if (t - last > 80) {
        last = t;
        heard.shift();
        heard.push(lvl);
        const bars = wave.current?.children;
        if (bars) for (let i = 0; i < bars.length; i++) (bars[i] as HTMLElement).style.height = `max(6px, ${(heard[i] * 100).toFixed(0)}%)`;
        setMs(t - t0);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [live, held]);
  const s = Math.floor(ms / 1000);
  /* Silence and stillness from here to the end of the take, then Stop is felt once the mic is shut. */
  const start = () => { silenceAll(); said.current = 0; setLive(true); };
  const reset = () => { setLive(false); setMs(0); said.current = 0; };
  const stop = () => {
    /* Under a second and a half nobody has said anything: a double tap, so it goes back to ready (the recorder's own rule). */
    if (said.current < 1500) return reset();
    setLive(false);
    haptic("recordStop");
    onDone();
  };
  const away = covered ? { opacity: 0 } : undefined;
  return (
    <>
      <Bar onClose={() => onLeave(live ? s : 0)} fill={live ? Math.max(0.05, ms / 1000 / goal) : 0.05} />
      <div className="flex flex-1 flex-col" data-live={live ? "" : undefined} style={{ padding: "8px 16px 0" }}>
        <h1 className="topic">{topic}</h1>
        <div className="flex items-center" style={{ gap: 16, marginTop: "min(14px, 1.6cqh)" }}>
          <Demos ref={him} pose="listen" size="min(112px, 15.5cqh)" />
          <Bubble key={live ? "live" : "idle"} mute={live} say={live ? "I'm all ears." : "Pause where\nthe **um** would go."} />
        </div>
        <div className="flex flex-1 items-center justify-center" style={{ minHeight: 28, overflow: "hidden" }}>
          <div key={live ? "live" : "idle"} ref={wave} className="flex items-center justify-center" style={{ gap: "min(8px, 1.9cqw)", height: "min(84px, 100%)", opacity: live ? 1 : 0.32 }} aria-hidden="true">
            {Array.from({ length: BARS }, (_, i) => <span key={i} style={{ width: 6, height: 6, borderRadius: 3, background: "var(--go)" }} />)}
          </div>
        </div>
        <p className={live ? "figures-fixed" : undefined} style={{ textAlign: "center", height: 38, marginBottom: "min(16px, 1.7cqh)", ...(live ? { font: "800 32px/38px var(--font-digits, sans-serif), var(--font-lexend)", color: "var(--ink)" } : { font: "600 17px/38px var(--font-lexend)", color: "var(--ink-2)" }), ...away }} role={live ? "timer" : undefined}>{live ? clock(s) : "Tap to speak"}</p>
        <button ref={key} type="button" className="rec" data-on={live ? "" : undefined} aria-label={live ? "Stop" : "Record"} style={away} onClick={live ? stop : start}><span className="halo" /><Mic /><span className="square" /></button>
        <div style={{ padding: "min(18px, 2cqh) 0 calc(6px + max(env(safe-area-inset-bottom), var(--foot, 0px)))" }}><Key key={live ? "over" : "not-now"} tone="quiet" style={{ "--on": "var(--ink-2)" } as CSSProperties} onClick={live ? reset : () => onLeave(0)}>{live ? "Start over" : "Can't talk now"}</Key></div>
      </div>
    </>
  );
}

/** ms: three stars, what they add up to, three numbers, the way on. A quarter second of rest after each, and a tap skips to the end. */
const SCORE_AT = [640, 960, 1280, 1700, 1960, 2400, 2840, 3240];
const Rays = () => <span className="burst" aria-hidden="true"><svg viewBox="0 0 100 100">{[0, 60, 120, 180, 240, 300].map((a) => <path key={a} d="M50 6v9" stroke="currentColor" strokeWidth="6" strokeLinecap="round" transform={`rotate(${a + 30} 50 50)`} />)}</svg></span>;

function Score({ onNext }: { onNext: () => void }) {
  const n = useBeats(SCORE_AT, (i) => {
    if (i < 3) { playSound((["star-1", "star-2", "star-3"] as const)[i]); haptic("starLand", { step: i }); }
    else if (i === 3) { playSound("three"); haptic("threeStars"); }
    else if (i < 7) { playSound("tick", { step: (i - 4) * 2 }); haptic("detent"); }
  });
  const stats = [
    { tab: "Ethos", n: 612, h: "go", ink: "var(--go-ink)" }, { tab: "Fillers", n: 3, h: "pink", ink: "var(--pink-ink)", pic: art.um }, { tab: "Words a minute", n: 148, h: "leaf", ink: "var(--good-ink)", pic: art.rush },
  ];
  /* one line that says what each star was for as it lands, and once the number is in, what to do about it */
  const line = n < 5 ? STAR_GOALS[Math.min(n, 3) - 1] : "Beat it tomorrow.";
  return (
    <>
      <div className="score flex flex-1 flex-col items-center justify-center" style={{ paddingTop: TOP, minHeight: 0 }}>
        <div className="arch" role="img" aria-label={`3 of 3 stars: ${STAR_GOALS.join(", ")}`}>
          {STAR_GOALS.map((g, i) => <span key={g}>{art.slot}{n > i ? <span className="lit"><Rays />{art.star}</span> : null}</span>)}
        </div>
        <Demos pose="celebrate" size="var(--him)" arrive />
        <h1 className="rise" style={{ "--i": 3, font: "800 31px/38px var(--font-lexend)", letterSpacing: "-0.018em", color: "var(--cheer)", marginTop: "min(14px, 1.6cqh)" } as CSSProperties}>First one done!</h1>
        <p style={{ font: `${n < 5 ? 700 : 400} 18px/26px var(--font-lexend)`, color: n < 5 ? "var(--gold-ink)" : "var(--ink-2)", marginTop: 4, visibility: n ? undefined : "hidden" }}>{line ?? STAR_GOALS[0]}</p>
        <div className="flex" style={{ gap: 10, width: "100%", flexWrap: "wrap", padding: "min(20px, 2.2cqh) 16px 0" }}>
          {stats.map((x, i) => (
            <div key={`${x.tab}${n > i + 4}`} className={`stat ${n > i + 4 ? "land" : ""}`} data-big={i ? undefined : ""} data-wait={n > i + 4 ? undefined : ""} style={{ ...hue(x.h), "--hue-ink": x.ink } as CSSProperties}><em>{x.tab}</em><b>{x.pic ? <span aria-hidden="true">{x.pic}</span> : null}<Reel to={x.n} />{i ? null : <small>out of 1000</small>}</b></div>
          ))}
        </div>
      </div>
      <Foot><div className="flex flex-col" style={{ gap: 8 }}><Go after={0} ready={n >= SCORE_AT.length} onClick={onNext}>Continue</Go><Key tone="quiet">Every number</Key></div></Foot>
    </>
  );
}

function Read({ take, onNext }: { take: Take; onNext: () => void }) {
  return (
    <>
      <Bar fill={0.96} />
      <div className="flex flex-1 flex-col overflow-y-auto" style={{ padding: "4px 16px 18px", minHeight: 0 }}>
        <div style={{ paddingTop: "min(14px, 1.6cqh)" }}><Ask say="**3 ums**, and the first one was your first word." /></div>
        <div className="flat rise" style={{ marginTop: 16, padding: 16, "--i": 5 } as CSSProperties}>
          <div className="flex items-center" style={{ gap: 14 }}>
            <Key size="sq" aria-label="Play from 0:01"><svg width="18" height="20" viewBox="0 0 18 20" aria-hidden="true"><path d="M2 2.6v14.8a1.4 1.4 0 0 0 2.1 1.2l12.3-7.4a1.4 1.4 0 0 0 0-2.4L4.1 1.4A1.4 1.4 0 0 0 2 2.6z" fill="currentColor" /></svg></Key>
            <span style={{ font: "700 17px/22px var(--font-lexend)" }}>Hear them<span style={{ display: "block", font: "400 15px/20px var(--font-lexend)", color: "var(--ink-2)" }}>0:01, 0:04 and 0:22</span></span>
          </div>
          <p style={{ font: "400 18px/31px var(--font-lexend)", marginTop: 14 }}>{TAKES[take].heard}</p>
        </div>
        <div className="rise" style={{ marginTop: 20, padding: "0 4px", "--i": 9 } as CSSProperties}>
          <p className="caps" style={{ color: "var(--go-ink)" }}>Tomorrow</p>
          <p style={{ font: "700 20px/28px var(--font-lexend)", letterSpacing: "-0.008em", marginTop: 4 }}>Start with silence. One breath, then your first word.</p>
        </div>
      </div>
      <Foot><Go onClick={onNext}>Continue</Go></Foot>
    </>
  );
}

const DAYS = ["We", "Th", "Fr", "Sa", "Su", "Mo", "Tu"];
/** The flame lands this long after the screen does; the streak's sound and haptic hit at the same instant (their land is 386 ms in). */
const STRIKE = 1115;
const STREAK_AT = [760, STRIKE, STRIKE + 480, STRIKE + 900, STRIKE + 1250];
function Streak({ onNext }: { onNext: () => void }) {
  const n = useBeats(STREAK_AT, (i) => { if (i === 3) { playSound("tick", { step: 4 }); haptic("detent"); } });
  useEffect(() => {
    if (still()) { playSound("streak"); haptic("streakDay"); return; }
    const id = window.setTimeout(() => { playSound("streak"); haptic("streakDay"); }, STRIKE - 386);
    return () => window.clearTimeout(id);
  }, []);
  const lit = n > 1;
  return (
    <>
      <div className="flex flex-1 flex-col items-center justify-center" style={{ paddingTop: 30 }}>
        <div className="fire" data-lit={n > 0 ? "" : undefined} data-struck={lit ? "" : undefined} data-still={n > 3 ? "" : undefined}>
          {lit ? <span className="ringed" aria-hidden="true" /> : null}
          <svg className="f" viewBox="0 0 96 96" aria-hidden="true"><clipPath id="flame-cut"><path d={FLAME} /></clipPath><path d={FLAME} fill="color-mix(in oklab, currentColor 80%, #5a1e00)" /><g clipPath="url(#flame-cut)"><path d={FLAME} fill="currentColor" transform="translate(-6.5 -2)" /><path className="glint" d="M20 30c-2.6 7-3.2 14-1.8 21" fill="none" stroke="rgb(255 255 255 / .5)" strokeWidth="4.2" strokeLinecap="round" /></g></svg>
          <svg key={lit ? "1" : "0"} className="n" viewBox="0 0 190 212" width="100%" height="100%" aria-hidden="true">{lit ? <g fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M76 128 100 110V190" stroke="var(--rim)" strokeWidth="50" /><path d="M76 128 100 110V190" stroke="currentColor" strokeWidth="24" /></g> : <text x="95" y="196" textAnchor="middle" fill="currentColor" stroke="var(--rim)" strokeWidth="30" strokeLinejoin="round" paintOrder="stroke" style={{ font: "900 124px var(--font-lexend)" }}>0</text>}</svg>
        </div>
        <h1 style={{ font: "800 32px/40px var(--font-lexend)", letterSpacing: "-0.018em", color: lit ? "var(--cheer)" : "var(--ink-3)", marginTop: 6 }}><span className="sr-only">1 </span>day streak</h1>
        <div className={`flat ${n > 2 ? "rise" : ""}`} style={{ width: "calc(100% - 32px)", marginTop: 26, overflow: "hidden", visibility: n > 2 ? undefined : "hidden" }}>
          <div className="flex" style={{ padding: "16px 14px 14px" }}>
            {DAYS.map((d, i) => {
              const on = !i && n > 3;
              return (
                <span key={d} className="flex flex-1 flex-col items-center" style={{ gap: 7, font: "700 14px/18px var(--font-lexend)", color: on ? "var(--fire-ink)" : "var(--ink-2)" }}>
                  {d}
                  <span key={on ? "on" : "off"} className={on ? "land" : undefined} style={{ display: "grid", placeItems: "center", width: 30, height: 30, borderRadius: "50%", background: on ? "var(--fire)" : "var(--off)" }}>{on ? <svg width="16" height="13" viewBox="0 0 15 12" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M2 6.4 5.6 10 13 2" /></svg> : null}</span>
                </span>
              );
            })}
          </div>
          <hr className="rule" />
          <p style={{ font: "400 17px/25px var(--font-lexend)", textAlign: "center", padding: "14px 18px 16px" }}>A flame has to start somewhere.</p>
        </div>
      </div>
      <Foot><Go after={0} ready={n >= STREAK_AT.length} onClick={onNext}>Continue</Go></Foot>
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
    <svg className="ring" viewBox="0 0 98 98" preserveAspectRatio="none" aria-hidden="true">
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
    [`Level ${level}`, <svg key="x" viewBox="0 0 24 24" width="25" height="25"><path d="M14.6 1.8 4.7 12.4c-.7.8-.2 2 .9 2h4.6l-1.7 6.7c-.3 1.2 1.1 2 2 1.1l9.9-10.7c.7-.8.2-2-.9-2h-4.6l1.7-6.6c.3-1.2-1.1-2-2-1.1z" fill="var(--violet)" /></svg>, String(level), "var(--violet-ink)"],
    [`${left} scored recordings left today`, <span key="m" style={{ width: 25, height: 25 }}>{art.mic}</span>, String(left), "var(--bad-ink)"],
  ];
  return (
    <div className="flex items-center" style={{ padding: `${TOP} 16px 10px`, justifyContent: "space-between" }}>
      {items.map(([name, i, n, color]) => <button type="button" key={name} data-press="" className="ico" aria-label={name} style={{ display: "flex", alignItems: "center", gap: 7, width: "auto", margin: 0, padding: "0 8px", font: "800 18px/20px var(--font-lexend)", color }}>{i}{n}</button>)}
    </div>
  );
}

const BossGlyph = () => <svg width="37" height="37" viewBox="0 0 48 48" style={{ position: "relative" }} aria-hidden="true"><path d="M4 41 18.5 17c1-1.6 3.3-1.6 4.3 0l5 8 2.6-4c1-1.5 3.2-1.5 4.2 0L45 41z" fill="currentColor" /><path d="M20.6 17V5l10 4.5-10 4.5" fill="none" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" /></svg>;

const Tick = () => <svg width="31" height="25" viewBox="0 0 15 12" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ position: "relative" }} aria-hidden="true"><path d="M2 6.4 5.6 10 13 2" /></svg>;

/** What a stop is, and the one thing to do about it. */
function Card({ title, line, action, cost, at, float, back, onStart }: { title: string; line: string; action: string; cost?: string; at: string; float?: boolean; back?: boolean; onStart: () => void }) {
  return (
    <div className="pop" data-float={float ? "" : undefined} data-back={back ? "" : undefined} style={{ "--at": at, marginTop: float ? undefined : 21 } as CSSProperties}>
      <p style={{ font: "800 21px/27px var(--font-lexend)", letterSpacing: "-0.012em", textWrap: "balance" }}>{title}</p>
      <p style={{ font: "400 16px/23px var(--font-lexend)", margin: "5px 0 15px" }}>{line}</p>
      <Key tone="card" onClick={onStart}>{action}{cost ? <span className="cost">{cost}</span> : null}</Key>
    </div>
  );
}

function Road({ onStart, onTab, fresh = false }: { onStart: () => void; onTab: (s: Step) => void; fresh?: boolean }) {
  // On day one the first lesson has one practice in it: the one just done.
  const units = fresh ? UNITS.map((u) => ({ ...u, stops: u.stops.map((s, i) => ({ ...s, done: u.n === 1 && i === 0 ? 1 : 0 })) })) : UNITS;
  const now = units.flatMap((u) => u.stops).find((s) => s.done < 3 && s.id !== "boss")?.id;
  /** Another stop, looked at. Today's own card is part of the road and is never closed, so nothing here ever moves. */
  const [open, setOpen] = useState<string | null>(null);
  const road = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = road.current;
    const card = box?.querySelector<HTMLElement>(open ? ".pop[data-float]" : ".pop");
    if (!box || !card) return;
    /* Its laid-out size: it may still be growing in. */
    const foot = (card.offsetParent as HTMLElement).getBoundingClientRect().top + card.offsetTop + card.offsetHeight;
    const seen = box.getBoundingClientRect();
    const under = foot + 16 - seen.bottom;
    /* Never so far that what it belongs to goes under the unit's banner. */
    const room = (card.parentElement as HTMLElement).getBoundingClientRect().top - (open ? 0 : 34) - (seen.top + (box.querySelector<HTMLElement>(".banner")?.offsetHeight ?? 0) + 12);
    const by = Math.min(under, Math.max(0, room));
    if (by > 0) box.scrollTo({ top: box.scrollTop + by, behavior: still() ? "auto" : "smooth" });
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!(e.target as Element).closest(".node,.pop[data-float]")) setOpen(null); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(null); };
    document.addEventListener("click", away);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("click", away); document.removeEventListener("keydown", key); };
  }, [open]);
  return (
    <>
      <Stats streak={fresh ? 1 : 6} level={fresh ? 1 : 7} left={fresh ? 2 : 3} />
      <div ref={road} className="flex-1 overflow-y-auto" style={{ padding: "0 16px 40px" }} data-road="">
        {units.map((u, ui) => (
          <section key={u.n} style={{ ...hue(u.hue), position: "relative", zIndex: u.stops.some((s) => s.id === open) ? 1 : 0 }}>
            <button type="button" className="banner" data-press="" style={{ position: "sticky", top: 0, zIndex: 7, marginTop: ui ? 34 : 0 }}>
              <span style={{ flex: 1, padding: "13px 16px 14px" }}>
                <span className="caps" style={{ display: "block" }}>Unit {u.n}, {u.name}</span>
                <span style={{ display: "block", font: "700 19px/25px var(--font-lexend)", letterSpacing: "-0.008em", marginTop: 3 }}>{u.line}</span>
              </span>
              <span className="sr-only">How to do it</span>
              <span className="book" aria-hidden="true"><svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6zM6 3v18M3.5 7.5H7M3.5 12H7M3.5 16.5H7M11 8.5h5M11 13h5" /></svg></span>
            </button>
            <div className="flex flex-col items-center" style={{ paddingTop: 34, gap: 22 }}>
              {u.stops.map((s, i) => {
                const x = DRIFT[(i + ui * 3) % DRIFT.length];
                const here = s.id === now;
                const boss = s.id === "boss";
                const shown = open === s.id;
                const state = here ? "now" : s.done === 3 ? "done" : "open";
                const at = `calc(50% + ${x}px)`;
                return (
                  <div key={s.id} className="relative" style={{ width: "100%", zIndex: shown ? 5 : undefined }}>
                    {/* he stands where you are, on whichever side the road leaves free */}
                    {here ? <div style={{ position: "absolute", top: -34, [x > 0 ? "left" : "right"]: 14 }}><Demos pose={fresh ? "proud" : "neutral"} size={104} /></div> : null}
                    <div className="relative" style={{ width: 70, margin: "0 auto", transform: `translateX(${x}px)`, padding: here ? "10px 0" : 0 }}>
                      {here ? <div style={{ position: "absolute", left: 0, right: 0, top: 10, height: 57 }}><Ring done={s.done} of={3} color="var(--hue)" /></div> : null}
                      {here
                        ? <button type="button" className="node" data-state="now" aria-label={`Start today's practice: ${s.title}, ${s.done + 1} of 3`} onClick={onStart}><span style={GLYPH(s.id)} /></button>
                        : <button type="button" className="node" data-state={state} aria-expanded={shown} aria-label={`${s.title}, ${boss ? "once a week" : `${s.done} of 3 done`}`} onClick={() => setOpen(shown ? null : s.id)}>{state === "done" ? <><span className="shine" /><Tick /></> : boss ? <BossGlyph /> : <span style={GLYPH(s.id)} />}</button>}
                    </div>
                    {here ? <Card at={at} back={open !== null} title={TAKES.level.topic} line={`${s.title}, practice ${s.done + 1} of 3`} action="Start" cost="1 min" onStart={onStart} /> : null}
                    {shown ? <Card at={at} float title={s.title} line={s.line} action={s.done === 3 ? "Do it again" : boss ? "Take it on" : "Start here instead"} onStart={onStart} /> : null}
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
  const tabs: [string, ReactNode, Step][] = [["Road", art.road, "road"], ["Games", art.games, "road"], ["Log", art.tapes, "road"], ["You", <Face key="y" size={33} />, "settings"]];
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

/** Rows that take you somewhere are flat, straight on the ground, with no box round them. A switch does something, so it has a lip. */
const GROUPS: { name: string; rows: { name: string; value?: string; flip?: boolean }[] }[] = [
  { name: "Practice", rows: [{ name: "Daily goal" }, { name: "Daily reminder", flip: true }, { name: "Focus", value: "Fillers" }] },
  { name: "Feel", rows: [{ name: "Sound", flip: true }, { name: "Haptics", flip: true }, { name: "Appearance", value: "System" }] },
  { name: "Account", rows: [{ name: "Profile" }, { name: "Plan", value: "Free" }, { name: "Privacy and data" }] },
];
function Settings({ goal, onTab }: { goal: string; onTab: (s: Step) => void }) {
  const [on, setOn] = useState<Record<string, boolean>>({ Sound: true, Haptics: true, "Daily reminder": true });
  return (
    <>
      <div className="flex-1 overflow-y-auto" style={{ padding: `${TOP} 16px 32px` }}>
        <h1 style={{ font: "800 30px/38px var(--font-lexend)", letterSpacing: "-0.018em", padding: "12px 0 6px" }}>Settings</h1>
        {GROUPS.map((g, gi) => (
          <section key={g.name}>
            {gi ? <hr className="rule" style={{ margin: "8px 0 0" }} /> : null}
            <h2 className="caps" style={{ color: "var(--ink-2)", padding: "20px 0 4px" }}>{g.name}</h2>
            {g.rows.map((r) => (r.name === "Daily goal" ? { ...r, value: `${goal} min` } : r)).map((r) => (
              <button key={r.name} type="button" data-press="row" className="go-row" role={r.flip ? "switch" : undefined} aria-checked={r.flip ? on[r.name] : undefined} onClick={r.flip ? () => setOn((o) => ({ ...o, [r.name]: !o[r.name] })) : undefined}>
                <span>{r.name}</span>
                {r.flip ? <span className="switch" data-on={on[r.name] ? "" : undefined} style={{ marginLeft: "auto" }} /> : <>{r.value ? <span className="aside">{r.value}</span> : null}<svg width="10" height="17" viewBox="0 0 11 18" fill="none" stroke="var(--ink-3)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={r.value ? undefined : { marginLeft: "auto" }} aria-hidden="true"><path d="m2 2 7 7-7 7" /></svg></>}
              </button>
            ))}
          </section>
        ))}
        <div style={{ height: 22 }} />
        <Key tone="plain">Sign out</Key>
      </div>
      <Tabs at="you" onTab={onTab} />
    </>
  );
}

export const FEEL_STEPS = [...ORDER, "settings"] as const;
export type FeelStep = (typeof FEEL_STEPS)[number];
