# Demos: the mascot rules

21 Dec 2026. The rules the next Demos rig is built to, each with the check that proves it. They turn two studies in this folder into targets: `duo-principles.md` (what Duolingo's own writing says makes Duo work, read as text only) and `craft-audit.md` (Now, A, B and C measured against those principles). Timothy's reads are binding and each one maps to rules here: "Duolingo style buddy, 2 but 3d layers" and "add shaddows" (rules 8, 9, section 2), "bro he looks fat" (rules 1, 2, 8), "dis guy got a double chin" (rule 3, section 2), "Still his head and body dont match" (rule 1), and "focus on the duo mascot features and capture what makes it looks like a good app mascot then implement those features into us" (all of it).

Duo is a reference for principles only. No number below was measured from, traced from or checked against any Duolingo image. Each number is either measured on our own renders (from `audit/m/checks.txt`, called "now") or set by these rules, with the principle it serves in brackets. Source IDs (S1 to S17) are the ones in `duo-principles.md`.

Where these rules disagree with `../style-guide.md` Part 2 or the rig v2 header in `../final/rig.js`, these rules win. Section 5 lists every change, to be logged in DECISIONS when Timothy adopts a direction.

Paths are relative to `/tmp/claude-0/-home-user-ethos/ac48bec4-7cf9-5e1f-9ede-55af1e9b0655/scratchpad/demos-room/duo/`.

---

## 0. How to measure

- **Artboard** 1000 x 1000, centre x 500, ground line y 920 (unchanged).
- **H**, head height: the crown (ears excluded) to the chin line, which is the bottom edge of the muzzle. About 280 to 310 units on the artboard.
- **W**, head width: the width across the two cheek points.
- **The mass**: head and torso. In direction 1 it is one outline. In directions 2 and 3 it is the head and the torso where they overlap. Measure it on the silhouette with the ears, arms and tail hidden (the audit's `noears-core` renders).
- **Shoulders** and **hips**: the torso's widest row in its top 40%, and its widest row in its bottom 20% above the legs.
- **Standing height**: crown to sole, ears excluded.
- **Left and right** are the viewer's.
- **Lid value**: the share of the eye's height the upper lid covers (0 open, 1 closed).
- **Checks** run on 1:1 renders (one artboard unit = one pixel): `audit/checks.py` (add the new rig to `RIGS` in `audit/audit.html` and to the three measure scripts) and `rules-proof/taper.py`. The IDs S1 to S7, F1 to F7, L1 to L5 and R1 to R4 are the audit's. T1 to T3 are new here (section 2).

---

## 1. The rules

### 1. Head and body are one mass

This fixes "head and body dont match" and most of "fat". [Duo is "a body with wings", "a cylinder with wings", "a chicken nugget with a face": none of the three has a separate head (S2, S10, S12). Audit S3, S4, S5.]

- **One coat outline from the crown to the hips.** Where head and torso are separate shapes (directions 2 and 3), the head overlaps the torso by at least 0.12 H. Both use the same coat base, and the join shows no line, no shadow and no change of colour.
- **No pinch.** From the cheek points down to the shoulders, the silhouette is never narrower than the shoulders. Now the narrowest row under the head is 0.49 to 0.65 of the skull's width, so the head reads as a ball set on a narrower egg. In direction 1 the notch under each cheek point is at most 0.07 W deep, which keeps the narrowest row at 0.86 W or more.
- **Shoulders**, by direction: at least 0.86 W for the one mass, 0.92 to 1.0 W for the coach, 0.65 to 0.80 W for the big-head buddy.
- **No pear.** Hips are 0.88 to 1.0 times the shoulders (now 1.13 to 1.24), and the torso's widest row is in its top half (now 48 to 67% of the way down).
- **One shape is in charge.** The mass is at least 50% of the figure's filled area and at least twice the tail. Now head and body are co-dominant (0.90 to 1.18 of each other). In direction 2 the head alone is 1.5 to 1.8 times the torso.
- **A pose leans, tilts or squashes the mass. It never redraws it.**

### 2. Tall, trim, grown-up proportions

[Timothy rejected the kawaii and childish reads: #527 "I'm not a kids' app", #555 "really childish". Take Duo's simplicity, not his near-all-head build. Audit: about 2.3 heads, legs at least 22%.]

- **Standing height is at least 2.2 H**, so the head is never more than 45% of his height. By direction: one mass 2.4 to 2.6 H, big-head buddy 2.2 to 2.3 H, coach 2.6 to 2.8 H. C today is 1.92 heads with the head at 52% of his height, which is the baby read.
- **Legs show for at least 22% of standing height** (26% for the coach). They attach to the mass. Feet never float free of the legs.
- **The mass is clearly taller than wide** in directions 1 and 3: the height from crown to where the legs leave the mass is at least 1.5 times the shoulders.

### 3. A short lower face, and nothing under the muzzle

This fixes "double chin". [Baby-schema work: a small jaw is the usable part of appeal. Audit F1, F2, F3, F7.]

- **Placement on H, from the crown:** eye centres at 48 to 55% (now 39%), nose centre at 66 to 74%, closed mouth line at 85 to 88% (now 69%). That leaves 12 to 15% of H below the mouth (now 31%). Half height is where an adult's eyes sit (the room's interviewer has his at 51%). The baby read comes from eye size and head size, which rules 2 and 4 cap.
- **The face narrows below the cheek points:** the width at 80% of H is at most 0.90 W (the old jowl index was 0.95).
- **Cream on the lower face is split, never a band.** The tear marks run from each eye's inner lower corner to the bottom edge of the muzzle, so the muzzle and the two cheek patches never join. The muzzle is 0.50 to 0.58 W wide. Cream below the nose line covers at most 15% of the head box (H x W). The old jaw band was full width and 31% of H tall.
- **Under the muzzle there is exactly one edge, cream to coat.** The coat runs 0.15 to 0.25 H below the chin line before the dark underside starts. Never under the muzzle: a shadow crescent, a collar line, a second pale band, or a blaze down the throat (B carries 163 units of cream from the mouth to the chest). Test F3: a colour scan down the centre line from the mouth meets one edge before the underside.
- **The eyes hold the strongest contrast** when the figure is squinted and in grey, not the jaw (F7).

### 4. Eyes that carry the mood

[Duo: "his big eyes make his expressions clear" (S12), a catchlight at the top left of each pupil (S4), and Lily's expressions tuned down when wide eyes made people say "This feels weird" (S14). Audit F4.]

- **Ink ovals, #201E1D**, 26 to 30% of H tall (now 23%), with a width 0.80 to 0.85 of their height. Never taller than 30% of H: bigger eyes read as a baby, or as Duo.
- **Wide-set inside the mask.** Centres are 0.46 to 0.52 W apart, and the gap between the eyes is at least 1.2 eye widths. This is our own spacing, not Duo's "imaginary third eye".
- **One white catchlight per eye.** Its radius is 0.17 to 0.20 of the eye's width (0.28 below 48 px). Its centre sits about a fifth of the eye's width left of the eye's centre and a fifth of its height above. It stays in that spot in every pose. No sclera, no white ring, no iris, no second sparkle.
- **Looking:** the eye and its catchlight move together, up to 0.08 W. When he looks at something, the eyes sit off centre toward it.
- **The eye keeps its shape; the lids carry the mood.** A coat-coloured upper lid sets the lid value: 0.1 to 0.2 relaxed, 0.3 focused or sceptical, 0.6 sleepy, 1 for a blink. For a smile the cream cheek pushes up from below, covering up to 0.3 of the eye. Happy eyes and closed eyes are filled crescents with round ends, never strokes ("no lines", rig v2).
- **Test F4:** with the mouth hidden, at least 8 of the 10 expressions in rule 13 read as different feelings at 96 pt, and at least 6 at 48 pt. Now the eight cells of `audit/eyes.png` show three different faces.

### 5. Brows that act

[AnimSchool: "the eyebrows are the main driver of the emotion", and the lids back them up. DreamWorks on Po: big brows for a pliable, expressive face. Audit F5.]

- **The cream brow spots are his brows.** Each is at least as wide as the eye and 0.40 to 0.50 as tall as it is wide. Each sits at least 0.04 H above the eye's top, with at least 0.15 H between the crown and the brow's top.
- **Each brow moves on its own:** it travels ±0.07 H (about ±20 units) and rotates from 10 degrees with the inner end down (focused, determined) to 25 degrees with the inner end up (concerned, surprised). More than 10 degrees with the inner end down reads as cross, so it is never used. This replaces the style guide's rule that the inner end never drops, which made determined and worried faces impossible. Now the brows rise 0 to 9 units and do not rotate.
- **Brows and lids never contradict.** Inner ends up go with lids at 0 to 0.2. Inner ends down go with lids at 0.2 to 0.35.

### 6. A red panda in silhouette, not a cat

[Duo: silhouette first; "if the overall shape is not appealing, then the details within that shape can't compliment it successfully" (S3). Exaggerate key details "almost to the point of caricature" (S1). Disney silhouette sheet. Audit S1, S2: all four options read as a cat today.]

- **Ears are broad and round, set on the upper sides of the head, not on top.** The base is 0.30 to 0.36 W wide. The height from root to tip is at most 0.85 of the base width, and the tip radius is at least 0.30 of it. At rest each ear leans out 15 to 25 degrees from vertical (the style guide's 9 degrees still read as a cat). A cream rim shows on the outer edges, 0.08 to 0.12 of the base width wide, and the dark-rust inside reaches the base.
- **One soft cheek-ruff point per side**, at 62 to 70% of H, breaking 0.04 to 0.07 W out of the skull's curve. The cream cheek patch runs off the outline there. Exactly one point per side, and no jagged tufts.
- **A bushy tail.** It is widest in its middle third, at 0.45 to 0.55 W (now 0.28 to 0.38 W), and tapers to a round dark tip. It shows four or five dark-rust rings plus the tip, each ring square to the tail's spine. He carries it low and out to one side, clear of the body for at least 60% of its length in every pose except asleep.
- **Test S1:** show the 48 pt silhouettes to five people cold. At least three say red panda, and none says cat. **Test S2:** the head's silhouette alone at 32 pt shows the ear lean and the cheek points.

### 7. Few shapes, with rhythm in their sizes

[Duo: "very few cleverly placed vector shapes", "the fewest details needed to get the point across", "a strategic variety of shapes and sizes" (S1). Disney: "Know where one shape starts and where another ends."]

- **Exactly eight silhouette parts:** the mass, two ears, two arms, two legs and the tail.
- **At most sixteen face marks:** 2 ear insides, 2 brows, 2 eyes, 2 catchlights, 2 cheek patches, 2 tear marks, the muzzle, the nose, the mouth, and the tongue when the mouth is open. The body marks are the underside, the tail rings and the tail tip.
- **Shading is one shadow shape and one highlight shape per form** (section 2), and nothing else.
- **Size rhythm:** one big shape (the mass, at least 50% of the filled area), two mid ones (the tail at 15 to 25%, the ears together at 5 to 9%), and the rest small (no face mark over 4% of the figure). No two unpaired parts come within 10% of each other's area, because equal parts read as a plush toy.
- **The cut test:** a shape that changes neither the silhouette nor the expression goes. These are never drawn: a neck, jowls, a collar, a bib, a belly oval, fur texture, extra tufts, toes, claws, pads, finger lines, nostrils.

### 8. Thirteen colours, each tone with one job

[Duolingo's brand colours "are taken directly from our mascot", and grey "appears lifeless and cold" (S16, second-hand). The #843 palette. Audit L3.]

- **On him, exactly these thirteen:** coat #EC7F4E / #D35E38 / #B4432A, cream #FFF7EC / #F5E8D7 / #E2CDB4, dark rust #8A3424 / #6E2517 / #521A10, ink #201E1D, white #FFFFFF (catchlights only), mouth #4A1712, tongue #E8806E. Amber is for the props he holds and the marks drawn around him, never part of him. Never on him: green (it means earned), purple (it means Premium), grey, gradients, opacity on his own fills, blur.
- **Each tone does one job.** The middle tone of each family is the only flat fill. The light tone appears only inside a highlight region, and the dark tone only inside a shadow region. So the underside, arms, legs, ear insides, tear marks, tail rings and tail tip are all #6E2517. Now the highlight #8A3424 fills the vest in Now and the belly and limbs in A, B and C, and in A the near arm and the belly are the same hex (1.00:1).
- **A colour layout that slims.** The coat runs like a mantle from the crown over the shoulders and down the sides. The dark underside starts 0.15 to 0.25 H below the chin line and covers 0.45 to 0.55 of the torso's width. Its top edge is level or dips in the middle, and its sides run parallel or narrow as they go into the legs. Never a dome: the domed patch low on the belly reads as a pot belly. No cream anywhere on the torso.

### 9. "2D with 3D layers": light from the top left, one crescent of shadow and one of light per form

[Timothy, #843 and "add shaddows". duo-principles section 6. Audit L1, L2. Section 2 holds the full system.]

- **Key light from the upper left**, 30 degrees above horizontal, fixed on him in every view and scene.
- **Each form gets one shadow and one highlight.** The forms are the mass, each ear, each arm, each leg and the tail. Each gets one hard-edged shadow crescent on the side away from the light and one highlight crescent on the edge facing it. Markings change to their own family's tones inside those regions and are never shaded on their own.
- **Share of each form's area:** the mass has 10 to 18% in shadow and 4 to 8% in highlight. Ears, limbs and tail have 15 to 30% in shadow and 5 to 12% in highlight. Now 0.4 to 3.4% of the coat and 0% of the cream is in shadow.
- **Never a straight strip down a part (T1).** Never a crescent under the muzzle, along the jaw or round the belly (T2, F3).

### 10. Limbs: tucked at rest, outside the outline when they act, never twins

[Duo's limbs are minimal shapes that never compete with the mass (S10). Disney: actions in front of the body "might get lost in the overall silhouette". Animator Island: avoid twinning. Audit S6, S7.]

- **Arms are tapered tubes**, 0.18 to 0.22 W wide at the shoulder and 0.15 to 0.18 W at the wrist, ending in a round mitten paw 1.15 to 1.3 times the wrist's width. No fingers, pads or claws. A paw gets one thumb pill only when it holds a prop. Each arm roots on the side of the mass, 0.15 to 0.25 H below the cheek point, and runs 0.8 to 0.95 H from root to paw tip (up to 1.05 H for the coach).
- **At rest** an arm lies along the side with the paw at hip height, breaking the outline by at most 0.1 W, so the mass stays in charge.
- **A gesture reads in silhouette:** the paw, or the elbow, clears the outline by at least 0.15 W. Listening: the paw is raised beside the head, by the ear. Thinking: the paw goes to the chin with the elbow out past the outline. Now the listening paw sits inside the outline and vanishes.
- **No twinning.** In every pose the two arms differ by at least 15 degrees at the shoulder or the elbow, and either the mass leans or the head tilts by at least 3 degrees. Celebrating has one arm high and the other bent, not two arms up. Now neutral and celebrating are twinned (arms "up 116, fore 154" against "up 116, fore 150").
- **Legs are columns** 0.22 to 0.26 W wide with round feet, always attached. A hop lifts both feet level.

### 11. The mouth is small and is its own set

[Duolingo drew "20+ mouths" per character, as their own state set running beside the body (S5). Audit R2.]

- **Closed:** a filled crescent in #4A1712, 0.14 to 0.18 W wide, with its corners never below its middle. Never a "w" mouth, a philtrum line or a stroke.
- **Eight frames now**, each drawn to the same width and placement: closed, open, wide, O, E, M/B/P, F/V and smile. Later, twelve: delighted and concerned versions of open and closed. Open frames are a rounded D with the tongue (#E8806E) clipped into the bottom half, and they may drop the muzzle's bottom by up to 0.06 H.
- **Frames step every 75 ms**, as in the room. The mouth acts last: lids, brows and ears come first.

### 12. One rig: same parts, fixed joints, idle life

[Duo "is designed to be more easily animated", which let Duolingo "put him in more places throughout the app" (S10). Lily's head and body states combine (S14). Audit R1, R4.]

- **Every pose uses the same named parts** (the style guide's 2.12 names) and only moves them. The mass outline is one typed path and is never redrawn for a pose.
- **Joints:**
  - Whole figure: leans ±8 degrees about the feet. The mass squashes or stretches by at most 4% (0.4% for a breath).
  - Face, in direction 1: the face group (brows, eyes, lids, cheek patches, tear marks, muzzle, nose, mouth) slides on the mass, up to 0.10 W sideways and 0.05 H up or down, and turns up to 8 degrees about the nose. The ears follow at half that.
  - Head, in directions 2 and 3: tilts ±10 degrees about a pivot inside the overlap.
  - Ears: ±15 degrees about their roots.
  - Arms: re-pathed from fixed shoulders.
  - Tail: ±15 degrees about its root.
- **Idle life:** a blink every 5.3 s, a breath every 4.6 s, a brow flick, an ear twitch, and a slow tail sway of ±4 degrees. Under reduced motion, nothing loops.
- **Turnaround (R4):** a front, three-quarter and side view drawn from the one rig put the ears, the mask and the tail in agreeing places.

### 13. Ten expressions, tested before the design is locked

[Duo's redesign tried "all kinds of expressions and poses" before it was locked (S12). The old owl had only a "happy state and crying state" (S10). Audit R3. Now: 7 poses, 3 faces.]

Each direction draws all ten before Timothy picks. The pick is the direction whose mass and face hold up across all ten, not the one with the best single pose. The intensity is grown-up: wide eyes only for real surprise. Never sad, angry, crying, guilt-tripping or menacing.

| Expression | Brows (inner end up is +) | Lids and eyes | Ears (from rest) | Mouth | Body |
|---|---|---|---|---|---|
| Neutral | level | lids 0.15 | rest | closed | level, weight on one leg |
| Listening | up 0.03 H, +8 deg | lids 0.1, looking toward the speaker | forward 10 deg | closed | face tilt 6 deg, paw by the ear |
| Speaking | lift 0.03 H on stressed words | lids 0.1 | rest | frames | one open paw outside the outline |
| Delighted | up 0.05 H, +10 deg | happy crescents | out 8 deg | wide | hop of at most 0.1 H, one arm high |
| Proud of you | up 0.03 H, level | cheek pushes up 0.25 | out 5 deg | smile | chest up, lean back 3 deg, paw at the chest |
| Thinking | one up 0.06 H, the other down 0.02 H at -6 deg | looking up and to one side by 0.06 W | one ear turned 12 deg | M/B/P, off centre | paw to the chin, elbow out |
| Concerned (an honest low number) | +20 deg, up 0.03 H | lids 0.15 | down 10 deg | closed, flat | face tilt 4 deg |
| Surprised | up 0.07 H, +10 deg | lids 0 | up 5 deg | O | lean back 4 deg |
| Determined | -8 deg, down 0.02 H | lids 0.3 | forward 8 deg | closed, flat | lean forward 4 deg, paws at the chest |
| Asleep | relaxed, down 0.02 H | closed crescents | low and out | closed | curled in the tail |

Once these ten pass, an eleventh is "not yet" (unconvinced but kind): one brow up 0.05 H, the other at +6 degrees, lids at 0.2, a closed mouth with one corner up, a 6-degree tilt and a slow nod.

### 14. Minimum sizes and grounds

[Duolingo frames art for "a really small screen" (S1). Mailchimp's 2018 refresh, as reported, retuned Freddie to read at any size. Audit F6, L4, L5. Style guide 2.15.]

- **Full figure:** at least 48 pt tall, where the silhouette reads. The face needs 96 pt to act.
- **Head crop** (ears, mask, eyes): 24 to 48 pt. Under 24 pt, Demos is not used. At 24 pt every face mark separates: the brow spots are at least 1.5 pt tall, and each tear mark starts below a coat gap of at least 0.25 of the eye's width, so it never merges with the eye. Now the brow spots vanish at 24 pt and the tear marks smear into the eyes.
- **Separation:** a part lying over another part has at least 1.5:1 contrast with what is behind it, or its own shadow edge where they meet. #6E2517 on coat is 2.80:1 and on coat shadow 1.95:1. Now the near arm on the belly in A is 1.00:1.
- **Grounds:**
  - White and light grounds: coat is 3.87:1 on white.
  - #121212: coat is 4.84:1, but #6E2517 is only 1.73:1. Every dark-rust part on the silhouette shows its #8A3424 highlight along its lit edge (2.32:1).
  - The dusk scene: only with his head against the top half of the sky.
  - Never on a terracotta or coral wash.

### 15. See him finished, at size, every round

[Duo went through months of iterations, and the team needed "to see him in his completed form to really know if he was the right direction to go" (S3).]

Every round ships one sheet with:
- the full figure in colour at 48, 120 and 280 px, on white, on #121212 and in the room scene;
- the 48 pt silhouettes;
- the head at 24, 32 and 48 pt;
- the ten expressions with the mouth hidden;
- before and after, side by side;
- `checks.py` and `taper.py` re-run, with the numbers next to each of Timothy's four reads: fat (S5 and the underside), double chin (F1 to F3), head and body (S3, S4), shadows (L1 to L3, T1 to T3).

A rule that fails is fixed before the sheet goes to him.

---

## 2. The shading system

### Light and tones

- **The key light comes from the upper left, 30 degrees above horizontal**, as a vector toward the light of (-0.87, -0.50). It is shallower than 45 degrees on purpose: shade falls on the right side of each form more than under it, which keeps it off the chin and the belly.
- **Three tones per family.** The base fills the form, the highlight tone fills the highlight region and the shadow tone fills the shadow region. Ink, white, mouth and tongue are never shaded and draw above all the shading.
- **Solid hex and hard edges only.** No gradient, no blur and no opacity inside him.

### The cut: a lens, not an offset copy

- **Shadow region = the form ∩ a shade ellipse.** The shade ellipse is larger than the form and centred below and to the right of it, outside it. Place it so its edge crosses the form as one smooth curve that bows toward the light. The region's outer edge is the form's own outline. Its inner edge, the terminator, is the ellipse's arc.
- **Highlight region = the form minus a lit-core ellipse.** The lit-core ellipse is large and centred inside the form, a little right of and below its centre, so it covers the whole form except a sliver along the top-left edge.
- **In SVG**, each region is a `<mask>` in `userSpaceOnUse`: a white ellipse for the shadow, and the white form with a black core ellipse for the highlight. The form's group draws its base, then the same shapes in shadow tones under the shadow mask, then in highlight tones under the highlight mask. The ellipses are typed numbers stored with each form.
- **The ellipse belongs to the light, not to the part.** When a part turns more than 10 degrees (a raised arm, a tilted head), re-place its ellipse so the shadow stays on the side away from the light.
- **Why not the style guide's translate-only offset copy.** On a straight run (the sides of the mass, a limb, a leg) it cuts a strip of constant width. Along any bottom edge it cuts a band: the chin crescent, or a band under the belly. The proof is `rules-proof/side.png`: the left half is the offset copy and the right half the lens, on the same bare shapes. It was rendered by `rules-proof/proof.html` through Playwright at deviceScaleFactor 2. The offset's side shadow holds 22 ±1 units wide from y 420 to 680, while the lens crescent runs 15, then 60, then 22. Both put about 10% of the mass in shadow (10.3% and 10.0%), so area share alone cannot tell them apart. T1 can.
- **This overrides `duo-principles.md` section 6**, which proposed "a straight-ish band" down the torso's far side. That band is the strip this system bans.

### The tests

- **T1, no strip.** Run `rules-proof/taper.py` on each shadow running down a side. It reports two numbers:
  - Even run: the longest stretch of rows whose widths stay within a 1.2 ratio. It must be at most 45% of the shadow's length.
  - Ends: the mean width of the first and last 10% of rows. It must be at most 0.5 of the widest row.

  The lens proof gives 40% and 0.32. The offset strip gives 67% and 0.63, so it fails.
- **T2, no bottom run.** No shadow runs along a form's bottom edge for more than 25% of the form's width. No shadow tone touches the band from the mouth line to 0.25 H below the chin line, except where the mass's own side crescent passes outboard of the muzzle.
- **T3, one clean terminator.** Each form has one smooth terminator with no corners or wiggles, and it never crosses an eye, a brow or the nose.
- **L1, L2 and L3** are the shares in rule 9 and the jobs in rule 8.

### Per form

| Form | Shadow (side away from the light) | Highlight (edge facing it) | Tones inside the regions (shadow / highlight) |
|---|---|---|---|
| Mass (direction 1) | One crescent down the right side, from the right temple (starting no higher than 0.25 H below the crown) to above the right hip. It is widest at the upper torso, 0.16 to 0.20 W, and covers 10 to 18% of the mass. The terminator stays outboard of the right eye and brow. It may take the right cheek patch, the right tear mark, the right edge of the muzzle and the right edge of the underside. It never curls under the hips or the chin. | One crescent over the crown and the upper left of the head, from the left ear's root to the left cheek point, widest at 0.08 to 0.12 W, covering 4 to 8% of the mass. It never runs down the torso's left side. | coat #B4432A / #EC7F4E; cream #E2CDB4 / #FFF7EC; tear marks and underside #521A10 / #8A3424 |
| Head and torso (directions 2, 3) | The same crescent, cut across both as one form (one shade ellipse, one mask over both), so the terminator runs unbroken from cheek to hip. No shadow where the head overlaps the torso. | On the head only. | as above |
| Muzzle | None of its own. Only the mass's crescent may cut its right edge. | One small crescent on its top left, at most 10% of the muzzle. | cream #FFF7EC |
| Each ear | A crescent on its right edge, 15 to 25% of the ear. | A crescent on its top-left edge, 5 to 10%. | rim #E2CDB4 / #FFF7EC; inside #521A10 / #8A3424 |
| Each arm | A crescent on the side away from the light, widest at the elbow or mid-forearm and tapering to nothing at the shoulder and the paw, 15 to 30%. | A sliver on the lit edge from the shoulder toward the elbow, 5 to 12%. | #521A10 / #8A3424 |
| Each leg | A crescent on its right edge, widest at mid-leg, 15 to 30%. The foot is part of the leg. | A sliver on its left edge, 5 to 12%. On #121212 it runs the full length of the silhouette edge. | #521A10 / #8A3424 |
| Tail | One crescent along the underside of its curve, widest in the middle third and tapering at the root and the tip, 15 to 25%. | One sliver along the top of the curve, 5 to 10%. | coat #B4432A / #EC7F4E; rings and tip #521A10 / #8A3424 |
| Eyes, catchlights, nose, mouth, tongue | none | none | drawn above all the shading |

### What is never drawn, and the two light effects outside him

- **No cast shadows between his own parts.** None under the head, the muzzle or a paw. None where an arm crosses the body or the body covers the tail root or the legs. Parts separate by tone and by their own crescents (rule 14's 1.5:1). This drops rig v2's occlusion shadows (head on chest, arm on body, body on tail and legs, muzzle on cheek), which drew the chin crescent.
- **Ground shadow: one flat pill.** It is a rounded rect with rx half its height, 0.06 H tall, and runs from 0.1 W outside one foot to 0.1 W outside the other. It is solid #E2CDB4 on white and light grounds (1.54:1 on white), black at 0.5 on #121212, and #08061A at 0.5 in the dusk scene. Never a neutral grey ellipse, which is what he stands on now. When he hops, it narrows by 1.6 times the lift.
- **Rim light, in scenes only.** The style guide's 2.2 rim (#FFA184 at 0.7, on the silhouette edges facing the scene's sun) is added over him and never re-shades him. Cards get no rim, because the highlight crescents do that job. Rig v2's all-round card rim is dropped.

---

## 3. Never copy Duo

These would make Demos read as a Duo knock-off. Check every sheet against them.

1. **Duolingo green**, anywhere on him, on his props or on the ground he stands on. That includes any green-and-white mascot treatment. He has no green at all, and green means earned in Ethos.
2. **Any owl or bird trait.**
   - A beak, or a nose that reads as one. His nose is a small ink rounded triangle low on a cream muzzle, at 66 to 74% of H, never between the eyes.
   - Feather tufts at the brows or the crown.
   - Wing-shaped arms, or half-disc limbs tucked behind the body.
   - A pale belly patch or a feather pattern, and feathered edges anywhere.
3. **Duo-style eyes:** large white discs with pupils inside, eyes that fill the top half of the face, eyes set close at "third eye" spacing, or brow shapes taken from his face. Demos's eyes are ink ovals in a red panda mask, 26 to 30% of H tall and wide-set.
4. **Duo's build:** a squat one-piece block or near-all-head figure with feet under it and no legs, detached or floating feet, or a cylinder with two points on top. Direction 1 is the closest to this. It keeps four guards Duo does not have:
   - visible legs, at least 22% of his height;
   - cheek points that break the outline;
   - ears leaning out from the sides of the head;
   - the ringed tail in every pose.
5. **His poses:** the mid-jump with one angled foot, wing flaps or wing-like arm spreads, or any pose recognisable from Duolingo's art or ads. Demos's poses come from his job: listening, pointing at a number, counting down, nodding at a recording.
6. **His persona:** the guilt trip, crying at the user, menace, the "unhinged" meme voice, threats about a streak. These also break Ethos's rule never to manufacture insecurity.
7. **His specific shapes.** No copying his eye, beak or feather shapes, his proportions or head-to-body ratio, or the way his mouth frames are drawn. The principles are shared craft: one mass, expressive eyes, few rounded shapes, a range of moods, one rig. The shapes are ours, drawn from the red panda.
8. **Any Duolingo image in our files, sheets, prompts or tool inputs**, including as a comparison placed beside Demos. Also no lookalike UI around him: no green progress bars, no Duolingo-style rounded bold type in his bubbles (his voice is set in Lexend).

**Check:** show the 96 pt expression sheet to the same cold-read panel as S1. If anyone says "Duo", "Duolingo" or "owl", find what caused it and fix it before the sheet goes to Timothy.

---

## 4. Three directions, and where each one starts

All three share one new head, built first to rules 3 to 5. A, B and C all reuse Now's head (eye line at 39%, chin at 31%, jowl index 0.95, the same brows and the same shading), so none of them passes F1 to F5 or L1 to L3 as it stands. Build the head once, then each body, then each direction's ten-expression sheet (rule 13).

| Direction | In one sentence | Start from | Why, from the audit |
|---|---|---|---|
| 1. One mass | Head and torso are one coat outline, widest at the cheek ruff and tapering to the hips, with the face on its upper half, legs below and the ringed tail out to the side: a trim, upright red panda drawn in one stroke, 2.4 to 2.6 H tall. | **A** (one shape) | It is the only option whose body starts inside the jaw. It has the least neck pinch (0.65, against B's 0.55 and C's 0.49) and the body closest to its head's width (0.91 of the skull). Keep its torso idea and pose table. Replace its head, its domed belly, its #8A3424 fills and its shading. |
| 2. Big-head buddy | A head that is clearly in charge, 1.5 to 1.8 times the torso's area, overlapping a small bean torso so no neck ever shows, on short legs with the big tail, kept grown-up by a short muzzle, calm eyes and 2.2 to 2.3 H of height. | **C** (chibi) | It is the only option with one dominant shape (1.76 times the next; the head is 42% of the area). Bring the head from 52% of his height to at most 45%, overlap it 0.12 H into the torso (the neck is 0.49 today), and delete the 8-unit coat-shadow crescent under the muzzle. This direction carries the most risk of the "childish" read (#527, #555), so cold-read it for that first. |
| 3. The coach | The tallest build, 2.6 to 2.8 H: a long, trim coat mass with level shoulders as wide as the cheeks, longer legs, and arms long enough that a pointing paw clears his outline, standing upright with a slight forward lean, like the one running the session. | **A** (one shape) | It is the tallest option (2.48 heads) with the broadest shoulders for its head: about 0.76 of its skull's width, against 0.67 for B and 0.57 for C (body/skull divided by hips/shoulders). Its arms root below the shoulder slope, which leaves room to gesture. |

**B (one colour) is the starting point for none.** Its masses match Now's (head 32%, body 28%, tail 20%). Its neck pinch is the second deepest (0.55), and its pear is the worst (hips 1.24 times the shoulders). Its one distinct idea, the cream blaze down the throat, is what rule 3 bans, because it carries the chin into the chest. Its other idea, coat running from the head over the shoulders, is already in A.

---

## 5. What these rules change in the style guide and rig v2

| Where | Was | Now |
|---|---|---|
| style-guide 2.2 | offset-copy crescents per part; rim on cards | lens cut (section 2); markings still change tone inside the regions; no cast shadows between parts; rim in scenes only |
| style-guide 2.3, rig v2 body | 2.45 heads, the head wider than the body; a pear body with hips 1.3 times the chest and the head sunk into the chest with a chin shadow | rules 1 and 2, by direction |
| style-guide 2.5 | ears lean out 9 degrees | 15 to 25 degrees, with the ear numbers in rule 6 |
| style-guide 2.6 | the brows' inner end never drops; tear marks #8A3424 from eye to mouth corner; muzzle is the bottom 42% of the head | rule 5; tear marks #6E2517, running to the muzzle's bottom edge (rules 3, 8); muzzle 0.50 to 0.58 W wide, chin 12 to 15% of H below the mouth |
| style-guide 2.7 | eyes 36 x 44 (14% of head height) at 50%; delighted eye a stroke | 26 to 30% of H tall, at 48 to 55%; delighted eye a filled crescent |
| style-guide 2.9 | bean body; underside widening from 184 to 212 as it goes down | rules 1 and 8: the underside keeps parallel sides or narrows, and its top is never a dome |
| style-guide 2.10 | arm 80 wide (0.19 W) | kept inside 0.18 to 0.22 W; gesture and no-twinning rules added (rule 10) |
| style-guide 2.11 | tail 128 thick (0.31 W) | 0.45 to 0.55 W at its widest; four or five rings kept |
| style-guide 2.12 | head tilts about the neck | direction 1 slides the face on the mass (rule 12) |
| style-guide 2.15 | contact shadow ink at 0.12 on white | a #E2CDB4 pill |

---

## Files

- `demos-mascot-rules.md`: this file.
- `rules-proof/proof.html`, `rules-proof/shoot.js`: the shading-geometry proof (a bare mass and an arm, not Demos), with `node shoot.js <out.png> "mode=lens|offset" [dsf]`.
- `rules-proof/side.png`: the offset copy (left) against the lens cut (right).
- `rules-proof/taper.py`: test T1. Run it as `/usr/bin/python3 -I taper.py <1to1.png> <shadow-hex> <x0> <x1> <y0> <y1>`.
- `audit/`: the audit's renders, checks and sheets. The F, S, L and R checks run from there.
