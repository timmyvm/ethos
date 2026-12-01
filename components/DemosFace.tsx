"use client";

import { useId } from "react";
import { FACE } from "@/lib/demos-face";

/**
 * His face moving (#531, the code half of "code now, Rive later"): lids
 * that blink over the eyes, and a mouth that opens while he talks, drawn
 * over the still at the boxes scripts/place-elephant.py measured on it.
 * Flat, in his own colours: the lid is the cream round his eyes with a
 * lash line, the mouth his black. The lids run on CSS (`.demos-lid`,
 * stilled by reduced motion); the mouth only moves when the talk layer
 * moves it (components/Talk.tsx). A pose with no open eyes (celebrating,
 * asleep, the wink) has no lids, and one with an open mouth no mouth.
 */
export function DemosFace({ pose, talks = false }: { pose: string; talks?: boolean }) {
  // Each Demos blinks on his own clock, so two never blink together; from
  // useId, so the server's frame and the phone's agree.
  const id = useId();
  const delay = `${([...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 7) % 40) / 10}s`;
  const face = FACE[pose];
  if (!face) return null;
  const at = ([x, y, w, h]: readonly number[]) => ({ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` });
  return (
    <>
      {face.eyes.map((e, i) => (
        <span
          key={i}
          aria-hidden
          className="demos-lid"
          // A little past the eye, so no white shows round a closed lid.
          style={{ ...at([e[0] - 0.4, e[1] - 0.4, e[2] + 0.8, e[3] + 0.8]), animationDelay: delay }}
        />
      ))}
      {talks && face.mouth && (
        /* His smile is a quarter arc from the mouth's corner down toward
           the trunk; open, it is the lens between that arc and its chord,
           black, with his shade for a tongue, and 40% deeper than the smile
           (into his cheek, never over the trunk), so it reads at 120px. */
        <span aria-hidden className="demos-mouth" style={at([face.mouth[0], face.mouth[1], face.mouth[2], face.mouth[3] * 1.4])}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="block h-full w-full">
            <path d="M 14 12 C 18 58 52 94 97 96 L 14 12 Z" fill="#1e1a17" />
            <path d="M 44 82 C 58 93 78 97 94 95 C 78 84 58 78 44 82 Z" fill="#e2742a" />
          </svg>
        </span>
      )}
    </>
  );
}
