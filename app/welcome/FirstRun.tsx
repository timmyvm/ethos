"use client";

/**
 * The first run: from the landing to "Let's hear it" (docs/duo/plan.md, section
 * 4). Its order, its words and what each answer does are data
 * (lib/welcome-steps.ts, content/portfolio.ts); the stage it plays on is
 * components/press/Walk.tsx. This file is what a person says, kept as they say
 * it.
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
 *  - Then it goes straight to the recorder, and that is one move: the line they
 *    have been filling lies down on the last screen, and is the minute they are
 *    about to speak, with him on it, where the recorder has them both
 *    (components/rep/Unsaid.tsx, components/press/carry.ts). The account comes after
 *    they have heard themselves (lib/account-gate.ts, components/account/PutYourName.tsx).
 */

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { art } from "@/components/press/art";
import { arriveStep, crossTo, leaveAt, leaveFoot } from "@/components/press/carry";
import { Choices, type Option } from "@/components/press/Choices";
import { Flow } from "@/components/press/Flow";
import { Walk, type WalkStep } from "@/components/press/Walk";
import { still } from "@/components/press/still";
import type { Stands, Unsaid } from "@/components/rep/Unsaid";
import { TermsLine } from "@/components/TermsLine";
import { AGE_BANDS, AGE_REPLY, GOALS, LEVELS, PAINS, PAINS_FULL, UNSURE } from "@/content/portfolio";
import { readGuest, walkedAlready } from "@/lib/account-gate";
import { AGE_FLOOR, AGE_STOP, markUnderAge, readUnderAge } from "@/lib/age-gate";
import { EMPTY_ANSWERS, MAX_PAINS, forgetWalk, isAgeBand, isGoal, isLevel, isPain, readOnboarding, writeOnboarding, type Answers, type StartId } from "@/lib/answers";
import { setAudioSession } from "@/lib/audio-session";
import { chosenDaily, cleanDaily, forgetDaily, saveDaily, type Daily } from "@/lib/daily-goal";
import { inAppBrowser } from "@/lib/in-app";
import { closeIntroSound, playPick, unlockIntroSound } from "@/lib/intro-sound";
import { isNativeApp } from "@/lib/native";
import { landingDue, markWelcomed, storedAccount } from "@/lib/onboarding";
import { readPrefs, writePrefs } from "@/lib/prefs";
import { dropWalkFromAddress, takeWalkElsewhere, walkForElsewhere } from "@/lib/walk-carry";
import { KNOCK_HOUR, QUICK, ASKS, TOPIC_COUNT, backward, barAt, countAt, firstRecordingHref, firstSkill, hisPick, inAWeek, knock, onward, openAt, startsFor, stepNo, type WalkId } from "@/lib/welcome-steps";
import { KNOCK_WAIT_MS, canKnock, knockWorker, sayNotNow, sayYes } from "@/lib/welcome-knock";
import { InMonths } from "./InMonths";
import { Landing } from "./Landing";
import { FirstWeek, Knock, Wheel } from "./pictures";

/* ------------------------------------------------------------- the pictures beside the words */

const GOAL_ART = { sharper: art.paw, present: art.stage, feet: art.feet, anyone: art.people };
const LEVEL_ART = { never: art.voice([6, 6, 6, 6, 6]), some: art.voice([6, 18, 10, 6, 6]), often: art.voice([14, 30, 40, 24, 12]) };
const PAIN_ART = { fillers: art.um, rushing: art.rush, trailing: art.trail, freezing: art.freeze, flat: art.twice, rambling: art.ramble };
/** What that much talking is, because nobody knows how long a minute is. */
const DAILY: readonly Option[] = [{ id: "1", label: "1 minute", aside: "a good answer" }, { id: "2", label: "2 minutes", aside: "a toast" }, { id: "3", label: "3 minutes", aside: "a pitch" }];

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
/** The recorder's own parts, once they are here: for the last screen, and for whoever comes back to it. */
let laid: { out: typeof Unsaid } | null = null;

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
  /** Goes up once for every answer: he clicks his counter. */
  const [beat, setBeat] = useState(0);

  const [knockable, setKnockable] = useState(false);
  const [asking, setAsking] = useState(false);
  const worker = useRef<ServiceWorkerRegistration | null>(null);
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
      first = openAt({ step: kept.step, done: kept.done, answers: kept.answers, daily: minutes, start: kept.start });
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
    void canKnock().then((can) => { if (live) setKnockable(can && words !== null); });
    void knockWorker().then((w) => { worker.current = w; });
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
    if (!keyed.current || id === "building") return;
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
   * they go on by themselves after a while, and it finishes behind them. A Not now
   * pressed meanwhile is the answer that counts.
   */
  const yes = useRef({ wanted: false, waiting: false, timer: 0 });
  const letGo = useCallback(() => { window.clearTimeout(yes.current.timer); yes.current.waiting = false; setAsking(false); }, []);
  /* and with the screen gone, whichever way they went, nothing takes them on from where they are */
  useEffect(() => { if (id === "remind") return letGo; }, [id, letGo]);

  /* The phone's back, its swipe, and ours, which goes through it. */
  const ours = useRef(false);
  useEffect(() => {
    if (!awake || away || stopped) return;
    const onPop = (e: PopStateEvent) => {
      const mine = ours.current;
      ours.current = false;
      const was = hereIn(e.state)?.id ?? "landing";
      const to = was === "remind" && !knockable ? backward("remind", false) : was;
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
    } else go(backward(id, knockable), "replace", -1);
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
   * The recorder is another page. He stays where he is with the mic in his hand
   * while it opens, and on a signal that takes its time he says so, and then the
   * key comes up again: nobody is left looking at a grey one. With no signal at
   * all he does not send them to a page the phone cannot get.
   */
  const [opening, setOpening] = useState<{ at: "going" | "slow" | "stuck" | "offline"; tries: number } | null>(null);
  useEffect(() => {
    if (opening?.at !== "going" && opening?.at !== "slow") return;
    const t = window.setTimeout(() => setOpening({ ...opening, at: opening.at === "going" ? "slow" : "stuck" }), opening.at === "going" ? 3500 : 7000);
    return () => window.clearTimeout(t);
  }, [opening]);

  /* Everything has been asked. What the level sets is set, and an account that is already here hears all of it. */
  useEffect(() => {
    if (!awake || id !== "ready" || stopped || away) return;
    writeOnboarding({ done: true });
    const level = LEVELS.find((l) => l.id === answers.level);
    if (level) writePrefs({ frameStep: level.frameStep });
    if (account) void import("@/lib/answers-sync").then((m) => m.syncOnboarding()).catch(() => {});
    /* Out of another app's browser and into their own, their answers come with them: all but the age, which is always asked. */
    if (phone.inside) try { window.history.replaceState(window.history.state, "", `?${walkForElsewhere()}#ready`); } catch {}
  }, [awake, id, stopped, away, answers.level, account, phone.inside]);
  const recorder = firstRecordingHref(answers, start) + (phone.inside && id === "ready" ? `&${walkForElsewhere()}` : "");
  /*
   * Where the recorder will have its line and him, asked of the recorder's own parts.
   * They are fetched while the questions are answered, because the door must not wait
   * for them; without them by the last screen he stands on the key, as on the others.
   * So he does on a computer, where the first run is wider than the recorder.
   */
  const [Laid, setLaid] = useState(() => laid);
  const questions = id !== "landing" && id !== "ready";
  useEffect(() => {
    if (!questions || laid) return;
    let live = true;
    void import("@/components/rep/Unsaid").then((m) => { laid = { out: m.Unsaid }; if (live) setLaid(laid); }, () => {});
    return () => { live = false; };
  }, [questions]);
  const [place, setPlace] = useState<{ of: string; at: Stands | null }>({ of: "", at: null });
  const [phoneNow, setPhoneNow] = useState({ wide: false, look: 0 });
  useEffect(() => {
    /* turned on its side, or the font is in: where they are is asked again, and he stays where he is until it is known */
    const look = () => setPhoneNow((p) => ({ wide: window.matchMedia("(min-width: 900px)").matches, look: p.look + 1 }));
    look();
    window.addEventListener("resize", look);
    if (document.fonts?.status !== "loaded") void document.fonts?.ready.then(look);
    return () => window.removeEventListener("resize", look);
  }, []);
  const asked = `${recorder} ${phoneNow.look}`, stands = phoneNow.wide ? null : place.at;
  useEffect(() => { if (id === "start" || id === "ready") router.prefetch(recorder); }, [id, recorder, router]);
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
    if (id === "ready") {
      const tries = (opening?.tries ?? 0) + 1;
      if (navigator.onLine === false) return setOpening({ at: "offline", tries });
      setOpening({ at: "going", tries });
      /* the recorder is this screen gone on, so nothing goes first */
      if (stands) { crossTo("/rep"); router.push(recorder); return; }
      later.current = window.setTimeout(() => router.push(recorder), LEAVE_MS);
      return;
    }
    go(onward(id, knockable), id === "building" ? "replace" : "push");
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
    if (what === UNSURE.id) {
      setUnsure(!unsure);
      writeOnboarding({ unsure: !unsure });
      return answer({ pains: [] });
    }
    if (!isPain(what)) return;
    setUnsure(false);
    writeOnboarding({ unsure: false });
    answer({ pains: answers.pains.includes(what) ? answers.pains.filter((p) => p !== what) : [...answers.pains, what] });
  };
  const age = (band: string) => {
    /* No band stands beside it: under 16 is the answer. */
    setYoung(band === AGE_FLOOR.id);
    answer({ ageBand: isAgeBand(band) ? band : null });
  };

  /* Asked once, whatever they say: going back goes past it. */
  const knocked = () => { letGo(); setKnockable(false); go("months", "replace"); };
  const knockYes = () => {
    setAsking(true);
    const it = { wanted: true, waiting: true, timer: window.setTimeout(knocked, KNOCK_WAIT_MS) };
    yes.current = it;
    void sayYes(KNOCK_HOUR, worker.current, () => it.wanted && !readUnderAge()).then((set) => {
      if (set) {
        setKnockable(false);
        /* what they have said by now, which may be more than when they pressed */
        const all: Answers = { ...readOnboarding().answers, time: "evening" };
        setAnswers(all);
        writeOnboarding({ answers: all });
      }
      if (it.waiting) knocked();
    });
  };
  const knockNo = () => { yes.current.wanted = false; sayNotNow(); knocked(); };

  /* ------------------------------------------------------------------ the screens */

  const q = (step: Pick<WalkStep, "say" | "body"> & Partial<WalkStep>): WalkStep => ({ id, at: "corner", pose: "count", bar: barAt(id), count: countAt(id, step.ready === true), ...step });
  const full = answers.pains.length >= MAX_PAINS;
  const starts = startsFor(answers.goal);
  const screen = (): WalkStep => {
    switch (id) {
      case "landing":
      case "hello": return { id, at: "middle", pose: "hello", say: "Hi, I’m Demos.\nI listen for a living." };
      case "quick": return { id, at: "middle", pose: "count", count: 0, say: QUICK };
      case "goal": return q({
        say: GOALS.find((g) => g.id === answers.goal)?.reply ?? ASKS.goal,
        body: <Choices label={ASKS.goal} options={GOALS.map((g) => ({ id: g.id, label: g.label, art: GOAL_ART[g.id] }))} value={answers.goal ? [answers.goal] : []} onPick={(g) => isGoal(g) && answer({ goal: g })} />,
        ready: answers.goal !== null,
      });
      case "building": return { id, at: "middle", pose: "think", wait: { say: `${TOPIC_COUNT} topics. I’m picking you two.`, ms: still() ? 1400 : 3300, show: <Wheel goal={answers.goal} /> } };
      case "level": return q({
        say: LEVELS.find((l) => l.id === answers.level)?.reply ?? ASKS.level,
        body: <Choices big label={ASKS.level} options={LEVELS.map((l) => ({ id: l.id, label: l.label, art: LEVEL_ART[l.id] }))} value={answers.level ? [answers.level] : []} onPick={(l) => isLevel(l) && answer({ level: l })} />,
        ready: answers.level !== null,
      });
      case "pains": return q({
        say: unsure ? UNSURE.reply : full ? PAINS_FULL : (PAINS.find((p) => p.id === answers.pains[answers.pains.length - 1])?.reply ?? ASKS.pains),
        body: <Choices multi label={ASKS.pains} options={[...PAINS.map((p) => ({ id: p.id, label: p.label, art: PAIN_ART[p.id], off: full && !answers.pains.includes(p.id) })), { id: UNSURE.id, label: UNSURE.label, art: art.phones }]} value={unsure ? [UNSURE.id] : answers.pains} onPick={notice} />,
        ready: unsure || answers.pains.length > 0,
      });
      case "age": return q({
        say: answers.ageBand ? AGE_REPLY : ASKS.age,
        body: <Choices label={ASKS.age} options={[AGE_FLOOR, ...AGE_BANDS]} value={young ? [AGE_FLOOR.id] : answers.ageBand ? [answers.ageBand] : []} onPick={age} />,
        ready: young || answers.ageBand !== null,
      });
      case "routine": return { id, at: "middle", pose: "clock", bar: barAt(id), say: "Right. Let’s find\nyou a minute." };
      /* he answers this one with the sum, and the week fills under it */
      case "daily": return q({
        say: daily ? inAWeek(daily, now).say : ASKS.daily,
        body: (
          <>
            <Choices label={ASKS.daily} options={[...DAILY]} value={daily ? [String(daily)] : []} onPick={(d) => { const n = cleanDaily(d); if (!n) return; setDaily(n); saveDaily(n); click(); }} />
            <FirstWeek minutes={daily} now={now} />
          </>
        ),
        ready: daily !== null, cta: "Count me in",
      });
      case "remind": return q({
        say: reminder?.say, body: reminder ? <Knock {...reminder} /> : null, whole: true, cta: "Go on then", busy: asking,
        /* In the app nothing of ours with a way out stands in front of the phone's own question (App Review 5.1.1(iv)). */
        last: phone.app, other: phone.app ? undefined : { label: "Not now", onPress: knockNo },
      });
      case "months": return q({ say: "In three months you can play day one back.", body: <InMonths minutes={daily ?? 1} skill={firstSkill(answers.pains)} />, whole: true });
      case "start": return q({
        say: ASKS.start,
        body: <Choices big label={ASKS.start.replace("\n", " ")} options={(["easy", "real"] as const).map((s) => ({ id: s, label: starts[s].label, note: starts[s].note, art: art.length(s === "easy" ? "0:30" : "1:00", s === "easy" ? 5 : 10), his: hisPick(answers.level) === s }))} value={start ? [start] : []} onPick={(s) => { if (s !== "easy" && s !== "real") return; setStart(s); writeOnboarding({ start: s }); click(); }} />,
        ready: start !== null,
      });
      case "ready": return opening && !(stands && opening.tries === 1 && opening.at === "going") ? {
        /* a new try is a new scene, so the key that was pressed comes up again */
        id: `opening${opening.tries}${opening.at === "stuck" ? "stuck" : ""}`, at: "middle", pose: "mic", last: true, stands,
        ready: opening.at === "stuck" || opening.at === "offline", cta: opening.at === "going" || opening.at === "slow" ? "Let’s hear it" : "Try again",
        say: { going: undefined, slow: "Slow signal.\nGive it a second.", stuck: "It still hasn’t opened.\nCheck your signal?", offline: "You’re offline.\nConnect, and I’m ready." }[opening.at],
      } : {
        id, at: "middle", pose: "mic", then: stands ? "listen" : undefined, stands, held: !!opening, cta: "Let’s hear it",
        say: start === "real" ? "One topic, one minute.\nLet’s find your number." : "The first one’s never perfect.\nIt’s the one to beat.",
        note: (
          <>
            {phone.inside ? (
              <div className="flat walk-leave">
                <p><b>Better in your own browser</b></p>
                <p>Open it from the ••• menu.</p>
                <p>Your answers come too.</p>
              </div>
            ) : phone.micOpen ? null : <p>Your {phone.word} will ask to use the mic.</p>}
            <p>A machine scores it, not a person.</p>
            <p>You can delete it.</p>
            <TermsLine doing="recording" />
          </>
        ),
      };
    }
  };

  /* its key is one object from the first press: it slides to where it is on every screen after the landing's */
  const stage = useRef<HTMLElement>(null);
  useLayoutEffect(() => { queueMicrotask(() => arriveStep(stage.current)); }, [id]);
  if (!awake || (id === "landing" && !stopped && !away)) return <Landing going={going} account={account} been={awake && way !== 1} onStart={awake ? () => { leaveAt("host", document.querySelector(".landing .demos")); leaveFoot(document.querySelector<HTMLElement>(".landing")); leave(() => { setGoing(false); go("hello"); }); } : undefined} />;
  if (away) return <Flow>{null}</Flow>;
  if (stopped) {
    return (
      <Flow data-wide="">
        <Walk step={{ id: "young", at: "middle", pose: "hello", last: true, say: `**${AGE_STOP.title}.**\n${AGE_STOP.line.replace(". ", ".\n")}`, cta: AGE_STOP.action }} onNext={() => router.push("/about")} onBack={() => {}} />
      </Flow>
    );
  }
  return (
    <>
      <Flow ref={stage} data-wide="" data-going={going ? "" : undefined} data-step={id}>
        <Walk step={screen()} beat={beat} way={way} onNext={id === "remind" ? knockYes : next} onBack={back} />
      </Flow>
      {id === "ready" && Laid && !phoneNow.wide && place.of !== asked ? <Laid.out key={asked} href={recorder} note={screen().note} onPlace={(at) => setPlace({ of: asked, at })} /> : null}
    </>
  );
}
