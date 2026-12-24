"use client";

import { useEffect, useState } from "react";
import { Tick } from "@/components/press/icons";
import { NOTE_EVENT, takeAuthNote } from "@/lib/auth-landing";
import { DURATION } from "@/lib/motion";
import { curly } from "@/lib/typeset";

/** Long enough to read twice, short enough to be gone before the first tap. */
const AUTH_NOTE_MS = 4000;

/**
 * What a sign-in did, said once on the page it landed on (#497): "Signed
 * in to your account.", "That email already has an account, so you're
 * signed in." or "Account created.", and what they had recorded before it, if
 * that came with them (lib/auth-landing.ts). A strip across
 * the top, over that page's own bar and nothing under it, that goes back up
 * by itself: the strip over the tabs is for what somebody has just done
 * there, and the page an account lands on first may have no tabs. A reload
 * says nothing, since the note is taken as it is read.
 *
 * The polite status is in the page from the first paint and the line
 * arrives in it, so a screen reader says it.
 */
export function AuthNote() {
  const [note, setNote] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

  /* Taking it empties it, so a second look (React asks twice in development) leaves the first one's answer alone. */
  useEffect(() => {
    const say = () => {
      const left = takeAuthNote();
      if (left) { setLeaving(false); setNote(left); }
    };
    say();
    window.addEventListener(NOTE_EVENT, say);
    return () => window.removeEventListener(NOTE_EVENT, say);
  }, []);

  useEffect(() => {
    if (!note) return;
    const go = window.setTimeout(() => setLeaving(true), AUTH_NOTE_MS);
    const gone = window.setTimeout(() => setNote(null), AUTH_NOTE_MS + DURATION.base);
    return () => {
      window.clearTimeout(go);
      window.clearTimeout(gone);
    };
  }, [note]);

  return (
    <div className="toast-dock" data-at="top" role="status">
      {note && (
        <div className="toast" data-note="" data-leaving={leaving || undefined}>
          <Tick size={18} />
          <span className="toast-text">{curly(note)}</span>
        </div>
      )}
    </div>
  );
}
