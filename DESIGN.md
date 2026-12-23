# DESIGN.md, Ethos

Ethos is made to be pressed. You see a key go down under your finger and pop back up, and everything that is not a key lies flat on the ground. Every screen, popup and error is made of the same few parts, so any one of them, seen alone, is clearly this app.

The bar is Duolingo: put your screen beside theirs and it should not be the one a small team made. The feel is theirs. The pictures, props and words are ours (section 6).

Look at your screen on a phone before you call it done (section 9). If it looks better breaking a line in here, break it, and log one line in `DECISIONS.md` saying so.

## 1. The rule

**A lip means press me, and something happens here. What you read, type in, or use to go to another page is flat.**

1. It acts or answers: a lip. A picture you press has one too.
2. It cannot be pressed, for any reason (not yet, busy, spent, out of reach): the same thing, already down. Grey if it is not available, its own colour with three dots if it is working. So becoming ready is seen as it coming up.
3. Read, type or go: flat. An even 2px line, or none. A row in a list, a tab and a back arrow go somewhere, so they are flat and only dip.
4. Selected is still up. It changes colour, never height.
5. A lip never sits inside a lip. If a card holds a key, the card is flat.

So there is no shadow, blur, gradient, glass, glow or grain anywhere, and nothing is lifted that you cannot press.

## 2. One thing on a screen

- A screen says one thing at the top left, in big words, and has one orange key. If it has two jobs, it is two screens.
- **Information has no box.** Lists, rows and numbers stand straight on the ground. A box (`.flat`) is for one object you read as one thing: a quote, a bubble, the reminder as it will arrive. Never a card in a card, and never a stack of cards down a page.
- Everything starts on one left edge, 16 from the side. Words are left-aligned, also in sheets, empty screens and wins.
- Space separates, not lines: 32 between two parts of a page, 12 between two answers, 8 between two keys, 4 to 8 between a title and its line. A rule (`.rule`) only between two big parts that would run together.
- Say it once. If the title says it, the line under it does not. If the key says it, nothing says "tap the button".
- What goes: eyebrows over titles, captions that explain a caption, an icon in a circle beside every row, badges, dividers in lists, pills, "New", counts nobody asked for.

## 3. Colour

All of it is in the top of `app/globals.css` and every name is a utility (`text-ink-2`, `bg-go-tint`). Tailwind's own colours are switched off.

| | |
|---|---|
| `ground`, `well`, `edge`, `off` | the page; one step of it for a field or a row under a finger; the one line; what is not there yet |
| `ink`, `ink-2`, `ink-3` | words that matter; words that explain; shapes only, never a word |
| `go` | **what you press. Orange.** White words on it at 19 bold and nothing smaller. A small word is `go-ink` on the ground |
| `good` | earned, up, held |
| `gold` | stars, coins, stripes, a full record |
| `bad` | the mic is live, wrong, gone. A key is red only to stop a recording or to delete what they asked to delete |
| `royal` | paid, and nothing else |
| `pink`, `blue`, `amber`, `leaf`, `violet` | the five skills: Fillers, Pausing, Restarts, Pace, Variety. Never decoration |
| `um` | an um in a line of text |

Each comes in a set: the face, `-lip`, `-ink` for words, `-tint` for a pale fill, `-edge` for its line. A state is always `tint` + `edge` + `ink`. Colour never fills a card or a header for looks. Dark is the same names; check both.

## 4. Words

Lexend, one face. `text-title` 27/800 the one thing this screen says · `text-lead` 20/700 · `text-detail` 19/800 a sheet's or a card's title · `text-read` 18/400 a paragraph · `text-body` 17/400 · `text-row` 17/600 · `text-link` 16/700 words you press · `text-caption` 15/400 the second line of a row · `text-suffix` 13/700, the smallest there is. Numbers: `text-num-xl` to `text-num-s`, always 800, and `.huge` when a number is the screen.

Three sizes on a screen do nearly everything. No capitals, no letter-spacing, sentence case. Heavy Lexend never goes tighter than -0.012em, figures never past -0.005em. What it says is `COPY-RULES.md`.

## 5. The parts

Use these. If one is missing, make it here and add a line, never a one-off in a page.

| Part | What | Where |
|---|---|---|
| `Key`, `KeyLink` | The one button. `go` once a screen; `plain` another thing you can do; `quiet` words only, in the 48 slot under the main one (Later, Not now); `card` on a coloured ground; `royal` it costs money; `size="s"` beside something; `danger` its words are red. `busy` for work | `components/press/Key.tsx` |
| `Choices` | Answers: one of many, or some of many. 58 tall, 12 apart | `components/press/Choices.tsx` |
| `Line` | A dot for what nobody has said, a bar for what somebody has. **The only progress bar there is** | `components/press/Line.tsx` |
| `Bubble`, `Ask`, `Walk` | What Demos says. As the heading of his screen it has no bubble round it | `components/press/` |
| `Row`s: `Section`, `LinkRow`, `ActionRow`, `Toggle` | 56 tall, no box, no line, edge to edge under a finger. A switch acts, so its knob has a lip | `components/settings/Rows.tsx`, `.go-row` |
| `Segmented` | one of two or three, side by side: small answers | `components/ui/Segmented.tsx` |
| `.field` | somewhere to type, 56 tall. Its name over it in 15/700, what is wrong under it in `bad-ink` | `app/globals.css` |
| `Overlay` + `SheetHead` | A sheet: the ground dims 40%, then it rises. Title 27, one paragraph, the key, a `quiet` one under it. It asks one thing | `components/ui/Overlay.tsx` |
| `UndoToast`, `.toast` | It happened without you: one flat strip over the tabs that leaves by itself | `components/ui/Toast.tsx` |
| `EmptyState`, `ErrorState`, `ErrorLine` | section 7 | `components/ui/` |
| `ScreenHeader` | A page's bar and its title, 30/800. The bar gets its rule when something goes under it | `components/ui/ScreenHeader.tsx` |
| `Demos` | Him, drawn in code: `pose`, `size`, `talking`. `Face` is his head alone | `components/demos/Demos.tsx`, `components/press/art.tsx` |
| `Disc`, `Gold` | The record | `components/record/Disc.tsx` |
| `BigTail` | The streak | `components/demos/BigTail.tsx` |
| `art` | The flat pictures beside words: one base, one shade, one small light, no outline | `components/press/art.tsx` |

**Three kinds of page.**
- *A place* (a tab, Settings): `ScreenHeader`, parts 32 apart, the tab bar.
- *One step in* (a lesson, a stored recording): the same with a back arrow, and its key at the foot in `FooterShelf`.
- *A flow* (the first run, the recorder, a game, a result): `.flow`, the whole phone and no tab bar. Back or a cross at the top left, `.head` words under it, one thing, and the key in `.shelf`. **The key's foot is 50 from the bottom of the phone on every screen**, or 106 with a `quiet` one under it. The key is one object the whole way: it stays down while the next screen arrives.

## 6. What is ours

Anybody who has used Duolingo must not be able to say "that's theirs". No road, flame, hearts, gems, clipboard, bubble-and-mascot question page, or pill bar with a stripe. `docs/duo/research/signatures.md` has all nineteen, and what replaced them. Three things run through the whole app instead:

- **The line.** A minute nobody has spoken yet is a row of dots; talk, and they stand up into your voice. How far through you are, the recorder, the score, what you would lose by leaving.
- **The record.** Every recording is one groove: it breaks where they paused, it is nicked white at each um, its colour is the skill it was for. Forty five fill it and it goes gold. The whole of it is the key that starts today's recording. Nothing on it is decoration, and it never says anything that is not in their recordings.
- **His tail.** A gold stripe for every day in a row.

**Demos** is at moments, never furniture: he asks, he listens, he counts, he is pleased, he sleeps where there is nothing. He stands on something, or leans on the thing you press from behind it. One of him on a screen. He is never beside a price, never sad, never disappointed in anybody, and he says nothing while a mic is open.

## 7. When it is not going well

An error, an empty page and a loading one are designed like any other, and belong to this app as clearly.

- **Something failed:** say it where it happened, in the place of what it stopped, on the same ground. What did not load, what it means for their recordings, and a `plain` key to try again. No red slab, no box, no icon. Red words only in a form, under the field.
- **Something needs a decision:** a sheet. The kind way out is the orange key, leaving is `quiet`.
- **Something happened without them:** the strip.
- **Nothing here yet:** what this place is for, Demos, one key.
- **Loading:** the shape of what is coming, in `off`, breathing. Under 300ms, nothing. Never a spinner.
- **Offline, locked, out of rounds, no mic:** the thing itself, down and grey, and one line saying what unlocks it.

## 8. Motion, sound, touch

- A press takes no time: down in one frame, up in one to a quarter of the lip past rest, home in 67ms. It is in one place (`components/press/engine.ts`), it works on everything pressable, and it is felt on the way down.
- What travels rides one spring and stops dead: `--move`, 400ms.
- Only what was not there a moment ago bounces: `.land`, 215ms. A star, a number, a stripe.
- On a result each event is a quarter of a second with as long a rest after it. A tap brings everything at once. The key comes up last.
- Nothing loops except Demos breathing and what is waiting for them. Nothing else moves by itself.
- Keys are silent. Sounds are for something said or earned (`lib/sound.ts`), each with its haptic (`lib/haptics.ts`). Nothing plays and nothing buzzes from Record to the end of the recording.
- Reduced motion: everything is where it was going, at once. The key still goes down.

## 9. The look loop

Code you have not seen is not done.

```
NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3123
node scripts/peek.mjs "/history :: click text=Games ; wait 400" --out log     # any screen, any state, both themes, one sheet
node scripts/peek.mjs /history --size 320x568,375x667,430x932                 # small, short, tall
node scripts/check-press.mjs /history                                         # presses everything on it
```

1. Look at it at 393x852 in both themes, then at 320x568 and 430x932, then with the longest words and the biggest numbers it can have, then empty, failed and loading.
2. Put it beside the reference: `docs/refs/`, `docs/duo/research/`, `docs/duo/look/`.
3. Name three things a designer at Duolingo would send back. Fix them. Look again.
4. Then the machines: `npx tsc --noEmit`, the tests for what you touched, `check-press`, `check-targets`, `check-type`.

What to send back, most common first: two orange keys. A box round something that is only read. A lip on something dead, or none on something you can press. Small grey words doing a big word's job. The same thing said twice. Uneven left edges. A key that jumps between screens. Empty space with nothing holding it. A screen that would look the same in anybody's app.
