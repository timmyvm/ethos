"use client";

import { Minutes } from "@/app/welcome/Minutes";
import { AskedPage, useKept } from "@/components/settings/AnswerPicker";
import { readOnboarding } from "@/lib/answers";
import { readDaily, saveDaily, type Daily } from "@/lib/daily-goal";
import { ASKS, firstSkill, inThreeMonths } from "@/lib/welcome-steps";

/** The day it is, until the phone has said: the server's is another one, and the page it sends has room in it for a line with a date. */
const SOME_DAY = new Date(2026, 11, 25);

/**
 * Each day: the minutes somebody said they would talk (lib/daily-goal.ts), and what
 * they come to in three months. Today counts up to it, and every sum worked out from
 * it follows.
 */
export default function DailyPage() {
  const [minutes, setMinutes] = useKept(readDaily);
  const [skill] = useKept(() => firstSkill(readOnboarding().answers.pains));
  const now = useKept(() => new Date())[0] ?? SOME_DAY;
  return (
    <AskedPage<Daily>
      title="Each day"
      back={{ href: "/settings", label: "Settings" }}
      say={ASKS.daily}
      reply={minutes && inThreeMonths(minutes, now).say}
      replies={([1, 2, 3] as const).map((n) => inThreeMonths(n, now).say)}
      onPick={(n) => { saveDaily(n); setMinutes(n); }}
    >
      {(pick) => <Minutes label={ASKS.daily} minutes={minutes} skill={skill ?? "fillers"} now={now} onPick={(n) => { if (n !== minutes) pick(n); }} />}
    </AskedPage>
  );
}
