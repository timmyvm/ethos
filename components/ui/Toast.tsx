"use client";

import { useEffect, useRef, useState } from "react";
import { Strip } from "@/components/ui/Strip";
import { isAppleKeyboard, isTyping, modOnly, shortcutLabel } from "@/lib/keys";

/**
 * What they have just done, and taking it back: one line saying what happened and one
 * Undo, on the strip that comes out from behind the tabs (components/ui/Strip.tsx). A
 * thing that can be taken back happens at once, with no "are you sure".
 *
 * It stands for as long as they are on the page. It used to go after six seconds, which
 * is longer than most people need and shorter than the person who pressed the wrong thing
 * and is looking for what it did. Leaving the page is letting it go, and so is pulling
 * the strip down behind the tabs. ⌘Z (Ctrl Z) undoes from anywhere on the page that is
 * not a field.
 *
 * The caller keys it by the action, so a second action replaces the first's offer.
 */
export function UndoToast({ message, line, onUndo, onDone }: {
  message: string;
  /** what is not done yet, where something is not */
  line?: string;
  onUndo: () => void;
  /** The offer has been let go of: the caller forgets it. Leaving the page is the caller's own to notice. */
  onDone: () => void;
}) {
  const [apple, setApple] = useState<boolean | null>(null);
  const undo = useRef(onUndo);
  useEffect(() => { undo.current = onUndo; });
  useEffect(() => setApple(isAppleKeyboard()), []);
  useEffect(() => {
    if (apple === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "z" || !modOnly(e, apple) || isTyping(e.target)) return;
      e.preventDefault();
      undo.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [apple]);
  const says = <>Undo{apple !== null ? <kbd aria-hidden className="toast-key">{shortcutLabel("Z", apple)}</kbd> : null}</>;
  return <Strip now stays look="undo" title={message} line={line} act={{ says, onPress: onUndo }} onGone={onDone} />;
}
