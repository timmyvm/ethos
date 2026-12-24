"use client";

import type { ReactNode } from "react";
import { useSecondTap } from "@/components/press/second-tap";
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
  const second = useSecondTap();
  return (
    <button
      type="button"
      {...rest}
      className={className}
      aria-disabled={disabled || undefined}
      aria-busy={pending || undefined}
      aria-describedby={describedBy}
      onClick={(e) => {
        if (pending || disabled || second(e)) return e.preventDefault();
        onPress();
      }}
    >
      {children}
      {pending || disabled ? null : <TapTick />}
    </button>
  );
}
