"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Key } from "@/components/press/Key";
import { Line, SLOTS } from "@/components/press/Line";
import { still } from "@/components/press/still";
import { useOverlayClose } from "@/components/ui/Overlay";
import { SheetPage } from "@/components/ui/SheetPage";
import type { XpRead } from "@/lib/client-data";
import { hapticAt } from "@/lib/haptics";
import { claimLevel, owedLevelFrom } from "@/lib/owed-once";
import { playSound } from "@/lib/sound";
import { SOUND_HITS } from "@/lib/sound-recipes";
import { levelBars, levelLine, xpStanding } from "@/lib/xp";
import type { Told } from "./useYou";

/** The way to the next level, as the line. Null is not known yet: nobody on it, and it stands up when it is. */
export const LevelLine = ({ total }: { total: number | null }) => <Line height={26} dot="min(3.5px, 1.35cqw)" to={total === null ? 0 : levelBars(total, SLOTS)} className="you-level-line" />;

/** They see the page they came to first. */
const SETTLE_MS = 450;
/**
 * A level reached since this phone last showed them one comes up over You by itself,
 * once (lib/owed-once.ts), when nothing else is up. An account's first look is only
 * written down: whatever level that is, it was not reached just now.
 */
export function useLevelUp(xp: Told<XpRead>, free: boolean, onReached: () => void): void {
  const level = xp && xp !== "failed" ? xpStanding(xp.total).level : null;
  const reached = useRef(onReached);
  useEffect(() => { reached.current = onReached; });
  useEffect(() => {
    if (level === null || !free || owedLevelFrom(level) === null) return;
    const id = window.setTimeout(() => { if (claimLevel(level)) reached.current(); }, SETTLE_MS);
    return () => window.clearTimeout(id);
  }, [level, free]);
}

/** When the number lands: the sheet has come to rest, and it is the last note of the sound, which starts before it. */
const LANDS_MS = 560;
/** The level, as big as it goes, and how far the next one is. */
export function LevelSheet({ total, onClose }: { total: number; onClose: () => void }) {
  const { level } = xpStanding(total);
  const [there, setThere] = useState(still);
  useEffect(() => {
    const lead = LANDS_MS - Math.round(SOUND_HITS.level.land * 1000);
    const sound = playSound("level", { delayS: lead / 1000 });
    const felt = hapticAt("levelUp", lead);
    const id = window.setTimeout(() => setThere(true), LANDS_MS);
    return () => { sound?.drop(); felt(); window.clearTimeout(id); };
  }, []);
  return (
    <SheetPage id="level" look="level-sheet" label={`Level ${level}`} title="Level" cross={false} onClose={onClose} foot={<KeepGoing onClose={onClose} />}>
      <p className="sr-only">{level}. {levelLine(total)}</p>
      <div aria-hidden="true" className="you-level-up">
        <p className="huge" style={{ color: "var(--go)" } as CSSProperties}><span className={there ? "land" : "invisible"}>{level}</span></p>
        <LevelLine total={there ? total : null} />
        <p className="mt-2 text-body text-ink-2">{levelLine(total)}</p>
      </div>
    </SheetPage>
  );
}

function KeepGoing({ onClose }: { onClose: () => void }) {
  const close = useOverlayClose(onClose);
  return <Key onClick={close}>Keep going</Key>;
}
