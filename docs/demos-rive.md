# Demos in Rive: the brief

> Written for the look before 23 December 2026. DESIGN.md is the one to follow. Demos is drawn in code: components/demos/.

> **Status, 2 Dec (#547):** no money for an animator, so the rig is in code for now. `scripts/vectorize-demos.mjs` traces the flat master into vector (`public/demos-rig/body.svg`, `lib/demos-rig.ts`), and the recording screen bends the vector ears from the voice every frame (`lib/rig-warp.ts`, components/rep/DemosHears.tsx), at any angle and never in steps. Blink and the talking mouth stay as #531 built them. The hop and the nod on the results followed (#548). What a real Rive file would still add: the other poses as one rig, mouth shapes per sound, and the trunk curl. This brief stands for that day.

For the animator building Demos's rig (Eugene quoted one; DECISIONS #527, #530, #531). Ethos is a speaking-practice app: five minutes of speaking a day, measured. Demos is the coach who listens. The rig replaces what the app does in code today (#531) and should feel like a top language-learning app's mascot: flat, quick, alive at small sizes.

## The art

- **The master:** `assets/elephant/master.webp`, and the 18 poses beside it. Flat, no outline, no gloss, no texture.
- **Five colours, no others:**
  - #ff9b42, the base orange
  - #e2742a, the flat shade on the side away from the light, and the inner ear
  - #ffddb0, the cream: belly, the face round the eyes, the tusk, the toenails
  - #ffffff, the eyes
  - #1e1a17, the pupils and the mouth
- **Light:** comes from the top left.
- **Sizes:** he is drawn from 44px (a coin, the face only) up to 340px.

## Layers, separate and named

- **Body:** `body`, `belly`, `arm_l`, `arm_r`, `leg_l`, `leg_r`
- **Head:** `head`, `face_patch` (the cream round the eyes)
- **Eyes:**
  - `eye_l`, `eye_r` (white)
  - `pupil_l`, `pupil_r`, with their glints
  - `lid_l`, `lid_r` (the cream lid with its black lash line; see #531's lids)
- **Brows:** `brow_l`, `brow_r` (shade)
- **Ears:**
  - `ear_l`, `ear_r`, each with its inner shade
  - Each pivots at its root. Bend them: turn more at the top, not at all at the seam with the body. A rigid hinge tears at the trunk tip and the shoulder; see `public/demos-parts/` for the bend the app fakes.
- **Trunk:** `trunk`, with its creases and its tip
- **Mouth:** `mouth` as a set of shapes (below)

## Animations

1. **Idle:** a slow breath, a blink every 4 to 6 seconds, a small ear drift. It must loop invisibly.
2. **Listening:**
   - The ears turn forward and lift with the `voice` input.
   - Pupils on the speaker.
   - A slight lean in.
   - The core of the character: "we're listening".
3. **Talking:** mouth shapes driven by the `mouthShape` input, and a small bob.
4. **Hello** (wave), **celebrate** (arms up, eyes happy, ears flared), **thinking** (eyes up, trunk curl), **asleep**.
5. **Reactions:**
   - **Good:** a hop, used when a recording beats the person's line.
   - **Not yet:** a calm nod. Never sad, never sulking: Demos never guilt-trips (DECISIONS, "Decided against").

**Mouth shapes:** closed smile (the master's), small open, wide open (A), round (O), E, M/B/P closed, F/V, plus smile. Ten is plenty.

## The state machine the app drives

One state machine, `Demos`, with these inputs:

| Input | Type | Driven by |
|---|---|---|
| `voice` | number 0 to 100 | the microphone level while recording (today: `meterLevel`, read by components/rep/DemosHears.tsx every frame) |
| `talking` | boolean | his line being said (components/Talk.tsx `useTalk`) |
| `mouthShape` | number 0 to 9 | the shape for the current sound; the app sends 1 and 2 by amplitude until real visemes exist |
| `pose` | number | 0 idle, 1 hello, 2 celebrate, 3 thinking, 4 asleep |
| `good` | trigger | a recording beat their line |
| `notYet` | trigger | it did not |
| `blink` | trigger | optional; idle blinks on its own |

Blink, breath and the ears must layer over every state (separate layers in the state machine).

## Delivery

- **One file:** `demos.riv`, artboard `Demos`, square.
- **Size:** under 150 KB.
- **No raster images inside:** vectors only, so it stays crisp at 44 and at 340.
- **Wiring:** the app will load it with `@rive-app/react-canvas` in place of `DemosArt` and `DemosHears`.
- **Fallback:** keep the stills for reduced motion and lite graphics (#412). A phone that cannot carry it sees the still, as today.
- **Every pose in use** must exist as a state or a timeline: hello, wave, speaking, celebrate, listening, clock, clipboard, fingers, telescope, mic, headphones, asleep. Props may be separate artboards.
