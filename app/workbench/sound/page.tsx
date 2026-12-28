"use client";

import { useRef, useState } from "react";
import { Key } from "@/components/press/Key";
import { PAGE_CLASS, Section, Toggle } from "@/components/settings/Rows";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { SHOW } from "@/lib/score-show";
import { CueRunner, SETTLE_S, master, playSound, renderRecipe, soundContext, unlockSound, type Playing } from "@/lib/sound";
import {
  LOUDNESS_TARGET,
  glanceCues,
  recipe,
  recipeLength,
  type Cue,
  type SoundId,
} from "@/lib/sound-recipes";

/**
 * The sound audition (#505; the workbench pattern, DECISIONS #255): every
 * sound the kit makes, played by the kit itself on the phone in your
 * hand, through its speaker, its limiter and its silent switch. Each
 * score plays on the results' own clock (lib/score-show.ts). It plays with
 * Settings' Sound off (it is a button that says play), never before the
 * tap. "Air" takes the one sampled layer off the four huge sounds, to hear
 * what it adds. The same renders, measured, as files:
 * docs/sound-audition/index.html.
 */

const GLANCES: { name: string; cues: Cue[] }[] = [
  { name: "One star", cues: glanceCues({ stars: 1 }, SHOW) },
  { name: "Two stars", cues: glanceCues({ stars: 2 }, SHOW) },
  { name: "Two stars and a new best", cues: glanceCues({ stars: 2, best: true }, SHOW) },
  { name: "Three stars", cues: glanceCues({ stars: 3 }, SHOW) },
  { name: "Three stars and a round won", cues: glanceCues({ stars: 3, roundWon: true }, SHOW) },
  { name: "Three stars and a new best", cues: glanceCues({ stars: 3, best: true }, SHOW) },
  { name: "Three stars and the boss beaten", cues: glanceCues({ stars: 3, boss: true }, SHOW) },
];

/** Every sound alone, by family, each family quietest first. */
const FAMILIES: { title: string; sounds: { name: string; id: SoundId }[] }[] = [
  {
    title: "The stars",
    sounds: [
      { name: "First star", id: "star-1" },
      { name: "Second star", id: "star-2" },
      { name: "Third star", id: "star-3" },
      { name: "Three stars", id: "three" },
    ],
  },
  {
    title: "What a recording won",
    sounds: [
      { name: "A round won", id: "round" },
      { name: "A new best", id: "best" },
      { name: "A lesson done", id: "lesson" },
      { name: "A level reached", id: "level" },
      { name: "The boss beaten", id: "boss" },
      { name: "A game mastered, or a record gone gold", id: "mastered" },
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
      { name: "Another topic", id: "tick" },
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
    <div key={key} className="flex min-h-14 items-center justify-between gap-3 py-2">
      <div className="min-w-0">
        <p className="text-row">{name}</p>
        <p className="text-caption text-ink-2">
          {detail}
          {layered(cues) ? (air ? ", with air" : ", air off") : ""}
        </p>
      </div>
      <Key tone="plain" size="s" aria-label={`Play ${name}`} aria-pressed={playing === key} onClick={() => play(key, cues)}>Play</Key>
    </div>
  );

  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader
        title="Sounds"
        back={{ href: "/settings", label: "Settings" }}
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
