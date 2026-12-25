"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useAppleSignInHere } from "@/components/AppleButton";
import { By, SignedFace, bySet, useScaled } from "@/components/auth/Made";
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
 * with its number on the label and "by" with nothing after it. The label is the field.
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
        <h1 ref={head} tabIndex={-1} className="under rise outline-none!">Put your name on it</h1>
        <p className="tip rise" style={{ visibility: waiting ? "hidden" : undefined, "--i": 1 } as CSSProperties}><Sentences>{line ?? (forgets ? "This browser forgets. An account doesn’t." : `Right now only ${inside ? `${inside === "an app" ? "this app" : inside}’s browser` : `this ${here}`} can open it. An account opens it anywhere.`)}</Sentences></p>
      </div>
      <Label score={score} groove={groove} name={name} onName={setName} onSigned={sign} waiting={waiting} />
      <Foot hidden={waiting}>
        {ways.any
          ? <Key busy={asking && !loaded} onClick={() => { sign(); setAsking(true); }} aria-haspopup="dialog">Keep it</Key>
          : <KeyLink href={`${authHref("signup", returnTo)}#email`} onClick={sign}>Keep it</KeyLink>}
        {onLater ? <Key tone="quiet" onClick={() => { sign(); markLater(); onLater(); }}>Later</Key> : null}
      </Foot>
      {asking ? <KeepIt returnTo={returnTo} onClose={() => setAsking(false)} /> : null}
    </>
  );
}

/** What a phone's keyboard covers before it has said how much: about four tenths, on every iPhone there is. */
const KEYS = 0.4;
/** Clear of it by this. */
const CLEAR = 16;

/**
 * The record they have just cut, whole, and its label, which is what is written on. Anywhere on
 * the label is the field: it goes down and stays down while they write, with its rim in ink, and
 * the record goes up until all of the label is over the keyboard. Done, or a press anywhere else,
 * and the label comes up; and if there is a name on it now, the record turns a quarter round.
 */
function Label({ score, groove, name, onName, onSigned, waiting }: { score: number | null; groove: Groove | null; name: string; onName: (name: string) => void; onSigned: () => void; waiting: boolean }) {
  const field = useRef<HTMLInputElement>(null);
  const label = useRef<HTMLLabelElement>(null);
  const scaled = useScaled();
  const [writing, setWriting] = useState(false);
  /** how far up it has gone, for the keyboard, and whether that is over the words */
  const [up, setUp] = useState({ by: 0, over: false });
  const [turns, setTurns] = useState(0);

  useEffect(() => {
    if (!writing) return setUp({ by: 0, over: false });
    const visual = window.visualViewport, own = window.matchMedia("(pointer: coarse)").matches;
    let was = 0;
    /* where they are with nothing done about it yet */
    const record = label.current!.closest("[data-carries]")!, foot = label.current!.getBoundingClientRect().bottom, top = record.getBoundingClientRect().top;
    const words = record.parentElement!.previousElementSibling!.getBoundingClientRect().bottom;
    const rise = () => {
      const seen = visual && window.innerHeight - visual.height > 120 ? visual.height : own ? window.innerHeight * (1 - KEYS) : window.innerHeight;
      const need = Math.max(0, Math.round(foot + CLEAR - seen));
      if (need !== was) { was = need; setUp({ by: need, over: top - need < words }); }
      /* an iPhone slides a page up to show a field, and leaves it there: this one has already made room */
      window.scrollTo(0, 0);
    };
    rise();
    visual?.addEventListener("resize", rise);
    visual?.addEventListener("scroll", rise);
    /* a press on nothing puts the keyboard away on some phones and not on others */
    const away = (e: PointerEvent) => { if (!label.current?.contains(e.target as Node)) field.current?.blur(); };
    document.addEventListener("pointerdown", away, true);
    return () => { visual?.removeEventListener("resize", rise); visual?.removeEventListener("scroll", rise); document.removeEventListener("pointerdown", away, true); };
  }, [writing]);
  /*
   * A whole name is often two lines of the label, and a field has one. So it is printed as it is
   * written, with the pen at its end, and the field is under it with nothing to see; somebody who
   * goes back into the middle of it has the field itself, in the room of the two.
   */
  const [atEnd, setAtEnd] = useState(true);
  const { px, lines } = bySet(name), two = lines.length > 1, printed = two && (!writing || atEnd);
  const done = () => {
    setWriting(false);
    onSigned();
    if (!cleanName(name)) return;
    setTurns((n) => n + 1);
    haptic("detent");
  };
  return (
    <div className="name-room">
      {/* Later, it grows into the one on Today (components/press/carry.ts) */}
      <div ref={scaled} className="signed-record rise" data-press-ok="the words are pressed and the paper under them goes down, lip and all: it is by itself, to come from the record they were looking at" data-carries="" data-over={up.over ? "" : undefined} style={{ "--up": `${-up.by}px`, "--turn": `${turns * 90}deg` } as CSSProperties}>
        <SignedFace groove={groove} rise />
        {/* the paper by itself, because it opens out of the smaller label on the record they were looking at, and then there is something on it */}
        <span className="signed-label face-label" aria-hidden="true" />
        <div className="signed-write">
          <label ref={label} data-press="" data-haptic="select" inert={waiting || undefined}>
            <span className="signed-words">
              {score === null ? null : <b>{score}</b>}
              {printed ? <span aria-hidden="true"><By name={name} writing={writing} /></span> : null}
              <span className="signed-by" data-long={two ? "" : undefined} data-set={printed ? "" : undefined} style={{ "--by": two ? 17 : px, minHeight: two ? Math.round(px * 2 * 1.18) : undefined } as CSSProperties}>
                <span aria-hidden="true">by </span>
                <span className="sr-only">Your name</span>
                {/* as wide as what is on it, so that the two of them are in the middle together */}
                <span className="signed-field" data-empty={name ? undefined : ""}>
                  <span aria-hidden="true">{name || " "}</span>
                  <input ref={field} value={name} maxLength={MAX_NAME} autoComplete="given-name" autoCapitalize="words" autoCorrect="off" spellCheck={false} enterKeyHint="done" onFocus={(e) => { setWriting(true); setAtEnd(true); e.target.setSelectionRange(e.target.value.length, e.target.value.length); }} onBlur={done} onChange={(e) => onName(e.target.value)} onSelect={({ currentTarget: { value, selectionStart, selectionEnd } }) => setAtEnd(selectionStart === value.length && selectionEnd === value.length)} onKeyDown={(e) => { if (e.key === "Enter") field.current?.blur(); }} />
                </span>
              </span>
            </span>
          </label>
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
