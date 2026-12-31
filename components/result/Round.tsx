"use client";

/**
 * How a game ended, before what it scored. It is one of his, so he is the one who lost it: he is
 * on the end of the line they made, as big as there is room for, and he goes down when they win and
 * laughs when they do not. The verdict is the title. That game's own number stands in the booth with
 * him, over the line, and on the line is the one place in the recording that decided it, with its
 * name on it. The line plays, as on the score, whose booth sets out from where this one stands.
 *
 * The weekly boss has a page of his own (components/games/BossRound.tsx). What a round came to is
 * lib/result-round.ts.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { Demos } from "@/components/demos/Demos";
import { useShow } from "@/components/press/beats";
import { Booth } from "@/components/rep/Room";
import { Print } from "@/components/rep/Stage";
import { comeFrom, leaveAt } from "@/components/press/carry";
import { Foot, Go, TOP } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { SLOTS } from "@/components/press/Line";
import type { TakeAudio } from "@/components/TakeAudio";
import { clock } from "@/lib/glance";
import { hapticsForCues } from "@/lib/haptic-cues";
import { preloadHaptics } from "@/lib/haptics";
import { lineWithin } from "@/lib/result-line";
import { CUT, type RoundView } from "@/lib/result-round";
import type { UmClip } from "@/lib/result-ums";
import type { Cue } from "@/lib/sound-recipes";
import { curly } from "@/lib/typeset";
import { useHapticCues } from "@/lib/use-haptic-cues";
import { useSoundCues } from "@/lib/use-sound-cues";
import { TakeLine } from "./TakeLine";
import { useRoom } from "./use-room";
import type { Ums } from "./use-ums";

type Next = { label: string; onClick: () => void };
const his = (el: RefObject<HTMLElement | null>) => (el.current?.querySelector(".demos") as HTMLElement | null) ?? null;

/** ms: the place that decided it, the verdict with its number, what the number counts, the way on */
const AT = [340, 780, 1120, 1560] as const;
/** how many places of the line his paw print takes (components/rep/Stage.tsx) */
const PAW = 4;
const WON: readonly Cue[] = [{ sound: "round", atMs: AT[1], slot: "head" }];

export function Round({ view, next, take, ums, clips, places, bars, seconds, quiets, busy = false, go }: {
  view: RoundView;
  /** what opens next, said plainly */
  next: string | null;
  take: TakeAudio;
  ums: Ums;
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

  const { long } = view;
  const line = useMemo(() => lineWithin(bars, seconds, long), [bars, seconds, long]);
  const on = (t: number) => Math.min(SLOTS - 1, Math.max(0, Math.floor((t / Math.max(0.1, long)) * SLOTS)));
  const pink = useMemo(() => places.map((p) => Math.floor((p / SLOTS) * Math.min(1, seconds / long) * SLOTS)), [places, seconds, long]);
  /* a quiet is light blue, and what was left of a clock they beat is green: it is the number, drawn */
  const hues = useMemo(() => {
    const all = new Map<number, string>();
    for (const q of quiets) for (let i = on(q.t); i <= on(q.t + q.len - 0.05); i++) if (!line[i]) all.set(i, "var(--quiet)");
    if (view.left && told) for (let i = on(view.left.from) + 1; i < SLOTS; i++) all.set(i, "var(--good-ink)");
    /* his paw came down on four places of it (`Print`), and there it stands on the booth, with its rings, and not on a patch of it */
    if (marked) for (const m of view.marks) if (m.says === CUT) for (let i = Math.min(SLOTS - PAW, Math.max(0, on(m.t) - PAW / 2 + 1)), k = 0; k < PAW; i++, k++) all.set(i, "transparent");
    return all;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quiets, line, view, told, marked]);
  /* the line goes on to the score's booth, and he does not: he is not on that page */
  const leave = () => { leaveAt("line", row.current); go.onClick(); };
  const pops = hurried ? "" : "land";
  return (
    <>
      <div data-round={view.won ? "won" : "lost"} data-points="" className="score round" style={{ paddingTop: TOP }}>
        <p className="sr-only" role="status">{told ? `${view.title}. ${view.number} ${view.counts}` : ""}</p>
        <h1 ref={head} tabIndex={-1} className="round-title outline-none!"><span key={told ? "told" : "wait"} className={`block ${told ? pops : ""}`} style={{ transformOrigin: "0 50%", visibility: told ? undefined : "hidden" }}>{curly(view.title)}</span></h1>
        <Booth className="round-booth" rings>
          <div ref={stage} className="score-stage">
            <div ref={words} className="score-words">
              <p key={told ? "told" : "wait"} className={`huge ${told ? pops : ""}`} style={{ transformOrigin: "0 50%", visibility: told ? undefined : "hidden" }}>{view.number}</p>
              <p className={`round-counts ${counted && !hurried ? "rise" : ""}`} style={{ visibility: counted ? undefined : "hidden" }}>{curly(view.counts)}</p>
            </div>
            <div ref={him} className="score-him"><Demos pose={!told ? "focused" : view.won ? "beaten" : "smug"} size="var(--him)" /></div>
          </div>
          <div className="round-line">
            <TakeLine ref={row} take={take} ums={ums} clips={clips} places={pink} seconds={seconds} long={long} bars={line} hues={hues} height="var(--tall-line)" tone="var(--voice)" label={`Your recording, ${clock(seconds)}`} />
            {marked ? view.marks.map((m) => <Mark key={m.t} at={(on(m.t) + 0.5) / SLOTS} says={m.says} />) : null}
          </div>
        </Booth>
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
