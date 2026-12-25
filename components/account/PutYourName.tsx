"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useAppleSignInHere } from "@/components/AppleButton";
import { Foot } from "@/components/press/Flow";
import { Key, KeyLink } from "@/components/press/Key";
import { RecordFace } from "@/components/record/Face";
import { useFit } from "@/components/record/use-fit";
import { late } from "@/components/ui/Late";
import { markLater, markScored } from "@/lib/account-gate";
import { MAX_NAME, cleanName, readOnboarding, writeOnboarding } from "@/lib/answers";
import { googleOffered } from "@/lib/apple-auth";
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
 * with its score on the label and "by" a blank they can write in. The results
 * render it last, for somebody with no account (components/result/ResultFlow.tsx),
 * and app/welcome/name is the same screen as a page.
 *
 * It goes in a `Flow`. Later is offered once (lib/account-gate.ts); with no
 * `onLater` there is no Later, and the page around it has the way out.
 *
 * Every way in keeps the recording: Apple and Google are linked to the session
 * that made it and an email is added to it, by the code every sign-in uses.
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
      <div className="flex min-h-0 flex-1 flex-col justify-center overflow-y-auto" style={{ padding: "0 var(--gutter)" }} data-look="put-your-name">
        <Label score={score} groove={groove} name={name} onName={setName} onSigned={sign} onDone={() => { sign(); if (ways.any) setAsking(true); }} />
        <h1 ref={head} tabIndex={-1} className="under rise" style={{ marginTop: "min(28px, 3.4cqh)", outline: "none", "--i": 3 } as CSSProperties}>Put your name on it</h1>
        <p className="tip rise" style={{ marginTop: 8, textWrap: "balance", visibility: waiting ? "hidden" : undefined, "--i": 5 } as CSSProperties}>{line ?? (forgets ? "This browser forgets. An account doesn’t." : `Right now only ${inside ? `${inside === "an app" ? "this app" : inside}’s browser` : `this ${here}`} can open it. An account opens it anywhere.`)}</p>
      </div>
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

/** The groove they have just cut, close up, with a label big enough to write on. */
function Label({ score, groove, name, onName, onSigned, onDone }: { score: number | null; groove: Groove | null; name: string; onName: (name: string) => void; onSigned: () => void; onDone: () => void }) {
  const field = useRef<HTMLInputElement>(null);
  const { room, k } = useFit<HTMLSpanElement>(name);
  return (
    /* Later, it grows into the one on Today (components/press/carry.ts) */
    <div className="rise" data-carries="" style={{ position: "relative", flex: "none", width: "min(300px, 37cqh)", aspectRatio: "1", marginInline: "auto" }}>
      <RecordFace groove={groove} rise />
      <div className="flex flex-col items-center justify-center" style={{ position: "absolute", inset: 0, color: "var(--paper-ink)" }}>
        {score !== null ? <b className="rise" style={{ font: "800 min(62px, 7.6cqh)/1 var(--font-lexend)", letterSpacing: "-0.005em", "--i": 2 } as CSSProperties}>{score}</b> : null}
        {/* the line is as wide as the label lets it be, and a finger anywhere near it is on it */}
        <label className="blank" data-signed={name ? "" : undefined}>
          <span aria-hidden="true">by</span>
          <span className="sr-only">Your name</span>
          <span ref={room} style={{ "--k": k } as CSSProperties}><input ref={field} value={name} maxLength={MAX_NAME} autoComplete="given-name" autoCapitalize="words" autoCorrect="off" spellCheck={false} enterKeyHint="done" onChange={(e) => onName(e.target.value)} onBlur={onSigned} onKeyDown={(e) => { if (e.key === "Enter") { field.current?.blur(); onDone(); } }} /></span>
        </label>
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
