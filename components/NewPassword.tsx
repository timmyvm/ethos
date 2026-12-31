"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type Ref, type RefObject } from "react";
import { Sentences } from "@/components/auth/Sentences";
import { MIN_PASSWORD, COMMON_LINE, passwordState, progress } from "@/lib/password";
import { curly } from "@/lib/typeset";

/** The rule, said once, under the field, before anybody types. Never as the placeholder, which goes at the first keystroke. */
export const PASSWORD_HELP = `${MIN_PASSWORD} characters or more. A phrase you’ll remember works.`;

/** What the key of its form says for as long as it is down (components/press/Key.tsx `wants`): it counts down as they type, and with nothing left to count it is up. */
export function passwordWants(password: string, email = ""): string {
  const state = passwordState(password, email), left = MIN_PASSWORD - password.length;
  return state === "empty" ? "Write a password" : state === "common" ? "Pick another password" : left === 1 ? "1 more letter" : `${left} more letters`;
}

/**
 * A new password's field and the line under it (#462). Sign-up, the page an email's
 * link opens and Settings share it.
 *
 *  - Closure: the field's own line draws itself round it as the password grows, in
 *    ink, and is one whole shape at the length rule. Then it is done: the line is as heavy as the one round an answer
 *    that is chosen, and under it the rule is ticked off: "That'll do." No "weak", no "strong", and no green, which is
 *    for what went up.
 *  - Reward early, punish late: it grows from the first letter; "too short" is
 *    never said while anybody is typing. The key says how many letters are left.
 *  - Inline validation: a password everyone tries first is said at once, in red,
 *    line and words both, because typing more will not fix it.
 *  - One answer at a time: whatever has gone wrong, the words under it and its line go
 *    red in the same frame, and never the one without the other.
 *
 * The line runs clockwise from the top left on top of the field's own 2px one. Its
 * length is the rounded rectangle's perimeter, measured, because `pathLength` on a
 * basic shape is not drawn the same in every browser.
 */
export function NewPasswordField({
  value,
  onChange,
  email = "",
  inputRef,
  error,
  help,
}: {
  value: string;
  onChange: (value: string) => void;
  /** The account's email, so the password is not that either. */
  email?: string;
  inputRef?: Ref<HTMLInputElement>;
  /** The key was pressed and it did not go through: it stands where the rule did, so nothing moves. */
  error?: ReactNode;
  /** The rule, said before anyone types. */
  help: string;
}) {
  const state = passwordState(value, email);
  const box = useRef<HTMLDivElement>(null);
  const [perimeter, setPerimeter] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      // The middle of a 2px line runs 1px in.
      const w = el.clientWidth - 2;
      const h = el.clientHeight - 2;
      const r = Math.min(ROUND, w / 2, h / 2);
      setPerimeter(Math.max(0, 2 * (w + h) - 8 * r + 2 * Math.PI * r));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const share = state === "good" ? 1 : progress(value);
  const field = useRef<HTMLInputElement | null>(null);
  const [shown, setShown] = useHidOnSubmit(field);

  return (
    <>
      <div ref={box} className="new-password relative mt-1.5" data-state={state} data-wrong={error ? "" : undefined}>
        <input
          ref={(el) => {
            field.current = el;
            setRef(inputRef, el);
          }}
          id="password"
          name="password"
          type={shown ? "text" : "password"}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="new-password"
          enterKeyHint="go"
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!error || state === "common" || undefined}
          aria-describedby={error ? "password-wrong" : "password-help"}
          className="field pr-20!"
        />
        <ShowPassword shown={shown} onToggle={() => setShown(!shown)} />
        <svg aria-hidden className="new-password-line" data-measured={perimeter > 0 || undefined}>
          <rect x="0" y="0" width="100%" height="100%" rx={ROUND} fill="none" strokeWidth="2" strokeLinecap="round" style={{ strokeDasharray: perimeter, strokeDashoffset: perimeter * (1 - share) }} />
        </svg>
      </div>
      <p id={error ? "password-wrong" : "password-help"} role={error ? "alert" : undefined} aria-live={error ? undefined : "polite"} data-state={error ? "common" : state} className="new-password-help">
        {/* the longest thing it says holds its place, so the key under it never moves */}
        <span aria-hidden="true" className="invisible"><Sentences>{curly(help)}</Sentences></span>
        <span>
          {state === "good" && !error ? <svg aria-hidden="true" viewBox="0 0 15 12" className="land"><path d="M2 6.4 5.6 10 13 2" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg> : null}
          {error ?? (state === "good" ? "That’ll do." : <Sentences>{curly(state === "common" ? COMMON_LINE : help)}</Sentences>)}
        </span>
      </p>
    </>
  );
}

/**
 * A password they have already, on the two forms that ask for it. What is said under it, the way
 * to a new one or why this one did not work, is `password-under`, and the form has it after its
 * key (components/AuthForm.tsx).
 */
export function PasswordField({ value, onChange, inputRef, wrong }: { value: string; onChange: (value: string) => void; inputRef: RefObject<HTMLInputElement | null>; wrong: boolean }) {
  const [shown, setShown] = useHidOnSubmit(inputRef);
  return (
    <div className="relative mt-1.5">
      <input
        ref={inputRef}
        id="password"
        name="password"
        type={shown ? "text" : "password"}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        autoComplete="current-password"
        enterKeyHint="go"
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={wrong || undefined}
        aria-describedby={wrong ? "password-under" : undefined}
        className="field pr-20!"
      />
      <ShowPassword shown={shown} onToggle={() => setShown(!shown)} />
    </div>
  );
}

/** The field's corner is 12 (`.field`), and the middle of its line is 1 in from it. */
const ROUND = 11;

/** Puts an element into a ref of either kind. */
function setRef<T>(ref: Ref<T> | undefined, value: T | null) {
  if (typeof ref === "function") ref(value);
  else if (ref) (ref as RefObject<T | null>).current = value;
}

/**
 * Whether the password is shown, put back to dots when its form is sent,
 * so a password manager sees a password field when it offers to save it.
 */
export function useHidOnSubmit(field: RefObject<HTMLInputElement | null>): [boolean, (v: boolean) => void] {
  const [shown, setShown] = useState(false);
  // Read each render: a sign-in form grows its password field later.
  const form = field.current?.form ?? null;
  useEffect(() => {
    if (!form) return;
    const hide = () => setShown(false);
    form.addEventListener("submit", hide);
    return () => form.removeEventListener("submit", hide);
  }, [form]);
  return [shown, setShown];
}

/**
 * Show / Hide, inside a password field's right edge (#463, Timothy: "make sure it
 * has a show password button"), on every password field the app has. The word is
 * the button, as iOS's own fields say it: as tall as the field, and named "Show
 * password" so "Tap Show" finds it. A press never takes the focus from the field,
 * so the keyboard stays up and the caret stays where it was.
 */
export function ShowPassword({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      data-show-password=""
      aria-label={shown ? "Hide password" : "Show password"}
      aria-pressed={shown}
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={(e) => e.preventDefault()}
      onClick={onToggle}
      className="absolute inset-y-0 right-0 z-[1] grid min-w-11 place-items-center px-4 text-link"
    >
      {shown ? "Hide" : "Show"}
    </button>
  );
}
