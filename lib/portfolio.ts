/**
 * The portfolio (DECISIONS #232): what somebody said they are working on, in
 * their own words, built from the first run's answers and the table in
 * content/portfolio.ts. Pure, so a stored one can be rebuilt whenever the
 * table's version moves. The screens that read it out went in December 2026:
 * the first run ends on a recording now. The results still read which number
 * was named first, and the account keeps the whole of it.
 *
 * It never scores anything and never awards a star.
 */

import {
  BOSSES,
  GOALS,
  LEVELS,
  PAINS,
  PLAN_LINES,
  PORTFOLIO_RULES_VERSION,
  TIMES,
  type Pool,
} from "@/content/portfolio";
import { type Answers, type PainId } from "./answers";
import { UNITS, type Unit } from "./path";
import { poolFor } from "./pool";

interface Portfolio {
  headline: string;
  line: string;
  /** The three lines of it, in order. */
  lines: string[];
  /** What was noticed first, and which unit it belongs to. */
  focus: {
    pain: PainId;
    said: string;
    metric: string;
    unitId: string;
    unitName: string;
    unlocksAt: number;
  } | null;
  boss: { id: keyof typeof BOSSES; name: string; href: string; line: string } | null;
  settings: { frameStep: boolean; intros: boolean; reminderHour: number | null };
  pool: Pool;
  rulesVersion: number;
}

export function buildPortfolio(a: Answers, units: Unit[] = UNITS): Portfolio {
  const goal = GOALS.find((g) => g.id === a.goal) ?? null;
  const pain = PAINS.find((p) => p.id === a.pains[0]) ?? null;
  const level = LEVELS.find((l) => l.id === a.level) ?? null;
  const first = units.find((u) => !u.boss && u.unlocksAt === 0) ?? units[0];
  const unit = pain ? (units.find((u) => u.id === pain.unit) ?? null) : null;
  const place = { n: unit ? units.indexOf(unit) + 1 : 0, of: units.length };

  const lines = [
    PLAN_LINES.dayOne,
    pain ? PLAN_LINES.firstNumber(pain.line) : PLAN_LINES.firstNumberDefault,
    !pain || !unit
      ? PLAN_LINES.road
      : unit.id === first.id
        ? PLAN_LINES.firstUnit(unit.name, pain.said)
        : PLAN_LINES.laterUnit(unit.name, pain.said, place),
  ];

  const boss = goal
    ? { id: goal.boss, ...BOSSES[goal.boss], line: PLAN_LINES.boss(BOSSES[goal.boss].name) }
    : null;

  return {
    headline: goal?.headline ?? PLAN_LINES.headlineDefault,
    line: PLAN_LINES.line,
    lines,
    focus:
      pain && unit
        ? {
            pain: pain.id,
            said: pain.said,
            metric: pain.metric,
            unitId: unit.id,
            unitName: unit.name,
            unlocksAt: unit.unlocksAt,
          }
        : null,
    boss,
    settings: {
      frameStep: level?.frameStep ?? false,
      intros: level?.intros ?? true,
      // null covers both "no reminder" and "never answered": the
      // outcome is the same, so the walk does not need them apart here.
      reminderHour: TIMES.find((t) => t.id === a.time)?.hour ?? null,
    },
    pool: poolFor(a),
    rulesVersion: PORTFOLIO_RULES_VERSION,
  };
}

/* The pool's rule lives in lib/pool.ts (#489), which the reminder and the
   command menu read without the plan's tables; kept here by name. */
export { poolFor };
