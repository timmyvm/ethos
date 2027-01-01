"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { PlanLink } from "@/components/premium/PlanLink";
import { Figured, MinuteRings, NO_GOAL, Setting, SkillRecord, Watch } from "@/components/settings/Practice";
import { GOAL_ART } from "@/components/settings/goal-art";
import { LinkRow, PAGE_CLASS, Section, Toggle } from "@/components/settings/Rows";
import { Them } from "@/components/settings/Them";
import { useReminderRings } from "@/components/settings/useReminderRings";
import { useTheirName } from "@/components/settings/useTheirName";
import { useWorkingOn } from "@/components/settings/useWorkingOn";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { readOnboarding, type GoalId } from "@/lib/answers";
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
 * Settings, in three layers. Whose they are is first, one key with their picture on it, and it is
 * the door to the page about them. Then what they said about their practice, which is what somebody
 * comes here to change: a key each, with what it is set to as big as it will go
 * (components/settings/Practice.tsx). Then the rest, in held groups: how it feels, what they pay and
 * what is kept. A row that opens a page says what the page holds; a switch is thrown here. Nothing on
 * it is there to be read, and there is no way out of the account on it: that is on the page about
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
  const [said, setSaid] = useState<{ daily: Daily; goal: GoalId | null; email: string | null } | null>(null);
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
  /* What it comes to for the reminder on this phone: Off is what is true where nothing would ring. */
  const reminder = prefs ? reminderValue(prefs.reminderHour, hour, quiet || rings === "never" ? false : rings) : null;

  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="Settings" back={{ href: "/you", label: "You" }} />

      <Them who={who} account={account} email={account ? account.email : said ? said.email : null} recorded={working.recorded} />

      <section className="bento settings-four" aria-label="Practice" data-look="settings-practice">
        <Setting href="/settings/practice/goal" name="Goal" look="setting-goal" says={said && goalWord(said.goal)} picture={said ? (said.goal ? GOAL_ART[said.goal] : NO_GOAL) : undefined} />
        <Setting href="/settings/practice/daily" name="Each day" look="setting-daily" says={said && dailyValue(said.daily)} picture={said ? <MinuteRings minutes={said.daily} /> : undefined}>{said ? <Figured>{dailyValue(said.daily)}</Figured> : null}</Setting>
        <Setting href="/settings/practice/focus" name="Working on" look="setting-focus" says={!working.ready ? null : skill ? skillOf(skill).name : "Not set"} picture={working.ready ? <SkillRecord skill={skill} done={working.on ? working.done : null} /> : undefined}>
          {skill ? <span className="setting-skill" data-hue={skillOf(skill).hue}>{skillOf(skill).name}</span> : null}
        </Setting>
        {/* Where nothing could ever ring one there is no key for it, and the goal has the whole of the first row (app/look/settings.css). */}
        {rings === "never" ? null : (
          <Setting href="/settings/notifications" name="Reminder" look="setting-reminder" says={reminder} picture={reminder === null ? undefined : <Watch hour={reminder === "Off" ? null : (prefs?.reminderHour ?? null)} />}>
            {reminder ? <Figured>{reminder}</Figured> : null}
          </Setting>
        )}
      </section>
      {/* the fifth of them is thrown here, so it is no key: it lies under the four, as wide as they are */}
      <Section held className="mt-2">
        <Toggle label="Think first" note="A small key under Talk: half a minute, with the mic off" on={prefs && prefs.frameStep} onChange={(v) => update({ frameStep: v })} />
      </Section>

      <Section held title="Feel">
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

      <Section held title="You">
        {/* a card that was declined stands first, and says so under its name */}
        <PlanLink plan={plan} at="top" />
        <PlanLink plan={plan} at="foot" />
        <LinkRow href="/settings/data" label="Privacy and data" />
      </Section>

      <Section held title="Ethos">
        <LinkRow href="/settings/help" label="Help" />
        {door ? <LinkRow href="/tester?from=settings" label={door.label} value={door.value} /> : null}
        <LinkRow href="/terms?from=settings" label="Terms" />
      </Section>
    </main>
  );
}
