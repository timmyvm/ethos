"use client";

import type { InputHTMLAttributes, ReactNode, Ref } from "react";

/**
 * Somewhere to type (DESIGN.md, section 5): its name over it, one flat field,
 * and under it either what helps or what is wrong. Never both, and never a box
 * round any of it. Red is only ever the words under a field and that field's own
 * line, and only once somebody has pressed the key: nobody is told off while
 * they are still typing.
 *
 * `aside` stands at the right end of the name ("Forgot?"). `end` lies inside the
 * field at its right end ("Show"). `children` is for a field that is a part of
 * its own (components/NewPassword.tsx): it takes the input's place, and brings
 * the space over it.
 */
export function Field({ id, label, named = false, help, error, aside, end, children, ref, className = "", ...input }: Omit<InputHTMLAttributes<HTMLInputElement>, "id"> & {
  id: string;
  label: string;
  /** what it stands on has said its name in big words already: the label is there, and only read out */
  named?: boolean;
  help?: ReactNode;
  error?: ReactNode;
  aside?: ReactNode;
  end?: ReactNode;
  children?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}) {
  const under = error ? `${id}-wrong` : help ? `${id}-help` : undefined;
  return (
    <div className={className}>
      <div className={named ? "sr-only" : `flex items-baseline justify-between gap-3 ${children ? "" : "pb-1.5"}`}>
        <label htmlFor={id} className="text-caption font-bold">{label}</label>
        {aside}
      </div>
      {children ?? (
        <div className="relative">
          <input ref={ref} id={id} {...input} aria-invalid={error ? true : undefined} aria-describedby={under} className={`field ${end ? "pr-20!" : ""}`} />
          {end}
        </div>
      )}
      {error ? <p id={`${id}-wrong`} role="alert" className="pt-2 text-caption text-pretty text-bad-ink">{error}</p> : help ? <p id={`${id}-help`} className="pt-2 text-caption text-pretty text-ink-2">{help}</p> : null}
    </div>
  );
}
