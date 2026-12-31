"use client";

import { AskedPage, useKept } from "@/components/settings/AnswerPicker";
import { GOAL_ART } from "@/components/settings/Practice";
import { Choices, type Option } from "@/components/press/Choices";
import { GOALS } from "@/content/portfolio";
import { isGoal, readOnboarding, writeOnboarding } from "@/lib/answers";
import { ASKS } from "@/lib/welcome-steps";

const OPTIONS: Option[] = GOALS.map((g) => ({ id: g.id, label: g.label, art: GOAL_ART[g.id] }));

/** Goal: what somebody wants to be able to do. It names their plan, and picks the harder thing Ethos has for it (content/portfolio.ts GOALS). */
export default function GoalPage() {
  const [goal, setGoal] = useKept(() => readOnboarding().answers.goal);
  return (
    <AskedPage<string>
      title="Goal"
      back={{ href: "/settings", label: "Settings" }}
      say={ASKS.goal}
      reply={GOALS.find((g) => g.id === goal)?.reply ?? null}
      replies={GOALS.map((g) => g.reply)}
      onPick={(id) => {
        if (!isGoal(id)) return;
        writeOnboarding({ answers: { ...readOnboarding().answers, goal: id } });
        setGoal(id);
      }}
    >
      {(pick) => <Choices fill label={ASKS.goal} options={OPTIONS} value={goal ? [goal] : []} onPick={(id) => { if (id !== goal) pick(id); }} />}
    </AskedPage>
  );
}
