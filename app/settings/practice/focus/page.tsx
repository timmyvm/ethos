"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { AnswerPicker, AskedPage } from "@/components/settings/AnswerPicker";
import { useWorkingOn } from "@/components/settings/useWorkingOn";
import type { Option } from "@/components/press/Choices";
import { art } from "@/components/press/art";
import { PAINS } from "@/content/portfolio";
import { readOnboarding, writeOnboarding, type PainId } from "@/lib/answers";
import { skillOf } from "@/lib/life";
import { workingLine, withFocus } from "@/lib/settings-index";
import { ASKS } from "@/lib/welcome-steps";

const ART: Record<PainId, ReactNode> = { fillers: art.um, rushing: art.rush, trailing: art.trail, freezing: art.freeze, flat: art.twice, rambling: art.ramble };
/* What somebody notices, and at the right end the skill it is: that is what the record is cut for. */
const OPTIONS: Option[] = PAINS.map((p) => ({ id: p.id, label: p.label, aside: skillOf(p.trait).name, art: ART[p.id] }));

/**
 * Working on: the first thing somebody notices when they talk, which is the
 * skill their record goes to. Picking another puts it first and keeps the rest
 * behind it (`withFocus`). It comes after the skill they have begun, and the line
 * under the answers says so, and is the way to have it today (lib/working-on.ts).
 */
export default function FocusPage() {
  const { said, focus, on, now, repick } = useWorkingOn();
  return (
    <AskedPage back={{ href: "/settings", label: "Settings" }}>
      <AnswerPicker
        title="Working on"
        say={ASKS.pains}
        pose="listen"
        options={OPTIONS}
        value={said}
        onPick={(id) => {
          const { answers } = readOnboarding();
          writeOnboarding({ answers: { ...answers, pains: withFocus(answers.pains, id as PainId) } });
          repick();
        }}
      >
        {workingLine(focus && skillOf(focus).name, on && { name: skillOf(on.skill).name, left: on.left })}
        {now ? <> <Link href={now} className="text-link whitespace-nowrap">Start it today</Link></> : null}
      </AnswerPicker>
    </AskedPage>
  );
}
