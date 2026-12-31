"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useAppleSignInHere } from "@/components/AppleButton";
import { By, SignedFace, useScaled } from "@/components/auth/Made";
import { Sentences } from "@/components/auth/Sentences";
import { Foot } from "@/components/press/Flow";
import { Key, KeyLink } from "@/components/press/Key";
import { late } from "@/components/ui/Late";
import { markLater, markScored } from "@/lib/account-gate";
import { MAX_NAME, cleanName, readOnboarding, writeOnboarding } from "@/lib/answers";
import { googleOffered } from "@/lib/apple-auth";
import { haptic } from "@/lib/haptics";
import { isNativeApp } from "@/lib/native";
import type { Groove } from "@/lib/record";
import { phoneStore } from "@/lib/store";
import { useSocialBrowser } from "@/lib/use-in-app";
import { useNativeApp } from "@/lib/use-native";
import { authHref } from "@/lib/use-paywall-return";

/* The ways in are their own piece, on the phone before they are asked for: the results do not carry a sign-in form. */
const loadWays = () => import("./KeepIt");
const KeepIt = late(() => loadWays().then((m) => m.KeepIt));

/** What they have said goes to the session that holds it: whoever signs in next, on whatever phone, has been through the first run. A miss is asked again. */
const keepAnswers = () => void import("@/lib/answers-sync").then((m) => m.syncOnboarding()).catch(() => {});

/**
 * The account, asked for as what it is: a name on a record that has none. It
 * comes once somebody has something to put their name on, their first recording,
 * with its score on the label and "by" with nothing after it. It stands in a booth, as it does
 * on every page about an account (components/auth/Made.tsx), and the whole record is the field: a
 * press anywhere on it writes on the label.
 * The results render it last, for somebody with no account (components/result/ResultFlow.tsx),
 * and app/welcome/name is the same screen as a page.
 *
 * It goes in a `Flow`. Later is offered once (lib/account-gate.ts); with no
 * `onLater` it is a wall: there is no Later, and the page around it has the way out.
 *
 * Every way in keeps the recording: Apple and Google are linked to the session
 * that made it and an email is added to it, by the code every sign-in uses. What they
 * wrote is the name on the account they make (lib/answers-sync.ts).
 */
export function PutYourName({ score, groove, returnTo, line, waiting = false, onLater }: { score: number | null; groove: Groove | null; /** where signing in comes back to */ returnTo: string; /** why now, when it is not the end of the first recording */ line?: string; /** the page does not know yet who this is: the record is there, and nothing to press */ waiting?: boolean; onLater?: () => void }) {
  const [asking, setAsking] = useState(false);
  /** the ways in are here: until they are, a press is heard and the key stays down */
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState("");
  /** the app is the phone's, and a browser is one of several on it */
  const [here, setHere] = useState("browser");
  /** closed, this browser will not know them again, and nor will anything else: the reason for an account, said */
  const [forgets, setForgets] = useState(false);
  const inside = useSocialBrowser();
  const ways = useWaysIn();
  const head = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    setName(readOnboarding().answers.name ?? "");
    if (isNativeApp()) setHere("phone");
    setForgets(phoneStore.forgets());
  }, []);
  useEffect(() => {
    if (waiting) return;
    let live = true;
    keepAnswers();
    void loadWays().then((ways) => {
      if (!live) return;
      setLoaded(true);
      /* Back from Google without having finished: the ways in are open where they left them. */
      if (ways.leftAtGoogle()) setAsking(true);
    }, () => { if (live) setLoaded(true); });
    return () => { live = false; };
  }, [waiting]);
  /* Said aloud as it comes, as every screen of the results is. Once, and never from under somebody writing on the label. */
  useEffect(() => { if (!waiting && !(document.activeElement instanceof HTMLInputElement)) head.current?.focus({ preventScroll: true }); }, [waiting]);
  /* Something of theirs has been scored, so the next recording needs the account (lib/account-gate.ts). */
  useEffect(() => { if (score !== null) markScored(); }, [score]);

  const sign = () => {
    const local = readOnboarding();
    const said = cleanName(name);
    if (said === local.answers.name) return;
    writeOnboarding({ answers: { ...local.answers, name: said } });
    keepAnswers();
  };
  return (
    <>
      <div className="name-words" data-look="put-your-name">
        <h1 ref={head} tabIndex={-1} className="under rise outline-none!">Save your first recording</h1>
        <p className="tip rise" style={{ visibility: waiting ? "hidden" : undefined, "--i": 1 } as CSSProperties}><Sentences>{line ?? (forgets ? "This browser forgets. An account doesn’t." : `Right now only ${inside ? `${inside === "an app" ? "this app" : inside}’s browser` : `this ${here}`} can open it. An account opens it anywhere.`)}</Sentences></p>
      </div>
      <Label score={score} groove={groove} name={name} onName={setName} onSigned={sign} waiting={waiting} />
      <Foot hidden={waiting}>
        {ways.any
          ? <Key busy={asking && !loaded} onClick={(e) => { /* off the label, so the phone puts its keys away, and on to what they come back to when the ways in are shut */ e.currentTarget.focus({ preventScroll: true }); sign(); setAsking(true); }} aria-haspopup="dialog">Save it</Key>
          : <KeyLink href={`${authHref("signup", returnTo)}#email`} onClick={sign}>Save it</KeyLink>}
        {onLater ? <Key tone="quiet" onClick={() => { sign(); markLater(); onLater(); }}>Later</Key> : null}
      </Foot>
      {asking ? <KeepIt returnTo={returnTo} onClose={() => setAsking(false)} /> : null}
    </>
  );
}

/** What a phone's keyboard covers before it has said how much: about four tenths, on every iPhone there is. */
const KEYS = 0.4;
/** The booth is this far from the title and from the key, as it is on every page about an account. */
const CLEAR = 16;
/** All of the label is in sight, with this much of the record over it and under it. */
const RIM = 8;
/** The key is this far over the keyboard. */
const OVER_KEYS = 12;
/** How long its edges go on being drawn in for once it is on its way back: until it is there. */
const BACK_MS = 700;
const REST = { by: 0, cut: 0, over: "" as "" | "line" | "all" };

/**
 * The record they have just cut, whole, and its label, which is what is written on. The record is
 * the box: the field lies over all of it from the first frame with nothing of its own to see, so a
 * press anywhere on it is a press on the field, and an iPhone brings its keyboard up for that and
 * for nothing else. What is written stands on the label as it is written, with the pen where it is.
 *
 * The label goes down and stays down meanwhile, with its rim in ink. The key comes up on to the
 * keyboard, and the booth has the room that is left between the title and the key, with the label in
 * the middle of it: the small words go, and on the smallest phones the title does too. Done, or a
 * press anywhere else, and they are where they were; and if there is a name on it now, the record
 * turns a quarter round.
 */
function Label({ score, groove, name, onName, onSigned, waiting }: { score: number | null; groove: Groove | null; name: string; onName: (name: string) => void; onSigned: () => void; waiting: boolean }) {
  const field = useRef<HTMLInputElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const scaled = useScaled();
  /** how many letters into the name the pen is; null while nobody is writing */
  const [pen, setPen] = useState<number | null>(null);
  const writing = pen !== null;
  /** for the keyboard: how far up the booth has gone, how much of its top and as much of its foot is out of sight, and which of the words are under something now */
  const [up, setUp] = useState(REST);
  /** Its edges are only drawn in while they write, and until it is back: before that the record comes to it from the page before, and after it that record grows into the one on Today. */
  const [cuts, setCuts] = useState(false);
  const [turns, setTurns] = useState(0);

  useEffect(() => {
    if (!writing) return;
    const visual = window.visualViewport, own = window.matchMedia("(pointer: coarse)").matches;
    let was = -1;
    /* where they are with nothing done about it yet */
    const booth = label.current!.closest<HTMLElement>(".name-booth")!, flow = booth.closest<HTMLElement>(".flow")!, words = booth.parentElement!.previousElementSibling!;
    const at = booth.getBoundingClientRect(), keys = flow.querySelector(".shelf > .key")!.getBoundingClientRect(), title = words.firstElementChild!.getBoundingClientRect(), line = words.getBoundingClientRect().bottom;
    /* on a computer, and on a tablet on its side, the key is not under it */
    const beside = keys.left >= at.right, needs = label.current!.offsetHeight + 2 * RIM;
    const room = (lift: number) => {
      /* nothing is over anything */
      if (!lift) return REST;
      const foot = beside ? keys.bottom - lift : keys.top - lift - CLEAR, under = title.bottom + CLEAR;
      const head = beside ? CLEAR : foot - under >= needs ? under : title.top;
      const cut = Math.max(0, Math.round((at.height - (foot - head)) / 2)), by = Math.max(0, Math.round(at.bottom - cut - foot));
      const over = beside ? keys.top - lift : at.top - by + cut;
      return { by, cut, over: over < title.bottom ? "all" as const : over < line ? "line" as const : "" as const };
    };
    const rise = () => {
      const seen = visual && window.innerHeight - visual.height > 120 ? visual.height : own ? window.innerHeight * (1 - KEYS) : window.innerHeight;
      if (seen !== was) {
        was = seen;
        const lift = Math.max(0, Math.round(keys.bottom + OVER_KEYS - seen));
        flow.style.setProperty("--lift", `${-lift}px`);
        setUp(room(lift));
      }
      /* an iPhone slides a page up to show a field, and leaves it there: this one has already made room */
      window.scrollTo(0, 0);
    };
    rise();
    flow.setAttribute("data-signing", "");
    visual?.addEventListener("resize", rise);
    visual?.addEventListener("scroll", rise);
    const onKey = (e: Event) => !!(e.target as Element).closest(".shelf .key");
    /* a press on nothing puts the keyboard away on some phones and not on others */
    const away = (e: PointerEvent) => { if (e.target !== field.current && !onKey(e)) field.current?.blur(); };
    /* One on the key is the key's. It would take the pen out of the field before it was a press, and the key went home from under the finger, so nothing had been pressed: it goes home once it has been (`onClick`). */
    const stay = (e: MouseEvent) => { if (onKey(e)) e.preventDefault(); };
    document.addEventListener("pointerdown", away, true);
    document.addEventListener("mousedown", stay, true);
    return () => {
      visual?.removeEventListener("resize", rise);
      visual?.removeEventListener("scroll", rise);
      document.removeEventListener("pointerdown", away, true);
      document.removeEventListener("mousedown", stay, true);
      flow.removeAttribute("data-signing");
      flow.style.removeProperty("--lift");
      setUp(REST);
    };
  }, [writing]);
  useEffect(() => {
    if (writing) return setCuts(true);
    const back = window.setTimeout(() => setCuts(false), BACK_MS);
    return () => window.clearTimeout(back);
  }, [writing]);
  const done = () => {
    setPen(null);
    onSigned();
    if (!cleanName(name)) return;
    setTurns((n) => n + 1);
    haptic("detent");
  };
  /** Nobody can see where in the field they pressed: the pen goes to the end of what is there, and the arrows of a keyboard take it from there. */
  const toEnd = (el: HTMLInputElement) => { el.setSelectionRange(el.value.length, el.value.length); setPen(el.value.length); };
  return (
    <div className="name-room">
      <div className="name-booth booth" data-dark="" data-gap-stage="" data-over={up.over || undefined} data-cuts={cuts ? "" : undefined} style={{ "--up": `${-up.by}px`, "--cut": `${up.cut}px` } as CSSProperties}>
        <span className="booth-rings" aria-hidden="true" />
        {/* Later, it grows into the one on Today (components/press/carry.ts) */}
        <div ref={scaled} className="signed-record rise" data-press-ok="the words are pressed and the paper under them goes down, lip and all: it is by itself, to come from the record they were looking at" data-carries="" style={{ "--turn": `${turns * 90}deg` } as CSSProperties}>
          <SignedFace groove={groove} rise />
          {/* the paper by itself, because it opens out of the smaller label on the record they were looking at, and then there is something on it */}
          <span ref={label} className="signed-label face-label" aria-hidden="true" />
          <span className="signed-print" aria-hidden="true">
            <span className="signed-words">
              {score === null ? null : <b>{score}</b>}
              {/* before there is a name, a pen is left where it goes */}
              <By name={name} pen={pen ?? (name ? null : 0)} />
            </span>
          </span>
          <input ref={field} className="signed-box" data-press="" data-haptic="select" inert={waiting || undefined} aria-label="Your name" value={name} maxLength={MAX_NAME} autoComplete="given-name" autoCapitalize="words" autoCorrect="off" spellCheck={false} enterKeyHint="done"
            onFocus={(e) => toEnd(e.target)} onClick={(e) => toEnd(e.currentTarget)} onBlur={done} onChange={(e) => { onName(e.target.value); setPen(e.target.selectionEnd ?? e.target.value.length); }}
            onSelect={({ currentTarget: el }) => { if (document.activeElement === el) setPen(el.selectionEnd ?? el.value.length); }} onKeyDown={(e) => { if (e.key === "Enter") field.current?.blur(); }} />
        </div>
      </div>
    </div>
  );
}

/** Which companies' own buttons this phone may show. Neither inside another app's browser, where Google refuses, nor in a build of ours that offers none, nor in a browser that keeps nothing (lib/store.ts), where what they made is gone once the page is and Google is another page: there is only an email then, and nothing to choose between. */
export function useWaysIn(): { any: boolean; google: boolean } {
  const native = useNativeApp();
  const inside = useSocialBrowser();
  const apple = useAppleSignInHere();
  const google = googleOffered(native) && inside === null;
  const [forgets, setForgets] = useState(false);
  useLayoutEffect(() => setForgets(phoneStore.forgets()), []);
  return { any: apple || (google && !forgets), google: google && !forgets };
}
