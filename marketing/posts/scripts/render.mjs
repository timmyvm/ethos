#!/usr/bin/env node
/**
 * Renders the posts in marketing/launch/posts.json.
 *
 *   npm run render:all                  every post with needs_timothy false, and the carousels
 *   npm run render:one -- d07           one post (a video or a carousel)
 *   npm run render:day -- d08           a Day N post from marketing/launch/day-n/day-08.json (README, "Day N")
 *   node scripts/render.mjs stills d07 0.2 5 12     stills at those seconds, to out/stills/
 *   node scripts/render.mjs safe d07                a still a second with the safe zones drawn on, out/stills/d07-safe.jpg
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
const COMP = {walkthrough: 'Walkthrough', one_number: 'OneNumber', pov: 'Pov', answer_this: 'AnswerThis', demos_moment: 'DemosMoment', day_n: 'DayN', tip: 'Tip', tier: 'TierList'};
const FPS = 30;
const CONCURRENCY = Number(process.env.RENDER_CONCURRENCY ?? 3);
/** Cover frames, in seconds, where the first beat is fully in (default 1.0). */
const COVER = {d04: 1.2, d11: 1.6, d15: 2.2, d21: 1.6, h01: 1.8, h02: 0};
/** dB added after loudnorm (scripts/master.sh's third argument): h02's peaks held its linear gain to -14.6 LUFS at -2.1
 * dBTP, 0.5 dB under the posts before it (hook review 2), so it gets the 0.5 dB back. */
const MASTER_GAIN = {h02: 0.5};

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

let serveUrl = null;
async function serve() {
  if (!serveUrl) {
    log('bundling');
    serveUrl = await bundle({entryPoint: join(ROOT, 'src/index.ts'), publicDir: join(ROOT, 'public')});
  }
  return serveUrl;
}

// Remotion's static server takes this port, inside this workflow's range for the posts (review 1, L1).
const common = {chromeMode: 'headless-shell', logLevel: 'error', port: Number(process.env.RENDER_PORT ?? 4476)};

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
  const both = p.platforms === 'both';
  const tags = (list) => (list ?? []).join(' ');
  const lines = [
    `${p.id}${p.day ? `, day ${p.day}` : ''}: ${p.format.replace('_', ' ')} (${both ? 'TikTok and Instagram' : p.platforms === 'tiktok' ? 'TikTok only' : 'Instagram only'})`,
    '',
    p.post_type === 'carousel'
      ? `Cover: slide 1. Cover text, if asked: ${p.cover_text}`
      : `Cover: upload ${p.id}-cover.png where the app lets you; otherwise pick the frame at about ${COVER[p.id] ?? 1} s. Cover text, if asked: ${p.cover_text}`,
    `TikTok caption: ${p.caption}`,
    `TikTok hashtags: ${tags(p.hashtags)}`,
  ];
  if (p.caption_ig) lines.push(`Instagram caption: ${p.caption_ig}`, `Instagram hashtags: ${tags(p.hashtags_ig ?? p.hashtags)}`);
  else lines.push('Instagram: not posted there');
  // posts.json ai_label_rule (review 1, L13): on wherever the sound holds AI audio, the voice or the bed
  if (p.sound === 'vo' && p.tiktok_cut?.card_line) {
    // one take for both apps (h02): the TikTok file's end card prints card_line where the Instagram file prints "Link in bio"
    lines.push(
      "AI label: on, on both apps (the voice and the bed are generated: TikTok's AI-generated content setting, Instagram's AI info)",
      `Sound: the voiceover and Ethos's own bed, mastered, the same in both files. TikTok: post ${p.tiktok_cut.file} (its end card reads "${p.tiktok_cut.card_line}"; the voice never says "Link in bio"). Instagram: post ${p.id}.mp4 (its end card reads "Link in bio").`,
    );
  } else if (p.sound === 'vo' && p.tiktok_cut) {
    // a post with a TikTok cut (h01): its voice ends before "Link in bio", which TikTok cannot honour yet (playbook.md section 1)
    lines.push(
      "AI label: on, on both apps (the voice and the bed are generated: TikTok's AI-generated content setting, Instagram's AI info)",
      `Sound: the voiceover and Ethos's own bed, mastered, in both files. TikTok: post ${p.tiktok_cut.file} (the voice ends at "${p.tiktok_cut.vo_ends_after}", no "Link in bio"). Instagram: post ${p.id}.mp4.`,
    );
  } else if (p.sound === 'vo') {
    lines.push(
      "AI label: on (the voice and the bed are generated: TikTok's AI-generated content setting, Instagram's AI info)",
      `Sound: the voiceover and Ethos's own bed, mastered. Post ${p.id}.mp4 as is.`,
    );
  } else if (p.sound === 'bed') {
    // posts.json audio.policy: original audio only, so the file to post is the one with Ethos's own bed (review 1, M10)
    lines.push(
      "AI label: on (the bed is AI-made music: TikTok's AI-generated content setting)",
      `Sound: post ${p.id}-bed.mp4, the video with Ethos's own bed (original sound, AI-made music). Add no other sound: the plan's audio policy is original audio only (posts.json audio.policy).`,
      `  ${p.id}.mp4 is the same picture with a silent track, kept only for posts.json audio.bed.swap.`,
    );
  } else if (p.sound === 'photo_bed') {
    lines.push(
      'AI label: Instagram off (no sound); TikTok photo post on (the bed is AI-made music).',
      "Sound: Instagram, none. TikTok photo post: d03's original sound from Favourites, low (posts.json audio.bed.carousels).",
    );
  } else {
    lines.push('AI label: off (your own voice).', 'Sound: your own take, as rendered.');
  }
  if (p.pinned_reply) lines.push('', `Pinned reply (both apps): ${p.pinned_reply}`);
  if (p.note) lines.push('', `Note: ${p.note}`);
  if (extra) lines.push('', extra);
  return lines.join('\n') + '\n';
}

/**
 * A bed post's file to post (posts.json audio.policy): the silent render with
 * Ethos's own bed under it, faded out before any chord that would start in
 * the last 1.5 s, lifted through a limiter and mastered as the voiced posts
 * are, so it lands at about -14.8 LUFS instead of the bed's own -20.5
 * (review 1, L5).
 */
function makeBed(p, final) {
  mkdirSync(join(OUT, 'raw'), {recursive: true});
  const len = seconds(final);
  const bedRaw = join(OUT, 'raw', `${p.id}-bed.mp4`);
  // fade out before a chord that would start in the last 1.5 s and be cut (src/bed-onsets.json)
  const onsets = JSON.parse(readFileSync(join(ROOT, 'src/bed-onsets.json'), 'utf8')).onsets;
  const last = onsets.filter((o) => o > len - 1.5 && o < len).pop();
  const fadeEnd = last !== undefined ? last - 0.05 : len;
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-i', final, '-i', join(ROOT, 'public/audio/music-bed.flac'),
    '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy',
    '-af', `atrim=0:${len.toFixed(3)},afade=t=in:d=0.25,afade=t=out:st=${(fadeEnd - 1.5).toFixed(3)}:d=1.5,volume=5dB,alimiter=limit=0.6:attack=5:release=80:level=false,aresample=48000`,
    '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', bedRaw,
  ]);
  execFileSync('sh', [join(ROOT, 'scripts/master.sh'), bedRaw, join(OUT, `${p.id}-bed.mp4`)], {stdio: 'inherit'});
  rmSync(bedRaw, {force: true});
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
    execFileSync('sh', [join(ROOT, 'scripts/master.sh'), raw, final, String(MASTER_GAIN[p.id] ?? 0)], {stdio: 'inherit'});
  } else {
    // silent: the picture and a silent AAC track, faststart
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', raw, '-c', 'copy', '-movflags', '+faststart', final]);
    makeBed(p, final);
  }
  rmSync(raw, {force: true});
  if (p.tiktok_cut) {
    // the TikTok file: the same post, the take ending in the silence after tiktok_cut.vo_ends_after, or (h02) the same
    // take with the end card's last line set to tiktok_cut.card_line (posts.json)
    const cutProps = {id: p.id, cut: 'tiktok'};
    const cutComp = await selectComposition({serveUrl: url, id: compId, inputProps: cutProps, ...common});
    const cutRaw = join(OUT, 'raw', `${p.id}-tiktok.mp4`);
    log(`${p.id}: TikTok cut, ${cutComp.durationInFrames} frames`);
    await renderMedia({
      composition: cutComp,
      serveUrl: url,
      inputProps: cutProps,
      codec: 'h264',
      crf: 18,
      pixelFormat: 'yuv420p',
      imageFormat: 'jpeg',
      jpegQuality: 92,
      audioCodec: 'aac',
      audioBitrate: '192k',
      enforceAudioTrack: true,
      concurrency: CONCURRENCY,
      outputLocation: cutRaw,
      overwrite: true,
      ...common,
    });
    execFileSync('sh', [join(ROOT, 'scripts/master.sh'), cutRaw, join(OUT, p.tiktok_cut.file), String(MASTER_GAIN[p.id] ?? 0)], {stdio: 'inherit'});
    rmSync(cutRaw, {force: true});
  }
  rmSync(join(OUT, 'raw'), {recursive: true, force: true});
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
  rmSync(join(OUT, 'raw'), {recursive: true, force: true});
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
  } else if (mode === 'bed') {
    // rebuild <id>-bed.mp4 from an existing out/<id>.mp4
    for (const id of args) makeBed(posts.find((x) => x.id === id), join(OUT, `${id}.mp4`));
    rmSync(join(OUT, 'raw'), {recursive: true, force: true});
  } else if (mode === 'covers') {
    // every video's cover still and the grid a profile shows (review 1, M9): out/stills/covers-grid.jpg
    const files = [];
    for (const p of posts) {
      if (p.needs_timothy || p.post_type !== 'video') continue;
      const out = join(OUT, 'stills', `${p.id}-cover.png`);
      await still(COMP[p.format], {id: p.id, cover: true}, Math.round((COVER[p.id] ?? 1.0) * FPS), out);
      files.push(out);
    }
    execFileSync('montage', [...files, '-tile', '10x2', '-geometry', '216x384+4+4', '-background', '#888', join(OUT, 'stills', 'covers-grid.jpg')]);
    log('out/stills/covers-grid.jpg');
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
  } else if (mode === 'safe') {
    // look loop (review 2, H1): a still every second and the last frame, each with the safe zones drawn on it,
    // TikTok's right rail red (x 900 on, from y 840), the bottom caption block blue (from y 1248), the payoff
    // band's edges green (y 884, y 1248, x 880). One strip per post: out/stills/<id>-safe.jpg
    for (const id of args) {
      const p = posts.find((x) => x.id === id);
      const comp = id === 'sample-day' ? 'DayN' : COMP[p.format];
      const props = id === 'sample-day' ? undefined : {id};
      const url = await serve();
      const c = await selectComposition({serveUrl: url, id: comp, inputProps: props, ...common});
      const frames = [];
      for (let f = 0; f < c.durationInFrames - 1; f += FPS) frames.push(f);
      frames.push(c.durationInFrames - 1);
      const files = [];
      for (const frame of frames) {
        const raw = join(OUT, 'stills', `${id}-s${frame}.png`);
        await still(comp, props, frame, raw);
        execFileSync('convert', [
          raw,
          '-fill', 'rgba(255,0,0,0.22)', '-draw', 'rectangle 900,840 1080,1920',
          '-fill', 'rgba(0,80,255,0.16)', '-draw', 'rectangle 0,1248 1080,1920',
          '-stroke', 'rgba(0,170,0,0.9)', '-strokewidth', '3', '-fill', 'none',
          '-draw', 'line 0,884 1080,884', '-draw', 'line 0,1248 1080,1248', '-draw', 'line 880,840 880,1248',
          '-stroke', 'none', '-fill', 'rgba(0,0,0,0.75)', '-pointsize', '44', '-draw', `text 24,1900 '${(frame / FPS).toFixed(1)} s'`,
          raw,
        ]);
        files.push(raw);
      }
      execFileSync('montage', [...files, '-tile', `${Math.min(files.length, 12)}x`, '-geometry', '270x480+3+3', '-background', '#888', join(OUT, 'stills', `${id}-safe.jpg`)]);
      files.forEach((f) => rmSync(f, {force: true}));
      log(`${id}: out/stills/${id}-safe.jpg`);
    }
  } else {
    console.log('usage: node scripts/render.mjs all | one <id...> | day <id...> | stills <id> <seconds...> | sheet <id...> | safe <id...> | covers');
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
