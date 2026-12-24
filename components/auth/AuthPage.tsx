"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Flow, FlowBar, FlowBody, Foot } from "@/components/press/Flow";
import { useKeyboardUp } from "@/lib/keyboard-up";

/** How big Demos is on a page's key: as big as this, or as there is room for. */
export const HIS = "min(270px, 72cqw, 97.9cqh)";

/** What the last of these pages was called. */
let lastTitle: string | null = null;

/**
 * A page of signing in. It is a flow (DESIGN.md, section 5), like the first run
 * and the recording that brings most people here: words at the top left, one
 * thing under them, and what there is to press at the foot, where the last
 * screen's key was. So an account is asked for, and answered, without the page
 * ever turning into another app's.
 *
 *   foot    what there is to press. It stands where every key does.
 *   him     who is standing on it: as big as the room the words leave him, and he
 *           goes down with it (components/demos/OnKey.tsx is the same thing on a
 *           page that is not a flow).
 *   after   a form has its key under what is typed, so a keyboard never covers it.
 *           This is what else there is, at the foot of the page while there is room
 *           for it and after the form when there is not.
 *
 * When one of these takes another's place (a form was sent, a link was read), the
 * heading takes the focus: a screen reader starts there, and Tab goes on to what comes
 * next. Never from under somebody who is typing.
 */
export function AuthPage({ title, line, onBack, children, foot, footHidden = false, him, after, busy = false }: {
  title: ReactNode;
  line?: ReactNode;
  /** none: there is nowhere to go back to, and its place is kept */
  onBack?: () => void;
  /** the one thing: a form, their record, a letter, Demos on his line */
  children?: ReactNode;
  foot?: ReactNode;
  /** it is coming, and its place is kept until it can be pressed */
  footHidden?: boolean;
  him?: ReactNode;
  after?: ReactNode;
  /** the page does not know yet what it is */
  busy?: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const was = lastTitle;
    lastTitle = heading.current?.textContent ?? null;
    if (was === null || was === lastTitle || document.activeElement instanceof HTMLInputElement) return;
    heading.current?.focus({ preventScroll: true });
  });
  const keys = useKeys();
  const words = (
    <>
      <h1 ref={heading} tabIndex={-1} className="under flex-none outline-none!">{title}</h1>
      {line ? <div className="tip flex-none">{line}</div> : null}
      {children}
    </>
  );
  return (
    <Flow data-wide="" data-look="auth" data-typing={keys ? "" : undefined} aria-busy={busy || undefined} style={keys ? { height: `calc(100dvh - ${keys}px)` } : undefined}>
      <FlowBar onBack={onBack} />
      {him ? (
        <>
          <div className="auth-words">{words}</div>
          <div className="on-key fills shelf"><span className="on-key-him">{him}</span>{foot}</div>
        </>
      ) : (
        <>
          <FlowBody style={after ? { paddingBottom: "calc(16px + var(--safe-b))" } : undefined}>{words}{after ? <div className="auth-after">{after}</div> : null}</FlowBody>
          {foot ? <Foot hidden={footHidden}>{foot}</Foot> : null}
        </>
      )}
    </Flow>
  );
}

/**
 * How tall the keyboard is, while it is up. It lies over the foot of the phone
 * and the page never hears of it, so the page stands on it instead: its key is
 * just over the keys, and what is between gives up the room.
 */
function useKeys(): number {
  const up = useKeyboardUp();
  const [tall, setTall] = useState(0);
  useEffect(() => {
    const visual = window.visualViewport;
    if (!up || !visual) return setTall(0);
    const read = () => setTall(Math.max(0, Math.round(window.innerHeight - visual.height)));
    read();
    visual.addEventListener("resize", read);
    return () => visual.removeEventListener("resize", read);
  }, [up]);
  useEffect(() => {
    if (!tall) return;
    /* An iPhone slides a page up to show a field, and leaves it there: this one has already made room. */
    window.scrollTo(0, 0);
    const on = document.activeElement;
    if (!(on instanceof HTMLInputElement)) return;
    on.form?.querySelector("[type='submit']")?.scrollIntoView({ block: "nearest" });
    on.scrollIntoView({ block: "nearest" });
  }, [tall]);
  return tall;
}
