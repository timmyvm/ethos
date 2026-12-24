"use client";

import { AnswerPicker, AskedPage, useKept } from "@/components/settings/AnswerPicker";
import type { Option } from "@/components/press/Choices";
import { cleanDaily, readDaily, saveDaily } from "@/lib/daily-goal";
import { dailyValue } from "@/lib/settings-index";
import { ASKS } from "@/lib/welcome-steps";

/** What that much talking is, because nobody knows how long a minute is. */
const LIKE = { 1: "a good answer", 2: "a toast", 3: "a pitch" } as const;
const OPTIONS: Option[] = ([1, 2, 3] as const).map((n) => ({ id: String(n), label: dailyValue(n), aside: LIKE[n] }));

/**
 * Each day: the minutes somebody said they would talk (lib/daily-goal.ts). Today
 * counts up to it, and every sum worked out from it follows.
 */
export default function DailyPage() {
  const [minutes, setMinutes] = useKept(readDaily);
  return (
    <AskedPage back={{ href: "/settings", label: "Settings" }}>
      <AnswerPicker
        title="Each day"
        say={ASKS.daily}
        count={minutes ?? 0}
        options={OPTIONS}
        value={minutes === null ? null : String(minutes)}
        onPick={(id) => {
          const n = cleanDaily(id);
          if (!n) return;
          saveDaily(n);
          setMinutes(n);
        }}
      >
        Your minutes count up on Today. Stop short and nothing’s taken away.
      </AnswerPicker>
    </AskedPage>
  );
}
