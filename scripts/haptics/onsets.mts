/**
 * The haptic score and the sounds it sits on, dumped as JSON for
 * make_ahap.py and validate_ahap.py (the YAY wave, plan 2D and 5.2, WP4).
 *
 * Read from the source itself, never a copy: the 23 scored moments from
 * lib/haptics.ts (`ahapPatterns`, each with its rank, size, sound and
 * guard span), the plugin's limits and contract from lib/native-haptics.ts,
 * the budget, and every note of every sound a pattern is felt with from
 * lib/sound-recipes.ts (`RECIPES` and `SOUND_HITS`), so the generator can
 * name the note each transient sits on and the validator can hold it
 * there. esbuild (shipped with the test runner) bundles the three
 * modules, as scripts/check-haptics.mjs does, so nothing here needs a
 * server or a new dependency.
 *
 *   node scripts/haptics/onsets.mts > /tmp/score.json
 *   node scripts/haptics/onsets.mts /tmp/score.json
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

type Transient = { at: number; i: number; s: number; land?: true };
type Continuous = { at: number; ms: number; i: number; s: number };
type Note = { at: number; freq: number; attack: number; peak: number; decay: number; voice: string; env?: string };
type Recipe = { notes: readonly Note[] };

const root = fileURLToPath(new URL("../..", import.meta.url));
const esbuild = await import("esbuild");
const out = await esbuild.build({
  stdin: {
    contents: [
      'export * from "./lib/haptics.ts";',
      'export { CONTRACT, PLUGIN_LIMITS, NATIVE_HAPTIC_OFFSET_MS } from "./lib/native-haptics.ts";',
      'export { RECIPES, SOUND_HITS, recipe } from "./lib/sound-recipes.ts";',
    ].join("\n"),
    resolveDir: root,
    loader: "ts",
  },
  bundle: true,
  format: "esm",
  platform: "neutral",
  write: false,
  external: ["@capacitor/*"],
  logLevel: "error",
});
const V = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString("base64")}`);

const patterns = (V.ahapPatterns() as { file: string; name: string; moment: string; step?: number; score: { transients: Transient[]; continuous?: Continuous }; rank: number; sound?: string }[]).map((p) => {
  const r = V.renderingFor(p.moment, p.step) as { size?: string; ahap: { guardSpanMs: number } };
  return {
    name: p.name,
    file: p.file,
    moment: p.moment,
    step: p.step ?? null,
    rank: p.rank,
    size: r.size ?? null,
    sound: p.sound ?? null,
    guardSpanMs: r.ahap.guardSpanMs,
    transients: p.score.transients.map((t) => ({ at: t.at, i: t.i, s: t.s, land: !!t.land })),
    continuous: p.score.continuous ?? null,
  };
});

const sounds: Record<string, { hits: number[]; land: number; notes: { at: number; freq: number; attack: number; voice: string; env: string | null }[] }> = {};
for (const p of patterns) {
  if (!p.sound || sounds[p.sound]) continue;
  const hits = V.SOUND_HITS[p.sound] as { hits: number[]; land: number };
  const rec = V.recipe(p.sound) as Recipe;
  sounds[p.sound] = {
    hits: hits.hits.map((h) => Math.round(h * 1000)),
    land: Math.round(hits.land * 1000),
    notes: [...rec.notes]
      .map((n) => ({ at: Math.round(n.at * 10000) / 10, freq: Math.round(n.freq * 100) / 100, attack: Math.round(n.attack * 10000) / 10, voice: n.voice, env: n.env ?? null }))
      .sort((a, b) => a.at - b.at || a.freq - b.freq),
  };
}

const dump = {
  source: "lib/haptics.ts (ahapPatterns), lib/native-haptics.ts, lib/sound-recipes.ts (RECIPES, SOUND_HITS)",
  contract: V.CONTRACT as number,
  limits: V.PLUGIN_LIMITS as { patternMs: number; events: number; continuousMs: number },
  budget: V.HAPTIC_BUDGET as Record<string, unknown>,
  patterns,
  sounds,
};
const text = `${JSON.stringify(dump, null, 1)}\n`;
const dest = process.argv[2];
if (dest) writeFileSync(dest, text);
else process.stdout.write(text);
