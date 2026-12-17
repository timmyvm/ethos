"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { ActionRow, InfoRow, InfoRowSkeleton, LinkRow, PAGE_CLASS, Section } from "@/components/settings/Rows";
import { SaveProgress } from "@/components/settings/SaveProgress";
import { GoogleMark } from "@/components/AuthForm";
import { APPLE_BILLING, linkGoogle, setPasswordLine, signOutEverywhere } from "@/lib/account-settings";
import { GOOGLE_PENDING_MS, SETTINGS_ACCOUNT, signOutGuest } from "@/lib/auth";
import { googleOffered, linkAppleToAccount } from "@/lib/apple-auth";
import { useAppleSignInHere } from "@/components/AppleButton";
import { GuestSignOut, useAppleBilling } from "@/components/settings/GuestSignOut";
import { haptic } from "@/lib/haptics";
import { useNativeApp } from "@/lib/use-native";
import { useSocialBrowser } from "@/lib/use-in-app";
import { GOOGLE_IN_BROWSER } from "@/lib/in-app";
import { onBackWithoutFinishing } from "@/lib/google-taken";
import { SIGNED_OUT_HOME } from "@/lib/account-gate";
import { forgetPlanHint } from "@/lib/plan-hint";
import { forgetTesterHint } from "@/lib/tester-client";
import { prefersReducedMotion } from "@/lib/prefs";
import { useAccount } from "@/lib/use-account";

/**
 * Account (#479): the email, the password, the ways in, and signing out
 * of every device. Each is Supabase Auth's own (lib/account-settings.ts)
 * and each needs an account with an email; a guest session sees the
 * account ask instead, the way You asks.
 *
 * An account the guest login made for this device (docs/guest-login.md)
 * has none of those to change: its address is the server's, its password
 * nobody's, and it links nothing. It says what it is, and its Sign out
 * says first that signing out deletes it.
 *
 * Plan C2: Sign in with Apple is a way in beside Google's, above it,
 * "Apple, Linked" or "Link Apple" (in the app, where Apple's sheet can
 * open). Delete account stands at the foot, where Apple's reviewers look
 * for it ("typically ... in the app's account settings", [DEL]), and
 * opens Privacy and data's confirm; with an App Store plan that still
 * bills, the line under it says so (C10).
 */
export default function AccountPage() {
  const { account, reread } = useAccount();
  const native = useNativeApp();
  const appleHere = useAppleSignInHere();
  /* Another app's browser refuses Google (lib/in-app.ts `socialBrowser`),
     so its row would open a refusal: the line under the ways in says
     where Google works instead (review R1-6). Never in the shell. */
  const inApp = useSocialBrowser();
  const showGoogle = googleOffered(native) && inApp === null;
  const bills = useAppleBilling();
  const [linkingApple, setLinkingApple] = useState(false);
  const [appleError, setAppleError] = useState<string | null>(null);
  const [linking, setLinking] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [leaveError, setLeaveError] = useState<string | null>(null);
  const door = useRef<HTMLButtonElement>(null);
  const confirmCard = useRef<HTMLDivElement>(null);
  const keep = useRef<HTMLButtonElement>(null);

  /* The row gives itself back at the first sign the person is here
     without having finished at Google, as the sign-in buttons do: in the
     app, the sign-in sheet closed; anywhere, the page shown or refocused,
     or GOOGLE_PENDING_MS gone by (review, #570). */
  const stopWaiting = useRef<(() => void) | null>(null);
  useEffect(() => () => stopWaiting.current?.(), []);
  async function link() {
    setLinking(true);
    setLinkError(null);
    stopWaiting.current?.();
    stopWaiting.current = onBackWithoutFinishing(() => setLinking(false), GOOGLE_PENDING_MS);
    const r = await linkGoogle();
    // On success the browser is already on its way to Google, or the
    // app's sheet is up over this page.
    if (!r.ok) {
      stopWaiting.current?.();
      setLinking(false);
      setLinkError(r.error ?? "Google didn't open. Try again.");
    }
  }

  /* Apple's sheet over this page; linked, the row reads Linked. A cancel
     gives the row back and says nothing. */
  async function linkApple() {
    if (linkingApple) return;
    setLinkingApple(true);
    setAppleError(null);
    const r = await linkAppleToAccount();
    setLinkingApple(false);
    if (r.status === "linked") reread();
    else if (r.status === "failed") {
      setAppleError(r.error);
      haptic("error");
    } else if (r.status === "unavailable") setAppleError("Sign in with Apple isn't available in this version of the app.");
  }

  /* The confirm opens in view, its way back first and focused (#445). */
  function ask() {
    flushSync(() => {
      setConfirming(true);
      setLeaveError(null);
    });
    keep.current?.focus({ preventScroll: true });
    confirmCard.current?.scrollIntoView({ block: "nearest", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }
  function back() {
    flushSync(() => setConfirming(false));
    door.current?.focus({ preventScroll: true });
  }
  async function leaveEverywhere() {
    setLeaving(true);
    setLeaveError(null);
    const r = await signOutEverywhere();
    if (!r.ok) {
      setLeaving(false);
      setLeaveError(r.error ?? "That didn't go through. Try again.");
      return;
    }
    forgetPlanHint();
    forgetTesterHint();
    window.location.href = SIGNED_OUT_HOME;
  }

  /* A guest login's account: signing out is deleting it (lib/auth.ts `signOutGuest`). */
  async function leaveGuest() {
    setLeaving(true);
    await signOutGuest();
    forgetPlanHint();
    forgetTesterHint();
    window.location.href = SIGNED_OUT_HOME;
  }

  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="Account" back={{ href: "/settings", label: "Settings" }} />

      {account === undefined ? (
        <Section className="mt-5">
          <InfoRowSkeleton />
          <InfoRowSkeleton />
        </Section>
      ) : account.kind !== "account" ? (
        <SaveProgress next={SETTINGS_ACCOUNT} />
      ) : account.guestLogin ? (
        <>
          <Section className="mt-5">
            <InfoRow label="Signed in with" value="Guest login" />
          </Section>
          <GuestSignOut onLeave={leaveGuest} />
          {/* Sign out's line already says what the plan does. */}
          <DeleteRow bills={false} />
        </>
      ) : (
        <>
          {/* The two things you type to sign in, as Duolingo's Profile
              holds them: each opens its own form. */}
          <Section
            className="mt-5"
            footer={
              account.pendingEmail
                ? `Waiting on ${account.pendingEmail}: open the link sent there.`
                : account.password
                  ? undefined
                  : setPasswordLine(account)
            }
          >
            <LinkRow href="/settings/account/email" label="Email" value={account.email} />
            <LinkRow href="/settings/account/password" label={account.password ? "Change password" : "Set a password"} />
          </Section>

          <Section
            title="Ways to sign in"
            footer={!account.google && googleOffered(native) && inApp !== null ? GOOGLE_IN_BROWSER : undefined}
          >
            <InfoRow label="Email and password" value={account.password ? "On" : "Not set"} />
            {/* Apple over Google, as on the sign-in screens (plan C2). Its
                row carries no logo: Apple's mark is for Apple's button. */}
            {account.apple ? (
              <InfoRow label="Apple" value="Linked" />
            ) : (
              appleHere && (
                <ActionRow
                  label="Link Apple"
                  note={appleError ?? undefined}
                  onClick={() => void linkApple()}
                  disabled={linkingApple}
                  busy={linkingApple}
                />
              )
            )}
            {account.google ? (
              <InfoRow label="Google" value="Linked" />
            ) : (
              showGoogle && (
                <ActionRow
                  label={linking ? "Opening Google…" : "Link Google"}
                  note={linkError ?? undefined}
                  onClick={() => void link()}
                  disabled={linking}
                  busy={linking}
                  trailing={<GoogleMark size={18} />}
                />
              )
            )}
          </Section>

          <Section title="Devices">
            {!confirming ? (
              <ActionRow
                buttonRef={door}
                label="Sign out of all devices"
                note="Every device, this one too."
                onClick={ask}
              />
            ) : (
              <div ref={confirmCard} className="group-row scroll-mb-[var(--nav-clear)] scroll-mt-16 py-4">
                <p className="text-read text-pretty text-stone-800">
                  Every device signed in to <span className="font-semibold text-ink [overflow-wrap:anywhere]">{account.email}</span> signs out, this one too. Your recordings stay on your account.
                </p>
                {leaveError && (
                  <p role="alert" className="mt-2 text-caption font-semibold text-rust">
                    {leaveError}
                  </p>
                )}
                {/* The way back leads, as every confirm on the phone does (#445). */}
                <div className="mt-3 flex gap-2">
                  <button
                    ref={keep}
                    type="button"
                    onClick={back}
                    disabled={leaving}
                    className="press font-display min-h-11 flex-1 rounded-tap border border-edge bg-ground px-4 py-2.5 text-row disabled:opacity-60"
                  >
                    Keep me signed in
                  </button>
                  <button
                    type="button"
                    onClick={() => void leaveEverywhere()}
                    disabled={leaving}
                    className="press font-display min-h-11 flex-1 rounded-tap border border-edge bg-ground px-4 py-2.5 text-row disabled:opacity-60"
                  >
                    {leaving ? "Signing out…" : "Sign out everywhere"}
                  </button>
                </div>
              </div>
            )}
          </Section>

          <DeleteRow bills={bills} />
        </>
      )}
    </main>
  );
}

/**
 * Delete account, at the foot (plan C2, [DEL]): a door to Privacy and
 * data with its confirm already open (`?delete=1`), where the typed
 * confirmation, the plan's line and the deleting are. One red word, as
 * that page's own row. An App Store plan that still bills is said under
 * it before the tap (C10): deleting never cancels it.
 */
function DeleteRow({ bills }: { bills: boolean | null }) {
  return (
    <Section footer={bills ? APPLE_BILLING.account : undefined}>
      <Link
        href="/settings/data?delete=1"
        className="group-row press-row font-display flex w-full items-center justify-center text-center text-row text-destructive"
      >
        Delete account
      </Link>
    </Section>
  );
}
