"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { DemosFigure } from "@/components/DemosClip";
import { IconBubble, IconPauseSm, IconPlay } from "@/components/Icon";
import { ScoringWave } from "@/components/ScoringWave";
import { useTakeAudio } from "@/components/TakeAudio";
import { IconSwap } from "@/components/ui/IconSwap";
import { prefersReducedMotion } from "@/lib/prefs";
import { SPRING, springEasing, springMs } from "@/lib/spring";
import { takeClock } from "@/lib/take-outcome";

/**
 * The take's warm panel, one component for the scoring wait and the take
 * at rest (the premium-states plan's deferred merge; the review of that
 * round: the failure landed as a cut, the wait's panel leaving and a
 * second one, twice as tall and 150px lower, arriving in the next frame).
 *
 * One `<section>` on the topic card's ground (`.topic-card
 * scoring-panel`), "Recorded" and the length the phone measured, the
 * take's own wave along its floor:
 *
 *   wait   Demos standing on the recording, listening; the wave 64 tall
 *          with its scan passing over it (resting while the send is
 *          stalled); the wait's one line or a game's fact under the
 *          length; the cut-ins as ink ticks.
 *   rest   Demos steps off (he is not furniture, and this is the ledger);
 *          the panel takes the column's free height, the wave grows into
 *          it with no scan, and Play sits under it.
 *
 * Between the two nothing teleports (DESIGN.md "Continuity"): the
 * section stays mounted, its height springs from the wait's to the
 * rest's (SPRING.base), the length and the wave move from where they
 * stood (a FLIP on transform), and Demos fades where he stood. Reduced
 * motion takes the new layout at once.
 */
export function TakePanel({
  mode,
  levels,
  seconds,
  line = null,
  cutIns = [],
  still = false,
  audioUrl = null,
  play = "Play",
}: {
  mode: "wait" | "rest";
  levels: number[];
  /** The recording's length, measured on this device. */
  seconds: number;
  /** Under the length while waiting: the wait's line or a game's fact. */
  line?: ReactNode;
  /** Seconds into the take Demos cut in, each a tick on the wave (wait). */
  cutIns?: readonly number[];
  /** The wave's scan rests (a stalled send); at rest it always does. */
  still?: boolean;
  /** The take's own audio, for Play at rest. */
  audioUrl?: string | null;
  /** Play's words: "Play", or "Play what the mic caught" on a take that can't be scored. */
  play?: string;
}) {
  const rest = mode === "rest";
  const s = Math.max(0, Math.round(seconds));
  const panelRef = useRef<HTMLElement>(null);
  const clockRef = useRef<HTMLDivElement>(null);
  const waveRef = useRef<HTMLDivElement>(null);
  /* The last commit's boxes, relative to the panel: where things stood. */
  const was = useRef<{ mode: string; panel: DOMRect; clock: DOMRect; wave: DOMRect } | null>(null);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    const clock = clockRef.current;
    const wave = waveRef.current;
    if (!panel || !clock || !wave) return;
    const now = { mode, panel: panel.getBoundingClientRect(), clock: clock.getBoundingClientRect(), wave: wave.getBoundingClientRect() };
    const before = was.current;
    was.current = now;
    if (!before || before.mode === mode || prefersReducedMotion()) return;
    const easing = springEasing(SPRING.base);
    const duration = springMs(SPRING.base);
    /* The panel's own height, sprung; its children are laid out at the end and moved from where they were. */
    panel.animate([{ height: `${before.panel.height}px` }, { height: `${now.panel.height}px` }], { duration, easing });
    const from = (a: DOMRect, b: DOMRect, A: DOMRect, B: DOMRect) => ({
      x: a.left - A.left - (b.left - B.left),
      y: a.top - A.top - (b.top - B.top),
    });
    const c = from(before.clock, now.clock, before.panel, now.panel);
    clock.animate([{ transform: `translate(${c.x}px, ${c.y}px)` }, { transform: "none" }], { duration, easing });
    const w = from(before.wave, now.wave, before.panel, now.panel);
    const sy = now.wave.height > 0 ? before.wave.height / now.wave.height : 1;
    wave.animate(
      [
        { transform: `translate(${w.x}px, ${w.y}px) scaleY(${sy})`, transformOrigin: "50% 0" },
        { transform: "none", transformOrigin: "50% 0" },
      ],
      { duration, easing }
    );
  });

  const ticks = !rest && seconds > 0 ? cutIns.filter((t) => t > 0 && t < seconds) : [];

  return (
    <section
      ref={panelRef}
      data-take-panel={mode}
      aria-label={rest ? `Recorded, ${Math.floor(s / 60)} minutes ${s % 60} seconds` : undefined}
      className={`topic-card scoring-panel relative flex w-full flex-col overflow-hidden rounded-sheet px-5 pt-5 ${
        /* At rest it takes the column's free height, so the shelf stands
           at the foot with no band of ground over it (DESIGN rule 7). */
        rest ? "min-h-[176px] flex-1 pb-4" : "shrink-0"
      }`}
    >
      <div className="relative flex items-end justify-between">
        <div ref={clockRef} className={rest ? "" : "pb-5"}>
          <div className="label-data topic-eyebrow">Recorded</div>
          <div className="font-display mt-1.5 text-num-hero tabular-nums figures-fixed text-ink">{takeClock(seconds)}</div>
          {!rest && line}
        </div>
        {/* Demos, listening while it scores; at rest he fades where he
            stood (out of the flow, so the panel's rest layout is its own). */}
        <div
          aria-hidden
          className={`-mr-1 w-[150px] shrink-0 transition-opacity duration-(--duration-base) ease-(--ease-out) ${
            rest ? "pointer-events-none absolute top-0 right-0 opacity-0" : "relative"
          }`}
        >
          <span className="scoring-spot" />
          <span className="rep-ground" />
          <DemosFigure
            still
            pose="listening"
            src="/demos-onboard-listening.webp"
            width={300}
            height={300}
            delayMs={300}
            className="demos scoring-demos relative block h-auto w-full"
          />
        </div>
      </div>
      {/* The take's own wave. Waiting, 64 tall under the row, its cut-ins
          as 2px ink ticks with their bubble under the wave; at rest it
          takes the panel's free height, the take as drawn. */}
      <div className={rest ? "relative -mx-1 mt-3 min-h-10 flex-1" : `-mx-1 -mt-1 ${ticks.length ? "pb-6" : "pb-4"}`}>
        <div ref={waveRef} className={rest ? "absolute inset-0 flex items-center" : "relative mx-auto w-full max-w-[300px]"}>
          <ScoringWave levels={levels} height={rest ? "min(100%, 176px)" : 64} still={rest || still} />
          {ticks.map((t, i) => (
            <span
              key={i}
              aria-hidden
              className="absolute inset-y-0 w-[2px] -translate-x-1/2 bg-ink"
              style={{ left: `${(t / seconds) * 100}%` }}
            >
              <span className="absolute top-full left-1/2 mt-1 inline-flex -translate-x-1/2 text-ink">
                <IconBubble size={14} />
              </span>
            </span>
          ))}
        </div>
      </div>
      {rest && <PlayTake audioUrl={audioUrl} seconds={seconds} play={play} />}
    </section>
  );
}

/** Play on the take's own audio, a quiet pill cut from the warm panel (`.take-play`). */
function PlayTake({ audioUrl, seconds, play }: { audioUrl: string | null; seconds: number; play: string }) {
  const audio = useTakeAudio(audioUrl, seconds);
  const [playing, setPlaying] = useState(false);

  /* The element is the hook's; its own events say whether it sounds. */
  useEffect(() => {
    const a = audio.ref.current;
    if (!a) return;
    const on = () => setPlaying(true);
    const off = () => setPlaying(false);
    a.addEventListener("play", on);
    a.addEventListener("pause", off);
    a.addEventListener("ended", off);
    return () => {
      a.removeEventListener("play", on);
      a.removeEventListener("pause", off);
      a.removeEventListener("ended", off);
    };
  }, [audio.ref, audioUrl]);

  const toggle = () => {
    if (playing) {
      audio.pause();
      return;
    }
    const a = audio.ref.current;
    const from = a && !a.ended && a.currentTime > 0 && a.currentTime < seconds - 0.1 ? a.currentTime : 0;
    audio.play(from);
  };

  return (
    <>
      {audio.element}
      {audio.playable && (
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Pause" : play}
          className="take-play press arrive mt-3 inline-flex min-h-11 items-center gap-2 self-start rounded-tap px-4 text-link"
        >
          <span className="take-play-mark flex">
            <IconSwap swapped={playing} from={<IconPlay size={14} />} to={<IconPauseSm size={14} />} />
          </span>
          <span>{playing ? "Pause" : play}</span>
        </button>
      )}
    </>
  );
}

/**
 * The ledger under a take at rest: the title that names the state, one
 * line on what happened and what is safe, at body size in stone-600 (the
 * review: the cause sat in 13px stone-500, the weakest type on the
 * screen, under a title six causes shared). The title takes the focus
 * when it lands (tabIndex -1, no ring), so a screen reader starts there
 * and the keyboard's next stop is the tap; the screen's own live region
 * says it (the recorder's, Hostile's), never this block, which mounts
 * already holding its words.
 */
export function TakeLedger({ title, body, focus = true }: { title: string; body: string; focus?: boolean }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focus) ref.current?.focus({ preventScroll: true });
  }, [focus, title]);
  return (
    /* The delay inline: `.arrive`'s shorthand (unlayered) outranks a utility's. */
    <div data-take-ledger="" className="arrive mt-5 shrink-0" style={{ animationDelay: "var(--duration-fast)" }}>
      <h2 ref={ref} tabIndex={-1} className="detail-head text-balance outline-none">
        {title}
      </h2>
      <p className="mt-1 text-body text-stone-600 text-pretty">{body}</p>
    </div>
  );
}
