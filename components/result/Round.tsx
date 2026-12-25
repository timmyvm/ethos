"use client";

/**
 * How a game ended, before what it scored. It is one of his, so he is the one who lost it: he is
 * on the end of the line they made, as big as there is room for, and he goes down when they win and
 * laughs when they do not. The verdict, that game's own number, and the one place in the recording
 * that decided it, with its name on it. The line plays, as on the score.
 *
 * The weekly boss is his points instead (`BossRound`): they stand up one after another out from under
 * his feet, and under each is what they said that did it.
 *
 * What a round came to is lib/result-round.ts, and a boss lib/result-boss.ts.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { AiReport } from "@/components/AiReport";
import { Demos } from "@/components/demos/Demos";
import { useShow } from "@/components/press/beats";
import { Print } from "@/components/rep/Stage";
import { comeFrom, leaveAt } from "@/components/press/carry";
import { Foot, Go, TOP } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { SLOTS } from "@/components/press/Line";
import type { TakeAudio } from "@/components/TakeAudio";
import { clock } from "@/lib/glance";
import { hapticsForCues } from "@/lib/haptic-cues";
import { preloadHaptics } from "@/lib/haptics";
import { bossCues, bossLine, bossShow, bossVerdict, type ListedPoint, type WrongPoint } from "@/lib/result-boss";
import { lineWithin } from "@/lib/result-line";
import { CUT, type RoundView } from "@/lib/result-round";
import type { UmClip } from "@/lib/result-ums";
import type { Cue } from "@/lib/sound-recipes";
import { curly } from "@/lib/typeset";
import { useHapticCues } from "@/lib/use-haptic-cues";
import { useSoundCues } from "@/lib/use-sound-cues";
import { BossRow } from "./BossRow";
import { PointList } from "./PointList";
import { TakeLine } from "./TakeLine";
import { useRoom } from "./use-room";
import { useUms } from "./use-ums";

type Next = { label: string; onClick: () => void };
const his = (el: RefObject<HTMLElement | null>) => (el.current?.querySelector(".demos") as HTMLElement | null) ?? null;

/** ms: the place that decided it, the verdict with its number, what the number counts, the way on */
const AT = [340, 780, 1120, 1560] as const;
const WON: readonly Cue[] = [{ sound: "round", atMs: AT[1], slot: "head" }];

export function Round({ view, next, take, clips, places, bars, seconds, quiets, busy = false, go }: {
  view: RoundView;
  /** what opens next, said plainly */
  next: string | null;
  take: TakeAudio;
  clips: readonly UmClip[];
  /** the seconds of the ums, and where they went quiet, on the recording's own clock */
  places: readonly number[];
  bars: readonly number[];
  seconds: number;
  quiets: readonly { t: number; len: number }[];
  busy?: boolean;
  go: Next;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const him = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLHeadingElement>(null);
  useRoom(stage, words, row, { most: 240 });
  useLayoutEffect(() => { comeFrom("line", row.current); comeFrom("him", his(him)); }, []);
  useEffect(() => { head.current?.focus({ preventScroll: true }); preloadHaptics(["roundWon"]); }, []);
  const { n, hurried } = useShow(AT);
  const [marked, told, counted, ready] = [n > 0, n > 1, n > 2, n > 3];
  const cues = view.won ? (hurried ? WON.map((c) => ({ ...c, atMs: 0 })) : [...WON]) : null;
  useSoundCues(cues);
  useHapticCues(cues ? hapticsForCues(cues) : null);
  const ums = useUms(take, clips);

  const { long } = view;
  const line = useMemo(() => lineWithin(bars, seconds, long), [bars, seconds, long]);
  const on = (t: number) => Math.min(SLOTS - 1, Math.max(0, Math.floor((t / Math.max(0.1, long)) * SLOTS)));
  const pink = useMemo(() => places.map((p) => Math.floor((p / SLOTS) * Math.min(1, seconds / long) * SLOTS)), [places, seconds, long]);
  /* a quiet is light blue, and what was left of a clock they beat is green: it is the number, drawn */
  const hues = useMemo(() => {
    const all = new Map<number, string>();
    for (const q of quiets) for (let i = on(q.t); i <= on(q.t + q.len - 0.05); i++) if (!line[i]) all.set(i, "var(--quiet)");
    if (view.left && told) for (let i = on(view.left.from) + 1; i < SLOTS; i++) all.set(i, "var(--good)");
    return all;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quiets, line, view, told]);
  const leave = () => { ums.stop(); leaveAt("line", row.current); leaveAt("him", his(him)); go.onClick(); };
  const pops = hurried ? "" : "land";
  return (
    <>
      <div data-round={view.won ? "won" : "lost"} data-points="" className="score round" style={{ paddingTop: TOP }}>
        <p className="sr-only" role="status">{told ? `${view.title}. ${view.number} ${view.counts}` : ""}</p>
        <div ref={stage} className="score-stage">
          <div ref={words} className="score-words">
            <div key={told ? "told" : "wait"} className={told ? pops : ""} style={{ transformOrigin: "0 50%", visibility: told ? undefined : "hidden" }}>
              <h1 ref={head} tabIndex={-1} className="round-title outline-none!">{curly(view.title)}</h1>
              <p className="huge">{view.number}</p>
            </div>
            <p className={`round-counts ${counted && !hurried ? "rise" : ""}`} style={{ visibility: counted ? undefined : "hidden" }}>{curly(view.counts)}</p>
          </div>
          <div ref={him} className="score-him"><Demos pose={!told ? "focused" : view.won ? "beaten" : "smug"} size="var(--him)" /></div>
        </div>
        <div style={{ position: "relative" }}>
          <TakeLine ref={row} take={take} ums={ums} clips={clips} places={pink} seconds={seconds} long={long} bars={line} hues={hues} height="var(--tall-line)" label={`Your recording, ${clock(seconds)}`} />
          {marked ? view.marks.map((m) => <Mark key={m.t} at={(on(m.t) + 0.5) / SLOTS} says={m.says} />) : null}
        </div>
        <p className={`round-next ${counted && !hurried ? "rise" : ""}`} style={{ visibility: counted ? undefined : "hidden" }}>{next}</p>
      </div>
      <Foot>{busy ? <Key busy>{go.label}</Key> : <Go after={0} ready={ready} wants="One moment" onClick={leave}>{go.label}</Go>}</Foot>
    </>
  );
}

/** A post in the line with its name under it. However near an edge it is, its name is on the page. */
function Mark({ at, says }: { at: number; says: string }) {
  const el = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const name = el.current, wide = name?.offsetParent?.clientWidth;
    if (!name || !wide) return;
    const half = name.offsetWidth / 2;
    name.style.left = `${Math.min(wide - half, Math.max(half, at * wide))}px`;
  }, [at]);
  /* where he cut in is the print of his paw, as it was on the line while they talked */
  return <span className="round-mark" style={{ "--at": at } as React.CSSProperties}>{says === CUT ? <Print at={at} /> : <i />}<b ref={el}>{says}</b></span>;
}

/* ------------------------------------------------------------------ the weekly boss */

/** How tall a list that has to scroll is, so that it ends under a line and not through one. */
function wholeLines(box: HTMLElement): number {
  /* a phone may be drawn smaller than it is laid out */
  const top = box.getBoundingClientRect().top, k = box.getBoundingClientRect().height / (box.offsetHeight || 1) || 1;
  const ends = [...box.querySelectorAll("p")].flatMap((p) => {
    const each = parseFloat(getComputedStyle(p).lineHeight) || 24, from = (p.getBoundingClientRect().top - top) / k + box.scrollTop;
    return Array.from({ length: Math.round(p.offsetHeight / each) }, (_, i) => from + (i + 1) * each);
  });
  return Math.round(Math.max(120, ...ends.filter((y) => y + UNDER_PX <= box.offsetHeight)) + UNDER_PX);
}
/** so much of the next one is only the space over it */
const UNDER_PX = 3;

export function BossRound({ topic, fight, of, listed, index, last, beaten, repId, busy = false, go }: {
  topic: string;
  /** his points and which were covered, or null where the check of them did not come back */
  fight: { points: { covered: boolean; at: { from: number } | null }[]; covered: number } | null;
  of: number;
  listed: { points: ListedPoint[]; other: WrongPoint[] } | null;
  index: number | null;
  last: number | null | undefined;
  beaten: boolean;
  repId: string | null;
  busy?: boolean;
  go: Next;
}) {
  const head = useRef<HTMLHeadingElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const him = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { comeFrom("him", his(him)); }, []);
  useEffect(() => { head.current?.focus({ preventScroll: true }); preloadHaptics(["starLand", "bossBeaten"]); }, []);
  /* fixed as it starts, with what it is of */
  const [show] = useState(() => bossShow({ points: (fight?.points ?? []) as Parameters<typeof bossShow>[0]["points"] }, beaten));
  const { n, hurried } = useShow(show.beats);
  const all = show.order.length;
  const stood = Math.min(n, all);
  const [told, lined, ready] = [n > all, n > all + 1, n > all + 2];
  const cues = bossCues(show, hurried);
  useSoundCues(cues);
  useHapticCues(hapticsForCues(cues));
  const up = useMemo(() => new Set(show.order.slice(0, stood)), [show, stood]);
  /* the one that has just stood up is on the screen, whatever phone it is, and then it is read from the top */
  useEffect(() => {
    const box = words.current;
    if (!box || hurried) return;
    const li = stood ? box.querySelectorAll<HTMLElement>(".point-list > li")[show.order[stood - 1]] : null;
    if (told) box.scrollTo({ top: 0, behavior: "smooth" });
    else if (li && box.scrollHeight > box.clientHeight) box.scrollTo({ top: Math.max(0, li.offsetTop - (box.clientHeight - li.offsetHeight) / 2), behavior: "smooth" });
  }, [stood, told, hurried, show]);

  /* All of it on the screen at once, whatever phone it is: their quotes give way first, to a line each, then he does and the words with him, and only then does it scroll. */
  const [down, setDown] = useState(0);
  const [under, setUnder] = useState(false);
  useLayoutEffect(() => {
    const box = words.current;
    if (!box) return;
    if (down < 2 && box.scrollHeight > box.clientHeight + 1) return setDown(down + 1);
    if (box.scrollHeight > box.clientHeight + 1) box.style.maxHeight = `${wholeLines(box)}px`;
    const look = () => setUnder(box.scrollHeight - box.scrollTop - box.clientHeight > 12);
    look();
    box.addEventListener("scroll", look, { passive: true });
    return () => box.removeEventListener("scroll", look);
  }, [down]);

  const checked = fight !== null;
  const verdict = bossVerdict({ beaten, checked });
  const line = bossLine({ covered: fight?.covered ?? null, of, index, last, beaten });
  const leave = () => { leaveAt("him", his(him)); go.onClick(); };
  return (
    <>
      <div data-round={beaten ? "won" : "lost"} data-boss="" data-step-down={down || undefined} className="boss-round" style={{ paddingTop: TOP }}>
        <p className="sr-only" role="status">{told ? `${topic}. ${verdict}. ${line}` : ""}</p>
        <h1 ref={head} tabIndex={-1} className="round-title outline-none!">
          {told || !checked ? <span key="told" className={told && checked && !hurried ? "land" : ""} data-won={beaten && checked ? "" : undefined}>{verdict}</span> : <span key="count"><span className="figures-fixed">{stood}</span> of {of} points</span>}
        </h1>
        <p className={`round-counts ${lined && !hurried ? "rise" : ""}`} style={{ visibility: lined ? undefined : "hidden" }}>{line}</p>
        {listed ? (
          <div ref={words} data-under={under ? "" : undefined} className="boss-round-words">
            <PointList points={listed.points} other={listed.other} up={up} short={down ? 38 : 68} />
            <p className="take-whose">AI-generated feedback. <AiReport where="Results, the points" id={repId} /></p>
          </div>
        ) : null}
        <div ref={him} className="boss-round-row">
          <BossRow of={of} up={[...up]} on={checked ? show.on[stood] : "behind"} pose={!checked ? "neutral" : !told ? "focused" : beaten ? "beaten" : "smug"} tall={!checked ? "min(270px, 40cqh)" : down > 1 ? "min(118px, 16cqh)" : "min(150px, 19cqh)"} felt={!hurried} />
        </div>
      </div>
      <Foot>{busy ? <Key busy>{go.label}</Key> : <Go after={0} ready={ready} wants={checked ? "Counting your points" : undefined} onClick={leave}>{go.label}</Go>}</Foot>
    </>
  );
}
