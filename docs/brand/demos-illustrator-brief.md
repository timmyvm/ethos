# Demos, our red panda: illustrator brief

Hi, and thanks for reading. The prose is short and the tables are for skimming. The look we are after is on one page in `Demos-vibe-board.png`. The current art is on one page in `demos-current-sheet.jpg`, with each pose as its own PNG beside it (both in the art pack, under `reference/current-demos/`).

## Who we are

Ethos is an iPhone app for speaking practice: five minutes of talking out loud a day, and the app measures how it went (filler words, pace, pauses). Our people are 16 to 28, ambitious, and already know they want to speak better.

## Who Demos is

Demos is a red panda who listens for a living. He is the coach in the app, and he is on your side.

- Your buddy first. Warm, easy to be around, happy to see you. Calm and a little dry. He notices things: your third "um", a good pause.
- A friend who happens to be a speech nerd. Never preachy, never a cheerleader, never a sergeant.
- Quietly pleased by a clean sentence, unbothered by a bad day. Never sad, never sulking, never guilt-tripping.
- He appears at moments (your first recording, a streak milestone, an empty screen), not as decoration on every screen. Each drawing has to carry a feeling on its own.
- His name comes from Demosthenes, the Greek orator who practised his speeches over the sound of the sea.

## What to keep

- **A red panda**, clearly: round face, short muzzle, the pale mask and cheek patches, big ears with pale rims, a thick ringed tail, dark legs and arms. Not a fox, not a raccoon.
- **His colours.** Each colour is three flat tones: a highlight, a base and a shadow. The bases are sampled from the current art; the highlights and shadows are the 3D layers (see Style direction). Starting values: tune them if they read better, but keep the family. The same values are in the pack's `palette/` folder as an Adobe swatch file (.ase), a Procreate palette (.swatches), a PNG card and plain text.

| Part | Highlight (top left) | Base | Shadow (bottom right) |
|---|---|---|---|
| Coat: head, body, tail base | #EC7F4E | #D35E38, terracotta red | #B4432A |
| Cream: face mask, cheeks, belly, tail rings, ear rims | #FFF7EC | #F5E8D7, warm cream | #E2CDB4 |
| Dark rust: arms, legs, ear insides | #8A3424 | #6E2517, dark rust | #521A10 |
| Ink: eyes, nose | #FFFFFF, the catchlight in each eye | #201E1D, warm near-black (no pure black) | none |
| Mouth | #E8806E, the tongue | #4A1712 | none |
| Amber: accent drawn around him (sound waves, sparkles, props) | #F5C531 | #E0A800 | #C27C00 |

- Keep green and purple off him. In the app, green means "earned" and purple means Premium.
- He must read on white and on near-black (#121212): the app has light and dark modes.

## What to fix

The current art came from an AI image tool, and it shows. We want one real character, drawn by a person, the same in every pose.

1. **He is not one character yet.** Some poses have cream tail rings, others dark brown. The cream belly is in the introduction poses and missing from most lesson marks. The face mask is smooth patches in one set and jagged tufts in the other. Even the dark brown drifts between sets.
2. **His paws change every time:** mitten blobs, paw pads, or thin human finger lines.
3. **Angled brows make him look cross** in Hello, Microphone, Alarm clock and Clipboard. He should look calm and interested.
4. **Props are muddled.** The alarm clock's bell melts into his arm, the headphones' left ear cup is squashed flat, "counting on fingers" is just a wave, the lightning bolt floats beside him.
5. **The seven lesson marks are one body with a different arm pasted on.** Same stance, same tail, same head tilt. Each pose needs its own body language.
6. **The app shows 3D plush renders today** (row 4 of the sheet): fur texture, glossy eyes, toy lighting. At small sizes he turns into a brown smudge. We are going back to flat colour, with the depth coming from flat layers instead of rendering.

## Where he is used

- **Small:** a round profile picture at about 44 to 48px (head and shoulders), and question avatars at about 84px. Ears, mask and tail must read at that size.
- **Medium:** 112 to 280px on app screens and in the first-run introduction, 256px on each lesson page.
- **Large:** milestone moments, the App Store page, and 1080x1920 social videos.
- **Later, animated in Rive:** a blink, ears turning forward while you speak, mouth shapes while he talks. So clean, separate, named layers matter now (see Files).

## Style direction

A buddy, drawn in flat 2D with 3D layers. The vibe board shows the technique on plain shapes.

- **Chunky and rounded.** Build him from a few big, simple, rounded shapes. Silhouette first: if he reads as a red panda as a solid shape at 48px, the shapes are right.
- **Flat colour, no outlines.** Shapes are separated by colour, not by lines. No gradients, no texture, no gloss, no rendered 3D.
- **3D layers.** The volume comes from stacked flat shapes. On each colour, one shadow shape (darker and warmer, bottom right) and one highlight shape (lighter and toward yellow, top left), both with hard edges and clipped inside the base shape. Light always comes from the top left. One of each per colour, no more.
- **Eyes.** Simple ink shapes with one white catchlight in each, in the same spot in every pose.
- **The feel** is close to the friendly flat characters in apps like Duolingo: chunky, round, warm, and easy to read on a small screen. That is a technique and a feel only, never a likeness. He is his own red panda: please don't copy, trace or base him on any existing character, whether a brand mascot or a red panda from a film, show or game.
- Friendly but grown-up. Our people are 16 to 28: chunky does not mean babyish. No giant head on a tiny body, no sparkly eyes. Think a well-made indie app, not a picture book.
- He acts with his ears, eyes and posture more than a big mouth.
- Simple enough to draw the same way thirty times.
- Links on the technique are in `reference/style-links.txt`. They are links only, for the technique.

## Deliverables

Every pose on its own square artboard, at the same scale and on the same ground line, so switching poses never makes him jump in size or position. Props are suggestions; better ideas are welcome.

**1. Character sheet:** front, three-quarter, side and back, with a height guide (how many heads tall) and the palette as hex values.

**2. Five core poses**

| Pose | What it is for | Replaces |
|---|---|---|
| Speaking | Mid-sentence, one paw open. The results screen, his speech bubble, Hostile Q&A (where he asks you tough questions) | demos-speaking.png, demos-onboard-speaking.png |
| Listening | Ears forward, leaning in, eyes on you. Shown while you record; the app leans him in to your voice. **The most important pose.** | demos-listening.png, demos-onboard-listening.png |
| Celebrating | Arms up, eyes happy. Streak milestones, records, a finished lesson | demos-celebrate.png, demos-onboard-celebrate.png |
| Asleep | Curled up in his tail, peaceful, never sad. Empty screens, the page-not-found screen | demos-asleep.png |
| Practising | Holding a stopwatch, ready to time a take | demos-practice.png |

**3. Expression sheet:** about ten heads. Calm, listening, pleased, delighted (eyes closed), quietly impressed (one brow up, small smile), surprised, thinking, sleepy, and a kind "not yet" nod. Plus mouth shapes for talking: closed, open, wide, O, E, M/B/P, F/V. Never sad, angry or crying.

**4. Introduction poses (8), quoted separately.** Shown at 84 to 280px in the first-run walk-through. Speaking, Listening and Celebrating there reuse the core poses.

| Pose | What it is for | Replaces |
|---|---|---|
| Hello | Both paws on his chest, a warm greeting. Also the default profile picture and the Premium screen | demos-onboard-hello.png |
| Wave | One paw up. The first screen, the About page | demos-onboard-wave.png |
| Counting on fingers | Really counting. The age question | demos-onboard-fingers.png |
| Telescope | A rolled-paper telescope to one eye. The goal question | demos-onboard-telescope.png |
| Microphone | Holding a handheld mic. "How much have you practised?" | demos-onboard-mic.png |
| Headphones | Wearing headphones, both cups. "Where does it matter?" | demos-onboard-headphones.png |
| Alarm clock | Holding an alarm clock. Reminder time, the weekly boss | demos-onboard-clock.png |
| Clipboard | Holding a clipboard. "Your plan" | demos-onboard-clipboard.png |

**5. Lesson marks (7), quoted separately.** One per lesson, shown at 256px.

| Lesson | Idea | Replaces |
|---|---|---|
| Filler words | Scissors, snipping out an "um" | demos-unit-filler.png |
| Pace | A pocket watch | demos-unit-pace.png |
| The pause | Paw to his lips, "shh" | demos-unit-pause.png |
| Structure | Stacking blocks | demos-unit-structure.png |
| Compression | Squeezing something big into something small (say it in fewer words) | demos-unit-compression.png |
| Thinking under fire | Steady while something flies at him (a lightning bolt today) | demos-unit-fire.png |
| Weekly boss | Holding a scroll: the week's big challenge | demos-unit-boss.png |

**Optional:** a head-only mark for the app icon and splash screen (demos-side-profile.png today). Quote separately if you do icons.

## Rights

- Full commercial rights to everything delivered: a copyright assignment, or if you prefer, an exclusive, worldwide, perpetual, irrevocable commercial licence.
- That includes the right to edit, recolour, extend, animate (in Rive and elsewhere) and use him anywhere: the app, the website, social media, ads, the App Store, merchandise.
- Where your country has moral rights, your written consent to those edits.
- You are welcome to show the work in your portfolio once it is public, and we will credit you on our site if you would like.

## Process

1. **Rough sketches:** a few directions for his head and body. We pick one.
2. **Clean line art** of the character sheet and poses.
3. **Colour.**

Two rounds of revisions at each stage, and we sign off each stage before the next starts. A short timelapse, or the layered sketch files, showing your process is very welcome: it helps us show people he is hand-drawn.

## No AI

- No generative AI at any step: not for ideas, sketches, poses, references, colour, clean-up, upscaling, vectorising or background removal.
- Ordinary digital tools are fine: Procreate, Illustrator, Affinity, Photoshop, Krita, a tablet. Turning your own sketches into vectors is fine.
- Please don't trace over the current art or put it into any tool. Use it only to see what each pose is for.
- You confirm in writing that no AI was used, and keep your sketch files in case we ask to see them.

## Files

- **Vector source** (.ai, .afdesign or .svg) with separate, named layers: `head`, `ear_l`, `ear_r`, `face_mask`, `eye_l`, `eye_r`, `pupil_l`, `pupil_r`, `lid_l`, `lid_r`, `brow_l`, `brow_r`, `nose`, `mouth`, `body`, `belly`, `arm_l`, `arm_r`, `leg_l`, `leg_r`, `tail`, plus each prop. Ears, arms and tail drawn whole under the body, so they can turn at their roots without a gap.
- **Shading layers:** each part's shadow and highlight shapes on their own named layers, clipped to that part (for example `head_shadow`, `head_highlight`), and the eye catchlights as `catch_l` and `catch_r`, so the shading moves with the part when he is animated.
- If you work in raster, tell us: we need vectors in the end, so say whether your quote includes redrawing them as vectors by hand.
- **SVG** per pose with the same named groups.
- **Transparent PNG** per pose, square, at 2048, 1024 and 512px.
- **Character sheet and expression sheet** as PDF or PNG.
- **Palette** as hex values.

## Your quote

Please quote for:

- **A. The full package:** character sheet, five core poses, expression sheet, palette, eight introduction poses, seven lesson marks, all files and rights.
- **B. A smaller first package:** character sheet plus the five core poses, with palette, files and rights.

Also tell us your price for each extra pose, your timeline, and how you like to be paid. Links to two or three characters you have drawn across several poses help us most.

Thanks,
The Ethos team
contact: reply on the platform you found us on
