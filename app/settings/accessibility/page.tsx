"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { InfoRow, PAGE_CLASS, Section, Toggle } from "@/components/settings/Rows";
import { applyMotion } from "@/components/Theme";
import { DEFAULT_PREFS, readPrefs, writePrefs, type Prefs } from "@/lib/prefs";
import { playSound, unlockSound } from "@/lib/sound";
import { haptic, hapticAt, hapticEnv, hapticsHere } from "@/lib/haptics";
import { askedTextZoom } from "@/lib/text-size";

/**
 * Accessibility (#479): what helps someone read Ethos and hold the
 * phone. Each row is drawn only where the phone can do it (#446): Larger
 * text where the phone's text is set larger (#451), Haptics where it can
 * give one (#449, #571), its note saying what it plays on this phone. Increase Contrast is the phone's own switch, which
 * Ethos follows (#448), so it is a fact here, not a second switch.
 * Captions on playback wait for playback to have them.
 *
 * Each switch says what it switched as it is turned on: Sound plays the
 * one-star sound, and Haptics is felt as the switch, then as star 2 lands
 * 300ms on (the YAY wave, plan C). Their notes say what each plays, true
 * to the code (COPY-RULES, "True or gone"): Sound is the kit, which plays
 * for what you earn; Haptics in the app and on Android is felt on taps
 * and on every win; an iPhone's Safari ticks only under a tap.
 */
/** Haptics turned on: star 2's tap this long after the switch's own. */
const DEMO_STAR_MS = 300;
const SOUND_NOTE = "For what you earn: stars, coins, levels and your streak.";
const HAPTICS_NOTE = "For your taps, and everything you earn.";
const TICK_NOTE = "A tick when you tap.";
export default function AccessibilityPage() {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  /* What this phone can do, read before paint, so no row is drawn and then taken away. */
  const [canBuzz, setCanBuzz] = useState(false);
  /* An iPhone's Safari ticks only under a tap (#449); the app and Android feel every moment (#571). */
  const [tapOnly, setTapOnly] = useState(false);
  const [canGrow, setCanGrow] = useState(false);
  const [contrast, setContrast] = useState<boolean | null>(null);
  useLayoutEffect(() => {
    setCanBuzz(hapticsHere());
    setTapOnly(hapticEnv() === "tick");
    setCanGrow(askedTextZoom() > 1);
  }, []);
  useEffect(() => {
    setPrefs(readPrefs());
    const q = window.matchMedia?.("(prefers-contrast: more)");
    if (!q) return;
    setContrast(q.matches);
    const on = () => setContrast(q.matches);
    q.addEventListener?.("change", on);
    return () => q.removeEventListener?.("change", on);
  }, []);
  const update = (patch: Partial<Prefs>) => setPrefs(writePrefs(patch));

  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="Accessibility" back={{ href: "/settings", label: "Settings" }} />

      <Section title="Reading" className="mt-5">
        {/* #451: Ethos is shown at the size the phone's text is set to.
            The size is read as the page loads, so the switch saves and
            loads the page again: the one path that is the same as
            opening the app. */}
        {canGrow ? (
          <Toggle
            label="Larger text"
            note="Follows your phone's text size."
            on={prefs.followTextSize}
            onChange={(v) => {
              update({ followTextSize: v });
              window.location.reload();
            }}
          />
        ) : (
          <InfoRow label="Text size" value="Default" note="Ethos grows with your phone's text size." />
        )}
        <InfoRow
          label="Increase contrast"
          value={contrast === null ? undefined : contrast ? "On" : "Off"}
          note="Ethos follows your phone's setting."
        />
      </Section>

      <Section title="Motion">
        <Toggle
          label="Reduced motion"
          note="Every animation becomes a plain fade. Your phone's own setting still counts."
          on={prefs.reducedMotion}
          onChange={(v) => {
            update({ reducedMotion: v });
            applyMotion(v);
          }}
        />
      </Section>

      <Section title={canBuzz ? "Sound and haptics" : "Sound"}>
        <Toggle
          label="Sound"
          note={SOUND_NOTE}
          on={prefs.sound}
          onChange={(v) => {
            update({ sound: v });
            /* Turned on, it makes the kit's context in this tap and plays
               the one-star sound, so the switch says what it switched (#505). */
            if (v) {
              unlockSound();
              playSound("star-1", { force: true });
            }
          }}
        />
        {canBuzz && (
          <Toggle
            label="Haptics"
            note={tapOnly ? TICK_NOTE : HAPTICS_NOTE}
            on={prefs.haptics}
            onChange={(v) => {
              update({ haptics: v });
              /* Turned on, it says what it switched: the switch's own
                 moment, then a star landing (star 2's tap), as a win is
                 felt. Safari's tick is the switch's TapTick alone. */
              if (v) {
                haptic("toggle");
                hapticAt("starLand", DEMO_STAR_MS, { step: 1 });
              }
            }}
          />
        )}
      </Section>
    </main>
  );
}
