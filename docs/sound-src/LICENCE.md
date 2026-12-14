# Ethos's recorded sound: where it came from

Every sound Ethos plays is synthesised in code (`lib/sound-recipes.ts`,
played by `lib/sound.ts`) except one layer, `air`, which this folder
makes and licenses.

## air

- **What it is.** Half a second of high glass: three pings on E7, B7 and
  F#8 inside the first 95 ms, each with the glass voice's partials (1,
  2.76, 5.4), over a 6 to 12 kHz hiss 10 dB under them, with a small dry
  room of its own. Peak -6 dBFS. It lays under the huge tier only (the
  boss beaten, mastered, the streak at 50, 100, 200 and a year).
- **How it is made.** `air.py`, run whole, with nothing before it:
  `python3 -I air.py <dir>` writes `<dir>/air.wav`, byte for byte this
  folder's `air.wav` (sha256 `276e3c0d...`, numpy and scipy, seed 571).
  The shipped file is that WAV encoded once:
  `ffmpeg -i air.wav -ac 1 -ar 44100 -c:a libmp3lame -b:a 96k air.mp3`
  (sha256 `7802d307...` with Lavf 60.16), served at
  `public/sound/air.<first 8 hex of its sha256>.mp3`, so a re-cut is a
  new path.
- **What went into it.** Sine partials, Gaussian noise from its own
  random stream, filters and envelopes. No sample, no recording, no
  library file, and no reference audio was listened to, measured against
  or tuned to in writing it.
- **Licence.** Original to Ethos. Ethos owns it outright and may use,
  change and ship it anywhere, the apps included. No third-party rights.

## What does not ship

`catalog.csv` lists everything the design wave considered, with why.

- **Six AI generations** (Higgsfield's text-to-audio, kind `ai-generated`):
  the tool states no licence or ownership terms, and its terms were not
  checked. They are marked DO NOT SHIP, are not in this repo, and must
  not be used until a licence is in writing.
- **The Epidemic Sound rows** (kind `library-reference`): previews were
  streamed into memory and measured, and nothing was downloaded or kept.
  Epidemic's download licence covers one track in one video, not an app
  that plays a sound in every session. Each row keeps only its ID, title
  and the note made at the time. They need an app licence before any
  use, and nothing in Ethos may imitate or be re-measured against them.
  Do not fetch previews again without reading Epidemic's and Higgsfield's
  terms first.
- **The original synth candidates** (kind `original-synth`) are Ethos's
  own, but none ships as a file: `ding` was ported as a recipe, and
  `air` above replaces the sparkle candidate.
