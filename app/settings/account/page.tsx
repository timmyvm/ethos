"use client";

import { useEffect, useRef, useState } from "react";
import { useAppleSignInHere } from "@/components/AppleButton";
import { Key, KeyLink } from "@/components/press/Key";
import { Address } from "@/components/settings/Address";
import { GuestSignOut, useAppleBilling } from "@/components/settings/GuestSignOut";
import { InfoRow, KeyRow, LinkRow, PAGE_CLASS, RowBones, Section } from "@/components/settings/Rows";
import { SaveProgress } from "@/components/settings/SaveProgress";
import { Confirm } from "@/components/ui/Confirm";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { SIGNED_OUT_HOME } from "@/lib/account-gate";
import { APPLE_BILLING, appleLinkWords, linkGoogle, setPasswordLine, signOutEverywhere } from "@/lib/account-settings";
import { googleOffered, linkAppleToAccount } from "@/lib/apple-auth";
import { GOOGLE_PENDING_MS, SETTINGS_ACCOUNT, signOutGuest } from "@/lib/auth";
import { onBackWithoutFinishing } from "@/lib/google-taken";
import { haptic } from "@/lib/haptics";
import { GOOGLE_IN_BROWSER } from "@/lib/in-app";
import { useAccount } from "@/lib/use-account";
import { useSocialBrowser } from "@/lib/use-in-app";
import { useNativeApp } from "@/lib/use-native";
import { authHref } from "@/lib/use-paywall-return";

const BACK = { href: "/settings", label: "Settings" };

/**
 * Account: the email, the password, the other ways in, and leaving. Each is
 * Supabase Auth's own (lib/account-settings.ts) and each needs an account with
 * an email, so somebody with none is asked to make one instead.
 *
 * An account the guest login made for this phone (docs/guest-login.md) has none
 * of it to change: its address is the server's and its password nobody's. It
 * says what it is, and signing out of it deletes it.
 *
 * Delete account stands at the foot for every account, where Apple's reviewers
 * look for it (plan C2), and opens Privacy and data with the asking already up.
 * An App Store plan that would go on billing is named under it before it is
 * pressed (C10).
 */
export default function AccountPage() {
  const { account, reread } = useAccount();
  const native = useNativeApp();
  const appleHere = useAppleSignInHere();
  /* Another app's browser refuses Google (lib/in-app.ts `socialBrowser`), so
     its row would open a refusal: the line under the ways in says where Google
     works instead. Never in the shell. */
  const inApp = useSocialBrowser();
  const showGoogle = googleOffered(native) && inApp === null;
  const bills = useAppleBilling();
  const [linkingApple, setLinkingApple] = useState(false);
  const [appleError, setAppleError] = useState<string | null>(null);
  const [linking, setLinking] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [leaving, setLeaving] = useState(false);
  /** Why they are still signed in everywhere. Kept here as well as on the sheet, which can be put away while the answer is on its way. */
  const [stayed, setStayed] = useState<string | null>(null);
  /** This device was signed out already, so it could not end the others. */
  const [out, setOut] = useState(false);

  /* The key comes back up at the first sign they are here without having
     finished at Google, as the sign-in buttons do: in the app, the sign-in
     sheet closed; anywhere, the page shown or refocused, or GOOGLE_PENDING_MS
     gone by (review, #570). */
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
      setLinkError(r.error ?? "Google didn’t open. Try again.");
    }
  }

  /* Apple's sheet over this page; linked, the row reads Linked. A cancel gives
     the key back and says nothing. */
  async function linkApple() {
    if (linkingApple) return;
    setLinkingApple(true);
    setAppleError(null);
    const r = await linkAppleToAccount();
    setLinkingApple(false);
    if (r.status === "linked") reread();
    else if (r.status === "failed") {
      setAppleError(appleLinkWords(r.error));
      haptic("error");
    } else if (r.status === "unavailable") setAppleError("Sign in with Apple isn’t available in this version of the app.");
  }

  function gone() {
    window.location.href = SIGNED_OUT_HOME;
  }
  async function leaveEverywhere() {
    setLeaving(true);
    setStayed(null);
    const r = await signOutEverywhere();
    if (r.ok) return gone();
    setLeaving(false);
    if (r.out) {
      setOut(true);
      return null;
    }
    const why = r.error ?? "That didn’t go through. Try again.";
    setStayed(why);
    return why;
  }
  /* A guest login's account: signing out is deleting it (lib/auth.ts `signOutGuest`). */
  async function leaveGuest() {
    await signOutGuest();
    gone();
  }

  /* Once the sheet has gone. The lost phone they came here about may still be in, so that is the title. */
  if (out && !asking) {
    return (
      <main className={PAGE_CLASS}>
        <ScreenHeader title="Your other devices weren’t reached" back={BACK} />
        <p role="alert" className="mt-2 max-w-[34ch] text-read text-pretty text-ink-2">This one was already signed out, so it couldn’t end the others. Sign in here, then sign them all out.</p>
        <KeyLink className="mt-7" href={authHref("signin", SETTINGS_ACCOUNT)}>Sign in</KeyLink>
      </main>
    );
  }

  if (account && account.kind !== "account") return <main className={PAGE_CLASS}><SaveProgress next={SETTINGS_ACCOUNT} back={BACK} /></main>;

  /** Anything beside the email and password to say or to link. With neither there is no such part. */
  const others = !!account && (account.apple || account.google || appleHere || showGoogle);
  const leave = (
    <>
      <KeyLink tone="plain" danger href="/settings/data?delete=1">Delete account</KeyLink>
      {/* A guest's Sign out has already said what the plan does. */}
      {bills && !account?.guestLogin ? <p className="go-foot">{APPLE_BILLING.account}</p> : null}
    </>
  );

  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="Account" back={BACK} />

      {account === undefined ? (
        <div className="mt-4"><RowBones n={2} note /></div>
      ) : account.guestLogin ? (
        <>
          <div className="mt-4"><InfoRow label="Signed in with" value="Guest login" /></div>
          <GuestSignOut onLeave={leaveGuest} />
          <div className="mt-6">{leave}</div>
        </>
      ) : (
        <>
          <div className="mt-4">
            <LinkRow href="/settings/account/email" label="Email" note={<><Address>{account.email ?? ""}</Address>{account.pendingEmail ? <span className="block">Waiting on <Address then=":">{account.pendingEmail}</Address> open the link sent there.</span> : null}</>} />
            <LinkRow href="/settings/account/password" label={account.password ? "Change password" : "Set a password"} note={account.password ? undefined : setPasswordLine(account)} />
          </div>

          {/* Apple over Google, as on the sign-in screens (plan C2). Its row
              carries no logo: Apple's mark is for Apple's own button. */}
          {others || (googleOffered(native) && inApp !== null) ? (
            <Section title="Ways to sign in" footer={!account.google && googleOffered(native) && inApp !== null ? GOOGLE_IN_BROWSER : undefined}>
              {account.apple ? <InfoRow label="Apple" value="Linked" /> : appleHere ? <KeyRow label="Apple" action="Link" name="Link Apple" note={appleError ?? undefined} said busy={linkingApple} onClick={() => void linkApple()} /> : null}
              {account.google ? <InfoRow label="Google" value="Linked" /> : showGoogle ? <KeyRow label="Google" action="Link" name="Link Google" note={linkError ?? undefined} said busy={linking} onClick={() => void link()} /> : null}
            </Section>
          ) : null}

          <div className="mt-8 flex flex-col gap-2">
            <div>
              <Key tone="plain" busy={leaving} onClick={() => setAsking(true)}>Sign out of all devices</Key>
              {stayed && !asking ? <p role="alert" className="go-foot mb-2">{stayed}</p> : null}
            </div>
            <div>{leave}</div>
          </div>
        </>
      )}

      {asking && account ? (
        <Confirm
          title="Every device at once"
          goes={<>Every phone and browser signed in to <Address strong then=",">{account.email ?? ""}</Address> this one too.</>}
          stays="Your recordings, on your account."
          action="Sign out everywhere"
          keep="Stay signed in"
          tone="go"
          onYes={leaveEverywhere}
          onClose={() => setAsking(false)}
        />
      ) : null}
    </main>
  );
}
