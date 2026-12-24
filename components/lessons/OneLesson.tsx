"use client";

/**
 * One lesson, for somebody who came to it by a link, a reminder, the command menu
 * or a recording, and wants to read before they talk. It is the sheet under Today's
 * record grown up (components/home/LessonsSheet.tsx): the skill it is for, its name,
 * its one line, and its three practices as three grooves on a small record. Each of
 * them can be pressed; Talk is the next.
 *
 * What is done is read off the recordings and never kept beside them (lib/life.ts,
 * lib/lesson-view.ts), so it is what the sheet says. Until that is read nothing
 * here is a nought and nothing is next, and if it cannot be read the three practices
 * still work: only which one comes next is not known.
 */

import Link from "next/link";
import { Coming } from "@/components/press/Coming";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { Key, KeyLink } from "@/components/press/Key";
import { Tick } from "@/components/press/icons";
import { Mini } from "@/components/record/Mini";
import { Three, type Ring } from "@/components/record/Three";
import { FooterShelf } from "@/components/ui/FooterShelf";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { lessonById, type Lesson } from "@/content/lessons";
import type { Pool } from "@/content/portfolio";
import { backFrom, withFrom, fromParam } from "@/lib/back-from";
import { ALL_DONE, MEASURES, lessonView, ringsLabel } from "@/lib/lesson-view";
import { grooveFor, isOnRecord, skillOf } from "@/lib/life";
import { poolHere } from "@/lib/pool";
import { skillRows } from "@/lib/trait-sheet";
import { curly } from "@/lib/typeset";
import { useWarm } from "@/lib/use-warm";
import { useSaid } from "./useSaid";

/** What was on each lesson's record the last time it was looked at, this visit: a ring that was not is cut as they watch. */
const seen = new Map<string, number[]>();

export function OneLesson({ id }: { id: string }) {
  const lesson = lessonById(id)!;
  const skill = skillOf(lesson.trait);
  const { spine, rows, said, failed, online, again, retry } = useSaid();
  /* Whose topics they are given. The server's page knows nobody's. */
  const warm = useWarm();
  const [pool, setPool] = useState<Pool | null>(() => (warm ? poolHere() : null));
  useEffect(() => setPool(poolHere()), []);

  const from = typeof window === "undefined" ? undefined : fromParam(new URLSearchParams(window.location.search).get("from"));
  const view = useMemo(() => lessonView(lesson, { filed: spine, pool, back: withFrom(`/lessons/${lesson.id}`, from) }), [lesson, spine, pool, from]);
  const rings: Ring[] = useMemo(() => view.practices.map((p) => {
    if (!p.done) return p.next ? "next" : null;
    const row = said?.find((r) => r.id === p.rep);
    return row ? grooveFor(row) : "done";
  }), [view, said]);

  /* The one that was not on it the last time they looked: they have just made it. */
  const [arriving, setArriving] = useState<number | null>(null);
  useEffect(() => {
    if (view.done === null) return;
    const done = view.practices.filter((p) => p.done).map((p) => p.n);
    const before = seen.get(lesson.id);
    seen.set(lesson.id, done);
    const fresh = before ? done.filter((n) => !before.includes(n)) : [];
    if (fresh.length === 1) setArriving(fresh[0] - 1);
  }, [view, lesson.id]);

  /* The number You has for this skill, and which way it has gone (lib/trait-sheet.ts). */
  const number = useMemo(() => {
    if (!rows || !spine) return null;
    const first = spine.find(isOnRecord)?.id;
    return skillRows([lesson.trait], rows, rows.find((r) => r.id === first) ?? null)[0];
  }, [rows, spine, lesson.trait]);
  /* A practice can be pressed as soon as it is known what is done, and where that will not be known. */
  const up = spine !== null || failed;
  /* What Talk starts. Where what they have done could not be read, that is the first: doing one twice loses nothing. */
  const go = view.practices.find((p) => p.next) ?? (failed ? view.practices[0] : undefined);

  return (
    <main className="lesson" style={{ "--cut": `var(--dot-${skill.hue})` } as CSSProperties}>
      <Suspense fallback={<Head lesson={lesson} name={skill.name} all={view.all} from={null} />}><Headed lesson={lesson} name={skill.name} all={view.all} /></Suspense>

      <div className="lesson-top">
        {up ? <Three rings={rings} hue={skill.hue} size="var(--lesson-disc)" arriving={arriving} label={spine ? ringsLabel(view) : "Which of them are done isn’t known"} />
          : <Skeleton className="size-[var(--lesson-disc)] flex-none" rounded="rounded-full" />}
        <div className="min-w-0 flex-1">
          {number?.value ? (
            <p className="lesson-number" data-look="lesson-number">
              <b>{number.value}</b>
              <span>{MEASURES[lesson.trait]}, last time</span>
              {number.better ? <span className="lesson-better">{number.better}</span> : null}
            </p>
          ) : rows ? <p className="tip">{rows.length ? "Your next recording gets a number for this." : "Talk once and your number goes here."}</p>
            : failed ? (
              <div role="alert">
                <p className="text-row">{!online ? "You’re offline" : spine ? "Your number didn’t load" : "What you’ve done here didn’t load"}</p>
                <p className="mt-1 text-caption text-ink-2">{online ? "All three still work." : "All three still work. They send themselves later."}</p>
                <Key tone="plain" size="s" busy={again} className="mt-3" onClick={retry}>Try again</Key>
              </div>
            ) : <><Skeleton className="h-10 w-24" /><Skeleton className="mt-3 h-4 w-full max-w-40" /><Skeleton className="mt-2 h-4 w-24" /></>}
        </div>
      </div>

      <ol className="lesson-three" aria-label="Its three practices">
        {view.practices.map((p) => (
          <li key={p.n}>
            <Practice href={up ? p.href : null} done={p.done} now={p.next} n={p.n}>
              {p.topic === null ? <span className="relative block"><span className="invisible">Ag</span><Skeleton className="absolute inset-y-[18%] left-0 w-3/4" /></span> : curly(p.topic)}
              {p.memory ? <small>From memory</small> : null}
            </Practice>
          </li>
        ))}
      </ol>

      <FooterShelf hairline="under">
        {go?.href ? <KeyLink href={go.href} data-lesson-key="">{view.all ? "Again" : "Talk for a minute"}</KeyLink> : <Key disabled data-lesson-key="">Talk for a minute</Key>}
      </FooterShelf>
    </main>
  );
}

/** Its back goes where they came from: the lessons, or what a `?from=` names. */
function Headed(p: { lesson: Lesson; name: string; all: boolean }) {
  return <Head {...p} from={useSearchParams().get("from")} />;
}
const Head = ({ lesson, name, all, from }: { lesson: Lesson; name: string; all: boolean; from: string | null }) => (
  <ScreenHeader
    back={backFrom(from, "lessons")}
    title={lesson.title}
    subtitle={curly(lesson.blurb)}
    eyebrow={<span className="flex items-center gap-2"><i className="skill-dot" style={{ background: "var(--cut)" }} aria-hidden="true" />{name}{all ? <b className="ml-auto font-bold text-good-ink" data-lesson-done="">{ALL_DONE}</b> : null}</span>}
  />
);

/** One of the three. It starts that one, so it is a key: its ring of the record, what it asks, and whether it is done or the next. */
function Practice({ n, href, done, now, children }: { n: number; href: string | null; done: boolean; now: boolean; children: ReactNode }) {
  const inside = (
    <>
      <span style={{ "--cut": done ? undefined : now ? "var(--go)" : "#a8a29d" } as CSSProperties}><Mini rings={3} lit={(ring) => ring === n - 1} /></span>
      <span className="min-w-0 flex-1"><span className="sr-only">Practice {n}{done ? ", done" : now ? ", next" : ""}: </span>{children}</span>
      {done ? <span className="lesson-tick" aria-hidden="true"><Tick size={17} /></span> : now ? <span className="aside" data-his="" aria-hidden="true">next</span> : null}
    </>
  );
  return href
    ? <Link href={href} prefetch={false} className="choice" data-practice={n} data-done={done ? "" : undefined}>{inside}<Coming /></Link>
    : <div className="choice" aria-disabled="true" data-practice={n}>{inside}</div>;
}
