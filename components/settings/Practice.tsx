"use client";

import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Coming } from "@/components/press/Coming";
import { art } from "@/components/press/art";
import { useSecondTap } from "@/components/press/second-tap";
import { Mini } from "@/components/record/Mini";
import { splitHour } from "@/components/settings/Hours";
import { Skeleton } from "@/components/ui/Skeleton";
import type { TraitId } from "@/content/traits";
import type { GoalId } from "@/lib/answers";
import { skillOf } from "@/lib/life";
import { BAND } from "@/lib/record";

/** What each goal is, drawn in the line: the same on the page it is picked on (app/settings/practice/goal). */
export const GOAL_ART: Record<GoalId, ReactNode> = { sharper: art.page, present: art.stage, feet: art.feet, anyone: art.people };
/** And where nobody has said one it is the line with nothing said on it: a dot is what nobody has said yet (components/press/Line.tsx). */
export const NO_GOAL = art.voice([6, 6, 6, 6, 6]);

/**
 * One thing somebody set for themselves, as a key of its own on the front page of Settings:
 * what it is set to, as big as there is room for, its name under that, and its own picture.
 * Side by side they are a bento (app/look/settings.css `.settings-four`), and it is a whole block
 * whether there are four of them or three.
 *
 * `says` is what it is set to in words, and with its name it is all a screen reader is told:
 * "Each day, 1 minute". Null has not been read yet, and then there are dots where it will
 * stand and nothing is guessed at. What is drawn for it (`children`) is only ever the same
 * thing drawn: a figure, a skill in its own colour.
 */
export function Setting({ href, name, says, picture, children, look }: { href: string; name: string; says: string | null; picture?: ReactNode; children?: ReactNode; /** a name for a camera */ look: string }) {
  const second = useSecondTap();
  return (
    <Link href={href} className="choice setting" data-look={look} aria-label={says === null ? name : `${name}, ${says}`} onClick={(e) => { if (second(e)) e.preventDefault(); }}>
      {/* its name first, as it is read out, and under what it is set to, as it is seen */}
      <span className="cap setting-name">{name}</span>
      <span className="setting-is">{says === null ? <Skeleton type="" lines={[64]} /> : (children ?? says)}</span>
      {picture ? <span className="setting-pic" aria-hidden="true">{picture}</span> : null}
      <Coming />
    </Link>
  );
}

/** A number and its unit: "1 minute", "6 pm". The number is a figure, and one with no unit (a phone that says 18) stands by itself. Off is a word. */
export function Figured({ children }: { children: string }) {
  const { n, unit } = splitHour(children);
  return n === null ? <span className="setting-word">{children}</span> : <><b className="fig">{n}</b>{unit ? <span className="setting-unit"> {unit}</span> : null}</>;
}

/**
 * The minutes they said, as they are when they talk: a minute is a ring of ticks, and there is
 * one lit for each of them out of the three there could be.
 */
export const MinuteRings = ({ minutes }: { minutes: number }) => (
  <svg viewBox="0 0 96 96" className="setting-rings" fill="none" strokeWidth="6.500" aria-hidden="true">
    {[[44, 38], [34, 29], [24, 20]].map(([r, ticks], i) => { const apart = (2 * Math.PI * r) / ticks; return <circle key={r} cx="48" cy="48" r={r} data-on={i < minutes ? "" : undefined} strokeDasharray={`2.8 ${(apart - 2.8).toFixed(3)}`} />; })}
  </svg>
);

/**
 * The skill they are on, as a record of its own with a ring for each of its nine recordings:
 * the one it has in the lessons (components/lessons/LessonsSheet.tsx). `done` is how many of
 * them are cut, and null is that nobody has read it: then it is a record with nothing said
 * about it, and never one with none. With no skill it is a record nobody has begun, and no
 * colour is claimed for it.
 */
export const SkillRecord = ({ skill, done }: { skill: TraitId | null; done: number | null }) => (
  <span className="setting-record" style={skill ? ({ "--cut": `var(--dot-${skillOf(skill).hue})` } as CSSProperties) : undefined}><Mini size={96} rings={skill && done !== null ? BAND : 0} own={!!skill} lit={(ring) => ring < (done ?? 0)} /></span>
);

/** The watch he holds on the reminder's own page (components/demos/rig.ts), by itself and as a clock: both hands are at the hour, over the wedge it has gone through. One that is off has stopped, and has no hour on it. */
export function Watch({ hour }: { /** null: off */ hour: number | null }) {
  const at = ((hour ?? 0) % 12) / 12, a = at * 2 * Math.PI, tip = (r: number) => `${(48 + r * Math.sin(a)).toFixed(2)} ${(52 - r * Math.cos(a)).toFixed(2)}`;
  return (
    <svg viewBox="0 0 96 96" className="setting-watch" data-off={hour === null ? "" : undefined} aria-hidden="true">
      <rect x="40" y="0" width="16" height="18" rx="5" className="setting-watch-case" />
      <circle cx="48" cy="52" r="44" className="setting-watch-case" />
      <circle cx="48" cy="52" r="33" className="setting-watch-face" />
      {at ? <path d={`M48 52V24A28 28 0 ${at > 0.5 ? 1 : 0} 1 ${tip(28)}Z`} className="setting-watch-gone" /> : null}
      <path d={`M76 52h-5M48 80v-5M20 52h5${hour === null ? "M48 24v5" : ""}`} className="setting-watch-marks" />
      {hour === null ? null : <g className="setting-watch-hands"><path d="M48 52V27" strokeWidth="4.500" /><path d={`M48 52L${tip(17)}`} strokeWidth="8" /></g>}
    </svg>
  );
}
