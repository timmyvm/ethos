"use client";

import { useCallback, useLayoutEffect, useState } from "react";
import { CompanyKey } from "@/components/auth/CompanyKey";
import { appleSignInHere, signInWithApple, type AppleMode } from "@/lib/apple-auth";
import { landAfterAuth } from "@/lib/auth-landing";
import { haptic } from "@/lib/haptics";

/**
 * Sign in with Apple's button (plan C2), inside the iPhone app only, above
 * Google's wherever Google's is (4.8).
 *
 * Apple's rules for a custom one
 * (developer.apple.com/design/human-interface-guidelines/sign-in-with-apple, read
 * again on 23 Dec 2026), since App Review evaluates it:
 *  - no smaller than the other ways in, and never below the first screen: the
 *    same 44 face as Google's and ours, the same width;
 *  - black with a white logo and title on a light ground, white with black ones
 *    on a dark one;
 *  - the title is one of the three they allow, set at 43% of the button's height
 *    (19 on 44, which is what our keys say their words at), and it never changes;
 *  - the logo is their artwork, as tall as the button, never cropped and never
 *    drawn by us (`AppleLogo`): its own padding is the space round it;
 *  - at least 8% of the button's width between the title and its right edge;
 *  - what may be ours is named: the corner, "the button bezel and shadow". That is
 *    the lip it goes down on (`.apple-key`), the one thing on it that is neither
 *    black nor white, because a lip nobody can see says nothing.
 */
const APPLE_BUTTON = "key apple-key";

/**
 * Apple's logo, as Apple's own Sign in with Apple button draws it
 * (appleid.cdn-apple.com, appleid.auth.js 1: the logo file for a 44pt button, the
 * glyph in its 31 by 44 box with the box's padding, never cropped), in the title's
 * colour. A brand mark and not a picture of ours, so it lives here, as Google's G
 * does with its button.
 */
function AppleLogo() {
  return <svg aria-hidden="true" data-apple-logo="" width="31" height="44" viewBox="0 0 31 44" className="flex-none"><path fill="currentColor" d={LOGO} /></svg>;
}
const LOGO =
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
 * The button's state, shared by the ask after a first recording, the
 * sign-up and sign-in pages and the callback's taken screen, as
 * `useGoogleSignIn` is Google's. A tap holds the button (no second sheet)
 * until Apple answers; signed in, the page goes where Google's return
 * goes (`landAfterAuth`: the introduction for an account that has not
 * done it, else `next`), saying once whether the account was made now.
 * A cancel gives the button back and says nothing; a failure says a line.
 */
export interface AppleWay { /** it is offered on this phone */ here: boolean; pending: boolean; error: string | null; start: () => Promise<void> }
export function useAppleSignIn(mode: AppleMode, next: string | null = null): AppleWay {
  const here = useAppleSignInHere();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = useCallback(async () => {
    if (pending) return;
    setError(null);
    setPending(true);
    const r = await signInWithApple(mode);
    if (r.status === "signedIn") {
      // Held until the page goes.
      window.location.href = await landAfterAuth(next, r.fresh ? "created" : "signedIn");
      return;
    }
    setPending(false);
    if (r.status === "failed") {
      setError(r.error);
      haptic("error");
    } else if (r.status === "unavailable") {
      setError("Sign in with Apple isn’t available in this version of the app.");
    }
  }, [pending, mode, next]);

  return { here, pending, error, start };
}

/** The button itself. Held down, never greyed, while Apple's sheet is up (#307's rule for Google's). */
export function AppleButton({ pending, onPress, disabled = false, describedBy }: { pending: boolean; onPress: () => void; /** another way in has been pressed */ disabled?: boolean; describedBy?: string }) {
  return (
    <CompanyKey data-apple-button="" className={APPLE_BUTTON} pending={pending} disabled={disabled} onPress={onPress} describedBy={describedBy}>
      <span className="way-in"><AppleLogo /><span>Continue with Apple</span></span>
    </CompanyKey>
  );
}
