"use client";

/**
 * A skill, told: what it is, the same thing said two ways and which was better, how it
 * is done, and then they talk. It is the same stage as the first run (components/press/Walk.tsx): he
 * stands and says it, he leans over what there is to hear, and what is at the foot is
 * one object the whole way. The recording it leads to is that skill's next practice,
 * so it goes on the record like any other, and it comes back here once
 * (`?done=1`) for the number it made (SkillAfter.tsx).
 *
 * Somebody who pressed a lesson in a skill they have never recorded in comes here first
 * (`?lesson=`, lib/lesson-view.ts): the two ways, and then the recorder on that lesson.
 *
 * Every word and every number is lib/skill-walk.ts and content/traits.ts.
 */

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type CSSProperties } from "react";
import { SkillScene, himIn } from "@/components/demos/SkillScene";
import { Choices } from "@/components/press/Choices";
import { Flow } from "@/components/press/Flow";
import { Pair } from "@/components/press/Pair";
import { Walk, type WalkStep } from "@/components/press/Walk";
import { still } from "@/components/press/still";
import { lessonById } from "@/content/lessons";
import { TRAIT, type TraitId } from "@/content/traits";
import { backFrom, fromParam } from "@/lib/back-from";
import { backRetraces, goBack } from "@/lib/back";
import { haptic } from "@/lib/haptics";
import { playPick, unlockIntroSound } from "@/lib/intro-sound";
import { skillOf } from "@/lib/life";
import { poolHere } from "@/lib/pool";
import { CTA, SKILL_STEPS, hisWay, lastTime, saysOf, talkFrom, type SkillStep } from "@/lib/skill-walk";
import { playSound } from "@/lib/sound";
import { curly } from "@/lib/typeset";
import { SkillAfter } from "./SkillAfter";
import { BETTER, CALLED, TwoWays } from "./TwoWays";
import { useSaid } from "./useSaid";

/** when his question is over and he can begin on the first of the two: his walk across, and his words */
const SHOWS_MS = 1750;
/** from their answer to the key: which they pressed is seen first */
const SEEN_MS = 400;

export function SkillWalk({ skill }: { skill: TraitId }) {
  const router = useRouter();
  const search = useSearchParams();
  const from = fromParam(search.get("from"));
  const { spine, life, rows, failed, online, retry } = useSaid();
  /* `?done=1` is how the recorder hands them back. Read once, so the last screen is there from the first frame. */
  const [after] = useState(() => search.get("done") === "1");
  /* and so is the lesson they pressed. One that is not in this skill is not a lesson of this page. */
  const [asked] = useState(() => { const lesson = lessonById(search.get("lesson")); return lesson?.trait === skill ? lesson : null; });
  const steps: readonly SkillStep[] = asked ? ["ways"] : SKILL_STEPS;
  const [at, setAt] = useState(0);
  const [talking, setTalking] = useState(false);
  const [beat, setBeat] = useState(0);
  const [going, setGoing] = useState(false);
  /** the way they picked to try; until they do, it is his */
  const [way, setWay] = useState<number | null>(null);
  /** which of the two they said was the better one, for as long as they are on the walk, and whether it has been seen that they did */
  const [picked, setPicked] = useState<number | null>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (picked === null) return;
    const id = window.setTimeout(() => setSeen(true), still() ? 0 : SEEN_MS);
    return () => window.clearTimeout(id);
  }, [picked]);

  const his = hisWay(skill, life);
  const parent = backFrom(from, "today");
  const leave = () => (backRetraces(parent.href) ? goBack() : router.replace(parent.href));
  const talk = () => { setGoing(true); router.push(talkFrom(skill, { life, filed: spine ?? [], pool: poolHere(), way: after || asked ? undefined : (way ?? his), from, lesson: asked })); };

  const hue = skillOf(skill).hue;
  const inks = { "--skill-ink": `var(--${hue}-ink)`, "--cut": `var(--dot-${hue})` } as CSSProperties;
  if (after) return <SkillAfter skill={skill} rows={rows} whole={!!spine && !!rows && spine.length <= rows.length} failed={failed} online={online} going={going} onRetry={retry} onDone={leave} onMore={talk} style={inks} />;

  const t = TRAIT[skill];
  const bar = (at + 1) / (steps.length + 1);
  const answer = (which: number) => {
    unlockIntroSound();
    setPicked(which);
    setBeat((b) => b + 1);
    if (which === BETTER) { playSound("ding"); haptic("ding"); }
  };
  const last = lastTime(skill, rows);
  const STEPS: Record<SkillStep, () => WalkStep> = {
    what: () => ({ id: "what", at: "middle", pose: "neutral", say: saysOf(skill, "what"), scene: { show: <SkillScene skill={skill} />, him: (w, h) => himIn(skill, w, h) }, bar, cta: CTA.what }),
    ways: () => ({
      id: "ways",
      at: "corner",
      pose: picked === null ? "listen" : picked === BETTER ? "pleased" : "neutral",
      say: saysOf(skill, "ways"),
      body: <TwoWays ways={t.walkthrough} from={SHOWS_MS} picked={picked} onTalk={setTalking} />,
      foot: (key) => <Pair label="Which of the two" a={CALLED[0]} b={CALLED[1]} chosen={picked === null ? null : picked === BETTER ? "b" : "a"} onChoose={(which) => answer(which === "b" ? BETTER : 0)}>{seen ? key : null}</Pair>,
      ready: seen,
      talking,
      bar,
      cta: asked ? CTA.how : CTA.ways,
      busy: asked ? going : undefined,
    }),
    how: () => ({
      id: "how",
      at: "corner",
      pose: "neutral",
      say: saysOf(skill, "how"),
      body: <Choices fill label="Three ways to do it" options={t.howTo.map((how, i) => ({ id: String(i), label: curly(how), his: i === his }))} value={[String(way ?? his)]} onPick={(id) => { setWay(Number(id)); setBeat((b) => b + 1); playPick(); }} />,
      note: last ? <span className="how-last"><b>{last.now}</b> <span>{last.of}</span></span> : undefined,
      bar,
      cta: CTA.how,
      busy: going,
    }),
  };

  const next = () => {
    unlockIntroSound();
    setTalking(false);
    if (at < steps.length - 1) return setAt(at + 1);
    talk();
  };
  const back = () => { setTalking(false); return at === 0 ? leave() : setAt(at - 1); };
  return (
    <Flow className="skill-walk" data-skill-step={steps[at]} style={inks}>
      <Walk step={STEPS[steps[at]]()} beat={beat} onNext={next} onBack={back} />
    </Flow>
  );
}
