/**
 * The units somebody's answers put in an order (lib/portfolio.ts): each a skill, and
 * the topics that are practised under it. Boss units stay premium (DECISIONS #13).
 *
 * What Talk opens is lib/life.ts, which reads the lessons and not these. A unit's old
 * teaching screen is the skill's own now (app/practice/[trait]), and its address goes
 * to that skill's first lesson (app/lesson/[unit]).
 */

import { DRILLS, type Drill } from "./drills";

export interface Unit {
  id: string;
  name: string;
  /** Stars needed across earlier units before this one opens. */
  unlocksAt: number;
  boss?: boolean;
  lessons: Drill[];
}

const BOSS_LESSONS: Drill[] = [
  {
    id: "b1",
    unit: "Weekly boss",
    title: "Boss: unknown territory",
    prompt:
      "A topic you've never studied. 4 minutes to research, 90 seconds to explain. Scored on delivery and accuracy.",
    tips: [
      "Say what you know and flag what you don't. A wrong claim stated as fact costs three times what an admitted unknown does.",
      "Structure beats coverage: one definition, one mechanism, one example.",
      "Hedge honestly. \"I think\" in front of a shaky claim is cheaper than being wrong.",
    ],
  },
  {
    id: "b2",
    unit: "Weekly boss",
    title: "Boss: hostile Q&A",
    prompt:
      "Give a 60-second take. Demos interrupts with skeptical questions. Scored on composure and pause quality under pressure.",
    tips: [
      "When the interruption lands, pause before answering. The pause is the answer to \"are you rattled\".",
      "Answer the question asked, then return to your point. Abandoning the point is what makes people sound beaten.",
      "One breath before you go on. Starting the sentence again sounds flustered, and it costs points.",
    ],
  },
];

function lessonsFor(unitName: string): Drill[] {
  return DRILLS.filter((d) => d.unit === unitName);
}

export const UNITS: Unit[] = [
  {
    id: "filler",
    name: "Filler elimination",
    unlocksAt: 0,
    lessons: lessonsFor("Filler elimination"),
  },
  {
    id: "pace",
    name: "Pace control",
    unlocksAt: 4,
    lessons: lessonsFor("Pace control"),
  },
  {
    id: "pause",
    name: "The pause",
    unlocksAt: 8,
    lessons: lessonsFor("The pause"),
  },
  {
    id: "boss",
    name: "Weekly boss",
    unlocksAt: 12,
    boss: true,
    lessons: BOSS_LESSONS,
  },
  {
    id: "structure",
    name: "Structure",
    unlocksAt: 16,
    lessons: lessonsFor("Structure"),
  },
  {
    id: "compression",
    name: "Compression",
    unlocksAt: 24,
    lessons: lessonsFor("Compression"),
  },
  {
    id: "fire",
    name: "Thinking under fire",
    unlocksAt: 32,
    lessons: lessonsFor("Thinking under fire"),
  },
];
