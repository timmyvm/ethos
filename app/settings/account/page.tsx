"use client";

import { useEffect, useRef, useState } from "react";
import { AuthPage, HIS } from "@/components/auth/AuthPage";
import { useAppleSignInHere } from "@/components/AppleButton";
import { Demos } from "@/components/demos/Demos";
import { KeyLink } from "@/components/press/Key";
import { Tick } from "@/components/press/icons";
import { Stand } from "@/components/press/Stand";
import { Address } from "@/components/settings/Address";
import { AllGone, GuestLeaving, Leaving } from "@/components/settings/Leaving";
import { NewAddress } from "@/components/settings/NewAddress";
import { InfoRow, KeyRow, LinkRow, PAGE_CLASS, Section } from "@/components/settings/Rows";
import { TheirFace } from "@/components/settings/Them";
import { useTheirAccount } from "@/components/settings/useTheirAccount";
import { useTheirName } from "@/components/settings/useTheirName";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { useYouAvatar } from "@/components/you/Avatar";
import { appleLinkWords, linkGoogle } from "@/lib/account-settings";
import { googleOffered, linkAppleToAccount } from "@/lib/apple-auth";
import { GOOGLE_PENDING_MS, SETTINGS_ACCOUNT } from "@/lib/auth";
import { onBackWithoutFinishing } from "@/lib/google-taken";
import { haptic } from "@/lib/haptics";
import { GOOGLE_ELSEWHERE } from "@/lib/auth-words";
import { takeNewPassword } from "@/lib/account-news";
import { useSocialBrowser } from "@/lib/use-in-app";
import { useNativeApp } from "@/lib/use-native";
import { authHref } from "@/lib/use-paywall-return";

const BACK = { href: "/settings", label: "Settings" };

/**
 * Your account: who somebody is here, how they sign in, and the ways out. All of it is on
 * this one page, and it is the only place any of it is changed or said. Their picture and
 * their name are its title.
 *
 * Every way in is Supabase Auth's own (lib/account-settings.ts). An account the guest login
 * made for this phone (docs/guest-login.md) has none of them to change, and one way out.
 */
export default function AccountPage() {
  const { account, email, reread } = useTheirAccount();
  const who = useTheirName();
  const avatar = useYouAvatar({ name: who.name, nameKnown: who.known || who.profile === "failed", size: 112 });
  /** This phone was signed out already, so it could not end the others. */
  const [out, setOut] = useState(false);
  const [gone, setGone] = useState<{ plan: boolean; bills: boolean } | null>(null);
  /* the form they have just come back from says so on its row */
  const [newPassword, setNewPassword] = useState(false);
  useEffect(() => { if (takeNewPassword()) setNewPassword(true); }, []);

  if (gone) return <AllGone {...gone} />;

  /* The lost phone they came here about may still be in, so that is the title. */
  if (out) {
    return (
      <AuthPage
        title="Your other devices weren’t reached"
        line="This one was signed out already, so it couldn’t end the others. Sign in here, then sign them all out."
        stands={<Demos pose="unplugged" size={HIS} arrive />}
        foot={<KeyLink href={authHref("signin", SETTINGS_ACCOUNT)}>Sign in and try again</KeyLink>}
      />
    );
  }

  if (account?.guestLogin) {
    return (
      <main className={`${PAGE_CLASS} fills-page`}>
        <ScreenHeader title="Guest login" back={BACK} />
        <p className="mt-1 text-body text-pretty text-ink-2">Nobody can sign in to this account again. So signing out deletes it, and every recording on it.</p>
        <Stand pose="hello" arrive={false} />
        <GuestLeaving />
      </main>
    );
  }

  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="Your account" back={BACK} around={(heading) => <TheirFace who={who} heading={heading} coin={avatar.coin} problem={avatar.problem} />} />

      {account?.pendingEmail ? <NewAddress to={account.pendingEmail} sentAt={account.pendingSince} now={account.email} /> : null}

      <Section title="Signing in" look="settings-ways">
        <LinkRow href="/settings/account/email" label="Email" value={email ? <Address>{email}</Address> : null} />
        <LinkRow href="/settings/account/password" label="Password" value={newPassword ? <span role="status" className="go-new"><Tick size={14} />Changed</span> : account && !account.password ? "Not set" : undefined} />
        <Ways account={account} onLinked={reread} />
      </Section>

      <Leaving email={email} onGone={setGone} onOut={() => setOut(true)} />
      {avatar.sheet}
    </main>
  );
}

/** Apple over Google, as wherever somebody signs in. Their rows carry no mark: Apple's is for Apple's own button. */
function Ways({ account, onLinked }: { account: ReturnType<typeof useTheirAccount>["account"]; onLinked: () => void }) {
  const native = useNativeApp();
  const appleHere = useAppleSignInHere();
  /* Another app's browser refuses Google (lib/in-app.ts), so its row would open a refusal, and the line under them says where it works. Never in our own app. */
  const inside = useSocialBrowser();
  const google = googleOffered(native) && inside === null;
  const [apple, setApple] = useState<{ busy: boolean; wrong: string | null }>({ busy: false, wrong: null });
  const [goog, setGoog] = useState<{ busy: boolean; wrong: string | null }>({ busy: false, wrong: null });

  /* Apple's own sheet over this page; linked, the row says so. Somebody who puts it away has the key back, and is told nothing. */
  async function linkApple() {
    setApple({ busy: true, wrong: null });
    const r = await linkAppleToAccount();
    setApple({ busy: false, wrong: r.status === "failed" ? appleLinkWords(r.error) : r.status === "unavailable" ? "Sign in with Apple isn’t available in this version of the app." : null });
    if (r.status === "linked") onLinked();
    else if (r.status === "failed") haptic("error");
  }

  /* The key comes back up at the first sign that they are here without having finished at Google, as it does where they sign in: in the app its sheet closed; anywhere, the page was shown again, or GOOGLE_PENDING_MS went by. */
  const stopWaiting = useRef<(() => void) | null>(null);
  useEffect(() => () => stopWaiting.current?.(), []);
  async function link() {
    setGoog({ busy: true, wrong: null });
    stopWaiting.current?.();
    stopWaiting.current = onBackWithoutFinishing(() => setGoog({ busy: false, wrong: null }), GOOGLE_PENDING_MS);
    const r = await linkGoogle();
    // Where it worked the browser is on its way to Google already, or the app's sheet is up over this page.
    if (r.ok) return;
    stopWaiting.current?.();
    setGoog({ busy: false, wrong: r.error ?? "Google didn’t open. Try again." });
  }

  if (!account) return null;
  return (
    <>
      {account.apple ? <InfoRow label="Apple" value="Linked" /> : appleHere ? <KeyRow label="Apple" action="Link" name="Link Apple" wrong={apple.wrong} busy={apple.busy} onClick={() => void linkApple()} /> : null}
      {account.google ? <InfoRow label="Google" value="Linked" /> : google ? <KeyRow label="Google" action="Link" name="Link Google" wrong={goog.wrong} busy={goog.busy} onClick={() => void link()} /> : null}
      {!account.google && googleOffered(native) && inside !== null ? <p className="go-foot">{GOOGLE_ELSEWHERE}</p> : null}
    </>
  );
}
