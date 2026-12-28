"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Demos, type DemosHandle, type DemosPose } from "@/components/demos/Demos";
import { OnKey } from "@/components/demos/OnKey";
import { DEMOS_POSES } from "@/components/demos/rig";
import { SkillScene } from "@/components/demos/SkillScene";
import { TailSheet, TailStrip } from "@/components/demos/TailSheet";
import type { TailRun } from "@/components/demos/tail-days";
import { isWear, type WearId } from "@/components/demos/wear";
import { Key } from "@/components/press/Key";
import { StreakMoment } from "@/components/StreakMoment";
import { TRAIT, type TraitId } from "@/content/traits";
import { skillOf } from "@/lib/life";
import { saysOf } from "@/lib/skill-walk";

/**
 * The pictures' own bench: him in every pose, alive, to press and to look at, and every
 * other picture this app draws, at the sizes it draws them. A query says which, so a
 * camera can stand in front of any of it.
 *
 *   ?show=poses&size=120          all of him, small
 *   ?show=one&pose=beaten&size=326&open=1     one, on his key
 *   …&wears=hat,glasses,scarf     either of those with these on him, and nothing else he has
 *   ?show=turns                   a key that changes him: how he goes from one to the next
 *   ?show=asked&pose=unplugged    he shakes his head at the key, and watches a finger that is not on him
 *   ?show=skill&skill=pause       the picture a skill opens on
 *   ?show=tail&days=12&off=5&kept=8&best=18&open=1     all of his tail: the strip, and the sheet it opens (&sheet=1)
 *   ?show=day&days=28             the page of the day itself, and at 28, 56 and on his four weeks being woven
 */
const SHOWS = { poses: Poses, one: One, turns: Turns, asked: Asked, tail: Tail, day: Day, skill: Skill } as const;
type Query = Record<string, string>;
/** what a query puts on him: nothing at all unless it says so, so a picture is the same whoever takes it */
const on = (q: Query): readonly WearId[] => (q.wears ?? "").split(",").map((w) => `wear_${w}`).filter(isWear);

function Poses({ q }: { q: Query }) {
  const size = Number(q.size ?? 118);
  /* there is nothing here for him to lean on, so there is nothing for him to go on down behind */
  return <div style={{ display: "flex", flexWrap: "wrap", gap: 12, padding: 16, "--leans-on": "0px" } as CSSProperties}>{DEMOS_POSES.map((pose) => <figure key={pose} style={{ width: size }}><Demos pose={pose} size={size} wears={on(q)} /><figcaption className="text-suffix text-ink-2">{pose}</figcaption></figure>)}</div>;
}

function One({ q }: { q: Query }) {
  return (
    <main className="whole-page" data-no-tabs="">
      <h1 className="text-title">{q.title ?? "Your plan didn’t load"}</h1>
      <p className="text-body text-ink-2 mt-1">{q.line ?? "Nothing about it has changed."}</p>
      <div className="on-key mt-auto"><span className="on-key-him" style={{ width: q.size ? Number(q.size) : "min(326px, 100%)" }}><Demos pose={(q.pose ?? "unplugged") as DemosPose} open={q.open === "1"} size="100%" wears={on(q)} /></span><Key>{q.key ?? "Try again"}</Key></div>
    </main>
  );
}

function Turns({ q }: { q: Query }) {
  const all = (q.poses ?? "focused,beaten").split(",") as DemosPose[];
  const [i, setI] = useState(0);
  return (
    <main className="whole-page" data-no-tabs="">
      <p className="text-title">{all[i % all.length]}</p>
      <OnKey pose={all[i % all.length]} size={q.size ? Number(q.size) : "min(326px, 100%)"} className="mt-auto"><Key onClick={() => setI(i + 1)}>Change</Key></OnKey>
    </main>
  );
}

/** A run of so many days: `off` and `kept` are how many days ago something covered one, `open` that today is not spoken yet. */
function madeUp(q: Query): TailRun {
  const [days, best] = [Number(q.days ?? 12), Number(q.best ?? 18)];
  const [off, kept] = [(q.off ?? "").split(","), (q.kept ?? "").split(",")];
  const all: TailRun["all"] = [];
  const now = new Date();
  for (let i = 0, n = 0; n < days; i++) {
    const how = i === 0 && q.open === "1" ? "open" : off.includes(String(i)) ? "off" : kept.includes(String(i)) ? "kept" : "spoke";
    if (how === "spoke") n++;
    all.unshift({ at: new Date(now.getFullYear(), now.getMonth(), now.getDate() - i), how, rep: how === "spoke" ? `r${i}` : null, seconds: how === "spoke" && i < 90 ? 41 + ((i * 17) % 48) : null, opens: i < 7 });
  }
  return { days, best: Math.max(best, days), all };
}

function Tail({ q }: { q: Query }) {
  const [run] = useState(() => madeUp(q));
  const [open, setOpen] = useState(q.sheet === "1");
  return (
    <main className="whole-page" data-no-tabs="">
      <p className="text-title">Kaia</p>
      <button type="button" data-press="" className="mt-6 block w-full text-left" aria-label={`${run.days} days in a row`} onClick={() => setOpen(true)}>
        <TailStrip run={run} />
        <span className="mt-2 flex items-baseline justify-between"><b className="text-lead">{run.days} days in a row</b><span className="tip">Best {run.best}</span></span>
      </button>
      {open ? <TailSheet run={run} from="you" onClose={() => setOpen(false)} /> : null}
    </main>
  );
}

/** The day itself (components/StreakMoment.tsx), with a run that is made up. */
function Day({ q }: { q: Query }) {
  const run = madeUp(q);
  const days = run.days;
  return <StreakMoment moment={{ from: days - 1, to: days, back: false, bridged: [], kept: null, day: `bench-${days}`, tier: "daily", pastRun: null, freezeEarned: false, tail: { all: run.all.length, hollow: run.all.flatMap((d, i) => (d.how === "spoke" ? [] : [i])) } }} onContinue={() => window.location.reload()} />;
}

/** What somebody else can make him do: shake his head, and look at a thing that is not on him. */
function Asked({ q }: { q: Query }) {
  const him = useRef<DemosHandle>(null);
  return (
    <main className="whole-page" data-no-tabs="">
      <div data-watched="" style={{ height: 240, borderRadius: 16, background: "var(--well)", touchAction: "none" }} onPointerMove={(e) => him.current?.look(e.clientX, e.clientY)} onPointerUp={() => him.current?.look(null)} />
      <div className="on-key mt-auto"><span className="on-key-him" style={{ width: "min(326px, 100%)" }}><Demos ref={him} pose={(q.pose ?? "unplugged") as DemosPose} size="100%" /></span><Key onClick={() => him.current?.beat("no")}>Try again</Key></div>
    </main>
  );
}

function Skill({ q }: { q: Query }) {
  const skill = (q.skill ?? "fillers") as TraitId;
  const [again, setAgain] = useState(0);
  return (
    <main className="whole-page" data-no-tabs="">
      <p className="text-title" style={{ color: `var(--${skillOf(skill).hue}-ink)` }}>{TRAIT[skill].name}</p>
      <p className="text-title">{saysOf(skill, "what").replace(/^##[^#]*##\s*/, "")}</p>
      <div style={{ flex: "1 1 0", minHeight: 0, display: "flex", paddingBottom: 16 }}><SkillScene key={again} skill={skill} /></div>
      <Key onClick={() => setAgain((n) => n + 1)}>Show me</Key>
    </main>
  );
}

export default function PicturesBench(): ReactNode {
  const [q, setQ] = useState<Query | null>(null);
  useEffect(() => setQ(Object.fromEntries(new URLSearchParams(window.location.search))), []);
  if (!q) return null;
  const Show = SHOWS[(q.show ?? "poses") as keyof typeof SHOWS] ?? Poses;
  return <Show q={q} />;
}
