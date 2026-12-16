# Ethos social video

A 9:16 video for TikTok, Reels and Shorts (1080x1920, 30 fps, about 27 s), built in [Remotion](https://www.remotion.dev) from the app's own screens, type, colours, icon and Demos. It takes the format of a reference app ad (one narrator, a white stage, floating cards, word-by-word captions, a held end card) and none of its assets.

Two cuts of one composition:

| Composition | Ends on | Length | Use |
|---|---|---|---|
| `EthosNow` | an ink pill reading speakethos.com, VO "Try it at speakethos.com." | 27.1 s | Now, anywhere |
| `EthosStore` | Apple's own Download on the App Store badge, VO "Get Ethos on the App Store." | 27.3 s | Only once 1.0.0 is live on the App Store, and only in Australia while the app is Australia-only |

## Preview

```bash
cd marketing/video
npm install
npx remotion browser ensure    # once: Remotion's own headless Chrome
npm run studio                 # opens Remotion Studio in the browser
```

Pick `EthosNow` or `EthosStore` on the left, scrub the timeline, play it with sound.

## Render

```bash
npm run render          # both cuts
npm run render:now      # out/ethos-now.mp4
npm run render:store    # out/ethos-store.mp4
```

Each render writes `out/raw-*.mp4`, then `scripts/master.sh` sets the mix to -14 LUFS integrated with true peaks at or under -1.5 dBTP (two-pass loudnorm, picture copied untouched) and prints the result. It needs ffmpeg on the path. About a minute a cut on four cores.

## Change something

Everything is timed from the voiceover's own word starts, so a change is usually one place.

- **A caption's cut or its accent word:** `LINES` in `src/timeline.ts`. Each line is a run of word indices; `accent` takes terracotta (the app's accent text, terracotta-700), `sage` is for the one earned word ("held").
- **When a picture arrives:** `beats()` in `src/timeline.ts`. Each beat is a word's start plus or minus a little ("picture first, words confirm").
- **A spoken line:** make a new take (the script and TTS spellings are in `public/media.json`), save it as FLAC in `public/audio/`, transcribe it with word timestamps (faster-whisper small.en) and write the words to `src/vo-words-now.json` or `-store.json` with the script's spelling. Then set the starts from the voice itself: `scripts/align.py` (a wav2vec2-base-960h forced alignment; needs torch and transformers) and `scripts/word-starts.py` (the energy onset after a pause, otherwise the median of Whisper, the aligner and the rise after the dip between words; a word that starts with s, f or th starts at its hiss, the 4 to 11 kHz onset). Whisper's own starts run up to 7 frames late at a phrase start. Then fix the indices in `LINES` and `beats()`. A cue that no longer holds the word it expects stops the render and names the word.
- **Look and motion:** `src/tokens.ts` (colours, radii and shadows from `app/globals.css`), `src/motion.ts` (the arrival, the scene change, the app's springs from `lib/spring.ts`), `src/EthosVideo.tsx` (the nine beats).
- **The mix:** `src/Sound.tsx` (bed level, ducking under the voice, the two sounds).

## What each beat shows, and where its claim comes from

Every app screen is a real capture (a production build on a made-up account, three weeks of practice from `scripts/look-fixtures.mjs`, never a tester's data); `public/app/manifest.json` lists each file and what is on it. Beat 1's icon is the app's own art and beat 2's clip is generated, as the table says. The day-1 take the screens measure is made up too (its words and timings are in the manifest's `story.day1`), and every number the app shows for it is the app's own read of it: the measuring `/api/analyze` runs (`lib/metrics.ts` `computeMetrics`, `lib/pause-quality.ts` `pauseReport`, `lib/index-score.ts` `tier1Scores` and `ethosIndex`) run on its words, with only the four judged dimensions taken as the fixtures give them. The numbers are that account's, so a small "Example numbers" line sits under the pictures and over the captions while numbers are on screen, as About captions its own sample. It stays out of the top 14% (`SAFE.top`), where TikTok and Reels draw their header and would cover it.

| Beat | Says | Shows | True because |
|---|---|---|---|
| 1 | Meet Ethos. | The icon | `public/icon-512.png` (STATE.md "Art", #310) |
| 2 | Talk for a minute, and it measures how you speak. | A person talking to a propped phone: the world outside the app, its own scene, with nothing of the app on it (the iPhone recorder is voice only, `lib/pose-client.ts` `videoOffered`) | Today says "About 60 seconds" (`lib/home.ts` `aboutSeconds`; STATE.md, Today); a daily take is capped at 90 s (`DAILY_MAX_SECONDS`), the "/ 1:30" on the recorder in beat 3 |
| 3 | Tap Start, then Record, and answer today's topic. | Today, Start tapped, the ready recorder, Record tapped, the take with Demos listening | `components/home/HomeHero.tsx` "Start"; STATE.md "The recording loop" and "His ears listen" (#534) |
| 4 | It counts your fillers, times your pauses, clocks your pace, | Stop, then the wait with its words in and the fillers underlined; the rows Fillers 7, first at 0:02, Pausing Strong 75 with "3 pauses between sentences.", Pace 145 words a minute. The take is 150 words in 1:02 with five ums, a like and a you know, and four held pauses: three between its four sentences, all landing, and one mid-sentence at 0:34, so Pausing is 75 by `pauseReport` and its line is that report's headline. The wait's check marks are cropped off the rows, since a check on a card reads as passed; Pausing's row is the sheet's on a 430 px phone, drawn 3% larger, so the three values end on one edge | `lib/wait.ts` `waitRows`, `fillerValue`; `lib/metrics.ts` `computeMetrics`, `detectPauses` (every gap timed, 0.8 s or more is a held pause, between sentences or mid-sentence); `lib/pause-quality.ts` `pauseReport` (its score and headline); `components/DimensionList.tsx` (Pausing's line); `lib/dimension-rows.ts` `BAND_WORD`; STATE.md "The wait after Stop" (#472) |
| 5 | and scores the recording out of 1000. | The glance's own landing: two stars (9 slips: 7 fillers and 2 restarts), 0 to 646, /1000 | `components/ui/EthosScore.tsx` `OUT_OF`; `lib/index-score.ts` `ethosIndex`; `lib/metrics.ts` `starsFor` |
| 6 | Then Demos, the red panda, picks one thing to fix, with the number to beat. | His line "“um” 5 times, first ▶0:02", the cue "Tomorrow: pause where “um” was.", the lowest row Filler control 15, a ring on the count and its time | `lib/glance.ts` `glanceLine`; `lib/carried-cue.ts` `chooseCue` (the weakest measurable thing, chosen by code); STATE.md "Feedback that sticks" (#477) |
| 7 | Tomorrow, he checks if it held. | The next day's warm-up on that cue, then his answer "“um” 2, down from 5." | `lib/cue-words.ts` `warmupLead`; `lib/carried-cue.ts` `answerLine` |
| 8 | Three scored recordings a day, free. | Three real score cards | `lib/metering.ts` `DAILY_GRANT = 3`; `lib/allowance-copy.ts` `CAPPED_REASON`; STATE.md "The free plan's scores" (#514) |
| 9 | Try it at speakethos.com. / Get Ethos on the App Store. | Icon, ETHOS as the splash sets it, the pill or Apple's badge | `capacitor.config.ts` `server.url`; `components/Splash.tsx`; docs/native/app-review.md (free, Australia only) |

Not said, on purpose: no price (web checkout is off, the app's price is the store's), no live analysis (the recorder's tips are timed), no outcome promised.

## Media

- `public/app/` real captures, re-encoded where the manifest says.
- `public/audio/` the voiceover (two takes, Eleven v4, voice Fraser) and the music bed (ElevenLabs Music v2), both generated for Ethos through Higgsfield, as lossless FLAC; `sfx/` two of the app's own synth sounds from `docs/sound-audition/`. Details and checks in `public/media.json`.
- `public/broll/` one generated clip (Kling 4.0, text only, no person's likeness asked for), conformed from 24 to 30 fps by motion interpolation so no frame repeats.
- `public/brand/` the icon, and Apple's badge, unaltered, for the store cut only.
- `public/fonts/` Lexend, the app's face, OFL.

Commit media in its final form only: FLAC for sound, the crop and encode the video uses. Replacing or deleting a file keeps the old blob in history, so every clone carries it until the history is rewritten and force-pushed, which is Timothy's call. Measured with `git rev-list --objects f69157a8..HEAD -- marketing/video/public | git cat-file --batch-check='%(objecttype) %(objectsize) %(rest)'`, counting every blob but the JSON: the first two commits (f8e03e9d, 64eb8de1) carry 23.31 MB of media for 11.59 MB live at 64eb8de1, among them 10.71 MB of WAV that 64eb8de1 replaced with FLAC; f6e89306 adds 1.34 MB of replacement media (b4-wait.mp4 975,850 B, b7-warmup.png 252,161 B, b4-row-pace.png 59,282 B, b4-row-fillers.png 55,913 B). All three are pushed. Round 3's commit adds 1.85 MB more (b4-wait.mp4 981,130 B, b5-score-core.png 438,870 B, b5-score-land.mp4 313,749 B, b4-row-pausing.png 111,337 B), after which the folder's history holds 26.50 MB of media for 11.50 MB live.

## Licence

Remotion's Free License covers an individual or a company of up to three people, ads included (`node_modules/remotion/LICENSE.md`). Past three people Ethos needs a Remotion company licence. Check Higgsfield's terms for paid use of the generated voice, music and clip before the video runs as a paid ad.

## Posting

Turn on the platform's AI-generated content label when posting either cut: the person in beat 2 is a realistic generated clip and the narrator a generated voice (TikTok's "AI-generated content" setting; Meta shows "AI info"). The footage is the world the app is used in, not a user of it.

The cover: TikTok and Reels take the first frame unless one is chosen, and frame 0 is the icon, already settled on the white stage (its arrival starts 0.2 s before the cut begins). To show the score instead, pick the frame at about 13.5 s (beat 5: two stars, 646 /1000, "out of 1000") as the cover.
