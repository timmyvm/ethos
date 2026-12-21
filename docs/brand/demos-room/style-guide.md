# The room style, and Demos drawn in it

A style guide for drawing Ethos in the onboarding room's style (`components/room/art/`), and for drawing Demos in that style as hand-written SVG. Part 1 reads the room's code as rules. Part 2 builds Demos to those rules. Part 3 covers what "the whole app in this style" could mean.

**Proof.** The Demos numbers in Part 2 are not guesses. They come from a working build: `proof/demos.js` (hand-typed paths, with small helpers that only mirror a left part to the right, build offset-copy masks and space the tail rings) and `proof/render2.js` (Chromium via Playwright, deviceScaleFactor 2). The sheet `proof/sheet3.png` shows stand, listen and celebrate at 280 px on white, on #121212 and in the dusk sky, the head at 48 and 84 px, and the solid silhouette at 48 and 120 px. Every path below is relative to `/tmp/claude-0/-home-user-ethos/ac48bec4-7cf9-5e1f-9ede-55af1e9b0655/scratchpad/demos-room/`.

**References.** Kurzgesagt is a reference for technique and mood only: flat geometric vector shapes, atmospheric gradient skies, rim light, glow, and depth from layers. Never copy their characters (their birds), their compositions, their logo or any of their frames. Duolingo is the same: technique only (DECISIONS #843). Demos is our own red panda.

---

## Part 1. The room, read as rules

### 1.1 The stage and its layers

- **One stage, 900 x 1600 (9:16), `viewBox="0 0 900 1600"`.** It covers whatever holds it and crops rather than squashes. Anything that matters sits inside x 100 to 800, which every phone from 320x568 to 430x932 shows (390x844 shows x 81 to 819).
- **Three fixed lines:** `HORIZON = 660` (eye level, where the sky meets the far city), `FLOOR_LINE = 932` (window meets floor), `DESK_EDGE = 1000` (the desk's far edge).
- **Every layer is a full-stage SVG that draws past its own edges** (`rect x="-80" ... width="1060"`, towers from x -240), so a tilted layer never shows its edge. `overflow: visible` on each.
- **Layer order, back to front, with parallax travel at full tilt (CSS px):** sky 8, far city 16, mid city 21, near city 26, office (frame, floor, plant) 30, character 34, front (what of him is on the desk) 41, desk 48, pen 64 (plus a 1.5 degree roll). Nearer moves more. A vignette sits on top and does not move: `radial-gradient(150% 100% at 50% 45%, transparent 66%, rgba(8,6,26,0.4) 100%)`. The page behind it is `#191641`.
- **Gradient ids are unique per instance** (`useId()`), so a second scene on the page never shares or blanks them.

### 1.2 The palette, by layer

Depth is value and temperature. Far is lighter, pinker and hazier. Near is darker, cooler and bigger. The nearest props are near-black with one warm glint.

| Layer | Fills (hex, opacity) |
|---|---|
| Sky (vertical linear gradient, y 40 to HORIZON+20) | 0 `#1a1744`, .30 `#33296b`, .52 `#653c8a`, .68 `#a84b8b`, .80 `#e06a73`, .91 `#f99a68`, 1 `#ffcf86` |
| Stars | `#fff4e0`, r 1.8 to 2.6, opacity .45 to .7 |
| Clouds (long pills, height 9 to 16, rx = height/2) | high `#9a4f95` .45 to .55, mid `#b9558e` .5, low `#f2877a` .5 to .6, `#f5a07a` .55 |
| Sun | core `#fff0c9` r 64; halo rings `#ffd894` r 112 @ .20, r 170 @ .12, r 250 @ .08 |
| Far city | `#cf7489`, then a haze gradient `#f6a37f` from 0 at the horizon to .85 at y 820 |
| Mid city | towers `#8a5291`; the tall neighbour `#6c4590`, its lit face `#c96a8c`, floor lines `#5d3b80`; lit windows `#ffd690` .9 (12% of cells); haze `#c76c8c` 0 to .9 over y 760 to 900 |
| Near city | towers `#45387c`, sun face `#5b468f` (the side fifth), dark windows `#3b2f6e`, lit windows `#ffd27e` (20% of cells), rim strip 4 wide `#ff9f7e` .7 |
| Office | frame and ceiling `#16122d`, mullion light `#3c3266` .7, ceiling light line `#4a3d7a` over `#211a3e`; floor `#1d1836`, the sky's reflection band `#33264d` .7, skirting `#120f26`; glass glare: white parallelograms at .04 and .05 |
| Plant | leaves `#2c6b5c` / `#3b8a6c` / `#4fa27b`; pot `#d9744f`, lit face `#f09a6c`, rim `#c4613f` |
| Desk | gradient `#2e2850` to `#221d3f` (.35) to `#141127`; far edge `#5c4d8e`; the sun's streak on the edge `#ffb487` .8; the sun's reflection a trapezoid of `#ff9f7a` fading from .32 to 0 |
| Paper (CV) | `#e9e1d4`, photo block `#c9bcaa`, text lines `#b3a693` |
| Pen | barrel `#191626` with a light line `#4d4768`; cap `#100e1b`, cap line `#3d3856`; gold `#f2b544`, clip `#f6c45a`, clip light `#fde7a8`; nib `#cdd0dc` with its lit half `#eef0f6` |
| Cast shadow | `#06050f` to `#08061a`, opacity .3 to .5 |
| Lit window cells | gx 16 to 20, gy 22 to 26, cell 6x9 to 8x12; chosen by a seeded generator so the city is the same every time |

**The interviewer's palette:** suit `#2f3b72`, shade `#232c5a`, deep `#1c2349`, light `#3a4886`; shirt `#f3efe7`; tie `#e4485d`, shade `#bf3550`; skin `#f2b48a`, shade `#d58c66`, deep `#c27a58`; hair `#1b1626`, shine `#3f3558`; mouth `#7a2a3a`, inside `#4f1726`; chair `#17142b`, panel `#221d3d`; rim `#ffa184`; gold `#f2b544`; shoe `#14111d`; sole `#a9714b`, shade `#7e4f35`, worn `#c28a60`; heel `#382827`, heel line `#4e3936`; shadow `#08061a`.

### 1.3 Construction: no outlines

- **Shapes are separated by colour and value, never by lines.** No `stroke` around a fill anywhere in the room.
- **A stroke is allowed only as a shape-maker.** It is never an outline. Limbs are thick round-capped strokes (sleeves 60 to 72 wide, `stroke-linecap="round"`, `stroke-linejoin="round"`) because a limb is a tube, and a tube is a fat line with round ends. The resting mouth is a 6-wide round-capped stroke.
- **Many small rects go in one path** (`rects()` in `geometry.ts`): windows, floor lines and knuckle creases. That is cheaper than separate elements and keeps the file small.
- **Repeated architecture is generated from typed numbers** (`towerPath` with roof kinds flat, step, antenna, slant, dome and spire). Every number is still chosen by hand. The helper only turns them into paths.

### 1.4 How shadows and highlights are cut

- **A form gets one shadow shape and one light shape, and the shapes are hard-edged.** On the jacket, the shade is a side panel (x 470 to 548, the full height) and the light is a thin band across the shoulder line (`suitLight`). On the face, the shade is one crescent along the jaw. On a sole, it is one crescent plus one worn oval. The pot has a lit face. Each near tower has a lit fifth.
- **Shadow goes on the side and underside away from the key light. Light goes on the top edge.** The shoulder band, the top of the hair (two shine slivers) and the pen's top line all show this.
- **Cut shapes follow the form.** The jaw crescent is the chin curve offset up. The shoulder band is the shoulder curve offset down. A shade shape never looks like a gradient smeared on.
- **The room sometimes shades with translucent overlays** (jaw shade at .5, tie shade at .55, the nose at .8). That works on one base colour. **For Demos, use solid hex only** (see 2.2), because an overlay over two colours gives a third colour no one picked.
- **Far things get almost no shading.** The far city is one flat fill under haze. Detail and shading increase as things come closer.

### 1.5 Gradients: where, and where not

- **Gradients are for atmosphere and light only:** the sky (7 stops, vertical), haze at the feet of each city layer (one colour, transparent to about .85), the desk's dark lacquer (3 stops, vertical), the sun's reflection streak (one colour, .32 to 0), and the vignette.
- **Never on a character, a prop, a building face, a cloud, a window or the sun's halo.** The pen is flat shapes. The halo is flat rings. The towers are flat.
- **A gradient always runs in one direction (vertical) in `userSpaceOnUse`,** so it stays put when shapes move.

### 1.6 Rim light

- **Rim light is a thin warm sliver on the edge facing the sun,** inside the silhouette: `#ffa184` at .22 (the chair's edge, 6 wide) and .35 (the face's sun side), and `#ff9f7e` at .7 on the near towers (4 wide).
- **It is always translucent and always the same warm peach.** It sits on the shadow side of a form when the sun is behind (back light), which is what makes the room look backlit at dusk.
- **The far edge of the desk gets the same treatment:** a 6-high band of `#5c4d8e`, brightened to `#ffb487` (.8) where the sun lines up with it.

### 1.7 Glow, glare and lit things

- **Glow is concentric flat circles at low opacity** (the halo rings: .20, .12, .08 at about 1.75x, 2.65x and 3.9x the core radius). There is no blur filter and no radial gradient.
- **Glare is long thin parallelograms of white at .04 to .05** across the glass. Two is enough.
- **Lit windows are small warm rects** (`#ffd690`, `#ffd27e`), sparse (12% to 20%), with darker unlit cells (`#3b2f6e`) on the near towers only.
- **Stars are tiny cream circles.** They can twinkle (opacity .25 to .85, 3.4 s, alternate).

### 1.8 Cast shadows and contact

- **Cast shadows are long flat polygons in the darkest ink** (`#08061a` / `#06050f`) at .3 to .5, thrown away from the sun (the soles throw down-left, the pen down and away).
- **A contact shadow is a flat ellipse** (rx 40, ry 8 under a shoe, .5).

### 1.9 Edge rounding

- **Built things are crisp.** Towers, mullions, floor bands and window cells have square corners. A tailored suit has sharp lapels and a pointed tie.
- **Body parts are round.** The head is cubic curves with no corners, ears are ellipses, and fingers are pills (rx = half the width).
- **Things you hold are pills or rounded rects.** The pen's barrel is 30 tall with rx 15. Brows are 46 x 12 with rx 6. Clouds have rx = height/2. The pot rim has rx 5. Heels have rx 12.

### 1.10 How the interviewer is built (the room's one character)

Centred on x = 400 and placed at x = 320 (`OFFSET_X = -80`), which leaves the space right of his head open for his bubble.

| Part | Build |
|---|---|
| Head | one skin shape 140 wide x 201 tall (y 416 to 617): a rounded top, straight sides, a soft chin; one jaw crescent in shade at .5; one rim sliver on the sun side at .35 |
| Hair | one shape that caps the head from y 392 and wraps to the temples; two shine slivers in `#3f3558` |
| Ears | ellipse 34 x 52 in skin shade, an inner ellipse 14 x 28 in skin deep |
| Eyes | ink ellipses 19 x 23, centres 68 apart (0.49 head widths), at 51% of the head's height; a white catchlight r 2.6, offset (+3, -5), toward the sun |
| Lids | a skin-coloured rect 38 x 28 over each eye, scaled from its top edge: `scaleY` .12 (alert) to .5 (bored). The lid sets the mood; the eye never changes shape |
| Brows | pills 46 x 12, moved per mood by translate (to 14 px) and rotate (to 14 degrees) |
| Nose | one shade shape at .8, no outline, no nostrils |
| Mouth | at rest, a 6-wide round-capped stroke on a quadratic curve (smug, smirk, frown, flat). Talking: frame A, an ellipse 24 x 14 in mouth-inside; frame B, an open shape with a white tooth band. Sequence A B A rest B A, 75 ms each, 450 ms loop |
| Clothes | jacket base, one shade panel on the sun side, one light band across the shoulders; lapels as shade polygons; tie base plus its far half in shade; white collar points; pocket square a zigzag; buttons are circles in suit deep |
| Arms | fat round-capped strokes, the far arm in shade and the near arm in base or light. A pose swaps whole arm groups (lean, crossed, door) with a fade |
| Hands | a mitten-shaped palm; fingers as pills 10-11 x 17-21; knuckle creases as shade rects 22 x 6; a cuff (shirt rect) and a gold band |
| Soles | shoe silhouette, sole base, one shade crescent, one worn oval at .6, a heel (rect rx 12) with a heel line |
| Chair | two nested rounded shapes (back and panel), a head taller than him, with a rim sliver at .22 |

**Proportions.** Shoulders 296 wide (2.1 head widths). The chair back runs from y 348 to 1080, its top 44 above his hair. He is seated, so the figure reads about 3.5 heads from crown to seat.

**Poses are transforms on named groups, plus swaps.** The body moves about the seat (400, 1000) and the head tilts about the neck (400, 640). Brows translate and rotate, eyes translate to look, and lids scale. Whole limbs swap by fading (`.part` / `.off`). Moves glide on the sheet spring (`--spring-sheet`), and swaps fade (`--duration-base`). There are four moods (idle, listening, unimpressed, verdict), and each is one object of transform strings.

**Idle life:** breathe 4.6 s (up 4 px, scale 1.004); blink 5.3 s (scaleY .12 at 95%); a foot tap 2.8 s (5 degrees); four finger tips that drum, 1.6 s staggered 90 ms (up 5 px, scaleY .82); stars twinkle. Under reduced motion, nothing loops or glides, and poses still fade.

### 1.11 Two things in the room to fix when it is next touched

1. **The light disagrees with itself.** The sun is drawn right of centre (x 632). The interviewer's rim, the chair's rim and every cast shadow agree that the light comes from the right. The near city's lit face is the *left* fifth of each tower, though, and `City.tsx` says "late sun from the left". Move the lit face and the rim strip to the right fifth, or say in a comment that it is bounce light.
2. **Shading by opacity** (the jaw at .5, the tie at .55) is fine on the suit and skin. It is not a pattern for Demos (see 2.2).

---

## Part 2. Demos in the room style

### 2.1 Palette (from the brief, unchanged) plus one scene tone

| Part | Highlight (top left) | Base | Shadow (bottom right) |
|---|---|---|---|
| Coat: head, body, tail base and coat rings | `#EC7F4E` | `#D35E38` | `#B4432A` |
| Cream: ear rims, brow spots, cheek patches, muzzle | `#FFF7EC` | `#F5E8D7` | `#E2CDB4` |
| Dark rust: arms, legs, the underside (chest to legs), ear insides, tail rings and tip, tear marks | `#8A3424` | `#6E2517` | `#521A10` |
| Ink: eyes, nose | catchlight `#FFFFFF` | `#201E1D` | none |
| Mouth | tongue `#E8806E` | `#4A1712` | none |
| Amber: props and accents around him | `#F5C531` | `#E0A800` | `#C27C00` |
| Rim (scenes only) | `#ffa184` at .7, the room's own rim tone | | |

No green and no purple on him: green means earned and purple means Premium. The dusk sky behind him can be purple.

**Two changes from the brief's table, both deliberate and to be logged in DECISIONS when adopted:**
- **The belly is dark rust, not cream.** A real red panda's chest, belly and legs are dark. Drawn as one dark underside that runs from the chest into the legs, it is the strongest red panda signal after the face and the tail. A cream oval belly read as a teddy bear in the proof (sheet `proof/sheet.png`, second figure) and is one of the stock mascot shapes the AI art leaned on.
- **The tail rings are coat and dark rust, with a dark rust tip, not cream.** Cream rings plus a white face read raccoon or lemur at small sizes. The brief itself lists "cream in one pose, dark in the next" as a defect, and this picks one.

### 2.2 The light on him, and how the shading is cut

- **Key light from the top left, fixed on Demos in every scene.** He is a character with his own shading, the same in every pose, so the shading moves with his parts. Scene light is added on top as a rim (below), never by re-shading him.
- **Solid hex only.** Every shade and light shape is filled with that colour family's exact shadow or highlight hex. Opacity is used only for light effects (the rim, glows) and cast shadows.
- **One shadow shape and one highlight shape per part, made by offset copy.** For each part (head, each ear, body, each arm, each leg, the tail):
  - shadow region = the part minus a copy of the part moved up-left. Copy offset `(-22, -26)` for filled parts, `(-12, -14)` for stroke limbs, `(-16, -20)` for the tail. This leaves a crescent on the bottom-right edge.
  - highlight region = the part minus a copy moved down-right. Offset `(+14, +16)` for filled parts, `(+9, +11)` for limbs and `(+11, +13)` for the tail. This leaves a thinner crescent on the top-left edge.
  - In SVG, each region is a `<mask>` (white part, black offset copy). The part's group draws its base, then redraws the same shapes in the shadow tone under the shadow mask, then in the highlight tone under the highlight mask.
- **The shadow crosses markings in their own colour.** Inside the head's shadow region, coat becomes `#B4432A`, cream becomes `#E2CDB4` and the tear marks become `#6E2517`. The terminator is one clean line across the whole face, the way cel shading works. This is what makes it read as 3D layers and not as stickers.
- **Ink parts (eyes, nose) and the mouth take no shading.** They draw after the shading layers.
- **Rim light, in scenes only.** rim region = the part minus a copy moved `(-11, 0)` toward the sun's opposite side (for a sun on the right). Fill it `#ffa184` at .7. **It goes only on parts whose sun-side edge is part of the silhouette**: head, the sun-side ear, body, tail, the sun-side arm and leg. A rim on an edge that sits against another of his parts reads as a seam. In the first proof, a global rim overlay cut a peach line across the arm, which is why the rim lives inside each part's own group. Mirror the offset when the sun is on the left.
- **Why offsets and not hand-drawn crescents:** the crescent scales with the part. At 48 px, the head's shadow crescent is still about 2.5 px wide. Every pose keeps the same light without anyone redrawing it.

### 2.3 The artboard and proportions

- **Artboard 1000 x 1000, centre x = 500, ground line y = 920.** Every pose uses the same artboard, centre and ground line, so switching poses never makes him jump (DECISIONS #233's shared baseline).
- **Standing height: crown y 160 to sole y 922 = 762 units. That is 2.45 heads (head 312 tall).** Ear tips reach about y 95. He is chunky and grown-up: the head is big but sits on a real body, not a babyish one.
- **Head 412 wide at the cheek points, 312 tall.** The body is 304 wide at its widest, so the head is wider than the body. Arm thickness is 80 (0.19 head widths). Leg width is 78. The tail is 128 thick (0.31 head widths).

### 2.4 Head

- **A broad dome with one soft cheek point per side.** It is widest at 68% of the way down (y 374), and the cheek points stand for the ruff of a red panda's face. Exactly one point per side, the same in every pose, never a row of jagged tufts.
- Path (front): `M500 160C598 160 664 214 680 296C686 326 694 350 706 374C676 438 596 472 500 472C404 472 324 438 294 374C306 350 314 326 320 296C336 214 402 160 500 160Z`
- **Draw the left half and mirror it exactly about x = 500.** Asymmetry comes only from pose (a tilt, one brow, one ear). Near-symmetry that is not exact was one of the AI art's tells.

### 2.5 Ears

- **A rounded triangle with a soft apex, set wide on the upper sides of the head.** Each ear leans out 9 degrees at rest (rotate about its root, (392, 226) and (608, 226)). Upright ears made the silhouette read as a cat in the proof, and leaning them out fixed it.
- **Cream base shape, then a dark rust inner shape set toward the base.** This leaves a cream rim about 20 to 30 units wide on the outer edges. The inside reaches the base, so the ear reads as a cup.
- **Drawn whole, under the head,** so it can turn at its root without a gap. The ear is the main acting part: forward (toward the centre, 4 to 14 degrees) when listening, out when delighted, and one ear turned when curious.
- Left ear outer: `M326 270C306 222 296 170 304 134C310 108 332 98 356 108C398 128 432 160 450 204Z`. Inner: `M348 248C336 210 330 172 336 146C366 158 398 182 416 212Z`.

### 2.6 Face mask: the red panda markings

All markings are clipped to the head shape (`clip-path`), so the cheek patches can run off the silhouette's edge. The white breaking the outline at the cheeks is what makes him read as a red panda at 48 px.

| Marking | Build |
|---|---|
| Brow spots | cream ellipses 48 x 28 at (436, 258) and (564, 258), level at rest. These are his brows: they move up to 10 up, never more than 10 degrees, and the inner end never drops below the outer end (the angled spots made the old art look cross) |
| Cheek patches | large cream shapes from under the outer eye to past the head's edge, clipped by the head |
| Tear marks | dark rust highlight `#8A3424` strips from the inner lower corner of each eye down to the corner of the mouth. They widen as they go down and sit in the channel between the cheek patch and the muzzle. Inside the head's shadow region they become `#6E2517` |
| Muzzle | a cream bean 180 wide x 132 tall (y 338 to 470), the bottom 42% of the head, touching the chin |

### 2.7 Eyes

- **Ink ovals 36 x 44 at (440, 316) and (560, 316):** 50% of the head's height, centres 120 apart (0.29 head widths). Calm, not big and sparkly.
- **One white catchlight, r 6, at (-6, -8) from each eye's centre (top left), in the same place in every pose.** The catchlight belongs to the eye group, so it moves when he looks and stays when he blinks. Below 48 px, raise it to r 8 so it survives.
- **No white ring around the eye.** That is a stock vector cliché and an AI tell.
- **Lids are coat-coloured shapes scaled from the top**, as in the room (`scaleY`), for sleepy (.6) and blink (.12). The eye keeps its shape.
- **Delighted:** the eye becomes an upward ink arc, a 10-wide round-capped stroke (`M422 322Q440 300 458 322`). This is the only stroke on his face besides the closed mouth.
- **Look:** the eye group translates up to 6 units. Pupils are the eyes, so there are no separate irises.

### 2.8 Nose and mouth

- **Nose:** an ink rounded triangle, 64 wide, at y 358 to 403. Flat, no nostrils, no shine.
- **Mouth, closed:** an 8-wide round-capped stroke in `#4A1712`, 36 wide, a shallow smile under the nose (`M482 418Q500 430 518 418`). **No philtrum line and no "w" mouth.** That anchor-shaped mouth is a stock mascot cliché the AI art used.
- **Mouth, open:** a rounded D in `#4A1712` with the tongue `#E8806E` clipped in its bottom half.
- **Talking frames,** built like the room's: closed (the stroke), open, wide, O, E, M/B/P (the stroke pressed flat), F/V (open with a cream lip band). A run of frames lasts 75 ms each, as in the room. The mouth stays small: he acts with ears, eyes and posture.

### 2.9 Body, underside and legs

- **Body:** a rounded bean 304 wide, from under the chin (y 430) to y 836, in coat. Its shadow crescent is bottom right and its light crescent top left.
- **Underside:** one dark rust shape from the chest (y 556) down to the body's bottom, widening from 184 to 212, clipped by the body, in the same tone as the legs. It reads as one dark underside with the coat as a mantle over the shoulders and sides. It takes the body's shadow and light.
- **Legs:** two short dark rust columns 78 wide, with round bottoms, centres at x 443 and 557, from y 750 (under the body) to 922. No toes and no pads. Each leg has its own crescents. The underside and legs are the same colour, so they flow together.
- **Contact shadow:** a flat ellipse rx 190, ry 20 under the feet. It shrinks by the lift when he hops (rx 190 minus 1.6 x the lift).

### 2.10 Arms and paws

- **Each arm is one fat round-capped stroke, 80 wide, in dark rust,** from a fixed shoulder (394, 522) / (606, 522) through one control point to the paw. That is the room's sleeve technique. **The round cap is the paw.** It is a mitten, the same in every pose, with no pads, no finger lines and no human fingers.
- When the paw has to hold something, add one small thumb pill in the same colour over the prop. That is the only extra paw shape.
- The shading is the offset-copy recipe on the stroke (the mask uses the same stroke).
- **A pose re-paths the arm** (the control point and paw point). It does not rotate a drawn arm. Example paw positions: hanging (368, 704); paw to chin (570, 470); raised (254, 318), well outside the head's silhouette. In the first proof the raised paws landed inside the head and one arm covered his cheek.

### 2.11 Tail and rings

- **The tail is one fat round-capped stroke, 128 wide, along a spine path.** It starts hidden behind the body (596, 808) and sweeps out and up on one side: `M590 808C680 836 790 826 834 756C860 714 862 664 840 626`.
- **Rings are the same spine stroked again in dark rust with `stroke-dasharray`,** butt caps, the band length = path length / 9. That gives 9 bands, rust on the even ones, band 0 hidden in the body: 4 visible rust rings plus the tip. The rings follow the curve exactly and are always perpendicular to it. A rust circle r 64 at the path's end makes the dark tip.
- **Fewer rings read as a red panda. More read as a tiger-striped sock.** Eleven bands looked busy in the first proof. Keep the curve gentle: a tight curve fans the rings into wedges.
- **Shading:** shadow and light masks of the spine stroke, inside which both the coat stroke and the ring dashes are redrawn in their shadow or light tones. The dash positions line up because the copy is the same path.

### 2.12 The pose skeleton: named groups

Use the brief's layer names so the SVG can move to Rive later. Draw order is back to front:

```
demos
  ground_shadow
  tail            (tail_base, tail_rings, tail_tip, tail_shadow, tail_highlight, tail_rim)  follows body
  leg_l, leg_r    (each: base, shadow, highlight, rim on the sun-side leg)
  pose            the body's transform (lean, hop)
    body          (body_base, belly, body_shadow, body_highlight, body_rim)
    arm_l         behind the head by default
    [arm_r here when it is behind the head]
    prop_back     a prop held behind the near paw
    head          tilt about the neck
      ear_l, ear_r
      face        (head_base, tear_l, tear_r, cheek_l, cheek_r, muzzle, head_shadow, head_highlight, head_rim)
      brow_l, brow_r
      eye_l       (pupil_l, catch_l), lid_l
      eye_r       (pupil_r, catch_r), lid_r
      nose
      mouth       (mouth_closed, mouth_open, mouth_wide, mouth_o, mouth_e, mouth_mbp, mouth_fv)
    [arm_r here when it is in front of the head: paw to chin, shh, telescope]
    prop_front
```

| Joint | Pivot (artboard units) | What a pose may do |
|---|---|---|
| pose (whole body) | lean: rotate about (500, 900); hop: translateY; legs lift with it | rotate to plus or minus 6 degrees; lift to 40 |
| head | rotate about the neck (500, 452) | plus or minus 12 degrees |
| ear_l / ear_r | rotate about (392, 226) / (608, 226) | -14 to +14 degrees from rest |
| arm_l / arm_r | re-path: shoulder fixed, control point and paw move | any; the paw stays a round cap |
| tail | rotate about its root (596, 808), or re-path | swing plus or minus 15 degrees; curl around the feet when asleep |
| brow_l / brow_r | translate | up to 10 up or 4 down; rotate plus or minus 10 degrees, inner end never lower |
| eye_l / eye_r | translate (look) | up to 6 |
| lid_l / lid_r | scaleY from the top | 0 (open) to .6 (sleepy), .12 at mid-blink |
| arm draw order | per pose | `armRFront: true` when the paw crosses the face |

**What never changes per pose:** the head path, the markings, the eye size and catchlight spot, the palette, the light direction, the stroke widths, the ring count, the artboard, the centre and the ground line.

**Three proven poses** (`POSES` in `proof/demos.js`):
- **stand:** level, ears out 9 degrees, arms hanging.
- **listen:** body rotate(-3) about the hips, head rotate(-9) about the neck, ears forward (4 and -6 degrees), brows up 8, eyes look (+4, -2), the right paw at his chin in front of the head.
- **celebrate:** a hop of 34, head rotate(3), ears out 14, both arms up with paws at (254, 318) and (746, 318) behind the head, eyes as happy arcs, mouth open.

### 2.13 Expressions and motion

- Calm (default), listening, pleased (a wider closed smile), delighted (arc eyes, open mouth), quietly impressed (one brow up 10, a small smile), surprised (mouth O, brows up 10), thinking (paw to chin, eyes up-left), sleepy (lids .6), and a kind "not yet" (head tilt 6, closed smile, a slow nod). **Never sad, angry or crying.** Brows never angle down at the inner end, and mouth corners never drop below the mouth's middle.
- Motion uses the room's clocks: blink 5.3 s, breathe 4.6 s (the whole pose group, up 4, scale 1.004). Ears turn forward while you speak (spring). Mouth frames are 75 ms steps. Moves glide on `--spring-sheet` and swaps fade on `--duration-base`. Under reduced motion, nothing loops and poses still fade.

### 2.14 Small sizes (48 to 84 px)

- **Use the head only**, viewBox about `250 60 500 500` for a round crop (`270 70 460 460` square). In the proof it reads at 48 px on white, on #121212 and on a dusk disc (`#33296b`): ears with cream rims, brow spots, eyes, tear marks and the muzzle all survive.
- Keep the shading crescents (they scale with the offsets) and the closed mouth. Drop the rim. Raise the catchlight to r 8 under 48 px.
- **Silhouette test:** fill everything ink at 48 px. It should read as a broad-headed animal with ears out and a thick tail, not a cat. If it reads as a cat, lean the ears further out.

### 2.15 Grounds

| Ground | Contact shadow | Notes |
|---|---|---|
| White `#FFFFFF` | ink `#201E1D` at .12 | coat contrast 3.87, dark rust 10.8 |
| Dark `#121212` | black at .5 | coat 4.84, but dark rust only 1.73: the legs and underside keep their edge through the coat beside them and their highlight crescent. Never let a dark rust part stand alone on the silhouette in dark mode |
| Dusk sky (scenes) | `#08061a` at .5 | keep his **head against the top half of the sky** (`#1a1744` to `#653c8a`, coat contrast 4.3 to 2.1). **Never put coat against `#a84b8b` to `#f99a68`** (coat contrast 1.2 to 1.8, so he disappears). The dark underside, the rust rings and the rim carry his lower half there |
| Terracotta or coral wash | none | never (DESIGN.md principle 9, DemosArt's tone note): his own fur colour hides his edge |

### 2.16 What to keep from the current Demos, and what to drop

**Keep:**
- The palette family, three tones a part (the brief's hexes, unchanged).
- The red panda marking set: cream ear rims, dark ear insides, level brow spots, cheek patches, a cream muzzle, dark legs and arms, a ringed tail.
- The round head and the calm, small smile.
- The pose list and what each pose is for (the brief's tables), and one shared baseline.
- Amber accents (sound arcs, sparkles) drawn *around* him as their own layers, in tokens, never baked into his art (DemosArt already does this).

**Drop (these read as AI-made):**
- Contours that are nearly but not exactly symmetric, and edges that wobble. Draw the left side and mirror it.
- Jagged, different-every-time cheek tufts. Use one soft cheek point per side.
- The white ring around each eye, and the "w" mouth with a philtrum line.
- Paw pads in one pose, finger creases in the next, human fingers in a third. Use one mitten (the round cap).
- No shading at all (the flat 2D set) and plush fur with gloss and toy lighting (the 3D set). Use one crescent of shadow and one of light per part.
- Drifting colours (two different browns, pinkish creams) and cream rings in some poses but not others.
- Baked white backgrounds (the PNGs are RGB with no alpha, which forced the discs behind him).
- One body with a different arm pasted on. Each pose moves the joints in 2.12.
- Angled brow spots that make him look cross.
- Soft, blurred edges from upscaling. Every edge in SVG is exact.

---

## Part 3. What "the whole app in this style" could mean

**Principle: scenes are places, and the UI is paper laid on top.** The numbers are the product, so anything you read, compare or tap stays flat UI as `DESIGN.md` defines it (Lexend, ink taps, sage for earned, plum for Premium). Scenes are for arrivals and moments, the way Demos appears at moments and never as furniture.

### Where scenes go

1. **The door and the room** (exists): the pressure moment.
2. **The first-run introduction:** one scene from the same city at a different time of day (for example, Demos's balcony or rooftop at golden hour), with the camera moving through it screen by screen. The city layers already exist, so this is a new viewpoint, not new art. It replaces the tone discs behind him on those screens.
3. **Milestones** (streak milestones, records, a finished lesson): full-screen moments with the sky, the halo rings behind him, celebrate, and amber sparkles as flat four-point stars. The time of day can step forward with the size of the milestone.
4. **Empty states and not found:** a short night band (the sky's top stops, stars, no sun) with Demos asleep, curled in his tail. It is a stage band at the top of the screen, not the whole screen.
5. **Lesson heroes:** a full-bleed stage at the top of the lesson page (the stage, #368) with Demos and that lesson's prop in amber. The lesson's glyph in lists stays a one-colour glyph (#559).
6. **Hostile Q&A:** Demos at a lectern under one spotlight cone (flat, at .05 to .08, like the glass glare) with rows of empty chairs. No people's faces.
7. **Splash, app icon and profile picture:** his head on a dusk disc (`#33296b`), proven at 48 and 84 px.
8. **Marketing:** App Store frames, the site and social. These are the same scenes, so they are already on brand.

### Where flat UI stays

- **The recording screen.** The prompt is the one thing to read. Demos arrives as the listener when Record is pressed (D50), on the plain ground, with no scene behind the prompt.
- **Results, the glance, transcripts, word sheets, the Log, progress, streak and score numbers, charts.**
- **Settings, account, Help, Terms, Privacy, the paywall and plan sheets.** Plum must mean only Premium, and a dusk sky behind the paywall would blur that.
- **Tab bar, sheets, buttons, chips, lists and cards.** A scene is never inside a card, never behind a list, and never behind a control other than the one bottom bar.
- Lesson glyphs and stat marks keep their current builds. The stat marks (`StatIcon`, 3D objects since #487) could later be redrawn with the same crescent recipe, so the app has one illustration language. That is optional and comes after Demos.

### Readability rules for anything placed on a scene

- **Words sit in a bubble** (white, Lexend, 17 or 20, the tailed SpeechBubble) **or on the scene's darkest band.**
- **White text passes AA only on the top four sky stops** (`#1a1744` 16.8, `#33296b` 12.6, `#653c8a` 8.2, `#a84b8b` 5.2). It fails from `#e06a73` down (3.2, 2.1, 1.5). Ink text passes only from `#e06a73` down (5.1, 7.8, 11.5). **No text straddles the band from `#a84b8b` to `#f99a68`.**
- **Controls on a scene follow the room's pattern:** one dark rounded bar at the bottom, holding the one tap (white, the lightest thing in dark, per #459), above the safe area.
- **Scene colours carry no meaning.** Plants and city greens stay away from earned elements. Dusk purple is sky, and the PremiumMark never sits on it.
- **Light and dark mode:** a scene has its own time of day and does not flip with the theme. In light mode it appears as a full-bleed stage, or as a stage with the card radius (16), so it reads as a window, not as the page.
- **One sun per scene, and everything agrees with it:** Demos's rim, cast shadows, lit tower faces and the reflection on the desk.
- **Weight:** scenes are inline SVG made of flat shapes, with gradients only on sky, haze and lacquer. Parallax only on the room and big moments. Under reduced motion every scene is still.

### Order, if this is taken on

1. Demos's character sheet and the five core poses in this build (stand, listening, speaking, celebrating, asleep, practising), on the shared artboard, with the expression heads.
2. His 48 px head as the profile picture and splash.
3. Swap him into the room's door screen (he is the one face there that still reads AI-made, in its disc, in `v6-room-door-light.png`).
4. The introduction's scene, then the milestone moment, then the empty-state band.
5. Everything else stays flat UI.
