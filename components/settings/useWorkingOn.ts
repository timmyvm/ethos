"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { fetchRepSpine, fetchReps, heldSpine, type RepSpine } from "@/lib/client-data";
import { heldGrooves, weakestOf } from "@/lib/kept-grooves";
import { readOnboarding, type PainId } from "@/lib/answers";
import { isOnRecord, isWhole, lifeOf } from "@/lib/life";
import { focusOf } from "@/lib/next-practice";
import { BAND } from "@/lib/record";
import { workingLine } from "@/lib/working-on";
import type { TraitId } from "@/content/traits";

interface WorkingOn {
  /** the first thing they said they notice, or null where they never said */
  said: PainId | null;
  /** and the skill that is */
  focus: TraitId | null;
  /** the skill their record is on. Null until their recordings are known. */
  on: TraitId | null;
  /** and how many of its nine they have recorded, as the lessons count them (components/lessons/LessonsSheet.tsx). Null until then as well: none is a number, and nobody has counted. */
  done: number | null;
  /** what that comes to, in full (lib/working-on.ts) */
  says: string;
}

/**
 * What somebody is working on, read the way Today reads it (lib/life.ts), so the
 * row in Settings and the record can never say two things. A skill they have
 * begun is finished before the next one, so what they picked and what they are
 * on need not be the same, and the page behind the row says so.
 */
export function useWorkingOn(): WorkingOn & { ready: boolean; /** there is something on their record */ recorded: boolean; repick: () => void } {
  const [said, setSaid] = useState<PainId | null | undefined>(undefined);
  const [rows, setRows] = useState<{ spine: RepSpine[]; weakest: TraitId[] } | null>(null);
  const repick = () => setSaid(readOnboarding().answers.pains[0] ?? null);
  useLayoutEffect(() => {
    repick();
    const spine = heldSpine();
    if (spine) setRows({ spine, weakest: heldGrooves()?.weakest ?? [] });
  }, []);
  useEffect(() => {
    let live = true;
    Promise.all([fetchRepSpine(), fetchReps().then(weakestOf, () => [])])
      .then(([spine, weakest]) => { if (live) setRows({ spine, weakest }); })
      /* not read: the page says what they picked, which this phone knows */
      .catch(() => {});
    return () => { live = false; };
  }, []);
  const focus = focusOf(said ? [said] : null);
  const life = rows && lifeOf(rows.spine, { focus, weakest: rows.weakest });
  return { said: said ?? null, focus, on: life && life.next.skill, done: life && (isWhole(life) ? BAND : life.skills[life.next.skill]), says: workingLine(focus, life), ready: said !== undefined, recorded: !!rows?.spine.some(isOnRecord), repick };
}
