"use client";

import { useEffect, useState } from "react";
import { IconPauseSm, IconPlay } from "@/components/Icon";
import { ScoringWave } from "@/components/ScoringWave";
import { useTakeAudio } from "@/components/TakeAudio";
import { IconSwap } from "@/components/ui/IconSwap";
import { takeClock } from "@/lib/take-outcome";

/**
 * The kept take (the premium-states plan, S2). After Stop, a take that
 * did not come back scored stays on screen as the scoring wait's warm
 * panel at rest, on the same `.topic-card scoring-panel` recipe
 * ScoringStage stands on: "Recorded", its length, its own wave with no
 * scan, and Play. The panel never leaves between the wait and this
 * state, so what is safe is the thing on screen, not a sentence about
 * it (Tim Gabe's Undertone: "I was expecting anything instead of
 * nothing").
 *
 * Demos is off: this is the ledger, and he is not furniture. The panel
 * takes the free height, as the wait's words do, its wave growing into
 * it; under it, the ledger, the title at 17/700 and one line in caption
 * stone-500 (lib/take-outcome.ts holds every word). The tap and the
 * links stand on the screen's FooterShelf, the page's.
 */
export function TakeAtRest({
  audioUrl,
  seconds,
  levels,
  play,
  title,
  body,
}: {
  audioUrl: string | null;
  seconds: number;
  levels: number[];
  /** Play's words: "Play", or "Play what the mic caught" on a take that can't be scored. */
  play: string;
  title: string;
  body: string;
}) {
  const audio = useTakeAudio(audioUrl, seconds);
  const [playing, setPlaying] = useState(false);
  const clock = takeClock(seconds);
  const s = Math.max(0, Math.round(seconds));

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
    <div data-take-at-rest="" className="arrive flex w-full flex-1 flex-col">
      {audio.element}
      <section
        aria-label={`Recorded, ${Math.floor(s / 60)} minutes ${s % 60} seconds`}
        className="topic-card scoring-panel flex min-h-[176px] flex-1 flex-col overflow-hidden rounded-sheet px-5 pt-5 pb-4 max-h-[min(420px,52dvh)]"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="label-data topic-eyebrow">Recorded</div>
            <div className="font-display mt-1.5 text-num-hero tabular-nums figures-fixed text-ink">{clock}</div>
          </div>
        </div>
        {/* The wave takes the panel's free height (absolute, so its 100%
            is the measured box), at rest: no scan, the take as drawn. */}
        <div className="relative -mx-1 mt-3 min-h-10 flex-1">
          <div className="absolute inset-0 flex items-center">
            <ScoringWave levels={levels} height="min(100%, 176px)" still />
          </div>
        </div>
        {audio.playable && (
          <button
            type="button"
            onClick={toggle}
            aria-label={playing ? "Pause" : play}
            className="take-play press mt-3 inline-flex min-h-11 items-center gap-2 self-start rounded-tap px-4 text-link"
          >
            <span className="take-play-mark flex">
              <IconSwap swapped={playing} from={<IconPlay size={14} />} to={<IconPauseSm size={14} />} />
            </span>
            <span>{playing ? "Pause" : play}</span>
          </button>
        )}
      </section>
      {/* The ledger: what happened and what is safe. A live region, so a
          screen reader hears the outcome once as it lands. */}
      <div role="status" className="mt-5 shrink-0">
        <h2 className="detail-head text-balance">{title}</h2>
        <p className="mt-1 text-caption text-stone-500 text-pretty">{body}</p>
      </div>
    </div>
  );
}
