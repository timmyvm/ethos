# DESIGN.md, Ethos

Ethos is made to be pressed, and what it measures is drawn as an instrument. You see a key go down under your finger and pop back up, and everything that is not a key lies flat. The number, the line and the record stand in a booth, big, with ticks and a scale. Every screen, popup and error is made of the same few parts, so any one of them, seen alone, is clearly this app.

The bar is Duolingo: put your screen beside theirs and it should not be the one a small team made. The feel is theirs. The pictures, props and words are ours (section 6).

Look at your screen on a phone before you call it done (section 9). If it looks better breaking a line in here, break it, and log one line in `DECISIONS.md` saying so.

Two words to hold every screen against, because both were said of this app at once (Timothy, 31 Dec, #989): **bland** (a white page, grey boxes, hairline icons, numbers drawn as if they were switched off) and **kiddish** (a small cartoon on an empty page, beige toy keys, a mascot on every screen). Neither is fixed by trading it for the other. A screen is full, its colour is in big flat shapes that mean something, its numbers are the biggest and sharpest things on it, and Demos is rare and large.

## 1. The rule

**A lip means press me, and something happens here. What you read, type in, or use to go to another page is flat.** And there are two things with a lip: the orange one, and paper.

1. It acts or answers: a lip. A picture you press has one too.
2. It cannot be pressed, for any reason (not yet, busy, spent, out of reach): the same thing, already down. Grey if it is not available, its own colour if it was just pressed (`data-held`), and its own colour with three dots if it is working. So becoming ready is seen as it coming up.
3. Read, type or go: flat. An even 2px line round a field or a quote, and otherwise none. A row in a list, a tab and a back arrow go somewhere, so they are flat and only dip.
4. Selected is still up. It is the same paper with 3 of ink round it, never another height.
5. A lip never sits inside a lip. If a card holds a key, the card is flat.
6. What looks pressable answers on the first frame with something that was not there a moment ago. What cannot be pressed is flat and grey, and has no play mark, no caret, no underline and no chevron. Demos answers too, wherever he is alive (section 8).
7. **What cannot be opened says no.** Pressed, it goes 4 to the left, 4 to the right, 2 to the left and home, in 180ms, with two taps, and the words that say when or why stand out for a moment ("Opens on Sunday", "Kept safe"). No sound, no sheet, no strip. Put `data-no` and `aria-disabled` on it and `data-why` on those words, and the press does the rest (`components/press/engine.ts`). Nothing in the app is dead under a thumb.
8. A key that is down says what brings it up, in its own place (`wants`: "Pick one", "5 more coins to go"), and pressed, it says it again. No key waits for him to finish talking.

So there is no shadow, blur, glass, glow or grain anywhere, and nothing is lifted that you cannot press. A picture may have depth, and gets it from layers: flat shapes in steps of one colour, a ring of light drawn as a shape with a hard edge, a ledge, one thing in front of another. Never a fade, never a soft shadow, and never a CSS gradient even with hard stops (the press gate fails one): a ring is an element, an SVG shape, or a shadow that is all spread and no blur.

## 2. One thing on a screen

- A screen says one thing at the top left, in big words, and has one orange key. If it has two jobs, it is two screens.
- **One shape of page.** Words at the top left, one picture in all the room that is left, the key at the foot: 50 from the bottom, or 16 over the tabs. Never more than 96 of nothing between the last thing on a page and its key. When there is less room (a phone 320 wide, bigger text) the picture gives way first, then the gaps, then the words step down one size. A page that looks empty gets one thing bigger, or is joined to another, before it gets one more thing.
- One way out, at the top left, always there, microphone open or not. The grey words under a key are one thing, never two, never a second way out where there is a cross, and always the way out or a no. A way further in is never grey words: it is a small paper key that says what is behind it ("What made 746").
- The line under a title is a fact, or it is not there. He may be as funny as he likes while he says it ("Without it I’m just a red panda"), and a joke with no fact in it goes.
- While a microphone is open the big key keeps them talking ("Keep talking"), and what would cost them the recording is red words under it.
- **A number is held; a list is not.** The few numbers a tab is about stand in panes (`.pane`): flat tiles with no lip and no line, side by side as a bento, in the well's grey, in the booth's ink, or in the tint of the skill the number is about. Lists and rows still stand straight on the ground. A box with a line round it (`.flat`) is for one object you read as one thing: a quote, a bubble, the reminder as it will arrive. A card you can press is never one of those: it is a key. Never a pane in a pane, and never two rows of panes with nothing between them.
- **A tab is full, and has one signature thing.** It stands in a booth or a room, as big as the page allows, and it breaks its frame once (the microphone over the booth's edge, the record cut by the screen). Never more than 96 of nothing anywhere on a page. The top of a tab starts at the same height on all four.
- Everything starts on one left edge, 16 from the side. Words are left-aligned, also in sheets, empty screens and wins.
- Space separates, not lines: 32 between two parts of a page, 12 between two answers, 8 between two keys, 4 to 8 between a title and its line. A rule only between two big parts that would run together.
- Say it once. If the title says it, the line under it does not. If the key says it, nothing says "tap the button".
- What goes: eyebrows over titles, captions that explain a caption, an icon in a circle beside every row, badges, dividers in lists, pills, "New", counts nobody asked for, a 0:00 before anybody has talked, a line that explains a line.

## 3. Colour

All of it is in the top of `app/globals.css` and every name is a utility (`text-ink-2`, `bg-well`). Tailwind's own colours are switched off.

| | |
|---|---|
| `ground`, `well`, `edge`, `off` | the page; one step of it for a field or a row under a finger; the one line; what is not there yet |
| `ink`, `ink-2`, `ink-3` | words that matter, in a true near-black (a brown-grey ink made every page look faded); words that explain; shapes only, never a word |
| `go` | **Press me, and nothing else** (Timothy, 25 Dec: "Orange only means 'press me'"). The one main key on a screen, Record, the record on Today, and the line under words you can press. It is a fill, with white words on it at 19 bold and nothing smaller. Cover a screen with your hand but for the orange, and what is left is what to press |
| `sleeve`, `sleeve-lip` | paper: every key that is not the orange one, and a card that is pressed. A face in the page's own grey and a lip a clear step darker, in both themes, and no line round it: a white box with a grey outline is the first thing anybody knew as somebody else's, and beige on white was the oatmeal the app tasted of. It is never a surface for what is only read (that is a pane) and never a ground. On a coloured ground (`royal`, a game's room, the booth) it is that ground's own colour with a line, and for somebody who asked their phone for more contrast it has a line everywhere |
| `booth`, `booth-2`, `-3`, `-4` | what an instrument stands in: the record, the line, the dial. One flat ink panel on the plain ground, the same in both themes but a step lighter in the dark so it parts from the page. The three steps are for the rings and ledges drawn on it. What is on it reads the dark tokens (`data-dark`). It is never a page's ground |
| `voice`, `voice-2` | the page's ink: a bar somebody has said, a numeral as big as a heading, how far they are, where they are, what is chosen, a switch that is on. `voice-2` is the same at rest, behind what is being looked at. The words on every other button are ink too |
| `paper` | a record's label when it is a picture of one. It turns over to orange when it can be pressed |
| `good` | earned, up, held |
| `gold` | stars, coins, stripes, a full record |
| `bad` | the mic is live, wrong, gone. A key is red only to stop a recording or to delete what they asked to delete |
| `royal` | paid, and nothing else |
| `pink`, `blue`, `amber`, `teal`, `violet` | the five skills: Fillers, Pausing, Restarts, Pace, Variety. Never decoration, and never the green of `good`: a skill's number is in its colour whether it is a good one or not |
| `um` | an um: in a line of text, on the line, as a count of them |

Each comes in a set: the face, `-lip`, `-ink` for words, `-tint` for a pale fill, `-edge` for its line. A state is always `tint` + `edge` + `ink`. Orange has none of them: what is chosen is its own paper with an `ink` line, because it has been pressed already.

**Colour is in big shapes, and each colour has one job.** Orange is pressed. Gold is earned (a day, a best, a star, a coin). Green went up. The five skills colour what was measured, at any size: a pane in its skill's tint, a bar, an arc. A room's colour is that game's and nothing else's. Ink is the instrument. A colour is never a speck beside grey, never a card's header for looks, and never borrowed for a second meaning (a done day is gold, not a game's green). Dark is the same names and its own tuning; check both.

## 4. Words

Lexend, one face, and Ethos Digits for a figure. On a tab the one thing the screen says is 30 to 40, weight 800, and its title is `.large-title` 34/800. A figure that matters is `.fig` 44/800 in a pane (32 and 24 for the ones beside it), 56 to 72 in a dial, and `.huge` when the number is the screen. What a figure is, is `.cap` 13/600, and nothing is smaller. In a flow: `text-title` 27/800 the one thing this screen says · `text-lead` 20/700 · `text-detail` 19/800 a sheet's or a card's title · `text-read` 18/400 a paragraph · `text-body` 17/400 · `text-row` 17/600 · `text-link` 16/700 words you press in a line of others, dark with an orange line under them · `text-caption` 15/400 the second line of a row · `text-suffix` 13/700, the smallest there is. Numbers: `text-num-l` and `text-num-m`, always 800, and `.huge` when a number is the screen.

The largest thing on a screen is at least three times the smallest: a page where everything is between 15 and 27 has no voice. No capitals, no letter-spacing, sentence case. Heavy Lexend never goes tighter than -0.012em, figures never past -0.005em. What it says is `COPY-RULES.md`.

## 5. The parts

Use these. If one is missing, make it and add a line here, never a one-off in a page.

| Part | What | Where |
|---|---|---|
| `.booth` | The ink panel an instrument stands in: radius 28, flat, with `data-dark` so what is on it reads the dark tokens. `.booth-rings` draws three flat rings round whatever stands at `--at-x`, `--at-y`. One to a screen, and it holds the thing that screen is about | `app/globals.css` |
| `.bento`, `.pane`, `.fig`, `.cap` | A number, held: a flat tile (radius 20, no lip, no line), its figure in Ethos Digits and the smallest words under it. `data-hue` gives it a skill's tint and ink, gold or green. Beside one another they are a bento. One that goes somewhere dips | `app/globals.css` |
| `Dial` | The score out of 1000 as an instrument: a sweep of ticks lit in ink up to the score, a gold tick at their best, a dot at their usual, and the number in the middle. Never orange. Big on a result, small in a pane | `components/ui/Dial.tsx` |
| `Key`, `KeyLink` | The one button. `go` once a screen; `plain` another thing you can do, on paper, its words ink; `quiet` words only, under the main one (Later, Not now); `card` on a coloured ground; `royal` it costs money; `size="s"` beside something, or the way further in. 48 tall, lip and all, and it goes down by its lip: 4, and 3 for a small one. `busy` while it works; `wants` is what it says while it is down, and it rolls over to its own words as it comes up | `components/press/Key.tsx` |
| `Pair` | Two answers side by side at the foot, and pressing one is the answer: it stays down, the other goes flat (in Hostile Q&A it drops off the ledge). 96 tall or 56, and no other height | `components/press/Pair.tsx` |
| `SwapKey` + `useReel({ quick })` | Another one, please: its arrows go half way round and six go past in half a second. Without `quick` the reel is the boss's own | `components/press/SwapKey.tsx`, `components/Reel.tsx` |
| `Choices fill` | Answers: one of many, or some of many. They share all the room between the words and the key, so a question is never half a page | `components/press/Choices.tsx` |
| `PictureKey` | Something you can go and do, as one big key: its picture, its name, one line, and at the right the one fact that matters today. With `cover` it is a sleeve: a square in its room's colour at the left with `picture` on it to the edges, and that room grows out of it. `shut` turns card and cover to greys, and its line says when it opens | `components/press/PictureKey.tsx` |
| `Player`, `HearIt` | Anything that can be heard: a round key, its name, its line (ums pink, quiets light blue), and under it the words, lit as they are said. A press or a thumb on the line goes there. One plays at a time in the whole app. In a row with no room for a line, a small key that says "Hear it" | `components/press/Player.tsx` |
| `UmChip`, `PauseChip`, `RestartChip` | An um, a pause and what was started twice, inside a sentence: a pink chip, a blue one with its seconds in it, and an amber one round the words as they were said the second time. Never drawn another way | `components/press/Player.tsx` |
| `Line` | A dot for what nobody has said, a bar for what somebody has. **The only progress bar there is.** A bar that is a moment of a voice goes up and down from the middle; one that is a whole recording `stands` on a floor, because how far they have come is something they climb. Beside words it is short, with `slots` for how many it has room for | `components/press/Line.tsx` |
| `Bubble`, `Ask`, `Walk` | What Demos says. As the heading of his screen it has no bubble round it. On a walk (the first run, a skill) he stands on the key to say a line of his own; where there is something to answer he leans on it, a paw over its edge. Only the first question is said word by word: from one to the next the old answers leave as the new ones come, and he, his paw, the line and the key never do | `components/press/` |
| `Section`, `LinkRow`, `Toggle`, `KeyRow`, `InfoRow`, `FoldRow` | A row: 56 tall, no box, no line, edge to edge under a finger. Its right end says what pressing it does: a chevron goes somewhere, a switch or a small key acts here (so it has a lip), a mark pointing down opens more under it, and nothing is only read. No name and no value is ever cut short | `components/settings/Rows.tsx`, `.go-row` |
| `Segmented` | One of two or three, side by side: small answers | `components/ui/Segmented.tsx` |
| `HourKeys` | An hour, big, between two round paper keys: a press is an hour, held down it runs, and the watch he holds follows | `components/settings/Hours.tsx` |
| `Field`, `.field`, `PasswordField` | Somewhere to type, 56 tall. Its name over it in 15/700, what helps under it, or what is wrong in `bad-ink`. The way to a new password stands under its box and after the key, so Tab goes email, password, Show, the key | `components/ui/Field.tsx`, `components/NewPassword.tsx` |
| `Confirm`, `RedRow` | "Are you sure", the only one there is: the question with the thing in it as the title, then a line, or what goes and what stays, and `NO_UNDO` where there is none. The key does the deed in its own words, red if it cannot be undone and orange if it can; staying is the quiet words (but not over an open microphone: section 2). No picture, no cross. What opens it is a `RedRow`, the last row of its page, and there is one door to each deletion | `components/ui/Confirm.tsx` |
| `OnItsWay` | A thing that is on its way (a recording that waits, a payment, a letter to a new address): a flat box in `well`, one title, one line, one small thing at the right | `components/ui/OnItsWay.tsx` |
| `News` | What is going on where there is nothing about it to press ("Waiting for a signal", "It sends itself at 3:40 pm"): ink words, 17/600, and three dots, in the place a key would have. It is never a grey key, which was the faintest thing on the page and the one line they needed | `components/ui/OnItsWay.tsx` |
| `Notice` | The reminder as it will arrive, word for word: one of the few things with a box round it | `components/press/Notice.tsx` |
| `Overlay` + `SheetHead` | A sheet: the ground dims 40%, then it rises. Title 27, one paragraph, the key, a `quiet` one under it. It asks one thing. A pull down closes it, but one that began with it scrolled ends at its top, with a give of 12: somebody was going back up to their words. Write it wherever it belongs: it is drawn over the whole phone, and all that is behind it is out of reach | `components/ui/Overlay.tsx` |
| `SheetPage` | A sheet that says one thing after another (your plan, "Cancel your plan?", "Cancelled"). It is one sheet the whole time: its top edge travels, its foot stays | `components/ui/SheetPage.tsx` |
| `Strip` | It happened without you, or can still be taken back: one flat strip that comes out from behind the tabs, square and as wide as they are, so it is the bar grown a floor and never a box over the page. A title, a line, and one thing to press at the most. One at a time, never over an open mic, a sheet or the page's key; it goes by itself or can be pulled down | `components/ui/Strip.tsx` |
| `ErrorState`, `ErrorLine`, `Skeleton`, `MicBlocked` | section 7 | `components/ui/`, `components/PermissionHelp.tsx` |
| `ScreenHeader` | A page's bar and its title, 30/800. The bar gets its rule when something goes under it, and the name of where back goes is never cut | `components/ui/ScreenHeader.tsx` |
| `Demos` | Him, drawn in code: `pose`, `size`, `talking`. He answers a press wherever he is alive; `quiet` is him as a picture. He has on what they bought him wherever he is himself (`components/demos/wear`); `bare` leaves it off, and a coin, `Face` and an icon never have any on. What each pose means is one list, over the poses in `components/demos/rig.ts`. `Face` is his head alone | `components/demos/Demos.tsx`, `components/press/art.tsx` |
| `AuthPage`, `Landed`, `Inbox` | A page about an account: the words at the top, their record or him in the room that is left, the key at the foot. What a link or another company answered is one page whatever it said. Where a letter went can be pressed to be put right, and the key opens their mail | `components/auth/` |
| `Way` | Apple, Google and email: one set of `plain` keys, the same to the pixel wherever they are offered. Only the mark is theirs, and the marks stand in a column | `components/auth/Way.tsx` |
| `Stand` | Demos on a line the width of the phone, as big as the room that is left. It holds a screen of a flow that has nothing else on it | `components/press/Stand.tsx` |
| `OnKey`, `StandsOn` | Him on the page's one key, going down and up with it, as tall as the room that is left and 326 at the most | `components/demos/OnKey.tsx`, `components/ui/StandsOn.tsx` |
| `Disc`, `Gold`, `Groove`, `Mini` | The record; the gold ones; one recording as a small record; so many rings of so many | `components/record/` |
| `LogRow` | One recording in a list: its groove, what it was about, its day, and the number that list is about. One made in a game is half out of that game's sleeve | `components/log/LogRow.tsx` |
| `TakeRecord`, `TakeLine`, `Three` | One recording as a record of its own, and it plays; what they said as the big line at the foot of a result, and it plays; a lesson, a ring for each practice | `components/result/`, `components/record/Three.tsx` |
| `BigTail`, `TailStrip`, `TailSheet` | The streak: a gold stripe a day, and every full four weeks of them woven into one band with a pattern of its own (thirteen, one for each four weeks of a year). The strip lies across You; pressed anywhere it opens whole, and a thumb along it goes from day to day, through a band too. A day that was saved is a stripe that is only its gold edge. Pressed on the day's own page, a wave goes through it | `components/demos/` |
| `BossRow` | The boss's points, a dot each, as he counts them after the fight. Before it there are no dots, only what it takes in words | `components/games/BossRow.tsx` |
| `Under`, `Door` | What stands under the way on after a recording. Grey words are the way out or a no; a way further in is a small key that says what is behind it, 44 tall, in the middle. Where a page needs both they are two halves side by side, and the way on is in the same place on all of them | `components/result/Under.tsx` |
| `UmsKey`, `useStoredUms` | How many ums there were, on the key that plays every one of them: the same on the score and on Today | `components/result/UmsKey.tsx` |
| `Room` and its sets | The room a game is played in: a wall, a ledge, and the front of it, where the line is written and the microphone sits. A set stands on the ledge (a door, a glass, a table), and what is in it is the clock. The lights are low in both themes. Hostile Q&A's is its own, on the same wall and ledge: one lamp, and its light is on whoever has to answer (`components/hostile/Room.tsx`, `lampIn` and `swings` in `lib/hostile-view.ts`) | `components/rep/Room.tsx`, `components/rep/sets/` |
| `Desk` | What every other recording is made on: paper, from the line down to the foot of the phone. The line is its edge, he stands on that, the microphone lies on it, and the edge is as high as a room's ledge. Quiet on purpose: two flat colours and nothing on it. On a computer it goes from one side of the window to the other, and it is the floor of every page in two halves | `components/rep/Room.tsx` |
| `SkillScene` | What a skill is, as one small scene of the line and him | `components/demos/SkillScene.tsx` |
| `Reel`, `RollNumber` | A number arriving rolls in, the last place first. A price that changes turns only the digits that changed | `components/press/Reel.tsx`, `components/premium/RollNumber.tsx` |
| `Stage`, `TheirWords` | The recorder: the line across the page, the edge of the desk, with him on it, lifted by the bars they make. Then their words, which stand up out of rows of dots and are marked only once he goes through them | `components/rep/` |
| `Mirror` | Trying something on: he goes down behind the edge of the glass and comes up wearing it | `components/shop/Mirror.tsx` |
| `Crate` | What Premium opens, as a crate of records: a sleeve for each thing it gives, its name on its top edge. They come up out of it once, as the sheet comes to rest, and then the first of them opens by itself where there is room for the others' names beside it. Each has the mark of a row that opens; pressed, it comes up a little, the others close up, and it says the rest of itself. It shares out whatever height it is given | `components/premium/Crate.tsx` |
| `PriceLine`, `Steps`, `Leaf` | The price that goes down, a bar a month, where it is sold (it is pressed) and on their plan (a picture, this month filled). A plan that is about a day is that day, as a leaf off a calendar | `components/premium/` |
| `Opening` | A sentence everybody has said, its ums caught as the words land and him counting them, and what Ethos is. The landing and About open with it, on a computer in the very same place | `components/press/Pitch.tsx` |
| `TwoWays` | The same thing said two ways, heard and seen, and then they say which was better | `components/lessons/TwoWays.tsx` |
| `art` | The flat pictures beside words: one base, one shade, one small light, no outline | `components/press/art.tsx` |
| `cover` | The games, each the thing in its own room, full to the edges of a square with nothing where the wall is: for `PictureKey cover`. On a row or a label the same picture is on its wall already (`art.qa`, `art.horns`, `art.pen`, `art.sand`, `art.brief`) | `components/press/art.tsx` |

**Three kinds of page.**
- *A place* (a tab, Settings): `ScreenHeader`, parts 32 apart, the tab bar.
- *One step in* (a lesson, a stored recording): the same with a back arrow, and its key at the foot in `FooterShelf`.
- *A flow* (the first run, the recorder, a game, a result): `.flow`, the whole phone and no tab bar. Back or a cross at the top left; `.head` words, one thing, and the key in `.shelf`. **The key's foot is 50 from the bottom of the phone on every screen**, or 106 with a `quiet` one under it. It is one object the whole way: it stays down while the next screen arrives. On a computer a flow is a column of 560 in the middle, and what he stands on goes from one side of the window to the other. The recorder, a result and the boss use `--room` from 1080, so they are the window and not a phone’s column. But for the front door (the landing, the first run, the account pages: `data-wide`, `data-halves`), where the page is the window: he, or their record, stands at the left on the desk, which goes right across it, and the words, the answers and the key are a column of 440 at the right. An account page has the desk a third of the way up, because it says one short thing; "Put your name on it" is one of them.
- **On a computer** (900 wide and up; the `computer` area of `app/globals.css`) the tabs are a rail down the left, 232 wide, and a sheet is a dialog in the middle, 500 wide. From 1080 Today, Games, the Log, You and the Shop are two halves, 56 apart: at the left what the page is about, at the right what there is to press or go through. All five begin and end at the same two edges (`--room`, 1096 at the most), so nothing at the edges moves from tab to tab. The recorder, a result and the boss take `--room` as well. Everything else is a column of 560 in the middle of what the rail leaves. A topic is on the same words on Today and on the recorder, so it goes over as one block. Everything a mouse can press answers it as it passes, and a focus ring is only seen by somebody using the keyboard. There is no box to search in: ⌘K opens one.

## 6. What is ours

Anybody who has used Duolingo must not be able to say "that's theirs". No road, flame, hearts, gems, clipboard, bubble-and-mascot question page, or pill bar with a stripe. `docs/duo/research/signatures.md` has all nineteen, and what replaced them. The app is made of these instead, and nothing else. Each may mean what it says here and may not mean anything more:

- **The record** is what they have said, kept: a groove a recording, which breaks where they paused, is nicked white at each um, and has the colour of the skill it was for, or gold for a boss they beat. Forty five fill it and it goes gold. It may start today's recording, be turned with a finger, and play what is on it. An orange deck and label with a lip: press it. A white deck with a lip: one more if you like. A grey deck, flat, with a paper label: only to look at. It is never decoration and never a loading picture.
- **The line** is a voice in time: a dot is what nobody has said yet and a bar is what somebody has. The recorder, the player, all their recordings side by side, how far through a walk they are, words on their way. It is never XP, never hidden words, never money, and never a picture of something that stopped.
- **His tail** is days in a row and nothing else, a gold stripe a day, and every full four weeks are woven into one gold band with a pattern of its own: it gets better the longer they stay.
- **Demos** listens, counts ums, plays against you, and answers when he is pressed. One of him on a screen, standing on something, and one picture of him means one thing: asleep is nothing yet, or resting; unplugged is something did not reach him; arms folded is still standing; sat down with his paws up is you beat him. He has on what they bought him wherever he is himself, but not in the tab bar, on a badge, in a picture of them, in a letter, or before there is an account.
- **One tab, one idea**, as big as the page allows: Today is the record in its booth, Games is the rooms with the boss as their poster, the Log is the line with its scale, You is his tail.
- **A day has a shape.** In the morning the record lights; you talk, your ums are caught, there is a number and one thing to do about it; a stripe and a groove go on; and then there is no orange left on Today, because the day is done.
- **A number says what it is** in the words under it, and a thing goes by its name. The one out of 1000 is a score, everywhere, and never a number: nobody's recording is called a 612, and nobody is told they are under anything.
- **Nothing is congratulated that did not go up in this recording.** "Better", "fewer", "steadier", a tick on a lesson and the green of `good` all need a number that is better than the one before it. Having talked is worth a stripe and a groove, and those need nothing more.
- **A game is a room**: a wall in one flat colour, a ledge, and the front of it, where the line is written and the microphone sits. Its card in Games is the room's cover. Everything else is said at the desk.

He is at moments, never furniture: not on a tab at rest and not in a header (the picture somebody chose for themselves on You is theirs). When he is there he is big (120 or more) and something happened: the day lit, a recording landed, a best was beaten, a boss is waiting, a page is empty or failed. He stands on something, or leans on the thing you press from behind it. He is never beside a price, never sad, never disappointed in anybody, and he says nothing while a mic is open.

## 7. When it is not going well

An error, an empty page and a loading one are designed like any other, and belong to this app as clearly.

- **A page did not load:** `ErrorState page`, the whole page: what did not load as the title, one line that is true of that page, him `unplugged` on the key "Try again", and after the second failure "Write to us". **A part of a page:** one line in its place, with "Try again" underlined in it. **A form:** red words under the field, and the rim with them. **A press:** its own key says "Try again". There is no other way of trying again in the app, and nothing we still hold is drawn as if it were gone.
- **Waiting:** what never changes is there on the first frame (the title, the headings, the names, the keys, down and grey), and what the phone last knew is there too. Only what is really on its way is rows of dots (`Skeleton`), exactly where the words will be, and nothing moves when they come. Under 300ms, nothing. Never a grey slab, a spinner or a shimmer.
- **Red** is a `RedRow`, a `Confirm`'s key, the words for something that went wrong, and Record while the mic is live. Nothing else.
- **Something is on its way without them:** `OnItsWay`, first on the page it is about. **Something happened without them:** the `Strip`.
- **Nothing they made is ever thrown away or said to be gone** when it is only waiting: what is on this phone, what has been sent and what could not be read are three different sentences.
- **Nothing here yet:** what this place is for, him asleep on the one key.
- **What is promised is so:** "It sends itself when you’re online" is only said to somebody who has said yes to the two services (`saidYes`, `lib/ai-consent.ts`). Without one it "needs your yes before it can go", with a signal or without, and the key is "Read and agree".
- **Whose trouble it is** is said in two words, "My end is having trouble", and only where a server has answered so.
- **The mic is blocked:** `MicBlocked`, the two or three steps that do it, from the start, with that browser's own bar drawn at the first. In the app, one key: Open Settings.
- **Locked, spent, not open:** the thing itself, down and grey, picture and all, and its second line says when ("Opens on Sunday", "Tomorrow at 7:24 am"), never "Free", which is about money. Pressed, it says no (section 1). Where nothing is for sale nothing sells: `useOnSale()` decides, and then there is no word Premium, no violet and no price on any page. Continue only ever continues.

## 8. Motion, sound, touch

- A press takes no time: down in one frame, up in one to a quarter of the lip past rest, home in 67ms. It is in one place (`components/press/engine.ts`), it works on everything pressable, and it is felt on the way down.
- What travels rides one spring and stops dead: `--move`, 400ms.
- What is on two pages is never drawn twice and never fades between them: it goes from where it was to where it is (`components/press/carry.ts`), and what is only on the next page comes once what was only on the last has gone. So Talk, home again, a lesson, and the end of the first run are one move each. A title is one block: where its lines end at the same words on both pages it is moved and scaled, and never set again; where they do not, the old one is gone in the first frame and the new one is there 60ms later. The cover of a game's card grows to be the wall of its room in 320ms, with Games standing behind it (`leaveAt("cover")`, `comeFrom("cover", wall)`), and what is on it (the door, the glass, the clock, his face, the pen) goes to where that very thing stands, which is there as it arrives. Where he ends up behind the edge of something, he comes to it in front of everything and is behind it as he gets there (`data-behind`).
- After a recording it is the same from screen to screen: everything on one goes in 170ms but him, and he walks to his place on the next, up from his line to the corner, down to the floor, and up behind the record as it comes (`leaveStep`, `arriveStep` in `components/press/carry.ts`). Never a blank screen between two of ours.
- Only what was not there a moment ago bounces: `.land`, 215ms. A star, a number, a stripe.
- On a result each event is a quarter of a second with as long a rest after it. A tap brings everything at once. The key comes up last.
- **What is pressed for the pleasure of it** is one language: it answers on the first frame, it moves a real thing, it makes one small sound that belongs to that thing, and it is over inside half a second. There are eight, and nobody adds a ninth without taking one out: Demos anywhere, a record turned with a finger, the count of ums on a score, the record on a recording's page, a thumb along the Log's line, the four tabs, trying something on in the Shop, and the minutes a day in the first run. None of them plays over a recording or an open mic (`hushFloor`, `components/press/playing.tsx`).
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

What to send back, most common first: a number smaller or greyer than the words round it. A grey box. Colour only in specks. Demos small, or there for no reason. More than 96 of nothing. Two orange keys. A box round something that is only read. A lip on something dead, or none on something you can press. Small grey words doing a big word's job. The same thing said twice. Uneven left edges. A key that jumps between screens. Empty space with nothing holding it. A screen that would look the same in anybody's app.
