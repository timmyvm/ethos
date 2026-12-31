"use client";

/**
 * A skill, told: what it is, the same thing said two ways and which was better, how it
 * is done, and then they talk. It is the same stage as the first run (components/press/Walk.tsx): what
 * is said is the heading of each page, and what is at the foot is one object the whole way. He is
 * in the picture of what it is (components/demos/SkillScene.tsx), and nowhere else: where there is
 * something to hear or to pick, that has the page, there is only what he says, and the stage's own
 * drawing of him is not shown (app/look/lessons.css). The recording it leads to is that skill's next
 * practice, so it goes on the record like any other, and it comes back here once (`?done=1`) for the
 * number it made (SkillAfter.tsx).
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
import { crossTo } from "@/components/press/carry";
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
import { CTA, SKILL_STEPS, answerTo, hisWay, lastTime, saysOf, soFar, talkFrom, type SkillStep } from "@/lib/skill-walk";
import { playSound } from "@/lib/sound";
import { curly } from "@/lib/typeset";
import { SkillAfter } from "./SkillAfter";
import { BETTER, CALLED, TwoWays } from "./TwoWays";
import { useSaid } from "./useSaid";
import { WayMark } from "./WayMark";

/** from their answer to the key: which they pressed is seen first */
const SEEN_MS = 400;
/** What he asks, a sentence to a line: where they are, and then the question. */
const byLine = (say: string) => say.replace(/([.?!]) (?=\p{Lu})/gu, "$1\n");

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
  const talk = () => {
    setGoing(true);
    /* The recorder is the last of these pages gone on, as it is of the first run: the key draws in to the microphone, and how far they have come rolls out into the line they are about to talk along (components/press/carry.ts). On a computer, and after the number, it is a page like any other. */
    if (!after && !window.matchMedia("(min-width: 900px)").matches) {
      document.querySelector(".skill-walk .walk-bar > .line")?.classList.add("walk-line");
      crossTo("/rep");
    }
    /* in place of this page and not over it: from a lesson that is finished the phone's own back goes to where they were before it, and not to its microphone */
    router.replace(talkFrom(skill, { life, filed: spine ?? [], pool: poolHere(), way: after || asked ? undefined : (way ?? his), from, lesson: asked }));
  };

  const hue = skillOf(skill).hue;
  const inks = { "--skill-ink": `var(--${hue}-ink)`, "--skill-tint": `var(--${hue}-tint)`, "--cut": `var(--dot-${hue})` } as CSSProperties;
  if (after) return <SkillAfter skill={skill} rows={rows} whole={!!spine && !!rows && spine.length <= rows.length} failed={failed} online={online} going={going} onRetry={retry} onDone={leave} onMore={talk} style={inks} />;

  const t = TRAIT[skill];
  const bar = (at + 1) / (steps.length + 1);
  const answer = (which: number) => {
    unlockIntroSound();
    setPicked(which);
    if (which === BETTER) { playSound("ding"); haptic("ding"); }
  };
  const last = lastTime(skill, rows);
  const line = last && rows ? soFar(skill, rows, false) : null;
  /** they have pressed Talk on the page of the two ways */
  const talks = !!asked && going;
  const STEPS: Record<SkillStep, () => WalkStep> = {
    what: () => ({ id: "what", at: "middle", pose: "neutral", say: saysOf(skill, "what"), scene: { show: <SkillScene skill={skill} />, him: (w, h) => himIn(skill, w, h) }, bar, cta: CTA.what }),
    ways: () => ({
      id: "ways",
      at: "corner",
      pose: "neutral",
      say: byLine(saysOf(skill, "ways")),
      whole: true,
      reply: picked === null ? null : answerTo(skill, picked === BETTER),
      body: <TwoWays ways={t.walkthrough} picked={picked} inks={inks} />,
      /* once it has been pressed to talk, it is the key at the foot of the page like any other, and goes on to the recorder as one */
      foot: talks ? undefined : (key) => <Pair label="Which of the two" a={CALLED[0]} b={CALLED[1]} chosen={picked === null ? null : picked === BETTER ? "b" : "a"} onChoose={(which) => answer(which === "b" ? BETTER : 0)}>{seen ? key : null}</Pair>,
      ready: seen,
      bar,
      cta: asked ? CTA.how : CTA.ways,
      busy: asked ? going : undefined,
    }),
    how: () => ({
      id: "how",
      at: "corner",
      pose: "neutral",
      say: byLine(saysOf(skill, "how")),
      whole: true,
      body: <Choices fill label="Three ways to do it" options={t.howTo.map((how, i) => ({ id: String(i), label: curly(how), his: i === his, art: <WayMark of={t.marks[i]} /> }))} value={[String(way ?? his)]} onPick={(id) => { setWay(Number(id)); playPick(); }} />,
      /* where they are, held, with every one of these there has been: it is what the next minute is held against, and the page they come back to has the same line with one more on it */
      note: last ? (
        <span className="pane how-last" data-hue={hue}>
          <span className="how-last-says"><b className="fig">{last.now}</b> <span className="cap">{last.of}</span></span>
          {line && line.of > 1 ? <span className="how-line" aria-hidden="true">{line.bars.map((b, i) => <i key={i} style={{ "--h": Math.round((b / Math.max(0.7, ...line.bars)) * 1000) / 1000 } as CSSProperties} />)}</span> : null}
        </span>
      ) : undefined,
      bar,
      cta: CTA.how,
      busy: going,
    }),
  };

  const next = () => {
    unlockIntroSound();
    if (at < steps.length - 1) return setAt(at + 1);
    talk();
  };
  const back = () => { return at === 0 ? leave() : setAt(at - 1); };
  return (
    <Flow className="skill-walk" data-skill-step={steps[at]} data-answered={picked === null ? undefined : picked === BETTER ? "right" : "other"} data-talks={talks ? "" : undefined} style={inks}>
      <Walk step={STEPS[steps[at]]()} onNext={next} onBack={back} />
    </Flow>
  );
}
