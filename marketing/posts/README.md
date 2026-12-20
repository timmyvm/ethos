# Ethos launch posts

The faceless launch kit's posts, rendered: every post in `marketing/launch/posts.json` with `needs_timothy` false, as a 1080x1920 video (30 fps, H.264, AAC) or as 1080x1350 carousel slides, built in [Remotion](https://www.remotion.dev) from the app's own screens, type, colours and Demos art. `marketing/launch/plan.md` is the calendar in words and `marketing/launch/playbook.md` says how to post. The 30-day posts' calls to action are speakethos.com, written before Ethos reached the App Store (1.0.0, 19 Dec 2026, STATE.md); the high-quality series from h01 on says "Ethos, free on the App Store" and keeps speakethos.com as the pill.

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
| `<id>.mp4` | the post. A voiced post is mastered by `scripts/master.sh` to -14 LUFS with true peaks at or under -1.5 dBTP, as the ad is (posts review 2: -14.1 to -14.5 LUFS, -2.2 to -2.4 dBTP) |
| `<id>-cover.png` | the cover still (the first beat settled, no captions) |
| `<id>-cover.txt` | what to type: cover text, both captions, hashtags, the AI label, the sound |
| `<id>-bed.mp4` | bed posts only, and the file to post: the picture with Ethos's own bed, mastered |
| `<id>-tiktok.mp4` | a post with `tiktok_cut` (h01): the TikTok file, the take ending after `vo_ends_after` (no "Link in bio" while TikTok has no bio link), mastered the same way |
| `carousels/<id>/<n>.png` | carousel slides, 1080x1350, and `cover.txt` |

A video takes about 30 to 45 s to render on four cores.

## How a post is built

One composition per format, each driven by props: `Walkthrough`, `OneNumber`, `Pov`, `AnswerThis`, `DemosMoment`, `Tip` take `{id}` (and `cut: 'tiktok'` for a post's TikTok file), `DayN` takes Timothy's day (below), `Carousel` takes `{id, n}`. All of them read the post from `marketing/launch/posts.json`: the hook, every line of stage type, the voiceover's words, the cover text, the captions. Nothing a viewer reads is typed in this folder.

- `src/direction.ts` turns each beat's `clip` and `draw` notes into numbers: which frames of a clip, which part of a picture, where a ring lands, which drawing. Change how a beat looks here.
- `src/timeline.ts` times a voiced post from its take: each beat starts 0.18 s before its first word (picture first, words confirm), the hook is on screen from frame 0 and the voice starts 0.25 s in, the last beat holds 1.9 s after the last word. A beat with no voice inside a voiced post (d14's cut-ins) holds its planned length and the take is cut in the silence around it. A silent post keeps the planned times.
- `src/Post.tsx` is the stage every video shares (posts review 1, H1): the type big in the middle third, the app's screens under it, cut to what each beat says and sized into the payoff band (below), an element that stands in two beats in a row moving rather than leaving, the "Example numbers" line, the captions, the sound. Each format stands on its own ground in the app's tones (`src/tokens.ts` `THEMES`): the walkthrough and Day N on the app's white, one number on the dark theme's ground, POV on the sky wash, Answer this on the sun wash, Demos's moments on the mint wash.
- `src/Captions.tsx` burns the voiceover in word by word on the take's own word starts, in the ad's grammar (each word arrives on its onset on a soft spring); a number takes the accent. Once the hook has been read (by 3 s, or the second beat) the captions stand in its place as the post's big type, two lines at most, broken at phrase edges: never inside a name the app prints ("Every number", "Work on this"), never straight after a small word.
- `src/draws.tsx` holds the stage drawings (d02's pace zone, d07's Filler control line, d21's two halves, answer_this's 1:00 ring, d15's seven recordings, d26's trait chips), in the app's ink, accent and trait tones only, on the dark ground in the dark theme's.
- `src/tokens.ts`, `src/fonts.ts`, `src/motion.ts`, `src/metrics.ts` are copies of the ad's (`marketing/video/src`, round 3, 856e45b8), not imports, so this project never moves when the ad does; `tokens.ts` adds the layout and the format grounds.

### Safe zones and the layout

From `launch/research.md` section 4, the stricter of TikTok's template and Meta's Reels margins (`posts.json` `safe`), and posts reviews 1 and 2 (H1 both times): TikTok draws its like, comment, save and share buttons over x 900 to 1080 from y 840, and both apps draw the username and caption below y 1248. So anything a viewer has to read stands left of x 900 and above y 1248.

- **Type** (hooks, stage lines, captions) stands in the text box, x 120 to 960, y 270 to 840, bottom-anchored at y 800, so it sits in the middle third. The hook is 100 px (90 px when it runs to four lines); a silent post's later lines 86 px; a voiced post's captions 78 px. On a voiced post a beat's own line, where one is kept, stands as a 56 px note above the captions, ending at y 600.
- **The payoff band.** Each beat's payoff, the score, row value, verdict number or rule it is there to show, lands in x 120 to 900 and y 884 to 1248, its last glyph by x 880. A scene's stack is fitted into y 884 to 1244 (`LAYOUT.safeBottom`), so each crop in `src/direction.ts` is cut to what its beat says: one row, a score and its line, a bubble, two verdict rows, a rule.
- **Width.** An app capture or a stage drawing stands at most 750 wide, centred (x 165 to 915): a full-width capture's right-aligned value, 60 px in from its edge at 3x, then ends by x 876. The row cards, cut tight, stand 700 wide. Drawings keep their right-hand numbers 40 px in.
- **The end card.** The pill (46 px type, about 460 wide, in the lower box x 120 to 780) stands at y 876, the last picture under it in the 240 px left above y 1244: the count and its line (646 or 610), the app's own row, the first chip row, the verdict's first row. When that picture shows example numbers the pill stands at y 836 and "Example numbers" between it and the picture, so the line labels the card, never the address (posts review 3, L6). Whenever the picture under it is carried from the beat before or the card carries "Example numbers", the pill arrives 0.6 s into the beat, once the picture has moved down and the label has moved under it, so it never lands on top of either and the label never prints across it (posts review final, M1). Answer this's clock keeps counting under the end card (posts review final, L8).
- **Crops end between lines.** A crop's edge falls in the gap between two lines of the capture (its rows read off the file), never through a line, a bubble's tail or a card's own edge: a cut line, a stub of a tail or a sliver of the art above reads as broken (posts review 3, L1, L3, L5, L7).
- **Crop to crop.** When one capture changes crop between two beats, two crops with no line in common cross-dissolve in the moving card (0.45 s, its edges masked until it lands), since a pan between them slid half-cut lines through the card and showed whatever lay between, an example number among it (d26). Two crops that share lines pan, their edges masked as a scroll's are while the crop moves (posts review final, L5).
- **A quote that is the proof stands at 40 px or more.** Where a beat's job is a quote (d21's read, d23's verdict, d30's rule), the element is set from the capture's own pixels, its line cut at a word space and stacked (`pieces` on a `canvas`, `src/direction.ts` `quote`), so the app's glyphs stand at 40 px or more on the 1080 frame instead of the 20 to 26 px a 750 wide screen gives them. Supporting app text may stay small (posts review 3, M2). The same pieces set d01's opening sentence (about 53 px), the warm-up's sentence in d06 and d03 (about 46 px), d03's "Fillers 7, first at 0:02" row and d19's three score rows (posts review final, H1, M2, L6). A row of pieces may rise in on its own (`rowsIn`), and a ring may be the transcript's own underline drawing itself (`underline`).
- **Pictures with nothing to read** (Demos and his bubble's tail, the recorder's wave, Q&A's screens, the flame, a lesson's art, the clock under Answer this's prompt) stand in a scene marked `zone: 'band'` and may run on to y 1880; their readable part (a bubble, a prompt) still stands at the top, above y 1248.
- **Check it**: `node scripts/render.mjs safe <id...>` writes `out/stills/<id>-safe.jpg`, a still a second with the rail drawn red, the caption block blue and the band's edges green.
- **Frame 0 moves.** Every video opens on the app moment in motion: the words landing on the wait, the count rolling to 646, the flame lighting, the clock ticking, the bubble popping in, the drawing drawing itself; a still in a first beat rises and drifts in from frame 0.
- **Frame 0 shows what the hook names, and no two posts open on the same picture** (posts review final, H1, M2): d01 opens on its first sentence with the "um" underline drawing itself, d03 on Hear it back's timestamps, d04 on Demos's bubble popping in, d06 on the warm-up's sentence, d21 on the two halves drawing themselves. Each cover is that first picture, settled.
- **The cover** is its own still (`<id>-cover.png`): the post's `cover_text` as a 100 px hook over the first beat's picture, settled. Answer this puts the prompt in the type and the full 1:00 clock under it.

### "Example numbers"

A beat whose capture shows a made-up result number (a score, a count, a pace, a filler's time) carries "Example numbers", from its first frame, at y 826 between the type and the picture (on an end beat, between the pill and the picture): the captures come from a made-up account (`scripts/look-fixtures.mjs`), never a tester's or Timothy's data. An element marks it with `nums: true` in `src/direction.ts`. A capture with no such number on it (Q&A's wave and cut-ins, Hostile's door, claim and question, a lesson's page, the Weekly boss, the recorder, Today's card, a transcript) carries none: over those the line read as a disclaimer (posts review 2, L4). A stage drawing that works an example carries its own "Example" under its axis (d02 wherever 145 or 170 stands, d15). Day N beats are Timothy's own numbers and carry neither.

### Scrolling

A crop that scrolls (`scrollTo`: d19's transcript, d26's lesson list, d30's notes) is masked at its edges, the capture and its marks together: clear for 10 px, rising to full over 48 px, so a line half out of the card is gone rather than cut mid-glyph with its underline or wave still showing (posts review 2, L1). The top edge comes in only once the scroll has moved, so the first lines stand whole until then. A scroll whose two ends are set in the gaps between lines (`settle: true`, d19's transcript, posts review 3, L2) clears both masks while it stands still at either end, so every line it rests on shows whole and none sits half under the fade.

## Voice

Higgsfield `elevenlabs_v4`, voice preset Fraser (`6705e465-7b52-5915-a1d8-b1222885e01d`), the ad's voice. The text sent is `vo_tts` from posts.json (numbers spelt for speech, "speak ethos dot com", Demos respelt "Deemos" as the ad does); the captions are `vo_full`. The takes are in `public/audio/vo/<id>.m4a` (AAC 160k, from the service's 128k MP3; FLAC of a decoded MP3 is five times the size for nothing). Generated 16 Dec 2026, 18.17 credits for all 13; posts review 2 retook two, 2.53 credits: d23 for "You get a claim, such as remote work makes teams worse." (a caption line opening on "like" read as a filler, L6) and d14 for its address, which Whisper heard as "speakefos" (L5); the new take is heard as "speakethos.com" whole and in its last 2.2 s alone (`launch` scratch spend log).

h01's take: generated 20 Dec 2026, one take, 2.07 credits (job ab8a567b; launch kit total 22.77 of the 60 cap), then edited as "h01 on" says. Whisper spells "grey" "gray"; `words.py` reads them as one word, and a word start Whisper put ahead of a pause moves to the onset after it up to 2 s on (h01's 1.4 s mid-sentence silence; it was 0.9 s).

Word times: `npm run words` (or `FW_PYTHON=/path/to/faster-whisper/venv/bin/python npm run words d07`) transcribes each take with faster-whisper small.en, aligns it to the caption words through their spoken forms (Whisper's " speakethos" and ".com." are "speak ethos" and "dot com", so the address lands on "speak", review 1, M1), moves a word that follows a pause back to its energy onset, moves a word whose start Whisper put ahead of a pause on to the onset after it (review 1, L4), and writes `src/vo/<id>.json`. A new take for a post: save it as `public/audio/vo/<id>.m4a`, run the script for that id, render.

The bed under the voice is the ad's (`public/audio/music-bed.flac`, ElevenLabs Music v2 through Higgsfield), ducked under each word as `marketing/video/src/Sound.tsx` ducks it, and faded out before any chord that would start in the post's last second (`src/bed-onsets.json`). Every voiced post gets the platform's AI label (posts.json `ai_label`; `cover.txt` says so).

## h01 on: the high-quality series

One post a day off the 30-day calendar (posts.json `series: "hq"`, `day: null`), each a good hook, real value and a call to action. h01, "Stop pausing mid-sentence", is the first: format `tip` (the white stage), the `Tip` composition. The script, its research and its spend log are in the launch scratch's `hq01/`.

- **The take is edited, never retaken for timing.** One Fraser take of `vo_tts`; `hq01/build_take.py` reads the hook 1.12x (rubberband, pitch kept), keeps one rendition of "It comes down to one thing. The people." for both the before and the after, opens exactly 1.4 s of silence after "one" (before) and after "thing." (after), measured energy to energy (1.40 to 1.41 s at -45 to -55 dBFS, `hq01/gapm.py`), and closes the before's gap after "thing." to 0.4 s. The two commas inside a sentence, "Same words, | same silence" and "Ethos, | free on the App Store", are tightened to about 0.3 s vowel to vowel (0.6 as read: the silence cut to about 0.04 s and a middle slice of the fricative either side taken out, 10 ms crossfades), so a video about not pausing mid-sentence never does it itself (h01 review of 20 Dec). The result is `public/audio/vo/h01.m4a`; `npm run words h01` times it.
- **The pause line** (`src/draws.tsx` `PauseLine`) is one drawing from the hook to the instruction, its stages `stall`, `land`, `before`, `after`, `both`, `count`; it keeps time with the take's words (`DrawProps.tl`, `vt`), so a word lights on its own onset and a band grows through the real silence. In the hook the band is the mid-sentence swatch's stone-400 at full strength and grows from frame 0 until the hook's voice ends, its tenths counting 0.2s to 1.4s under it (the count rides under a band's grown part wherever it counts); the cover is that settled, at 1.8 s. Its greys and sage are Hear it back's own (`cap/sheet-hear.jpg`'s legend), and the legend's swatches and words are set from that file's pixels (`legend` in `src/direction.ts`).
- **Captions step aside** for a beat whose drawing is its caption (`noCaptions` on the scene); such a scene sets no type and stands in `zone: 'full'`, y 360 to 1244, left of x 880 below y 840. A beat whose own lines are its caption sets them where the captions stand instead, each line on its word (`lineAt`): the instruction (`text: 'said'`, captioned up to "finish" with `noCaptions: {from}`) and the end card (`text: 'card'`: the listing's name, "Free on the App Store" fitted to one line at the captions' weight, "Link in bio" small), held to the last frame. A line cued on a word the cut does not say is not set, so the TikTok file's card has no "Link in bio". The caption before such a beat leaves as it starts, and a caption said whole while the hook stood never comes back after it.
- **Hear it back's veil**: from "marks" the track (x 246 to 846, y 252 to 348 of `cap/sheet-hear.jpg`) lies under 55% of the stage's white with holes on the four pause marks (`El.veil`), so the seven pink filler ticks, whose key the crop leaves out, fall back and the grey mark reads; the capture is never repainted.
- **The bed** is `public/audio/h01-bed.flac`, Ethos's own bed re-cut on its bars (`hq01/build_bed.py`: C F G C F Dm D C F Dm D C F, from 0.5 s) so no chord starts inside either silence, with its onsets in the direction (`bed`); `duckHold` holds it at its ducked level through both silences, so the two are heard alike. Its first 0.5 s hold a pickup, bar 3's sustained G (no attack) faded in over 30 ms, and the direction's `bed.fadeIn: 0` lets it sound from frame 0, so the opening is never digital silence.
- **The TikTok file**: posts.json `tiktok_cut` ends the voice after "Store." (`timeline(p, true)`), because TikTok's bio link waits for 1,000 followers or a verified Business account (playbook.md section 1); the card still holds 1.9 s. The files run 34.9 s (Instagram) and 33.9 s (TikTok). Post `h01-tiktok.mp4` on TikTok and `h01.mp4` on Instagram; `cover.txt` says so.
- **The pause check.** The app's own scorer (`lib/metrics.ts` detectPauses, `lib/pause-quality.ts` judgePauses, bundled with esbuild in `hq01/check/`) run over faster-whisper small.en transcripts: in context, with word times moved to the take's energy edges, the before's silence is a hesitation and the after's a landing, as drawn. Alone, or over the mastered mix (where the bed fills the silence), Whisper stretches "one" or "thing" across the before's silence and often writes "one thing, the people", so the after reads as mid-sentence: the line's appositive "The people." is the weak point (`hq01/check/`).

## Silent posts

d03, d05, d09, d13, d17, d22 and d27 (`sound: "bed"`) are posted as `<id>-bed.mp4`: the picture with Ethos's own bed from frame 0, lifted through a limiter and mastered to about -14.8 LUFS, near the voiced posts, faded out over the last 1.5 s and before any chord that would start in them. The plan's audio policy is original audio only (posts.json `audio.policy`), and the bed is AI-made music, so these posts go up with the AI label on, the same call as the voice (posts.json `ai_label_rule`, review 1, L13). `<id>.mp4` is the same picture with a silent track, kept only for `audio.bed.swap`. `cover.txt` says all of this. Posting d03 makes its sound the "original sound" the carousels' TikTok photo posts reuse (posts.json `audio.bed.carousels`).

## Carousels

d10, d18, d25 and d29: seven 1080x1350 slides each, Instagram's 4:5, and the same files as a TikTok photo post. The type is the slide's own; the marks are the app's: a filler underlined in Fillers' tone, a vague word waved in Variety's (`components/InteractiveTranscript.tsx`), drawn whole under the descenders (review 1, M4), the wave 0.44em under the baseline so it clears a g's tail, every line of a word list one line gap apart (review 2, L7), a trait's name after its tone's square. The icon (Demos's head) is the brand mark on the end slide only.

## Captures

`public/app/` holds the ad's captures (copied from `marketing/video/public/app` at its round 3, 856e45b8): the row cards, the warm-up and day 2's answer, and `b3-walk.mp4` (2x), whose recorder stands in d01, d04 and d09. `public/app/r3/` holds the ad's round 3 screens of the same take at 3x, cut by the launch scratch's `rv1fix/assets.sh` from the ad's capture folder (150 words in 62 s, 7 fillers, Pace 145, Filler control 15, Pausing 75, Ethos 646, 16 under the fixtures' line):

| File | Shows |
|---|---|
| `r3/wait.mp4` | the wait from just before the words land: the transcript with fillers underlined, then the rows (Transcribed 150 words, Fillers 7, first at 0:02, Pace 145). Held at frame 128, before Saving lights |
| `r3/wait-words.jpg` | frame 128 of `r3/wait.mp4` as a still (ffmpeg, quality 2), so its lines can be set as pieces: d01's opening sentence and d03's Fillers row |
| `r3/glance-land.mp4` | the glance landing: stars stamping, the count to 646, "16 under your line", Demos's bubble; held at frame 101 |
| `r3/glance-idle.mp4` | the glance at rest, Demos breathing under his bubble |
| `r3/today.jpg` | Today's card: the topic and Start |
| `r3/every-number.jpg`, `r3/your-scores.jpg` | Every number: Demos's read quoting the take, Hear it back's chips (um 0:02 ... um 0:51); Your scores' judged rows |
| `r3/row-pace-score.png` | Pace, Strong, 90 |

`public/app/cap/` holds the screens the ad never shot, captured for these posts the ad's way: a fixture build of this branch (`NEXT_DIST_DIR=.next-posts`, port 4475), the look fixtures with the ad's variants (display name Alex, no worn pose, takes of about a minute), a 390x844 phone at 3x in light, an iPhone Safari agent, Chromium's fake mic fed the ad's locally made speech, every API answered in the page. The scripts are the launch scratch's `posts-cap/cap.mjs` and `rv1fix/cap2.mjs` (review 1 recaptures, 16 Dec 2026).

| File | Post | Shows | How |
|---|---|---|---|
| `qa-cut.mp4`, `qa-lines.mp4`, `qa-top.jpg`, `qa-after.jpg` | d14 | Q&A on "Would you rather be respected or liked?": listening at 0:10, "Says who?" popping in, then the three cut-ins "So what?", "Says who?", "Give me an example." a second each, full width and above Stop; both clips are the same 1170x970 region of the 3x frame (from 0,990), so the whole wave shows above the bubble (posts review 3, M3; `launch` scratch `rv3fix/assets3.sh` cut `qa-lines.mp4` again) | `/rep?game=qa&q=qa2`, `Math.random` held at 0.3, 0.05 and 0.45 (`lib/games.ts` cutInLines, 5 lines) |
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
3. **Place the shots**: `media.size` from ffprobe; for each of `record`, `wait`, `rows`, `score`, `bubble` (and `log` for d28 on the series account) the second in `screen.mp4` to start from and a crop in its pixels, chosen by viewing the frames: the recorder cropped to the topic card and clock above Demos, the wait to the transcript and rows below the Recorded panel, the result to the score card, the bubble to its text above Demos (posts.json beat notes). End every crop in the gap between two lines, never through one: a transcript cut through its last line reads as broken (posts review 3, L1). Crop out anything with an email, a notification, another person's name, a price, the paywall, the Tester mark or anything only Premium shows. The rows, score and bubble beats are fitted into the payoff band (y 884 to 1244, 750 wide), so crop each to what it says, with its right-aligned value about 60 px in from the crop's right edge at 3x; the recorder and the wait may run on into the bottom band. The template's fit shows in `node scripts/render.mjs safe sample-day`; his day's own render is checked frame by frame in the look loop (step 7).
4. **The sound**: `media.take_offset`, the second in `playback.mp4` where the take's 0:00 plays (its first sound after the tap); `media.excerpt`, one whole sentence of about 7.5 s in take seconds, read off a faster-whisper transcript of `playback.mp4`; `take_words`, that transcript's words with their times (take seconds), which the template captions while his voice leads. The wave is drawn from the excerpt by the render script.
5. **Type**: the recorder card names the topic and the rows card and the bubble say their own lines, so those beats set none of them again (review 1, M12); the hook, the score against Day 1 and the end line are the type.
6. **Write** `marketing/launch/day-n/day-08.json` in the shape of `day-n.example.json`, show Timothy the list of numbers, and render only once he confirms: `npm run render:day -- d08`. The post's day count is `n` (his real one if it is not 8). On his own account (`account: "own"`) d28's Log beat becomes the post's `if_own_account` stage beat.
7. **Look**: the look loop below, then send him `out/d08.mp4`, its cover and `cover.txt`. The AI label stays off: the voice is his.

`DayN`'s Studio default is a labelled sample ("Sample: stand-in screens and voice, never posted") built from the ad's made-up account and the d01 voiceover, so the template can be checked without his files.

## The checks every render gets

- **Look loop** (DESIGN.md): `node scripts/render.mjs sheet <id...>` (eight stills across a post), `node scripts/render.mjs safe <id...>` (a still a second with the rail, the caption block and the payoff band drawn on) and `node scripts/render.mjs covers` (every cover and the 180 px profile grid), viewed; anything clipped, overlapping, unreadable, off-brand or outside the safe zones is fixed and rendered again.
- **Voice**: each mastered file's sound is transcribed with faster-whisper small.en and compared with `vo_full`, word for word.
- **Loudness**: `scripts/master.sh` prints each file's integrated loudness and true peak. The loudnorm target's true peak is -2.5: the AAC encode after it adds up to about 0.8 dB (at -2.2, d02 came out at -1.4, posts review 2, L8), so a file lands at -1.5 dBTP or under. This round's files measure -14.1 to -14.5 LUFS voiced and -14.8 bed, every true peak -2.2 to -2.4 dBTP.

## Licence and labels

Remotion's Free License covers an individual or a company of up to three people (`node_modules/remotion/LICENSE.md`). The voice and the bed were generated for Ethos through Higgsfield; posts.json `audio.terms_checked` records the terms read before the first render. Every voiced post goes up with the platform's AI label on.
