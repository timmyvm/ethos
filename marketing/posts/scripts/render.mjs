#!/usr/bin/env node
/**
 * Renders the posts in marketing/launch/posts.json.
 *
 *   npm run render:all                  every post with needs_timothy false, and the carousels
 *   npm run render:one -- d07           one post (a video or a carousel)
 *   npm run render:day -- d08           a Day N post from marketing/launch/day-n/day-08.json (README, "Day N")
 *   node scripts/render.mjs stills d07 0.2 5 12     stills at those seconds, to out/stills/
 *
 * A video goes to out/<id>.mp4 (1080x1920, 30 fps, H.264, AAC) with
 * out/<id>-cover.png and out/<id>-cover.txt (what to type when posting).
 * A voiced post is mastered by scripts/master.sh (-14 LUFS, true peak
 * -1.5 dBTP), as the ad is. A silent post ("sound": "bed") renders with no
 * music at all, since Timothy adds the sound in the app; out/<id>-bed.mp4
 * is the same picture with Ethos's own bed under it, for when he would
 * rather not. A carousel's slides go to out/carousels/<id>/<n>.png
 * (1080x1350). out/ is never committed.
 */
import {execFileSync} from 'node:child_process';
import {copyFileSync, existsSync, linkSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {renderMedia, renderStill, selectComposition} from '@remotion/renderer';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'out');
const LAUNCH = resolve(ROOT, '..', 'launch');
const posts = JSON.parse(readFileSync(join(LAUNCH, 'posts.json'), 'utf8')).posts;
const COMP = {walkthrough: 'Walkthrough', one_number: 'OneNumber', pov: 'Pov', answer_this: 'AnswerThis', demos_moment: 'DemosMoment', day_n: 'DayN'};
const FPS = 30;
const CONCURRENCY = Number(process.env.RENDER_CONCURRENCY ?? 3);
/** Cover frames, in seconds, where the first beat is fully in (default 1.0). */
const COVER = {d04: 1.2, d15: 2.2, d21: 1.6};

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

let serveUrl = null;
async function serve() {
  if (!serveUrl) {
    log('bundling');
    serveUrl = await bundle({entryPoint: join(ROOT, 'src/index.ts'), publicDir: join(ROOT, 'public')});
  }
  return serveUrl;
}

const common = {chromeMode: 'headless-shell', logLevel: 'error'};

async function still(compId, inputProps, frame, out) {
  const url = await serve();
  const composition = await selectComposition({serveUrl: url, id: compId, inputProps, ...common});
  mkdirSync(dirname(out), {recursive: true});
  await renderStill({composition, serveUrl: url, inputProps, frame: Math.min(frame, composition.durationInFrames - 1), output: out, imageFormat: 'png', ...common});
}

function seconds(file) {
  return Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim());
}

function coverText(p, extra) {
  const lines = [
    `${p.id}, day ${p.day}: ${p.format.replace('_', ' ')} (${p.platforms === 'both' ? 'TikTok and Instagram' : p.platforms === 'tiktok' ? 'TikTok only' : 'Instagram only'})`,
    '',
    `Cover text: ${p.cover_text}`,
    `TikTok caption: ${p.caption}`,
    p.caption_ig ? `Instagram caption: ${p.caption_ig}` : 'Instagram: not posted there',
    `Hashtags: ${(p.hashtags ?? []).join(' ')}`,
    `AI label: ${p.ai_label ? "on (the voice is generated: TikTok's AI-generated content setting, Instagram's AI info)" : 'off'}`,
  ];
  if (p.sound === 'vo') lines.push('Sound: the voiceover and Ethos\'s own bed, mastered. Post as is.');
  if (p.sound === 'bed')
    lines.push(
      'Sound: SILENT ON PURPOSE. This file has no music: add the sound in the app before posting.',
      `  The plan's audio policy (posts.json audio.policy; research.md 5.3) keeps a promoted post to original audio or TikTok's Commercial Music Library.`,
      `  If you would rather not pick one, post ${p.id}-bed.mp4 instead: the same video with Ethos's own bed (original sound).`,
    );
  if (p.sound === 'photo_bed') lines.push("Sound: Instagram, none. TikTok photo post: d03's original sound from Favourites, low (posts.json audio.carousels).");
  if (p.note) lines.push('', `Note: ${p.note}`);
  if (extra) lines.push('', extra);
  return lines.join('\n') + '\n';
}

async function renderVideo(p) {
  const compId = COMP[p.format];
  const url = await serve();
  const inputProps = {id: p.id};
  const composition = await selectComposition({serveUrl: url, id: compId, inputProps, ...common});
  const raw = join(OUT, 'raw', `${p.id}.mp4`);
  const final = join(OUT, `${p.id}.mp4`);
  mkdirSync(dirname(raw), {recursive: true});
  log(`${p.id}: ${compId}, ${composition.durationInFrames} frames`);
  await renderMedia({
    composition,
    serveUrl: url,
    inputProps,
    codec: 'h264',
    crf: 18,
    pixelFormat: 'yuv420p',
    imageFormat: 'jpeg',
    jpegQuality: 92,
    audioCodec: 'aac',
    audioBitrate: '192k',
    enforceAudioTrack: true,
    concurrency: CONCURRENCY,
    outputLocation: raw,
    overwrite: true,
    ...common,
  });
  if (p.sound === 'vo') {
    execFileSync('sh', [join(ROOT, 'scripts/master.sh'), raw, final], {stdio: 'inherit'});
  } else {
    // silent: the picture and a silent AAC track, faststart
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', raw, '-c', 'copy', '-movflags', '+faststart', final]);
    const len = seconds(final);
    execFileSync('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-y', '-i', final, '-i', join(ROOT, 'public/audio/music-bed.flac'),
      '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy',
      '-af', `atrim=0:${len.toFixed(3)},afade=t=in:d=0.25,afade=t=out:st=${(len - 1.5).toFixed(3)}:d=1.5,aresample=48000`,
      '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', join(OUT, `${p.id}-bed.mp4`),
    ]);
  }
  rmSync(raw, {force: true});
  const cover = join(OUT, `${p.id}-cover.png`);
  await still(compId, {...inputProps, cover: true}, Math.round((COVER[p.id] ?? 1.0) * FPS), cover);
  writeFileSync(join(OUT, `${p.id}-cover.txt`), coverText(p));
  log(`${p.id}: ${seconds(final).toFixed(2)} s -> ${final}`);
}

async function renderCarousel(p) {
  for (const s of p.slides) {
    const out = join(OUT, 'carousels', p.id, `${s.n}.png`);
    await still('Carousel', {id: p.id, n: s.n}, 0, out);
  }
  writeFileSync(join(OUT, 'carousels', p.id, 'cover.txt'), coverText(p));
  log(`${p.id}: ${p.slides.length} slides -> out/carousels/${p.id}/`);
}

/** Day N: the day's JSON plus Timothy's files from inbox/, as props (README, "Day N"). */
async function renderDay(id) {
  const p = posts.find((x) => x.id === id);
  if (!p || p.format !== 'day_n') throw new Error(`${id} is not a Day N post`);
  const nn = String(p.day).padStart(2, '0');
  const dayFile = join(LAUNCH, 'day-n', `day-${nn}.json`);
  if (!existsSync(dayFile)) throw new Error(`No ${dayFile}: write it from Timothy's recordings first (README, "Day N")`);
  const day = JSON.parse(readFileSync(dayFile, 'utf8'));
  const day1 = JSON.parse(readFileSync(join(LAUNCH, 'day-n', 'day-01.json'), 'utf8'));
  day.d1 = day.d1 ?? {seconds: day1.seconds, score: day1.score, fillers: day1.fillers, wpm: day1.wpm};
  // his files: inbox/day-NN/ -> public/inbox/day-NN/ (both ignored by git)
  const inbox = join(ROOT, 'inbox', `day-${nn}`);
  const pub = join(ROOT, 'public', 'inbox', `day-${nn}`);
  mkdirSync(pub, {recursive: true});
  for (const f of [day.files.screen, day.files.playback]) {
    const to = join(pub, f);
    if (!existsSync(to)) {
      try {
        linkSync(join(inbox, f), to);
      } catch {
        copyFileSync(join(inbox, f), to);
      }
    }
  }
  day.media = {...day.media, screen: `inbox/day-${nn}/${day.files.screen}`, playback: `inbox/day-${nn}/${day.files.playback}`};
  // the excerpt's wave, 90 peaks from the playback's sound
  const [from, to] = day.media.excerpt;
  const pcm = execFileSync('ffmpeg', ['-v', 'error', '-ss', String(day.media.take_offset + from), '-t', String(to - from), '-i', join(pub, day.files.playback), '-ac', '1', '-ar', '8000', '-f', 's16le', '-']);
  const n = pcm.length / 2;
  const peaks = [];
  for (let i = 0; i < 90; i++) {
    let m = 0;
    for (let j = Math.floor((i * n) / 90); j < Math.floor(((i + 1) * n) / 90); j++) m = Math.max(m, Math.abs(pcm.readInt16LE(j * 2)));
    peaks.push(m / 32768);
  }
  const top = Math.max(...peaks, 1e-6);
  day.wave = peaks.map((v) => Math.min(1, v / top));
  const inputProps = {id, day};
  const url = await serve();
  const composition = await selectComposition({serveUrl: url, id: 'DayN', inputProps, ...common});
  const raw = join(OUT, 'raw', `${id}.mp4`);
  mkdirSync(dirname(raw), {recursive: true});
  await renderMedia({composition, serveUrl: url, inputProps, codec: 'h264', crf: 18, pixelFormat: 'yuv420p', imageFormat: 'jpeg', jpegQuality: 92, audioCodec: 'aac', audioBitrate: '192k', enforceAudioTrack: true, concurrency: CONCURRENCY, outputLocation: raw, overwrite: true, ...common});
  execFileSync('sh', [join(ROOT, 'scripts/master.sh'), raw, join(OUT, `${id}.mp4`)], {stdio: 'inherit'});
  rmSync(raw, {force: true});
  await still('DayN', inputProps, 30, join(OUT, `${id}-cover.png`));
  writeFileSync(join(OUT, `${id}-cover.txt`), coverText(p, `Day ${day.n}, Timothy's own recordings and numbers (marketing/launch/day-n/day-${nn}.json).`));
  log(`${id}: ${seconds(join(OUT, `${id}.mp4`)).toFixed(2)} s`);
}

async function main() {
  const [mode, ...args] = process.argv.slice(2);
  mkdirSync(OUT, {recursive: true});
  if (mode === 'all') {
    for (const p of posts) {
      if (p.needs_timothy) continue;
      if (p.post_type === 'carousel') await renderCarousel(p);
      else await renderVideo(p);
    }
  } else if (mode === 'one') {
    for (const id of args) {
      const p = posts.find((x) => x.id === id);
      if (!p) throw new Error(`No post ${id}`);
      if (p.needs_timothy) throw new Error(`${id} is a Day N post: npm run render:day -- ${id}`);
      if (p.post_type === 'carousel') await renderCarousel(p);
      else await renderVideo(p);
    }
  } else if (mode === 'day') {
    for (const id of args) await renderDay(id);
  } else if (mode === 'stills') {
    const [id, ...times] = args;
    const p = posts.find((x) => x.id === id);
    const comp = id === 'sample-day' ? 'DayN' : COMP[p.format];
    const props = id === 'sample-day' ? undefined : {id};
    for (const t of times) await still(comp, props, Math.round(Number(t) * FPS), join(OUT, 'stills', `${id}-${t}.png`));
  } else if (mode === 'sheet') {
    // dev: eight stills across each post, one contact sheet per post (out/stills/<id>-sheet.jpg)
    for (const id of args) {
      const p = posts.find((x) => x.id === id);
      const comp = id === 'sample-day' ? 'DayN' : COMP[p.format];
      const props = id === 'sample-day' ? undefined : {id};
      const url = await serve();
      const c = await selectComposition({serveUrl: url, id: comp, inputProps: props, ...common});
      const files = [];
      for (const f of [0.03, 0.12, 0.25, 0.38, 0.5, 0.63, 0.76, 0.97]) {
        const frame = Math.round(f * (c.durationInFrames - 1));
        const out = join(OUT, 'stills', `${id}-f${frame}.png`);
        await still(comp, props, frame, out);
        files.push(out);
      }
      execFileSync('montage', [...files, '-tile', '8x1', '-geometry', '360x640+4+4', '-background', '#888', join(OUT, 'stills', `${id}-sheet.jpg`)]);
      files.forEach((f) => rmSync(f, {force: true}));
      log(`${id}: out/stills/${id}-sheet.jpg`);
    }
  } else {
    console.log('usage: node scripts/render.mjs all | one <id...> | day <id...> | stills <id> <seconds...>');
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
