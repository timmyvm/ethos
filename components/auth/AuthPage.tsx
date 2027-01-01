"use client";

import { useEffect, useRef, useState, type AnimationEvent, type FormEvent, type ReactNode } from "react";
import { RecordBooth } from "@/components/auth/Made";
import type { Theirs } from "@/components/auth/theirs";
import { Sentences } from "@/components/auth/Sentences";
import { Flow, FlowBar } from "@/components/press/Flow";
import { useKeyboardUp } from "@/lib/keyboard-up";

/** How wide he is, standing on a page's key in front of its booth: as large as he is drawn anywhere, or as much of that as there is room for with some of the booth over his ears (app/look/front.css `.booth-him`). */
export const HIS = "var(--w, 200px)";

/** What the last of these pages was called. */
let lastTitle: string | null = null;

/**
 * The page of any form, and of whatever a form, a link or another company came to.
 *
 *   <AuthPage title="Change email" line="I’ll send a link to it." onBack={back} onSubmit={send}
 *     foot={<Key type="submit" wants="Write your email" disabled={!email} busy={busy}>Send the link</Key>}>
 *     <Field id="email" label="New email" type="email" value={email} onChange={…} error={wrong} />
 *   </AuthPage>
 *
 * It is a flow (DESIGN.md, section 5): it has the whole phone and no tabs, wherever it is
 * opened from. The words are at the top left and what is typed is under them. The key is at
 * the foot, 50 from the bottom of the phone, where the last screen's was; and while a
 * keyboard is up it sits on that.
 *
 *   children  the fields, 16 apart, and anything small that belongs to them
 *   foot      the key. Then what else there is, in quiet words: one thing, never two. A second
 *             way to do it goes over the key, as a `plain` one.
 *   theirs    whose record is in the booth, which every one of these pages has in all the room
 *             that is left (`RecordBooth`, components/auth/Made.tsx): `reading` where that is not
 *             known yet, and with neither it is a full one
 *   stands    who is in front of it, on the key, and goes down and comes up with it: only where
 *             something happened (a letter went, a link was read). `held`: he is holding their
 *             record up
 *   by        something they should know, beside whoever stands there and over the key
 *   onSubmit  there is something to send, so the page is a <form> and its key sends it
 *
 * When one of these takes another's place (a form was sent, a link was read), the
 * heading takes the focus: a screen reader starts there, and Tab goes on to what comes
 * next. Never from under somebody who is typing.
 */
export function AuthPage({ title, line, onBack, children, foot, theirs = null, reading = false, stands, held = false, by, busy = false, onSubmit, onAnimationStart }: {
  title: ReactNode;
  line?: ReactNode;
  /** none: there is nowhere to go back to, and its place is kept */
  onBack?: () => void;
  children?: ReactNode;
  foot?: ReactNode;
  theirs?: Theirs | null;
  reading?: boolean;
  stands?: ReactNode;
  held?: boolean;
  by?: ReactNode;
  /** the page does not know yet what it is */
  busy?: boolean;
  onSubmit?: (e: FormEvent<HTMLFormElement>) => void;
  onAnimationStart?: (e: AnimationEvent<HTMLFormElement>) => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const was = lastTitle;
    lastTitle = heading.current?.textContent ?? null;
    if (was === null || was === lastTitle || document.activeElement instanceof HTMLInputElement) return;
    heading.current?.focus({ preventScroll: true });
  });
  const keys = useKeys();
  const [room, setRoom] = useState<HTMLElement | null>(null);
  const under = useUnder(room);
  return (
    /* always a form, so that a page with something to type in is the same page going on, and whoever stands on its key is the same one */
    <form onSubmit={onSubmit ?? stop} onAnimationStart={onAnimationStart} noValidate>
    <Flow data-wide="" data-halves="" data-look="auth" data-typing={keys ? "" : undefined} aria-busy={busy || undefined} style={keys ? { height: `calc(100dvh - ${keys}px)` } : undefined}>
      <FlowBar onBack={onBack} />
      <div className="auth-words">
        <h1 ref={heading} tabIndex={-1} className="under outline-none!">{title}</h1>
        {line ? <div className="tip"><Sentences>{line}</Sentences></div> : null}
        {children ? <div className="auth-fields rise">{children}</div> : null}
      </div>
      <div className="on-key fills shelf" data-over={onSubmit ? "form" : undefined} data-by={by ? "" : undefined} data-ruled={under ? "" : undefined}>
        {by ? <p className="on-key-by">{by}</p> : null}
        <span ref={setRoom} className="on-key-him"><RecordBooth theirs={theirs} reading={reading} him={stands} held={held} /></span>
        {foot}
      </div>
    </Flow>
    </form>
  );
}
const stop = (e: FormEvent) => e.preventDefault();

/** Whether what is typed runs on under the key, and then the foot draws its line: it does once there is no room left for anybody between the two. */
function useUnder(room: HTMLElement | null): boolean {
  const [under, setUnder] = useState(false);
  useEffect(() => {
    if (!room) return;
    const look = () => setUnder(room.clientHeight < 1);
    const watch = new ResizeObserver(look);
    watch.observe(room);
    look();
    return () => watch.disconnect();
  }, [room]);
  return under;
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
    if (on instanceof HTMLInputElement) on.scrollIntoView({ block: "nearest" });
  }, [tall]);
  return tall;
}
