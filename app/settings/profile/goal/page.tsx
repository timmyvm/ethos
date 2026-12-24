"use client";

import type { ReactNode } from "react";
import { AnswerPicker, AskedPage, useKept } from "@/components/settings/AnswerPicker";
import type { Option } from "@/components/press/Choices";
import { art } from "@/components/press/art";
import { GOALS } from "@/content/portfolio";
import { readOnboarding, writeOnboarding, type GoalId } from "@/lib/answers";
import { ASKS } from "@/lib/welcome-steps";

const ART: Record<GoalId, ReactNode> = { sharper: art.paw, present: art.stage, feet: art.feet, anyone: art.people };
const OPTIONS: Option[] = GOALS.map((g) => ({ id: g.id, label: g.label, art: ART[g.id] }));

/** Goal: what somebody wants to be able to do. It names their plan, and picks the harder thing Ethos has for it (content/portfolio.ts GOALS). */
export default function GoalPage() {
  const [goal, setGoal] = useKept(() => readOnboarding().answers.goal);
  return (
    <AskedPage back={{ href: "/settings/profile", label: "Profile" }}>
      <AnswerPicker
        title="Goal"
        say={ASKS.goal}
        pose="think"
        options={OPTIONS}
        value={goal}
        onPick={(id) => {
          const { answers } = readOnboarding();
          writeOnboarding({ answers: { ...answers, goal: id as GoalId } });
          setGoal(id as GoalId);
        }}
      />
    </AskedPage>
  );
}
