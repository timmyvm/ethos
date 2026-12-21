# Demos craft audit: what makes an app mascot work, and where Now, A, B and C stand

21 Dec 2026. Scope: Timothy's ask, "focus on the duo mascot features and capture what makes it look like a good app mascot then implement those features into us", read with his earlier calls, all binding: "add shaddows", "bro he looks fat", "dis guy got a double chin", "Still his head and body dont match". This file is step one: the principles, the checks they turn into, and a measured audit of the current rig (Now, `final/rig.js`) and the three options (A one-shape, B one-colour, C chibi). Step two, building the features into Demos, is specified in section 6.

Duolingo was read as text only (their blog and an interview). No Duolingo image was opened, saved, traced or fed to any tool, and nothing below describes Duo's drawing beyond what their own words say.

Every path below is relative to `/tmp/claude-0/-home-user-ethos/ac48bec4-7cf9-5e1f-9ede-55af1e9b0655/scratchpad/demos-room/duo/`.

---

## 0. The short version

1. **The three options cannot fix what Timothy saw, because they share everything he reacted to.** A, B and C use the same head drawing as Now (only scaled: eye line 39%, mouth 69%, chin 31% below the mouth in all four), the same pose table, the same tail, the same brows and the same shading model. They differ only in the torso's width and colour layout. In silhouette, Now, A and B are near-identical (`audit/silhouette.png`).
2. **"Double chin" is measured, not a matter of taste.** The jaw below the mouth is 31% of the head's height and is one full-width cream band; the skull is still 95% of its full width three quarters of the way down (jowls); and under that band sits a second shape: a shadow crescent (Now, A, C) or a cream blaze that carries the chin down the chest (B) (`audit/chin.png`).
3. **"Fat" is measured too.** Every torso is a pear: hips 1.13 to 1.24 times the shoulders, widest 57 to 67% of the way from chin to seat in Now, A and B (48% in C), with a domed dark patch low on the belly that reads as a pot belly (`audit/proportions.png`).
4. **"Head and body don't match" is a neck pinch plus two co-dominant masses.** The narrowest row under the head is 0.49 to 0.65 of the skull's width, so the head reads as a separate object set on a narrower egg. And in Now, A and B the head and body are about the same size (area ratio 0.90 to 1.18), so neither is in charge.
5. **"Add shadows" was never done.** The brief's "one shadow and one highlight shape per colour" measures as 0.4 to 3.4% of the coat in shadow, 0% of the cream, and the dark-rust "highlight" #8A3424 spent as a base colour on 42 to 63% of the dark-rust area (29% of the whole figure in A). He is flat stickers with a thin rim.
6. **The face cannot act.** The brows are small cream spots that only move up (0 to 9 units on a 279-unit head, no rotation). With the mouth hidden, neutral, speaking, listening, practising and "brows up" read as one face; only happy arcs and closed lids differ (`audit/eyes.png`).
7. **The silhouette reads as a cat in all four**, because every red panda cue (ringed tail, face mask, ear rims) lives inside the silhouette, and the tail is a uniform tube with a ball tip.

What Duolingo says makes Duo work, in their words: one very simple mass, limbs as minimal shapes tucked behind it, a shape that is predictable from every angle, built to animate cheaply, and a full range of emotion carried by big, expressive eyes. Section 6 turns each into a numbered target for Demos, in his own shapes.

---

## 1. What makes Duo work, from Duolingo's own writing (principles only)

| # | Principle | Their words | Source |
|---|---|---|---|
| D1 | Silhouette first; detail cannot rescue a weak outline | "if the overall shape is not appealing, then the details within that shape can't compliment it successfully" | Reshaping Duo |
| D2 | One very simple main mass | "We're using very simple geometry"; the body is "more or less a cylinder with wings" | Apple Developer interview with Tyler Murphy, Duolingo head of design |
| D3 | Limbs are minimal shapes that sit behind the main mass and never compete with it | "His wings are just half circles hiding behind the body" | same |
| D4 | Predictable from every angle | "when you do a turnaround, or look at him from the side, he's very predictable as far as what his shape is" | same |
| D5 | Designed to be cheap to animate, so he can appear in more places | "designed to be more easily animated"; it "made the animation and illustration time go down drastically"; "now we can put him in more places throughout the app" | same |
| D6 | A full range of emotion, not two states | the old owl had "happy state and crying state" and "didn't have the full spectrum of emotions like you'd see in a videogame" | same |
| D7 | Fewest shapes, fewest details | "very few cleverly placed vector shapes"; "the fewest details needed to get the point across" | Shape language: Duolingo's art style |
| D8 | Exaggerate the key features | exaggerate "key details almost to the point of caricature" | same |
| D9 | Rhythm from contrast of size | "a strategic variety of shapes and sizes" | same |
| D10 | Rounder, friendlier shapes; vector so it scales | "rounder, friendlier illustrations"; art that can "scale up and down" | same |
| D11 | A small set of signature features, applied everywhere | the human cast was built to "resemble Duo" through big, expressive eyes, a distinctive body silhouette and his feet | Building character |
| D12 | The mouth is its own system, per personality, running alongside the body | "20+ mouths designed for everyone", each set following the character's "unique personalities"; mouth states run in Rive's state machine in parallel with pose states; idle life is head nods, blinking and eyebrow movement | World character visemes |

**What we take:** D1 to D10 and D12 as principles, and from D11 the idea of a few signature features (for Demos: the face mask, the ringed bushy tail, the cupped ears with light rims).

**What we never take:** Duolingo green; anything owl or bird (beak, feather tufts, wing-arms); eyes built as large white discs with pupils; Duo's squat cylinder proportions; detached feet; his poses. Demos stays a red panda about 2.3 heads tall with visible legs, a big tail and his own face. Section 7 lists the guardrails as checks.

---

## 2. General character-design craft (other sources)

- **Silhouette test (Walt Disney Family Museum, teaching sheet on silhouettes).** Artists use the silhouette "to test whether the character's basic design 'reads'". Each part "separately identifiable"; shapes "should not be layered on top of one another as to create a blob. Know where one shape starts and where another ends." "Placing too many complicated shapes in one design will lose its focus." "Push your pose!" And: "Be careful of having actions take place in front of the character's body. These actions might get lost in the overall silhouette."
- **Posing (Animator Island, Perfect Posing 2).** Clear in silhouette; "a different angle for every joint" (alternating tilts); avoid twinning (symmetric limbs); straights against curves; avoid tangents ("line catcher points") where outlines meet at one point.
- **Brows drive the emotion (AnimSchool blog, quoted from its eyebrow-animation excerpt; the full post was not opened).** "the eyebrows are the main driver of the emotion, while the shape of the eyelids supplement it by telling the same story"; brows and lids work as one system and should not contradict each other. DreamWorks on Po (ACMI): "Po's eyebrow muscles are huge"; they wanted him "pliable and expressive", in a "round and soft" shape language.
- **Eyes (Clip Studio tips, designing expressive eyes).** Rounder eyes read more likeable; brows and lids paired set the mood; "You don't have to add a lot of details."
- **Baby schema (Lorenz and later work, summarised on Wikipedia).** Appeal rises with a rounder face, a higher forehead, larger eyes, and a smaller nose, mouth and jaw; Mickey Mouse was redrawn over decades toward exactly these. For Demos, who is grown-up, the usable part is the small jaw and an eye line at or below the head's middle, not a giant head.
- **Small sizes.** Mailchimp's 2018 refresh tweaked Freddie's shape and fine detail so he would look right at any size (as reported in 2018 press coverage; seen in search results, pages not opened). Duolingo frames art in white space because it may sit on "a really small screen" (D10).

---

## 3. The checks

Every check below is testable on a render. Numeric ones are computed by `audit/checks.py` from 1:1 renders (one artboard unit = one pixel) made by `audit/measure.js`, `measure2.js` and `measure3.js`; visual ones are the sheets in `audit/`. Pass lines marked "ours" are set by this audit from the principle beside them.

**Shape and silhouette**

| ID | Check | How | Pass line |
|---|---|---|---|
| S1 | The solid silhouette reads as a red panda, not a cat, bear or raccoon | `audit/silhouette.png`, 48 pt, six poses; then a cold read by five people | at least 3 of 5 say red panda, and none says cat (D1, Disney) |
| S2 | The head alone reads as this character | head silhouette at 32 pt | distinct from a generic cat head: cheek ruff or ear shape visible (D8) |
| S3 | One dominant mass | areas of head, body, tail, arms, legs drawn alone | largest mass at least 1.5x the next (D2, D9; ours) |
| S4 | Head and body are one shape, not a head set on a body | narrowest row between the skull's widest row and the body's widest row, over the skull's width (ears, arms, tail hidden) | at least 0.85 (D2; ours) |
| S5 | Not pear-shaped (Timothy: "fat") | body's widest row over the row 40 units under the skull; where the widest row falls between chin and the body's bottom | hips/shoulders at most 1.0; widest row in the top half of the torso (ours) |
| S6 | Gestures read outside the body | listening and speaking silhouettes | the paw and arm of each gesture break the outline (Disney) |
| S7 | No twinning | pose table and silhouettes | no pose with mirrored arms or legs (Animator Island) |

**Face**

| ID | Check | How | Pass line |
|---|---|---|---|
| F1 | Short lower face (Timothy: "double chin") | crown, eye line, mouth line and chin on the skull (ears excluded) | eye line 48 to 55% from the crown; chin below the mouth at most 15% of skull height (baby schema; ours) |
| F2 | Round, not jowly | skull width 75% of the way down over its widest width | at most 0.88 (a circle gives 0.87; ours) |
| F3 | Nothing under the muzzle | colour scan down the centre line from the mouth | one edge from face to chest: no crescent, no second pale band, no collar (Timothy) |
| F4 | Expression from the eyes and brows alone | `audit/eyes.png`, mouth hidden | at least 6 of 8 cells read as different feelings; target set of 10 in section 6 (D6, AnimSchool) |
| F5 | Brows can act | rig parameters | each brow rotates at least ±20 degrees and travels at least ±20 units, independently (AnimSchool, ACMI) |
| F6 | The face reads small | `audit/small.png`, head at 20, 24, 32 and 48 pt on white and #121212 | at 24 pt: two eyes, nose, brow spots and the mask edge all separate (D10, Mailchimp) |
| F7 | The eyes are the brightest focal area | `audit/squint.png`, grey and squinted | the strongest light-dark contrast sits round the eyes, not at the jaw (Disney "focus"; ours) |

**Light and colour (the "2D with 3D layers" brief)**

| ID | Check | How | Pass line |
|---|---|---|---|
| L1 | Every colour family has one shadow shape | share of each family's visible area in its shadow hex | 10 to 25% per family in every pose (the style guide's own offsets give about 12% on the head and 20% on limbs; ours) |
| L2 | Every colour family has one highlight shape | share in its highlight hex | 4 to 12% per family, top left (brief) |
| L3 | Each tone does one job | is a highlight or shadow hex also used as a base fill? | no (brief) |
| L4 | Overlapping parts separate | value contrast of a limb against what is behind it | at least 1.5:1, or a shadow shape on the edge (Disney "separately identifiable") |
| L5 | Holds on dark | figure on #121212 at 64 pt | legs and far arm visible without guessing |

**Rig and range**

| ID | Check | How | Pass line |
|---|---|---|---|
| R1 | Built from few rigid parts on named pivots | rig source | yes (D5) |
| R2 | Mouth is its own state set | count of mouth frames | at least 8 phoneme shapes now; 12 with emotional variants later (D12) |
| R3 | Emotional range | poses and face states defined | at least 10 expressions (section 6) (D6) |
| R4 | Predictable turnaround | front, three-quarter and side drawn from one rig | silhouettes agree in ear, tail and mask placement (D4) |

---

## 4. Results

Numbers are from `audit/m/checks.txt` (neutral pose unless stated). Sheets: `audit/silhouette.png`, `audit/small.png`, `audit/small-zoom.png`, `audit/squint.png`, `audit/eyes.png`, `audit/proportions.png`, `audit/chin.png`, `audit/neutral-1to1.png`.

| Check | Now | A one shape | B one colour | C chibi | Pass line |
|---|---|---|---|---|---|
| S1 silhouette species | cat | cat | cat | cat | red panda |
| S2 head at 32 pt | cat head | cat head | cat head | cat head | own head |
| S3 largest / next mass | 1.14 (head) | 1.11 (body) | 1.18 (head) | **1.76 (head)** | 1.5 or more |
| S4 neck / skull | 0.60 | 0.65 | 0.55 | 0.49 | 0.85 or more |
| S5 hips / shoulders; widest at | 1.22; 67% down | 1.19; 57% | 1.24; 63% | 1.13; 48% | 1.0 or less; top half |
| S6 listening paw | inside outline | inside | inside | inside | outside |
| S7 twinning | neutral, celebrating | same | same | same | none |
| F1 eye line; chin below mouth | 39%; 31% | 39%; 31% | 39%; 31% | 39%; 31% | 48 to 55%; 15% or less |
| F2 jowl index | 0.95 | 0.95 | 0.95 | 0.95 | 0.88 or less |
| F3 under the muzzle | shadow crescent | thin crescent, then a 66-unit coat band before the belly | cream runs on as a blaze (163 units of cream from mouth to chest) | coat-shadow crescent, 8 units | one clean edge |
| F4 faces from eyes and brows | 3 | 3 | 3 | 3 | 6 of 8 |
| F5 brow range | up 0 to 9 units, no tilt | same | same | same | ±20 deg, ±20 units |
| F6 face at 24 pt | eyes and nose read; brow spots gone; tear marks smear into the eyes | same | same | same | all marks separate |
| F7 brightest area | jaw band | jaw band | jaw band plus blaze | jaw band | round the eyes |
| L1 shadow share coat / cream / rust | 3.4 / 0 / 0.9% | 0.4 / 0 / 0.8% | 1.6 / 0 / 1.1% | 1.2 / 0 / 1.1% | 10 to 25% each |
| L2 highlight share coat / cream | 4.7 / 3.5% | 5.1 / 3.5% | 4.4 / 2.9% | 4.3 / 3.5% | 4 to 12% (rim only) |
| L3 one job per tone | #8A3424 is a base fill (vest) | #8A3424 is the belly and near arm | #8A3424 belly and limbs | #8A3424 belly and limbs | no |
| L4 limb on body | far arm on vest 1.34:1 | near arm on belly 1.00:1 (same hex) | 2.09:1 | 2.09:1 | 1.5:1 |
| L5 on #121212 | rust legs 1.73:1, kept by a thin #8A3424 rim (2.32:1) | same | same | same | visible |
| R1 rigid named parts | yes | yes | yes | yes | yes |
| R2 mouth frames | 8 | 8 | 8 | 8 | 8, later 12 |
| R3 expressions | 7 poses, 3 faces | same | same | same | 10 |
| R4 turnaround | face turns on a cylinder to about 18 degrees; mirror only | same | same | same | front, 3/4, side |
| Mass shares head / body / tail | 32 / 28 / 20% | 27 / 30 / 21% | 32 / 28 / 20% | 42 / 24 / 19% | |
| Heads tall (ears included) | 2.28 | 2.48 | 2.28 | 1.92 | about 2.3 (brief: grown-up) |

**Passes, all four:** named rig parts on pivots (R1), eight mouth frames (R2), palette held (no green or purple on him), hand-written SVG with no blur or raster. C alone passes S3, and fails the brief's "no giant head" (head 52% of his height).

### What the sheets show

- **Silhouette (`audit/silhouette.png`).** At 48 pt every pose of every option is a cat: upright pointed ears on a rounded-square head, and a tube tail with a ball tip. Now, A and B are near-identical. With the tail removed (last column) nothing says red panda. In neutral the arms hug the body and only the paws break the outline; in listening the paw on the chest vanishes; celebrating is the only pose with a strong outline, and it is twinned (arms `up 116, fore 154` against `up 116, fore 150`).
- **Small sizes (`audit/small-zoom.png`).** The head holds as "a face" down to 20 pt, but as a generic orange fox or shiba: the brow spots disappear at 24 pt and below, the tear marks merge with the eyes into dark smudges, and the full-width cream lower face is the biggest thing left.
- **Value and squint (`audit/squint.png`).** Squinted, the brightest mass in every option is the cream band below the mouth, so the eye lands on the jaw. In grey, the ringed tail plus the face mask read raccoon.
- **Eyes and brows alone (`audit/eyes.png`).** Neutral, speaking, listening, practising and "brows up 10" are the same face. The brows are small, low-contrast (3.21:1) cream spots that can only rise a few units; the rule "the inner end never drops below the outer end" forbids determined or worried faces.
- **Chin (`audit/chin.png`) and proportions (`audit/proportions.png`).** The same head in all four: eyes 39% from the crown, mouth 69%, a cream jaw 31% of the head tall below the mouth, and a skull still 95% wide at three quarters of its height. Under it: a shadow crescent in Now, A (thin) and C; in B, a cream blaze that dissolves the chin into the chest. The torsos are eggs or pears that flare toward the hips, joined to the head through a 0.49 to 0.65 neck.

### Ranking, if one must be kept

A has the least neck pinch (0.65) and the body closest to the head's width, so it is the nearest to one mass; C is the only option with a dominant shape but breaks the grown-up brief; B is the weakest (deepest neck, the blaze extends the chin). None passes F1 to F5 or L1 to L3, because those live in the shared head, brows, poses and shading. **Recommendation: do not pick among A, B and C. Build the next rig to the targets in section 6, starting from A's torso idea (the body begins inside the jaw).**

---

## 5. Timothy's reads, traced to numbers

| His words | What the audit found | Checks |
|---|---|---|
| "bro he looks fat" | pear torso, hips 1.13 to 1.24x the shoulders, widest below the torso's middle in Now, A and B; a domed dark oval low on the belly; straight stubby legs | S5, L3 |
| "dis guy got a double chin" | the jaw below the mouth is 31% of the head and one wide cream band; jowl index 0.95; a shadow crescent or a second band under it | F1, F2, F3, F7 |
| "Still his head and body dont match" | the head is a jowly rounded square, the body an egg, joined by a 0.49 to 0.65 neck; head and body co-dominant (0.90 to 1.18); A, B and C reuse the same head | S3, S4 |
| "add shaddows" | shadow on 0 to 3.4% of each colour family, against the brief's one shadow shape per colour | L1, L2, L3 |

---

## 6. What to build: Duo's principles in Demos's own shapes

Numbered by expected impact. Each target names the check that proves it.

1. **One mass, head and body as one shape (D2, S3, S4, S5).** Draw head and torso as one continuous soft outline: widest at the cheek ruff, tapering slightly and steadily to the hips, with no neck notch (neck/skull at least 0.85) and no flare at the hips (hips/shoulders at most 1.0). The combined mass becomes the dominant shape (at least 1.5x the tail). This is how the head and body stop "not matching": there is no seam to mismatch. Keep him tall, about 2.3 heads, with legs at least 22% of his height, so the one-mass build reads as a slim upright red panda, not a round nugget.
2. **A short, round lower face (F1, F2, F3).** Move the eye line from 39% to about 50% of the head; bring the mouth up so the chin below it is at most 15% of the head; round the bottom of the head (jowl index at most 0.88). Cream is confined to the muzzle and two cheek patches split by full-length tear marks, so no full-width pale band crosses the jaw. Nothing sits under the muzzle: no occlusion crescent, no collar line, no blaze continuing down. With item 1 there is no chin-over-chest boundary to shadow at all.
3. **Real shadows, one per colour, that never make a chin (L1, L2, L3).** Key light top left. Each family gets one hard-edged shadow shape on the side away from the light covering 10 to 25% of its area, and one highlight on the lit edge covering 4 to 12%. On the head the terminator runs down the right cheek and the right side of the body, as one clean line across coat, cream (#E2CDB4) and tear marks; it never runs along the bottom of the jaw. Stop using #8A3424 as a base fill: the underside becomes #6E2517 with its own #8A3424 highlight and #521A10 shadow.
4. **Eyes and brows that act (D6, D11, F4, F5).** Eyes are the signature feature: larger (eye height about 28% of the head, from 23%), still our calm ink ovals with one top-left catchlight, no white disc. Lids cut them from the top (sleepy, sceptical) and the cream cheek pushes up from below (smiling). The cream brow spots become real brows: wider than the eye, rotating ±20 degrees and travelling ±20 units each, independently. Replace the old "inner end never drops" rule with a cap: determined is allowed (inner end down up to 12 degrees), cross is not.
5. **An expression set of ten (D6, R3).** Neutral, listening, speaking, delighted, proud, thinking, concerned (gentle, for an honest number), surprised, determined, asleep. Pass F4: with the mouth hidden, at least 8 of the 10 read as different feelings at 96 pt, and at least 6 at 48 pt.
6. **Limbs as small shapes that tuck behind the mass (D3, S6, S7).** At rest the arms are short, tapered paws mostly behind the body's outline, not long tubes down the sides. A gesture always puts the paw outside the silhouette (listening: paw to the chin, clear of the body edge). No twinning: every pose gets a different angle at hip, chest and head, and the two arms never mirror.
7. **Species in the silhouette (D1, D8, S1, S2).** Exaggerate the two red panda cues that can live in the outline: a bushy tail (widest in its middle third, at least 0.45 of the head's width, from 0.28 to 0.38 today, carried low and out to one side) and one soft cheek-ruff point per side. Ears broad, rounded and set wide. Cold-read the 48 pt silhouette before any colour work.
8. **Fewest shapes that survive small (D7, F6).** At 24 pt every mark in the face must separate: brow spots at least 1.5 pt, tear marks a solid shape from the eye's inner corner to the mouth corner with a coat gap at the eye so they do not merge with it. Drop anything that does not survive.
9. **Built to animate (D4, D5, D12, R1, R2, R4).** Keep the named rigid parts and pivots. Mouth as its own state set (8 phoneme shapes now, 12 with delighted and concerned variants later), run beside the body states. Idle life: blink, breathe, brow flick, ear twitch, tail sway. Draw a front, three-quarter and side from the same rig and check that ears, tail and mask land in the same places.

---

## 7. Guardrails: Demos must never look like Duo

Checked on every new sheet, by eye and by these rules:

- No green anywhere on him; his colours stay coat, cream, rust, ink and amber.
- No bird or owl traits: no beak shapes, feather tufts, wing-shaped arms, or round eye discs.
- Eyes are ink ovals with one catchlight, set in the red panda mask, not white discs with pupils.
- Proportions stay tall (about 2.3 heads, legs at least 22% of his height), not a squat cylinder; legs attach to the body, feet are not detached.
- His signature features are his own: cupped ears with light rims, the cream brow spots, the tear-marked mask, the ringed bushy tail.
- No pose copied from Duolingo; poses come from Demos's job (listening, pointing at a number, counting down).

---

## 8. Files, and how to re-run the checks

- `audit/audit.html`: loads `final/rig.js` and the three option rigs into one page (read-only). Views: `?t=silhouette`, `?t=small`, `?t=squint`, `?t=eyes`, and `?t=measure&only=<Now|A|B|C>&p=<pose>&mode=<color|sil>&hide=<parts>` for 1:1 renders.
- `audit/shoot.js`: `node shoot.js <out.png> "t=<view>"`, Playwright at deviceScaleFactor 2.
- `audit/measure.js`, `measure2.js`, `measure3.js`: the 1:1 renders in `audit/m/`.
- `audit/checks.py`: every number in section 4, printed to `audit/m/checks.txt`. Run with `/usr/bin/python3 checks.py`. To check a new rig, add it to `RIGS` in `audit.html` and to the key lists in the three measure scripts.
- Sheets: `audit/silhouette.png`, `audit/small.png`, `audit/small-zoom.png`, `audit/squint.png`, `audit/eyes.png`, `audit/proportions.png`, `audit/chin.png`, `audit/neutral-1to1.png`, `audit/core-neutral.png`.
- `refs-text/disney-silhouette.txt`: the text of the Walt Disney Family Museum silhouette sheet (text only).

## Sources

- Duolingo, Shape language: Duolingo's art style. https://blog.duolingo.com/shape-language-duolingos-art-style/
- Duolingo, Reshaping Duo. https://blog.duolingo.com/reshaping-duo/
- Duolingo, Building character. https://blog.duolingo.com/building-character/
- Duolingo, world character visemes. https://blog.duolingo.com/world-character-visemes
- Apple Developer, The evolution of the Duolingo owl (interview with Tyler Murphy). https://developer.apple.com/news/?id=e2e1faj4
- Walt Disney Family Museum, Silhouette (teaching sheet). https://www.waltdisney.org/sites/default/files/2020-05/T%26T_Silhouette-final2.pdf
- Animator Island, Perfect Posing 2: Appealing and Readable. https://www.animatorisland.com/perfect-posing-2-appealing-and-readable/
- AnimSchool blog, animating eyebrows. https://blog.animschool.edu/tag/animating-eyebrows/
- ACMI, Kung Fu Panda: It's all in the eyebrows. https://www.acmi.net.au/stories-and-ideas/kung-fu-panda-its-all-eyebrows/
- Clip Studio Tips, How to Design Expressive Eyes. https://tips.clip-studio.com/en-us/articles/6552
- Wikipedia, Baby schema. https://en.wikipedia.org/wiki/Baby_schema
- Mailchimp 2018 refresh coverage: Creative Bloq, https://www.creativebloq.com/news/mailchimp-rebrand-does-away-with-script-wordmark ; Fast Company, https://www.fastcompany.com/90241616/see-mailchimps-weird-new-branding
