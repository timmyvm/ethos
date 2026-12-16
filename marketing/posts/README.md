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
| `<id>-bed.mp4` | silent posts only: the same picture with Ethos's own bed under it |
| `carousels/<id>/<n>.png` | carousel slides, 1080x1350, and `cover.txt` |

A video takes about 30 to 45 s to render on four cores.

## How a post is built

One composition per format, each driven by props: `Walkthrough`, `OneNumber`, `Pov`, `AnswerThis`, `DemosMoment` take `{id}`, `DayN` takes Timothy's day (below), `Carousel` takes `{id, n}`. All of them read the post from `marketing/launch/posts.json`: the hook, every line of stage type, the voiceover's words, the cover text, the captions. Nothing a viewer reads is typed in this folder.

- `src/direction.ts` turns each beat's `clip` and `draw` notes into numbers: which frames of a clip, which part of a picture, where a ring lands, which drawing. Change how a beat looks here.
- `src/timeline.ts` times a voiced post from its take: each beat starts 0.18 s before its first word (picture first, words confirm), the hook is on screen from frame 0 and the voice starts 0.25 s in, the last beat holds 1.9 s after the last word. A beat with no voice inside a voiced post (d14's three questions) holds its planned length and the take is cut in the silence around it. A silent post keeps the planned times.
- `src/Post.tsx` is the stage every video shares: the beat's type at the top of the safe box, the pictures stacked under it and fitted to the room left, an element that stands in two beats in a row moving rather than leaving, the "Example numbers" line, the captions, the sound.
- `src/Captions.tsx` burns the voiceover in word by word on the take's own word starts, in the ad's grammar (each word arrives on its onset on a soft spring); a number takes terracotta-700.
- `src/draws.tsx` holds the stage drawings (d02's pace zone, d07's Filler control line, d21's two halves, answer_this's 1:00 ring, d15's seven recordings, d26's trait chips), in the app's ink, accent and trait tones only.
- `src/tokens.ts`, `src/fonts.ts`, `src/motion.ts`, `src/metrics.ts` are copies of the ad's (`marketing/video/src`, round 3, 856e45b8), not imports, so this project never moves when the ad does.

### Safe zones

From `launch/research.md` section 4, the stricter of TikTok's template and Meta's Reels margins (`posts.json` `safe`):

- Every line of type (hooks, stage lines, the pill, "Example numbers") stands in x 120 to 960, y 270 to 840, or in the lower box, x 120 to 780, y 840 to 1248. Captions are centred in x 300 to 780 from y 1060, one or two lines. "Example numbers" stands at y 1204 on every post. Nothing that matters goes under y 1248.
- Pictures stand between the type and y 1030 (y 1172 on a silent post, which has no captions) and are at most 840 wide, so they reach x 900 at most below y 840: TikTok's 180 px button rail measured from the frame's edge. A capture's numbers sit inside those bounds on every post (the look loop checks).

### "Example numbers"

Every beat that shows a capture of the app carries "Example numbers", from its first frame: the captures come from a made-up account (`scripts/look-fixtures.mjs`), never a tester's or Timothy's data. A stage drawing that works an example carries its own "Example" (d02, d15). Day N beats are Timothy's own numbers and carry neither.

## Voice

Higgsfield `elevenlabs_v4`, voice preset Fraser (`6705e465-7b52-5915-a1d8-b1222885e01d`), the ad's voice. The text sent is `vo_tts` from posts.json (numbers spelt for speech, "speak ethos dot com", Demos respelt "Deemos" as the ad does); the captions are `vo_full`. The takes are in `public/audio/vo/<id>.m4a` (AAC 160k, from the service's 128k MP3; FLAC of a decoded MP3 is five times the size for nothing). Generated 16 Dec 2026, 18.17 credits for all 13 (`launch` scratch spend log).

Word times: `npm run words` (or `FW_PYTHON=/path/to/faster-whisper/venv/bin/python npm run words d07`) transcribes each take with faster-whisper small.en, aligns it to the caption words through their spoken forms, moves a word that follows a pause back to its energy onset, and writes `src/vo/<id>.json`. A new take for a post: save it as `public/audio/vo/<id>.m4a`, run the script for that id, render.

The bed under the voice is the ad's (`public/audio/music-bed.flac`, ElevenLabs Music v2 through Higgsfield), ducked under each word as `marketing/video/src/Sound.tsx` ducks it. Every voiced post gets the platform's AI label (posts.json `ai_label`; `cover.txt` says so).

## Silent posts

d03, d05, d09, d13, d17, d22 and d27 (`sound: "bed"`) render with no music: Timothy adds the sound in the app. `cover.txt` says so, and says what the plan's audio policy allows (posts.json `audio.policy`, research.md 5.3: on a post that promotes Ethos, original audio or TikTok's Commercial Music Library, not the general library). For when he would rather not pick, `<id>-bed.mp4` is the same picture with Ethos's own bed at its own level, faded out over the last 1.5 s; posting d03 that way makes its sound the "original sound" the carousels' TikTok photo posts reuse (posts.json `audio.carousels`).

## Carousels

d10, d18, d25 and d29: seven 1080x1350 slides each, Instagram's 4:5, and the same files as a TikTok photo post. The type is the slide's own; the marks are the app's: a filler underlined in Fillers' tone, a vague word waved in Variety's (`components/InteractiveTranscript.tsx`), a trait's name after its tone's square. The icon (Demos's head) is the brand mark on the end slide only.

## Captures

`public/app/` holds the ad's captures (copied from `marketing/video/public/app` at its round 3, 856e45b8, the numbers the app's own read of one made-up take: 150 words in 62 s, 7 fillers, Pace 145, Filler control 15, Pausing 75, Ethos 646). `public/app/cap/` holds the screens the ad never shot, captured for these posts on 16 Dec 2026 the ad's way: a fixture build of this branch (`NEXT_DIST_DIR=.next-posts`, port 4475), the look fixtures with the ad's variants (display name Alex, no worn pose, takes of about a minute), a 390x844 phone at 3x in light, an iPhone Safari agent, Chromium's fake mic fed the ad's locally made speech, every API answered in the page. Each file is cropped to what its post shows; clips are stepped frames.

| File | Post | Shows | How |
|---|---|---|---|
| `qa-top.jpg`, `qa-cut.mp4`, `qa-after.jpg` | d14 | Q&A on "Would you rather be respected or liked?": the clock and wave at 0:10, Demos's bubble landing "Says who?" at 0:13, then gone with him listening at 0:17 | `/rep?game=qa&q=qa2`, `Math.random` held at 0.3 so the cut-in is the second of five lines (`lib/games.ts` cutInLines) |
| `sheet-top.jpg`, `sheet-words.jpg`, `sheet-scores.jpg`, `sheet-hear.jpg` | d19 | Every number: the sheet's top, the transcript with fillers underlined, vague words waved and words said three times dotted, Your scores with their band words, Hear it back | the ad's round 1 sheet shots (its `day1-take.mjs` take, 124 words, the one take whose transcript carries all three marks; posts.json d19) |
| `hostile-claim.jpg`, `hostile-question.jpg`, `hostile-verdict.jpg` | d23 | Hostile on "Remote work makes teams worse": the claim with 60s, 45s, 45s; Demos's first question with "AI-generated question"; the verdict rows | `/hostile` on a day whose claim of the day is remote work (`lib/hostile.ts` claimOfTheDay), the questions and verdict the camera's stand-ins (`scripts/look-hostile.mjs`) |
| `lesson-top.jpg`, `lesson-body.jpg`, `lessons-list.jpg` | d26 | The closed mouth's page and its three practices; the Lessons tab's trait groups | `/lessons/closed-mouth`, `/lessons` (the tab bar hidden for the tall shot) |
| `streak.mp4` | d27 | The streak moment rolling 6 to 7: the flame lighting, "7 days running", "A whole week of talking on purpose.", "+1 streak freeze" | a scratch copy of `scripts/look-streak.mjs`'s roll scene with six spoken days before today, every frame sought on the moment's own clock |
| `boss-read.mp4`, `boss-speak.jpg`, `boss-rule.jpg` | d30 | The Weekly boss on the Jevons paradox: the reading clock 1:29 to 1:22, a second a frame; the recording screen; its rule opened, "Wrong claims stated as fact cost more than saying you're unsure." | `/boss` with the page clock at Monday 25 January 2027, 10:00 Melbourne (boss week 55) |

Where posts.json named the ad's row cards for d19's scores (`b4-row-pausing`, `b6-row-filler-control`), the post shows the sheet's own rows instead: the two come from different takes (Pausing 75 against the sheet's 72), and one frame never shows two numbers for one thing.

## Day N

The Day N posts (d08, d12, d16, d20, d24, d28) are Timothy's own recordings and numbers, so they wait for him. How Claude renders one from what he sends:

1. **What he sends** (posts.json `timothy`): two iPhone screen recordings of that day's first recording on the series account, the take (Start to Demos's line and the Tomorrow cue) and Every number's Hear it back playing (so the take's sound is in the file), and one line, "Day 8 post". Save them as `inbox/day-08/screen.mp4` and `inbox/day-08/playback.mp4` (`inbox/` is never committed; it holds his voice).
2. **Read the numbers off the recordings**, never from memory: extract frames with ffmpeg at the wait rows, the result and the bubble, view them, and read `topic`, `seconds` (the Recorded clock on the wait), `words`, `fillers`, `first_filler`, `wpm`, `score`, `demos_line`, `cue`, and for d28 `log_delta` and `recordings`. Day 1's own file, `marketing/launch/day-n/day-01.json`, is written the same way from his first post's recordings and holds `seconds`, `score`, `fillers`, `wpm`; every Day N compares with it. Fillers a minute is never typed: the template computes fillers / (seconds / 60) to one place, the app's own Since day one formula.
3. **Place the shots**: `media.size` from ffprobe; for each of `record`, `wait`, `rows`, `score`, `bubble` (and `log` for d28 on the series account) the second in `screen.mp4` to start from and a crop in its pixels, chosen by viewing the frames: the recorder cropped to the topic card and clock above Demos, the wait to the transcript and rows below the Recorded panel, the result to the score card, the bubble to its text above Demos (posts.json beat notes). Crop out anything with an email, a notification, another person's name, a price, the paywall, the Tester mark or anything only Premium shows.
4. **The sound**: `media.take_offset`, the second in `playback.mp4` where the take's 0:00 plays (its first sound after the tap); `media.excerpt`, one whole sentence of about 7.5 s in take seconds, read off a faster-whisper transcript of `playback.mp4`; `take_words`, that transcript's words with their times (take seconds), which the template captions while his voice leads. The wave is drawn from the excerpt by the render script.
5. **Write** `marketing/launch/day-n/day-08.json` in the shape of `day-n.example.json`, show Timothy the list of numbers, and render only once he confirms: `npm run render:day -- d08`. The post's day count is `n` (his real one if it is not 8). On his own account (`account: "own"`) d28's Log beat becomes the post's `if_own_account` stage beat.
6. **Look**: the look loop below, then send him `out/d08.mp4`, its cover and `cover.txt`. The AI label stays off: the voice is his.

`DayN`'s Studio default is a labelled sample ("Sample: stand-in screens and voice, never posted") built from the ad's made-up account and the d01 voiceover, so the template can be checked without his files.

## The checks every render gets

- **Look loop** (DESIGN.md): frames at 0.2 s, the middle and the last second of each video beside its cover, one contact sheet per post, viewed; anything clipped, overlapping, unreadable, off-brand or outside the safe zones is fixed and rendered again.
- **Voice**: each mastered file's sound is transcribed with faster-whisper small.en and compared with `vo_full`, word for word.
- **Loudness**: `scripts/master.sh` prints each file's integrated loudness and true peak; the loudnorm target's true peak is -2.2, so the AAC encode after it lands at -1.5 dBTP or under.

## Licence and labels

Remotion's Free License covers an individual or a company of up to three people (`node_modules/remotion/LICENSE.md`). The voice and the bed were generated for Ethos through Higgsfield; posts.json `audio.terms_checked` records the terms read before the first render. Every voiced post goes up with the platform's AI label on.
