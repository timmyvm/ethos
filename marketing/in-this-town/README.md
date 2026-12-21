# In this town... story shorts

Animated 9:16 story shorts for TikTok, Reels and Shorts (1080x1920, 30 fps, 60 to 100 s) in the "In this town..." format: one weird rule, a narrator hero, a sidekick with a catchphrase, a villain halfway through, a comeback and a cliffhanger. The look is glossy, soft-lit, blocky toy 3D.

Episode 1, "The Last Full Stop", is built here: 97.9 s, mastered to -14.3 LUFS. The voices come from Higgsfield. Everything else is code: the picture (Remotion + Three.js), the captions, the music, the sound effects and the end card. No generated images, no samples, no stock music.

This file is the whole guide: the brief, Episode 1's script and scene list, how each part is made, how to run it, and how to make Episode 2.

## Contents

1. [The brief](#the-brief)
2. [Episode 1: The Last Full Stop](#episode-1-the-last-full-stop)
3. [How it is made](#how-it-is-made)
4. [Run it](#run-it)
5. [Change something](#change-something)
6. [Make Episode 2](#make-episode-2)
7. [Lessons from Episode 1](#lessons-from-episode-1)

## The brief

The request each episode follows, step by step:

1. **A world with one weird rule.** "In this town, everyone gets a superpower on their birthday." Write three rule options and pick the funniest. The idea has to be about Ethos: how you speak.
2. **An original cast.** A narrator hero, a cute sidekick with a catchphrase they keep shouting, and a villain who shows up in the middle. No existing characters, brands or creators.
3. **First-person narration, 20 to 25 short lines** (Episode 1 runs to 27). A hook in line 1, the rule explained fast, three escalating jokes, the villain, a big comeback win and a cliffhanger last line. The catchphrase at least three times as a running gag. Short sentences, "..." for pauses, no all-caps words, numbers written as words.
4. **A scene list.** For each line: the shot (wide, close-up, low angle for the villain), what happens, and the exact word the action lands on.
5. **The build.** Render every scene. Sound effects on the action words. Upbeat music that drops out for the big moments. One-word white captions with a black outline that pop in as each word is spoken, with the catchphrase big and yellow. End on a "Follow for Episode 2" card.
6. **Posting copy.** A TikTok caption, a YouTube title and five hashtags.

The voice is a text-to-speech voice on Higgsfield. **Higgsfield is for the voice only.** Pictures, music and sound effects are made in code here.

Ethos rules that apply to every episode, its copy and this folder:

- The root `CLAUDE.md`'s one banned thing holds in the script, the captions, the posting copy and the code. The words are practice, lesson, recording, session.
- No em dashes. Australian spelling (practising, neighbour, maths, colour).
- The habit is teased, never the person. No outcome or health promises: the story shows counting ums, not a cure.
- speakethos.com goes on the end card and in the caption, and every post carries the platform's AI-generated label (the voices are AI).

## Episode 1: The Last Full Stop

### The rule

1. In this town, every "um" you say turns into a real balloon. By lunch, half the school is floating.
2. In this town, you only get your superpower after one minute of talking without an "um". Nobody over six has one.
3. **In this town, the way you talk decides your superpower.** (picked)

Why 3: every habit Ethos measures (pace, mumbling, "like", "um", rambling, pausing) becomes its own visual joke. The villain is a habit too, and the win is the Ethos loop: five minutes a day, count the ums, watch the number drop. Option 1 survives as Milo's own power.

### Cast

| Who | Look | Power or gag | Voice |
|---|---|---|---|
| **Milo**, narrator and hero | Blocky teen, warm brown skin, messy dark hair, mint hoodie, white sneakers | Says "um". Every "um" lifts him one inch off the ground | Archie |
| **Dot**, sidekick | A small glossy black sphere (a living full stop), big sparkly eyes, pink cheeks, yellow bow | Catchphrase **"Full stop!"**: she bonks onto anyone who won't stop talking and ends their sentence | Pixie |
| **Lord Run-On**, villain | Tall, lanky, lavender skin, top hat with a gold band, purple cape, curly moustache | Has never finished a sentence. His words pour out as a glowing ribbon that ties up the town | Gideon |
| The boss, cliffhanger | Two glowing eyes in the dark | Speaks only in fillers | Vesper |

The town's other faces (the neighbour, the rambler, the liker, the pupils, two townsfolk) are in `src/scenes/cast.ts`.

### Narration

M is Milo, D is Dot, V is Lord Run-On, X is the boss. The text is exactly what was sent to the voice (`voice/ep1/lines.json`).

1. M: In this town... the way you talk decides your superpower.
2. M: Talk fast? Super speed. My neighbour's been running since Tuesday.
3. M: Mumble? You turn invisible. Nobody's seen our maths teacher in three years... we still get homework.
4. M: Say "like" too much... and you shoot thumbs-ups. Like... everywhere.
5. M: Me? I say "um." And every "um" lifts me one inch off the ground.
6. M: Last week, I gave a class speech... from the ceiling.
7. M: This is Dot. She's a full stop. A real one.
8. M: When someone won't stop talking... she does this.
9. D: Full stop!
10. M: Then one morning... the sky went purple.
11. M: Lord Run-On. He has never finished a sentence.
12. M: He stole every full stop in town... and the whole town got tangled in one giant sentence.
13. V: And then I'll take the last little dot and then and then and then and then...
14. M: He grabbed Dot. The last full stop.
15. D: Full... mmf!
16. M: But he didn't know one thing. I'd been practising.
17. M: Five minutes a day. Counting every um. Fourteen... six... two... zero.
18. M: So I looked him in the eye... took a breath... and paused.
19. M: Your sentence is over.
20. D: Full stop!
21. M: Zero ums. I didn't float... I flew.
22. M: The town got its full stops back.
23. D: Full stop!
24. M: Yes, Dot. Thank you.
25. M: Then a voice behind me whispered...
26. X: [whispers] So, um... like... you know?
27. M: Lord Run-On... has a boss.

Shape: hook (1), the rule fast (1 to 2), three escalating jokes (2, 3, 4, then Milo's own, 5 and 6), sidekick and catchphrase (7 to 9), villain (10 to 15), comeback (16 to 22), payoff (23 to 24), cliffhanger (25 to 27). "Full stop!" lands in full three times (9, 20, 23) plus the gagged try (15).

### Scene list

One scene per line. Each cuts in 0.12 s before its line's first word, so the picture lands with the voice. Start frames are at 30 fps; use them for check stills.

| # | Starts | Shot | What happens | Lands on |
|---|---|---|---|---|
| 1 | 0 | Wide, slow push-in | Bright blocky town, kids with powers zip across the sky, Milo waves | "superpower": sparkle |
| 2 | 113 | Medium, tracking | The neighbour runs past in a tracksuit, newspapers spinning, then zooms off | "Tuesday": whoosh, speed lines |
| 3 | 242 | Medium, classroom | The teacher vanishes, a mug floats, chalk writes by itself, homework drops on the desks | "invisible": vanish; "homework": thud |
| 4 | 417 | Medium to wide | A teen says "like"; glossy thumbs-ups blast out and bury the street | "thumbs-ups": pops; "everywhere": avalanche |
| 5 | 562 | Low on the feet, tilt up | Milo lifts one inch per "um" | each "um" and "inch": boing |
| 6 | 736 | Wide, classroom | Milo rises through his speech and bonks the ceiling, dizzy stars | "ceiling": bonk |
| 7 | 843 | Close-up | Dot pops in beside Milo's shoulder and spins | "Dot": pop; "real": sparkle |
| 8 | 951 | Medium | A kid rambles, a grey "blah" ribbon pours out; Dot turns determined | "talking" |
| 9 | 1051 | Close-up | Dot arcs onto his head; he freezes, the ribbon drops | "stop": bonk, music stops dead |
| 10 | 1095 | Extreme wide | The sky turns purple, clouds swirl, flash | "purple": boom, music out |
| 11 | 1185 | Low angle | Lord Run-On on a pink rooftop, cape flaring, ribbon streaming from his mouth | "Run-On": villain stab |
| 12 | 1289 | Medium, then extreme wide | He sacks the gold full stops; after the cut, one giant ribbon wraps the town | "stole": swipe; "tangled": stretch |
| 13 | 1459 | Low-angle close-up | The rant, lip-synced, the ribbon spiralling off to the right | "dot" |
| 14 | 1639 | Medium | The ribbon lassoes Dot off Milo's shoulder; he reaches | "grabbed": whip crack |
| 15 | 1713 | Close-up | Dot wrapped in ribbon, gagged | "mmf": squeak |
| 16 | 1755 | Close-up, push-in | Milo goes from worried to determined | "practising": rising bells |
| 17 | 1884 | Bedroom at night, a cut on every number | Milo talks to a phone on the desk; a big counter reads 14, 6, 2, 0 | each number: tick; "zero": ding, cheer |
| 18 | 2093 | Extreme close-up, eyes | He breathes and closes his eyes, then holds | "paused": heartbeat, music out |
| 19 | 2225 | Low angle, hero | "Your sentence is over", wind on the hoodie | "over": riser, boom, shockwave |
| 20 | 2273 | Medium to wide | Dot cannonballs into the end of the ribbon; it bursts into letters and gold dots | "stop": explosion, the win music starts |
| 21 | 2309 | Wide, sunset | Milo rises, then flies off, the camera chasing him | "flew": whoosh |
| 22 | 2415 | Wide | Gold dots rain back down; four townsfolk cheer | "back": chimes |
| 23 | 2473 | Close-up | Dot on Milo's shoulder, shouting happily | "stop": boing, music stops dead |
| 24 | 2505 | Medium two-shot | Milo, deadpan, pats Dot | "Thank": pats |
| 25 | 2568 | Medium, dusk alley | Milo and Dot turn to look behind them | "whispered": music out |
| 26 | 2625 | Close-up in the dark | Two glowing eyes; they squint on the fillers | "know": sting |
| 27 | 2745 | Close-up, push-in | Milo and Dot, shocked; smash to black | "boss": boom |
| End | 2828 | Card | "Follow for / Episode 2", Milo waving, Dot bouncing, speakethos.com | the words pop on, final chord |

### Posting copy

- **TikTok:** In this town, the way you talk is your superpower. Mine is... um... floating one inch. Episode 1: The Last Full Stop. Count your own ums at speakethos.com
- **YouTube title:** In This Town, the Way You Talk Is Your Superpower | Episode 1
- **Hashtags:** #inthistown #animation #storytime #publicspeaking #communicationskills
- Turn on the AI-generated content label: the voices are AI.

## How it is made

```
voice/ep1/            the script as sent to Higgsfield (lines.json, dialogue.json with voice ids)
public/audio/         ep1-vo.flac, the assembled narration (committed)
public/fonts/         Lexend (OFL)
public/media/         generated on every render, never committed (music/bed.wav)
src/ep1-timeline.json every line's and word's start and end, from the narration
src/timeline.ts       W, H, FPS, LINES, word(), at(), sceneStart(), TOTAL_FRAMES
src/Story.tsx         the composition: 27 scenes, end card, captions, voice, bed
src/scenes/           act1.tsx (1 to 9), act2.tsx (10 to 15), act3.tsx (16 to 27), cast.ts, common.tsx
src/three/            the 3D kit: Stage, Person (Milo and the townsfolk), Dot, RunOn, sets, fx
src/Captions.tsx      one-word captions
src/EndCard.tsx       Follow for Episode 2
src/overlays.tsx      2D effects drawn over the 3D: sparkles, dizzy stars, speed lines, flash, shockwave, vignette
scripts/              transcribe.py, assemble_vo.py, make_audio.py, stills.mjs, sheet.py
```

### 1. The voice (Higgsfield)

The only generated part.

1. **Audition.** One line per candidate with Higgsfield's `generate_audio` on model `elevenlabs_v4`, preset voices. For Episode 1: narrators Fraser, Benji, Archie, Dylan and Miles (Archie won: young, warm, natural deadpan); Dot, Juno and Pixie (Pixie); villain, Gideon and Vlad (Gideon). The boss is Vesper, whispering.
2. **One request for the whole script.** All 27 lines go in a single dialogue request (`voice/ep1/dialogue.json`: text plus `voice_id` per line), so the voices answer each other with natural timing. Make two takes, listen, keep the better one (take B). ElevenLabs v4 reads bracketed cues like `[whispers]`. Write the script's punctuation for the ear: "..." makes a pause, a question mark lifts the line.
3. **Word times.** `scripts/transcribe.py` runs faster-whisper (small.en, CPU, int8) with word timestamps. Its prompt lists the fillers and names so Whisper writes "um", "like" and "Run-On" as said.
4. **Assemble.** `scripts/assemble_vo.py` aligns Whisper's words to the script and finds each line's edges on the waveform. It shortens any silence inside a line to 0.30 s (0.40 s on a few lines), places the lines with hand-set gaps (the comedy beats live there), and speeds the whole take up 7%. It writes `vo.wav` and `timeline.json`. The wav becomes `public/audio/ep1-vo.flac`, the json becomes `src/ep1-timeline.json`.

From here everything is timed from the voice. A scene asks for "the start of 'purple' in line 10", never a frame number, so a new take re-times every cue at once. `word()` stops the render if a cue names a word its line doesn't hold.

### 2. The picture (Remotion + Three.js)

- **Remotion 4.0.550** with `@remotion/three`, `three` 0.187 and `@react-three/fiber` 9.8, all pinned.
- **Every scene is a pure function of time.** `Clocked` turns the frame into `t` (seconds since the scene's cut), and the scene computes every position from `t` and the word times. No state, no `useFrame`, so any frame renders on its own and stills match the video exactly.
- **The look** lives in `src/three/Stage.tsx` and `materials.ts`: clear-coated physical materials in a few finishes (gloss, satin, matte, skin, gold, glow), a `RoomEnvironment` reflection map for the gloss, neutral tone mapping, one shadow-casting key light plus hemisphere fill, and light presets per mood (day, room, purple, sunset, night, dusk, dark). The sky is a CSS gradient behind a transparent canvas.
- **Everything is rounded boxes, spheres and cylinders** (`prims.tsx`), so the cast reads as toy-like. `Person` takes a look (skin, hair style, clothes, glasses, moustache), a pose (arm, leg, head and lean angles) and a face (mouth shape, how open, brows, blink, where the eyes look). Lip flap is `talk(t, spans(line))`: the mouth opens only while a word is being said.
- **The town** (`sets.tsx`) is laid out by a seeded hash, so it is the same in every scene. Sets also cover the classroom, the bedroom and the alley.
- **Effects:** the villain's ribbon is a strip along a spline, with his words written on it as a canvas texture. Thumbs-ups are instanced. Sparkles, speed lines, flashes and shockwaves are SVG over the 3D, placed with `toScreen()` so a 2D burst sits on a 3D point.

### 3. Captions

`src/Captions.tsx`. One word at a time, on screen from its spoken start to the next word's start, popping in from 55% scale. Lexend 900, up to 118 px (narrower for long words), white with a 16 px black outline, centred at y 1200. Trailing full stops, commas, ellipses and quotes are stripped; question and exclamation marks stay.

- **"Full stop!"** is one caption: 170 px, yellow `#FFD43B`, a 22 px outline, tilted 4 degrees.
- Dot's gagged line shows **"Full…"** then **"mmf!"**, both yellow.
- The boss's whisper is smaller (100 px) with a slight shiver.

### 4. Music and sound effects

`scripts/make_audio.py`: numpy synthesis (kick, clap, hats, crash, toms, marimba, bell, bass, saw pads, brass, pizzicato), timed from `src/ep1-timeline.json`. It writes `public/media/music/bed.wav` in about 6 s. Music at 120 bpm:

| Where | What plays |
|---|---|
| Lines 1 to 8 | The theme in C (C, G, Am, F): four-on-the-floor, a bouncing bass, marimba off-beats, a bell hook |
| Line 9 "Full stop!" | Music stops dead on "Full". That is the gag |
| Line 10 | The theme back softly, no drums, cut on "purple" |
| Lines 11 to 14 | The villain: D minor (Dm, Bb, Gm, A) oom-pah brass, pizzicato off-beats, a sneaky walking line, low toms |
| Line 15 "Full... mmf!" | Stops dead on "Full" |
| Lines 16 to 18 | A pad (Am, F, C, G); a light beat joins on "Five minutes a day" and grows to a crash on "zero"; out on "paused" |
| "paused" to "over" | Silence, two heartbeats, then a riser into "over" |
| Lines 20 to 22 | The win: the theme a tone up in D, from Dot's "stop" |
| Line 23 "Full stop!" | Stops dead again |
| Lines 24 and 25 | The win theme back for "Yes, Dot", then a held chord that fades out by "whispered" |
| "whispered" to "boss" | A low drone with glassy bell notes, cut on "boss" |
| End card | Six beats of the theme and a final chord |

The music ducks about 7 dB under the voice and sits through a short synthetic reverb. Sound effects sit on top, unducked. Every effect is in the "Sound effects" block, one line per cue, named by its word.

### 5. End card

`src/EndCard.tsx`: 3.6 s after the cut to black. "Follow for" in white, "Episode 2" big and yellow, Milo waving with Dot bouncing on his shoulder, speakethos.com underneath.

### 6. Render and master

`npm run render` makes the bed, renders `out/raw-ep1.mp4`, then runs `../video/scripts/master.sh`: two-pass loudnorm to -14 LUFS integrated, true peak -1.5 dBTP, picture copied untouched, AAC 48 kHz. It writes `out/in-this-town-ep1.mp4`. The render uses SwiftShader (`--gl=swangle`) because a container has no GPU. On four cores it takes about 32 minutes for 2,936 frames.

## Run it

```bash
cd marketing/in-this-town
npm install
npx remotion browser ensure      # once: Remotion's own headless Chrome
                                 # or point REMOTION_BROWSER at a chrome-headless-shell binary
npm run audio                    # public/media/music/bed.wav (needs python3, numpy, ffmpeg)
npm run studio                   # scrub the episode in Remotion Studio, with sound
npm run stills -- 300 1884 2273  # check frames: out/stills/Ep1-00300.png ...
python3 scripts/sheet.py sheet.jpg out/stills/*.png   # one contact sheet (needs Pillow)
npm run typecheck
npm run render                   # out/in-this-town-ep1.mp4, mastered
```

`npm run stills` renders at half size, about 2.5 s a frame after a one-off bundle. Look at stills before every full render: they show what the video will show, frame for frame.

## Change something

- **When a scene cuts:** `LEAD` in `src/timeline.ts` (0.12 s before the line).
- **What a scene does:** its function in `src/scenes/act1.tsx`, `act2.tsx` or `act3.tsx` (`S01` to `S27`). Cues are `at(line, 'word')`, camera moves are `camAt(t, keys)`, lighting is a preset name or `mixLight(a, b, k)`.
- **A character's look:** `MILO` in `src/three/Person.tsx`, the townsfolk in `src/scenes/cast.ts`, Dot in `src/three/Dot.tsx`, the villain in `src/three/RunOn.tsx`.
- **Captions:** sizes, colours and the catchphrase rule in `src/Captions.tsx`.
- **The music or an effect:** `scripts/make_audio.py`, then `npm run audio`. The section builders (`theme`, `villain`) and the effect calls are all keyed to words.
- **A spoken line:** a new Higgsfield take, then transcribe and assemble again (see the voice section). Every cue follows the new times; any cue whose word is gone stops the render and names it.

## Make Episode 2

1. **Story.** Same rule and cast. Write three cliffhanger payoffs for "Lord Run-On has a boss", pick the funniest, and write 20 to 25 lines to the brief. Give Dot at least three "Full stop!"s. Check the copy rules above (the banned words, no em dashes, Australian spelling, no promises).
2. **Scene list.** Shot, action and landing word per line, as in the table above.
3. **Voice.** Reuse the cast's voices (ids in `voice/ep1/dialogue.json`) and add one for any new character. One dialogue request for the whole script, two takes, keep one. Save the script as `voice/ep2/lines.json` and `dialogue.json`.
4. **Time it.** `scripts/transcribe.py`, then `scripts/assemble_vo.py` with Episode 2's `speakers`, `gap` and `MAXSIL` set first. Save `public/audio/ep2-vo.flac` and `src/ep2-timeline.json`.
5. **Wire it up.** Point `src/timeline.ts` at the new timeline, or make it take the episode. Add an `Ep2` composition in `src/Root.tsx`. Point the voice `Audio` in `Story.tsx` and `make_audio.py`'s `TIMELINE`/`VO` at Episode 2's files. Add a `render:ep2` script to `package.json`.
6. **Scenes.** New `src/scenes/` files, one function per line, reusing the kit (`Stage`, `Person`, `Dot`, `RunOn`, `Town`, the sets, `Ribbon` and the overlays). New sets and props go in `src/three/`.
7. **Look before rendering.** Stills of every scene at its start and on its landing word, tiled into sheets with `scripts/sheet.py`. Fix framing until every face is in frame, nothing covers a face, and nothing leaves frame unless it should.
8. **Music and effects.** Copy `make_audio.py`'s cue blocks to the new lines: where the theme plays, where it drops out (the big moments), where it stops dead for "Full stop!", and one effect per action word.
9. **Render, check, post.** `npm run render`, pull frames from the finished mp4, check the master line (about -14 LUFS), write the caption, title and hashtags, and turn on the AI label.

## Lessons from Episode 1

- **Stills before the full render, always.** A still costs 2.5 s and the full render 32 minutes. The first stills of act three caught three of scene 17's five cameras inside Milo's head, the flight leaving frame, two townsfolk off screen, and the villain's ribbon crossing his face. All were fixed before the full render.
- **A vertical frame is narrow.** The horizontal field of view is 9/16 of the vertical one. To fit a head about 1.3 units wide with margin at a 50 degree fov, the camera needs to be about 4 units away. Close-ups inside a small set (the bedroom) mean moving the camera around the set, not into it.
- **Ribbons and props in front of a face:** check where a spline's first control points go. The villain's ribbon left his mouth towards the camera and crossed his eyes until it went out sideways first.
- **Set the camera in `useLayoutEffect`.** `ThreeCanvas` renders on demand, so a camera set in a normal effect shows on the next frame, not this one.
- **three 0.187 removed `PCFSoftShadowMap`**: use `PCFShadowMap`. Render with `--gl=swangle` where there is no GPU.
- **Pure functions of time only.** Anything that keeps state between frames breaks once Remotion renders out of order on four workers.
- **Music that stops dead is a joke on its own.** Cutting the bed on every "Full stop!" does more than any effect could.
- **Higgsfield is for the voice.** The picture, music and effects are code, so they can be changed and re-rendered for nothing, and nothing in them needs licensing.
