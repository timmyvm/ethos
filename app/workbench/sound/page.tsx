"use client";

import { useRef, useState } from "react";
import { IconPlay } from "@/components/Icon";
import { PAGE_CLASS, Section, Toggle } from "@/components/settings/Rows";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { CueRunner, SETTLE_S, master, playSound, renderRecipe, soundContext, unlockSound, type Playing } from "@/lib/sound";
import {
  LOUDNESS_TARGET,
  coinCues,
  countTicks,
  glanceCues,
  lastLandMs,
  recipe,
  recipeLength,
  type Cue,
  type GlanceWin,
  type SoundId,
} from "@/lib/sound-recipes";

/**
 * The sound audition (#505; the workbench pattern, DECISIONS #255): every
 * sound the kit makes, played by the kit itself on the phone in your
 * hand, through its speaker, its limiter and its silent switch. Each
 * glance plays as the results play it, on the glance's clock (plan.md
 * section 3: the count lands at 900 ms, a star every 120, `three` at
 * stars done, the top 450 ms later, the day's coin 300 ms after the last
 * land). It plays with Settings' Sound off (it is a button that says
 * play), never before the tap. "Air" takes the one sampled layer off the
 * four huge sounds, to hear what it adds. The same renders, measured, as
 * files: docs/sound-audition/index.html.
 */

const CLOCK = { landAfter: 900, starStep: 120, starMs: 300, reduced: false };
/** The count passing a line of 600 on its way to 700. */
const CROSS = 429;

function glance(win: GlanceWin, crossAt: number | null, coins = 0, late?: Cue): Cue[] {
  let cues = glanceCues(win, { ...CLOCK, crossAt });
  if (late) cues = [...cues.filter((c) => c.slot !== late.slot), late];
  if (coins) cues = [...cues, ...coinCues(coins, (lastLandMs(cues) ?? 0) + 300)];
  return cues;
}

const GLANCES: { name: string; cues: Cue[] }[] = [
  { name: "One star, under your line", cues: glance({ stars: 1 }, null) },
  { name: "One star, over your line", cues: glance({ stars: 1 }, CROSS) },
  { name: "One star and the day's coin", cues: glance({ stars: 1 }, null, 1) },
  { name: "Two stars", cues: glance({ stars: 2 }, CROSS) },
  { name: "Two stars and a comeback", cues: glance({ stars: 2, comeback: true }, CROSS) },
  { name: "Two stars and a new best", cues: glance({ stars: 2, best: true }, CROSS) },
  { name: "Two stars, a level reached late", cues: glance({ stars: 2 }, CROSS, 0, { sound: "level", atMs: 1900, slot: "top" }) },
  { name: "Three stars", cues: glance({ stars: 3 }, CROSS) },
  { name: "Three stars and a round won", cues: glance({ stars: 3, roundWon: true }, CROSS) },
  { name: "Three stars and a new best", cues: glance({ stars: 3, best: true }, CROSS) },
  { name: "Three stars and a lesson done", cues: glance({ stars: 3, lessonDone: true }, CROSS) },
  { name: "Three stars and a level reached", cues: glance({ stars: 3, level: true }, CROSS) },
  { name: "Three stars and the boss beaten", cues: glance({ stars: 3, boss: true }, CROSS) },
  { name: "Three stars and mastered", cues: glance({ stars: 3, mastered: true }, CROSS) },
  { name: "Three stars, a lesson done and the day's coin", cues: glance({ stars: 3, lessonDone: true }, CROSS, 1) },
  { name: "XP today, counting up", cues: countTicks(25.4, 31, 300) },
];

/** Every sound alone, by family, each family quietest first. */
const FAMILIES: { title: string; sounds: { name: string; id: SoundId }[] }[] = [
  {
    title: "The stars",
    sounds: [
      { name: "Past your line", id: "line" },
      { name: "First star", id: "star-1" },
      { name: "Second star", id: "star-2" },
      { name: "Third star", id: "star-3" },
      { name: "Three stars", id: "three" },
    ],
  },
  {
    title: "The take's own moment",
    sounds: [
      { name: "A round won", id: "round" },
      { name: "A record", id: "record" },
      { name: "A new best", id: "best" },
      { name: "A lesson done", id: "lesson" },
      { name: "A level reached", id: "level" },
      { name: "The boss beaten", id: "boss" },
      { name: "Mastered, or a unit done", id: "mastered" },
    ],
  },
  {
    title: "Coins",
    sounds: [
      { name: "A coin", id: "coin" },
      { name: "Three coins for coming back", id: "comeback" },
    ],
  },
  {
    title: "The streak",
    sounds: [
      { name: "A day", id: "streak" },
      { name: "Longest run yet", id: "streak-best" },
      { name: "7, 14 or 30 days", id: "streak-milestone" },
      { name: "50, 100 or 200 days", id: "streak-century" },
      { name: "A year", id: "streak-year" },
    ],
  },
  {
    title: "Elsewhere",
    sounds: [
      { name: "One XP tick", id: "tick" },
      { name: "A ring closing", id: "close" },
      { name: "The promise", id: "pact" },
      { name: "A ding", id: "ding" },
    ],
  },
];

const endOf = (c: Cue) => c.atMs / 1000 + recipeLength(recipe(c.sound, c.step ?? 0));
/** A length as the ear takes it: a tick is 0.04s, not 0.0s. */
const seconds = (cues: Cue[]) => {
  const s = Math.max(...cues.map(endOf));
  return `${s < 0.1 ? s.toFixed(2) : s.toFixed(1)}s`;
};
const layered = (cues: Cue[]) => cues.some((c) => (recipe(c.sound, c.step ?? 0).layers ?? []).length > 0);
const lufs = (id: SoundId) => `${LOUDNESS_TARGET[id].toFixed(1).replace("-", "−")} LUFS`;

/**
 * One cue, as the kit plays it, or with its layer left off: the same
 * recipe laid on the same context and master, without `air`.
 */
function playCue(c: Cue, delayMs: number, air: boolean): Playing | null {
  const r = recipe(c.sound, c.step ?? 0);
  if (air || !(r.layers ?? []).length) return playSound(c.sound, { step: c.step, force: true, delayS: delayMs / 1000 });
  const ctx = soundContext();
  if (!ctx || ctx.state !== "running") return null;
  try {
    const t0 = Math.max(ctx.currentTime + 0.01, master(ctx).born + SETTLE_S) + delayMs / 1000;
    return renderRecipe(ctx, { ...r, layers: [] }, t0);
  } catch {
    return null;
  }
}

export default function SoundAudition() {
  const [playing, setPlaying] = useState<string | null>(null);
  const [air, setAir] = useState(true);
  const runner = useRef<CueRunner | null>(null);
  const sounding = useRef<Playing[]>([]);
  const done = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stop = () => {
    runner.current?.cancel();
    sounding.current.forEach((p) => p.stop());
    sounding.current = [];
    if (done.current) clearTimeout(done.current);
  };

  const play = (key: string, cues: Cue[]) => {
    stop();
    unlockSound();
    runner.current = new CueRunner((c, delayMs) => {
      const p = playCue(c as Cue, delayMs, air);
      if (p) sounding.current.push(p);
      return () => p?.stop();
    });
    runner.current.run(cues);
    setPlaying(key);
    done.current = setTimeout(() => setPlaying((k) => (k === key ? null : k)), Math.max(...cues.map(endOf)) * 1000 + 600);
  };

  const row = (key: string, name: string, cues: Cue[], detail: string) => (
    <div key={key} className="group-row flex min-h-[56px] items-center justify-between gap-3 py-2">
      <div className="min-w-0">
        <p className="text-body font-semibold">{name}</p>
        <p className="text-caption tabular-nums text-stone-500">
          {detail}
          {layered(cues) ? (air ? ", with air" : ", air off") : ""}
        </p>
      </div>
      {/* Hear it back's key (components/AudioScrubber.tsx): surface,
          hairline, the play mark in terracotta. Forty rows of filled
          taps would break the one-tap rule (principle 2). */}
      <button
        type="button"
        onClick={() => play(key, cues)}
        aria-label={`Play ${name}`}
        aria-pressed={playing === key}
        className="press flex h-11 w-11 shrink-0 items-center justify-center rounded-control border border-edge bg-surface text-terracotta-500 aria-pressed:bg-raised"
      >
        <IconPlay size={16} />
      </button>
    </div>
  );

  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader
        title="Sounds"
        back={{ href: "/settings/accessibility", label: "Accessibility" }}
        subtitle="Every sound Ethos plays. On an iPhone, turn the silent switch off to hear them."
      />
      <Section className="mt-5" footer="A glass layer under the boss, mastered, and the streak at 50, 100 and 200 days and each year.">
        <Toggle label="Air" on={air} onChange={(v) => { stop(); setAir(v); }} />
      </Section>
      <Section title="As the results play them">
        {GLANCES.map((g) => row(`g:${g.name}`, g.name, g.cues, seconds(g.cues)))}
      </Section>
      {FAMILIES.map((f) => (
        <Section key={f.title} title={f.title}>
          {f.sounds.map((s) => {
            const cues: Cue[] = [{ sound: s.id, atMs: 0, slot: s.id }];
            return row(`s:${s.id}`, s.name, cues, `${seconds(cues)}, ${lufs(s.id)}`);
          })}
        </Section>
      ))}
    </main>
  );
}
