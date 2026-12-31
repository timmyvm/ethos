"use client";

/**
 * The first run: a hello, six questions that answer back, and "Start recording". Its
 * order, its words and what each answer does are data (lib/welcome-steps.ts,
 * content/portfolio.ts); the stage it plays on is components/press/Walk.tsx. This
 * file is what a person says, kept as they say it.
 *
 *  - The server draws the landing, so it is on a phone before any of this is
 *    (app/welcome/Landing.tsx). A walk that goes on from where it was left never
 *    sees it (lib/walk-boot.ts).
 *  - Every answer is on this phone the moment it is given (lib/answers.ts,
 *    lib/daily-goal.ts), so closing the app loses nothing, and goes to the
 *    account as soon as there is one (lib/answers-sync.ts).
 *  - The age is asked before anything is recorded, and has no way past it.
 *    Under 16 ends it here, on this phone, and nothing they had said is kept
 *    (lib/age-gate.ts).
 *  - Each screen is a step in the phone's own history: its back goes one
 *    question back, never out of the door.
 *  - The yes to the two services that score them is asked as they press on to talk, and not
 *    between Stop and their score (lib/ai-consent.ts). Either answer goes on: after a no the
 *    recording waits on this phone, and it is asked once more when there is one to send.
 *  - Then it goes straight to the recorder, and that is one move: the dots on the
 *    topic they picked roll into the recorder's line, he walks over to stand on it, and
 *    the key draws in to the one they talk with (components/press/carry.ts). The account
 *    comes after they have heard themselves, and the last page before that says so
 *    (lib/account-gate.ts, components/account/PutYourName.tsx).
 */

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Sentences } from "@/components/auth/Sentences";
import { art } from "@/components/press/art";
import { arriveStep, crossTo, leaveAt, leaveFoot } from "@/components/press/carry";
import { Choices, type Option } from "@/components/press/Choices";
import { Flow } from "@/components/press/Flow";
import { Walk, type WalkStep } from "@/components/press/Walk";
import { AGE_BANDS, AGE_REPLY, FLOOR_REPLY, GOALS, LEVELS, PAINS, PAINS_FULL, UNSURE } from "@/content/portfolio";
import { readGuest, walkedAlready } from "@/lib/account-gate";
import { AGE_FLOOR, markUnderAge, readUnderAge } from "@/lib/age-gate";
import { EMPTY_ANSWERS, MAX_PAINS, forgetWalk, isAgeBand, isGoal, isLevel, isPain, readOnboarding, writeOnboarding, type Answers, type StartId } from "@/lib/answers";
import { setAudioSession } from "@/lib/audio-session";
import { DAILY_DEFAULT, chosenDaily, forgetDaily, saveDaily, type Daily } from "@/lib/daily-goal";
import { inAppBrowser } from "@/lib/in-app";
import { closeIntroSound, playPick, unlockIntroSound } from "@/lib/intro-sound";
import { isNativeApp } from "@/lib/native";
import { landingDue, markWelcomed, storedAccount } from "@/lib/onboarding";
import { readPrefs, writePrefs } from "@/lib/prefs";
import { dropWalkFromAddress, takeWalkElsewhere, walkForElsewhere } from "@/lib/walk-carry";
import { ASKS, FREE_ONE, KNOCK_HOUR, PICKED, QUICK, aDay, backward, barAt, firstRecordingHref, firstSkill, hisPick, inThreeMonths, knock, onward, openAt, startsFor, stepNo, type WalkId } from "@/lib/welcome-steps";
import { KNOCK_WAIT_MS, canKnock, sayYes } from "@/lib/welcome-knock";
import { Knock } from "./Knock";
import { Landing } from "./Landing";
import { Minutes } from "./Minutes";
import { Posters } from "./Posters";

/** Only for a phone that has said it is under 16. */
const Shut = dynamic(() => import("@/components/auth/Shut").then((m) => m.Shut), { ssr: false });
/** And only on the last page: the sheet that asks for the yes (lib/ai-consent.ts). */
const loadGate = () => import("@/components/AiConsentGate");
const Nothing = () => null;
/* it may never come: the signal can go between two questions, and the page of the questions is not to go with it. Then it is asked on the recorder, before anything is sent. */
const AiConsentGate = dynamic(() => loadGate().then((m) => m.AiConsentGate, () => Nothing), { ssr: false });

/* ------------------------------------------------------------- the pictures beside the words */

const GOAL_ART = { sharper: art.page, present: art.stage, feet: art.feet, anyone: art.people };
const LEVEL_ART = { never: art.voice([6, 6, 6, 6, 6]), some: art.voice([6, 18, 10, 6, 6]), often: art.voice([14, 30, 40, 24, 12]) };
const PAIN_ART = { fillers: art.um, rushing: art.rush, trailing: art.trail, freezing: art.freeze, flat: art.twice, rambling: art.ramble };
/** The bands first, and then, with a space before it, the one that is not one of them: nobody's thumb lands on it by itself, and nothing says which of the five gets in. */
const AGES: readonly Option[] = [...AGE_BANDS.map(({ id, label }) => ({ id, label })), { ...AGE_FLOOR, apart: true }];
/** What the key says to an age is the age. */
const mine = (label: string) => `I’m ${label.replace(/^U/, "u")}`;
/** The recorder is on its way, and how that is going: for the first moment the key is only down, then it has its dots, then he says so. */
const OPENING = { going: null, coming: null, slow: "Slow signal.\nGive it a second.", stuck: "Still not open.\nCheck your signal?", offline: "You’re offline.\nConnect, and I’m ready." } as const;

/* ----------------------------------------------------------- the phone's own history */

interface Here { id: WalkId; /** how many of the walk's own screens are behind this one */ depth: number }
const hereIn = (state: unknown): Here | null => (state as { walk?: Here } | null)?.walk ?? null;
/** What is already in the entry is kept: the router reads its own part of it when somebody comes back. */
function note(id: WalkId, how: "push" | "replace") {
  try {
    const depth = (hereIn(window.history.state)?.depth ?? 0) + (how === "push" ? 1 : 0);
    const to = id === "landing" ? `${window.location.pathname}${window.location.search}` : `#${id}`;
    window.history[how === "push" ? "pushState" : "replaceState"]({ ...window.history.state, walk: { id, depth } }, "", to);
  } catch {
    /* A browser that keeps no history still walks. */
  }
}

/** The words go first, and the key stays down while the next thing arrives. */
const LEAVE_MS = 190;
/** How long "Start recording" waits to be told whether there is something to ask first. */
const ASKS_IN_MS = 1200;
/** The landing does not carry the accounts, which are most of this. */
const yesToThem = () => import("@/lib/ai-consent");

export function FirstRun() {
  const router = useRouter();
  /** False in the server's frame and in hydration, which are both the landing. */
  const [awake, setAwake] = useState(false);
  const [{ id, way }, setAt] = useState<{ id: WalkId; /** nought: the phone's own back drew it already */ way: 1 | -1 | 0 }>({ id: "landing", way: 1 });
  const [going, setGoing] = useState(false);
  /** Nothing to draw: on their way to somewhere else. */
  const [away, setAway] = useState(false);
  const [account, setAccount] = useState(false);

  const [answers, setAnswers] = useState<Answers>(EMPTY_ANSWERS);
  const [unsure, setUnsure] = useState(false);
  const [daily, setDaily] = useState<Daily | null>(null);
  const [start, setStart] = useState<StartId | null>(null);
  /** "Under 16" is picked and not yet sent on; and then it has been. */
  const [young, setYoung] = useState(false);
  const [stopped, setStopped] = useState(false);
  /** Goes up once for every answer: he nods. */
  const [beat, setBeat] = useState(0);

  /** false until this phone has said, and null once it has said no */
  const [knockable, setKnockable] = useState<boolean | null>(false);
  const [asking, setAsking] = useState(false);
  /** What this phone is: which word for it, whether Ethos is its own app here, and whose browser it is. */
  const [phone, setPhone] = useState<{ word: "phone" | "browser"; app: boolean; inside: string | null; micOpen: boolean }>({ word: "phone", app: false, inside: null, micOpen: false });
  const [now] = useState(() => new Date());
  /** What he asks about the reminder, and the message as it will arrive, from the hours this phone keeps quiet. */
  const [reminder, setReminder] = useState<ReturnType<typeof knock>>(null);

  /*
   * Before the first paint after hydration: the server drew the landing, and a
   * walk it is not for was kept from seeing it by the head script, so where they
   * are is decided before anything else is painted.
   */
  useLayoutEffect(() => {
    markWelcomed();
    const search = window.location.search;
    /* Answers that came with them out of another app's browser (lib/walk-carry.ts). */
    takeWalkElsewhere(search);
    dropWalkFromAddress(window);
    const kept = readOnboarding();
    const inside = storedAccount();
    const minutes = chosenDaily();
    setAccount(inside);
    setAnswers(kept.answers);
    setUnsure(kept.unsure);
    setStart(kept.start);
    setDaily(minutes);
    const stop = readUnderAge();
    setStopped(stop);
    let first: WalkId = "landing";
    if (walkedAlready({ young: stop, done: kept.done, account: inside, scored: readGuest({ signedIn: true }).scored })) {
      /* Nothing here for somebody who has done it and has a record: it is on Today. */
      setAway(true);
      router.replace("/");
    } else if (!landingDue({ done: kept.done, step: kept.step, young: stop })) {
      first = openAt({ step: kept.step, done: kept.done, answers: kept.answers, daily: minutes, start: kept.start }, isNativeApp());
      if (first === "landing") first = "hello";
    } else if (window.location.hash === "#hello") {
      /* "Get started", pressed before this was here to hear it, or on About. */
      first = "hello";
      leaveAt("host", document.querySelector(".landing .demos"));
    }
    if (!stop) {
      note(first, "replace");
      if (stepNo(first) !== kept.step) writeOnboarding({ step: stepNo(first) });
    }
    setAt({ id: first, way: 1 });
    setAwake(true);
    /* React has the screen now: the head script's marks step aside. */
    document.documentElement.removeAttribute("data-walk");
    document.documentElement.removeAttribute("data-walk-account");
  }, [router]);

  /* What this phone can do, asked early, so nothing is waited for when they get there. */
  useEffect(() => {
    let live = true;
    const app = isNativeApp();
    const hand = app || window.matchMedia("(pointer: coarse)").matches;
    setPhone((p) => ({ ...p, word: hand ? "phone" : "browser", app, inside: inAppBrowser(navigator.userAgent) }));
    const { quietFrom, quietTo } = readPrefs();
    const words = knock({ quietFrom, quietTo, now });
    setReminder(words);
    void canKnock().then((can) => { if (live) setKnockable((can && words !== null) || null); });
    navigator.permissions?.query({ name: "microphone" as PermissionName }).then((p) => { if (live && p.state === "granted") setPhone((was) => ({ ...was, micOpen: true })); }, () => {});
    return () => { live = false; };
  }, [now]);

  /*
   * His voice (#501, lib/intro-sound.ts). A phone plays nothing until a tap asks
   * for it, so every tap makes sure of it; and it is asked for as sound that
   * mixes with whatever else is playing and that an iPhone's silent switch
   * silences. Leaving hands both back, before anything records.
   */
  useEffect(() => {
    setAudioSession("ambient");
    const wake = () => void unlockIntroSound();
    /* never on the way down: the key goes down first, and components/SoundUnlock.tsx has made the sound behind it */
    const kinds = ["touchend", "click", "keydown"] as const;
    kinds.forEach((k) => window.addEventListener(k, wake, true));
    return () => {
      kinds.forEach((k) => window.removeEventListener(k, wake, true));
      setAudioSession("auto");
      closeIntroSound();
    };
  }, []);

  /* ------------------------------------------------------------------ moving */

  /** Going about it with a keyboard: the key they are about to lose hands its place to the next one. */
  const keyed = useRef(false);
  const go = useCallback((to: WalkId, how: "push" | "replace" = "push", dir: 1 | -1 = 1) => {
    keyed.current ||= !!document.activeElement?.matches(":focus-visible");
    writeOnboarding({ step: stepNo(to) });
    note(to, how);
    setAt({ id: to, way: dir });
  }, []);
  useEffect(() => {
    if (!keyed.current) return;
    const t = window.setTimeout(() => {
      keyed.current = false;
      const key = document.querySelector<HTMLElement>(".flow .shelf .key");
      /* On a question the key is down until there is an answer, so the answers have it first. */
      const answer = key?.getAttribute("aria-disabled") === "true" ? document.querySelector<HTMLElement>('.flow [role="radio"][aria-checked="true"]') ?? document.querySelector<HTMLElement>('.flow :is([role="radio"], [role="checkbox"])') : null;
      (answer ?? key)?.focus({ preventScroll: true });
    }, 280);
    return () => window.clearTimeout(t);
  }, [id]);

  /*
   * A yes to the reminder is the phone's question and then a word with the
   * server, and either can take as long as it likes. Nobody waits here for it:
   * they go on by themselves after a while, and it finishes behind them.
   */
  const yes = useRef({ waiting: false, timer: 0 });
  const letGo = useCallback(() => { window.clearTimeout(yes.current.timer); yes.current.waiting = false; setAsking(false); }, []);
  /* and with the screen gone, whichever way they went, nothing takes them on from where they are */
  useEffect(() => { if (id === "remind") return letGo; }, [id, letGo]);
  /* left on that screen, and come back to a phone that has settled it meanwhile */
  useEffect(() => { if (id === "remind" && knockable === null) go("start", "replace"); }, [id, knockable, go]);

  /* The phone's back, its swipe, and ours, which goes through it. */
  const ours = useRef(false);
  useEffect(() => {
    if (!awake || away || stopped) return;
    const onPop = (e: PopStateEvent) => {
      const mine = ours.current;
      ours.current = false;
      const was = hereIn(e.state)?.id ?? "landing";
      const to = was === "remind" && !knockable ? "daily" : was;
      writeOnboarding({ step: stepNo(to) });
      setGoing(false);
      setAt({ id: to, way: mine ? -1 : 0 });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [awake, away, stopped, knockable]);
  const back = () => {
    if ((hereIn(window.history.state)?.depth ?? 0) > 0) {
      ours.current = true;
      window.history.back();
    } else go(backward(id, !!knockable), "replace", -1);
  };

  const later = useRef(0);
  useEffect(() => () => window.clearTimeout(later.current), []);
  const leave = (then: () => void) => {
    keyed.current ||= !!document.activeElement?.matches(":focus-visible");
    setGoing(true);
    /* the second half of a double tap is the same leaving: a link hears it, grey or not */
    window.clearTimeout(later.current);
    later.current = window.setTimeout(then, LEAVE_MS);
  };
  /*
   * The recorder is another page. The key stays down with its dots while it opens, and on
   * a signal that takes its time he says so, and then the key comes up again: nobody is
   * left looking at one that does nothing. With no signal at all he does not send them to a
   * page the phone cannot get.
   */
  const [opening, setOpening] = useState<{ at: keyof typeof OPENING; tries: number } | null>(null);
  useEffect(() => {
    const then = opening && ({ going: ["coming", 400], coming: ["slow", 3100], slow: ["stuck", 7000], stuck: null, offline: null } as const)[opening.at];
    if (!then) return;
    const t = window.setTimeout(() => setOpening({ ...opening, at: then[0] }), then[1]);
    return () => window.clearTimeout(t);
  }, [opening]);

  /* Everything has been asked. What the level sets is set, and an account that is already here hears all of it. */
  const asked = awake && id === "start" && start !== null && !stopped && !away;
  useEffect(() => {
    if (!asked) return;
    writeOnboarding({ done: true });
    const level = LEVELS.find((l) => l.id === answers.level);
    if (level) writePrefs({ frameStep: level.frameStep });
    if (account) void import("@/lib/answers-sync").then((m) => m.syncOnboarding()).catch(() => {});
  }, [asked, answers.level, account]);
  /* Out of another app's browser and into their own, their answers come with them from the page that says how: all but the age, which is always asked. */
  useEffect(() => {
    if (awake && phone.inside && id === "start") try { window.history.replaceState(window.history.state, "", `?${walkForElsewhere()}#start`); } catch {}
  }, [awake, phone.inside, id, start]);
  const recorder = firstRecordingHref(answers, start) + (phone.inside && id === "start" ? `&${walkForElsewhere()}` : "");
  useEffect(() => { if (id === "start") router.prefetch(recorder); }, [id, recorder, router]);
  /*
   * The yes to the two services. Whether it is owed is found out as the page opens, so that the
   * sheet is there on the press; an answer that has not come by then is not waited for long, and
   * it is asked after they have talked, as it is of whoever says Not now.
   */
  const owed = useRef<Promise<boolean>>(Promise.resolve(false));
  useEffect(() => {
    /* with the sheet itself, because without it there is nobody to ask and the answer is no */
    if (id === "start" && !stopped) owed.current = Promise.all([yesToThem(), loadGate()]).then(async ([m]) => !(await m.aiConsentHere()) && m.aiConsentMissing()).catch(() => false);
  }, [id, stopped]);
  const beforeTheyTalk = async () => {
    const asks = await Promise.race([owed.current, new Promise<boolean>((done) => window.setTimeout(() => done(false), ASKS_IN_MS))]);
    if (!asks) return;
    const m = await yesToThem();
    await new Promise((next) => requestAnimationFrame(next));
    if (await m.askAiConsent("first")) {
      owed.current = Promise.resolve(false);
      /* Nobody has a session here yet, so that yes is only this device's, and once there is a guest only the guest's own counts (lib/ai-consent-server.ts). So the guest the recording will be is made now, and has it before there is anything to send. */
      void import("@/lib/supabase-browser").then((db) => db.ensureSession()).then(async (made) => { if (made && !(await m.aiConsentHere())) await m.agreeAiConsent(); }).catch(() => {});
    }
    /* the sheet is out of the way before the key goes anywhere */
    for (const from = performance.now(); document.querySelector("[data-ai-consent]") && performance.now() - from < 800;) await new Promise((next) => requestAnimationFrame(next));
  };
  /* here before it is pressed: with the signal gone by then, "I’m under 16" would have opened the page for things that break */
  useEffect(() => { if (id === "age") void import("@/components/auth/Shut").catch(() => {}); }, [id]);
  /* Whoever is signed in here when it stops: an account they have only just made goes too, and nothing they said is sent. */
  useEffect(() => { if (stopped) void import("@/lib/age-stop").then((m) => m.keepNothing()).catch(() => {}); }, [stopped]);

  const next = () => {
    if (id === "age" && young) {
      /* Said, so it counts: nothing of theirs stays, and nothing goes on from here. */
      markUnderAge();
      forgetWalk();
      forgetDaily();
      setAnswers(EMPTY_ANSWERS);
      try { window.history.replaceState(window.history.state, "", window.location.pathname); } catch {}
      return setStopped(true);
    }
    /* Somebody who had finished, and only owed an age, goes on to what they still owe. */
    if (id === "age" && readOnboarding().done) return go(openAt({ step: 0, done: true, answers, daily, start }));
    if (id === "start") {
      const tries = (opening?.tries ?? 0) + 1;
      if (navigator.onLine === false) return setOpening({ at: "offline", tries });
      return void beforeTheyTalk().then(() => {
        if (hereIn(window.history.state)?.id !== "start") return;
        setOpening({ at: "going", tries });
        /* the recorder is this screen gone on. On a computer, where this is wider than that, it is a page like any other */
        if (!window.matchMedia("(min-width: 900px)").matches) crossTo("/rep");
        router.push(recorder);
      });
    }
    /* one minute was chosen as the page opened, and going on from there is saying so */
    if (id === "daily" && !daily) { setDaily(DAILY_DEFAULT); saveDaily(DAILY_DEFAULT); }
    go(onward(id, !!knockable));
  };

  /* ----------------------------------------------------------------- answering */

  const click = () => { playPick(); setBeat((b) => b + 1); };
  const answer = (patch: Partial<Answers>) => {
    const all = { ...answers, ...patch };
    setAnswers(all);
    writeOnboarding({ answers: all });
    click();
  };
  const notice = (what: string) => {
    if (!isPain(what)) return;
    setUnsure(false);
    writeOnboarding({ unsure: false });
    answer({ pains: answers.pains.includes(what) ? answers.pains.filter((p) => p !== what) : [...answers.pains, what] });
  };
  /* An answer like the others, and there is nothing to press after it: what he says to it is over the next question. */
  const notSure = () => {
    setUnsure(true);
    writeOnboarding({ unsure: true });
    answer({ pains: [] });
    go(onward("pains", !!knockable));
  };
  const age = (band: string) => {
    /* No band stands beside it: under 16 is the answer. */
    setYoung(band === AGE_FLOOR.id);
    answer({ ageBand: isAgeBand(band) ? band : null });
  };

  /* Asked once, whatever they say: going back goes past it. */
  const knocked = () => { letGo(); setKnockable(null); go("start", "replace"); };
  const knockYes = () => {
    setAsking(true);
    const it = { waiting: true, timer: window.setTimeout(knocked, KNOCK_WAIT_MS) };
    yes.current = it;
    void sayYes(KNOCK_HOUR, () => !readUnderAge()).then((set) => {
      if (set) {
        /* what they have said by now, which may be more than when they pressed */
        const all: Answers = { ...readOnboarding().answers, time: "evening" };
        setAnswers(all);
        writeOnboarding({ answers: all });
      }
      if (it.waiting) knocked();
    });
  };

  /* ------------------------------------------------------------------ the screens */

  /* The last page is a line of his own, said standing on the key. But a page that opens on an answer already given has its key come up as the page settles, and a walk from one place to another keeps that back (components/press/Walk.tsx): there he is laid out where he was, and only drawn on the key. Which it is, is settled as the page is come to, and never under a finger. */
  const cameTo = useRef({ id, picked: false });
  if (cameTo.current.id !== id) cameTo.current = { id, picked: start !== null };

  /** a question: he leans on the answers, the line has got as far as they have, and the key says what it waits for */
  const q = (say: string, reply: string | null, replies: readonly string[], step: Partial<WalkStep>): WalkStep => ({ id, at: "corner", pose: "neutral", say, reply, replies, bar: barAt(id, reply !== null), ready: reply !== null, wants: "Pick one", whole: id !== "goal", ...step });
  const said = <T extends { id: string; reply: string }>(list: readonly T[], one: string | null | undefined) => list.find((o) => o.id === one)?.reply ?? null;
  const replies = (list: readonly { reply: string }[]) => list.map((o) => o.reply);
  const full = answers.pains.length >= MAX_PAINS;
  const screen = (): WalkStep => {
    switch (id) {
      case "landing":
      case "hello": return { id, at: "middle", pose: "hello", say: "Hi, I’m Demos.\nI’ll listen, then tell you what I heard.", note: QUICK };
      case "goal": return q(ASKS.goal, said(GOALS, answers.goal), replies(GOALS), {
        body: <Choices fill label={ASKS.goal} options={GOALS.map((g) => ({ id: g.id, label: g.label, art: GOAL_ART[g.id] }))} value={answers.goal ? [answers.goal] : []} onPick={(g) => isGoal(g) && answer({ goal: g })} />,
      });
      case "level": return q(ASKS.level, said(LEVELS, answers.level), replies(LEVELS), {
        body: <Choices fill label={ASKS.level} options={LEVELS.map((l) => ({ id: l.id, label: l.label, art: LEVEL_ART[l.id] }))} value={answers.level ? [answers.level] : []} onPick={(l) => isLevel(l) && answer({ level: l })} />,
      });
      case "pains": return q(ASKS.pains, full ? PAINS_FULL : said(PAINS, answers.pains[answers.pains.length - 1]), [...replies(PAINS), PAINS_FULL], {
        body: <Choices fill multi label={ASKS.pains} options={PAINS.map((p) => ({ id: p.id, label: p.label, art: PAIN_ART[p.id], off: full && !answers.pains.includes(p.id) }))} value={answers.pains} onPick={notice} />,
        wants: "Pick up to three", other: { label: UNSURE.label, onPress: notSure },
      });
      case "age": return q(ASKS.age, young ? FLOOR_REPLY : answers.ageBand ? AGE_REPLY : null, [AGE_REPLY, FLOOR_REPLY], {
        body: <Choices fill label={ASKS.age} options={[...AGES]} value={young ? [AGE_FLOOR.id] : answers.ageBand ? [answers.ageBand] : []} onPick={age} />,
        before: unsure && !answers.pains.length ? UNSURE.reply : null,
        cta: mine(young ? AGE_FLOOR.label : AGE_BANDS.find((b) => b.id === answers.ageBand)?.label ?? ""),
      });
      case "daily": return q(ASKS.daily, daily && inThreeMonths(daily, now).say, ([1, 2, 3] as const).map((n) => inThreeMonths(n, now).say), {
        body: <Minutes label={ASKS.daily} minutes={daily ?? DAILY_DEFAULT} skill={firstSkill(answers.pains)} now={now} onPick={(n) => { setDaily(n); saveDaily(n); click(); }} />,
        ready: true, wants: undefined, cta: aDay(daily ?? DAILY_DEFAULT),
      });
      /* In the app, and nothing of ours with a way out stands in front of the phone's own question (App Review 5.1.1(iv)): no arrow back, and no Not now. */
      case "remind": return { id, at: "middle", pose: "clock", bar: barAt(id), say: reminder?.say, whole: true, note: reminder ? <Knock line={reminder.line} title={reminder.title} body={reminder.body} /> : null, cta: "Remind me", busy: asking, last: true };
      case "start": return q(ASKS.start, (opening && OPENING[opening.at]) ?? (start && PICKED), [PICKED, OPENING.offline, OPENING.stuck], {
        body: (
          <Posters label={ASKS.start.replace("\n", " ")} starts={startsFor(answers.goal)} his={hisPick(answers.level)} picked={start} onPick={(s) => { setOpening(null); setStart(s); writeOnboarding({ start: s }); click(); }}>
            {/* inside another app's browser the way out of it is what they need first: the mic may never open there */}
            {phone.inside ? <p><b>Better in your own browser.</b> Open it from the •••&nbsp;menu, and your answers come too.</p> : null}
            {/* said before the first one and not after it: nobody likes a wall they were not told of */}
            {account ? null : <p className="posters-free"><Sentences>{FREE_ONE}</Sentences></p>}
            {/* who hears it, that it can be deleted and what they agree to are on the sheet that comes next (components/AiConsentGate.tsx): this is the page where somebody is most nervous, and it was six lines of it */}
            {phone.micOpen || phone.inside ? null : <p>Your {phone.word} will ask to use the mic.</p>}
          </Posters>
        ),
        ...(opening?.at === "stuck" || opening?.at === "offline" ? { cta: "Try again", up: opening.tries } : { cta: "Start recording", busy: opening?.at === "coming" || opening?.at === "slow" }),
        /* the last page before the microphone: he is back, on the key, with his headphones on and his eyes on them, as he is on the recorder it opens (app/look/front.css says how big, and where on it) */
        at: cameTo.current.picked ? "corner" : "middle", pose: "waiting",
      });
    }
  };

  /* its key is one object from the first press: it slides to where it is on every screen after the landing's */
  const stage = useRef<HTMLElement>(null);
  useLayoutEffect(() => { queueMicrotask(() => arriveStep(stage.current)); }, [id]);
  /* Where he says hello he stands in front of a booth, which has all the room between his words and the key: how far down his words come on this phone is measured, and the stylesheet does the rest (app/look/front.css `.hello-booth`). */
  useLayoutEffect(() => {
    const flow = stage.current, room = flow?.querySelector<HTMLElement>(".walk-stage");
    if (id !== "hello" || !flow || !room) return;
    /* his words now, and never those of the page that is on its way out: come back to, this one is drawn a moment after that one is let go of */
    const look = () => {
      const words = room.querySelector<HTMLElement>(".walk-scene:not([data-out]) > .walk-says");
      if (!words) return;
      flow.style.setProperty("--booth-from", `${room.offsetTop + words.offsetTop + words.offsetHeight}px`);
      flow.style.setProperty("--booth-to", `${room.offsetTop + room.offsetHeight}px`);
    };
    look();
    const sized = new ResizeObserver(look), drawn = new MutationObserver(look);
    sized.observe(room);
    drawn.observe(room, { childList: true });
    /* opened cold, before Lexend is in */
    void document.fonts?.ready.then(look);
    return () => { sized.disconnect(); drawn.disconnect(); };
  }, [id, awake, away, stopped]);
  if (!awake || (id === "landing" && !stopped && !away)) return <Landing going={going} account={account} been={awake && way !== 1} onStart={awake ? () => { leaveAt("host", document.querySelector(".landing .demos")); leaveFoot(document.querySelector<HTMLElement>(".landing")); leave(() => { setGoing(false); go("hello"); }); } : undefined} />;
  if (away) return <Flow>{null}</Flow>;
  if (stopped) return <Shut />;
  return (
    <>
      <Flow ref={stage} data-wide="" data-halves="" data-going={going ? "" : undefined} data-step={id}>
        <Walk step={screen()} beat={beat} way={way} halves onNext={id === "remind" ? knockYes : next} onBack={back} />
        {/* the booth he says hello in front of: it is there on that page and gone, without a jolt, on the next */}
        <span className="hello-booth booth" data-dark="" aria-hidden="true"><span className="booth-rings" /></span>
      </Flow>
      {id === "start" || id === "daily" ? <AiConsentGate place="first" /> : null}
    </>
  );
}
