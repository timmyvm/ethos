"use client";

import { useLayoutEffect, useState } from "react";
import { applyMotion, applyTheme } from "@/components/Theme";
import { PAGE_CLASS, Section, Toggle } from "@/components/settings/Rows";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { Segmented } from "@/components/ui/Segmented";
import { applyGraphics, liteWhy, type LiteWhy } from "@/lib/graphics";
import { videoOffered } from "@/lib/pose-client";
import { readPrefs, writePrefs, type Prefs, type Theme } from "@/lib/prefs";
import { themeWord } from "@/lib/settings-index";
import { askedTextZoom } from "@/lib/text-size";

/* The three answers, the phone's own first (#286). */
const THEMES = (["system", "light", "dark"] as const satisfies readonly Theme[]).map((t) => ({
  value: t,
  label: <span className="grid gap-2 text-center"><Looks theme={t} /><span className="-mx-1.5">{themeWord(t)}</span></span>,
}));

/**
 * Appearance: how Ethos looks, and what makes it easier on the eyes and on a
 * small phone. A theme is shown and not described. What the phone already says
 * about its text and its contrast, Ethos follows by itself, so neither is asked
 * for twice; Larger text is here only on a phone whose text is larger, for
 * somebody who does not want it in Ethos.
 */
export default function AppearancePage() {
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  /** Why this phone went lite by itself (lib/graphics.ts), read once the page has woken. */
  const [why, setWhy] = useState<LiteWhy | null>(null);
  /** Whether this phone is ever offered the camera, which Lite takes away (app/rep/page.tsx). */
  const [camera, setCamera] = useState(false);
  const [canGrow, setCanGrow] = useState(false);
  /* Before paint, so no row is drawn and then taken away, and no switch says one thing and then another. */
  useLayoutEffect(() => {
    setCanGrow(askedTextZoom() > 1);
    setPrefs(readPrefs());
    /* a small phone is noted as one, and nothing here is different for it (lib/graphics.ts) */
    setWhy(liteWhy() === "device" ? null : liteWhy());
    setCamera(videoOffered(false));
  }, []);
  const update = (patch: Partial<Prefs>) => setPrefs(writePrefs(patch));

  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="Appearance" back={{ href: "/settings", label: "Settings" }} />

      <Segmented
        className="looks mt-5"
        label="Theme"
        options={THEMES}
        value={prefs && prefs.theme}
        onChange={(t) => {
          update({ theme: t });
          applyTheme(t);
        }}
      />

      <Section title="Accessibility" footer="Your device’s own text size, contrast and motion settings count here too.">
        {/* The size is read as the page loads, so the switch keeps the answer and loads the page again: the one path that is the same as opening the app (#451). */}
        {canGrow ? (
          <Toggle
            label="Larger text"
            note="Follows your phone’s text size."
            on={prefs && prefs.followTextSize}
            onChange={(v) => {
              update({ followTextSize: v });
              window.location.reload();
            }}
          />
        ) : null}
        <Toggle
          label="Reduced motion"
          note="Things arrive without moving."
          on={prefs && prefs.reducedMotion}
          onChange={(v) => {
            update({ reducedMotion: v });
            applyMotion(v);
          }}
        />
        {/* It shows what the phone draws now, chosen or not; once touched it is theirs, and the phone's guesses stand aside (#412). */}
        <Toggle
          label="Lite graphics"
          note={liteNote(prefs?.liteGraphics == null ? why : null, camera)}
          on={prefs && (prefs.liteGraphics ?? why !== null)}
          onChange={(v) => {
            update({ liteGraphics: v });
            applyGraphics(v);
            applyMotion(readPrefs().reducedMotion);
          }}
        />
      </Section>
    </main>
  );
}

/** What Lite graphics says under it: what goes, and why it is on where the phone switched it on itself. The camera only where there is one to lose. */
function liteNote(why: LiteWhy | null, camera: boolean): string {
  const what = camera ? "No video, and Demos holds still" : "Demos holds still";
  if (why === "crash") return `On because Ethos closed by itself on this device. ${what}.`;
  if (why === "gpu") return `On because this device’s graphics gave out. ${what}.`;
  return `${what}, for devices that struggle.`;
}

const LIGHT = { ground: "#ffffff", ink: "#3a3633", line: "#e6e3e1" };
const DARK = { ground: "#121212", ink: "#f3f1ef", line: "#383533" };

/** Ethos in that theme, small: words at the top left, and a key at the foot. The phone's own is both. */
function Looks({ theme }: { theme: Theme }) {
  const page = (c: typeof LIGHT) => (
    <>
      <rect width="96" height="60" fill={c.ground} />
      <rect x="12" y="12" width="40" height="8" rx="4" fill={c.ink} />
      <rect x="12" y="25" width="58" height="5" rx="2.5" fill={c.line} />
      <rect x="12" y="39" width="72" height="12" rx="4" fill="#bf4300" />
      <rect x="12" y="37" width="72" height="11" rx="4" fill="#f5600a" />
    </>
  );
  return (
    <svg viewBox="0 0 96 60" aria-hidden="true" className="block w-full rounded-[8px] border border-edge">
      {page(theme === "dark" ? DARK : LIGHT)}
      {theme === "system" ? <svg x="48" width="48" height="60" viewBox="48 0 48 60">{page(DARK)}</svg> : null}
    </svg>
  );
}
