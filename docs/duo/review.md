# What was found wrong with the prototype, and what came of it

23 Dec 2026. Before Timothy saw it, a design critic and a tester each had the prototype for about 40 minutes with one instruction: find what is wrong. Both read the reference first. This is what they found, so the build does not make the same mistakes again.

## The critic

| Found | Done |
|---|---|
| Demos's arms were stuck on his chest, his cream ears vanished on white, his hands held nothing | Redrawn: arms grow from behind his body, ears and tail rings are peach (`buff`), the clipboard and mic are gripped, the chin has a paw under it |
| Opening a stop on the road pushed every stop below it down 200px | Today's card is part of the road and always there. Any other stop's card floats, so nothing you tap moves. (The critic floated today's too; that hid the next two stops for good) |
| Record was a red doughnut, and went flat while it recorded, which in this system means dead | A mic on it. It latches half way: down, because it is on, still on a lip, because it can be pressed |
| The Ethos number was the smallest thing on its own screen | It has the whole width, at 48. Fillers and pace stand under it |
| He cut from pose to pose, and screens replaced each other | He ducks with his eyes shut and comes up in the new pose; a screen's content goes first, behind a key that stays down |
| His lines broke mid-phrase | "\n" in a line is where he takes a breath. Phones under 350 wide wrap as they like |
| The streak's 1 sat on a plinth, because Lexend's 1 has a flat foot | The 1 is drawn. The flame is one shade deeper (`--fire-big`), so white on it is 3.1 to 1 |
| Numbers that were not true: "Your 0:14" before anything was said, a reminder quoting a recording that did not exist | X with nothing recorded just leaves; while recording it holds the take and says the real time; the preview is `FIRST_BODY`, word for word |
| Row pictures of different sizes, "Never practised" with a bar lit, the Log's tab a bar chart | One size, no bars lit, a tape |
| The splash was a mask without ears | It has them, and so does the icon |
| Lexend's capital I has bars top and bottom | **Not done.** It is his typeface (#557), and a font of one letter is a thing to maintain |

## The tester

| Found | Done |
|---|---|
| Continue, then Back within a quarter second: an empty screen that never came back | Fixed. 40 of 40 tries come back whole |
| A double tap went through to the next screen's button | A key does nothing for its first 350ms. 76 of 76 double taps land one screen on |
| 0:60, 0:61 | A clock |
| The take ran on behind the leave popup | It waits |
| Focus lost on every Continue, his lines never read out, arrow keys dead on answers, "Stop, pressed" | Keys are `aria-disabled`, never `disabled`; one live region for his lines; `useRovingRadio`; the label or the state, never both |
| "Under 16" went on to record | It stops there, in `AGE_STOP`'s words |
| Reduced motion shortened endless animations instead of stopping them, so they shook | They run once |
| Start over left the old wave up; the bar ran backwards as it left; short phones clipped | Fixed |

Found while fixing: tapping the grey Continue to hurry the stars carried you past your own score (a skip now brings the key up a breath later); Demos's "I'm all ears" blipped while the mic was live (he only mouths it now).

## What to carry into the build

- A key that appears under a finger must be dead for 350ms, and one that goes grey must keep its focus.
- A tap that skips a show never also leaves the screen.
- Nothing you tap may move because you tapped it.
- Every number in a preview, a popup or a sample is one the app would really say.
- `scripts/check-press.mjs` should hold, tap, slide off and double tap everything, on every screen.

Not tested by anyone yet: a real iPhone, Safari, a real screen reader, and haptics in the hand.

---

# Which picture of progress

23 Dec 2026, after Timothy turned the road down. Five were built as working homes on the same acted year (a soapbox tower, a room that fills with listeners, a mixing desk, a record, a flight of butterflies), and a floor of layers before them. Ten AI judges compared them in three rounds, never told whose was whose. None of them is a real person, and none of this is a test with customers.

| | The record | The room |
|---|---|---|
| First of its round | 4 | 5 |
| What wins it | It is your own voice, and true: a break is a pause, a white mark is an um. One huge key. The line from the score bending round onto it was called the best moment in any of them. A gold record needs no explaining | You get it in a second, it is funny, and it shows who you are becoming. Day 12 and day 40 are different places |
| What loses it | "Is this a music app?" Seen flattened and shiny it was "one giant Duolingo button" | "12 in the room" reads as twelve real people listening. Its cast doubles Duolingo's regulars. Getting better changes only a mouth, and there is no bigger room after the forty fifth |

The people playing customers leaned to the room and the people playing makers to the record. The record is the pick because it is the one that is true, and because the room keeps the thing the road was turned down for. Timothy sees both, and can press both, on the plan's page. The honest test is still to come: show day 1 of each to a few real people of 16 to 28 for two seconds, and ask what the app is for.

What the judges found in the record, and what was done about it:

| Found | Done |
|---|---|
| A flattened disc with a coloured lip and a diagonal shine is their lesson button, and their music course has a turntable | A true circle, no shine on the rim, and light falls on the vinyl from both sides |
| Gold wiped the forty five grooves it was praising, and with two stripes across it was their gold button | Every groove, break and um stays in the gold, so no two are alike. One curve of light |
| One more recording was a line 2px wide, so days 2, 5 and 9 were one picture | The newest is wide enough to read and each one before it half as wide: the first week is a ring a recording |
| Colours went by position, so somebody who hopped between lessons had a false record | A groove is the colour of what it was for |
| Finished rings were dulled to maroon and brown | A shade under full, no more |
| Nobody would know the white marks were ums | Said in words where it matters: "3 ums today. 8 on day 1.", on each ring, and on the gold |
| His paw floated, the mic pressed into his cheek, the line crossed his face | A forearm from behind the record, more room, and he ducks |
| The same topic came back after you had just talked about it, and nothing said today was done | A new one, under "That’s today done. One more?" |
| The day after gold was the emptiest | Each new record is pressed in a colour of its own, with the gold ones fanned out behind it |
| "Two grooves." on the fourth; "up 43" since when; "6 in a row" of what | Each of his lines is said once; "up 43 so far"; "6 days" |

## Two more readings, of the whole first run and of the code

One reviewer played it from the splash as a new person would and pressed everything twice; one read the code and tried to break it. What they found that a customer would have hit:

| Found | Done |
|---|---|
| Pressing Talk on the home after the first run played the whole first run again: "Your first groove", "1 day", "Put your name on it" | The first run ends when they press Talk. The second is "Two grooves. It’s a very short album." |
| "Not now" at the first recording led to a home with somebody's 612 on it | Nothing on it: no number, no day, a blank record and "Your first minute is the first groove" |
| He promised what the app does not do (thirty seconds to think, the easy ones skipped), and "I rush" still started them on Fillers | A reply says only what happens next, and the first thing they tick is the skill they start on |
| 2 minutes a day, and then 90 recordings, a minute on the home, "today done" after half of one | One sum all the way: 14 minutes by Tuesday, 180 in three months, "0:31 of 2:00 today" |
| The score, the groove and the home gave three different numbers | One, passed from screen to screen |
| Pink was an um on the score and a whole voice on the record, and the two swapped as the line bent | The ums turn white first, while the rest is still the line; the groove takes its colour as it lands |
| The offline note covered Talk | It takes the place of the count under the record. So does a recording they left: "0:14 is still here" |
| Taps within 9px of the record's top edge, and on its lip, did nothing | It answers wherever it can be seen, 23 places of 23 |
| One tap to stop it spinning started a recording; a mouse let go outside it went on turning it; a straight swipe over the middle spun it half round | A finger on it while it runs only holds it. No buttons, no turning. No purchase near the middle |
| A quick tap that slid 10px did nothing | Under 20px in a sixth of a second is a press |
| The second half of a double tap on Continue pressed a tab | Nothing flat answers in its first 350ms either |
| The keyboard lost its place on the way in and out of the recorder; nobody was told what a groove had come to | It goes to the thing the screen is for, and it is said |
| Turning it restyled the whole record every frame; his tail swung in two loops at once | Straight to the two layers that turn; one loop |

The code reviewer's last list, fifteen more, all done and each one checked again by driving it:

| Found | Done |
|---|---|
| Somebody who never pauses got a ring drawn off centre, up to 27 units, straight across other skills | Drawn in thirds, each pinned to the middle. The two half circles suggested still bulged by nearly a whole groove; the test now measures the shape all the way round |
| A short pause showed or did not, by chance | A pause is what the score calls held, 0.8 s and over, and every one of them is a gap |
| The record slipped 37px under the finger turning it | It goes exactly as far as the finger does |
| It was the least forgiving key in the app, and the lightest to feel | The same 18px of slack as every other key, and the heaviest press |
| After a recording it sprang too far every time | Once, as it comes up, and then like any other key |
| The second half of a double tap threw away the cut, and the streak | Nothing hurries a show in its first 350ms |
| From one day to another the record was thrown away and made again six times, with a flash of gold | One record all the way, and nothing flashes |
| From the ninth on, the third newest groove was the heaviest thing on it | The newest four are still bars, and a thread is always a thin one |
| iPhones before 17.2 have no `linear()`, so nothing would spring | The nearest curve they do have |
| A screen reader heard yesterday's streak, one gold too few, and five tabs that were not tabs | Today's, all of them, and tabs that work with the arrows |

Said and not done, for the build: Start over should offer Undo; the record should stay on the screen from the home to the recorder and back, and never cut; a phone that says no to the mic needs a screen of its own; and the last tab, Log, is where day one is played back.

