# Ethos launch posts

The faceless launch kit's posts, rendered: every post in `marketing/launch/posts.json` with `needs_timothy` false, as a 1080x1920 video (30 fps, H.264, AAC) or as 1080x1350 carousel slides, built in [Remotion](https://www.remotion.dev) from the app's own screens, type, colours and Demos art. `marketing/launch/plan.md` is the calendar in words and `marketing/launch/playbook.md` says how to post. Every call to action is speakethos.com: Ethos is not on the App Store yet.

## Render

```bash
cd marketing/posts
npm run render:all            # every video and carousel Timothy is not needed for
npm run render:one -- d07     # one post (a video or a carousel)
npm run render:day -- d08     # a Day N post, once its JSON is written (see "Day N")
npm run studio                # Remotion Studio: pick a format, set {"id": "d07"}
npm run typecheck
```

`node_modules` is not committed. In this repository it is a copy of `marketing/video`'s (the same Remotion 4.0.550); elsewhere, `npm install` once. Remotion's own headless Chrome is in `node_modules/.remotion`.

What comes out, in `out/` (never committed):

| File | What |
|---|---|
| `<id>.mp4` | the post. A voiced post is mastered by `scripts/master.sh` to -14 LUFS with true peaks at or under -1.5 dBTP, as the ad is |
| `<id>-cover.png` | the cover still (the first beat settled, no captions) |
| `<id>-cover.txt` | what to type: cover text, both captions, hashtags, the AI label, the sound |
| `<id>-bed.mp4` | bed posts only, and the file to post: the picture with Ethos's own bed, mastered |
| `carousels/<id>/<n>.png` | carousel slides, 1080x1350, and `cover.txt` |

A video takes about 30 to 45 s to render on four cores.

## How a post is built

One composition per format, each driven by props: `Walkthrough`, `OneNumber`, `Pov`, `AnswerThis`, `DemosMoment` take `{id}`, `DayN` takes Timothy's day (below), `Carousel` takes `{id, n}`. All of them read the post from `marketing/launch/posts.json`: the hook, every line of stage type, the voiceover's words, the cover text, the captions. Nothing a viewer reads is typed in this folder.

- `src/direction.ts` turns each beat's `clip` and `draw` notes into numbers: which frames of a clip, which part of a picture, where a ring lands, which drawing. Change how a beat looks here.
- `src/timeline.ts` times a voiced post from its take: each beat starts 0.18 s before its first word (picture first, words confirm), the hook is on screen from frame 0 and the voice starts 0.25 s in, the last beat holds 1.9 s after the last word. A beat with no voice inside a voiced post (d14's cut-ins) holds its planned length and the take is cut in the silence around it. A silent post keeps the planned times.
- `src/Post.tsx` is the stage every video shares (posts review 1, H1): the type big in the middle third, the app's screens at full width under it, an element that stands in two beats in a row moving rather than leaving, the "Example numbers" line, the captions, the sound. Each format stands on its own ground in the app's tones (`src/tokens.ts` `THEMES`): the walkthrough and Day N on the app's white, one number on the dark theme's ground, POV on the sky wash, Answer this on the sun wash, Demos's moments on the mint wash.
- `src/Captions.tsx` burns the voiceover in word by word on the take's own word starts, in the ad's grammar (each word arrives on its onset on a soft spring); a number takes the accent. Once the hook has been read (by 3 s, or the second beat) the captions stand in its place as the post's big type, two lines at most, broken at phrase edges: never inside a name the app prints ("Every number", "Work on this"), never straight after a small word.
- `src/draws.tsx` holds the stage drawings (d02's pace zone, d07's Filler control line, d21's two halves, answer_this's 1:00 ring, d15's seven recordings, d26's trait chips), in the app's ink, accent and trait tones only, on the dark ground in the dark theme's.
- `src/tokens.ts`, `src/fonts.ts`, `src/motion.ts`, `src/metrics.ts` are copies of the ad's (`marketing/video/src`, round 3, 856e45b8), not imports, so this project never moves when the ad does; `tokens.ts` adds the layout and the format grounds.

### Safe zones and the layout

From `launch/research.md` section 4, the stricter of TikTok's template and Meta's Reels margins (`posts.json` `safe`), and posts review 1 (H1): only type needs the safe box; pictures may use the bottom band.

- **Type** (hooks, stage lines, captions) stands in the text box, x 120 to 960, y 270 to 840, bottom-anchored at y 800, so it sits in the middle third. The hook is 100 px (90 px when it runs to four lines); a silent post's later lines 86 px; a voiced post's captions 78 px. On a voiced post a beat's own line, where one is kept, stands as a 56 px note above the captions, ending at y 600.
- **Lines of type in the picture band** keep to the lower box, x 120 to 780: the pill is 46 px, about 460 wide, centred.
- **Pictures** stand between y 884 and 1880, top-aligned when they fill the band and centred in y 884 to 1500 when they do not. An app screen is 920 wide (x 80 to 1000) and never under 900; a stage drawing is 840 wide. Their numbers sit high in the band, clear of the platforms' own caption block.
- **Frame 0 moves.** Every video opens on the app moment in motion: the words landing on the wait, the count rolling to 646, the flame lighting, the clock ticking, the bubble popping in, the drawing drawing itself; a still in a first beat rises and drifts in from frame 0.
- **The cover** is its own still (`<id>-cover.png`): the post's `cover_text` as a 100 px hook over the first beat's picture, settled. Answer this puts the prompt in the type and the full 1:00 clock under it.

### "Example numbers"

Every beat that shows a capture of the app carries "Example numbers", from its first frame, at y 826 between the type and the picture: the captures come from a made-up account (`scripts/look-fixtures.mjs`), never a tester's or Timothy's data. A stage drawing that works an example carries its own "Example" (d02 wherever 145 stands, d15). Day N beats are Timothy's own numbers and carry neither.

## Voice

Higgsfield `elevenlabs_v4`, voice preset Fraser (`6705e465-7b52-5915-a1d8-b1222885e01d`), the ad's voice. The text sent is `vo_tts` from posts.json (numbers spelt for speech, "speak ethos dot com", Demos respelt "Deemos" as the ad does); the captions are `vo_full`. The takes are in `public/audio/vo/<id>.m4a` (AAC 160k, from the service's 128k MP3; FLAC of a decoded MP3 is five times the size for nothing). Generated 16 Dec 2026, 18.17 credits for all 13 (`launch` scratch spend log).

Word times: `npm run words` (or `FW_PYTHON=/path/to/faster-whisper/venv/bin/python npm run words d07`) transcribes each take with faster-whisper small.en, aligns it to the caption words through their spoken forms (Whisper's " speakethos" and ".com." are "speak ethos" and "dot com", so the address lands on "speak", review 1, M1), moves a word that follows a pause back to its energy onset, moves a word whose start Whisper put ahead of a pause on to the onset after it (review 1, L4), and writes `src/vo/<id>.json`. A new take for a post: save it as `public/audio/vo/<id>.m4a`, run the script for that id, render.

The bed under the voice is the ad's (`public/audio/music-bed.flac`, ElevenLabs Music v2 through Higgsfield), ducked under each word as `marketing/video/src/Sound.tsx` ducks it, and faded out before any chord that would start in the post's last second (`src/bed-onsets.json`). Every voiced post gets the platform's AI label (posts.json `ai_label`; `cover.txt` says so).

## Silent posts

d03, d05, d09, d13, d17, d22 and d27 (`sound: "bed"`) are posted as `<id>-bed.mp4`: the picture with Ethos's own bed from frame 0, lifted through a limiter and mastered to about -14.5 LUFS, near the voiced posts, faded out over the last 1.5 s and before any chord that would start in them. The plan's audio policy is original audio only (posts.json `audio.policy`), and the bed is AI-made music, so these posts go up with the AI label on, the same call as the voice (posts.json `ai_label_rule`, review 1, L13). `<id>.mp4` is the same picture with a silent track, kept only for `audio.bed.swap`. `cover.txt` says all of this. Posting d03 makes its sound the "original sound" the carousels' TikTok photo posts reuse (posts.json `audio.bed.carousels`).

## Carousels

d10, d18, d25 and d29: seven 1080x1350 slides each, Instagram's 4:5, and the same files as a TikTok photo post. The type is the slide's own; the marks are the app's: a filler underlined in Fillers' tone, a vague word waved in Variety's (`components/InteractiveTranscript.tsx`), drawn whole under the descenders (review 1, M4), a trait's name after its tone's square. The icon (Demos's head) is the brand mark on the end slide only.

## Captures

`public/app/` holds the ad's captures (copied from `marketing/video/public/app` at its round 3, 856e45b8): the row cards, the warm-up and day 2's answer, and `b3-walk.mp4` (2x), whose recorder stands in d01, d04 and d09. `public/app/r3/` holds the ad's round 3 screens of the same take at 3x, cut by the launch scratch's `rv1fix/assets.sh` from the ad's capture folder (150 words in 62 s, 7 fillers, Pace 145, Filler control 15, Pausing 75, Ethos 646, 16 under the fixtures' line):

| File | Shows |
|---|---|
| `r3/wait.mp4` | the wait from just before the words land: the transcript with fillers underlined, then the rows (Transcribed 150 words, Fillers 7, first at 0:02, Pace 145). Held at frame 128, before Saving lights |
| `r3/glance-land.mp4` | the glance landing: stars stamping, the count to 646, "16 under your line", Demos's bubble; held at frame 101 |
| `r3/glance-idle.mp4` | the glance at rest, Demos breathing under his bubble |
| `r3/today.jpg` | Today's card: the topic and Start |
| `r3/every-number.jpg`, `r3/your-scores.jpg` | Every number: Demos's read quoting the take, Hear it back's chips (um 0:02 ... um 0:51); Your scores' judged rows |
| `r3/row-pace-score.png` | Pace, Strong, 90 |

`public/app/cap/` holds the screens the ad never shot, captured for these posts the ad's way: a fixture build of this branch (`NEXT_DIST_DIR=.next-posts`, port 4475), the look fixtures with the ad's variants (display name Alex, no worn pose, takes of about a minute), a 390x844 phone at 3x in light, an iPhone Safari agent, Chromium's fake mic fed the ad's locally made speech, every API answered in the page. The scripts are the launch scratch's `posts-cap/cap.mjs` and `rv1fix/cap2.mjs` (review 1 recaptures, 16 Dec 2026).

| File | Post | Shows | How |
|---|---|---|---|
| `qa-cut.mp4`, `qa-lines.mp4`, `qa-top.jpg`, `qa-after.jpg` | d14 | Q&A on "Would you rather be respected or liked?": listening at 0:10, "Says who?" popping in, then the three cut-ins "So what?", "Says who?", "Give me an example." a second each, full width and above Stop | `/rep?game=qa&q=qa2`, `Math.random` held at 0.3, 0.05 and 0.45 (`lib/games.ts` cutInLines, 5 lines) |
| `sheet-words.jpg`, `sheet-scores.jpg`, `sheet-hear.jpg` | d19 | Every number: the transcript with fillers underlined, vague words waved and words said three times dotted; Your scores with their band words; Hear it back | the ad's round 1 sheet shots (its `day1-take.mjs` take, 124 words, Pausing 72: the one take whose transcript carries all three marks) |
| `hostile-claim.jpg`, `hostile-question.jpg`, `hostile-verdict.jpg` | d23 | Hostile on "Remote work makes teams worse": the door with Demos, the claim with 60s, 45s, 45s; his first question with "AI-generated question"; the verdict rows. Full screens, cropped in `direction.ts` with room round every edge | `/hostile` on a day whose claim of the day is remote work (`lib/hostile.ts` claimOfTheDay), the questions and verdict the camera's stand-ins (`scripts/look-hostile.mjs`) |
| `lesson.jpg`, `lessons-list.jpg` | d26 | The closed mouth's page and its three practices; the Lessons tab, all five trait groups | `/lessons/closed-mouth`, `/lessons` (the tab bar hidden for the tall shot) |
| `streak.mp4` | d27 | The streak moment rolling 6 to 7 on a Sunday, so the week strip lights all seven: the flame lighting, "7 days running", "A whole week of talking on purpose.", "+1 streak freeze" | a scratch copy of `scripts/look-streak.mjs`'s roll scene, `LOOK_TODAY=2026-11-22`, six spoken days before today, every frame sought on the moment's own clock |
| `runback.jpg` | d11, d17 | The one-star take's glance: 610, "1 slip away", 52 under the line, Demos's bubble, the Run it back button | the fixtures' `LOOK_ONE_STAR` variant through Today, Start, Record and Stop |
| `boss-read.mp4`, `boss-read-full.jpg`, `boss-speak.jpg`, `boss-rule.jpg` | d30 | The Weekly boss on the Jevons paradox: the reading clock 1:29 to 1:22, a second a step; the notes; the recording screen; its rule opened, "Wrong claims stated as fact cost more than saying you're unsure." | `/boss` with the page clock at Monday 25 January 2027, 10:00 Melbourne (boss week 55) |

## Day N

The Day N posts (d08, d12, d16, d20, d24, d28) are Timothy's own recordings and numbers, so they wait for him. How Claude renders one from what he sends:

1. **What he sends** (posts.json `timothy`): two iPhone screen recordings of that day's first recording on the series account, the take (Start to Demos's line and the Tomorrow cue) and Every number's Hear it back playing (so the take's sound is in the file), and one line, "Day 8 post". Save them as `inbox/day-08/screen.mp4` and `inbox/day-08/playback.mp4` (`inbox/` is never committed; it holds his voice).
2. **Read the numbers off the recordings**, never from memory: extract frames with ffmpeg at the wait rows, the result and the bubble, view them, and read `topic`, `seconds` (the Recorded clock on the wait), `words`, `fillers`, `first_filler`, `wpm`, `score`, `demos_line`, `cue`, and for d28 `log_delta` and `recordings`. Day 1's own file, `marketing/launch/day-n/day-01.json`, is written the same way from his first post's recordings and holds `seconds`, `score`, `fillers`, `wpm`; every Day N compares with it. Fillers a minute is never typed: the template computes fillers / (seconds / 60) to one place, the app's own Since day one formula.
3. **Place the shots**: `media.size` from ffprobe; for each of `record`, `wait`, `rows`, `score`, `bubble` (and `log` for d28 on the series account) the second in `screen.mp4` to start from and a crop in its pixels, chosen by viewing the frames: the recorder cropped to the topic card and clock above Demos, the wait to the transcript and rows below the Recorded panel, the result to the score card, the bubble to its text above Demos (posts.json beat notes). Crop out anything with an email, a notification, another person's name, a price, the paywall, the Tester mark or anything only Premium shows.
4. **The sound**: `media.take_offset`, the second in `playback.mp4` where the take's 0:00 plays (its first sound after the tap); `media.excerpt`, one whole sentence of about 7.5 s in take seconds, read off a faster-whisper transcript of `playback.mp4`; `take_words`, that transcript's words with their times (take seconds), which the template captions while his voice leads. The wave is drawn from the excerpt by the render script.
5. **Type**: the recorder card names the topic and the rows card and the bubble say their own lines, so those beats set none of them again (review 1, M12); the hook, the score against Day 1 and the end line are the type.
6. **Write** `marketing/launch/day-n/day-08.json` in the shape of `day-n.example.json`, show Timothy the list of numbers, and render only once he confirms: `npm run render:day -- d08`. The post's day count is `n` (his real one if it is not 8). On his own account (`account: "own"`) d28's Log beat becomes the post's `if_own_account` stage beat.
7. **Look**: the look loop below, then send him `out/d08.mp4`, its cover and `cover.txt`. The AI label stays off: the voice is his.

`DayN`'s Studio default is a labelled sample ("Sample: stand-in screens and voice, never posted") built from the ad's made-up account and the d01 voiceover, so the template can be checked without his files.

## The checks every render gets

- **Look loop** (DESIGN.md): `node scripts/render.mjs sheet <id...>` (eight stills across a post) and `node scripts/render.mjs covers` (every cover and the 180 px profile grid), viewed; anything clipped, overlapping, unreadable, off-brand or outside the safe zones is fixed and rendered again.
- **Voice**: each mastered file's sound is transcribed with faster-whisper small.en and compared with `vo_full`, word for word.
- **Loudness**: `scripts/master.sh` prints each file's integrated loudness and true peak; the loudnorm target's true peak is -2.2, so the AAC encode after it lands at -1.5 dBTP or under.

## Licence and labels

Remotion's Free License covers an individual or a company of up to three people (`node_modules/remotion/LICENSE.md`). The voice and the bed were generated for Ethos through Higgsfield; posts.json `audio.terms_checked` records the terms read before the first render. Every voiced post goes up with the platform's AI label on.
