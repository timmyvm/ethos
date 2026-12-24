"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { NEW_MS } from "@/components/press/still";
import { TapTick } from "@/components/ui/TapTick";

/**
 * Another company's sign-in button, standing in line with ours: their colours,
 * their mark and their words (components/AppleButton.tsx, components/GoogleButton.tsx),
 * on a key of our height and corner that goes down like every other.
 *
 * Pressed, it stays down and goes on saying what it says until they answer. The
 * three dots our own keys turn into are not theirs to wear, and Apple's title may
 * never change.
 */
export function CompanyKey({ className, pending, disabled = false, onPress, describedBy, children, ...rest }: { className: string; pending: boolean; disabled?: boolean; onPress: () => void; describedBy?: string; children: ReactNode; "data-apple-button"?: "" }) {
  /* As in components/press/Key.tsx: the second half of a double tap belongs to the screen before. */
  const born = useRef(0);
  useLayoutEffect(() => { born.current = performance.now(); }, []);
  return (
    <button
      type="button"
      {...rest}
      className={className}
      aria-disabled={disabled || undefined}
      aria-busy={pending || undefined}
      aria-describedby={describedBy}
      onClick={(e) => {
        if (pending || disabled || (e.detail > 0 && performance.now() - born.current < NEW_MS)) return e.preventDefault();
        onPress();
      }}
    >
      {children}
      {pending || disabled ? null : <TapTick />}
    </button>
  );
}
