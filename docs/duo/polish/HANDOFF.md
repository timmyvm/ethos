# Polish swarm: handoff (28 Dec 2026)

Where the work stopped and what to do next, for whoever picks it up.

## State
- Branch `claude/adoring-faraday-s6l31x`. `main` is untouched at `d678a490`, so nothing is live. No pull request.
- Last full unit run, at `9db7dbfc`: 10,470 tests pass and `tsc --noEmit` is clean. Two tests that scan every source file can time out on a cold machine; they pass alone.
- Two rounds are built. Round one's three judges gave 7, 6.5 and 7.5 out of 10 and none was proud. Round two is built and was never judged.
- The head of design's last word on round two was cut off twice by the usage limit, about 300 steps in. Its work is commit `9db7dbfc`. Its answer never came (the ten biggest changes, what is still not good, proud or not).

## Known red
`scripts/check-onboarding.mjs`: 6 of 176 lines fail, all from the head of design's own unfinished changes. For each, look at the page and decide whether the page or the check is right.
- walk: "the minutes open on one..." (the date was put on the record's label on the minutes page)
- yes, for Agree and for Not now: "in the words it has everywhere" (the small print under the two first topics was moved on to the consent sheet; look at every other place that sheet opens)
- mail: "inside Instagram, it says how to leave it first"
- desk, at 1440 and at 1024: "the two of them are in the middle of the window, and the floor goes right across it"

Not looked at since its last change: Say it better, after its row of bars and dots was cut (`components/say/Places.tsx` is deleted). Run `node scripts/look-say-it-better.mjs` and look at the pictures.

## What held, and on what
On a production build made just before `9db7dbfc`: offline, in-transit 97/97, take-outcomes 234, ai-consent, privacy-data, deleted, held, send, onboarding 176/176, gate, undo, log, lessons, settings, reminder-ask, signup-existing, google-return, show-password, hostile-failures, awake, app-money, room, text-size, a11y, nav, motion, haptics, letter, and back and carry in Safari's engine.
Nothing has been run on a production build since `9db7dbfc`. `check-native-reminders` had one line mended and was not run again. Nothing at all has been on a real iPhone, and no payment, email or guest-to-account move has met a real server.

## Next, in order
1. Mend the six lines above, and look at Say it better.
2. A production build (`NEXT_DIST_DIR=.next-build`), then every check, one at a time (`STATE.md`, section 10).
3. Three fresh judges who see only the running app, never the code: a senior designer from Duolingo, a 17 year old opening it for the first time, somebody with a small old iPhone and big text. They use it, and say what feels cheap, confusing, boring or empty.
4. If they are not proud: another round. One head of design orders (cut before adding), one owner a part so nobody edits the same files, one writer, the head's last word, judges again.
5. Tick every row of `docs/duo/audit/CHECKLIST.md`, light and dark. Rows to add: the groove cut on Today, the desk under the daily recorder, Hostile Q&A's room, things to wear in the Shop, Premium's crate.
6. Papers. `docs/native/app-review.md`, section 1, is stale: the yes to the AI services now comes before the first recording, it says "Ethos score" where the app says score, Delete account and Plan have moved. Keep it under 4,000 bytes and trace every sentence again. Check the next free number at the tail of `DECISIONS.md` and fix the one named in `future.md`. `STATE.md` has to stay under its own 25 kB.
7. For Timothy: before and after of the ten biggest changes, a short film of the main flow, and what the judges still do not love. The old app, for "before", is commit `ea4ab04b`; the app before round two is `b28a673a`.
8. CI green on the branch.

## The biggest changes so far (candidates for the ten)
1. Every game is a room: a door he bursts through, a glass of sand, an interview table, a lamp that swings to whoever has to answer. A card's cover grows into its room.
2. Cards and second keys are warm paper with a lip, no grey outline. Orange only means press me.
3. What cannot be opened shakes its head and says when it opens.
4. After a recording, the groove is cut into the record on Today itself.
5. Every piece of advice is heard twice: their own clip, then the same without the um.
6. The Log is one ink, with gold for their best; its games are one list in their sleeves.
7. Things for him to wear, bought with coins, on him everywhere.
8. His tail: every four weeks of days woven into a band.
9. A laptop gets two halves, not a phone's column.
10. Premium opens with a crate of records you can press.
Also: skills on You said in words; the first run is 14 presses and not 19; sign-in keys from one set; errors that say whose trouble it was; a desk under the daily recorder.

## Known to be not good enough yet
- Hostile Q&A on the smallest phone: once it is their turn he is small and mostly in the dark, and the microphone that is down while he reads says no without saying why.
- On a laptop the recorder, the results and the boss are still a column in a wide window.
- The Log: pale bars in the light; after an evening of games the big score is not the first row.
- Premium: most of what it gives is limits coming off, and a better picture does not answer that.
- Words that still sound like a machine or a school report: "AI-generated feedback. Report this", Credibility, Engagement, Steadiness, "Work on this".
- Nobody has felt a press, heard the scratch of the record, or seen the lamp swing on a real phone.

## Waiting on Timothy
- "Push" for `main`. It is a release: the live site and the App Store app change the same minute, and GitHub builds app 1.0.1 for TestFlight.
- Two database changes, by hand: `0044` (how loud a recording was) and `0045` (eight Shop prices; the things to wear appear by themselves after it).
- Delete `docs/testers-roster.md` (the repository is public and it names testers). The 65 old pictures in `public/`.
- The guests' limit (1,000 a day was proposed) and the Supabase settings in `future.md`.
- Whether "like" in "I like it" stops counting as a filler; whether older recordings open on the web until Premium is on sale; whether Hostile Q&A may keep which side they took (one field).
- After the deploy: paste the emails into Supabase again (`change-email.html` changed).

## Decided without him, on the branch (each is one place to undo)
- Restarts are counted only where somebody would hear one, on new recordings only (`lib/restarts.ts`, DECISIONS #964).
- XP and levels are still counted and on no screen (#954). The one out of 1000 is called a score everywhere (#953).
- The yes to the AI services is asked before the first recording and before the first byte goes; agreeing makes the guest account a minute earlier (#958).
- A better word is asked for when it is pressed, never by the page (#965).
- A pull that began with a sheet scrolled stops at its top and does not close it. He had said yes to the other way in December (#948).
- In the iPhone app Premium no longer comes up by itself after a free round. On the web no page says Premium while nothing is for sale (#963). The web's key says "Start Premium", without the price.
- "Q&A" is called Interrupted. Google's key is the same paper key as the others.
- A recording that waits tries again when Ethos is looked at again; a deleted one is never sent; no coin is spent twice (#973, #974).

## Running it
```
NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev --turbopack -p 3123
LOOK_BASE=http://localhost:3123 node scripts/check-onboarding.mjs      (ONLY=walk,yes,mail,desk for the red parts)
node scripts/peek.mjs /games --size 320x568,393x852
```
`app/globals.css` is in named areas (`/* ==== area: x ==== */`): keep an edit inside its own.

## Timothy's brief, in his words (25 Dec)
"The build is done. Now run a polish swarm on it with a workflow, 15 to 20 agents. The goal: nobody can tell a small team made this. Someone who opens it wants to press things just because it feels good."
One owner a part: first run and sign in; Today, the record, the recorder and results; Games, the boss and Hostile Q&A; Log, Say it better, You, Shop and Settings; Premium and anything about money; everything that goes wrong; feel as one system; Demos and every picture; every word on every screen.
His own five: "Go with ink on the second buttons. Orange only means 'press me'." "Then the big orange 662 on the Log and its bars aren't following that rule." "Account, Shop and Hostile have big empty areas that feel unfinished." "On sign in, Google's button looks like it's from a different set to the email one under it." "On Say it better, I'm not sure people will get what the dotted lines mean."
"Cover every row in docs/duo/audit/CHECKLIST.md, light and dark, and tick them off. Keep going round until the judges would be proud to put it next to Duolingo, not just until the tests pass. If you see something better than what I asked for, do it. Don't stop to ask me about small things. When it's done, show me before and after of the 10 biggest changes, a short video of the main flow, and anything the judges still don't love. Don't push to main until I say push."

## The kit
`docs/duo/polish/polish-kit.tar.gz` holds the tools this took: the judges' pretend phone (`tmp/phone/hand.mjs`, with its pretend server in `polish/world/`), every workflow script with its prompts (`polish/wf/`: `judges.js`, `makers5.js`, `words2.js`, `last-word2.js`, `head3.js`, `tick.js`), the head of design's book for round two (`polish/BOOK2.md`), what the round one judges, the makers and the writer answered (`polish/r1`, `polish/r2`), the head of design's own log (`head-log.txt`), the film's script and the builder of the before-and-after page. Paths inside are the old machine's (`/tmp/claude-0/s/556531641373/scratchpad/polish`, `/tmp/phone`, `/tmp/p`): change them where you unpack it. No pictures are in it; those were on that machine only.
