"use client";

import type { ReactNode } from "react";
import { AskedPage, useKept } from "@/components/settings/AnswerPicker";
import { Choices, type Option } from "@/components/press/Choices";
import { art } from "@/components/press/art";
import { GOALS } from "@/content/portfolio";
import { isGoal, readOnboarding, writeOnboarding, type GoalId } from "@/lib/answers";
import { ASKS } from "@/lib/welcome-steps";

const ART: Record<GoalId, ReactNode> = { sharper: art.page, present: art.stage, feet: art.feet, anyone: art.people };
const OPTIONS: Option[] = GOALS.map((g) => ({ id: g.id, label: g.label, art: ART[g.id] }));

/** Goal: what somebody wants to be able to do. It names their plan, and picks the harder thing Ethos has for it (content/portfolio.ts GOALS). */
export default function GoalPage() {
  const [goal, setGoal] = useKept(() => readOnboarding().answers.goal);
  return (
    <AskedPage<string>
      title="Goal"
      back={{ href: "/settings", label: "Settings" }}
      say={ASKS.goal}
      pose="think"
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
