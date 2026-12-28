# Lesson player: how Duolingo iOS builds it, in numbers

Scope: everything between tapping START and the first screen after the last exercise. Header, titles, rows, tiles, word bank, pairs, speaking, listening, video call, roleplay, the main button, result panels, celebrations, mascot beats, quitting and running out.

Use this for the system and the feel: geometry, states, order of events. Not for drawings, characters, logo or sentences. Duolingo's labels are quoted only so you can find the element in the shot.

## The short version

1. **Raised means pressable, sunk means pressed or dead, flat means look.** Sinking is always the lip depth, and the bottom edge never moves.
2. **Lips:** 4 on buttons, 6 on the big microphone buttons, 3 on word tiles, 2 on rows and tiles. Outlines are 2.
3. **One button line.** 361 x 48 at y 753.4, 50 from the bottom, on nearly every screen. A second action sits exactly 56 above it.
4. **One panel.** Full-bleed, square, no shadow, 157 to 341 tall. It slides up behind the button and never pushes anything.
5. **Three tones per colour:** pale fill, mid border, deep ink. Correct, wrong, selected and skip all follow it.
6. **Speaking has no CHECK.** Mic 80 x 80 widens to 177 x 80, words turn blue in the sentence as they are heard, the panel arrives by itself.
7. **Nobody is trapped.** "Can't speak now" is offered before you start and gets a yellow panel, not a red one.
8. **The bar starts at 10% and moves even when you are wrong.** The streak label rides on the end of it and turns orange at 5.
9. **Dead means sunk everywhere.** Duolingo slips on this twice. We should not.

## 0. How to read the numbers

- All sizes in pt on a 393 x 852 screen. Every number was read from pixels at 3.0025 px per pt.
- `folder/NN` is an image reference. The table at the end maps each one to its Mobbin link and its file on disk.
- **Newest build:** `lesson-newest`, `new-*`, `story-new`, `radio-new`, `vc-new`, `roleplay-new`, `chess`, `legendary-new` (battery icon in the header, no home indicator). `first-lesson-fr` is next newest. `f9`, `lesson-fr-hearts`, `lesson-ko-*`, `speaking-lesson`, `radio-old`, `story-old`, `legendary-fr` are older (hearts, or a wordmark behind the notch). Where they disagree I give the newest and say so.
- Colours are the clean values. Some newer captures are shifted by 2 to 5 levels (green reads #5ACD05, blue #1DB3FB); ignore the shift.
- Type sizes are inferred from letter heights, so treat them as plus or minus 1pt. The family is a rounded DIN. Its scale here is 13, 15, 17, 19, 23, 28 and 36.
- Anything marked **inferred** was not visible in a still.

---

## 1. The one rule that makes it feel physical

Every element is in one of three physical states.

| State | What it looks like | What it means |
|---|---|---|
| **Raised** | Face sits on a darker lip | You can press this |
| **Sunk** | Top edge drops by exactly the lip depth, lip gone, **bottom edge does not move** | Pressed, disabled, spent or locked |
| **Flat** | 2pt outline, no lip at all | Not pressable: bubbles, text fields, flashcards, answer lines |

So a disabled button is not a faded button. It is the same button already pushed in. Two exceptions: after CHECK, the rows and tiles of a pick-one exercise stay raised although they are dead, and older builds left matched pairs raised. We should be stricter: dead means sunk, always. Evidence:

| Element | Raised (top to bottom) | Sunk (top to bottom) | Drop | Refs |
|---|---|---|---|---|
| Main button | 753.4 to 801.4 | 757.4 to 801.4 | 4 | `first-lesson-fr/11`, `first-lesson-fr/10` |
| Call button | 721.7 to 793.6 | 727.6 to 793.6 | 6 | `vc-new/04`, `vc-new/06` |
| Flashcard mic | 551.0 to 646.9 | 557.0 to 646.9 | 6 | `lesson-newest/26`, `lesson-newest/29` |
| Spoken answer row | 618.3 to 673.9 | 620.3 to 673.9 | 2 | `lesson-newest/18`, `lesson-newest/19` |
| Speak card | 359.0 to 445.0 | 361.0 to 445.0 | 2 | `speaking-lesson/05`, `speaking-lesson/06` |
| Matched pair tile (same row as a live one) | 239.3 to 311.1 | 241.3 to 311.0 | 2 | `lesson-newest/23` |
| Used word-bank slot (same row as a live tile) | 551.3 to 595.3 | 555.7 to 595.3 | 3 to 4 | `first-lesson-fr/17` |

The label travels with the face (enabled CHECK label centre is y 775.9, disabled is 779.6).

**Pressed state, inferred.** No Duolingo frame on disk catches a coloured button mid-press: a scan of every shot found 460 raised main buttons, 99 disabled ones and 0 coloured-and-sunk. The disabled geometry gives it away though: pressed is the sunk geometry in the live colour.

```css
/* --d is the lip depth: 4 for buttons, 6 for the big mic buttons, 3 for word tiles, 2 for rows and tiles.
   A fixed lip, and a face that drops onto it. The box never changes size, so nothing reflows. */
.press      { position: relative; height: 48px; --d: 4px; --r: 13px; }
.press > i  { position: absolute; inset: var(--d) 0 0; border-radius: var(--r); background: var(--lip); }
.press > b  { position: absolute; inset: 0 0 var(--d); border-radius: var(--r); background: var(--face); }
.press:active > b, .press:disabled > b { transform: translateY(var(--d)); }   /* face covers the lip exactly */
.press:disabled > b, .press:disabled > i { background: #E5E5E5; }
.press.out > b { border: 2px solid var(--lip); }                              /* outlined: same two layers */
```
I rendered this at 3x and measured it with the same tools as the reference. Raised 44 + 4, pressed and disabled 44 with the bottom edge fixed, row 2 / 45.7 / 4, word tile 2 / 37 / 5, used slot 41, mic 74 + 6: all match. Page and picture: `lesson-player-recipe.html` and `lesson-player-recipe.png` in (session scratch, not kept) research/. It uses the reference colours and a stand-in font. Swap both.

### Lip depth by size

| Element | Outer box | Lip | Border | Radius |
|---|---|---|---|---|
| Main button | 361 x 48 | 4, solid darker | none | 13 |
| Mic, repeat exercise | 80 x 80 | 6 | none | 18 |
| Mic, flashcards | 96 x 96 | 6 | none | 18 |
| Call or adventure speak button | 210 x 72 | 6 | none | 12 |
| Big speaker beside a slow one | 119 x 123 | 4 | none | 30 |
| Big speaker alone | 130 x 130 | 4 | none | 30 |
| Slow (turtle) button | 83 x 88 | 4 | none | 21 |
| Speaker chip beside a word | 40 x 40 | 4 | none | 13 |
| Button inside a reply field | 48 x 38 | 3 | none | 8 |
| Option row | 361 x 51.6 | 2 | 2 | 12 |
| Spoken answer row | 361 x 55.6 | 2 | 2 | 12 |
| Story row (instant answer) | 363 x 49 | 2 | 2 | 13 |
| Image tile | 171 x 221 | 2 | 2 | 13 |
| Letter tile | 172 x 129 | 2 | 2 | 12 |
| Yes or no tile | 120 x 112 | 2 | 2 | 14 |
| Pair tile | 168.6 x 71.7 | 2 | 2 | 12 |
| Word tile | text + 28 wide, 44 tall | 3 | 2 | 13 |
| Square toggle beside CHECK | 50 to 55 x 49 | 3 | 2 | 13 |
| **Flat things** | | | | |
| Speech bubble | one line = 62.3 tall | 0 | 2 | 12 |
| Reply field | 365 x 60 | 0 | 2 | 12 |
| Dictation field | 361 x 379 | 0 | 2 | 14 |
| Flashcard | 267 x 267 | 0 | 2 | 37 |

Pattern: filled buttons get a solid lip of 4. **The big microphone buttons get 6**, the deepest inside a lesson. A button inside a field gets 3. Outlined elements get a 2pt outline with the bottom thickened by 2, or 3 for word tiles. Corners are very slightly squircle, but a plain CSS radius is enough: overlaid on the real shots, the recipe's corners (button 13, mic 18, row 12) land within half a point.

---

## 2. Tokens

| Role | Face / fill | Lip / border | Ink on it |
|---|---|---|---|
| Go, correct button | #58CC02 | #58A700 | #FFFFFF |
| Info, speak, claim | #1CB0F6 | #1899D6 | #FFFFFF |
| Wrong button | #FF4B4B | #EA2B2B | #FFFFFF |
| Skip button | #FFC800 | #E5A800 | #FFFFFF |
| Hard-mode button | #FFC800 | #FFB100 | #8D4300 (brown, not white) |
| On dark: main | #FFFFFF | #D6D2D8 | #3A1D70 |
| On dark: speak | #49C0F8 | #4186AC | #FFFFFF |
| Disabled, light | #E5E5E5 | none | #AFAFAF |
| Disabled, dark purple | #4B4366 | none | #9993AC |
| Disabled, call dock | #3A4650 | none | #56656F |
| Idle outline | #FFFFFF | #E5E5E5 | #4B4B4B |
| Selected | #DDF4FF | #84D8FF | #1899D6 (older build #1CB0F6) |
| Correct | #D7FFB8 | #A5ED6E | #58A700 |
| Wrong | #FFDFE0 | #F9A4A6 (story rows #FDB3B5) | #EA2B2B on tiles, #FF4B4B on cards and rows |
| Spent | #FFFFFF | #E5E5E5 | #AFAFAF, or #E5E5E5 for spoken rows |
| Panel correct / wrong / skip | #D7FFB8 / #FFDFE0 / #FFF5D3 | | #58A700 / #EA2B2B / #CD7900 |
| Text field | #F7F7F7 | #E5E5E5 | #4B4B4B, placeholder #AFAFAF |
| Hint popover, cards behind a card | #F7F7F7 | #E5E5E5 | #4B4B4B |
| Text: title, body, quiet | #4B4B4B, #4B4B4B, #777777 | | |
| New-word accent | #CE82FF | | |
| Streak heat | #58CC02, then #FF9600 | glow #FDE66E | |
| Dim behind sheets and tips | black at 40% | | |

Each colour is a set of three: pale fill, mid border, deep ink. The same three describe a row, a tile, a word tile, a field, a card and the panel. That is why any screen reads as the same app.

---

## 3. The fixed grid

- Side margin **16**. Content width **361**.
- **Main slot:** y 753.4 to 801.4, 50 above the bottom edge (34 safe area + 16). CHECK, CONTINUE, GOT IT, START and CLAIM land here to a third of a point, including when the button is inside a card (`roleplay-new/05`) or a coloured panel. Exceptions: screens with a square toggle beside the button sit 8 to 16 higher (`chess/06`, `legendary-fr/10`), and the dark transcript sits 10 lower (`vc-new/11`).
- **Upper slot:** y 697.4 to 745.4, exactly 48 + 8 higher. Used when there are two actions. The second action is a text link whose caps are centred in the main slot (y 777.6).
- A text link with no main button (CAN'T SPEAK NOW) is also centred in the main slot. With a main button it moves to the upper slot (centre y 721.6).
- Header line: centre y 96. In stories it rises to y 88 with a 2pt full-width rule at y 114. In timed modes it rises to y 76.

Result: the thumb hardly moves during a lesson. Colour, label and panel change around a button that stays put.

---

## 4. Header

Refs: `first-lesson-fr/02`, `new-complete-sentence-idle`, `lesson-fr-hearts/04`, `lesson-ko-super/04`, `challenge-five-orange-hearts`, `legendary-fr/10`, `rapid-review/04`

| Part | Geometry |
|---|---|
| Close X | 22.6 x 22.6, x 16.7 to 39.3, centred on y 96. Stroke 3, round caps, #AFAFAF. No circle, no lip |
| Track | starts x 64, 16 tall, radius 8, #E5E5E5 |
| Track end | x 377 with nothing beside it, 327 beside a big heart, 316 beside heart + number, 300.5 beside the battery, 209 beside five hearts |
| Fill | same 16 height, fully rounded, never narrower than 10% |
| Highlight stripe (newest) | white at 20%, **3 tall, 3 below the top of the fill, inset 4 from each end**, fully rounded |
| Highlight stripe (older) | white at 20%, 4.6 tall, 4 below the top, inset 8 |
| Heart counter | heart 23 x 19, number 15 bold #FF4B4B at x 370 |
| Battery counter (newest) | battery 22.6 x 17.6 + 2.6 nub, symbol 17 x 8 at x 352 |
| Milestone bar | 24pt round stops set into the 16pt track, white 13 to 15 bold numbers. A reached stop takes the fill colour and gets a pale halo |
| Timer | 22pt clock ring + 15 bold digits in the mode colour, right of the bar |
| Over artwork | X becomes a 48pt circle at x 16, y 72 to 120: white with a 2pt outline and 2pt lip on light scenes (`adventure/07`), #141F25 with a 2pt #37464F ring in calls |

### How the bar behaves (measured across two whole lessons)

- It **starts at 10%**, before you have done anything.
- A right answer adds 5 to 7% of the track.
- **A wrong answer still adds about 2%**, and knocks the colour back to green. Seen three times, each under a red panel (`first-lesson-fr/22` +5.7pt, `lesson-newest/09` +4.0pt, `lesson-ko-hearts/14` +4.7pt). You are never shown standing still.
- Skipping a speaking exercise adds the same as a right answer and neither breaks nor counts toward the streak (`first-lesson-fr/09`, then 3 IN A ROW at `first-lesson-fr/12`).
- As the fill lands, small squares or a ring burst from its leading edge (`f9/15`, `lesson-ko-super/10`).

### Streak label

Refs: `first-lesson-fr/07`, `first-lesson-fr/12`, `first-lesson-fr/15`, `story-new/07`, `chess/06`, `f9/31`

- 13 bold caps, tracked, in the fill colour. Caps are 9.3 tall and end 4.5 above the bar (older build 7.5).
- **Centred over the fill, not the bar**, so it slides right as you progress. Clamped to x 66 when the fill is short.
- Two wordings are live: N IN A ROW and COMBO xN. Starts at 2, shown only on the result, gone on the next exercise.
- Colour: green for 2 to 4. **Orange from 5** in the newest build (older: yellow at 5, orange at 10).
- On a hot streak a pale yellow flame shape (#FDE66E) hugs the fill, 2 to 6pt proud. It differs in every frame, so it is animated.

---

## 5. Titles and eyebrows

- Title: 23 bold #4B4B4B, left at x 16. Cap top y 126 with no eyebrow (older 130), y 162 to 178 with one. Two-line titles pitch 32. Always an instruction in 2 to 5 words. No subtitle, ever.
- Eyebrow: 23pt round icon at x 16 to 22, gap 10, then 15 bold caps in the same colour. Icon centre y 136 to 140.

| Eyebrow | Colour | When |
|---|---|---|
| NEW WORD, NEW CONCEPT | #CE82FF | first sight. Newest icon is two small cards (`lesson-newest/03`), older a disc with sparkles |
| HARD EXERCISE | #FF4B4B | end of the lesson. Its glyph is a dumbbell: do not carry that over |
| PREVIOUS MISTAKE | #FF9600 | repeats of what you got wrong, at the end (`f9/33`) |
| KEY TAKEAWAY | #CE82FF on dark, cyan to green on light | top of a transcript review |

In story and radio exercises the question sits inside the content instead: 23 bold left (`story-new/04`) or 17 bold centred under a 2pt rule (`radio-new/10`).

---

## 6. Character and bubble row

Refs: `new-correct-green-tiles`, `first-lesson-fr/02`, `first-lesson-fr/10`, `lesson-newest/17`

**Side layout** (translate, fill the blank, speak a sentence)
- Character column x 16 to 124, 96 to 100 wide, 139 to 178 tall, standing on a #E5E5E5 ellipse 59 x 26.
- Bubble starts x 150, at most 227 wide (right edge 377). One line 62.3 tall, two 110, three 137.
- Tail: 14.3 sideways, 17 tall, 16 below the bubble top. One edge horizontal, one diagonal, 2pt rounded tip. It is part of the outline, not a separate triangle.

**Stage layout** (repeat after, respond to)
- Character centred, up to 200 x 245, feet near y 579. Bubble above with its edge 17 to 18 clear of the head, tail pointing down 14.3 so the tip almost touches.

**Inside the bubble**
- Padding 17 left and right. Speaker icon 25 x 20 in #1CB0F6, gap 13, text 17 to 19 regular #4B4B4B. Wrapped lines pitch 37.5, to leave room for underlines.
- Every word you can look up has a dashed underline: dashes 3 wide, 2 gap, 2 thick, #AFAFAF, about 7 below the baseline. New words are bold in #CE82FF, or bold #4B4B4B with a dark underline in the newest build.
- The speaker's arcs animate while audio plays (outer arc fades, `lesson-newest/17`).

**The character is the feedback.** The same drawing changes pose: idle blink, talking, arm out waiting for you (`lesson-newest/18`), leaning in to listen (`first-lesson-fr/03`), thrilled when right (`first-lesson-fr/04`, `lesson-newest/16`), rolling their eyes. It never leaves the spot.

---

## 7. Option rows

Refs: `first-lesson-fr/10`, `first-lesson-fr/11`, `first-lesson-fr/12`, `story-new/08`, `story-new/09`, `story-new/10`

Two modes, and they behave differently.

**A. Pick, then CHECK.** Rows 361 x 51.6, gap 8, label centred, about 18 regular.

| State | Fill | Outline and lip | Label | Raised? |
|---|---|---|---|---|
| Idle | #FFFFFF | #E5E5E5 | #4B4B4B | yes |
| Selected | #DDF4FF | #84D8FF | #1899D6 | **yes, stays raised** |
| Correct | #D7FFB8 | #A5ED6E | #58A700 | yes, sparkles in the corners |
| Not chosen, after the verdict | #FFFFFF | #E5E5E5 | #4B4B4B | yes, untouched |
| Chosen and wrong | stays **blue** | #84D8FF | #1899D6 | yes |

That last row is worth knowing: in this mode Duolingo never turns your pick red or lights the right one (`f9/10`, `lesson-ko-super/07`). The panel does the correcting. Marking both in place would be clearer.

**B. Tap is the answer** (stories, radio). Rows 363 x 49, gap 11, no CHECK.

| State | Fill | Outline | Label | Raised? |
|---|---|---|---|---|
| Tapped, wrong | #FFDFE0 | #FDB3B5 | #FF4B4B | no, sunk. The others stay live so you try again |
| Spent | #FFFFFF | #E5E5E5 | #AFAFAF | no, sunk |
| Correct | #D7FFB8 | #A5ED6E | #58A700 | no, sunk |

CONTINUE stays disabled until the right one is found, then wakes.

---

## 8. Tiles

- **Image tile** 171 x 221, columns 20 apart, rows 21 apart. Art about 124 tall, centred. Label 17 regular, 24 above the bottom. Same states as rows (`lesson-newest/03`, `lesson-newest/04`, `lesson-newest/05`).
- **Letter tile** 172 x 129, gap 16 both ways, label about 28 bold (`listen-what-do-you-hear-energy`, `new-listen-selected`, `lesson-newest/12`).
- **Yes or no tile** 120 x 112, gap 17, a 36 to 49pt glyph in #1CB0F6 (`story-new/04`, `radio-new/08`). Wrong: red fill, red glyph, then sinks to a grey glyph while the other stays live (`radio-old/12`, `radio-old/13`).
- Correct tiles get two or three small four-point sparkles in opposite corners.

---

## 9. Word bank

Refs: `new-hard-exercise-ready`, `new-correct-green-tiles`, `first-lesson-fr/17`, `first-lesson-fr/18`, `wrong-tiles-marked-hearts`

- Answer lines: 2pt #E5E5E5 rules, x 16 to 377, pitch 54.3.
- Placed tiles sit 3 above their line, 7 apart, left aligned. Bank tiles are centred, 6.5 apart, rows 9 apart.
- Tile: 44 tall, 14 side padding, about 18 to 19 regular.
- **Used slot:** the tile's own footprint left behind in solid #E5E5E5, 41 tall, no outline. It keeps its exact width, so nothing in the bank reflows and the word knows where home is.
- **Right:** tiles go green one after another, each hopping up about 28pt with a white sheen crossing it and its grey footprint showing underneath (`first-lesson-fr/18`).
- **Wrong:** only the wrong tiles turn red (#FFDFE0 with a #F9A4A6 edge). The right ones stay white (`wrong-tiles-marked-hearts`).

---

## 10. Match pairs

Refs: `lesson-newest/21`, `lesson-newest/22`, `lesson-newest/23`, `match-pairs-wrong-energy`, `lesson-fr-hearts/10`, `radio-old/07`

- Two columns of 168.6 x 71.7 tiles, 24 between columns, 16 between rows, five rows.
- First tap: selected blue. Second tap right: both go green, still raised, then **sink** with #AFAFAF text. (Older build also swelled them about 2pt, `f9/23`, then kept the lip with #E5E5E5 text. The newest is the consistent one.)
- Second tap wrong: both red and still raised, panel says try again, button is CONTINUE, not GOT IT.
- Sound tiles: speaker icon + 14 bars, each 3.4 wide on a 6.9 pitch, 4.5 to 34 tall, #1CB0F6. When matched the bars are replaced by the written word (`radio-old/07`).
- The main button stays on screen, disabled, the whole time.

---

## 11. Speaking exercises

Seven forms are live or recent. Whenever the line is on screen (11.1, 11.2, 11.4, 11.5), **the words you have said turn blue, one at a time, in the sentence itself.** Text and dashed underline switch from #4B4B4B and #AFAFAF to #1CB0F6. There is no separate transcript. Apart from dictation there is no CHECK either: when enough matches, the result arrives by itself.

### 11.1 Repeat after (big mic)
Refs: `first-lesson-fr/02`, `first-lesson-fr/03`, `first-lesson-fr/04`

| Step | Screen |
|---|---|
| 1 | The character says the line. Mic below: 80 x 80, y 657.7 to 737.6, face #1CB0F6, lip 6 #1899D6, radius 18, white mic 26 x 33 |
| 2 | Tap. The button **widens to 177 x 80** from its centre, same height, same lip. The mic becomes 8 white bars |
| 3 | Words turn blue as they are heard. The character leans in |
| 4 | Enough matched: panel slides over the mic, character beams, bar grows |

- Bars: 8 wide, 16 pitch, fully rounded, 14 at rest, 36 at full. The group is 120 wide.
- **The waveform is not real.** In six captures of different sentences the bars have the same proportions (.38 .44 1 1 .61 .5 .38 .38), only scaled by loudness. A true per-moment level meter would beat it.
- CAN'T SPEAK NOW: 15 bold caps #AFAFAF, centred in the main slot. Turns #1899D6 while pressed (`first-lesson-fr/08`).

### 11.2 Say one of these (newest)
Refs: `lesson-newest/17`, `lesson-newest/18`, `lesson-newest/19`, `lesson-newest/20`

1. The character speaks. Full bubble, **no mic or answers yet**, only the skip link.
2. The bubble shrinks to a 55 x 55 replay chip with just the speaker icon. The character holds out a hand. Two answer rows appear: 361 x 55.6, gap 8, blue mic icon 16 x 22 at x 36, text at x 62, left aligned. Both are raised, so each row is its own mic button.
3. One row is live: selected blue, its mic now three small bars (3 wide, 6.8 pitch), its words lighting up in order as you say them. The other row sinks and fades to #E5E5E5.
4. Panel. Only the flag icon, no share.

Stills cannot show whether you tap a row or your voice picks it. Either way the option, the microphone and the live transcript are one object, which is the neatest spoken interaction in the app.

### 11.3 Flashcard deck (newest)
Refs: `lesson-newest/25`, `lesson-newest/26`, `lesson-newest/27`, `lesson-newest/28`, `lesson-newest/29`, `lesson-newest/30`

- Card 267 x 267, y 229.7 to 496.4, radius 37, 2pt outline, no lip, word 36 bold centred. Up to four more cards peek out above, 8.2 each, narrower each time, #F7F7F7. The stack is the counter.
- Mic 96 x 96 at y 551 to 647, widening to 187 x 96. The next card is on screen with the mic already listening and no CONTINUE anywhere, so one tap appears to run the whole deck (**inferred** from `lesson-newest/28`). The skip link disappears once you start.
- **Right:** the card turns #D7FFB8 with a #A5ED6E edge, shows the answer in #58A700, a white sheen crosses it, and it lifts 30pt and leaves.
- **Wrong:** the card turns #FFDFE0 with a #FDB3B5 edge and shows the right answer in #FF4B4B. No panel, no stop.
- **While it judges or shows the answer** the mic is sunk: 187 x 90, #E5E5E5, eight 8pt dots in #AFAFAF where the bars were.
- **End:** a recap list of the words you got, 355 x 66 rows, gap 10, green and flat, 23 bold, with a panel giving the count. Words you missed are left out.

### 11.4 Speak card (older)
Refs: `speaking-lesson/03`, `speaking-lesson/05`, `speaking-lesson/06`
Full-width outlined card 361 x 86 under the character row, blue mic + TAP TO SPEAK (15 bold) centred. Listening: nine blue bars up to 64 tall, no other change. Done: it sinks. The main button is visible and disabled throughout.

### 11.5 Reply bubble with a mic in it (older)
Refs: `speaking-lesson/07`, `speaking-lesson/08`, `speaking-lesson/09`
Their bubble on the left, yours on the right with its tail on the right. Yours holds the line with blanks and a 185 x 48 outlined TAP TO SPEAK button. Blanks fill in as you say them.

### 11.6 Dictation field
Refs: `legendary-fr/07`, `legendary-fr/08`, `legendary-fr/10`, `legendary-fr/11`
Text field 361 x 379, #F7F7F7. A mic icon sits bottom right. Tap: it becomes a 26pt blue stop square and a level strip runs along the bottom (3 wide bars, 6 pitch, 3 to 36 tall). Text appears at the top as you speak. CHECK wakes on the first word.

### 11.7 Tap to speak, tap to send
Refs: `adventure/07`, `adventure/08`, `adventure/09`
One 210 x 72 button, centred, on a white dock under a full-height character.

| State | Icon | Label | Look |
|---|---|---|---|
| Your turn | mic | TAP TO SPEAK | raised blue |
| Recording | three bars | TAP TO SEND | raised blue, same size |
| They are talking | mic | TAP TO SPEAK | sunk, #E5E5E5, #AFAFAF |

### 11.8 Skipping
Refs: `first-lesson-fr/08`, `first-lesson-fr/09`, `first-lesson-fr/26`
Tapping CAN'T SPEAK NOW raises a **yellow** panel, not a red one: #FFF5D3, two-line message 23 bold #CD7900, no icon, yellow CONTINUE. 186 tall. It says how long speaking is off (15 minutes). No penalty anywhere.

### 11.9 Permission and consent
- The iOS microphone alert appears only on the first mic tap, over the exercise, with the field already in its recording look behind it (`legendary-fr/08`, `legendary-fr/09`).
- Sharing recordings is asked in the app's own sheet: mascot in headphones with bars either side, 23 bold line, two sentences, blue ALLOW, blue text link to decline (`speaking-lesson/04`).

---

## 12. Listening exercises

Refs: `first-lesson-fr/20`, `first-lesson-fr/25`, `listen-what-do-you-hear-energy`, `lesson-newest/12`, `radio-new/07`, `radio-new/10`

- **Play + slow pair:** play 119 x 123, slow 83 x 88 with a turtle, 20 apart, bottoms aligned at y 287, centred as a pair. The arcs are already mid-animation in the untouched frame, so it autoplays (**inferred**).
- **Alone:** 130 x 130, centred, y 211 to 341.
- White glyphs. The speaker's arcs fade in and out while it plays.
- **Compact:** the bubble itself splits into two cells, 90 wide each, 81 tall, with a 2pt divider: play | slow, both #1CB0F6 icons (`first-lesson-fr/25`).
- CAN'T LISTEN NOW: upper slot, same yellow panel as speaking.
- **Radio:** scene on top, 2pt rule, question below, 17 bold centred. The clip is a speaker icon + 18 bars, each 3.2 wide on a 6.6 pitch, 4 to 25 tall. **It fills blue left to right as it plays, from #E5E5E5.** Transport: back 5, pause, forward 5, unavailable ones #E5E5E5.
- Story audio: the sentence itself is the progress bar. Unread words are #E5E5E5 and turn #4B4B4B as they are spoken (`story-old/04`).

---

## 13. Main button

| State | Look | Refs |
|---|---|---|
| Nothing chosen | sunk grey, 361 x 44 | `first-lesson-fr/10` |
| Ready | raised green, CHECK. The change is instant on selection | `first-lesson-fr/11` |
| Right | same green, CONTINUE | `first-lesson-fr/12` |
| Wrong | red, GOT IT. CONTINUE if you may retry | `first-lesson-fr/22`, `match-pairs-wrong-energy` |
| Skipped | yellow, CONTINUE | `first-lesson-fr/09` |
| Beats, briefings, claims | green in the lesson, blue outside it | `f9/29`, `roleplay-new/05` |
| Hard mode | yellow with brown ink | `legendary-new/05` |

Label 15 bold caps, tracked. Some exercises put a square outlined button to its left and the main button gives up the room: word-bank toggle 55 wide, gap 15, main 291 (`legendary-fr/10`); hint bulb, then replay after the verdict, 50 wide, gap 7, main 305 (`chess/05`, `chess/06`).

---

## 14. Result panels

Refs: `lesson-newest/16`, `first-lesson-fr/04`, `first-lesson-fr/22`, `first-lesson-fr/24`, `wrong-explain-energy`, `explain-answer/01`

A full-bleed colour block, square corners, no line and no shadow on top. It slides up **behind** the button, which does not move, and covers whatever is there.

```
top + 18   icon 24 circle at x 16     verdict 23 bold at x 52          share x 315   flag x 355
           31.8 per line of text (19 bold label, then 19 regular body)
           wrapped lines pitch 23
bottom     button in its usual slot, 50 below it
```

| Content | Height |
|---|---|
| Verdict only | 157 |
| + one label and one line | 221 |
| + label and a wrapped second line | 244 |
| + two labels and two lines | 284 |
| + extra button in the upper slot | add 56 |

- Icon: solid circle in the ink colour, check or cross in white, 3pt stroke.
- Correct line shows the fix underlined and bold inside your sentence, not on its own.
- Near miss is still green, with a note in place of the praise: "watch the accents" and the right spelling (`first-lesson-fr/07`).
- **Share and flag:** 20 x 23 outline icons, 2.5 stroke, in the panel's ink. In the newest build share is dropped in speaking, listening and stories, and a wrong pair shows neither. After you report, the flag drops to half strength (`new-toast-issue-reported`).
- **Explain button** (upper slot): white face, 2pt outline and 4 lip in a cyan to green gradient, pale diagonal glints. On the correct panel the face is clear. Opens a full screen: your sentence on black, then a card with what was swapped (old word struck through, arrow, new word), two sentences, examples, thumbs (`explain-answer/03`, `explain-mistake/03`).
- Praise rotates: one or two words with an exclamation mark.

---

## 15. Celebrations inside the exercise

Layered by streak, always over the live screen, never blocking CONTINUE.

| Moment | What happens | Refs |
|---|---|---|
| Any right answer | element goes green, sheen, 2 or 3 sparkles, squares off the bar tip, character reacts | `f9/08`, `f9/15` |
| 5 in a row | bar turns orange and catches light; a 12pt bolt runs from the bar to the panel; tiles hop; sticker text lands mid-screen | `first-lesson-fr/18` |
| 10 | thicker bolt, small bolts under the bar, the panel's top edge erupts into a scalloped cloud with squares | `f9/31` |
| Perfect finish | bolts from every edge, the cloud, and the sticker | `lesson-new-energy/01` |

Sticker text: heavy italic caps about 33 tall, white, with a 6 to 8pt orange outline that is thicker at the bottom, 265 wide, centred near y 427. Goal reached in a call is the same thing in yellow (`vc-new/06`).

---

## 16. Mascot beats between exercises

Refs: `f9/16`, `first-lesson-fr/19`, `f9/29`, `f9/32`, `lesson-newest/31`, `hearts-careful-one-more-mistake`, `legendary-new/04`, `legendary-new/07`

The header stays, so it still feels like the same lesson. Three kinds:

1. **Praise, no button.** About 43 bold in green, mascot flying under it, confetti squares. Leaves by itself (**inferred**: no button on screen).
2. **Talk, with CONTINUE.** Mascot pops up from a grey slot 289 x 40, or stands centred (194 x 241). Bubble 183 to 276 wide, 17 to 19 regular, two or three lines.
3. **Peek.** Mascot leans in from the left or right screen edge, tilted about 40 degrees and cropped by the edge, bubble opposite with its tail towards it, middle of the screen (y 367 to 495).

When: after the streak starts, before the harder run, before mistakes come back, at a points milestone, one mistake from failing. Two or three in a lesson, so each still lands. Key words in the bubble go bold in the accent colour.

---

## 17. Video call

Order, newest build (`vc-new/01` to `vc-new/13`):

| # | Screen | Detail |
|---|---|---|
| 1 | Calling | purple gradient #7F4FD1 to #1E143E. 114pt avatar in a ring that is brighter on one side (a sweep), 28 bold line 36 below, round red hang-up button 56 wide, 57 tall with a 4 lip (`vc-new/03`) |
| 2 | In call, your turn | scene fills y 0 to 697.8; dock #141F25 below, 153 tall. Speak button 210 x 72 at y 721.7. (`vc-new/04`) |
| 3 | Recording | same button, three bars, TAP TO SEND (`vc-new/05`) |
| 4 | She talks | button sinks to #3A4650. Captions stream in word by word (`vc-new/06`) |
| 5 | Goal met | counter gets a 4pt white ring and a pulse, sticker text (`vc-new/06`) |
| 6 | How was it | three rows, 361 x 57, gap 11, left-aligned 19 bold. Idle: outline #4D4266, no fill. Selected: fill #342A58, outline #89809D. CONTINUE sunk until picked (`vc-new/07`, `vc-new/08`) |
| 7 | Complete | avatar with sparkles, 28 bold line, three stat tiles 102 x 86: XP, time, **words used** (`vc-new/09`) |
| 8 | Review | transcript with feedback (`vc-new/10` to `vc-new/12`) |

Call furniture:
- Close: 48 circle, x 16, y 75 to 123. No hang-up button during the newest call: X does it.
- Counter pill: 83 x 48, bolt + 0/20 in 17 bold white.
- Caption chip: 43 tall, 21 above the dock, radius 10, black-tinted glass, 19 regular white. Its left edge is fixed for the final width, so words arrive without the text shifting.
- CC toggle: 38 x 30, radius 9, right of the speak button. On is solid #49C0F8 with dark letters.
- The older call was hands-free: only a red hang-up button, no turns (`vc-old/04`). The newer one made turn-taking explicit. Worth noting for anyone building spoken conversation.

### Transcript review

| Part | Spec |
|---|---|
| Ground | #1E123D |
| Header | about 30 bold, centred, two lines, then KEY TAKEAWAY eyebrow and one sentence (19 regular, key words bold), then a 2pt rule |
| Their bubble | avatar 34 x 40 at x 16; bubble from x 75, fill #38315C, 2pt outline #60587D, radius 12, 62 tall; speaker icon + dashed words |
| Your bubble | right edge x 317, tail to x 327, same outline, no fill, 59 tall |
| Gap | 16.5 between messages |
| Feedback | **attached inside your bubble**, below your words, as a tinted footer: "Great" + check, #D7FFB8 on #322D4A; or "Tip" + sparkle, #E5A5FF on #2C1D53. 15 bold label, 15 regular text, pitch 24, exact words quoted in bold |
| No comment | plain bubble. Not every line gets a note |
| Dock | 2pt rule at y 747.7, button 14 below it |

---

## 18. Roleplay

Refs: `roleplay-new/03` to `roleplay-new/18`, `roleplay-old/07`, `roleplay-old/10`, `roleplay-old/14`

1. **Loading** on black, mascot, LOADING..., a joke line.
2. **Goal** in the mascot's bubble: use more words to earn more.
3. **Briefing card** over the scene: 361 x 230, radius 13, 23 bold title, three lines of 19 regular centred, blue button in the main slot (`roleplay-new/05`).
4. **Turn:** character centred in the room, bubble above with speaker icon and a TRANSLATE link. Reply dock: white sheet, y 722 down, 2pt top edge, rounded top.
5. **Reply field** 365 x 60, #F7F7F7. The 48 x 38 button changes job in place: mic, stop, send.
6. **Recording:** 47 bars, 3 wide, 6 pitch, 4 to 20 tall. Quiet bars on the left, the live end on the right, a different shape in each capture (`roleplay-new/07`, `roleplay-old/12`). So this one is a real, smoothed level history that enters from the right (**inferred** from the two stills).
7. Your words land in the field as text you can edit, then send. They fly up as a plain bubble on the right.
8. **While you type** the room fades to about 20% and the bubble docks top left. Suggested words sit in a strip above the keyboard: small translation over the word, 2pt dividers, an eye toggle to hide them. Used ones go grey.
9. **Too short:** no error. The field grows a second line, "1 (2-60 words)" with the count in #EA2B2B, and the send button is a ghost icon with no face (`roleplay-old/14`).
10. **Wrap-up card**, same shape as the briefing.
11. **Review**, light version: their bubble #F7F7F7 with #777777 text; yours white, with a 15 bold tag first ("Great" + check in #58A700, "Revision" + sparkle in #00808F), the line with the fix bold and underlined, then a tinted footer (#EBFFD6 or a pale cyan) with the reason and thumbs (`roleplay-new/17`).
12. **Score** on black: ring with stars, words used, points, NEW RECORD chip (`roleplay-new/18`).

---

## 19. Quitting, running out

**Quit sheet** (`quit-lesson/02`)
- 40% black over the lesson. White sheet from y 442.5, 409 tall, square corners, no handle.
- Mascot 113 x 117, 26 from the top, tearful. Two lines 23 bold centred, pitch 32. Blue 361 x 48 to stay in the upper slot. Red text link (#FF4B4B, 15 bold caps) to leave in the main slot. The safe choice is the big one, the exit is still one tap.

**Two sheet styles are in use.** Square with no handle (quit, out of hearts), and rounded: radius 16, grabber 36 x 5, 6 below the top edge (consent, first mistake, feedback: `speaking-lesson/04`, `lesson-fr-hearts/08`, `giving-feedback/02`). Pick one. The rounded one is the better match for everything else.

**First mistake** (`lesson-fr-hearts/08`): dim everything, cut a white pill hole around the counter, sheet with five 24pt hearts, two lines, one blue button. Only seen on the first mistake.

**One left** (`hearts-careful-one-more-mistake`): peek beat, the number in orange.

**Out** (`out-of-hearts/02`): sheet from y 303.6. Balance top right, 23 bold line, two cards. Chosen card 181 x 267 with a 4pt border, coloured header and a 26pt check badge hung on its corner; the other 174 x 235, 2pt outline, faded if you cannot afford it. Main button names the chosen card. Text link to leave.

**Energy, newest** (`energy-sheet`): full screen, meter, then offer rows; ones you cannot use are drawn in grey, not hidden.

Take the sheets. The mechanic of paying to continue a lesson clashes with "money buys cosmetics only".

---

## 20. Small surfaces

- **Word hint** (`new-hint-tooltip-newword`): opens under the word, 2pt outline, #F7F7F7, radius 12, 16pt arrow, rows pitch 47, 17 regular centred. No dim.
- **Coach mark** (`f9/17`, `lesson-newest/13`): 40% dim, a 54pt round hole on the target, white tip, radius 12, no outline, first words bold. It sits on the exact thing it explains, at the moment that thing appears.
- **Toast, newest** (`new-toast-issue-reported`): 362 x 70 white card, 2pt outline, 6 lip, 17 bold left aligned, 17 above the panel. The lip breaks their own rule, since nothing suggests you can press it. Keep ours flat. Older: #4B4B4B pill (`old-toast-issue-reported`).
- **Report menu** (`report-sheet-combo-x2`): plain iOS glass popover in the system font. The one place the lesson stops looking like Duolingo. Easy to beat with our own sheet: `giving-feedback/02` and `giving-feedback/03` show how they do it when they care: white sheet, one outlined list with 62pt rows and 2pt dividers, chosen row #DDF4FF, SUBMIT sunk until you choose.

---

## 21. Rhythm of one exercise

| Step | What moves |
|---|---|
| Arrive | title, character and answers slide in from the right as a block; header and main button stay (**inferred** from shared positions) |
| Audio | plays by itself; speaker arcs pulse; character's mouth moves |
| Choose | element recolours, stays raised; CHECK rises from sunk to raised |
| CHECK | panel up behind the button; element to green; character reacts; bar grows, tip bursts, streak label |
| CONTINUE | everything but the header leaves |
| Wrong | red panel with the fix; streak resets; the exercise is queued for the end |
| End | peek beat, then each miss again under PREVIOUS MISTAKE, until all are right (**inferred**) |

The bar's step (5 to 7% from a 10% start) implies about 13 to 18 exercises a lesson. The layout changes at almost every step in the captured lessons, so the eye never settles.

Timing is not visible in stills. From the notes on the screen recording in the repo (web, dark): a bubble fills with text in about 300ms, then the mascot moves over the next 700ms.

---

## 22. What this means for our speaking app

Worth taking as is:
1. The raised, sunk, flat rule, and the fixed main slot.
2. Words lighting up in the sentence as they are heard.
3. The mic that widens into its own waveform, and sinks to dots while it thinks.
4. "Can't speak now" as a no-blame exit with a yellow panel.
5. Feedback attached inside the speaker's own bubble, quoting their words, with a tag for the kind of note. Add the timestamp or number our rules ask for.
6. Tap to speak, tap to send, on one button that never changes size.

Where we can do better:
1. A real level meter. Theirs is a fixed shape.
2. Mark the wrong pick red and the right one green, in place.
3. Our own report sheet and toasts in every state.
4. Say what a quiet or clipped recording was. I found no "too quiet" or "did not catch that" state on Mobbin at all.
5. Longer speech. Their exercises are one line long. For a minute of talking, the roleplay strip (true history, scrolling) scales better than the eight bars: a minute at one bar every 200ms is 300 samples, of which the field shows the last 47.

Leave behind: the dumbbell glyph, selling more tries, and all of their sentences.

---

## 23. What I could not confirm

- **Pressed state of a filled button.** Not caught in any still. Geometry is inferred from the disabled and spent states, which all agree.
- **Timing, easing, sound, haptics.** Stills cannot show them. Order of events is from consecutive frames; durations are not.
- **Speech failures.** No "did not catch that", "too quiet" or half-credit state turned up in any search. The only wrong spoken answer on Mobbin is the red flashcard (`lesson-newest/29`).
- **Offline or load errors inside a lesson.** None found.
- **Whether you tap a spoken row or your voice picks it** (11.2), and whether one tap runs the whole flashcard deck (11.3).
- **Exact type sizes.** Inferred from letter heights, plus or minus 1pt.

---

## 24. Sources

### Flows

| Folder | What it is | Mobbin | Files |
|---|---|---|---|
| `adventure` | Speaking adventure | https://mobbin.com/flows/4b193860-04e6-4695-8f97-bf64c55cdbc6 | (session scratch, not kept) mobbin/lesson-player/adventure/ |
| `adventure-old` | Adventure, older | https://mobbin.com/flows/49f2091c-b827-41cd-be23-5e4db02c33ef | (session scratch, not kept) mobbin/lesson-player/adventure-old/ |
| `chess` | Chess lesson, newest | https://mobbin.com/flows/7f446798-f87a-4eb5-8cfe-03e817a1290a | (session scratch, not kept) mobbin/lesson-player/chess/ |
| `explain-answer` | Explain my answer | https://mobbin.com/flows/b159b64a-52d1-447e-9cc4-df9b0a806241 | (session scratch, not kept) mobbin/lesson-player/explain-answer/ |
| `explain-mistake` | Explain my mistake | https://mobbin.com/flows/9f132cec-e131-4643-a5ec-77becb343682 | (session scratch, not kept) mobbin/lesson-player/explain-mistake/ |
| `f9` | First lesson, older (yellow and orange streak) | https://mobbin.com/flows/b736389a-cb5c-4889-8011-a220baf09171 | (session scratch, not kept) mobbin/f9-first-lesson/ |
| `first-lesson-fr` | First lesson, speaking and listening | https://mobbin.com/flows/b80c82f1-fcfc-4528-bea6-2304656964df | (session scratch, not kept) mobbin/lesson-player/first-lesson-fr/ |
| `giving-feedback` | Feedback sheet | https://mobbin.com/flows/696128e4-41db-407f-9810-6b765256a7de | (session scratch, not kept) mobbin/lesson-player/giving-feedback/ |
| `hearts-sheet` | Hearts sheet | https://mobbin.com/flows/e7c315c2-231e-41d2-8508-3deb307318d8 | (session scratch, not kept) mobbin/lesson-player/hearts-sheet/ |
| `legendary-fr` | Hard mode with dictation | https://mobbin.com/flows/3ba53653-dc2e-4111-9517-767d4a0f6fc9 | (session scratch, not kept) mobbin/lesson-player/legendary-fr/ |
| `legendary-ko` | Hard mode, Korean | https://mobbin.com/flows/4aba2c6b-a150-4820-9bbe-1604eb942aa3 | (session scratch, not kept) mobbin/lesson-player/legendary-ko/ |
| `legendary-new` | Hard mode, newest | https://mobbin.com/flows/1968c744-b6a3-43b2-98ad-2c49a55b3c2b | (session scratch, not kept) mobbin/lesson-player/legendary-new/ |
| `lesson-fr-hearts` | Lesson with hearts | https://mobbin.com/flows/40841c36-1296-4b96-95a1-1e1c60c64b83 | (session scratch, not kept) mobbin/lesson-player/lesson-fr-hearts/ |
| `lesson-ko-hearts` | Lesson with hearts, Korean | https://mobbin.com/flows/2f3bfacf-8cf3-44b2-95c6-9b8d0e92acc8 | (session scratch, not kept) mobbin/lesson-player/lesson-ko-hearts/ |
| `lesson-ko-super` | Lesson, paid tier | https://mobbin.com/flows/706ba483-579e-4628-9903-ba0809870d18 | (session scratch, not kept) mobbin/lesson-player/lesson-ko-super/ |
| `lesson-new-energy` | Lesson end, newest | https://mobbin.com/flows/c199f9a9-7a91-4795-8ba5-5a3c24847009 | (session scratch, not kept) mobbin/lesson-player/lesson-new-energy/ |
| `lesson-newest` | Full lesson, newest build | https://mobbin.com/flows/72b4b965-7ed8-4d1a-b471-fafd7082f820 | (session scratch, not kept) mobbin/lesson-player/lesson-newest/ |
| `match-madness` | Timed pairs | https://mobbin.com/flows/aded5331-7345-40ce-950a-1a0b958523a0 | (session scratch, not kept) mobbin/lesson-player/match-madness/ |
| `out-of-hearts` | Out of hearts | https://mobbin.com/flows/971343d0-7807-40af-841e-4b36f224f109 | (session scratch, not kept) mobbin/lesson-player/out-of-hearts/ |
| `practice-for-heart` | Practising for a heart | https://mobbin.com/flows/3722b387-ab24-499c-96d3-0043ee1ab8b0 | (session scratch, not kept) mobbin/lesson-player/practice-for-heart/ |
| `quit-lesson` | Quitting a lesson | https://mobbin.com/flows/66e23089-6f1a-4df1-9498-f8294cdd2c2a | (session scratch, not kept) mobbin/lesson-player/quit-lesson/ |
| `radio-new` | Radio, newest | https://mobbin.com/flows/3baa7f87-a5af-4260-a696-0216c5e038f4 | (session scratch, not kept) mobbin/lesson-player/radio-new/ |
| `radio-old` | Radio, older | https://mobbin.com/flows/05e87a7e-2ecd-4e60-9dc5-093723eb1162 | (session scratch, not kept) mobbin/lesson-player/radio-old/ |
| `rapid-review` | Timed review | https://mobbin.com/flows/14aba456-0e49-4f0f-8671-92f3b61b0172 | (session scratch, not kept) mobbin/lesson-player/rapid-review/ |
| `roleplay-new` | Roleplay, newest | https://mobbin.com/flows/48c160b8-818a-44d4-99eb-7cb23a1f7593 | (session scratch, not kept) mobbin/lesson-player/roleplay-new/ |
| `roleplay-old` | Roleplay, older | https://mobbin.com/flows/39a1fe9c-a07b-4001-a6ef-aec7023259e3 | (session scratch, not kept) mobbin/lesson-player/roleplay-old/ |
| `speaking-lesson` | Speaking lesson, older | https://mobbin.com/flows/eeed3ac8-ec59-44f8-9758-a08ada0a1063 | (session scratch, not kept) mobbin/lesson-player/speaking-lesson/ |
| `story-new` | Story, newest | https://mobbin.com/flows/575fd797-97ff-4410-8a1c-bce493e3fdfc | (session scratch, not kept) mobbin/lesson-player/story-new/ |
| `story-old` | Story, older | https://mobbin.com/flows/1ff832eb-e370-438f-960e-b19609d66685 | (session scratch, not kept) mobbin/lesson-player/story-old/ |
| `vc-new` | Video call, newest | https://mobbin.com/flows/34ada7d9-2e67-4b37-bf3f-04c44f95f7c3 | (session scratch, not kept) mobbin/lesson-player/vc-new/ |
| `vc-old` | Video call, older hands-free | https://mobbin.com/flows/86b5ec5e-407f-4359-8de0-4ef8a838dfe3 | (session scratch, not kept) mobbin/lesson-player/vc-old/ |
| `vc-tab` | Video call tab | https://mobbin.com/flows/7511e23c-104d-46e1-945a-ceb851f4fbe9 | (session scratch, not kept) mobbin/lesson-player/vc-tab/ |

Contact sheets of every flow: (session scratch, not kept) mobbin/lesson-player/_sheets/

### Screens cited

| Ref | Mobbin | File |
|---|---|---|
| `adventure/07` | https://mobbin.com/screens/ed122717-5018-4352-9b1d-673adcf0ecbe | (session scratch, not kept) mobbin/lesson-player/adventure/07.webp |
| `adventure/08` | https://mobbin.com/screens/850bde2c-7ef4-472b-919f-a23b12fa507b | (session scratch, not kept) mobbin/lesson-player/adventure/08.webp |
| `adventure/09` | https://mobbin.com/screens/68ec240c-ea0d-49aa-a29c-e863cf46581b | (session scratch, not kept) mobbin/lesson-player/adventure/09.webp |
| `chess/05` | https://mobbin.com/screens/0e70c6d4-d220-44c4-89d1-4ae085a2a145 | (session scratch, not kept) mobbin/lesson-player/chess/05.webp |
| `chess/06` | https://mobbin.com/screens/2e57fb98-8cc1-45c1-9e67-0e0cb108de66 | (session scratch, not kept) mobbin/lesson-player/chess/06.webp |
| `explain-answer/01` | https://mobbin.com/screens/3e3414a9-6363-4ffa-a994-64747c616c8b | (session scratch, not kept) mobbin/lesson-player/explain-answer/01.webp |
| `explain-answer/03` | https://mobbin.com/screens/26c5c998-56b0-410b-9f81-326fdb66dcaa | (session scratch, not kept) mobbin/lesson-player/explain-answer/03.webp |
| `explain-mistake/03` | https://mobbin.com/screens/73e7d41e-84a9-4d61-8ee6-816af9f7a331 | (session scratch, not kept) mobbin/lesson-player/explain-mistake/03.webp |
| `f9/08` | https://mobbin.com/screens/2f48b13e-13fc-40d4-ac10-09da0590b582 | (session scratch, not kept) mobbin/f9-first-lesson/08.webp |
| `f9/10` | https://mobbin.com/screens/2b6aebcc-ae02-4a69-a5e3-4d34933dc642 | (session scratch, not kept) mobbin/f9-first-lesson/10.webp |
| `f9/15` | https://mobbin.com/screens/7f5a1c40-dfa0-4b14-a736-591748066f84 | (session scratch, not kept) mobbin/f9-first-lesson/15.webp |
| `f9/16` | https://mobbin.com/screens/af5bb298-fe77-4dd3-b61a-1130a7ae55f3 | (session scratch, not kept) mobbin/f9-first-lesson/16.webp |
| `f9/17` | https://mobbin.com/screens/d9a9eab5-2716-41b0-ae5e-7a6037af000a | (session scratch, not kept) mobbin/f9-first-lesson/17.webp |
| `f9/23` | https://mobbin.com/screens/031ec264-7c0b-4bf1-8536-bf827dbc5fec | (session scratch, not kept) mobbin/f9-first-lesson/23.webp |
| `f9/29` | https://mobbin.com/screens/be70bcb8-c166-4a9d-bed7-23013f07f9d5 | (session scratch, not kept) mobbin/f9-first-lesson/29.webp |
| `f9/31` | https://mobbin.com/screens/a58cc562-4739-4cb0-9455-388c29abc4f5 | (session scratch, not kept) mobbin/f9-first-lesson/31.webp |
| `f9/32` | https://mobbin.com/screens/32c2fe20-8063-4de3-930d-0fa538dc995c | (session scratch, not kept) mobbin/f9-first-lesson/32.webp |
| `f9/33` | https://mobbin.com/screens/d0051a7b-fb02-4792-b8ef-51a9fa38b112 | (session scratch, not kept) mobbin/f9-first-lesson/33.webp |
| `first-lesson-fr/02` | https://mobbin.com/screens/68634e56-78f8-484d-aedb-a2cb6117d216 | (session scratch, not kept) mobbin/lesson-player/first-lesson-fr/02.webp |
| `first-lesson-fr/03` | https://mobbin.com/screens/c9f6fa01-ee81-42fa-aa7f-fc8125197b14 | (session scratch, not kept) mobbin/lesson-player/first-lesson-fr/03.webp |
| `first-lesson-fr/04` | https://mobbin.com/screens/33d32d0d-5778-45c9-bc6d-8496bab70db8 | (session scratch, not kept) mobbin/lesson-player/first-lesson-fr/04.webp |
| `first-lesson-fr/07` | https://mobbin.com/screens/dd4176cc-8b60-49d2-bfa6-7f5f659dd262 | (session scratch, not kept) mobbin/lesson-player/first-lesson-fr/07.webp |
| `first-lesson-fr/08` | https://mobbin.com/screens/83221909-b1cb-45fb-8082-cc191e7d766c | (session scratch, not kept) mobbin/lesson-player/first-lesson-fr/08.webp |
| `first-lesson-fr/09` | https://mobbin.com/screens/3cb04bcd-a3fb-48b5-b36d-a6c08b9a6151 | (session scratch, not kept) mobbin/lesson-player/first-lesson-fr/09.webp |
| `first-lesson-fr/10` | https://mobbin.com/screens/e1a3317b-ed9a-4d60-9ea7-ef628b91aa7a | (session scratch, not kept) mobbin/lesson-player/first-lesson-fr/10.webp |
| `first-lesson-fr/11` | https://mobbin.com/screens/f5200842-1447-4757-8f2e-90aa72d1d69a | (session scratch, not kept) mobbin/lesson-player/first-lesson-fr/11.webp |
| `first-lesson-fr/12` | https://mobbin.com/screens/1da712f3-69e0-4ca7-bd5b-e32e5b544949 | (session scratch, not kept) mobbin/lesson-player/first-lesson-fr/12.webp |
| `first-lesson-fr/15` | https://mobbin.com/screens/22d8e6a5-42d6-4168-9d52-e129d06e5bcd | (session scratch, not kept) mobbin/lesson-player/first-lesson-fr/15.webp |
| `first-lesson-fr/17` | https://mobbin.com/screens/ee7cd425-4c81-47bb-9035-68cf979a017a | (session scratch, not kept) mobbin/lesson-player/first-lesson-fr/17.webp |
| `first-lesson-fr/18` | https://mobbin.com/screens/257705a3-5bfb-47a9-b728-42050bd54be5 | (session scratch, not kept) mobbin/lesson-player/first-lesson-fr/18.webp |
| `first-lesson-fr/19` | https://mobbin.com/screens/92705902-10f2-4dd7-b46f-21fe7732cfff | (session scratch, not kept) mobbin/lesson-player/first-lesson-fr/19.webp |
| `first-lesson-fr/20` | https://mobbin.com/screens/a93fa0d8-0b53-4cec-bb29-2e7838163ea0 | (session scratch, not kept) mobbin/lesson-player/first-lesson-fr/20.webp |
| `first-lesson-fr/22` | https://mobbin.com/screens/9c29a755-6d72-496b-81d0-497c6a4120f7 | (session scratch, not kept) mobbin/lesson-player/first-lesson-fr/22.webp |
| `first-lesson-fr/24` | https://mobbin.com/screens/57d38f9d-5bee-42f9-96f8-85b05f3bf835 | (session scratch, not kept) mobbin/lesson-player/first-lesson-fr/24.webp |
| `first-lesson-fr/25` | https://mobbin.com/screens/c0690581-0e10-41a3-a291-522df12fb181 | (session scratch, not kept) mobbin/lesson-player/first-lesson-fr/25.webp |
| `first-lesson-fr/26` | https://mobbin.com/screens/77bc0da5-f18f-45bb-a451-540cd9a1bc90 | (session scratch, not kept) mobbin/lesson-player/first-lesson-fr/26.webp |
| `giving-feedback/02` | https://mobbin.com/screens/f6732d72-7715-44a5-9a4b-630f4acfff42 | (session scratch, not kept) mobbin/lesson-player/giving-feedback/02.webp |
| `giving-feedback/03` | https://mobbin.com/screens/238851d6-235c-47c5-b02d-aaa6da706664 | (session scratch, not kept) mobbin/lesson-player/giving-feedback/03.webp |
| `legendary-fr/07` | https://mobbin.com/screens/01f13a02-3702-4696-99e5-a483d614e9af | (session scratch, not kept) mobbin/lesson-player/legendary-fr/07.webp |
| `legendary-fr/08` | https://mobbin.com/screens/c6a4545b-9c03-41a5-be44-16bb993f5dc2 | (session scratch, not kept) mobbin/lesson-player/legendary-fr/08.webp |
| `legendary-fr/09` | https://mobbin.com/screens/e087799d-7772-4169-a790-9a6b81ba53b2 | (session scratch, not kept) mobbin/lesson-player/legendary-fr/09.webp |
| `legendary-fr/10` | https://mobbin.com/screens/7ecdc620-2724-48fa-a93e-5d08a47cb498 | (session scratch, not kept) mobbin/lesson-player/legendary-fr/10.webp |
| `legendary-fr/11` | https://mobbin.com/screens/4f76aea8-9a2a-4f0b-975a-f8a51bfda8b7 | (session scratch, not kept) mobbin/lesson-player/legendary-fr/11.webp |
| `legendary-new/04` | https://mobbin.com/screens/4277fab0-4253-4266-abd2-34601c1fe0e0 | (session scratch, not kept) mobbin/lesson-player/legendary-new/04.webp |
| `legendary-new/05` | https://mobbin.com/screens/c1d0e1c6-2633-4424-ab10-d5b18f197cc5 | (session scratch, not kept) mobbin/lesson-player/legendary-new/05.webp |
| `legendary-new/07` | https://mobbin.com/screens/ab0bc966-e857-4d24-aa99-53e55da3c1b5 | (session scratch, not kept) mobbin/lesson-player/legendary-new/07.webp |
| `lesson-fr-hearts/04` | https://mobbin.com/screens/9baf97d1-a3e4-4ec3-b796-c3b199e90154 | (session scratch, not kept) mobbin/lesson-player/lesson-fr-hearts/04.webp |
| `lesson-fr-hearts/08` | https://mobbin.com/screens/23e4c596-9436-4231-951f-a1198215c5f7 | (session scratch, not kept) mobbin/lesson-player/lesson-fr-hearts/08.webp |
| `lesson-fr-hearts/10` | https://mobbin.com/screens/a492b203-32b1-4ab4-b52a-0b4a8b2471df | (session scratch, not kept) mobbin/lesson-player/lesson-fr-hearts/10.webp |
| `lesson-ko-hearts/14` | https://mobbin.com/screens/473c4a6a-1d13-4842-8eec-11b81b32e213 | (session scratch, not kept) mobbin/lesson-player/lesson-ko-hearts/14.webp |
| `lesson-ko-super/04` | https://mobbin.com/screens/84acc05f-5766-4d70-bd79-7357f3fab928 | (session scratch, not kept) mobbin/lesson-player/lesson-ko-super/04.webp |
| `lesson-ko-super/07` | https://mobbin.com/screens/f8b3cc60-fc90-4389-85a3-4a9dfbdac670 | (session scratch, not kept) mobbin/lesson-player/lesson-ko-super/07.webp |
| `lesson-ko-super/10` | https://mobbin.com/screens/8d7d3860-6c72-40d9-96c1-917e56775e04 | (session scratch, not kept) mobbin/lesson-player/lesson-ko-super/10.webp |
| `lesson-new-energy/01` | https://mobbin.com/screens/5031be58-3ae8-4951-926f-4d448430399a | (session scratch, not kept) mobbin/lesson-player/lesson-new-energy/01.webp |
| `lesson-newest/03` | https://mobbin.com/screens/e7b65408-549c-4369-8c6d-6f7c97b2bfc8 | (session scratch, not kept) mobbin/lesson-player/lesson-newest/03.webp |
| `lesson-newest/04` | https://mobbin.com/screens/29316184-d3f6-4c7e-86d9-7283d5dc7038 | (session scratch, not kept) mobbin/lesson-player/lesson-newest/04.webp |
| `lesson-newest/05` | https://mobbin.com/screens/c5f85218-e787-4587-8e50-af18a9fc8ef2 | (session scratch, not kept) mobbin/lesson-player/lesson-newest/05.webp |
| `lesson-newest/09` | https://mobbin.com/screens/81b520ac-e864-4e64-bc18-f16caca3b124 | (session scratch, not kept) mobbin/lesson-player/lesson-newest/09.webp |
| `lesson-newest/12` | https://mobbin.com/screens/7820a640-d3d6-426d-9393-6f28aa007de3 | (session scratch, not kept) mobbin/lesson-player/lesson-newest/12.webp |
| `lesson-newest/13` | https://mobbin.com/screens/3d1e792b-518f-4038-bc2c-30e1a9017893 | (session scratch, not kept) mobbin/lesson-player/lesson-newest/13.webp |
| `lesson-newest/16` | https://mobbin.com/screens/ed029f55-5e77-4189-984d-8649255c9d88 | (session scratch, not kept) mobbin/lesson-player/lesson-newest/16.webp |
| `lesson-newest/17` | https://mobbin.com/screens/ac667415-3303-44d0-b43f-4b284e85da0d | (session scratch, not kept) mobbin/lesson-player/lesson-newest/17.webp |
| `lesson-newest/18` | https://mobbin.com/screens/42b77717-682f-45a6-836e-bd609d4479fd | (session scratch, not kept) mobbin/lesson-player/lesson-newest/18.webp |
| `lesson-newest/19` | https://mobbin.com/screens/4cd5f06b-b79a-4e99-b6b0-8944b92ebd18 | (session scratch, not kept) mobbin/lesson-player/lesson-newest/19.webp |
| `lesson-newest/20` | https://mobbin.com/screens/12e43447-33df-4196-ba31-8c2fc8deabb9 | (session scratch, not kept) mobbin/lesson-player/lesson-newest/20.webp |
| `lesson-newest/21` | https://mobbin.com/screens/8199682b-96e6-4d64-be65-98e3dd309fc2 | (session scratch, not kept) mobbin/lesson-player/lesson-newest/21.webp |
| `lesson-newest/22` | https://mobbin.com/screens/bfdbb9c2-d906-4849-bbd2-4d48cecaa70a | (session scratch, not kept) mobbin/lesson-player/lesson-newest/22.webp |
| `lesson-newest/23` | https://mobbin.com/screens/fef04cab-1e14-4875-99cc-f56f4f24e4ee | (session scratch, not kept) mobbin/lesson-player/lesson-newest/23.webp |
| `lesson-newest/25` | https://mobbin.com/screens/825f56d8-92e5-48b1-9d1f-a09a2986c08e | (session scratch, not kept) mobbin/lesson-player/lesson-newest/25.webp |
| `lesson-newest/26` | https://mobbin.com/screens/32152f82-25d6-4f8e-af8c-b71e9b9c88cc | (session scratch, not kept) mobbin/lesson-player/lesson-newest/26.webp |
| `lesson-newest/27` | https://mobbin.com/screens/83a1a886-fda3-4aff-aba8-94928f7b6b23 | (session scratch, not kept) mobbin/lesson-player/lesson-newest/27.webp |
| `lesson-newest/28` | https://mobbin.com/screens/bbec6830-9a79-45c5-b60b-7d3c24d69603 | (session scratch, not kept) mobbin/lesson-player/lesson-newest/28.webp |
| `lesson-newest/29` | https://mobbin.com/screens/91768714-d986-42b7-8117-6166476e2ace | (session scratch, not kept) mobbin/lesson-player/lesson-newest/29.webp |
| `lesson-newest/30` | https://mobbin.com/screens/a8db96b1-31d0-46aa-bf74-0ca30e8e3b44 | (session scratch, not kept) mobbin/lesson-player/lesson-newest/30.webp |
| `lesson-newest/31` | https://mobbin.com/screens/03b44d7c-8c02-4a82-b830-dec74873af9c | (session scratch, not kept) mobbin/lesson-player/lesson-newest/31.webp |
| `out-of-hearts/02` | https://mobbin.com/screens/6522b28a-d171-4fc9-82d0-c64516465147 | (session scratch, not kept) mobbin/lesson-player/out-of-hearts/02.webp |
| `quit-lesson/02` | https://mobbin.com/screens/6f324e23-5ccb-41bc-a222-2a754730c123 | (session scratch, not kept) mobbin/lesson-player/quit-lesson/02.webp |
| `radio-new/07` | https://mobbin.com/screens/d5f64146-14b7-4bbd-96a0-2b7f1057e546 | (session scratch, not kept) mobbin/lesson-player/radio-new/07.webp |
| `radio-new/08` | https://mobbin.com/screens/f9982fb3-93cb-428a-b041-42f06d4d017c | (session scratch, not kept) mobbin/lesson-player/radio-new/08.webp |
| `radio-new/10` | https://mobbin.com/screens/9dcf6674-5727-4d51-8c28-5776802d366c | (session scratch, not kept) mobbin/lesson-player/radio-new/10.webp |
| `radio-old/07` | https://mobbin.com/screens/aac77036-b23b-458e-abff-5b3de9bab287 | (session scratch, not kept) mobbin/lesson-player/radio-old/07.webp |
| `radio-old/12` | https://mobbin.com/screens/85eca97d-7998-4d26-94c5-ac7f740f03b0 | (session scratch, not kept) mobbin/lesson-player/radio-old/12.webp |
| `radio-old/13` | https://mobbin.com/screens/4a1bcace-09b6-464c-870a-5a2e6a354c5d | (session scratch, not kept) mobbin/lesson-player/radio-old/13.webp |
| `rapid-review/04` | https://mobbin.com/screens/faf99c88-e9a5-44ef-8e7d-3335018c4781 | (session scratch, not kept) mobbin/lesson-player/rapid-review/04.webp |
| `roleplay-new/03` | https://mobbin.com/screens/859fdde2-79bd-4d4a-afed-c9a0a874a57e | (session scratch, not kept) mobbin/lesson-player/roleplay-new/03.webp |
| `roleplay-new/05` | https://mobbin.com/screens/715f478b-6353-4a99-a079-1500411d0245 | (session scratch, not kept) mobbin/lesson-player/roleplay-new/05.webp |
| `roleplay-new/07` | https://mobbin.com/screens/255e5cef-eff5-49a3-b645-60eeba667138 | (session scratch, not kept) mobbin/lesson-player/roleplay-new/07.webp |
| `roleplay-new/17` | https://mobbin.com/screens/51aeb8a7-4a9a-4f3e-91b4-45a73602fd1f | (session scratch, not kept) mobbin/lesson-player/roleplay-new/17.webp |
| `roleplay-new/18` | https://mobbin.com/screens/6c1dfd80-e7b9-4895-992c-780268d0b799 | (session scratch, not kept) mobbin/lesson-player/roleplay-new/18.webp |
| `roleplay-old/07` | https://mobbin.com/screens/e02f7ab9-3680-4581-8b11-a2ed718a37ba | (session scratch, not kept) mobbin/lesson-player/roleplay-old/07.webp |
| `roleplay-old/10` | https://mobbin.com/screens/65a509d0-ab1e-405b-b0ba-2411a02518de | (session scratch, not kept) mobbin/lesson-player/roleplay-old/10.webp |
| `roleplay-old/12` | https://mobbin.com/screens/2050ebd3-ef79-4dfb-abf6-908aee141d00 | (session scratch, not kept) mobbin/lesson-player/roleplay-old/12.webp |
| `roleplay-old/14` | https://mobbin.com/screens/f0393d6f-064e-4c2f-88a0-46febaf99d31 | (session scratch, not kept) mobbin/lesson-player/roleplay-old/14.webp |
| `speaking-lesson/03` | https://mobbin.com/screens/1fc80ea2-7240-48b8-ac37-d034dc667bb2 | (session scratch, not kept) mobbin/lesson-player/speaking-lesson/03.webp |
| `speaking-lesson/04` | https://mobbin.com/screens/98e37fa6-093e-4a36-bc59-d1d562be3003 | (session scratch, not kept) mobbin/lesson-player/speaking-lesson/04.webp |
| `speaking-lesson/05` | https://mobbin.com/screens/d9c33366-2682-47ad-8151-0ad3f71dc33a | (session scratch, not kept) mobbin/lesson-player/speaking-lesson/05.webp |
| `speaking-lesson/06` | https://mobbin.com/screens/d2fe855e-0869-4849-b25a-3bb0cfc89b6f | (session scratch, not kept) mobbin/lesson-player/speaking-lesson/06.webp |
| `speaking-lesson/07` | https://mobbin.com/screens/d944f414-3c51-449b-a0cb-2670ebd7b849 | (session scratch, not kept) mobbin/lesson-player/speaking-lesson/07.webp |
| `speaking-lesson/08` | https://mobbin.com/screens/2a3bcf7b-9f98-4a83-accb-49cd83325bf2 | (session scratch, not kept) mobbin/lesson-player/speaking-lesson/08.webp |
| `speaking-lesson/09` | https://mobbin.com/screens/98c457e5-fa97-4b37-ad38-985328737b3d | (session scratch, not kept) mobbin/lesson-player/speaking-lesson/09.webp |
| `story-new/04` | https://mobbin.com/screens/bc43c955-888d-458b-9b10-70ad7a6f631f | (session scratch, not kept) mobbin/lesson-player/story-new/04.webp |
| `story-new/07` | https://mobbin.com/screens/8b683d7b-43d7-4845-ac42-f95dd6688591 | (session scratch, not kept) mobbin/lesson-player/story-new/07.webp |
| `story-new/08` | https://mobbin.com/screens/9fef6dac-32f1-4926-b498-cdc1ffe981a9 | (session scratch, not kept) mobbin/lesson-player/story-new/08.webp |
| `story-new/09` | https://mobbin.com/screens/9f0cb471-d0db-4ce2-b95d-78526ff057c7 | (session scratch, not kept) mobbin/lesson-player/story-new/09.webp |
| `story-new/10` | https://mobbin.com/screens/3b616a3f-6b94-4610-b4e1-9c3508b1548c | (session scratch, not kept) mobbin/lesson-player/story-new/10.webp |
| `story-old/04` | https://mobbin.com/screens/be1366b7-18f2-4e8b-be17-d103f945718c | (session scratch, not kept) mobbin/lesson-player/story-old/04.webp |
| `vc-new/01` | https://mobbin.com/screens/a5b15916-fba9-4c56-9e9e-db3be35872a5 | (session scratch, not kept) mobbin/lesson-player/vc-new/01.webp |
| `vc-new/03` | https://mobbin.com/screens/9cf31d9d-528c-4fab-8960-40bb1decf8a1 | (session scratch, not kept) mobbin/lesson-player/vc-new/03.webp |
| `vc-new/04` | https://mobbin.com/screens/28505b1e-64a4-4607-aee8-4983e90ee49b | (session scratch, not kept) mobbin/lesson-player/vc-new/04.webp |
| `vc-new/05` | https://mobbin.com/screens/349cbf7f-af5f-4de6-9e0f-a178530ff6d1 | (session scratch, not kept) mobbin/lesson-player/vc-new/05.webp |
| `vc-new/06` | https://mobbin.com/screens/e8f6a18b-fce7-4236-bb62-739cb54cb3e7 | (session scratch, not kept) mobbin/lesson-player/vc-new/06.webp |
| `vc-new/07` | https://mobbin.com/screens/1a9e1a67-9d93-46e3-a14d-0a5b379db838 | (session scratch, not kept) mobbin/lesson-player/vc-new/07.webp |
| `vc-new/08` | https://mobbin.com/screens/27896aff-3c78-4f38-9b64-6d9ce977a701 | (session scratch, not kept) mobbin/lesson-player/vc-new/08.webp |
| `vc-new/09` | https://mobbin.com/screens/16611890-89fa-4274-89c6-64706235c3fe | (session scratch, not kept) mobbin/lesson-player/vc-new/09.webp |
| `vc-new/10` | https://mobbin.com/screens/66327b6e-0b5c-4494-995c-079525a19d4b | (session scratch, not kept) mobbin/lesson-player/vc-new/10.webp |
| `vc-new/11` | https://mobbin.com/screens/60331043-f3ea-41f2-8ca6-ab4383942f17 | (session scratch, not kept) mobbin/lesson-player/vc-new/11.webp |
| `vc-new/12` | https://mobbin.com/screens/e52bc77d-9401-408c-bb79-f6cde9508597 | (session scratch, not kept) mobbin/lesson-player/vc-new/12.webp |
| `vc-new/13` | https://mobbin.com/screens/02544e61-aefd-4d89-815e-ffcc83d83539 | (session scratch, not kept) mobbin/lesson-player/vc-new/13.webp |
| `vc-old/04` | https://mobbin.com/screens/ddb09b6f-e13a-49b3-b0d4-15ef8c43f427 | (session scratch, not kept) mobbin/lesson-player/vc-old/04.webp |
| `challenge-five-orange-hearts` | https://mobbin.com/screens/0d94548a-847e-44c2-88f3-0c25fa5409a5 | (session scratch, not kept) mobbin/lesson-player/challenge-five-orange-hearts.webp |
| `energy-sheet` | https://mobbin.com/screens/d6a2c6fe-f807-4485-b505-7778c7b59847 | (session scratch, not kept) mobbin/lesson-player/energy-sheet.webp |
| `hearts-careful-one-more-mistake` | https://mobbin.com/screens/3c700cfa-f55b-4011-8b03-119f925788d5 | (session scratch, not kept) mobbin/lesson-player/hearts-careful-one-more-mistake.webp |
| `listen-what-do-you-hear-energy` | https://mobbin.com/screens/db08c4cb-6d65-489b-9374-270dbbc8e617 | (session scratch, not kept) mobbin/lesson-player/listen-what-do-you-hear-energy.webp |
| `match-pairs-wrong-energy` | https://mobbin.com/screens/7de01cab-8b7e-4a34-b6f4-a8feb36d37ad | (session scratch, not kept) mobbin/lesson-player/match-pairs-wrong-energy.webp |
| `new-complete-sentence-idle` | https://mobbin.com/screens/fa963b87-61a6-40be-8192-3060fe947088 | (session scratch, not kept) mobbin/lesson-player/new-complete-sentence-idle.webp |
| `new-correct-green-tiles` | https://mobbin.com/screens/ed029f55-5e77-4189-984d-8649255c9d88 | (session scratch, not kept) mobbin/lesson-player/new-correct-green-tiles.webp |
| `new-hard-exercise-ready` | https://mobbin.com/screens/bb075437-bdb1-4c18-ab7b-fdeb460bf3dd | (session scratch, not kept) mobbin/lesson-player/new-hard-exercise-ready.webp |
| `new-hint-tooltip-newword` | https://mobbin.com/screens/f7262955-3afd-4e31-ae9b-a90fdf91ea0e | (session scratch, not kept) mobbin/lesson-player/new-hint-tooltip-newword.webp |
| `new-listen-selected` | https://mobbin.com/screens/c5557d96-ba8a-42f6-a4ce-40fdb0c6d7a7 | (session scratch, not kept) mobbin/lesson-player/new-listen-selected.webp |
| `new-toast-issue-reported` | https://mobbin.com/screens/a1d54661-39f7-4ae3-a1d5-ec01bf9f5ccb | (session scratch, not kept) mobbin/lesson-player/new-toast-issue-reported.webp |
| `old-toast-issue-reported` | https://mobbin.com/screens/10b098b9-43f2-4ec7-ab50-ecfcb1d91fd2 | (session scratch, not kept) mobbin/lesson-player/old-toast-issue-reported.webp |
| `report-sheet-combo-x2` | https://mobbin.com/screens/c69cb672-d814-435e-814e-cb4502471425 | (session scratch, not kept) mobbin/lesson-player/report-sheet-combo-x2.webp |
| `wrong-explain-energy` | https://mobbin.com/screens/81b520ac-e864-4e64-bc18-f16caca3b124 | (session scratch, not kept) mobbin/lesson-player/wrong-explain-energy.webp |
| `wrong-tiles-marked-hearts` | https://mobbin.com/screens/999d36c0-e831-4345-94e1-896367f1d7fe | (session scratch, not kept) mobbin/lesson-player/wrong-tiles-marked-hearts.webp |
