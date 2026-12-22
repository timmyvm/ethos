"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useState } from "react";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { Disclosure } from "@/components/ui/Disclosure";
import { Skeleton } from "@/components/ui/Skeleton";
import { ActionRow, LinkRow, PAGE_CLASS, Section } from "@/components/settings/Rows";
import { PictureCoin } from "@/components/picture/PictureCoin";
import { usePicture } from "@/components/picture/usePicture";
import { signOut, signOutGuest } from "@/lib/auth";
import { GuestSignOut } from "@/components/settings/GuestSignOut";
import { fetchProfile, heldProfile } from "@/lib/client-data";
import { cleanName, readOnboarding } from "@/lib/answers";
import { DEFAULT_PREFS, readPrefs, type Prefs } from "@/lib/prefs";
import { forgetPlanHint } from "@/lib/plan-hint";
import { usePlan, type ProfileRead } from "@/lib/use-plan";
import { useAccount } from "@/lib/use-account";
import { useWindowLabel } from "@/lib/time-label";
import { planWord, reminderValue, testerDoor, themeWord, type Testing } from "@/lib/settings-index";
import { useNativeApp } from "@/lib/use-native";
import { remindersOffered } from "@/lib/native-reminders";
import { SIGNED_OUT_HOME } from "@/lib/account-gate";
import { isCurrentTester } from "@/lib/tester";
import { testDay, zoneDayKey } from "@/lib/tester-days";
import { fetchTester, forgetTesterHint, readTesterHint, testZoneHere } from "@/lib/tester-client";

/**
 * Settings (#479, Timothy's Duolingo reference of 16 Nov, drawn in
 * Ethos's own grouped list). The index is doors: the profile on top,
 * then Account, Notifications and Plan; Practice, Appearance and
 * Accessibility; Privacy and data, Help and the tester door; Sign out
 * alone; Terms and Privacy policy at the foot. The groups carry no heads,
 * as a phone's own Settings index does: a head over "Account" that said
 * Account, and one over "Practice" that said Practice, said each word
 * twice. Every door says the value its page holds ("6 pm", "Free",
 * "System"), and every page has its way back here. The one irreversible
 * action, Delete my account, moved to Privacy and data, alone at the end
 * of that page.
 */
export default function SettingsPage() {
  const { account } = useAccount();
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  /* Inside the iPhone app no reminder rings yet (#570): the row says so. */
  const native = useNativeApp();
  /* The name: the account's as this visit last read it, else the
     introduction's, before paint; the account's own when it lands. */
  const [name, setName] = useState<string | null | undefined>(undefined);
  /* Whether `name` is the account's (held from this visit, or read): a
     null from the account is "no name yet"; a null after a failed read
     with nothing held is unknown, never empty (the premium-states plan, S6). */
  const [nameKnown, setNameKnown] = useState(false);
  const [profileRead, setProfileRead] = useState<ProfileRead>("loading");
  const plan = usePlan(profileRead);
  const hour = useWindowLabel(prefs.quietFrom, prefs.quietTo);
  /* Tester mode (docs/testers.md): the door is the code for everyone
     else, "Testing Ethos, On" for a tester, "Agree again" for one on an
     older consent. The device's last answer paints first. */
  const [testing, setTesting] = useState<Testing>("no");
  const [testDayNow, setTestDayNow] = useState<number | null>(null);
  /* The phone's clock, read after hydration: the server's page was drawn
     at another time, and the door depends on whether the test is over. */
  const [clock, setClock] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);

  useLayoutEffect(() => {
    const p = readPrefs();
    setPrefs(p);
    const held = heldProfile();
    const local = cleanName(readOnboarding().answers.name);
    if (held !== undefined) {
      setName(cleanName(held?.display_name) ?? local);
      setNameKnown(true);
    } else if (local) setName(local);
    setTesting(readTesterHint() ? "on" : "no");
    const now = Date.now();
    setClock(now);
    setTestDayNow(testDay(zoneDayKey(now, testZoneHere())));
  }, []);

  useEffect(() => {
    fetchProfile()
      .then((p) => {
        setProfileRead(p);
        setName(cleanName(p?.display_name) ?? cleanName(readOnboarding().answers.name));
        setNameKnown(true);
      })
      .catch(() => {
        setProfileRead("failed");
        setName((n) => (n === undefined ? cleanName(readOnboarding().answers.name) : n));
      });
    fetchTester()
      .then((t) => setTesting(isCurrentTester(t) ? "on" : t ? "renew" : "no"))
      .catch(() => {});
  }, []);

  async function leave() {
    setLeaving(true);
    /* A guest login's account is deleted as it signs out, the line under
       the row said so first (docs/guest-login.md); any other just signs out. */
    if (account?.kind === "account" && account.guestLogin) await signOutGuest();
    else await signOut();
    // The next account on this device is someone else's.
    forgetPlanHint();
    forgetTesterHint();
    // Sign-in, not Today: a signed-out device is asked to make an account there.
    window.location.href = SIGNED_OUT_HOME;
  }

  /* The person's one picture (#488): the same coin You and Today draw. */
  const { picture } = usePicture({ name: name ?? null, nameKnown: name !== undefined });

  const signedIn = account?.kind === "account";
  /* The guest login made this account for this device: its address is
     nobody's to read, and signing out deletes it. */
  const guestLogin = signedIn && account.guestLogin;
  const door = clock === null ? null : testerDoor({ testing, day: testDayNow, now: clock });
  const planValue = plan.failed ? "Didn't load" : plan.today ? planWord(plan.view.kind, plan.view.apple) : null;

  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="Settings" back={{ href: "/you", label: "You" }} />

      {/* The profile on top, as a phone's Settings puts its owner: the
          person's picture, the name, then the email. */}
      <div className="inset-group mt-5">
        <Link
          href="/settings/profile"
          data-look="settings-profile"
          className="group-row press-row flex w-full items-center gap-3.5 text-left"
        >
          <PictureCoin picture={picture} size={56} />
          <span className="min-w-0 flex-1">
            {name === undefined ? (
              <Skeleton className="h-5 w-28" />
            ) : name === null && !nameKnown && profileRead === "failed" ? (
              /* The read failed and nothing here holds a name: unknown, so
                 never "Add your name" over a name that may exist. The row
                 still opens Profile, which says the same and offers Try again. */
              <span data-look="settings-name-unknown" className="block truncate text-detail text-stone-500">
                Name didn&apos;t load
              </span>
            ) : (
              <span className="font-display block truncate text-detail">{name ?? "Add your name"}</span>
            )}
            <span className="mt-0.5 block truncate text-caption text-stone-500">
              {account === undefined ? (
                <Skeleton className="mt-1 h-3.5 w-40" />
              ) : guestLogin ? (
                "Guest account"
              ) : signedIn ? (
                account.email
              ) : (
                "Your picture, name and goal"
              )}
            </span>
          </span>
          <Disclosure />
        </Link>
      </div>

      <Section>
        <LinkRow
          href="/settings/account"
          label="Account"
          value={account === undefined ? null : signedIn ? undefined : "Not saved"}
        />
        {/* A build that can't ring a reminder has no row for one (review fix F6). */}
        {(!native || remindersOffered() !== "no") && (
          <LinkRow href="/settings/notifications" label="Notifications" value={reminderValue(prefs.reminderHour, hour, native)} />
        )}
        <LinkRow href="/settings/plan" label="Plan" value={planValue} />
      </Section>

      <Section>
        <LinkRow href="/settings/practice" label="Practice" />
        <LinkRow href="/settings/appearance" label="Appearance" value={themeWord(prefs.theme)} />
        <LinkRow href="/settings/accessibility" label="Accessibility" />
      </Section>

      <Section>
        <LinkRow href="/settings/data" label="Privacy and data" />
        <LinkRow href="/settings/help" label="Help" />
        {/* The tester door (lib/settings-index.ts `testerDoor`): a
            tester's row stays, "Tester code" goes once the test is over
            (#496). Drawn once the phone's clock is read. */}
        {door && <LinkRow href="/tester?from=settings" label={door.label} value={door.value} />}
      </Section>

      {/* Sign out alone, the way every phone's Settings ends: a guest has
          nothing to sign out of that would not lose its recordings, so
          its way is the Account page's ask. A guest login's account says
          under it, before the tap, that signing out deletes it, and, with
          an App Store plan, that the plan keeps billing (plan C2). */}
      {signedIn && guestLogin ? (
        <GuestSignOut onLeave={leave} />
      ) : (
        signedIn && (
          <Section>
            <ActionRow label={leaving ? "Signing out…" : "Sign out"} onClick={() => void leave()} disabled={leaving} center />
          </Section>
        )
      )}

      <nav aria-label="Legal" className="mt-5 flex justify-center gap-1">
        <Link href="/terms?from=settings" className="press inline-flex min-h-11 items-center px-3 text-caption font-semibold text-stone-500">
          Terms
        </Link>
        <Link href="/privacy?from=settings" className="press inline-flex min-h-11 items-center px-3 text-caption font-semibold text-stone-500">
          Privacy policy
        </Link>
      </nav>
    </main>
  );
}
