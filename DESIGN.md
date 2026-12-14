# DESIGN.md, Ethos

Nothing here is banned. One question decides everything: does it move the screen closer to the reference? A shadow, a blur, a gradient, a spring, a loop: if the reference has it and it earns its place on this screen, use it. If a token is missing, add it, then use it.

## What premium means here

The target, described so you can see it, not policed so you can grep it.

- **Type carries the hierarchy.** Lexend for everything (#557): 700/800 for numbers and titles, regular for body, and a clock's digits held still. Big numbers, small labels, generous air between them. When a screen feels flat, the first suspects are weight contrast and spacing, not colour.
- **The tap has no colour of its own** (#459, Timothy: "the orange button is ugly ... a futuristic gradient 3D against a flat button", then "8 for home and 10 for feedback" from the ten in `docs/look/buttons/`). On the page it is ink, the darkest thing there, and the lightest in dark. On a coloured card it is cut from the card: a pale tint of the card's colour with the card's deep tone for its word, so nothing beside a 3D object is a second colour. Where it moves you on it carries an arrow. Terracotta, which was the tap, is the warm accent that is left: a link, the mark that plays a moment, the caret, focus. Sage means earned. Plum means paid. Stone on a plain ground holds the room. Colour is information first, but richness is welcome: a warm tinted shadow, a grain on the ground, a scrim with a little blur under a sheet.
- **Plum is the tier, and nothing else.** Where the app says a surface belongs to Premium it says it in plum, in the same word, with the same mark, every time: `components/PremiumMark.tsx`. Nine spellings of one tier read as nine features. Plum never means tap: a premium card's action is cut from the card as a tap on any coloured card is, a pale tint with the plum for its word (#459). Plum never means earned, because sage is stars and streaks and anything worked for, and an allowance you were given is not a thing you earned. The mark is a door, never a padlock: the ellipsis stays, the counter still counts, the row still says how many recordings are behind it. The mark names the tier; it never hides the number.
- **Depth is real.** A card sits on the ground and has a fill. It can cast a soft warm shadow or stand on a raised step, whichever reads better beside the reference. Choose per screen, keep it consistent within one.
- **Continuity.** A state change shows where it came from, what caused it, or what was earned. Sheets rise, results land, the ring grows out of the Record button, the active tab dot slides. Springs are right for celebration and for anything a finger drags. 200ms is the default, not the ceiling: a sheet or a page push can take 350, a celebration 600. Nothing teleports.
- **Speed is the loudest signal.** Under 100ms perceived in the recording loop. Optimistic writes. Measured numbers render instantly, the judged read streams in. Skeletons reserve exact space so nothing shifts.
- **Finished means every state exists.** Empty (designed, one action, Demos where it fits), loading, error with retry, populated. Every control has a visible focus and pressed state. Keyboard works, Escape closes. Reduced motion collapses to fades. On a phone the layout reconfigures, targets are 44px, the primary tap is 48px and bottom anchored above the safe area.
- **Pictures are glyphs, not clip art** (#559, Timothy: "the lesson icons still look like shit"). A lesson's picture is one colour in two or three strengths, the ground choosing its ink, the way a system symbol is drawn. No disc, coin or plate behind a picture to rescue it from its ground: if it needs one, the picture is wrong. Colour and character belong to Demos and the stat marks.
- **Demos** shows up at moments: an empty state, a milestone, a first recording. His presence should feel like an arrival, not wallpaper.

## What this pass enforces

Ten principles from the design pass (#326) and an eleventh from Apple's guidelines (#440 to #449), each a thing you can count on a screenshot. Break one only where the screen looks better for it, and log why.

1. **One lifted thing.** At most one `elev-2` per screen, the card holding the one tap. Every other card is `.card`. No card inside a card, no filled tile inside a card.
2. **One tap, one shape, no colour of its own** (#459). Exactly one filled tap per screen and no hover step. On the page it is ink (`.tap`, `ACTION_CLASS`); on a coloured card it is cut from the card (`.tap-tonal`, `ACTION_TONAL_CLASS`: Today's Start, the plum sheet); the tap that moves you on carries its arrow (`ACTION_ARROW_CLASS` with `<TapArrow />`: the results' way on and the tap under Lessons' Up next, #460). No terracotta fill but Stop's (terracotta-600), so red means a take is running. Chips and taps are pills (`rounded-tap`: the one tap and every 44 to 48px secondary button), Record the only circle, and ink like every tap on the page. Plum only as PremiumMark and the two Premium surfaces. Earned glyphs (a star, a coin) are gold, `--color-amber` with a 1px rim in light; a stat's mark (the streak's flame, the best streak's crowned flame, the freeze, XP, a game's cup) is a 3D object in its own colours since #487 (`StatIcon`) and takes no `.earned-lit`; earned fills, bars and numbers are sage, and sage is only ever something earned. The Shop's Buy and its Your picture toggle, which spend and wear what speaking earned, are the named sage taps (#165, #488).
3. **Type has a scale.** 34 / 26 / 20 / 17 / 16 / 15 / 14 / 13 / 11, numbers 72 / 56 / 36 / 24 / 17 at 800. 11 is the floor (#450): the smallest type an iPhone sets, and nothing a person reads goes under it. The count of arbitrary `text-[…]` sizes only goes down. Heavy letters are tracked in as far as they allow and no further: -0.012em, the point past which Lexend's pairs touch (#454, #557), and numbers -0.005em. The sizes are never restated for a larger text setting: the whole page is shown larger (#451), and a hero already at display size (Today's topic, the recorder's) is sized to the screen, so it holds its size on the glass while the rest grows.
4. **Capitals are for data.** Tracked caps only on data column heads and stat labels (plus the PremiumMark and Settings' iOS group heads), three lines per 844pt viewport at most, a table's head row counting as one (Settings' group heads and the Stair's months are named uses), one idea per eyebrow, no ` · ` compounds. `scripts/check-apple.mjs` counts them. An eyebrow in a card is sentence case 13/600.
5. **One header, one way back.** ScreenHeader's large title or a BackLink at the same 44px geometry, its chevron at the bar's x and y; no ← or → in a label; every row-shaped door ends in the same stone-400 Disclosure. Back retraces: it returns the parent as it was left (#442), and a back with nowhere to name is the chevron alone. Tabs swap in place and keep their place (#443).
6. **A trait wears its colour and its name**, everywhere it appears, from `content/traits.ts`.
7. **Rhythm belongs to the parent.** First block mt-5 under a title, sections mt-7, head to content mt-3, card to card gap-3, card p-4, hero p-5; no empty band over 64px at 390x844, so a screen with room to spare gives it to its stage or its art, never to ground (#368); the one tap 48px, bottom-anchored, clear of the nav by `--nav-clear` or docked in `FooterShelf`. A list's rows take a rule only where they are a ledger (the Log's tables) or the phone's own list (Settings' groups); a row that draws a line of its own, its progress, takes none (#454).
8. **Nothing moves on load, and unknown is never zero.** Every async slot reserves its height and lands with `.arrive`; loading or failed shows a skeleton or a dash.
9. **Demos speaks in one voice.** One tailed SpeechBubble in Lexend regular (20 in the introduction, 17 elsewhere) against 700 answers; one Demos per screen, never on a terracotta wash, and at 120px or more his idle clip plays, except in the introduction, where he arrives and stays a picture (`IntroDemos`, notes1). He is not on the idle recording screen: the prompt is the one thing to read there, and he arrives as the listener when Record is pressed (D50). Shop pose thumbnails and a picture coin with Demos in it (the person's picture, #488: a bust on his sky, never his clip) are product art, not a Demos on screen.
10. **Every control is reachable and announced.** 44px targets, focus drawn inside clipped containers, radio groups on `useRovingRadio` with arrow keys, `role=status` or `role=alert` on every async result, Demos's lines read once. A control's name starts with the word on it; a shape is never the whole message (a triangle is "Up", a struck word is "Instead of", a badge says "Earned"); a number on screen is in the row's name (#448). A colour is never the whole message either: two marks that mean different things differ in shape (the transcript's bar, wave and dots, #453).
11. **It behaves like the phone it is on** (#440 to #448, Apple's guidelines). A setting shows the value it holds and is not drawn where the phone cannot do it. A confirm opens in view, cancel leading. Every way out of a sheet is the same exit, and a sheet keeps what was typed into it. The keyboard never covers the one tap. A held thumb selects what was said, never a label. A picture leaves through the share sheet (none does today: the progress card went with #458). The tap's fill is ink or its card's tint (#459) and never a warning; rust is. A tap that matters is felt (#449, #571): `<TapTick moment="…" />` as the last child of a button, never a link, never a disabled control, naming what the tap means; every other haptic is a named moment from `lib/haptics.ts`, landing on the frame its visual or sound lands on (`docs/haptics.md`). It grows with the phone's text size (#451): a 390x844 iPhone two steps up is the 320 layout at 692 tall, so a screen's one tap has to stand on the first screen there too, under a 59px inset.

## Tokens

Colour, radius and motion live in `app/globals.css`, `lib/motion.ts` and `lib/spring.ts`. Movement is a spring (damping, response), critically damped unless the gesture carried momentum; fades are curves. The `apple-design` skill (`.claude/skills/apple-design`) is the reference for motion, materials and type feel. Radius: control 12 (inputs and answer rows, which are answers, not taps), card 16, sheet 20; chips and taps are pills (`--radius-tap`), Record the only circle. Where the browser can draw one, a surface's corner is continuous rather than a quarter circle (#437, the last block of `app/globals.css`); a new surface class that sets one of these radii joins that block, and `scripts/check-corners.mjs` finds the ones that did not. Three dark layers plus stage. Text roles that clear AA. The named motion classes in `STATE.md`. Extend them whenever the reference asks for something they lack; a value goes into the tokens first and gets used second.

## References

`docs/refs/` holds phone screenshots of apps that feel the way Ethos should: Instagram (continuity), Headspace (warmth), Duolingo (celebration, and the introduction: `docs/refs/duolingo-onboarding/`, cut from Timothy's own recording with the mechanics named in its NOTES.md; `13-question-list-dark.png` is the reference for answers as filled objects with an edge and a lip), Linear mobile (type). Three more since the design pass (#326): **Imprint** (`docs/refs/imprint/`) for how few containers a learning app needs: Home's one card over open sections (Lessons), Me's one identity card (You), the lesson sheet's art over a plain list (the lesson page), the course path's count under its title. **Wellspoken** (`docs/refs/wellspoken/`), a speaking coach, for density and quiet: sentence-case labels, a count beside a section title, no hover fill on the tap, the course page's centred head and full-bleed hero (the stage, #368), the tab bar's labels (#363). **Duolingo's path** (`docs/refs/duolingo/01-path.png`) for progress drawn as objects with a lip and stars as slots, and neutral tiles with the colour in the mark (Today's traits, #359). An earlier call, Timothy's included, is no reason to keep a screen the references beat (#358); where Ethos still departs from them (Today's earned chips over bare counters, the frosted wall over crisp Premium doors), the log says why (#337, #341). Timothy adds them. If the folder is empty, say so in the first line of your reply and run the loop against the app alone.

## Skills

Installed in `.claude/skills`, pinned in `skills-lock.json`, refreshed with `npx skills update`. They are references: this file, the tokens and `COPY-RULES.md` win every conflict.

- `apple-design`: motion, materials and type feel inside the app.
- `design-taste-frontend`: the marketing site and landing pages. Its own brief rules out multi-step product UI, so app screens answer to this file.
- `awesome-design-md`: DESIGN.md files for Linear, Stripe, Apple and about fifty more. Read one when a screen wants a second reference beside `docs/refs/`; never import it over this file.
- `image-to-code`: make or take a design image first, then build to match it. Written for Codex; here the image is a reference Timothy drops in or one an image tool generates.
- `web-design-guidelines`: Vercel's interface checklist. Run it on a finished screen after the look loop and fix what it finds.
- `playwright-cli`: drive the app by hand (open, click by ref, snapshot, screenshot) when the scripts below do not reach the moment.
- `anti-slop-ajonai`: Timothy's pick for what reads as generated. Its decision sheet and its interaction-states file before a new screen; `node .claude/skills/anti-slop-ajonai/scripts/check.mjs app components` as a static pass after the look loop, where a flag is a question, not a verdict (a `tabIndex={-1}` focus target with no ring is right, and so is the Paw's ease-in landing). Two of its positions lose here: it allows em dashes and `COPY-RULES.md` does not, and its eyebrow and bento warnings yield to Timothy's calls (#393).
- `charles-unslop` (Charles Liu's, from the reels of 12 Nov): not installed, because that session could not run the installer (`npx skills add LemonFace0309/charles-skills --skill charles-unslop`). Its twenty indicators were run against every screen in #454, and DECISIONS holds the answer to each: three fixed, the rest kept for a reason or absent. Run them again on a new screen; one indicator is not slop, five together without a reason are.

## The tools the loop runs on

Three scripts, all against a dev server with the Supabase host mocked and three weeks of
practice in the fixtures (`scripts/look-fixtures.mjs`, shared so every tool photographs the
same app).

```
NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3123
export PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs

node scripts/look.mjs after today log          # stills, 390px, light and dark
LOOK_OUT=docs/look/audit node scripts/look.mjs after today   # into the design pass's gallery
LOOK_BLUR=7 node scripts/look.mjs squint today # the squint test
node scripts/strip.mjs mods / 'button:has-text("Make it harder")'   # a frame strip
node scripts/look-welcome.mjs after            # the introduction, walked and shot
node scripts/look-taps.mjs                     # the three taps: every family, every state
node scripts/sheet.mjs out.jpg 4 300 700 a.png b.png   # shots side by side, one image
node scripts/check-motion-layer.mjs            # the motion layer, asserted
node scripts/check-motion.mjs                  # the older motion layer, asserted
node scripts/check-onboarding.mjs              # the eleven-screen walk, asserted
node scripts/check-held.mjs                    # the tabs open on what the visit holds (#433)
node scripts/check-corners.mjs                 # no round corner meets a continuous one (#437)
node scripts/check-targets.mjs                 # every control 44px, every number tabular (#439)
node scripts/look-command.mjs after            # the command menu, a desktop window (#438)
node scripts/check-nav.mjs                     # back retraces, tabs keep their place, no back word cut (#442, #443)
node scripts/check-sheets.mjs                  # the delete confirm, the paywall's exit, the dark sheet (#445)
node scripts/check-fields.mjs                  # the keyboard and the one tap, Settings' rows, the legal links (#441, #446)
node scripts/check-a11y.mjs                    # what a screen reader is given, Increase Contrast, the transcript's marks as shapes (#448, #453)
node scripts/check-awake.mjs                   # the wake lock, a stalled send, a blocked mic (#440)
node scripts/check-type.mjs                    # nothing under 11px, no crowded heads, no heavy line tracked past -0.015em, no title with a full stop (#450, #454)
node scripts/check-show-password.mjs           # Show / Hide on every password field: focus, caret, hidden again on send (#463)
node scripts/look-kerning.mjs                  # prints which letter pairs of the app's headings touch at each tracking (#454)
node scripts/check-haptics.mjs                 # an iPhone's tick (#449), and the moments firing on a walk: Android's patterns, the app's plugin (#571)
node scripts/check-text-size.mjs               # an iPhone's text size, followed: one viewport tag, Record on the first screen at 320x692 (#451)
CHECK_OUT=/tmp/motion node scripts/check-motion.mjs   # on `next dev`: its video must land outside the repo

# playwright-cli by hand; in the cloud container it needs the preinstalled Chromium
export PLAYWRIGHT_MCP_BROWSER=chromium PLAYWRIGHT_MCP_EXECUTABLE_PATH=/opt/pw-browsers/chromium
npx @playwright/cli open http://localhost:3123  # then snapshot, click e12, screenshot
```

`look.mjs` photographs the app as a RETURNING user sees it, so its fixture has already finished
the introduction and cannot photograph it. `look-welcome.mjs` starts from an empty browser, taps
through all eleven screens and shoots each question twice, unanswered and answered, because
Demos's reply only exists after a tap. `strip.mjs` takes `STRIP_FRESH=1` and `STRIP_PRE='a|b|c'`
for the same reason: a transition part way through a walk needs the camera to walk in first.

The **squint test** blurs the document before the shot. At 7px nothing survives but mass and
colour, so a hierarchy that only works because you can read the words fails immediately. It is
the cheapest honest test in the repo.

A **frame strip** taps something and lays 0, 80, 160, 240 and 400ms side by side in one image.
Frame 0 is the moment BEFORE the tap; a screenshot takes 40 to 80ms to come back, so a zero
frame shot after the click is really the sixty frame. Five identical frames mean the change cut.

Three gotchas, all learned the hard way. `next build` writes into the directory `next dev`
serves, so build with `NEXT_DIST_DIR=.next-build` while a server is up or every shot comes back
a 404 page. An ambient loop on a control (the Record button breathes) makes Playwright's
click wait forever for it to hold still: those clicks need `{ force: true }`. And headless
Linux Chromium hints fonts to whole pixels, printing "Ne xt" and "4 O ctober": every camera
launches with `--font-render-hinting=none`, and a spacing problem seen only in a shot is the
camera until a phone shows it too (#325).

## The look loop, every UI task

1. **Before.** Playwright at 390px, light and dark, the screen you are about to touch. Save to `docs/look/<screen>-before-{light,dark}.png`.
2. **Build.**
3. **After.** Same shots. View them. Then view the closest reference beside them.
   Where the words on a screen change (a question, a topic, a claim), shoot the shortest, a typical and the longest, on 320x568, 375x667, 390x844 and 430x932: `scripts/look-bands.mjs` prints the largest empty band and any overflow for the Demos screens (#565), Practice's boss card, the Lessons hero and the results (#567). A card is measured twice, the screen and its words' column without the figure beside them, since a figure covers every row it stands beside. One length hides the band.
4. **Name five differences** in concrete terms: weight, spacing, radius, shadow, timing, alignment. No adjectives. Fix the top three now, not next session.
5. **Motion.** Capture frames at 0, 80, 160, 240 and 400ms after the tap and view them as a strip. If the change cuts, it isn't finished.
6. **Show Timothy** before and after in the reply. His reaction outranks the loop.

## When Timothy says it feels off

Reproduce his exact view: width, theme, the moment. Name what he saw in one line. Fix it. Then check every other screen for the same thing before he finds it there.
