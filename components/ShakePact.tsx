"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { TapTick } from "@/components/ui/TapTick";
import { DURATION } from "@/lib/motion";
import { PACT_COPY } from "@/lib/onboarding";
import { haptic } from "@/lib/haptics";
import { prefersReducedMotion } from "@/lib/prefs";
import { drain, onReading, START, type ShakeState } from "@/lib/shake";
import { playBlips, playSound } from "@/lib/sound";
import { SPRING, springEasing, springMs } from "@/lib/spring";
import { ACTION_TONAL_CLASS } from "@/lib/ui";

/** Set once the pact is made, so the walk never asks twice. */
export const PACT_KEY = "ethos.pact";

export function promised(): boolean {
  try {
    return localStorage.getItem(PACT_KEY) !== null;
  } catch {
    return false;
  }
}

/**
 * iOS asks before a page may read motion, and only inside a tap: the
 * plan's tap that opens the pact calls this first, synchronously.
 */
export function askMotion(): void {
  const D = typeof DeviceMotionEvent === "undefined" ? null : (DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> });
  D?.requestPermission?.().catch(() => {});
}

/** A hold fills the promise in this long, for a phone that cannot shake. */
const HOLD_MS = 1600;
/** The steps a hold sounds in, as about seven shakes would. */
const STEPS = 7;
/**
 * The oval (#553, Timothy: "an orange tone colour come out from the middle,
 * smooth oval"): a third taller than wide, solid to 72% of its radius, then
 * feathered to nothing. Sized so the solid part reaches the screen's
 * corners only at the promise: its semi-axes are the corner's distance over
 * 0.7, a hair inside the 72% stop.
 */
const OVAL_TALL = 1.3;
const OVAL_W = `calc(2 * hypot(50vw / 0.7, 50vh / ${0.7 * OVAL_TALL}))`;
const OVAL_H = `calc(${2 * OVAL_TALL} * hypot(50vw / 0.7, 50vh / ${0.7 * OVAL_TALL}))`;
/** How quickly the oval follows the promise, in ms: smooth, never a jump. */
const FOLLOW_MS = 110;
/**
 * The oval's size is the promise to this power: a straight line covered
 * most of the phone by the third of seven shakes, so the last four showed
 * almost nothing. Curved, each shake shows.
 */
const GROW = 1.35;
/** The oval stands behind every word from here (the words' box at 390 by 844 clears it at 0.39). */
const LIT_AT = 0.42;

/**
 * The pact (#528, after Bump's shake): the person shakes the phone and an
 * orange oval swells smoothly out of the middle of the screen with each
 * shake (#553), a rising note and, where the phone can (the iPhone app,
 * Android), a haptic that grows with it (`pactShake`, #571); still, it
 * sinks back. At the top it fills the screen and says "You promised",
 * with the pact's one soft landing (`pact`, through the kit's master)
 * and one tap (`pactKept`) on that frame: small, because nothing is
 * earned yet (plan S10). Safari has no vibration, and
 * an iPhone's tick only answers a real tap (#449), so there the tap that
 * opened this ticks and the shake is sound and sight. Press and hold does
 * the same on a laptop, or with motion refused.
 */
/**
 * `onSkip` absent, the promise is the way on (#552, Timothy, 4 Dec: "you
 * have to finish onboarding with a promise"): no "Not now", and Escape
 * leaves nothing. Press and hold stays for a phone that cannot shake.
 */
export function ShakePact({ onDone, onSkip }: { onDone: () => void; onSkip?: () => void }) {
  const [lit, setLit] = useState(false);
  const [done, setDone] = useState(false);
  const oval = useRef<HTMLDivElement>(null);
  const swell = useRef<HTMLDivElement>(null);
  const state = useRef<ShakeState>(START);
  const holding = useRef(false);
  const next = useRef<HTMLButtonElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const said = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (done) return;
    const landed = () => {
      setDone(true);
      try {
        localStorage.setItem(PACT_KEY, new Date().toISOString());
      } catch {}
    };
    const jolted = (progress: number) => {
      /* Each shake a little heavier as the promise fills (#571). */
      haptic("pactShake", { step: progress * 2 });
      const f = 330 * 2 ** progress;
      playBlips([{ type: "triangle", freq: f, endFreq: f, peak: 0.03, attackS: 0.004, decayS: 0.09, at: 0 }]);
      if (prefersReducedMotion()) return;
      // Each shake swells the oval a breath past where it settles.
      swell.current?.animate([{ transform: "scale(1)" }, { transform: "scale(1.06)" }, { transform: "scale(1)" }], {
        duration: springMs(SPRING.thrown),
        easing: "cubic-bezier(0.2, 0.8, 0.3, 1)",
      });
      // The words take the shake with the phone.
      words.current?.animate(
          [
            { transform: "translateX(0)" },
            { transform: "translateX(-7px) rotate(-1.5deg)" },
            { transform: "translateX(6px) rotate(1.2deg)" },
            { transform: "translateX(0)" },
          ],
          { duration: DURATION.base, easing: "ease-out" }
        );
    };
    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (a?.x == null || a.y == null || a.z == null) return;
      const r = onReading(state.current, { x: a.x, y: a.y, z: a.z }, e.timeStamp);
      state.current = r.state;
      if (r.jolt) jolted(r.state.progress);
    };
    window.addEventListener("devicemotion", onMotion);
    let raf = 0;
    let last = performance.now();
    let held = 0;
    const tick = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      const s = state.current;
      let progress = holding.current ? Math.min(1, s.progress + dt / HOLD_MS) : drain(s.progress, dt);
      // A hold is felt and sounds in steps, as a shake would.
      if (holding.current && Math.floor(progress * 7) > held) {
        held = Math.floor(progress * 7);
        jolted(progress);
      }
      if (!holding.current) held = Math.floor(progress * 7);
      if (progress >= 1) progress = 1;
      state.current = { ...s, progress };
      if (oval.current) oval.current.dataset.pactDisc = progress.toFixed(3);
      if (progress >= 1) return landed();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("devicemotion", onMotion);
      cancelAnimationFrame(raf);
    };
  }, [done]);

  /* The oval follows the promise every frame, eased, so it swells and sinks
     smoothly instead of stepping; it runs on past the promise to the full
     screen. Under reduced motion it stands where the promise is. */
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let shown = 0;
    let wasLit = false;
    const frame = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      const target = state.current.progress;
      shown = prefersReducedMotion() ? target : shown + (target - shown) * (1 - Math.exp(-dt / FOLLOW_MS));
      if (target >= 1 && 1 - shown < 0.002) shown = 1;
      const size = shown ** GROW;
      if (oval.current) oval.current.style.transform = `translate(-50%, -50%) scale(${size})`;
      const nowLit = size >= LIT_AT;
      if (nowLit !== wasLit) setLit((wasLit = nowLit));
      if (shown < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  /* The promise lands: "You promised", the pact's sound and its one tap,
     in the commit that draws the words, so all three share a frame. No
     pickups, no lead, no bloom: a promise, nothing earned yet. */
  useLayoutEffect(() => {
    if (!done) return;
    playSound("pact");
    haptic("pactKept");
  }, [done]);

  /* Its words spring in over the full orange. */
  useEffect(() => {
    if (!done) return;
    next.current?.focus();
    if (prefersReducedMotion()) return;
    said.current?.animate(
      [
        { opacity: 0, transform: "scale(0.82)" },
        { opacity: 1, transform: "scale(1)" },
      ],
      { duration: springMs(SPRING.thrown), easing: springEasing(SPRING.thrown) }
    );
  }, [done]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !done && onSkip?.();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [done, onSkip]);

  // On the body, so no animated step of the walk holds the fixed layer.
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={PACT_COPY.title} className="fixed inset-0 z-[80] overflow-hidden bg-ground">
      <div ref={swell} aria-hidden className="pointer-events-none absolute inset-0" style={{ transformOrigin: "50% 50%" }}>
        <div
          ref={oval}
          data-pact-disc="0"
          className="absolute left-1/2 top-1/2"
          style={{
            width: OVAL_W,
            height: OVAL_H,
            transform: "translate(-50%, -50%) scale(0)",
            background:
              "radial-gradient(closest-side, var(--color-pact) 72%, color-mix(in srgb, var(--color-pact) 55%, transparent) 86%, transparent 100%)",
            willChange: "transform",
          }}
        />
      </div>
      {!done && (
        <button
          type="button"
          aria-label={PACT_COPY.how}
          className="absolute inset-0 cursor-pointer touch-none select-none"
          onPointerDown={() => (holding.current = true)}
          onPointerUp={() => (holding.current = false)}
          onPointerLeave={() => (holding.current = false)}
          onPointerCancel={() => (holding.current = false)}
          /* A keyboard or a screen reader presses without a pointer: that
             press is the promise, there being no hold to give. */
          onClick={(e) => e.detail === 0 && (state.current = { ...state.current, progress: 1 })}
        >
          {/* Safari's tick at the tap; elsewhere the hold plays its own steps (`pactShake`). */}
          <TapTick moment={null} />
        </button>
      )}
      <div
        ref={words}
        className={`pointer-events-none absolute inset-x-0 top-[42%] px-6 text-center transition-colors duration-base ${
          lit || done ? "text-white" : "text-ink"
        }`}
        role="status"
      >
        {done ? (
          <h1 ref={said} className="large-title" style={{ color: "inherit", fontSize: "var(--text-display)", lineHeight: 1.1, transformOrigin: "50% 50%" }}>
            {PACT_COPY.done}
          </h1>
        ) : (
          <>
            <h1 className="large-title" style={{ color: "inherit" }}>{PACT_COPY.title}</h1>
            <p className="mt-3 text-read text-balance">{PACT_COPY.line}</p>
            <p className="font-display mt-1.5 text-detail font-bold">{PACT_COPY.why}</p>
            <p className={`mt-2 text-caption ${lit ? "text-white/85" : "text-stone-500"}`}>{PACT_COPY.how}</p>
          </>
        )}
      </div>
      {done ? (
        <div className="absolute inset-x-0 bottom-0 px-5 pb-[max(20px,env(safe-area-inset-bottom))] arrive">
          <button
            ref={next}
            type="button"
            onClick={onDone}
            className={`${ACTION_TONAL_CLASS} relative`}
            style={{ "--tap-tint": "#ffffff", "--tap-tint-ink": "#a83c00" } as React.CSSProperties}
          >
            {PACT_COPY.next}
            <TapTick moment="primary" />
          </button>
        </div>
      ) : onSkip ? (
        <button
          type="button"
          onClick={onSkip}
          className={`absolute right-2 top-[max(8px,env(safe-area-inset-top))] min-h-11 px-3 text-link font-semibold ${lit ? "text-white" : "text-stone-500"}`}
        >
          {PACT_COPY.skip}
        </button>
      ) : null}
    </div>,
    document.body
  );
}
