# DESIGN.md, Ethos

Ethos is made to be pressed. You see a key go down under your finger and pop back up, and everything that is not a key lies flat on the ground. Every screen, popup and error is made of the same few parts, so any one of them, seen alone, is clearly this app.

The bar is Duolingo: put your screen beside theirs and it should not be the one a small team made. The feel is theirs. The pictures, props and words are ours (section 6).

Look at your screen on a phone before you call it done (section 9). If it looks better breaking a line in here, break it, and log one line in `DECISIONS.md` saying so.

## 1. The rule

**A lip means press me, and something happens here. What you read, type in, or use to go to another page is flat.**

1. It acts or answers: a lip. A picture you press has one too.
2. It cannot be pressed, for any reason (not yet, busy, spent, out of reach): the same thing, already down. Grey if it is not available, its own colour if it was just pressed (`data-held`), and its own colour with three dots if it is working. So becoming ready is seen as it coming up.
3. Read, type or go: flat. An even 2px line, or none. A row in a list, a tab and a back arrow go somewhere, so they are flat and only dip.
4. Selected is still up. It gets an ink line, never another height.
5. A lip never sits inside a lip. If a card holds a key, the card is flat.

So there is no shadow, blur, gradient, glass, glow or grain anywhere, and nothing is lifted that you cannot press.

## 2. One thing on a screen

- A screen says one thing at the top left, in big words, and has one orange key. If it has two jobs, it is two screens.
- **Information has no box.** Lists, rows and numbers stand straight on the ground. A box (`.flat`) is for one object you read as one thing: a quote, a bubble, the reminder as it will arrive. Never a card in a card, and never a stack of cards down a page.
- Everything starts on one left edge, 16 from the side. Words are left-aligned, also in sheets, empty screens and wins.
- Space separates, not lines: 32 between two parts of a page, 12 between two answers, 8 between two keys, 4 to 8 between a title and its line. A rule only between two big parts that would run together.
- Say it once. If the title says it, the line under it does not. If the key says it, nothing says "tap the button".
- What goes: eyebrows over titles, captions that explain a caption, an icon in a circle beside every row, badges, dividers in lists, pills, "New", counts nobody asked for.

## 3. Colour

All of it is in the top of `app/globals.css` and every name is a utility (`text-ink-2`, `bg-go-tint`). Tailwind's own colours are switched off.

| | |
|---|---|
| `ground`, `well`, `edge`, `off` | the page; one step of it for a field or a row under a finger; the one line; what is not there yet |
| `ink`, `ink-2`, `ink-3` | words that matter; words that explain; shapes only, never a word |
| `go` | **Press me, and nothing else** (Timothy, 25 Dec: "Orange only means 'press me'"). The one main key on a screen, Record, the record on Today, and the line under words you can press. It is a fill, with white words on it at 19 bold and nothing smaller. Cover a screen with your hand but for the orange, and what is left is what to press |
| `voice`, `voice-2` | the page's ink: a bar somebody has said, a numeral as big as a heading, how far they are, where they are, what is chosen, a switch that is on. `voice-2` is the same at rest, behind what is being looked at. The words on every other button are ink too |
| `paper` | a record's label when it is a picture of one. It turns over to orange when it can be pressed |
| `good` | earned, up, held |
| `gold` | stars, coins, stripes, a full record |
| `bad` | the mic is live, wrong, gone. A key is red only to stop a recording or to delete what they asked to delete |
| `royal` | paid, and nothing else |
| `pink`, `blue`, `amber`, `teal`, `violet` | the five skills: Fillers, Pausing, Restarts, Pace, Variety. Never decoration, and never the green of `good`: a skill's number is in its colour whether it is a good one or not |
| `um` | an um in a line of text |

Each comes in a set: the face, `-lip`, `-ink` for words, `-tint` for a pale fill, `-edge` for its line. A state is always `tint` + `edge` + `ink`. Orange has none of them: what is chosen is `well` with an `ink` line, because it has been pressed already. Colour never fills a card or a header for looks. Dark is the same names; check both.

## 4. Words

Lexend, one face. `text-title` 27/800 the one thing this screen says · `text-lead` 20/700 · `text-detail` 19/800 a sheet's or a card's title · `text-read` 18/400 a paragraph · `text-body` 17/400 · `text-row` 17/600 · `text-link` 16/700 words you press in a line of others, dark with an orange line under them · `text-caption` 15/400 the second line of a row · `text-suffix` 13/700, the smallest there is. Numbers: `text-num-l` and `text-num-m`, always 800, and `.huge` when a number is the screen.

Three sizes on a screen do nearly everything. No capitals, no letter-spacing, sentence case. Heavy Lexend never goes tighter than -0.012em, figures never past -0.005em. What it says is `COPY-RULES.md`.

## 5. The parts

Use these. If one is missing, make it here and add a line, never a one-off in a page.

| Part | What | Where |
|---|---|---|
| `Key`, `KeyLink` | The one button. `go` once a screen; `plain` another thing you can do, its words dark; `quiet` words only, grey, in the 48 slot under the main one (Later, Not now); `card` on a coloured ground; `royal` it costs money; `size="s"` beside something; `danger` its words are red. `busy` for work | `components/press/Key.tsx` |
| `Choices` | Answers: one of many, or some of many. 58 tall, 12 apart | `components/press/Choices.tsx` |
| `PictureKey`, `PictureRow` | Something you can go and do, as one big key: its picture, its name, one line, and at the right the one fact that matters today. `PictureRow` is the same on the ground, with a small key of its own at the end | `components/press/PictureKey.tsx` |
| `Line` | A dot for what nobody has said, a bar for what somebody has. **The only progress bar there is.** A bar that is a moment of a voice goes up and down from the middle; a bar that is a whole recording `stands` on a floor, because how far they have come is something they climb. On the recorder the minute they were asked for turns gold as they pass it. Beside words it is short, with `slots` for how many it has room for | `components/press/Line.tsx` |
| `Bubble`, `Ask`, `Walk` | What Demos says. As the heading of his screen it has no bubble round it. On a walk (the first run, a skill) he stands on the key to say a line of his own, as big as there is room for; where there is something to answer he leans on it, a paw over its edge | `components/press/` |
| `Row`s: `Section`, `LinkRow`, `Toggle`, `KeyRow`, `InfoRow`, `FoldRow` | 56 tall, no box, no line, edge to edge under a finger. Its right end says what pressing it does: a chevron goes somewhere, a switch and a small key act here (so they have a lip), a mark pointing down opens more to read under it, and nothing is only read. No name and no value is ever cut short | `components/settings/Rows.tsx`, `.go-row` |
| `Segmented` | one of two or three, side by side: small answers. `columns` for a few rows of them (the reminder's hours) | `components/ui/Segmented.tsx` |
| `Field`, `.field` | somewhere to type, 56 tall. Its name over it in 15/700, what helps under it, or what is wrong in `bad-ink` | `components/ui/Field.tsx` |
| `Confirm` | "Are you sure", the only one there is: what goes, what stays, the verb and the thing on the key ("Delete 38 recordings"), and the way back in words. Red only where it deletes; no picture, no cross, nothing pressed for them | `components/ui/Confirm.tsx` |
| `Notice` | The reminder as it will arrive, word for word: one of the few things with a box round it | `components/press/Notice.tsx` |
| `Overlay` + `SheetHead` | A sheet: the ground dims 40%, then it rises. Title 27, one paragraph, the key, a `quiet` one under it. It asks one thing. Write it wherever it belongs: it is drawn over the whole phone, and all that is behind it is out of reach | `components/ui/Overlay.tsx` |
| `SheetPage` | A sheet that says one thing after another (your plan, "Cancel your plan?", "Cancelled"). It is one sheet the whole time: its top edge travels, its foot stays | `components/ui/SheetPage.tsx` |
| `UndoToast`, `.toast`, `OfflineNote` | It happened without you: one flat strip that comes out from behind the tabs, square and as wide as they are, so it is the bar grown a floor and never a box over the page. It goes back by itself, or stands if its small key is something they were waiting for ("See it"). What a sign-in did comes down from the top edge the same way | `components/ui/Toast.tsx`, `components/OfflineNote.tsx`, `components/OutboxRetry.tsx` |
| `ErrorState`, `ErrorLine` | section 7 | `components/ui/ErrorState.tsx` |
| `ScreenHeader` | A page's bar and its title, 30/800. The bar gets its rule when something goes under it, and the name of where back goes is never cut | `components/ui/ScreenHeader.tsx` |
| `Demos` | Him, drawn in code: `pose`, `size`, `talking`. `Face` is his head alone | `components/demos/Demos.tsx`, `components/press/art.tsx` |
| `AuthPage`, `Landed`, `Inbox` | A page about an account: the words at the top, their record or him in the room that is left, the key at the foot. What a link or another company answered is one page whatever it said; a letter on its way is shown as it will arrive, the address it went to can be pressed to be put right, and under the key is the letter again, down until its minute is over | `components/auth/` |
| `CompanyKey` | Apple's and Google's own buttons, in their colours and words, with our height, corner and lip | `components/auth/CompanyKey.tsx` |
| `Stand` | Demos on a line the width of the phone, as big as the room that is left. It holds a screen of a flow that has nothing else on it | `components/press/Stand.tsx` |
| `OnKey` | Him asleep or standing on the page's one key, going down with it. For a page with nothing on it but the way out | `components/demos/OnKey.tsx` |
| `Disc`, `Gold`, `Groove`, `Mini` | The record; the gold ones; one recording as a small record; so many rings of so many | `components/record/` |
| `OneGroove`, `Three` | One recording close up, with what matters on its label; a lesson as a record of its own, a ring for each practice | `components/result/OneGroove.tsx`, `components/record/Three.tsx` |
| `BigTail` | The streak | `components/demos/BigTail.tsx` |
| `Reel`, `RollNumber` | A number arriving rolls in, the last place first. A price that changes turns only the digits that changed | `components/press/Reel.tsx`, `components/premium/RollNumber.tsx` |
| `TheirWords` | What they said, from the wait through to the score: nothing marked in it until he goes through it, then each filler caught in its sentence as its pin lands on the line | `components/rep/TheirWords.tsx` |
| `PriceLine` | The price that goes down, as the line: a bar a month. The Premium sheet's is pressed; your plan's is a picture | `components/premium/PriceLine.tsx` |
| `Opening` | A sentence everybody has said, its ums caught as the words land and him counting them, and what Ethos is. The landing and About open with it, on a computer in the very same place | `components/press/Pitch.tsx` |
| `TwoWays` | The same thing said two ways, heard and seen, and then they say which was better | `components/lessons/TwoWays.tsx` |
| `art` | The flat pictures beside words: one base, one shade, one small light, no outline | `components/press/art.tsx` |

**Three kinds of page.**
- *A place* (a tab, Settings): `ScreenHeader`, parts 32 apart, the tab bar.
- *One step in* (a lesson, a stored recording): the same with a back arrow, and its key at the foot in `FooterShelf`.
- *A flow* (the first run, the recorder, a game, a result): `.flow`, the whole phone and no tab bar. Back or a cross at the top left, with a rule under that bar only once something has gone under it; `.head` words, one thing, and the key in `.shelf`. **The key's foot is 50 from the bottom of the phone on every screen**, or 106 with a `quiet` one under it. The key is one object the whole way: it stays down while the next screen arrives. On a computer a flow is the phone's column in the middle of the window, but for the front door (the landing, the first run, the account pages: `data-wide`). There the page is the window: every line on it runs from edge to edge, the column is 600 with answers two by two, and the key is 240 wide at its right end, on a line with him on top.
- **On a computer** (900 wide and up; the `computer` area at the end of `app/globals.css`) the tabs are a rail down the left with the name over them and Search at its foot, the page has the whole height, and a sheet is a dialog in the middle: there is no thumb to bring anything down to. A page's key still stands 50 from the bottom, and he has a short ground of his own. The page stays in the middle of the window with the rail or without it, so nothing on it moves on the way to the recorder. Everything a mouse can press answers it as it passes, and a focus ring is only ever seen by somebody using the keyboard. The first run and the account pages have a layout of their own (`data-wide`).

## 6. What is ours

Anybody who has used Duolingo must not be able to say "that's theirs". No road, flame, hearts, gems, clipboard, bubble-and-mascot question page, or pill bar with a stripe. `docs/duo/research/signatures.md` has all nineteen, and what replaced them. Three things run through the whole app instead:

- **The line.** A minute nobody has spoken yet is a row of dots; talk, and they stand up into your voice. How far through you are, the recorder, the score, what you would lose by leaving.
- **The record.** Every recording is one groove: it breaks where they paused, it is nicked white at each um, its colour is the skill it was for, or gold for a boss they beat. Forty five fill it and it goes gold. The whole of it is the key that starts today's recording. Nothing on it is decoration, and it never says anything that is not in their recordings.
- **His tail.** A gold stripe for every day in a row. At the top of Today the one at its tip is only its edge until today is spoken.

**Demos** is at moments, never furniture: he asks, he listens, he counts, he is pleased, he sleeps where there is nothing. He stands on something, or leans on the thing you press from behind it. One of him on a screen. He is never beside a price, never sad, never disappointed in anybody, and he says nothing while a mic is open.

## 7. When it is not going well

An error, an empty page and a loading one are designed like any other, and belong to this app as clearly.

- **Something failed:** say it where it happened, in the place of what it stopped, on the same ground. What did not load, what it means for their recordings, and a `plain` key to try again. No red slab, no box, no icon. Red words only in a form, under the field.
- **Something needs a decision:** a sheet. The kind way out is the orange key, leaving is `quiet`.
- **Something happened without them:** the strip.
- **Nothing here yet:** what this place is for, Demos, one key.
- **Loading:** the shape of what is coming, in `off`, breathing. Under 300ms, nothing. Never a spinner. A row or a key that opens a page stays lit until the page is there. And what the phone has is not waited for: a page opened by a row has the row's title, its number and its picture in its first frame, where they stay, and shapes only for the rest.
- **Offline, locked, out of rounds, no mic:** the thing itself, down and grey, and one line saying what unlocks it.

## 8. Motion, sound, touch

- A press takes no time: down in one frame, up in one to a quarter of the lip past rest, home in 67ms. It is in one place (`components/press/engine.ts`), it works on everything pressable, and it is felt on the way down.
- What travels rides one spring and stops dead: `--move`, 400ms.
- What is on two pages is never drawn twice and never fades between them: it goes from where it was to where it is (`components/press/carry.ts`). So Talk, home again, and the end of the first run are one move each, with nothing blank in the middle. What is only on the next page comes once what was only on the last has gone. Where he ends up behind the edge of something, his desk or his key, he comes to it in front of everything and is behind it as he gets there (`data-behind`).
- After a recording it is the same from screen to screen. Everything on one goes in 170ms but him, and he walks to his place on the next: up from his line to the corner, down to the floor, where his tail grows out of him, and up behind the record as it comes. The key slides to its place. For somebody with no account the record itself comes up close, turning, and its label opens to be written on (`leaveStep`, `arriveStep` in `components/press/carry.ts`). Never a blank screen between two of ours.
- Only what was not there a moment ago bounces: `.land`, 215ms. A star, a number, a stripe.
- On a result each event is a quarter of a second with as long a rest after it. A tap brings everything at once. The key comes up last.
- Nothing loops except Demos breathing and what is waiting for them. Nothing else moves by itself.
- Keys are silent. Sounds are for something said or earned (`lib/sound.ts`), each with its haptic (`lib/haptics.ts`). Nothing plays and nothing buzzes from Record to the end of the recording.
- Nothing is ever in front of a press: what a tap sets going (sound, a page, a sheet) starts behind the frame the key goes down in. And nothing is asleep that can be seen: a page answers again as soon as what was over it is out of sight.
- To see any of it, `node scripts/film.mjs "/games :: tap a[href='/boss'] ; wait 600" --out /tmp/film/push`: sixty frames a second, a strip of them, and where everything was.
- Reduced motion: everything is where it was going, at once. The key still goes down.

## 9. The look loop

Code you have not seen is not done.

```
NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3123
node scripts/peek.mjs "/history :: click text=Games ; wait 400" --out log     # any screen, any state, both themes, one sheet
node scripts/peek.mjs /history --size 320x568,375x667,430x932                 # small, short, tall
node scripts/check-press.mjs /history                                         # presses everything on it
```

1. Look at it at 393x852 in both themes, then at 320x568 and 430x932, the front door at 1440x900 and 1024x700 too, then with the longest words and the biggest numbers it can have, then empty, failed and loading.
2. Put it beside the reference: `docs/refs/`, `docs/duo/research/`, `docs/duo/look/`.
3. Name three things a designer at Duolingo would send back. Fix them. Look again.
4. Then the machines: `npx tsc --noEmit`, the tests for what you touched, `check-press`, `check-targets`, `check-type`.

What to send back, most common first: two orange keys. A box round something that is only read. A lip on something dead, or none on something you can press. Small grey words doing a big word's job. The same thing said twice. Uneven left edges. A key that jumps between screens. Empty space with nothing holding it. A screen that would look the same in anybody's app.
