"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Demos } from "@/components/demos/Demos";
import { applyMotion } from "@/components/Theme";
import { InfoRow, PAGE_CLASS, Section, Toggle } from "@/components/settings/Rows";
import { Looks, putOn } from "@/components/settings/Themes";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { Segmented } from "@/components/ui/Segmented";
import { applyGraphics, liteWhy, type LiteWhy } from "@/lib/graphics";
import { videoOffered } from "@/lib/pose-client";
import { readPrefs, writePrefs, type Prefs, type Theme } from "@/lib/prefs";
import { themeWord } from "@/lib/settings-index";
import { askedText, cameBack, openAgain, type AskedText } from "@/lib/text-size";

/* The three answers, the phone's own first (#286). */
const THEMES = (["system", "light", "dark"] as const satisfies readonly Theme[]).map((t) => ({
  value: t,
  label: <span className="looks-one" data-theme-of={t}><Looks theme={t} /><span>{themeWord(t)}</span></span>,
}));
/** A switch is seen to go over before the page it changes opens again. */
const SEEN_MS = 180;

/**
 * Appearance: how Ethos looks, and what makes it easier on the eyes and on a
 * phone that struggles. A theme is shown and not described. What the phone
 * already says about its contrast Ethos follows by itself, so it is not asked
 * for twice; Larger text is here only on a phone whose text is larger, for
 * somebody who does not want it in Ethos.
 *
 * Fewer moving things is one switch for two things nobody could be asked to tell
 * apart: nothing travels (lib/prefs.ts reducedMotion), and Demos holds still and the
 * camera is not offered (lib/graphics.ts). It is on by itself after Ethos has
 * closed on this phone, and says so. What it does is Demos, under it, in a booth that has
 * all the room there is: turn it on and he stops, and turned off again he waves. Where
 * there is not the room for all of him the booth's foot cuts him, and he is never small.
 */
export default function AppearancePage() {
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [phone, setPhone] = useState<{ /** why this phone went lite by itself */ why: LiteWhy | null; /** it is ever offered the camera, which goes */ camera: boolean; /** its own switch for less motion is on */ still: boolean; touch: boolean; text: AskedText } | null>(null);
  const large = useRef<HTMLDivElement>(null);
  /* Before paint, so no row is drawn and then taken away, and no switch says one thing and then another. */
  useLayoutEffect(() => {
    const why = liteWhy(), says = (what: string) => window.matchMedia(what).matches;
    setPrefs(readPrefs());
    /* a small phone is noted as one, and nothing here is different for it (lib/graphics.ts) */
    setPhone({ why: why === "device" ? null : why, camera: videoOffered(false), still: says("(prefers-reduced-motion: reduce)"), touch: says("(pointer: coarse)"), text: askedText() });
  }, []);
  /* the page was opened again for its new size: the switch that did it is where it was, under the thumb */
  useLayoutEffect(() => { if (phone) cameBack(large.current); }, [phone]);
  const update = (patch: Partial<Prefs>) => setPrefs(writePrefs(patch));

  const guessed = !!prefs && prefs.liteGraphics === null && !!phone?.why;
  const fewer = prefs && phone && (prefs.reducedMotion || (prefs.liteGraphics ?? phone.why !== null));
  return (
    <main className={`${PAGE_CLASS} fills-page`}>
      <ScreenHeader title="Appearance" back={{ href: "/settings", label: "Settings" }} />

      <Segmented
        className="looks mt-3"
        label="Theme"
        options={THEMES}
        value={prefs && prefs.theme}
        onChange={(theme) => { if (theme !== prefs?.theme) putOn(theme, document.querySelector(`[data-theme-of="${theme}"]`), () => update({ theme })); }}
      />

      <Section held className="mt-3">
        {phone?.text === "grows" ? (
          <div ref={large}><Toggle label="Larger text" note="Follows your phone’s text size." on={prefs && prefs.followTextSize} onChange={(v) => { update({ followTextSize: v }); window.setTimeout(() => openAgain(large.current), SEEN_MS); }} /></div>
        ) : phone?.text === "narrow" ? <Toggle label="Larger text" note="This phone is too narrow for bigger words." on={false} disabled onChange={() => {}} /> : null}
        {phone?.still ? <InfoRow label="Fewer moving things" value={`On, by your ${phone.touch ? "phone" : "computer"}`} /> : (
          <Toggle
            label="Fewer moving things"
            note={guessed ? (phone?.why === "crash" ? "On because Ethos closed by itself here." : "On because the pictures gave out here.") : phone?.camera ? "No video while it’s on." : undefined}
            on={fewer}
            onChange={(v) => {
              /* turned off by hand where the phone had turned it on is an answer, and stays one; anywhere else it is as if nobody had touched it */
              const lite = v ? true : phone?.why ? false : null;
              update({ reducedMotion: v, liteGraphics: lite });
              applyGraphics(v);
              applyMotion(v);
            }}
          />
        )}
      </Section>
      <div className="shows" aria-hidden="true">
        <div className="shows-room booth" data-dark=""><span className="booth-rings" /><span className="shows-him"><Demos pose="hello" size="100%" idle={fewer === false} /></span></div>
      </div>
    </main>
  );
}
