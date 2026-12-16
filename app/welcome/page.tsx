"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { preloadPose, type Pose, type Tone } from "@/components/DemosArt";
import { IntroDemos } from "@/components/IntroDemos";
import { GOOGLE_BUTTON, GoogleMark } from "@/components/AuthForm";
import { AppleButton, useAppleSignIn } from "@/components/AppleButton";
import { googleOffered, storedAppleName } from "@/lib/apple-auth";
import { useNativeApp } from "@/lib/use-native";
import { useSocialBrowser } from "@/lib/use-in-app";
import { GOOGLE_IN_BROWSER } from "@/lib/in-app";
import { LessonGlyph } from "@/components/lessons/LessonGlyph";
import { heroObject, objectSrc } from "@/lib/home";
import {
  IconBars,
  IconBolt,
  IconBubble,
  IconBulb,
  IconCap,
  IconCheck,
  IconCase,
  IconEllipsis,
  IconFreeze,
  IconGauge,
  IconGlobe,
  IconMic,
  IconParagraph,
  IconPeople,
  IconWave,
  IconWaveFlat,
} from "@/components/Icon";
import { LessonScreen } from "@/components/LessonScreen";
import { ShakePact, askMotion, promised } from "@/components/ShakePact";
import { attemptStartedOn, readOAuthAttempt, sessionState } from "@/lib/auth";
import { useGoogleSignIn } from "@/lib/use-oauth-return";
import {
  AGE_BANDS,
  CONTEXTS,
  GOALS,
  LEVELS,
  NAME_REPLY,
  PAINS,
  TIMES,
  type PlanStep,
} from "@/content/portfolio";
import type { TraitId } from "@/content/traits";
import {
  cleanName,
  EMPTY_ANSWERS,
  MAX_NAME,
  MAX_PAINS,
  readOnboarding,
  writeOnboarding,
  type Answers,
  type ContextId,
  type GoalId,
  type LevelId,
  type PainId,
} from "@/lib/answers";
import {
  markWelcomed,
  CRAFTING,
  NAME_FIELD,
  PLAN_COPY,
  QUESTIONS,
  ACCOUNT_LINE,
  roomDue,
  storedAccount,
  type QuestionId,
} from "@/lib/onboarding";
import { motionReduced } from "@/components/Talk";
import { setAudioSession } from "@/lib/audio-session";
import { closeIntroSound, playPick, unlockIntroSound } from "@/lib/intro-sound";
import { introDue, introHref, nextLesson, UNITS } from "@/lib/path";
import { Room } from "@/components/room/Room";
import { buildPortfolio } from "@/lib/portfolio";
import { haptic } from "@/lib/haptics";
import { TapTick } from "@/components/ui/TapTick";
import { readPrefs, writePrefs } from "@/lib/prefs";
import { dayOneFamily } from "@/lib/practice-family";
import { repHref } from "@/lib/rep-config";
import { TermsLine } from "@/components/TermsLine";
import { legalHref } from "@/lib/legal-href";
import { authHref } from "@/lib/use-paywall-return";
import { useWindowLabel } from "@/lib/time-label";
import { INPUT_ANSWER_CLASS } from "@/lib/ui";
import { useRovingRadio } from "@/lib/use-roving-radio";
import { AGE_FLOOR, AGE_STOP, markUnderAge, readUnderAge } from "@/lib/age-gate";

/**
 * The walk (DECISIONS #133, #232, #249, #475, #501): the room (a scripted
 * interview, components/room/Room.tsx) for a first run, five questions,
 * the plan built from the answers, and the account ask. A way back on
 * every question, Skip on every one, no quiz wall (#11): the mic is never
 * more than a tap away, and a refresh lands where it left off.
 *
 * #501 (Timothy, 18 Nov: "it needs more pop in the text sound ... It
 * needs a better guide"): Demos's lines pop in a word at a time with a
 * blip under each, and he bobs while he says them (components/Talk.tsx,
 * lib/intro-sound.ts); a picked answer clicks; one bar runs from the name
 * to the account ask; and each screen's second line says what happens
 * next or what to tap. The goal, the place and the beat went
 * (lib/onboarding.ts says why).
 *
 * The three screens that said the thing ("Hey. I know why you're
 * here.") went with #475: the room puts you in the thing instead.
 *
 * What #249 added, and why it is not decoration:
 *
 *  - Demos REACTS. Every answer moves him (a nod on the wrapper, one
 *    shot, 460ms), and where the answer actually changed something he
 *    also says so, in the line's own slot, replacing the question's
 *    description. Where it changed nothing he only nods. The strings
 *    are in content/portfolio.ts, on the options themselves.
 *  - The name is the one typed answer, and it is FIRST, so the six
 *    screens after it can use it.
 *  - The plan leads with his line to them and its three lines land one
 *    at a time rather than arriving as a paragraph.
 */
type Step =
  | { kind: "room" }
  | { kind: "question"; id: QuestionId }
  | { kind: "crafting" }
  | { kind: "plan" }
  | { kind: "account" };

/*
 * The order is stored as a number (lib/answers.ts): change it and
 * WALK_LAYOUT goes up with a `stepFromStore` that moves an old step to
 * the same screen, or someone part way through lands somewhere else.
 */
const STEPS: Step[] = [
  /*
   * The room (#475): the first run opens here and nobody else sees it
   * (`roomDue`). Not now, Skip and Demos's Next all go on to the name.
   */
  { kind: "room" },
  /*
   * The beat that stood before the hour (#288) went with #501: its line
   * is the hour's own second line now, said where the hour is chosen.
   */
  ...QUESTIONS.map((q): Step => ({ kind: "question", id: q.id })),
  /*
   * The plan being made (#552), where the hour stood: the same step
   * number (5), so a walk stored there resumes here and moves on to the
   * plan. It ticks through what the plan does with the answers, then
   * goes on by itself.
   */
  { kind: "crafting" },
  { kind: "plan" },
  /*
   * The account ask (#277). Last, after the plan, because the plan is
   * the thing worth keeping and asking before it exists is asking for
   * nothing. Nothing here is gated: "Not now" goes straight to the
   * floor, which is what keeps /about's "no signup until you've spoken"
   * true, and a signed-in account skips the screen entirely.
   */
  { kind: "account" },
];
const LAST = STEPS.length - 1;
/* The name: where the walk starts for anyone the room is not for. */
const FIRST_QUESTION = 1;
/* The walk's resting place. A finished walk opens here, not on the
   account screen behind it. */
const PLAN = STEPS.findIndex((s) => s.kind === "plan");
/*
 * The bar (#501): one fill from the name to the account ask, every step
 * after the room counted, and full only at the first recording, which
 * is where the walk is going. The questions are 1 to 5, the plan 6, the
 * account ask 7.
 */
const BAR_STEPS = LAST;

/*
 * The colour of each screen (the swipe-and-pop round): the questions
 * give his head a coin in a tone and the answers' glyphs their inks, and
 * the five walk sun, sky, mint, sun, sky so no two in a row match (#501;
 * the goal and the place, which went, keep theirs for a deep link). The speaking pose never
 * stands on sun, because his arcs are amber, and he never stands on
 * coral, which is his own fur colour (the review of this round: in
 * dark, coral was rust brown and he vanished into it). Coral stays on
 * the small things, the glyph tiles and the plan steps.
 */
const QUESTION_TONES: Record<QuestionId, Tone> = {
  name: "sun",
  ageBand: "sky",
  goal: "mint",
  pains: "mint",
  level: "sun",
  context: "mint",
  time: "sky",
};
/**
 * The glyphs' inks walk these row by row (#300, pop with colour): the
 * colour is the glyph's own ink, never a tile and never the tap. The
 * level is the exception (intro-b-9): its bars rise one to three, so
 * all three wear one tone (`QUESTION_TONES.level`) and read as a scale.
 */
const ROW_TONES: Tone[] = ["sky", "coral", "sun"];
const QUESTION_POSES: Record<QuestionId, Pose> = {
  name: "hello",
  ageBand: "fingers",
  goal: "telescope",
  pains: "listening",
  level: "mic",
  context: "headphones",
  time: "clock",
};

/**
 * One glyph per answer (#288, the reference's mechanic 6), standing
 * bare at 24px in its ink (intro-a-7, M20). Typed over every option id
 * so a new answer cannot ship without its mark. Two lists have none:
 * the age bands, whose label already IS the number (intro-a-8), and the
 * hour, whose rows are the word and the time, the reference's own goal
 * screen.
 */
const GLYPH: Record<GoalId | PainId | LevelId | ContextId, ReactNode> = {
  sharper: <IconBulb size={24} />,
  present: <IconMic size={24} />,
  feet: <IconBolt size={24} />,
  anyone: <IconBubble size={24} />,
  fillers: <IconWave size={24} />,
  rushing: <IconGauge size={24} />,
  trailing: <IconEllipsis size={24} />,
  freezing: <IconFreeze size={24} />,
  flat: <IconWaveFlat size={24} />,
  rambling: <IconParagraph size={24} />,
  never: <IconBars size={24} lit={1} />,
  some: <IconBars size={24} lit={2} />,
  often: <IconBars size={24} lit={3} />,
  class: <IconCap size={24} />,
  work: <IconCase size={24} />,
  social: <IconPeople size={24} />,
  online: <IconGlobe size={24} />,
};

/**
 * The pains that ARE a trait wear that trait's ink (intro-a-7,
 * PRINCIPLES 6): a colour always means a trait and a trait always wears
 * its colour, so "Um, like" is the Fillers lagoon and never a tone
 * picked by its row. Trailing off and rambling are read by the Index
 * but are no trait of the five, so they stand neutral.
 */
const PAIN_TRAIT: Record<PainId, TraitId | null> = {
  fillers: "fillers",
  rushing: "pace",
  trailing: null,
  freezing: "pause",
  flat: "range",
  rambling: null,
};

/**
 * Where "Take the floor" lands. Bare /rep serves the daily ROTATION;
 * a first recording has to be the path's first lesson, "The baseline"
 * (DECISIONS #135). A unit nobody has scored in yet owes its teaching
 * screen first (#210) unless the introduction turned intros off (#232).
 */
function firstRep(skipIntros: boolean): string {
  const unit = UNITS[0];
  return !skipIntros && introDue(unit, {})
    ? introHref(unit.id, [], undefined, "today")
    : repHref({ lesson: nextLesson({})?.lesson.id });
}

export default function Welcome() {
  return <Walk />;
}

/** The door before the walk has decided: drawn by the server, and nothing to do yet (#508). */
const notYet = () => {};

function Walk() {
  /*
   * `?step=<question id | plan>` opens a screen directly: the plan row
   * on /you comes here to change an answer, and leaves back to /you.
   * Read from the address as the walk decides (below), never through
   * useSearchParams: that hook kept the whole page out of the server's
   * HTML, which was an empty <main> until 415 KB of code had run (#508).
   * Next sets the address before any layout effect runs (its history
   * update is an insertion effect), so a tap from /you is read right.
   */
  const [asked, setAsked] = useState<string | null>(null);
  const editing = asked !== null;
  const [i, setI] = useState(0);
  /* Which way the last step went, so the next screen arrives from the
     side it came from. */
  const [travel, setTravel] = useState<"next" | "back">("next");
  const [answers, setAnswers] = useState<Answers>(EMPTY_ANSWERS);
  const [floor, setFloor] = useState(() => firstRep(false));
  const [ready, setReady] = useState(false);
  /*
   * The name he has actually HEARD, as opposed to the one being typed.
   * His line updates live, because a screen that answers your hand is
   * the whole brief, but the nod waits for the field to be finished:
   * one nod per keystroke is not a reaction, it is a twitch.
   */
  const [heardName, setHeardName] = useState<string | null>(null);
  /*
   * Null until the session read lands. Somebody who came in through "I
   * already have an account" on screen one is not asked again, so the
   * plan takes them straight to the floor.
   */
  const [needsAccount, setNeedsAccount] = useState<boolean | null>(null);
  /*
   * Whether this walk has the room in it (#475): decided once, on mount,
   * for a first run only. A walk without it starts on the name, and the
   * name has no way back to a room it never showed.
   */
  const [roomOn, setRoomOn] = useState(false);
  /* An account's session (#497): its door has no Sign in or Tester code. */
  const [signedIn, setSignedIn] = useState(false);
  /*
   * An account that signed in with Apple, which gave its name (plan C2,
   * 4.8: never ask for what Apple gave). The name is its answer already
   * (lib/apple-auth.ts saved it), so the walk steps past "What do I call
   * you?" both ways. Apple gave none: the step stays, with its Skip.
   */
  const [nameGiven, setNameGiven] = useState(false);
  /*
   * The pact (#528): the plan's tap opens it once, then goes where the
   * tap went (the account ask, or the floor). Since #552 it has no "Not
   * now": the walk ends on the promise.
   */
  const [pact, setPact] = useState<null | "next" | "floor">(null);
  /*
   * The age floor (#561, lib/age-gate.ts). `underAge` is "Under 16"
   * picked on the age question and not yet sent on; `stopped` is the
   * walk ended on it, read from the device on mount so a refresh or a
   * changed answer does not reopen it.
   */
  const [underAge, setUnderAge] = useState(false);
  const [stopped, setStopped] = useState(false);
  const router = useRouter();

  /*
   * Seen once is seen (#133): set on mount, so neither finishing nor
   * skipping is needed to stop the floor routing back here. Then the
   * device's answers and step, after paint: a refresh resumes, a
   * finished walk opens on its plan, a deep link opens where it asked.
   */
  /*
   * Before the first paint after hydration (a layout effect): the server
   * drew the room's door, and a walk the room is not for was kept from
   * seeing it by the head script (lib/walk-boot.ts), so this decides
   * before anything else is painted.
   */
  useLayoutEffect(() => {
    const asked = new URLSearchParams(window.location.search).get("step");
    setAsked(asked);
    markWelcomed();
    const saved = readOnboarding();
    setAnswers(saved.answers);
    setHeardName(saved.answers.name);
    const deep = STEPS.findIndex(
      (s) => (s.kind === "question" && s.id === asked) || (s.kind === "plan" && asked === "plan")
    );
    /* Back from a Google attempt that began here and did not finish
       (a successful return forgets it, app/auth/callback): reopen on
       the account ask, not the plan, or the Google button she just
       used is nowhere in sight (auth review, 25 Sep). */
    /* And back from About's "Take the floor" after "What Ethos is" took
       her off the account ask (B11): the walk was left there, so it
       resumes there, never one step short on the plan. A signed-in
       account still lands on the plan (below). */
    const resumeAccount =
      deep < 0 &&
      asked === null &&
      saved.done &&
      (attemptStartedOn(readOAuthAttempt(), "/welcome") || saved.step === LAST);
    const room = roomDue({ asked, done: saved.done, step: saved.step });
    setRoomOn(room);
    setSignedIn(storedAccount());
    /* Apple's name, unless the walk was opened on the name itself (You's
       row, to change it). Prefilled where the device has none. */
    const appleName = asked === "name" ? null : storedAppleName();
    if (appleName) {
      setNameGiven(true);
      if (!saved.answers.name) {
        const named = { ...saved.answers, name: appleName };
        setAnswers(named);
        setHeardName(appleName);
        writeOnboarding({ answers: named });
      }
    }
    const opening = resumeAccount
      ? LAST
      : deep >= 0
        ? deep
        : saved.done
          ? PLAN
          : room
            ? 0
            : Math.min(Math.max(saved.step, FIRST_QUESTION), PLAN);
    setI(appleName && opening === FIRST_QUESTION ? FIRST_QUESTION + 1 : opening);
    setFloor(firstRep(readPrefs().skipIntros));
    setStopped(readUnderAge());
    setReady(true);
    /* React has the screen now: the head script's marks step aside. */
    document.documentElement.removeAttribute("data-walk");
    document.documentElement.removeAttribute("data-room-account");
    sessionState()
      .then((sess) => {
        const needs = !(sess.signedIn && !sess.anonymous);
        setNeedsAccount(needs);
        if (resumeAccount && !needs) setI(PLAN);
      })
      .catch(() => setNeedsAccount(true));
  }, []);

  const step = STEPS[i];

  /* The next screen's Demos, fetched while this one is read (#288). */
  useEffect(() => {
    const after = STEPS[i + 1];
    if (!after) return;
    const pose =
      after.kind === "room"
        ? "speaking"
        : after.kind === "question"
          ? QUESTION_POSES[after.id]
          : /* intro-b-21: the account ask says hello, so the plan's
               clipboard is not shown twice in a row. */
            after.kind === "account"
            ? "hello"
            : "clipboard";
    preloadPose(pose);
  }, [i]);

  /*
   * Reaching the plan finishes the walk: the answers are final for
   * now, the defaults the level sets are applied, and the sync
   * (lib/answers-sync.ts) carries it to the account once one exists.
   */
  useEffect(() => {
    if (!ready || step.kind !== "plan") return;
    const p = buildPortfolio(answers);
    writeOnboarding({ done: true, step: PLAN });
    if (answers.level !== null) {
      writePrefs({ frameStep: p.settings.frameStep, skipIntros: !p.settings.intros });
      setFloor(firstRep(!p.settings.intros));
    }
  }, [ready, step, answers]);

  /*
   * The walk's sound (#501, lib/intro-sound.ts): the first tap anywhere
   * on /welcome makes and unlocks the one audio context the walk talks
   * through, the room's door included; every tap after wakes it if the
   * phone paused it. Capture, so it runs inside the tap itself, before
   * whatever the tap does.
   */
  useEffect(() => {
    const unlock = () => void unlockIntroSound();
    const kinds = ["pointerdown", "touchend", "click", "keydown"] as const;
    kinds.forEach((k) => window.addEventListener(k, unlock, true));
    return () => kinds.forEach((k) => window.removeEventListener(k, unlock, true));
  }, []);
  /*
   * Off the room, the walk asks for the "ambient" session: its blips mix
   * with whatever else is playing and an iPhone's silent switch silences
   * them. The room asks for its own around its mic. Leaving the walk
   * hands the choice back to the browser, before anything records.
   */
  const onRoom = ready && step.kind === "room";
  useEffect(() => {
    if (!ready || onRoom) return;
    setAudioSession("ambient");
  }, [ready, onRoom]);
  useEffect(
    () => () => {
      setAudioSession("auto");
      /* And its one context closes (#501 review): nothing after the
         walk plays through it, and an open one keeps the audio awake. */
      closeIntroSound();
    },
    []
  );

  /*
   * The server's first frame, and hydration's: the room's door, as a
   * first run sees it (#508). The walk decides above before the next
   * paint; the same <Room> carries on for a first run, and anyone else
   * never saw it (the head script hid it).
   */
  if (!ready) return <Room signedIn={false} onDone={notYet} onSkip={notYet} />;

  /* Ethos is for 16 and up (#561): the walk ends here, every visit. */
  if (stopped) return <AgeStop />;

  /* The walk's first question: the age when Apple gave the name. */
  const firstQuestion = nameGiven ? FIRST_QUESTION + 1 : FIRST_QUESTION;
  const go = (n: number) => {
    let next = Math.max(0, Math.min(n, LAST));
    /* The name Apple gave is never asked (plan C2): forward steps past
       it, back goes to the room where there was one. */
    if (nameGiven && next === FIRST_QUESTION) next = next < i ? (roomOn ? 0 : firstQuestion) : FIRST_QUESTION + 1;
    // Leaving a question settles it, so the name he says back is the
    // one that was finished rather than the one mid-word.
    setHeardName(answers.name);
    setTravel(next < i ? "back" : "next");
    setI(next);
    writeOnboarding({ step: next });
  };
  const answer = (patch: Partial<Answers>) => {
    /* A band picked after "Under 16" (not yet sent on) replaces it. */
    if (patch.ageBand) setUnderAge(false);
    const next = { ...answers, ...patch };
    setAnswers(next);
    writeOnboarding({ answers: next });
    /* A tapped answer clicks (#501); the name, typed, does not click per key. */
    if (patch.name === undefined) playPick();
    /*
     * The hour is a device preference, so it applies the moment it is
     * chosen rather than waiting for the plan: picking "Evening" and
     * seeing nothing happen until two screens later is the opposite of
     * a control that answers your hand. No permission is requested:
     * `armPush` no-ops until one is granted (content/portfolio.ts).
     */
    if (patch.time !== undefined) {
      writePrefs({
        reminderHour: TIMES.find((t) => t.id === patch.time)?.hour ?? null,
      });
    }
  };

  if (step.kind === "room") {
    /* Not now, Skip and Demos's Next all go on to the name. */
    return <Room signedIn={signedIn} onDone={() => go(i + 1)} onSkip={() => go(i + 1)} />;
  }

  if (step.kind === "question") {
    const q = QUESTIONS.find((x) => x.id === step.id)!;
    /* The step's place after the room: the questions are 1 to 5. */
    const n = i;
    /* "Under 16" is an answer too, and Next (or Skip) on it ends the
       walk (#561): it was said, so it counts. */
    const floored = step.id === "ageBand" && underAge;
    const picked = has(answers, step.id) || floored;
    const onward = () => {
      if (floored) {
        markUnderAge();
        setStopped(true);
        return;
      }
      go(i + 1);
    };
    /* The name goes back to the room only where the room was (#475);
       so does the age, when Apple gave the name. */
    const back = i > firstQuestion || roomOn ? () => go(i - 1) : undefined;
    return (
      <LessonScreen
        speech="beside"
        stepKey={i}
        travel={travel}
        /* Forward by swipe follows Next's own rule: no answer, no
           advance. The screen rubber-bands and Skip stays the way past. */
        swipe={{ next: picked ? onward : undefined, back }}
        onBack={back}
        header={<WalkBar n={n} of={BAR_STEPS} onSkip={onward} />}
        title={q.title}
        line={q.line}
        reply={replyFor(answers, step.id)}
        replies={repliesFor(step.id)}
        /* intro-a-4: the name is announced once it settles (blur, Enter
           or Next), never per keystroke over the typing echo. */
        announce={
          step.id === "name" ? (heardName ? NAME_REPLY(heardName) : "") : undefined
        }
        /* #501 review: while the name is being typed his reply follows
           each key whole and silent; it is said, with its pop and blips,
           only where the name was already settled (coming back to it). */
        replyLive={step.id === "name" && answers.name !== heardName}
        /* D19: his coin scales with the room, 96 to 140 (135 at
           390x844), where it was a fixed 84. */
        shelfFollows={step.id === "name"}
        art={
          <div className="relative size-[clamp(96px,16vh,140px)] [container-type:size]">
            <IntroDemos
              pose={QUESTION_POSES[step.id]}
              size={140}
              fit
              pop
              halo={{ tone: QUESTION_TONES[step.id], kind: "coin" }}
              /* He talks while his line lands (#501), and nods when an
                 answer moves something; the greeting nod after his words
                 went, because his talking is the greeting now. */
              nodKey={nodKey(answers, step.id, heardName)}
            />
          </div>
        }
        controls={
          <Choices
            id={step.id}
            answers={answers}
            onAnswer={answer}
            onSettleName={() => setHeardName(answers.name)}
            onNext={() => go(i + 1)}
            focusName={travel === "next"}
            underAge={underAge}
            onUnderAge={() => {
              /* No band stands beside it: the floor is the answer. */
              answer({ ageBand: null });
              setUnderAge(true);
            }}
          />
        }
        /*
         * Next waits for an answer on EVERY question (#288, the
         * reference's grey Continue): the button lighting up is
         * the reward for answering, and a button that is always lit
         * rewards nothing. Skip, in the top row beside the bar (M20), is
         * the way past without one, so nothing became mandatory, and the
         * shelf holds Next alone, as the reference's footer does.
         */
        action={{
          label: "Next",
          onPress: onward,
          disabled: !picked,
        }}
      />
    );
  }

  if (step.kind === "crafting") {
    return <Crafting stepKey={i} travel={travel} n={i} onDone={() => go(i + 1)} onBack={() => go(i - 1)} />;
  }

  if (step.kind === "account") {
    return (
      <AccountStep
        stepKey={i}
        travel={travel}
        onBack={() => go(i - 1)}
        floor={floor}
        name={answers.name}
        bar={<WalkBar n={i} of={BAR_STEPS} />}
      />
    );
  }

  const plan = buildPortfolio(answers);
  /*
   * What he says (#501). The goal named the headline; with the goal gone
   * from the walk, his line to them, in their name and their words, is
   * what he leads with, and the guide under it says what Next does and
   * what comes after. Someone who set a goal (in Settings, or before
   * #501) keeps its headline over his line, as before. Editing from You
   * has nowhere next to name.
   */
  const guide = editing ? undefined : needsAccount === false ? PLAN_COPY.start : PLAN_COPY.next;
  const goalSet = answers.goal !== null;
  /* Inside the tap: iOS asks for motion here or never. */
  const promise = (to: "next" | "floor") => {
    askMotion();
    setPact(to);
  };
  const pactDone = () => {
    const to = pact;
    setPact(null);
    if (to === "floor") router.push(floor);
    else go(i + 1);
  };
  const owed = !editing && !promised();
  return (
    <>
    {/* The promise ends the walk (#552): no "Not now". */}
    {pact && <ShakePact onDone={pactDone} />}
    <LessonScreen
      stepKey={i}
      travel={travel}
      /* Forward only where forward is the account ask; the floor and
         /you are doors you tap, never somewhere a swipe drops you. */
      swipe={{
        next: !editing && needsAccount !== false ? () => (owed ? promise("next") : go(i + 1)) : undefined,
        /* Back past the plan being made, to the last question (#552). */
        back: () => go(i - 2),
      }}
      onBack={() => go(i - 2)}
      /* The bar runs on to the plan and the account ask (#501). */
      header={editing ? undefined : <WalkBar n={i} of={BAR_STEPS} />}
      /*
       * The plan speaks (intro-b-11): Demos says the headline and his
       * line to them from the same bubble every question used, so the
       * walk keeps one grammar to its end instead of dropping into a
       * heading and a grey subtitle. The month is the screen's list,
       * left-aligned under him, at 120px (the size #316 chose so his
       * idle clip would play; the introduction plays none, notes1).
       */
      speech="beside"
      title={goalSet ? plan.headline : plan.opening}
      line={goalSet ? plan.opening : guide}
      grow
      controls={
        <>
          <PlanSteps label={PLAN_COPY.label} steps={plan.stepParts} />
          <DayOne />
        </>
      }
      art={
        <IntroDemos pose="clipboard" size={120} pop halo={{ tone: "sun", kind: "coin" }} />
      }
      /*
       * Editing from /you leaves the way it came. Otherwise the plan
       * hands over to the account screen, unless this browser already
       * has an account, in which case there is nothing to ask and the
       * floor is one tap as it always was. Start only where it starts
       * something (#317); the step to the account ask is Next
       * (intro-b-10).
       */
      action={
        editing
          ? { label: PLAN_COPY.done, href: "/you" }
          : needsAccount === false
            ? owed
              ? { label: PLAN_COPY.action, onPress: () => promise("floor") }
              : { label: PLAN_COPY.action, href: floor }
            : { label: PLAN_COPY.toAccount, onPress: () => (owed ? promise("next") : go(i + 1)) }
      }
      fineprint={plan.boss ? plan.boss.line : undefined}
    />
    </>
  );
}

/**
 * The account ask (#277), and the shape of it is the whole point.
 *
 * Ethos has never asked for an account before the product worked: #15
 * set that rule, the save-progress wall (lib/onboarding.ts) is where it
 * was kept, and /about still promises "no signup until you've spoken".
 * Asking here, one screen after the plan, is Timothy's call on 14 Sep,
 * and it only survives that promise because NOTHING on this screen is a
 * gate. "Not now" is a plain tap to the floor, not a dismissal hidden
 * in a corner, and the wall downstream still catches anyone who took
 * it.
 *
 * What it asks to keep is the plan they have just been shown, which is
 * the one moment in the walk where an account is about something they
 * can see rather than about a future they have not had yet.
 *
 * It wears the save-progress wall's grammar rather than /signup's: one
 * tap on the thing being asked for, a neutral second door, and a quiet
 * decline that continues. The tap is Google's own button since D49
 * (its fill, edge, words and four-colour G, as Google's branding asks),
 * so this is the one screen with no main tap.
 *
 * Google first because it is one tap and the identity is already
 * wired: `signInWithGoogle("signup")` links the provider to the
 * anonymous session rather than signing into a new one, so nothing
 * recorded on this device is orphaned (lib/auth.ts).
 */
/**
 * The walk's end for someone under 16 (#561, lib/age-gate.ts): Demos
 * waves them off kindly, and the one tap goes somewhere to read. No
 * back, no Skip: the answer was given, and the device remembers it.
 */
function AgeStop() {
  return (
    <LessonScreen
      /* The crafting screen's shape (#556): his line over his head, the
         block centred, so he stands at a real size, not in a corner. */
      speech="above"
      center
      title={AGE_STOP.title}
      line={AGE_STOP.line}
      art={
        <div className="relative mx-auto size-[clamp(132px,24vh,208px)] [container-type:size]">
          <IntroDemos pose="wave" size={208} fit pop halo={{ tone: "sky", kind: "coin" }} />
        </div>
      }
      action={{ label: AGE_STOP.action, href: "/about" }}
    />
  );
}

function AccountStep({
  stepKey,
  travel,
  onBack,
  floor,
  name,
  bar,
}: {
  stepKey: number;
  travel: "next" | "back";
  onBack: () => void;
  floor: string;
  name: string | null;
  /** The walk's bar, one step from full (#501). */
  bar?: ReactNode;
}) {
  /* The same hook as /signup: the button comes back when they do,
     whether or not Google finished (lib/use-oauth-return.ts). */
  // Back from Google to the first recording (#410).
  const { pending, error, start: google } = useGoogleSignIn("signup", floor);
  /* Sign in with Apple, in the app (plan C2, 4.8): over Google's, the
     same pill. Fallback A takes both out of the app, and the email door
     is then the one tap. */
  const apple = useAppleSignIn("signup", floor);
  const native = useNativeApp();
  /* Inside TikTok's, Instagram's or another app's browser Google refuses
     to sign in (lib/in-app.ts `socialBrowser`): email is the tap there,
     and the line under it says where Google works. Never in the shell. */
  const inApp = useSocialBrowser();
  const showGoogle = googleOffered(native) && inApp === null;
  const lines = [apple.error, error].filter((l): l is string => !!l);

  return (
    <LessonScreen
      center
      stepKey={stepKey}
      travel={travel}
      swipe={{ back: onBack }}
      onBack={onBack}
      header={bar}
      /* A heading, not his bubble: no full stop (COPY-RULES, #454). */
      title={name ? `Keep this, ${name}` : "Keep this"}
      line={ACCOUNT_LINE}
      /* intro-b-13: the title and the line share his axis. He says
         hello (intro-b-21): the plan's clipboard was one screen ago.
         D19, D49: he stands at 240 on the intro's sky stage, which takes
         the free height; a 240 coin on the ground still left 112px over
         him and 136 under the line. */
      align="center"
      stage="sky"
      art={
        <div className="intro-stage tone-sky mb-6 flex min-h-0 flex-1 flex-col px-4 pt-5">
          <div className="demos-fit max-h-[264px] w-full flex-1">
            <div className="demos-fit-room">
              <IntroDemos
                pose="hello"
                size={240}
                fit
                pop
                grounded
                halo={{ tone: "sky", kind: "stage" }}
              />
            </div>
          </div>
        </div>
      }
      /* Held, not greyed, while the browser leaves, as on /signup: a
         faded button is what read as dead when she came back. */
      /* D49: Google's own button, as its branding asks (white with a
         #747775 edge and #1f1f1f words in light, #131314 with #8e918f
         and #e3e3e3 in dark, the unmodified G), a pill like every tap.
         So this screen has no main tap, by design: the one thing
         to press is a brand's. */
      action={
        showGoogle
          ? {
              label: pending ? "Opening Google…" : "Continue with Google",
              brand: { className: GOOGLE_BUTTON, mark: <GoogleMark size={18} /> },
              onPress: () => {
                if (!pending) void google();
              },
            }
          : /* Fallback A in the app, or another app's browser: email is
               the way in, and the tap. */
            { label: "Continue with email", href: authHref("signup", floor) }
      }
      aside={
        lines.length > 0 || apple.here ? (
          <div className="flex flex-col gap-3">
            {lines.map((l) => (
              <p key={l} role="alert" className="text-caption text-rust">
                {l}
              </p>
            ))}
            {/* Apple's pill over Google's, 12 between, as on the cards. */}
            {apple.here && <AppleButton pending={apple.pending} onPress={() => void apple.start()} />}
          </div>
        ) : undefined
      }
      /*
       * Under the tap, in descending loudness: the second door, then
       * what Ethos is. There is no decline since #410: an account comes
       * before the first recording.
       */
      footer={
        <>
          {inApp !== null && (
            <p className="mt-3 text-center text-caption text-stone-500 text-pretty">{GOOGLE_IN_BROWSER}</p>
          )}
          {/* intro-b-14: the second door is Google's size and type, so
              the two read as a pair and only the weight ranks them. Since
              Google wears its own branded pill (S13), white on white with
              a #747775 edge, a surface fill here outweighed it; the email
              door is the edge alone, so Google's darker edge and its G
              lead. Email comes back to the first recording once the inbox
              link is on its way (#410). */}
          {showGoogle && (
            <Link
              href={authHref("signup", floor)}
              /* A link holds no TapTick: its press asks for the moment itself (#571). */
              onClick={(e) => {
                if (e.detail !== 0) haptic("tap");
              }}
              className="press font-display mt-3 flex min-h-12 w-full items-center justify-center rounded-tap border border-edge bg-transparent px-6 py-3.5 text-body font-bold"
            >
              Use an email instead
            </Link>
          )}
          {/* No "Not now" since #410: an account comes before the first
              recording. The one place inside the product where somebody
              deciding whether to sign up can read what it is (#277). */}
          <div className="mt-2 flex items-center justify-center">
            <Link href="/about" className="text-link -mx-1 inline-flex min-h-11 items-center px-1">
              What Ethos is
            </Link>
          </div>
          {/* #446, #543: what an account agrees to, readable before it is made. */}
          <TermsLine
            className="text-center"
            termsHref={legalHref("/terms", "welcome")}
            privacyHref={legalHref("/privacy", "welcome")}
          />
        </>
      }
    />
  );
}

function has(a: Answers, id: QuestionId): boolean {
  return id === "pains" ? a.pains.length > 0 : a[id] !== null;
}

/**
 * What Demos says back (#249). He speaks where the answer changed
 * something and stays quiet where it did not, so `goal`, `context` and
 * `time` return nothing and get the nod alone.
 *
 * The pains reply to the LAST one tapped rather than the first, because
 * a reply is an answer to what you just did; the plan's focus still
 * takes the first, which is a different question.
 */
function replyFor(a: Answers, id: QuestionId): string | undefined {
  switch (id) {
    case "name":
      return a.name === null ? undefined : NAME_REPLY(a.name);
    case "ageBand":
      return AGE_BANDS.find((b) => b.id === a.ageBand)?.reply;
    case "pains":
      return PAINS.find((p) => p.id === a.pains[a.pains.length - 1])?.reply;
    case "level":
      return LEVELS.find((l) => l.id === a.level)?.reply;
    default:
      return undefined;
  }
}

/**
 * Every reply a question can give, so its bubble rests at the widest
 * (B12: q2's edge jumped 178 to 254px when a reply replaced "How old are
 * you?"). The name's reply is the typed name, so it holds nothing.
 */
function repliesFor(id: QuestionId): string[] | undefined {
  const all: readonly { reply?: string }[] | null =
    id === "ageBand" ? AGE_BANDS : id === "pains" ? PAINS : id === "level" ? LEVELS : null;
  return all?.flatMap((o) => (o.reply ? [o.reply] : []));
}

/**
 * What makes him nod: the answer to THIS question, as a string. Picking
 * the same row twice changes nothing and he stays still; picking a
 * different one always lands. The name uses the settled value, so the
 * nod comes when the field is finished rather than per keystroke.
 */
function nodKey(a: Answers, id: QuestionId, heardName: string | null): string {
  if (id === "name") return heardName ?? "";
  if (id === "pains") return a.pains.join(",");
  return a[id] ?? "";
}

/**
 * Where you are in the walk (#288, #501): one bar that fills, no count.
 *
 * Seven segments and "2 of 7" told you the walk was seven long before
 * you had answered one; a bar a quarter full says the same without the
 * number, which is the reference's own move. The fill is full width and
 * clipped to `--p` on the base spring (A3's hook, intro-a-20), so the
 * gradient holds still under the clip as the bar grows; this element
 * persists from one step to the next, so it grows from where it was.
 *
 * Since #501 it runs past the questions to the plan and the account ask,
 * so the end is in sight on every screen, and it is full only at the
 * first recording, the thing the walk is for.
 */
function Progress({ n, of }: { n: number; of: number }) {
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={of}
      aria-valuenow={n}
      aria-label={`Step ${n} of ${of}`}
      className="intro-progress w-full min-w-0 flex-1"
    >
      {/* intro-b-4, #501: the first recording is the walk's end, so the
          drawn bar counts it and no step before it shows a full bar. */}
      <div style={{ "--p": n / (of + 1) } as React.CSSProperties} />
    </div>
  );
}

/**
 * The walk's top row after Back (M20, Duolingo 13-question-list-dark):
 * the bar, then Skip, the way past a question without an answer, as a
 * text link with a 44px hit. Its place is held on the plan and the
 * account ask, which have nothing to skip, so the bar is one length from
 * the name to the last step.
 */
/**
 * The plan being made (#552): Demos with his clipboard, and the three
 * things the plan does with the answers, ticked off one at a time
 * (CRAFTING.stepMs each), then on to the plan by itself. Next waits,
 * grey, as on every question, until the last one ticks. Reduced motion
 * ticks them at once and goes on after a beat.
 */
function Crafting({
  stepKey,
  travel,
  n,
  onDone,
  onBack,
}: {
  stepKey: number;
  travel: "next" | "back";
  n: number;
  onDone: () => void;
  onBack: () => void;
}) {
  const [ticked, setTicked] = useState(0);
  const all = CRAFTING.steps.length;
  const done = ticked >= all;
  useEffect(() => {
    if (motionReduced()) {
      setTicked(all);
      return;
    }
    const timers = CRAFTING.steps.map((_, k) => setTimeout(() => setTicked(k + 1), (k + 1) * CRAFTING.stepMs));
    return () => timers.forEach(clearTimeout);
  }, [all]);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(onDone, motionReduced() ? 900 : 650);
    return () => clearTimeout(t);
    // onDone moves the walk on once; a new one each render changes nothing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);
  return (
    <LessonScreen
      stepKey={stepKey}
      travel={travel}
      swipe={{ back: onBack }}
      onBack={onBack}
      header={<WalkBar n={n} of={BAR_STEPS} />}
      /* A moment, not a question (#556): his line over his head and the
         three ticks under him, the block centred, so he stands at a real
         size instead of a 112pt corner over half a screen of nothing. */
      speech="above"
      center
      title={CRAFTING.title}
      controls={
        <ol data-crafting className="mt-6 flex flex-col gap-3" aria-live="polite">
          {CRAFTING.steps.map((line, k) => {
            const on = ticked > k;
            const now = ticked === k;
            return (
              <li key={line} data-ticked={on || undefined} className="flex min-h-14 items-center gap-3 rounded-control border-2 border-b-4 border-edge px-4">
                <span
                  aria-hidden
                  className={`flex size-7 shrink-0 items-center justify-center rounded-full ${
                    on ? "bg-sage-600 text-white" : "border-2 border-edge"
                  }`}
                >
                  {on ? <IconCheck size={16} /> : now ? <span className="crafting-dot" /> : null}
                </span>
                <span className={`font-display text-detail font-bold ${on || now ? "" : "text-stone-500"}`}>{line}</span>
                <span className="sr-only">{on ? ", done" : ""}</span>
              </li>
            );
          })}
        </ol>
      }
      art={
        <div className="relative mx-auto size-[clamp(132px,24vh,208px)] [container-type:size]">
          <IntroDemos pose="clipboard" size={208} fit pop halo={{ tone: "mint", kind: "coin" }} />
        </div>
      }
      action={{ label: "Next", onPress: onDone, disabled: !done }}
    />
  );
}

function WalkBar({ n, of, onSkip }: { n: number; of: number; onSkip?: () => void }) {
  return (
    <div className="flex items-center gap-4">
      <Progress n={n} of={of} />
      {onSkip ? (
        <button type="button" onClick={onSkip} className="text-link relative flex min-h-11 shrink-0 items-center">
          Skip
          {/* Every step of the introduction is felt (Timothy, TestFlight, 14 Dec). */}
          <TapTick />
        </button>
      ) : (
        <span aria-hidden className="text-link invisible flex min-h-11 shrink-0 items-center">
          Skip
        </span>
      )}
    </div>
  );
}

/**
 * An answer, chosen (D47): drawn in ink, a 2px ink edge with its lip in
 * ink, raised off the surface, ink words and an ink check at the right
 * (Row). The tap's fill means tap, so on a question screen it is only
 * ever Next: two filled picks over a filled Next made three things
 * that looked pressable (Duolingo's 04-question-answered picks in blue
 * while its tap is green). Never an inverted block. One constant, worn
 * by a chosen row and by the name field once a name is in it, so the
 * typed answer and the tapped ones are chosen the same way; a field
 * with the keyboard up still takes its terracotta focus edge (#249).
 */
const PICKED_ROW = "border-ink bg-raised text-ink";

/**
 * The answers to one question: a field for the name, checkboxes for
 * the pains (three at most), and a radio set for the rest. Each is its
 * own component, so the radio sets can hold their hook.
 */
function Choices({
  id,
  answers,
  onAnswer,
  onSettleName,
  onNext,
  focusName = false,
  underAge = false,
  onUnderAge,
}: {
  id: QuestionId;
  answers: Answers;
  onAnswer: (patch: Partial<Answers>) => void;
  onSettleName: () => void;
  onNext: () => void;
  /** Arrived going forward: the name field takes the focus. */
  focusName?: boolean;
  /** "Under 16" picked on the age question (#561). */
  underAge?: boolean;
  onUnderAge?: () => void;
}) {
  if (id === "name") {
    return (
      <NameField
        name={answers.name}
        onAnswer={onAnswer}
        onSettleName={onSettleName}
        onNext={onNext}
        focus={focusName}
      />
    );
  }
  if (id === "pains") return <Pains pains={answers.pains} onAnswer={onAnswer} />;
  if (id === "time") return <Hours value={answers.time} onAnswer={onAnswer} />;
  return <OneOf id={id} answers={answers} onAnswer={onAnswer} underAge={underAge} onUnderAge={onUnderAge} />;
}

/**
 * The one answer you type (intro-a-10, intro-a-11): the same 56px
 * object as the rows under every other question, at 17px (still past
 * the 16 that stops iOS zooming in), lit like a chosen row once a name
 * is in it. The keyboard's Next key is the screen's Next (intro-a-2).
 */
function NameField({
  name,
  onAnswer,
  onSettleName,
  onNext,
  focus = false,
}: {
  name: string | null;
  onAnswer: (patch: Partial<Answers>) => void;
  onSettleName: () => void;
  onNext: () => void;
  focus?: boolean;
}) {
  const field = useRef<HTMLInputElement>(null);
  /*
   * D19: arriving at the name going forward, the field takes the focus,
   * so the keyboard is up and Next stands 16px under the field
   * (LessonScreen's `shelfFollows`): the question is one reach. Never on
   * the way back (a swipe back must not throw the keyboard up and jump
   * the page), and without scrolling the page to it.
   */
  useEffect(() => {
    if (focus) field.current?.focus({ preventScroll: true });
    // On arrival only: a later re-render keeps whatever focus is.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <input
      ref={field}
      aria-label={NAME_FIELD.label}
      name="given-name"
      maxLength={MAX_NAME}
      autoComplete="given-name"
      autoCapitalize="words"
      autoCorrect="off"
      spellCheck={false}
      enterKeyHint="next"
      value={name ?? ""}
      onChange={(e) => onAnswer({ name: cleanName(e.target.value) })}
      onBlur={onSettleName}
      onKeyDown={(e) => {
        if (e.key !== "Enter" || !name) return;
        e.preventDefault();
        onSettleName();
        onNext();
      }}
      placeholder={NAME_FIELD.placeholder}
      /* Picked, the field is 2px of ink (its 1px border plus a 1px
         inset), the edge of a chosen row; focused, INPUT_SHAPE's
         terracotta edge wins (a :focus utility outranks these), so a
         field being typed in still says where the keys go. */
      className={`${INPUT_ANSWER_CLASS} font-display ${
        name
          ? `${PICKED_ROW} shadow-[inset_0_0_0_1px_var(--color-ink)]`
          : "border-edge bg-surface"
      }`}
    />
  );
}


/** What you notice: checkboxes, three at most, each its own Tab stop. */
function Pains({
  pains,
  onAnswer,
}: {
  pains: readonly PainId[];
  onAnswer: (patch: Partial<Answers>) => void;
}) {
  const full = pains.length >= MAX_PAINS;
  return (
    <div role="group" aria-label="What you notice" className="flex flex-col gap-3">
      {PAINS.map((o) => {
        const on = pains.includes(o.id);
        return (
          <Row
            key={o.id}
            role="checkbox"
            on={on}
            disabled={!on && full}
            label={o.label}
            glyph={GLYPH[o.id]}
            trait={PAIN_TRAIT[o.id]}
            onPress={() =>
              onAnswer({ pains: on ? pains.filter((p) => p !== o.id) : [...pains, o.id] })
            }
          />
        );
      })}
    </div>
  );
}

/**
 * A single answer from a list (intro-a-5, intro-b-7): one Tab stop, the
 * arrow keys move the choice and the focus together, wrapping at the
 * ends, through the app's one radio hook.
 */
function OneOf({
  id,
  answers,
  onAnswer,
  underAge = false,
  onUnderAge,
}: {
  id: "ageBand" | "goal" | "level" | "context";
  answers: Answers;
  onAnswer: (patch: Partial<Answers>) => void;
  underAge?: boolean;
  onUnderAge?: () => void;
}) {
  /* The age question opens on the floor's row, a neutral age screen
     (#561): every age is a row, and none says which one gets in. */
  const options: readonly { id: string; label: string }[] =
    id === "ageBand" ? [AGE_FLOOR, ...AGE_BANDS] : id === "goal" ? GOALS : id === "level" ? LEVELS : CONTEXTS;
  const value: string | null = id === "ageBand" && underAge ? AGE_FLOOR.id : answers[id];
  const pick = (v: string) =>
    v === AGE_FLOOR.id ? onUnderAge?.() : onAnswer({ [id]: v } as Partial<Answers>);
  const { getItemProps } = useRovingRadio({
    values: options.map((o) => o.id),
    value,
    onChange: pick,
  });
  return (
    <div
      role="radiogroup"
      aria-label={QUESTIONS.find((q) => q.id === id)!.title}
      className="flex flex-col gap-3"
    >
      {options.map((o, k) => (
        <Row
          key={o.id}
          role="radio"
          on={value === o.id}
          label={o.label}
          /* The age bands' label is the number, so they carry no glyph
             and line their figures up (intro-a-8). */
          glyph={id === "ageBand" ? undefined : GLYPH[o.id as keyof typeof GLYPH]}
          tabular={id === "ageBand"}
          tone={id === "level" ? QUESTION_TONES.level : ROW_TONES[k % ROW_TONES.length]}
          onPress={() => pick(o.id)}
          {...getItemProps(o.id, k)}
        />
      ))}
    </div>
  );
}

/**
 * The hour (intro-b-19): the word to scan on the left, and the time on
 * the right said the way this device says it ("6 pm", "18"), set after
 * mount so the server's render and the first client one agree. Its
 * accessible name is the two together.
 */
function Hours({
  value,
  onAnswer,
}: {
  value: Answers["time"];
  onAnswer: (patch: Partial<Answers>) => void;
}) {
  /* The window the push comes in (#529): "Evening, 6 to 8 pm". */
  const hourLabel = useWindowLabel();
  const pick = (v: (typeof TIMES)[number]["id"]) => onAnswer({ time: v });
  const { getItemProps } = useRovingRadio({
    values: TIMES.map((t) => t.id),
    value,
    onChange: pick,
  });
  return (
    <div
      role="radiogroup"
      aria-label={QUESTIONS.find((q) => q.id === "time")!.title}
      className="flex flex-col gap-3"
    >
      {TIMES.map((o, k) => {
        const word = o.label.split(", ")[0];
        const time = o.hour === null ? undefined : hourLabel(o.hour);
        return (
          <Row
            key={o.id}
            role="radio"
            on={value === o.id}
            label={time ? `${word}, ${time}` : word}
            word={word}
            detail={time}
            onPress={() => pick(o.id)}
            {...getItemProps(o.id, k)}
          />
        );
      })}
    </div>
  );
}

/**
 * One answer, as an object (#288, M20, Duolingo 13-question-list-dark):
 * a filled row on `surface` behind a 2px edge with the same edge at 4px
 * as its bottom lip, a bold label at the left, the glyph bare in its
 * ink. Never outlined and transparent (#218): `raised` is white on the
 * white ground in light, so the fill is `surface`. The edge and lip are
 * what tell an answer from the disabled Next, which is a flat grey slab
 * with no edge: grey without an edge means "not yet".
 *
 * A press presses it in: 0.985 (a row is wide, so it gives a third of a
 * button's 0.97), and the lip compresses as the row drops 2px. The row's
 * 56px is its min-height, so the thinner lip changes nothing round it and
 * no other row moves under the finger.
 *
 * `aria-label` carries the whole label, the hour's time included.
 */
function Row({
  role,
  on,
  disabled = false,
  label,
  word,
  detail,
  glyph,
  tone = "sky",
  trait,
  tabular = false,
  onPress,
  tabIndex,
  onKeyDown,
  ref,
}: {
  role: "radio" | "checkbox";
  on: boolean;
  disabled?: boolean;
  label: string;
  /** What the row prints when it is not the whole label. */
  word?: string;
  /** A right-hand column: the hour. */
  detail?: string;
  glyph?: ReactNode;
  /** The glyph's ink, a picture tone (#300). */
  tone?: Tone;
  /** A trait's ink instead of a tone; null stands neutral. */
  trait?: TraitId | null;
  /** Figures in columns, for the age bands. */
  tabular?: boolean;
  onPress: () => void;
  /** From useRovingRadio, on the radio sets. */
  tabIndex?: 0 | -1;
  onKeyDown?: (e: KeyboardEvent<HTMLElement>) => void;
  ref?: (el: HTMLElement | null) => void;
}) {
  const ink =
    disabled
      ? "text-stone-400"
      : trait === null
        ? "text-stone-500"
        : "text-[var(--tone-ink)]";
  return (
    <button
      ref={ref}
      type="button"
      role={role}
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      tabIndex={tabIndex}
      onKeyDown={onKeyDown}
      /* An answer picked is felt (#571; every step of the introduction,
         Timothy on TestFlight, 14 Dec): its TapTick plays `select` on a
         finger's press, and in an iPhone's Safari ticks under it. */
      onClick={onPress}
      className={`press relative font-display flex min-h-14 w-full items-center gap-3 rounded-control border-2 border-b-4 px-4 py-2 text-left text-detail font-bold transition-colors active:translate-y-0.5 active:border-b-2 active:[transform:scale(0.985)]! [[data-motion=reduce]_&]:active:[transform:none]! ${
        on ? PICKED_ROW : "border-edge bg-surface"
      } ${disabled ? "text-stone-400" : on ? "" : "text-ink"}`}
    >
      {glyph !== undefined && (
        <span
          aria-hidden
          data-trait={trait ?? undefined}
          className={`flex size-6 shrink-0 items-center justify-center ${
            trait === undefined ? `tone-${tone}` : ""
          } ${ink}`}
        >
          {glyph}
        </span>
      )}
      {/* Balanced, so an answer that wraps at 320 breaks in its middle
          ("Talk to anyone / off the cuff"), never leaving one word. */}
      <span className={`min-w-0 flex-1 text-balance ${tabular ? "tabular-nums" : ""}`}>{word ?? label}</span>
      {detail && (
        <span aria-hidden className="font-body shrink-0 text-body font-normal tabular-nums text-stone-500">
          {detail}
        </span>
      )}
      {!disabled && <TapTick moment="select" />}
      {/* The check's slot is held on every row, so a label never
          rewraps under the finger when its row is picked. */}
      <span aria-hidden className={`flex size-5 shrink-0 text-ink ${on ? "" : "invisible"}`}>
        <IconCheck size={20} />
      </span>
    </button>
  );
}

/**
 * The plan's month as numbered steps on a rail (the swipe-and-pop
 * round), landing one at a time. Each step is data (intro-b-12): a
 * short lead to count down, and the detail under it with every number
 * set as a number, because the numbers are what the product sells.
 */
function PlanSteps({ label, steps }: { label: string; steps: PlanStep[] }) {
  return (
    <div>
      {/* A3's request: a sentence-case head, not tracked capitals. */}
      <h2 className="detail-head">{label}</h2>
      <ol
        className="stagger relative mt-3 space-y-4"
        style={{ "--stagger-lead": "260ms" } as React.CSSProperties}
      >
        {steps.map((step, k) => (
          <li key={step.lead} className="relative flex items-start gap-3.5">
            {k < steps.length - 1 && (
              <span
                aria-hidden
                className="absolute left-[13.5px] top-7 -bottom-4 w-px bg-edge"
              />
            )}
            {/* D49: a numbered disc in ink on the surface; the sun, sky
                and coral meant nothing. */}
            <span
              aria-hidden
              className="plan-step-mark font-display font-extrabold tabular-nums"
            >
              {k + 1}
            </span>
            <span className="min-w-0 pt-0.5 text-pretty">
              <span className="font-display block text-row">{step.lead}</span>
              <span className="mt-0.5 block text-body text-stone-500">
                <Numbers text={step.detail} />
              </span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * Day one, previewed under the month (D49): Today's first card as it
 * will stand tomorrow morning, in the family of the lesson its Start
 * opens (E20, `dayOneFamily`: The baseline, Fillers), that lesson's
 * object at its corner as Today stands it (the Fillers door, not
 * Pausing's hourglass, R2F-04), and the same words Today says on day
 * one. Not a button:
 * the plan's tap is still Next. It fills the band the rail left over
 * the shelf.
 */
function DayOne() {
  const first = nextLesson({});
  const family = dayOneFamily(first);
  const object = heroObject(family, first?.lesson.tips[0]);
  return (
    /* 160 at the least, taller where the room has it (240 at most), so
       the month and its first day fill the screen over Next. 240, not
       216: the gap gate now measures to the shelf's first word (E18),
       and at 216 the band under the card read 72px at 390x844. */
    <div
      data-family={family}
      className="family-fill mt-6 flex min-h-40 max-h-[240px] flex-1 flex-col justify-between rounded-[var(--radius-tile)]! p-5"
    >
      {/* The lesson's glyph in the card's ink, as Today stands it (#559). */}
      <LessonGlyph
        src={objectSrc(object)}
        className="pointer-events-none absolute right-4 top-4 size-[64px] select-none text-[var(--stage-ink)]"
      />
      <div className="eyebrow text-[var(--stage-ink)]">Your first recording</div>
      <div className="font-display text-num-m font-extrabold">Day one starts today.</div>
    </div>
  );
}

/** Every number in a line ("60", "130 to 160") set in the display face. */
function Numbers({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\d+(?: to \d+)?)/).map((part, k) =>
        k % 2 === 1 ? (
          /* nowrap: "130 to 160" is one number and never breaks. */
          <span key={k} className="font-display font-bold whitespace-nowrap tabular-nums text-ink">
            {part}
          </span>
        ) : (
          part
        )
      )}
    </>
  );
}
