"use client";

/**
 * One lesson: what it is called, what to do, and its three practices, which are three
 * grooves on a record of its own (components/record/Three.tsx). Talk is the next of them,
 * and each can be pressed by itself: what it asks them to talk about, and the recording that
 * did it once it is done.
 *
 * What is done is read off the recordings and never kept beside them (lib/life.ts,
 * lib/lesson-view.ts), so it is what the sheet says (LessonsSheet.tsx). Until that is read
 * nothing here is a nought and nothing is next, and if it cannot be read the three practices
 * still work: only which one comes next is not known.
 */

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useLayoutEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { Coming } from "@/components/press/Coming";
import { Key, KeyLink } from "@/components/press/Key";
import { Tick } from "@/components/press/icons";
import { Groove } from "@/components/record/Groove";
import { Three, type Ring } from "@/components/record/Three";
import { ErrorLine } from "@/components/ui/ErrorState";
import { FooterShelf } from "@/components/ui/FooterShelf";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { lessonById, type Lesson } from "@/content/lessons";
import type { Pool } from "@/content/portfolio";
import { backFrom, fromParam, withFrom } from "@/lib/back-from";
import { lessonCounts } from "@/lib/groove-note";
import { practiceCount } from "@/lib/glance";
import { ALL_DONE, SHEET, closedHere, isNewTo, lessonHref, lessonView, ringsLabel } from "@/lib/lesson-view";
import { grooveFor, isOnRecord, skillOf, type Said } from "@/lib/life";
import { poolHere } from "@/lib/pool";
import { restartRulesOf } from "@/lib/restarts";
import { countIn, countThen } from "@/lib/trait-sheet";
import { measured } from "@/lib/trait-readings";
import { curly } from "@/lib/typeset";
import { useWarm } from "@/lib/use-warm";
import { AllDone } from "./AllDone";
import { useSaid } from "./useSaid";

/** What was on each lesson's record the last time it was looked at, this visit: a ring that was not is cut as they watch. */
const seen = new Map<string, number[]>();
/** And the first time it is looked at, one made as lately as this is why they are here. */
const JUST_NOW_MS = 5 * 60_000;

export function OneLesson({ id }: { id: string }) {
  const lesson = lessonById(id)!;
  const skill = skillOf(lesson.trait);
  const router = useRouter();
  const { spine, life, rows, said, failed, online, retry } = useSaid();
  /* Whose topics they are given. The server's page knows nobody's. */
  const warm = useWarm();
  const [pool, setPool] = useState<Pool | null>(() => (warm ? poolHere() : null));
  useEffect(() => setPool(poolHere()), []);

  const from = typeof window === "undefined" ? undefined : fromParam(new URLSearchParams(window.location.search).get("from"));
  const view = useMemo(() => lessonView(lesson, { filed: spine, pool, back: withFrom(`/lessons/${lesson.id}`, from) }), [lesson, spine, pool, from]);
  const rowOf = useMemo(() => new Map((said ?? []).map((r) => [r.id, r as Said])), [said]);
  const rings: Ring[] = useMemo(() => view.practices.map((p) => {
    if (!p.done) return p.next ? "next" : null;
    const row = rowOf.get(p.rep ?? "");
    return row ? grooveFor(row) : "done";
  }), [view, rowOf]);
  /* which recording of theirs each one is, for the colour of the record it is on */
  const places = useMemo(() => new Map((spine ?? []).filter(isOnRecord).sort((a, b) => (a.created_at < b.created_at ? -1 : 1)).map((r, i) => [r.id, i])), [spine]);

  /* The one that was not on it the last time they looked: they have just made it. */
  const [arriving, setArriving] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (view.done === null) return;
    const done = view.practices.filter((p) => p.done);
    const before = seen.get(lesson.id);
    seen.set(lesson.id, done.map((p) => p.n));
    const made = (id: string | null) => Date.parse(spine?.find((r) => r.id === id)?.created_at ?? "");
    const fresh = done.filter((p) => (before ? !before.includes(p.n) : Date.now() - made(p.rep) < JUST_NOW_MS));
    if (fresh.length === 1) setArriving(fresh[0].n - 1);
  }, [view, lesson.id, spine]);

  /* What the last one had of this skill, as it was counted, and what the one on day one had (lib/trait-sheet.ts). */
  const number = useMemo(() => {
    if (!rows || !spine) return null;
    const day1 = rows.find((r) => r.id === spine.find(isOnRecord)?.id), can = rows.filter((r) => measured(r) && countIn(lesson.trait, r) !== null), last = can.at(-1);
    if (!last) return null;
    /* one counted by other rules is not what it was on day one (lib/restarts.ts) */
    const then = day1 && day1 !== last && can.includes(day1) && (lesson.trait !== "repairs" || restartRulesOf(day1.dimensions) === restartRulesOf(last.dimensions)) ? countIn(lesson.trait, day1) : null;
    return { ...countIn(lesson.trait, last)!, since: then && `${countThen(then)} on day\u00a01` };
  }, [rows, spine, lesson.trait]);

  /* How each of its three went, once there are three: "6, then 3, then 1 clean pauses", and whether the last was better than the first. */
  const three = useMemo(() => {
    const takes = view.all && rows ? view.practices.map((p) => rows.find((r) => r.id === p.rep)) : [];
    return takes.length && takes.every((t) => !!t) ? lessonCounts(lesson.trait, takes.map((t) => practiceCount(lesson.trait, { fillers: t!.filler_count, pauses: t!.pauses ?? [], wpm: t!.wpm, index: t!.ethos_index }))) : null;
  }, [view, rows, lesson.trait]);

  if (life && spine && closedHere(spine, lesson)) return <AllDone life={life} filed={spine} onBack={() => router.replace(SHEET)} />;

  /* A practice can be pressed as soon as it is known what is done, and where that will not be known. */
  const up = spine !== null || failed;
  /* What Talk starts. Where what they have done could not be read, that is the first: doing one twice loses nothing. */
  const go = view.practices.find((p) => p.next) ?? (failed ? view.practices[0] : undefined);
  /* The one after a finished one is the one Today has. Where that is this one again, there is only Again. */
  const next = view.all && life && life.next.lesson.id !== lesson.id ? life.next.lesson : null;
  /* nobody has said anything in this skill yet: it is heard before it is tried */
  const first = !!life && isNewTo(lesson.trait, life);
  return (
    <main className="lesson" data-whole={view.all ? "" : undefined} style={{ "--cut": `var(--dot-${skill.hue})` } as CSSProperties}>
      <Suspense fallback={<Head lesson={lesson} all={view.all} from={null} />}><Headed lesson={lesson} all={view.all} /></Suspense>

      {view.all ? (
        /* all three are on it: it is the page, and there is nothing left to choose */
        <>
          {three ? <p className="lesson-said" data-look="lesson-number">{three.says[0].toUpperCase() + three.says.slice(1)}</p> : null}
          <div className="lesson-whole booth" data-dark=""><span className="booth-rings" aria-hidden="true" /><Three rings={rings} ticked={three?.better} hue={skill.hue} size="var(--whole)" arriving={arriving} label={ringsLabel(view)} /></div>
        </>
      ) : (
        <>
          <div className="lesson-top booth" data-dark="" style={{ "--hue-ink": `var(--${skill.hue}-ink)` } as CSSProperties}>
            <span className="booth-rings" aria-hidden="true" />
            {up ? <Three rings={rings} hue={skill.hue} size="var(--lesson-disc)" arriving={arriving} label={spine ? ringsLabel(view) : "Which of them are done isn’t known"} />
              : <Skeleton shape="disc" className="size-[var(--lesson-disc)] flex-none" />}
            <div className="min-w-0 flex-1">
              {number ? (
                <p className="lesson-number" data-look="lesson-number">
                  <b>{number.n}</b>
                  <span>{number.of}, last time</span>
                  {number.since ? <span>{number.since}</span> : null}
                </p>
              ) : rows ? <p className="tip">{rows.length ? "Your next recording is counted for this." : "Talk once, and what I count goes here."}</p>
                : failed ? (online ? <ErrorLine onRetry={retry}>{spine ? "What I counted didn’t load." : "What you’ve done here didn’t load."}</ErrorLine> : <p role="alert" className="text-body text-pretty text-ink-2">You’re offline. All three still work, and send themselves when you’re online.</p>)
                : <><Skeleton type="lesson-of" lines={[92]} /><Skeleton type="text-body" lines={["100%", "70%"]} className="mt-2" /></>}
            </div>
          </div>

          <ol className="lesson-three" aria-label="Its three practices">
            {view.practices.map((p) => (
              <li key={p.n}>
                <Practice href={up ? p.href : null} done={p.done} now={p.next} just={arriving === p.n - 1} n={p.n} art={<Groove of={p.done ? (rowOf.get(p.rep ?? "") ?? null) : up ? "waiting" : null} no={places.get(p.rep ?? "") ?? spine?.length ?? 0} size="100%" arriving={arriving === p.n - 1} />}>
                  {p.topic === null ? <span className="relative block"><span className="invisible">Ag</span><Skeleton className="absolute inset-y-[18%] left-0 w-3/4" /></span> : curly(p.topic)}
                  {p.memory ? <small>The topic hides when you start</small> : null}
                </Practice>
              </li>
            ))}
          </ol>
        </>
      )}

      <FooterShelf hairline="under">
        <div className="grid gap-2">
          {next && life ? <KeyLink href={lessonHref(next, life, from)} data-lesson-key="">{`Next: ${next.title}`}</KeyLink>
            : first ? <KeyLink href={lessonHref(lesson, life, from)} data-lesson-key="">Show me</KeyLink>
            : go?.href ? <KeyLink href={go.href} data-lesson-key="">{view.all ? "Again" : "Talk for a minute"}</KeyLink>
            : <Key disabled data-lesson-key="">Talk for a minute</Key>}
          {next && go?.href ? <KeyLink tone="quiet" href={go.href} data-lesson-again="">Again</KeyLink> : null}
        </div>
      </FooterShelf>
    </main>
  );
}

/** Its back goes where they came from: the lessons, or what a `?from=` names. */
function Headed(p: { lesson: Lesson; all: boolean }) {
  return <Head {...p} from={useSearchParams().get("from")} />;
}
function Head({ lesson, all, from }: { lesson: Lesson; all: boolean; from: string | null }) {
  const parent = backFrom(from, "lessons");
  /* The sheet they pressed it in is the page under this one, by its name in the address (LessonsSheet.tsx): back is back to it, and does not open another. */
  const [under, setUnder] = useState(false);
  useEffect(() => {
    const nav = (window as { navigation?: { currentEntry?: { index: number } | null; entries?: () => { url: string | null }[] } }).navigation;
    const url = nav?.entries?.()[(nav.currentEntry?.index ?? 0) - 1]?.url;
    setUnder(!!url && url.endsWith(SHEET));
  }, []);
  return (
    <ScreenHeader
      back={under && parent.label === "Lessons" ? { ...parent, href: SHEET } : parent}
      title={lesson.title}
      subtitle={all ? <b className="font-bold text-ink" data-lesson-done="">{ALL_DONE}</b> : curly(lesson.blurb)}
    />
  );
}

/** One of the three. It starts that one, so it is a key: the recording that did it, or the dots where it will go, and what it asks. */
function Practice({ n, href, done, now, just, art, children }: { n: number; href: string | null; done: boolean; now: boolean; /** they have this moment made it: it is ticked once its groove is on */ just: boolean; art: ReactNode; children: ReactNode }) {
  const inside = (
    <>
      <span className="lesson-groove">{art}</span>
      <span className="min-w-0 flex-1"><span className="sr-only">Practice {n}{done ? ", done" : now ? ", next" : ""}: </span>{children}</span>
      {done ? <span className={`lesson-tick ${just ? "land" : ""}`} style={just ? { animationDelay: "1280ms", animationFillMode: "both" } : undefined} aria-hidden="true"><Tick size={20} /></span> : null}
    </>
  );
  return href
    ? <Link href={href} prefetch={false} className="choice" data-haptic="tap" data-practice={n} data-done={done ? "" : undefined}>{inside}<Coming /></Link>
    : <div className="choice" aria-disabled="true" data-practice={n}>{inside}</div>;
}
