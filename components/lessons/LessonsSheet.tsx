"use client";

import Link from "next/link";
import { useState, type CSSProperties, type MouseEvent } from "react";
import { Coming } from "@/components/press/Coming";
import { Chevron } from "@/components/press/icons";
import { useSecondTap } from "@/components/press/second-tap";
import { Mini } from "@/components/record/Mini";
import { SheetPage } from "@/components/ui/SheetPage";
import { LESSONS, type Lesson } from "@/content/lessons";
import type { TraitId } from "@/content/traits";
import type { From } from "@/lib/back-from";
import { haptic } from "@/lib/haptics";
import { doneIn, lessonHref, SHEET } from "@/lib/lesson-view";
import { SKILLS, isWhole, type Life } from "@/lib/life";
import { BAND } from "@/lib/record";
import { asTitle } from "@/lib/title";
import { curly } from "@/lib/typeset";
import { useRovingRadio } from "@/lib/use-roving-radio";

const SKILL_IDS = SKILLS.map((k) => k.id);
/** The skill that was open when one of its lessons was pressed: back from that lesson is back to the same three. */
let left: TraitId | null = null;
/** Under a name, and never as a sentence of its own. */
const lineOf = (lesson: Lesson) => asTitle(curly(lesson.blurb));

/**
 * The lessons, under the record. The five skills in a booth, each a record with as much of it cut
 * as is done, and under them the three lessons of the skill that is open, which is the one they are
 * on: a record each, and their names on one left edge. The one that is next stands among its three as
 * the big one, a key, so its name is on the sheet once and it is seen where it comes. On each record a
 * ring is lit for a practice that is done: having done a thing is no reason for a tick
 * (components/result/Groove.tsx has the tick, for a lesson whose last went better than its first).
 * Nothing here is locked and nothing is counted. Once all fifteen are done there is no next one, and every record is whole.
 *
 * What pressing one opens is lib/lesson-view.ts `lessonHref`. Leaving, it puts its own name
 * in the address of the page under it (`SHEET`), so a way back from a lesson is a way back
 * to it, and not to a record with nothing over it.
 */
export function LessonsSheet({ life, from, onClose }: { life: Life; /** the page it is open over, where that is not Today: a lesson pressed here leads back to it */ from?: From; onClose: () => void }) {
  const [open, setOpen] = useState(() => (left && `/${window.location.search}` === SHEET ? left : life.next.skill));
  /* one stop for Tab, and the arrows go from one to the next */
  const { getItemProps } = useRovingRadio({ values: SKILL_IDS, value: open, onChange: setOpen });
  const second = useSecondTap();
  const go = (e: MouseEvent) => {
    if (second(e)) return e.preventDefault();
    left = open;
    if (window.location.pathname === "/") window.history.replaceState(window.history.state, "", SHEET);
  };
  const whole = isWhole(life);
  const doneOf = (id: TraitId) => (whole ? BAND : life.skills[id]);
  const next = life.next.lesson;
  const hue = (id: TraitId) => ({ "--cut": `var(--dot-${SKILLS.find((k) => k.id === id)!.hue})` }) as CSSProperties;
  return (
    <SheetPage id="lessons" look="lessons" label="Lessons" title="Lessons" onClose={onClose}>
      <div className="lesson-skills booth" data-dark="" role="tablist" aria-label="Skills">
        {SKILLS.map((k, i) => (
          <button key={k.id} type="button" role="tab" id={`skill-${k.id}`} aria-controls={`lessons-${k.id}`} {...getItemProps(i)} aria-selected={k.id === open} aria-label={`${k.name}, ${doneOf(k.id)} of ${BAND} done`} data-press="" className="lesson-skill" style={hue(k.id)} onClick={() => { haptic("select"); setOpen(k.id); }}>
            <span className="skill-disc"><Mini size={64} rings={BAND} own lit={(n) => n < doneOf(k.id)} /></span>
            <small className="cap" aria-hidden="true">{k.name}</small>
          </button>
        ))}
      </div>
      {/* all five are laid in one place, so the sheet is as tall whichever is open and never moves under a finger */}
      <div className="lesson-panels">
        {SKILLS.map((k) => (
          <div key={k.id} role="tabpanel" id={`lessons-${k.id}`} aria-labelledby={`skill-${k.id}`} inert={k.id !== open} data-on={k.id === open ? "" : undefined}>
            {LESSONS.filter((l) => l.trait === k.id).map((l) => {
              const done = doneIn(life, l).length === l.practices.length;
              return !whole && l.id === next.id ? (
                <Link key={l.id} href={lessonHref(l, life, from)} prefetch={false} className="choice next-lesson" data-haptic="tap" data-lesson={l.id} data-next-lesson={l.id} style={hue(l.trait)} onClick={go}>
                  <Mini size={64} rings={3} next lit={(n) => life.practices[l.id].includes(n + 1)} />
                  <span className="min-w-0 flex-1">{l.title}<small>{lineOf(l)}</small></span>
                  <Coming />
                </Link>
              ) : (
                <Link key={l.id} href={lessonHref(l, life, from)} prefetch={false} data-lesson={l.id} data-done={done ? "" : undefined} data-press="row" className="go-row lesson-row" onClick={go}>
                  <span className="lesson-rings" style={hue(l.trait)}><Mini size={48} rings={3} lit={(n) => whole || life.practices[l.id].includes(n + 1)} /></span>
                  <span className="min-w-0 flex-1">{l.title}{done ? <span className="sr-only">, done. </span> : null}<small>{lineOf(l)}</small></span>
                  <Chevron className="flex-none" />
                  <Coming />
                </Link>
              );
            })}
          </div>
        ))}
      </div>
    </SheetPage>
  );
}
