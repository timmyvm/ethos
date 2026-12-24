"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { Key } from "@/components/press/Key";
import { LinkRow, PAGE_CLASS, Section, Toggle } from "@/components/settings/Rows";
import { Address } from "@/components/settings/Address";
import { GuestSignOut } from "@/components/settings/GuestSignOut";
import { useReminderRings } from "@/components/settings/useReminderRings";
import { useWorkingOn } from "@/components/settings/useWorkingOn";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { NAME_PAGE, SIGNED_OUT_HOME } from "@/lib/account-gate";
import { cleanName, nameHere } from "@/lib/answers";
import { signOut, signOutGuest } from "@/lib/auth";
import { fetchProfile, heldProfile } from "@/lib/client-data";
import { readDaily, type Daily } from "@/lib/daily-goal";
import { haptic, hapticAt, hapticsHere } from "@/lib/haptics";
import { phoneAccount } from "@/lib/held";
import { skillOf } from "@/lib/life";
import { remindersOffered } from "@/lib/native-reminders";
import { readPrefs, writePrefs, type Prefs } from "@/lib/prefs";
import { dailyValue, planWord, reminderValue, testerDoor, themeWord, type Testing } from "@/lib/settings-index";
import { playSound, unlockSound } from "@/lib/sound";
import { isCurrentTester } from "@/lib/tester";
import { fetchTester, readTesterHint, testZoneHere } from "@/lib/tester-client";
import { testDay, zoneDayKey } from "@/lib/tester-days";
import { useWindowLabel } from "@/lib/time-label";
import { useAccount } from "@/lib/use-account";
import { useNativeApp } from "@/lib/use-native";
import { usePlan, type ProfileRead } from "@/lib/use-plan";

/** Haptics, turned on: a star landing this long after the switch's own, so the switch says what it switched. */
const DEMO_STAR_MS = 300;

/**
 * Settings. What somebody comes here to change is on it, in the order they come
 * for it: how they practise, how it feels, who they are. A row that opens a page
 * says what the page holds; a switch is thrown here. Nothing on it is there to
 * be read.
 *
 * Whatever is not known yet holds its place and says nothing: a switch that has
 * not been read is a rail with no knob, never "on".
 */
export default function SettingsPage() {
  const { account } = useAccount();
  const native = useNativeApp();
  const working = useWorkingOn();
  const rings = useReminderRings();

  /* What this phone keeps, read before the first paint after the page wakes. */
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [daily, setDaily] = useState<Daily | null>(null);
  const [canBuzz, setCanBuzz] = useState(false);
  useLayoutEffect(() => {
    setPrefs(readPrefs());
    setDaily(readDaily());
    setCanBuzz(hapticsHere());
  }, []);
  const update = (patch: Partial<Prefs>) => setPrefs(writePrefs(patch));
  const span = useWindowLabel(prefs?.quietFrom, prefs?.quietTo);

  /* The name: the account's as this visit last read it, else the first run's,
     then the account's own when it lands. A null from the account is "no name
     yet"; a read that failed with nothing held is not known, and is never
     "Add your name" over a name that may exist. */
  const [name, setName] = useState<string | null | undefined>(undefined);
  const [nameKnown, setNameKnown] = useState(false);
  const [profileRead, setProfileRead] = useState<ProfileRead>("loading");
  const plan = usePlan(profileRead);

  /* The testers' row (lib/settings-index.ts testerDoor). This phone's last
     answer paints first, and its clock is read here: the server drew the page
     at another time, and the row depends on whether the test is over. */
  const [testing, setTesting] = useState<Testing>("no");
  const [testDayNow, setTestDayNow] = useState<number | null>(null);
  const [clock, setClock] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);

  useLayoutEffect(() => {
    const held = heldProfile();
    const local = nameHere(phoneAccount());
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
        setName(cleanName(p?.display_name) ?? nameHere(phoneAccount()));
        setNameKnown(true);
      })
      .catch(() => {
        setProfileRead("failed");
        setName((n) => (n === undefined ? nameHere(phoneAccount()) : n));
      });
    fetchTester()
      .then((t) => setTesting(isCurrentTester(t) ? "on" : t ? "renew" : "no"))
      .catch(() => {});
  }, []);

  const signedIn = account?.kind === "account";
  /** No account at all: one thing to do about it, and nothing to read about somebody who isn't there. With a recording to put it on, it is the first run's own page for it. */
  const nobody = !!account && !signedIn;
  /* The guest login made this account for this phone: its address is nobody's to read, and signing out deletes it. */
  const guestLogin = signedIn && account.guestLogin;

  async function leave() {
    setLeaving(true);
    if (guestLogin) await signOutGuest();
    else await signOut();
    // Sign-in, not Today: a signed-out phone is asked for an account there.
    window.location.href = SIGNED_OUT_HOME;
  }

  const door = clock === null ? null : testerDoor({ testing, day: testDayNow, now: clock });
  const planValue = plan.failed ? "Didn’t load" : plan.today ? planWord(plan.view.kind, plan.view.apple) : null;
  const nameValue =
    name === undefined ? null
    : name === null && !nameKnown && profileRead === "failed" ? <span data-look="settings-name-unknown">Didn’t load</span>
    : name ?? "Add your name";
  /* What the record is on; what they said, where the recordings could not be read; and with neither, he picks. */
  const skill = working.on?.skill ?? working.focus;

  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="Settings" back={{ href: "/you", label: "You" }} />

      <Section title="Practice" className="mt-1">
        <LinkRow href="/settings/practice/daily" label="Each day" value={daily === null ? null : dailyValue(daily)} />
        {/* A build that cannot ring a reminder has no row for one. */}
        {!native || remindersOffered() !== "no" ? (
          <LinkRow href="/settings/notifications" label="Reminder" value={prefs ? reminderValue(prefs.reminderHour, span, rings) : null} />
        ) : null}
        <LinkRow href="/settings/practice/focus" label="Working on" value={!working.ready ? null : skill ? skillOf(skill).name : "Demos picks"} />
        <Toggle label="Think time" note="30 seconds to plan before you talk." on={prefs && prefs.frameStep} onChange={(v) => update({ frameStep: v })} />
      </Section>

      <Section title="Feel">
        <Toggle
          label="Sound"
          on={prefs && prefs.sound}
          onChange={(v) => {
            update({ sound: v });
            /* Turned on, it plays the one-star sound from this very press. */
            if (v) {
              unlockSound();
              playSound("star-1", { force: true });
            }
          }}
        />
        {canBuzz ? (
          <Toggle
            label="Haptics"
            on={prefs && prefs.haptics}
            onChange={(v) => {
              update({ haptics: v });
              if (v) {
                haptic("toggle");
                hapticAt("starLand", DEMO_STAR_MS, { step: 1 });
              }
            }}
          />
        ) : null}
        <LinkRow href="/settings/appearance" label="Appearance" value={prefs ? themeWord(prefs.theme) : null} />
      </Section>

      <Section title="You">
        {nobody ? null : <LinkRow href="/settings/profile" label="Profile" value={nameValue} look="settings-profile" />}
        <LinkRow href={nobody && working.recorded ? `${NAME_PAGE}?next=/settings` : "/settings/account"} label={nobody ? "Put your name on it" : "Account"} value={nobody ? undefined : !account ? null : guestLogin ? "Guest" : <Address>{account.email ?? ""}</Address>} />
        <LinkRow href="/settings/plan" label="Plan" value={planValue} />
        <LinkRow href="/settings/data" label="Privacy and data" />
      </Section>

      <Section title="Ethos">
        <LinkRow href="/settings/help" label="Help" />
        {door ? <LinkRow href="/tester?from=settings" label={door.label} value={door.value} /> : null}
        <LinkRow href="/terms?from=settings" label="Terms" />
      </Section>

      {/* There is only a way out for somebody who is in. */}
      {guestLogin ? (
        <GuestSignOut onLeave={leave} />
      ) : signedIn ? (
        <div className="mt-8"><Key tone="plain" busy={leaving} onClick={() => void leave()}>Sign out</Key></div>
      ) : null}
    </main>
  );
}
