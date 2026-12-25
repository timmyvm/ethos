"use client";

import type { ReactNode } from "react";
import { AskedPage } from "@/components/settings/AnswerPicker";
import { useWorkingOn } from "@/components/settings/useWorkingOn";
import { Choices, type Option } from "@/components/press/Choices";
import { KeyLink } from "@/components/press/Key";
import { art } from "@/components/press/art";
import { PAINS } from "@/content/portfolio";
import { isPain, readOnboarding, writeOnboarding, type PainId } from "@/lib/answers";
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
 * over the answers says so; the key under them is the way to have it today
 * (lib/working-on.ts).
 */
export default function FocusPage() {
  const { said, focus, on, now, repick } = useWorkingOn();
  return (
    <AskedPage<string>
      title="Working on"
      back={{ href: "/settings", label: "Settings" }}
      say={ASKS.pains}
      pose="listen"
      reply={PAINS.find((p) => p.id === said)?.reply ?? null}
      replies={PAINS.map((p) => p.reply)}
      line={workingLine(focus && skillOf(focus).name, on && { name: skillOf(on.skill).name, left: on.left })}
      foot={now && focus ? <KeyLink href={now} className="rise">Work on {skillOf(focus).name} today</KeyLink> : null}
      onPick={(id) => {
        if (!isPain(id)) return;
        const { answers } = readOnboarding();
        writeOnboarding({ answers: { ...answers, pains: withFocus(answers.pains, id) } });
        repick();
      }}
    >
      {(pick) => <Choices fill label={ASKS.pains} options={OPTIONS} value={said ? [said] : []} onPick={(id) => { if (id !== said) pick(id); }} />}
    </AskedPage>
  );
}
