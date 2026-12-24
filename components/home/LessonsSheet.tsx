"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { Mini } from "@/components/record/Mini";
import { SheetPage } from "@/components/ui/SheetPage";
import { LESSONS, type Lesson } from "@/content/lessons";
import type { TraitId } from "@/content/traits";
import { haptic } from "@/lib/haptics";
import { SKILLS, isWhole, type Life } from "@/lib/life";
import { BAND } from "@/lib/record";
import { curly } from "@/lib/typeset";
import { useRovingRadio } from "@/lib/use-roving-radio";

const SKILL_IDS = SKILLS.map((k) => k.id);
const EVERY: readonly number[] = [1, 2, 3];
const list = (ns: readonly number[]) => (ns.length < 2 ? ns.join() : `${ns.slice(0, -1).join(", ")} and ${ns[ns.length - 1]}`);

interface Props {
  life: Life;
  /** what there is of a skill on this record (lib/home.ts hereWords) */
  here: (skill: TraitId) => string;
  hrefOf: (lesson: Lesson) => string;
  onClose: () => void;
}

/**
 * All fifteen lessons, under the record. The five skills are small records, each with
 * as much of it cut as is done; under them are the three lessons of the one that is
 * open, which is the one they are on. Nothing here is locked, and pressing one starts
 * it: Talk is only the quickest way to the one that says "next".
 */
export function LessonsSheet({ life, here, hrefOf, onClose }: Props) {
  const [open, setOpen] = useState(life.next.skill);
  /* one stop for Tab, and the arrows go from one to the next */
  const { getItemProps } = useRovingRadio({ values: SKILL_IDS, value: open, onChange: setOpen });
  const whole = isWhole(life);
  const doneOf = (id: TraitId) => (whole ? BAND : life.skills[id]);
  return (
    <SheetPage id="lessons" look="lessons" label="Pick a lesson" title="Pick a lesson" onClose={onClose}>
      <div className="today-skills" role="tablist" aria-label="Skills">
        {SKILLS.map((k, i) => (
          <button key={k.id} type="button" role="tab" id={`skill-${k.id}`} aria-controls={`lessons-${k.id}`} {...getItemProps(i)} aria-selected={k.id === open} aria-label={`${k.name}, ${doneOf(k.id)} of ${BAND}`} data-press="" className="cut-tab" style={{ "--cut": `var(--dot-${k.hue})` } as CSSProperties} onClick={() => { haptic("select"); setOpen(k.id); }}>
            <Mini size={44} rings={BAND} lit={(n) => n < doneOf(k.id)} />
            <small aria-hidden="true">{k.name}</small>
          </button>
        ))}
      </div>
      {/* all five are laid in one place, so the sheet is as tall whichever is open and never moves under a finger */}
      <div className="today-panels">
        {SKILLS.map((k) => (
          <div key={k.id} role="tabpanel" id={`lessons-${k.id}`} aria-labelledby={`skill-${k.id}`} inert={k.id !== open} data-on={k.id === open ? "" : undefined} style={{ "--cut": `var(--dot-${k.hue})` } as CSSProperties}>
            <h3 className="text-detail">{k.name} <span className="today-of">{doneOf(k.id)} of {BAND}{life.round && !whole ? " this time round" : ""}</span></h3>
            <p className="tip today-marks">{here(k.id)}</p>
            <div className="today-lessons">
              {LESSONS.filter((l) => l.trait === k.id).map((l) => {
                const did = whole ? EVERY : life.practices[l.id];
                return (
                  <Link key={l.id} href={hrefOf(l)} prefetch={false} data-lesson={l.id} data-press="" className="choice">
                    <Mini rings={3} lit={(n) => did.includes(n + 1)} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3"><span>{l.title}</span>{l.id === life.next.lesson.id ? <b className="today-next">next</b> : null}</span>
                      <small>{curly(l.blurb)}</small>
                      <span className="sr-only">{did.length === 3 ? "All 3 done" : did.length ? `${list(did)} of 3 done` : "Not started"}</span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </SheetPage>
  );
}
