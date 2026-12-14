"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, type CSSProperties } from "react";
import { IconFreeze, IconMic } from "@/components/Icon";
import { FooterShelf } from "@/components/ui/FooterShelf";
import { TapTick } from "@/components/ui/TapTick";
import { DURATION, EASE_OUT } from "@/lib/motion";
import { hapticAt, preloadHaptics, type Moment } from "@/lib/haptics";
import { prefersReducedMotion } from "@/lib/prefs";
import { holdAwake, playSound, type Playing } from "@/lib/sound";
import { SPRING, springEasing, springMs } from "@/lib/spring";
import {
  bestLine,
  burstPieceSize,
  burstPieces,
  FLAME_STEP_MS,
  FLAME_STEPS,
  FREEZE_CHIP,
  freezeLine,
  keptLine,
  markMomentShown,
  momentTimeline,
  odometer,
  streakCheer,
  streakLabel,
  streakLine,
  tierCues,
  type StreakMomentView,
} from "@/lib/streak-moment";
import { ACTION_CLASS } from "@/lib/ui";
import { StatIcon } from "@/components/StatIcon";

const WEEKDAY = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/* A haptic's cancel, called at most once: Continue's cut and the unmount
   both reach it, and a second cancel of a running Android pattern would
   send another vibrate(0), stopping whatever plays by then (Continue's
   own tap, or the next screen's). */
const once = (off: () => void) => {
  let done = false;
  return () => {
    if (done) return;
    done = true;
    off();
  };
};

/**
 * The streak's moment (DECISIONS #480): one full screen between the
 * results of the take that made today count and the place the exit was
 * going. Timothy, 16 Nov, with Duolingo's streak screens as the
 * reference: "after u complete a lesson have a fire icon turn bright
 * orange and add a ticker that increases from day > day after so 3 > 4".
 *
 * Ours, in Ethos's system: the plain ground, one flat flame (no glow, no
 * Demos art: the number is the event), the count in Lexend 800 at the
 * largest number step, this week's row from Today's Days spoken tile,
 * one line under it (the best run passed, what carried the run, or else
 * Demos's word, #560), and the page's one tap.
 *
 * On its clock (lib/streak-moment.ts `momentTimeline`, the YAY wave's S4
 * and S5), sound, haptic and picture on one frame: the screen arrives
 * with the flame unlit and the count at yesterday's number; the flame
 * lights as its sound starts; it steps up flat (1.02, 1.04, 1.06, no
 * glow, #480) on the figure's first three notes, each felt; on the
 * landing note the count rolls to today's like an odometer (only the
 * places that change turn, #226), today's day fills, the flame settles,
 * and the roll is felt at full strength. From 7 a burst flies round the
 * flame on the roll; from 50 it is 24 pieces and the flame grows to 1.12
 * and holds; a year bursts twice. Then the line, with the settle click.
 * A streak freeze the take earned lands as a chip under the week 200 ms
 * after the line, felt as it lands. Every movement is a Web Animation
 * started on the first frame, so a camera can pause and seek it.
 *
 * Reduced motion draws the end (the flame lit, today's count, the day
 * filled, the chip there, no roll, no steps, no bursts); the sound and
 * the haptic keep their clock (plan section 3: reduced motion stills the
 * picture only). Each has its own switch.
 *
 * Nothing waits on it: Continue is live from the first frame, and its
 * press cuts the sound and the haptic at once, before its own tap is felt.
 */
export function StreakMoment({
  moment,
  onContinue,
}: {
  moment: StreakMomentView;
  onContinue: () => void;
}) {
  // Read once: the moment must not change course midway.
  const calm = useMemo(() => prefersReducedMotion(), []);
  const time = useMemo(() => momentTimeline(moment.tier), [moment.tier]);
  const cues = tierCues(moment.tier);
  const root = useRef<HTMLElement>(null);
  const head = useRef<HTMLHeadingElement>(null);
  const ring = useRef<Playing | null>(null);
  const felt = useRef<(() => void)[]>([]);
  const places = useMemo(() => odometer(moment.from, moment.to), [moment.from, moment.to]);
  const line = streakLine(moment.to);
  /* Under the week, one line, never two: the best run passed (the day's
     news), else what carried the run to today, a freeze or the two
     recordings that kept yesterday (closure.md row 14; never both, a
     kept day is never a frozen one), else Demos's line (#560). The row
     still draws a frozen or a kept day in its own shape. */
  const best = moment.pastRun !== null ? bestLine(moment.pastRun) : null;
  const carried = freezeLine(moment.bridged) ?? keptLine(moment.kept);
  const under = best ?? carried ?? streakCheer(moment.to);
  const underKind = best ? "best" : moment.kept ? "kept" : carried ? "freeze" : "cheer";
  const end = moment.freezeEarned ? Math.max(time.end, time.chipAt + time.chipMs) : time.end;

  /* Shown is shown, once a day on this phone, whatever is tapped. */
  useEffect(() => {
    markMomentShown(moment.day);
  }, [moment.day]);

  /* The line names the screen for a screen reader the moment it opens:
     the count it lands on, whatever the digits are doing. */
  useEffect(() => {
    head.current?.focus({ preventScroll: true });
  }, []);

  /* The tier's sound starts as the flame lights (#505: each moment has
     one, whatever else the take played), laid on the audio clock in the
     commit, where the flame's own clock starts, so a busy first frame
     cannot pull them apart. Reduced motion keeps the clock: the flame is
     lit from the first frame, and the sound and its haptic still come at
     300, together, each laid ahead on its own clock. Mount only: a
     re-render never rings it again. */
  /* The kit stays awake while the moment is open (lib/sound.ts
     holdAwake): its sound is laid ahead, and the kit never sleeps under it. */
  useEffect(() => holdAwake(), []);
  useLayoutEffect(() => {
    const r = playSound(cues.sound, { delayS: time.lightAt / 1000 });
    ring.current = r;
    return () => r?.drop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /* The tier's haptic is one pattern from the flame's light: the chime's
     three steps, the roll, the settle (`streakDay`, or its tier's), so no
     stray buzz lands after the roll. A freeze earned is felt on its chip.
     Both are timed from this screen's clock, never the sound's, and keep
     it under reduced motion, as the sound does (plan section 3: reduced
     motion stills the picture only). The app's patterns are built as the
     screen opens. */
  useEffect(() => {
    const names: Moment[] = moment.freezeEarned ? [cues.haptic, "freezeEarned"] : [cues.haptic];
    preloadHaptics(names);
    const offs = [once(hapticAt(cues.haptic, time.lightAt))];
    if (moment.freezeEarned) offs.push(once(hapticAt("freezeEarned", time.chipAt)));
    felt.current = offs;
    return () => offs.forEach((off) => off());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Continue, Back's way out: the sound fades out in 40 ms (one not yet
     started never sounds) and every haptic still to come is called off.
     On the press's capture, so it lands before Continue's own tap is felt
     (TapTick listens on the button itself): the tap is never swallowed by
     the pattern it cuts. */
  const cut = () => {
    ring.current?.drop();
    ring.current?.stop();
    ring.current = null;
    felt.current.forEach((off) => off());
    felt.current = [];
  };

  /* The clock, laid on before the first paint so nothing shows its end
     state for a frame. Every part holds its start until its delay comes.
     A part that ends where its CSS already stands (faded in, scale 1, at
     centre) lets go when it ends (`fill: backwards`); held at its end, a
     transform kept today's block on its own layer, snapped a pixel short
     of its slot, and a 1px sand seam stood at its right edge (the #480
     review). Only the unlit flame (faded out), the digits (turned) and a
     flame that grows and holds (50 up) hold their end. */
  useLayoutEffect(() => {
    const el = root.current;
    if (calm || !el) return;
    const playing: Animation[] = [];
    const run = (selector: string, frames: Keyframe[], options: KeyframeAnimationOptions) => {
      el.querySelectorAll<HTMLElement>(selector).forEach((n) =>
        playing.push(n.animate(frames, { fill: "backwards", ...options }))
      );
    };
    const ease = { duration: DURATION.base, easing: EASE_OUT };
    run("[data-arrive]", [{ opacity: 0 }, { opacity: 1 }], ease);
    run("[data-flame='unlit']", [{ opacity: 1 }, { opacity: 0 }], { ...ease, delay: time.lightAt, fill: "both" });
    run(
      "[data-flame='lit']",
      [
        { opacity: 0, transform: "scale(0.72)" },
        { opacity: 1, transform: "scale(1)" },
      ],
      { delay: time.lightAt, duration: springMs(SPRING.thrown), easing: springEasing(SPRING.thrown) }
    );
    /* The flat steps, one on each of the figure's first three notes, then
       back to 1 with the roll, or on to 1.12 and held from 50 (S4, S5).
       Scale alone: no glow, shadow or bloom (#480). */
    const first = time.steps[0];
    const span = time.rollAt + DURATION.base - first;
    const at = (ms: number) => Math.min(1, Math.max(0, (ms - first) / span));
    const steps: Keyframe[] = [];
    let was = 1;
    time.steps.forEach((s, i) => {
      const next = time.steps[i + 1] ?? time.rollAt;
      steps.push({ offset: at(s), transform: `scale(${was})`, easing: EASE_OUT });
      steps.push({ offset: at(Math.min(s + FLAME_STEP_MS, next)), transform: `scale(${FLAME_STEPS[i]})` });
      was = FLAME_STEPS[i];
    });
    steps.push({ offset: at(time.rollAt), transform: `scale(${was})`, easing: EASE_OUT });
    steps.push({ offset: 1, transform: `scale(${time.hold})` });
    run("[data-flame-steps]", steps, { delay: first, duration: span, fill: time.hold === 1 ? "backwards" : "both" });
    run("[data-turn]", [{ transform: "translateY(0)" }, { transform: "translateY(-50%)" }], {
      fill: "both",
      delay: time.rollAt,
      duration: time.rollMs,
      easing: springEasing(SPRING.base),
    });
    /* A place arriving from nothing (9 to 10) is drawn from the start, so
       yesterday's number stands off centre by half of it until the roll
       brings today's in: the count slides back to centre as it turns. */
    const arriving = [...el.querySelectorAll<HTMLElement>("[data-arriving]")].reduce((w, n) => w + n.offsetWidth, 0);
    if (arriving > 0) {
      run("[data-count]", [{ transform: `translateX(${-arriving / 2}px)` }, { transform: "translateX(0)" }], {
        delay: time.rollAt,
        duration: time.rollMs,
        easing: springEasing(SPRING.base),
      });
    }
    run(
      "[data-fill]",
      [
        { opacity: 0, transform: "scale(0.5)" },
        { opacity: 1, transform: "scale(1)" },
      ],
      { delay: time.rollAt, duration: springMs(SPRING.snappy), easing: springEasing(SPRING.snappy) }
    );
    /* The bursts round the flame, from its centre outward, behind it: each
       piece fades in, flies, and falls a little as it goes (the glance's
       `earned-burst`, laid on this clock so a camera can seek it). */
    const size = el.querySelector<HTMLElement>(".streak-flame")?.offsetHeight ?? 0;
    const grow = burstPieceSize(size) / 6;
    time.bursts.forEach((b, k) => {
      const pieces = el.querySelectorAll<HTMLElement>(`[data-burst="${k}"] > i`);
      burstPieces(b.pieces, k > 0).forEach((p, i) => {
        const n = pieces[i];
        if (!n) return;
        const x = p.x * size;
        const y = p.y * size;
        playing.push(
          n.animate(
            [
              { opacity: 0, transform: `translate(${x * 0.3}px, ${y * 0.3}px) rotate(0deg) scale(${0.6 * grow})` },
              { offset: 0.15, opacity: 1 },
              { offset: 0.6, opacity: 1, transform: `translate(${x * 0.9}px, ${y * 0.9 - 8}px) rotate(${p.r}deg) scale(${grow})` },
              { opacity: 0, transform: `translate(${x}px, ${y + 8}px) rotate(${p.r * 2}deg) scale(${0.8 * grow})` },
            ],
            { delay: b.at + p.delay, duration: DURATION.celebrate, easing: EASE_OUT, fill: "backwards" }
          )
        );
      });
    });
    run(
      "[data-line]",
      [
        { opacity: 0, transform: "translateY(6px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      { ...ease, delay: time.lineAt }
    );
    run(
      "[data-freeze-chip]",
      [
        { opacity: 0, transform: "scale(0.6)" },
        { opacity: 1, transform: "scale(1)" },
      ],
      { delay: time.chipAt, duration: time.chipMs, easing: springEasing(SPRING.snappy) }
    );
    /* A remount (React's development double run) starts the clock once. */
    return () => playing.forEach((a) => a.cancel());
  }, [calm, time]);

  const spoken = moment.week.filter((d) => d.mark === "spoken").length;
  const frozen = moment.week.map((d, i) => (d.mark === "frozen" ? WEEKDAY[i] : null)).filter(Boolean);
  const kept = moment.week.map((d, i) => (d.mark === "kept" ? WEEKDAY[i] : null)).filter(Boolean);
  const weekName = `This week: ${spoken} day${spoken === 1 ? "" : "s"} spoken${
    frozen.length ? `, ${frozen.join(" and ")} on a freeze` : ""
  }${kept.length ? `, ${kept.join(" and ")} covered by two recordings` : ""}`;

  return (
    <main
      ref={root}
      data-streak-moment=""
      data-from={moment.from}
      data-to={moment.to}
      data-tier={moment.tier}
      data-light-at={time.lightAt}
      data-roll-at={time.rollAt}
      data-roll-ms={time.rollMs}
      data-line-at={time.lineAt}
      data-steps={time.steps.join(",")}
      data-bursts={time.bursts.map((b) => `${b.at}:${b.pieces}`).join(",")}
      data-chip-at={moment.freezeEarned ? time.chipAt : undefined}
      data-end-ms={end}
      className="flex min-h-dvh flex-col bg-ground px-5 pt-[env(safe-area-inset-top)]"
    >
      {/* The free height is the flame's (#496, the morning tour: about
          200pt of bare ground stood over the flame and again over
          Continue). Four bands share the rest, each at most 64 with the
          shelf's own 16 under the last (`.streak-gap`), and whatever is
          left goes to the flame, up to 380pt. The count grows with the
          screen too (`.streak-count`). */}
      <div data-arrive="" className="streak-stage flex flex-1 flex-col items-center text-center">
        <span aria-hidden className="streak-gap" data-gap="top" />
        {/* The flat flame, drawn inline at the slot's size: the unlit one
            (the same drawing in its grey tones) fades as the lit one
            springs in over it. Its steps scale both from the drawing's
            middle, so a flame grown to 1.12 keeps its air over and under.
            The bursts stand behind it, so each piece comes out from under
            the flame. */}
        <div aria-hidden className="streak-flame-slot">
          {!calm &&
            time.bursts.map((b, k) => (
              <span key={k} data-burst={k} className="pointer-events-none absolute left-1/2 top-1/2 h-0 w-0">
                {burstPieces(b.pieces, k > 0).map((p, i) => (
                  <i
                    key={i}
                    className="absolute"
                    style={{ left: -3, top: -3, width: 6, height: 6, borderRadius: 1, background: p.colour, opacity: 0 }}
                  />
                ))}
              </span>
            ))}
          <div
            className="streak-flame"
            data-flame-steps=""
            style={{ transformOrigin: "50% 55%", transform: calm ? `scale(${time.hold})` : undefined }}
          >
            {!calm && (
              <span data-flame="unlit">
                <StatIcon kind="streak" lit={false} size={380} />
              </span>
            )}
            <span data-flame="lit">
              <StatIcon kind="streak" size={380} />
            </span>
          </div>
        </div>
        <span aria-hidden className="streak-gap" data-gap="count" />

        {/* The one line, "4 days running": the count large, where it
            rolls, over the words that finish it, which come in once it
            has turned. A screen reader hears the line once, whole. */}
        <h1 ref={head} tabIndex={-1} className="flex flex-col items-center outline-none">
          <span className="sr-only" data-streak-line="">
            {line}
          </span>
          {/* Its places set its width's ceiling (`--places`, .streak-count):
              a thousand days at 160 would stand wider than the column. */}
          <span aria-hidden className="streak-count text-num-xl" style={{ "--places": places.length } as CSSProperties}>
            {calm ? (
              /* Today's count at rest, in the same one-line places the
                 roll turns in, so the screen stands the same with or
                 without motion. */
              <span data-count="" className="inline-flex">
                {String(moment.to)
                  .split("")
                  .map((d, i) => (
                    <span key={i} className="streak-place">
                      <span>
                        <span>{d}</span>
                      </span>
                    </span>
                  ))}
              </span>
            ) : (
              <span data-count="" className="inline-flex">
                {places.map((p, i) =>
                  p.turns ? (
                    <span key={i} className="streak-place" data-arriving={p.was === "" ? "" : undefined}>
                      <span data-turn="">
                        <span>{p.was}</span>
                        <span>{p.now}</span>
                      </span>
                    </span>
                  ) : (
                    <span key={i} className="streak-place">
                      <span>
                        <span>{p.now}</span>
                      </span>
                    </span>
                  )
                )}
              </span>
            )}
          </span>
          <span aria-hidden data-line="" className="font-display mt-1 text-title">
            {streakLabel(moment.to)}
          </span>
        </h1>

        <span aria-hidden className="streak-gap" data-gap="week" />
        <div role="img" aria-label={weekName} className="streak-week">
          {moment.week.map((d, i) => (
            <span key={i} className="flex flex-col items-center gap-1.5">
              <span className="streak-day w-full" data-day={d.today ? "today" : d.mark}>
                {d.mark === "frozen" && <IconFreeze size={16} />}
                {/* A day two recordings kept: the freeze's sky, its own
                    mark (the mic, what covered it), so kept, frozen and
                    open differ in shape, not colour alone (DESIGN 10). */}
                {d.mark === "kept" && (
                  <span data-mark="recordings" className="grid place-items-center">
                    <IconMic size={16} />
                  </span>
                )}
                {d.today && <span data-fill="" />}
              </span>
              <span className={`font-display text-suffix ${d.today ? "font-extrabold text-ink" : "font-bold text-stone-400"}`}>
                {d.label}
              </span>
            </span>
          ))}
        </div>

        <p data-line="" data-under-week={underKind} className="mt-4 text-body text-stone-500 text-pretty">
          {under}
        </p>
        {/* A streak freeze this take earned (the balance rose, below the
            cap): the freeze's sky and its snowflake, a chip, never a tap.
            Drawn from the first frame (invisible until its time), so
            nothing moves when it lands. */}
        {moment.freezeEarned && (
          <span
            data-freeze-chip=""
            className="font-display mt-3 inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-link font-bold"
            style={{ background: "var(--pop-sky-wash)", color: "var(--pop-sky-ink)" }}
          >
            <IconFreeze size={16} />
            {FREEZE_CHIP}
          </span>
        )}
        <span aria-hidden className="streak-gap" data-gap="foot" />
      </div>

      <FooterShelf hairline={false}>
        <button
          type="button"
          data-continue=""
          onClickCapture={cut}
          onClick={onContinue}
          className={`${ACTION_CLASS} relative`}
        >
          Continue
          {/* The tap's haptic (#449, #571). */}
          <TapTick moment="primary" />
        </button>
      </FooterShelf>
    </main>
  );
}
