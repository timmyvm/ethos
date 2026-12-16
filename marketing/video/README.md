# Ethos social video

A 9:16 video for TikTok, Reels and Shorts (1080x1920, 30 fps, about 27 s), built in [Remotion](https://www.remotion.dev) from the app's own screens, type, colours, icon and Demos. It takes the format of a reference app ad (one narrator, a white stage, floating cards, word-by-word captions, a held end card) and none of its assets.

Two cuts of one composition:

| Composition | Ends on | Length | Use |
|---|---|---|---|
| `EthosNow` | an ink pill reading speakethos.com, VO "Try it at speakethos.com." | 27.1 s | Now, anywhere |
| `EthosStore` | Apple's own Download on the App Store badge, VO "Get Ethos on the App Store." | 26.6 s | Only once 1.0.0 is live on the App Store, and only in Australia while the app is Australia-only |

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
- **A spoken line:** make a new take (the script and TTS spellings are in `public/media.json`), transcribe it with word timestamps (faster-whisper small.en), write the words to `src/vo-words-now.json` or `-store.json` with the script's spelling and Whisper's times, replace the wav in `public/audio/`, then fix the indices in `LINES` and `beats()`. A cue that no longer holds the word it expects stops the render and names the word.
- **Look and motion:** `src/tokens.ts` (colours, radii and shadows from `app/globals.css`), `src/motion.ts` (the arrival, the scene change, the app's springs from `lib/spring.ts`), `src/EthosVideo.tsx` (the nine beats).
- **The mix:** `src/Sound.tsx` (bed level, ducking under the voice, the two sounds).

## What each beat shows, and where its claim comes from

Every picture is a real capture of the app (a production build on a made-up account, three weeks of practice from `scripts/look-fixtures.mjs`, never a tester's data); `public/app/manifest.json` lists each file and what is on it. The numbers are that account's, so a small "Example numbers" line sits over the band while numbers are on screen, as About captions its own sample.

| Beat | Says | Shows | True because |
|---|---|---|---|
| 1 | Meet Ethos. | The icon, tapped | `public/icon-512.png` (STATE.md "Art", #310) |
| 2 | Talk for a minute, and it measures how you speak. | A person talking to a propped phone; the recorder's clock ticking toward its 1:30 cap | Today says "About 60 seconds" (`lib/home.ts` `aboutSeconds`; STATE.md, Today); a daily take is capped at 90 s (`DAILY_MAX_SECONDS`) |
| 3 | Tap Start, then Record, and answer today's topic. | Today, Start tapped, the ready recorder, Record tapped, the take with Demos listening | `components/home/HomeHero.tsx` "Start"; STATE.md "The recording loop" and "His ears listen" (#534) |
| 4 | It counts your fillers, times your pauses, clocks your pace, | Stop, the wait with fillers underlined; the rows Fillers 7, first at 0:02, Pausing Strong 72, Pace 145 words a minute | `lib/wait.ts` `waitRows`, `fillerValue`; `lib/dimension-rows.ts` `BAND_WORD`; STATE.md "The wait after Stop" (#472) |
| 5 | and scores the recording out of 1000. | The glance's own landing: stars, 0 to 625, /1000 | `components/ui/EthosScore.tsx` `OUT_OF`; `lib/index-score.ts` `ethosIndex` |
| 6 | Then Demos, the red panda, picks one thing to fix, with the number to beat. | His line "“um” 5 times, first ▶0:02", the cue "Tomorrow: pause where “um” was.", the lowest row Filler control 15, a ring on the count and its time | `lib/glance.ts` `glanceLine`; `lib/carried-cue.ts` `chooseCue` (the weakest measurable thing, chosen by code); STATE.md "Feedback that sticks" (#477) |
| 7 | Tomorrow, he checks if it held. | The next day's warm-up on that cue, then his answer "“um” 2, down from 5." | `lib/cue-words.ts` `warmupLead`; `lib/carried-cue.ts` `answerLine` |
| 8 | Three scored recordings a day, free. | Three real score cards | `lib/metering.ts` `DAILY_GRANT = 3`; `lib/allowance-copy.ts` `CAPPED_REASON`; STATE.md "The free plan's scores" (#514) |
| 9 | Try it at speakethos.com. / Get Ethos on the App Store. | Icon, ETHOS as the splash sets it, the pill or Apple's badge | `capacitor.config.ts` `server.url`; `components/Splash.tsx`; docs/native/app-review.md (free, Australia only) |

Not said, on purpose: no price (web checkout is off, the app's price is the store's), no live analysis (the recorder's tips are timed), no outcome promised.

## Media

- `public/app/` real captures, re-encoded where the manifest says.
- `public/audio/` the voiceover (two takes, Eleven v4, voice Fraser) and the music bed (ElevenLabs Music v2), both generated for Ethos through Higgsfield; `sfx/` two of the app's own synth sounds from `docs/sound-audition/`. Details and checks in `public/media.json`.
- `public/broll/` one generated clip (Kling 4.0, text only, no person's likeness asked for).
- `public/brand/` the icon, and Apple's badge, unaltered, for the store cut only.
- `public/fonts/` Lexend, the app's face, OFL.

## Licence

Remotion's Free License covers an individual or a company of up to three people, ads included (`node_modules/remotion/LICENSE.md`). Past three people Ethos needs a Remotion company licence. Check Higgsfield's terms for paid use of the generated voice, music and clip before the video runs as a paid ad.
