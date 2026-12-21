// Render chosen frames of a composition as PNGs, bundling once.
// node scripts/stills.mjs <composition> <outDir> <frame> [frame...]
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';

const [comp, outDir, ...frames] = process.argv.slice(2);
fs.mkdirSync(outDir, {recursive: true});
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts')});
const browserExecutable = process.env.REMOTION_BROWSER || null;
const chromiumOptions = {gl: 'swangle'};
const composition = await selectComposition({serveUrl, id: comp, browserExecutable, chromiumOptions});
for (const f of frames) {
  const frame = Number(f);
  const output = path.join(outDir, `${comp}-${String(frame).padStart(5, '0')}.png`);
  const t0 = Date.now();
  await renderStill({composition, serveUrl, output, frame, browserExecutable, chromiumOptions, overwrite: true, scale: 0.5});
  console.log(output, `${Date.now() - t0} ms`);
}
