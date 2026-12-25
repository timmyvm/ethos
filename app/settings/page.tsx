"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { PlanLink } from "@/components/premium/PlanLink";
import { LinkRow, PAGE_CLASS, Section, Toggle } from "@/components/settings/Rows";
import { Them } from "@/components/settings/Them";
import { useReminderRings } from "@/components/settings/useReminderRings";
import { useTheirName } from "@/components/settings/useTheirName";
import { useWorkingOn } from "@/components/settings/useWorkingOn";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { readOnboarding } from "@/lib/answers";
import { readDaily, type Daily } from "@/lib/daily-goal";
import { haptic, hapticAt, hapticsHere } from "@/lib/haptics";
import { skillOf } from "@/lib/life";
import { phoneUser } from "@/lib/phone-session";
import { readPrefs, writePrefs, type Prefs } from "@/lib/prefs";
import { windowHours } from "@/lib/send-time";
import { dailyValue, goalWord, reminderValue, testerDoor, themeWord, type Testing } from "@/lib/settings-index";
import { playSound, unlockSound } from "@/lib/sound";
import { isCurrentTester } from "@/lib/tester";
import { fetchTester, readTesterHint, testZoneHere } from "@/lib/tester-client";
import { testDay, zoneDayKey } from "@/lib/tester-days";
import { useHourLabel } from "@/lib/time-label";
import { useAccount } from "@/lib/use-account";
import { usePlan } from "@/lib/use-plan";

/** The buzz, turned on: a star landing this long after the switch's own, so the switch says what it switched. */
const DEMO_STAR_MS = 300;

/**
 * Settings. Whose they are is first, and it is the door to the page about them.
 * Then what somebody comes here to change, in the order they come for it: how they
 * practise, how it feels, what they pay and what is kept. A row that opens a page
 * says what the page holds; a switch is thrown here. Nothing on it is there to be
 * read, and there is no way out of the account on it: that is on the page about
 * them, once.
 *
 * Whatever is not known yet holds its place and says nothing: a switch that has
 * not been read is a rail with no knob, never "on".
 */
export default function SettingsPage() {
  const { account } = useAccount();
  const who = useTheirName();
  const working = useWorkingOn();
  const rings = useReminderRings();

  /* What this phone keeps, read before the first paint after the page wakes. */
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [said, setSaid] = useState<{ daily: Daily; goal: string | null; email: string | null } | null>(null);
  const [canBuzz, setCanBuzz] = useState(false);
  useLayoutEffect(() => {
    setPrefs(readPrefs());
    setSaid({ daily: readDaily(), goal: readOnboarding().answers.goal, email: phoneUser()?.email ?? null });
    setCanBuzz(hapticsHere());
  }, []);
  const update = (patch: Partial<Prefs>) => setPrefs(writePrefs(patch));
  const hour = useHourLabel();
  /* An hour that quiet hours have covered since rings nothing. */
  const quiet = !!prefs && prefs.reminderHour !== null && windowHours(prefs.reminderHour, prefs.quietFrom, prefs.quietTo).length === 0;
  const plan = usePlan(who.profile);

  /* The testers' row (lib/settings-index.ts testerDoor). This phone's last
     answer paints first, and its clock is read here: the server drew the page
     at another time, and the row depends on whether the test is over. */
  const [testing, setTesting] = useState<Testing>("no");
  const [testDayNow, setTestDayNow] = useState<number | null>(null);
  const [clock, setClock] = useState<number | null>(null);
  useLayoutEffect(() => {
    setTesting(readTesterHint() ? "on" : "no");
    const now = Date.now();
    setClock(now);
    setTestDayNow(testDay(zoneDayKey(now, testZoneHere())));
  }, []);
  useEffect(() => {
    fetchTester()
      .then((t) => setTesting(isCurrentTester(t) ? "on" : t ? "renew" : "no"))
      .catch(() => {});
  }, []);

  const door = clock === null ? null : testerDoor({ testing, day: testDayNow, now: clock });
  /* What the record is on; what they said, where the recordings could not be read; and with neither, that nobody has said. */
  const skill = working.on ?? working.focus;

  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="Settings" back={{ href: "/you", label: "You" }} />

      <Them who={who} account={account} email={account ? account.email : said ? said.email : null} recorded={working.recorded} />

      <Section title="Practice" className="mt-1">
        <LinkRow href="/settings/practice/goal" label="Goal" value={said && goalWord(said.goal)} />
        <LinkRow href="/settings/practice/daily" label="Each day" value={said && dailyValue(said.daily)} />
        <LinkRow href="/settings/practice/focus" label="Working on" value={!working.ready ? null : skill ? skillOf(skill).name : "Not set"} />
        {/* Where nothing could ever ring one there is no row for it. */}
        {rings === "never" ? null : <LinkRow href="/settings/notifications" label="Reminder" value={prefs ? reminderValue(prefs.reminderHour, hour, quiet ? false : rings) : null} />}
        <Toggle label="Think first" note="A small key under Talk: half a minute, with the mic off" on={prefs && prefs.frameStep} onChange={(v) => update({ frameStep: v })} />
      </Section>

      <Section title="Feel">
        <Toggle
          label="Sounds"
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
            label="Buzz when I press"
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
        {/* a card that was declined stands first, and says so under its name */}
        <PlanLink plan={plan} at="top" />
        <PlanLink plan={plan} at="foot" />
        <LinkRow href="/settings/data" label="Privacy and data" />
      </Section>

      <Section title="Ethos">
        <LinkRow href="/settings/help" label="Help" />
        {door ? <LinkRow href="/tester?from=settings" label={door.label} value={door.value} /> : null}
        <LinkRow href="/terms?from=settings" label="Terms" />
      </Section>
    </main>
  );
}
