"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Tick } from "@/components/press/icons";
import { Strip } from "@/components/ui/Strip";
import { NOTE_EVENT, takeAuthNote, type NoteWords } from "@/lib/auth-landing";
import { DURATION } from "@/lib/motion";
import { curly } from "@/lib/typeset";

/** Long enough to read twice, short enough to be gone before the first tap. */
const AUTH_NOTE_MS = 4000;

/**
 * What a sign-in did, said once on the page it landed on (#497): "You're signed in" or
 * "Account created", and under it what they had recorded before it, if that came with them
 * (lib/auth-landing.ts). It is news like any other, so it is on the one strip there is for
 * news, over the tabs (components/ui/Strip.tsx): what they signed in to see, their number and
 * their days, is at the top and nothing lies over it.
 *
 * The page an account lands on first may have no tabs for a strip to come out from behind
 * (the landing, the recorder). There it comes down over that page's own bar and goes back up.
 *
 * A reload says nothing, since the note is taken as it is read.
 */
export function AuthNote() {
  const [note, setNote] = useState<(NoteWords & { tabs: boolean; at: number }) | null>(null);

  const path = usePathname();

  /* Taking it empties it, so a second look (React asks twice in development) leaves the first one's answer alone. Never on a page of signing in: a browser that keeps nothing goes on from there without loading a page again (components/AuthForm.tsx), and it is said on the one it goes to. */
  useEffect(() => {
    const say = () => {
      if (document.querySelector('.flow[data-look="auth"]')) return;
      const left = takeAuthNote();
      if (left) setNote({ ...left, tabs: !!document.querySelector("nav.tabs"), at: performance.now() });
    };
    say();
    window.addEventListener(NOTE_EVENT, say);
    return () => window.removeEventListener(NOTE_EVENT, say);
  }, [path]);

  const gone = useCallback(() => setNote(null), []);
  return note?.tabs
    ? <Strip key={note.at} look="signed-in" title={curly(note.title)} line={note.line && curly(note.line)} onGone={gone} />
    : <FromTheTop note={note} onGone={gone} />;
}

/** The polite status is in the page from the first paint and the line arrives in it, so a screen reader says it. */
function FromTheTop({ note, onGone }: { note: NoteWords | null; onGone: () => void }) {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (!note) return;
    setLeaving(false);
    const go = window.setTimeout(() => setLeaving(true), AUTH_NOTE_MS);
    const over = window.setTimeout(onGone, AUTH_NOTE_MS + DURATION.base);
    return () => { window.clearTimeout(go); window.clearTimeout(over); };
  }, [note, onGone]);
  return (
    <div className="toast-dock" data-at="top" role="status">
      {note ? (
        <div className="toast" data-note="" data-leaving={leaving || undefined}>
          <Tick size={18} />
          <span className="toast-text">{curly(note.title)}{note.line ? <small>{curly(note.line)}</small> : null}</span>
        </div>
      ) : null}
    </div>
  );
}
