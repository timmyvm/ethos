"use client";

import type { ReactNode } from "react";
import { haptic } from "@/lib/haptics";
import { useRovingRadio } from "@/lib/use-roving-radio";

/**
 * One of a few, side by side (Settings' theme, the Log's switch, Voice or
 * Video), or in rows of `columns` where there are more of them (the reminder's
 * hours). Each is a small answer: it has a lip, and the one that is on has
 * changed colour, not height. A radio group: one stop for Tab, arrows inside.
 */
interface SegmentedOption<T> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
}

export function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
  size = "md",
  columns,
  className = "",
}: {
  /** Names the group for screen readers. */
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T | null;
  onChange: (v: T) => void;
  size?: "md" | "lg";
  /** how many stand side by side; all of them unless said */
  columns?: number;
  className?: string;
}) {
  const values = options.map((o) => o.value);
  const off = (v: T) => !!options.find((o) => o.value === v)?.disabled;
  const { getItemProps } = useRovingRadio({ values, value, onChange, isDisabled: off });

  return (
    <div
      role="radiogroup"
      aria-label={label}
      data-size={size}
      className={`segmented ${className}`}
      style={{ "--segments": columns ?? options.length } as React.CSSProperties}
    >
      {options.map((o, i) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          aria-disabled={o.disabled || undefined}
          onClick={(e) => {
            if (o.disabled) return;
            /* A finger's change is felt as a selection (#571): the Log
               switch, the theme, Voice or Video. The arrow keys choose
               through useRovingRadio, unfelt, as a keyboard is. */
            if (o.value !== value && e.detail !== 0) haptic("select");
            onChange(o.value);
          }}
          {...getItemProps(i)}
          style={{ "--i": i } as React.CSSProperties}
          className="segmented-option"
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
