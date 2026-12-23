# Two reviews of the prototype, and what came of them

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
