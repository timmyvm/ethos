"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { TapTick } from "@/components/ui/TapTick";
import { appleSignInHere, signInWithApple, type AppleMode } from "@/lib/apple-auth";
import { landAfterAuth } from "@/lib/auth-landing";
import { haptic } from "@/lib/haptics";

/**
 * Sign in with Apple's button (plan C2; design.md B5), inside the iPhone
 * app only, above Google's wherever Google's is (4.8).
 *
 * Apple's rules for a custom button
 * (developer.apple.com/design/human-interface-guidelines/sign-in-with-apple),
 * since this one is HTML in the web view and App Review evaluates it:
 *  - no smaller than the other sign-in buttons: Google's 48px pill
 *    (components/AuthForm.tsx `GOOGLE_BUTTON`), the same width, and
 *    never below the first screen;
 *  - black with a white logo and title on a light ground, white with a
 *    black logo and title on a dark one;
 *  - the title is "Continue with Apple", one of the three Apple allows,
 *    and it never changes while the button is held;
 *  - the title's size keeps the system's proportion, which Apple says a
 *    custom button "need[s] to use": 43% of the button's height, so 20px
 *    on 48 (the type scale's 20, `text-lead`), at every width;
 *  - the logo is Apple's own artwork, at the button's full height
 *    (`AppleLogo`), never cropped and never drawn by us; its file's own
 *    padding is the margin before and after it;
 *  - at least a tenth of the height (5px) between the title and the
 *    right edge. The pill has no side padding of its own, and where it
 *    is under 260 wide (the sign-in card on a 320 phone, 238) it wears
 *    Apple's small logo in place of the medium one ("Logos are available
 *    in small, medium, and large sizes"), so the title keeps one line and
 *    clears the pill's round end: the logo's 26, the title's 198, 14 spare.
 */
export const APPLE_BUTTON =
  "press relative @container font-display flex min-h-12 w-full items-center justify-center rounded-tap bg-black text-lead font-semibold text-white dark:bg-white dark:text-black";

/**
 * Apple's logo, as Apple's own Sign in with Apple button draws it
 * (appleid.cdn-apple.com, appleid.auth.js 1: the logo files for a 44pt
 * button, each glyph in its box with the box's padding, never cropped).
 * Drawn at the button's full height, in the title's colour. A brand mark,
 * not an app icon, so it lives here and not in components/Icon.tsx (the
 * one-set rule covers our own marks), as Google's G does. `medium`: the
 * 31 by 44 box; `small`: the 24 by 44 one.
 */
export function AppleLogo({ height = 48, size = "medium", className = "" }: { height?: number; size?: "medium" | "small"; className?: string }) {
  const box = size === "small" ? 24 : 31;
  return (
    <svg
      aria-hidden
      data-apple-logo
      height={height}
      width={(height * box) / 44}
      viewBox={`0 0 ${box} 44`}
      className={`shrink-0 ${className}`}
    >
      <path fill="currentColor" d={size === "small" ? SMALL : MEDIUM} />
    </svg>
  );
}

/* The two logo paths, from the same file. */
const SMALL =
  "M12.2337427,16.9879688 C12.8896607,16.9879688 13.7118677,16.5445313 14.2014966,15.9532812 C14.6449341,15.4174609 14.968274,14.6691602 14.968274,13.9208594 C14.968274,13.8192383 14.9590357,13.7176172 14.9405591,13.6344727 C14.2107349,13.6621875 13.3330982,14.1241016 12.8065162,14.7430664 C12.3907935,15.2142188 12.012024,15.9532812 12.012024,16.7108203 C12.012024,16.8216797 12.0305005,16.9325391 12.0397388,16.9694922 C12.0859302,16.9787305 12.1598365,16.9879688 12.2337427,16.9879688 Z M9.92417241,28.1662891 C10.8202857,28.1662891 11.2175318,27.5658008 12.3353638,27.5658008 C13.4716724,27.5658008 13.721106,28.1478125 14.7188404,28.1478125 C15.6980982,28.1478125 16.3540162,27.2424609 16.972981,26.3555859 C17.6658521,25.339375 17.9522388,24.3416406 17.9707154,24.2954492 C17.9060474,24.2769727 16.0306763,23.5101953 16.0306763,21.3576758 C16.0306763,19.491543 17.5088013,18.6508594 17.5919459,18.5861914 C16.612688,17.1819727 15.1253248,17.1450195 14.7188404,17.1450195 C13.6194849,17.1450195 12.7233716,17.8101758 12.1598365,17.8101758 C11.5501099,17.8101758 10.7463794,17.1819727 9.79483648,17.1819727 C7.98413335,17.1819727 6.14571538,18.6785742 6.14571538,21.5054883 C6.14571538,23.2607617 6.8293482,25.1176563 7.67003179,26.3186328 C8.39061773,27.3348438 9.01882085,28.1662891 9.92417241,28.1662891 Z";
const MEDIUM =
  "M15.7099491,14.8846154 C16.5675461,14.8846154 17.642562,14.3048315 18.28274,13.5317864 C18.8625238,12.8312142 19.2852829,11.852829 19.2852829,10.8744437 C19.2852829,10.7415766 19.2732041,10.6087095 19.2490464,10.5 C18.2948188,10.5362365 17.1473299,11.140178 16.4588366,11.9494596 C15.9152893,12.56548 15.4200572,13.5317864 15.4200572,14.5222505 C15.4200572,14.6671964 15.4442149,14.8121424 15.4562937,14.8604577 C15.5166879,14.8725366 15.6133185,14.8846154 15.7099491,14.8846154 Z M12.6902416,29.5 C13.8618881,29.5 14.3812778,28.714876 15.8428163,28.714876 C17.3285124,28.714876 17.6546408,29.4758423 18.9591545,29.4758423 C20.2395105,29.4758423 21.0971074,28.292117 21.9063891,27.1325493 C22.8123013,25.8038779 23.1867451,24.4993643 23.2109027,24.4389701 C23.1263509,24.4148125 20.6743484,23.4122695 20.6743484,20.5979021 C20.6743484,18.1579784 22.6069612,17.0588048 22.7156707,16.974253 C21.4353147,15.1382708 19.490623,15.0899555 18.9591545,15.0899555 C17.5217737,15.0899555 16.3501271,15.9596313 15.6133185,15.9596313 C14.8161157,15.9596313 13.7652575,15.1382708 12.521138,15.1382708 C10.1536872,15.1382708 7.75,17.0950413 7.75,20.7911634 C7.75,23.0861411 8.64383344,25.513986 9.74300699,27.0842339 C10.6851558,28.4129053 11.5065162,29.5 12.6902416,29.5 Z";

/**
 * Whether this page draws the Apple button: in the app, on a build whose
 * plugin can sign in with Apple, unless fallback A is on. Read before
 * paint after hydration, as `useNativeApp` reads the app, so the button
 * is there on the first frame the app shows and a browser never sees it.
 */
export function useAppleSignInHere(): boolean {
  const [here, setHere] = useState(false);
  useLayoutEffect(() => setHere(appleSignInHere()), []);
  return here;
}

/**
 * The button's state, shared by the welcome's account ask, the sign-up
 * and sign-in cards and the callback's taken screen, as
 * `useGoogleSignIn` is Google's. A tap holds the button (no second sheet)
 * until Apple answers; signed in, the page goes where Google's return
 * goes (`landAfterAuth`: the introduction for an account that has not
 * done it, else `next`), saying once whether the account was made now.
 * A cancel gives the button back and says nothing; a failure says a line.
 * When the Apple Account turns out to be another Ethos account's, the
 * line says so and the next tap signs in to it.
 */
export function useAppleSignIn(mode: AppleMode, next: string | null = null) {
  const here = useAppleSignInHere();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const taken = useRef(false);

  const start = useCallback(async () => {
    if (pending) return;
    setError(null);
    setPending(true);
    const r = await signInWithApple(taken.current ? "signin" : mode, next);
    if (r.status === "signedIn") {
      // Held until the page goes.
      window.location.href = await landAfterAuth(next, r.fresh ? "created" : "signedIn");
      return;
    }
    setPending(false);
    if (r.status === "failed") {
      if (r.taken) taken.current = true;
      setError(r.error);
      haptic("error");
    } else if (r.status === "unavailable") {
      setError("Sign in with Apple isn't available in this version of the app.");
    }
  }, [pending, mode, next]);

  return { here, pending, error, start };
}

/** The button itself. Held, never greyed, while Apple's sheet is up (#307's rule for Google's). */
export function AppleButton({
  pending,
  onPress,
  disabled = false,
  className = "",
  describedBy,
}: {
  pending: boolean;
  onPress: () => void;
  /** The email form is sending: no second way in starts meanwhile (Google's rule). */
  disabled?: boolean;
  className?: string;
  describedBy?: string;
}) {
  return (
    <button
      type="button"
      data-apple-button
      onClick={() => {
        if (!pending) onPress();
      }}
      disabled={disabled}
      aria-busy={pending || undefined}
      aria-describedby={describedBy}
      className={`${APPLE_BUTTON} disabled:cursor-not-allowed ${className}`}
    >
      <AppleLogo className="@max-[16.25rem]:hidden" />
      <AppleLogo size="small" className="hidden @max-[16.25rem]:block" />
      <span className="whitespace-nowrap pr-[5px]">Continue with Apple</span>
      {!pending && !disabled && <TapTick />}
    </button>
  );
}
