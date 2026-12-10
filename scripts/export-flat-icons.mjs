/**
 * The stat marks' tones as a module: components/icons/flat/stat-tones.ts,
 * the fallback FlatIcon draws with where the stylesheet is missing, read
 * from components/icons/flat/flat-icons.css (the one place a tone lives).
 *
 *   npx vite-node --config vitest.config.ts scripts/export-flat-icons.mjs
 *
 * Run after changing a tone; the output is committed, and
 * lib/stat-icons.test.ts fails while it differs from what this would
 * write. The lessons' objects were written here too until #559; their
 * glyphs come from scripts/draw-lesson-glyphs.mjs.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { statTonesModule } from "../components/icons/flat/export.ts";

const css = readFileSync("components/icons/flat/flat-icons.css", "utf8");
writeFileSync("components/icons/flat/stat-tones.ts", statTonesModule(css));
console.log("wrote components/icons/flat/stat-tones.ts");
