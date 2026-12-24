"use client";

/**
 * A skill, told: what it is, the same thing said two ways and which was better, how it
 * is done, and then they talk. It is the same stage as the first run (components/press/Walk.tsx): he
 * stands and says it, he leans on what there is to hear, and the key at the foot is
 * one object the whole way. The recording it leads to is that skill's next practice,
 * so it goes on the record like any other, and it comes back here once
 * (`?done=1`) for the number it made (SkillAfter.tsx).
 *
 * Every word and every number is lib/skill-walk.ts and content/traits.ts.
 */

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Choices } from "@/components/press/Choices";
import { Flow } from "@/components/press/Flow";
import { Walk, type WalkStep } from "@/components/press/Walk";
import { still } from "@/components/press/still";
import { TRAIT, type TraitId } from "@/content/traits";
import { backFrom, fromParam } from "@/lib/back-from";
import { backRetraces, goBack } from "@/lib/back";
import { playPick, unlockIntroSound } from "@/lib/intro-sound";
import { weakestOf } from "@/lib/kept-grooves";
import { lifeOf, skillOf } from "@/lib/life";
import { poolHere } from "@/lib/pool";
import { CTA, SKILL_STEPS, hisWay, lastTime, saysOf, talkFrom } from "@/lib/skill-walk";
import { curly } from "@/lib/typeset";
import { SkillAfter } from "./SkillAfter";
import { BETTER, TwoWays } from "./TwoWays";
import { useSaid } from "./useSaid";

/** when his line on the second screen is over and he can begin: his walk across, and his words */
const SHOWS_MS = 1750;
/** from their answer to the key: the tick, and what is different, first */
const SEEN_MS = 520;

export function SkillWalk({ skill }: { skill: TraitId }) {
  const router = useRouter();
  const search = useSearchParams();
  const from = fromParam(search.get("from"));
  const { spine, rows, failed, online, again, retry } = useSaid();
  /* `?done=1` is how the recorder hands them back. Read once, so the last screen is there from the first frame. */
  const [after] = useState(() => search.get("done") === "1");
  const [at, setAt] = useState(0);
  const [talking, setTalking] = useState(false);
  const [beat, setBeat] = useState(0);
  const [going, setGoing] = useState(false);
  /** the way they picked to try; until they do, it is his */
  const [way, setWay] = useState<number | null>(null);
  /** which of the two they said was the better one, for as long as they are on the walk, and whether what came of it has been seen */
  const [picked, setPicked] = useState<number | null>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (picked === null) return;
    const id = window.setTimeout(() => setSeen(true), still() ? 0 : SEEN_MS);
    return () => window.clearTimeout(id);
  }, [picked]);

  const life = useMemo(() => (spine ? lifeOf(spine, { weakest: weakestOf(rows ?? []) }) : null), [spine, rows]);
  const his = hisWay(skill, life);
  const parent = backFrom(from, "today");
  const leave = () => (backRetraces(parent.href) ? goBack() : router.replace(parent.href));
  const talk = () => { setGoing(true); router.push(talkFrom(skill, { life, filed: spine ?? [], pool: poolHere(), way: after ? undefined : (way ?? his), from })); };

  const hue = skillOf(skill).hue;
  const inks = { "--skill-ink": `var(--${hue}-ink)`, "--cut": `var(--dot-${hue})` } as CSSProperties;
  if (after) return <SkillAfter skill={skill} rows={rows} whole={!!spine && !!rows && spine.length <= rows.length} failed={failed} online={online} again={again} going={going} onRetry={retry} onDone={leave} onMore={talk} style={inks} />;

  const t = TRAIT[skill];
  const step: WalkStep =
    at === 0
      ? { id: "what", at: "middle", pose: "speak", say: saysOf(skill, "what"), note: curly(t.distinction), bar: 1 / 4, cta: CTA.what }
      : at === 1
        ? { id: "ways", at: "corner", pose: picked === BETTER ? "pleased" : "speak", say: saysOf(skill, "ways"), body: <TwoWays ways={t.walkthrough} from={SHOWS_MS} picked={picked} onPick={setPicked} onTalk={setTalking} />, ready: seen, talking, bar: 2 / 4, cta: CTA.ways }
        : {
            id: "how",
            at: "corner",
            pose: "count",
            count: (way ?? his) + 1,
            say: saysOf(skill, "how"),
            body: <Choices label="Three ways to do it" options={t.howTo.map((how, i) => ({ id: String(i), label: curly(how), his: i === his }))} value={[String(way ?? his)]} onPick={(id) => { setWay(Number(id)); setBeat((b) => b + 1); playPick(); }} />,
            note: lastTime(skill, rows) ?? undefined,
            bar: 3 / 4,
            cta: CTA.how,
            busy: going,
          };

  const next = () => {
    unlockIntroSound();
    setTalking(false);
    if (at < SKILL_STEPS.length - 1) return setAt(at + 1);
    talk();
  };
  const back = () => { setTalking(false); return at === 0 ? leave() : setAt(at - 1); };
  return (
    <Flow className="skill-walk" data-skill-step={SKILL_STEPS[at]} style={inks}>
      <Walk step={step} beat={beat} onNext={next} onBack={back} />
    </Flow>
  );
}
