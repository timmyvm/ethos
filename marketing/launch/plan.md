# Ethos faceless launch: the 30-day plan

One post a day for 30 days. Every post goes on TikTok; 23 of them also go on Instagram (Reels and carousels). No face on camera at any point. Every call to action is **speakethos.com**, the web app. The iPhone app is still waiting for review, so no post mentions it.

- `posts.json` (next to this file) holds the same 30 posts as data. The renderer in `marketing/posts/` reads it.
- `playbook.md` says how to set up the accounts, post each one, spend 10 minutes a day, and read the numbers after 14 days.
- `log.csv` is where each post's numbers go at 48 hours.

Day 1 is whatever day you post d01. The plan counts from there.

## What every post keeps to

- **Every claim traces to the code.** Each post in `posts.json` lists its facts with a file and line. If a line could not be traced, it was cut.
- **Made-up numbers say so.** The app screens come from a made-up account (the ad's captures). Any beat showing those numbers carries the line "Example numbers". Your own numbers appear only in the Day N series.
- **No face, no AI people.** Allowed: real app screens, type on the plain Ethos stage, sound waves, Demos where the app itself draws him, your voice if you choose, and the ad's AI voice (Fraser).
- **Demos at moments.** He appears where the app shows him (listening while you record, his line on the result, the Q&A cut-in, Hostile Q&A). He is never pasted into a post as decoration.
- **Words.** Practice, lesson, recording, session, the floor. No em dashes. No promised outcomes. No price, no trial, no App Store, no "no sign-up".
- **The offer is the free plan:** "3 scored recordings a day, free" (`lib/metering.ts:32`, `lib/allowance-copy.ts:29`).

## The seven formats, and why these counts

| Format | Posts | Length | Sound | AI label | Who makes it |
|---|---|---|---|---|---|
| App walkthrough (one feature, voiceover and captions) | 6 | 18 to 25 s | AI voice | on | Claude |
| One number explained | 4 | 20 to 25 s | AI voice | on | Claude |
| Day N, measured (your own recordings) | 6 | about 29 s | your take | off | you record, Claude renders |
| Text POV over an app screen | 4 | 12 s | trending sound you add | off | Claude |
| Instagram carousel (7 slides, also a TikTok photo post) | 4 | 7 slides | trending sound you add | off | Claude |
| Demos moment | 3 | 20 to 24 s | AI voice | on | Claude |
| Answer this in 60 seconds | 3 | 14 s | trending sound you add | off | Claude |

Why this mix (sources in the research notes, `research.md` in the launch scratch folder):

- **Video carries the launch.** On TikTok, video beat carousels on engagement in the newest large sample (Buffer, March 2026). On Instagram, Reels reach people who do not follow you yet, and carousels do best with people who already do. A new account has no followers, so 26 of 30 posts are video and the 4 carousels start in week 2.
- **The walkthrough is the biggest Claude-made share.** Showing the app doing the thing is the format vendors call highest intent, and it is the ad's format, already built.
- **Day N is the series.** A numbered series with the same hook and the same look is a reason to come back, and your real numbers are the most honest proof the app can show. It needs you, so it starts on day 8 and runs every 4 days.
- **One number explained** fits "the numbers are the product": a big number reads in the first second, and TikTok's own guidance is to put the point in the first 3 seconds. No study measured this format; it is a design call.
- **POV, answer-this and carousels** are cheap, give the account variety, and ask for comments and stitches. They stay silent so you add a sound, and they go on TikTok only (carousels go on both).
- **Demos moments** are kept to 3 so he stays a moment.

Posting rate: research found 1 a day on TikTok and 3 to 5 a week on Instagram both sit inside the useful ranges (Buffer frequency studies, 2025). This plan is 7 a week on TikTok and about 5 a week on Instagram.

## The calendar

"Needs" says what has to exist before the post can be made. "Capture" means a new app screen recording from the test build (Claude does it). "You" means your own recording that day.

| Day | Post | Format | First frame (hook) | Where | Length | Needs |
|---|---|---|---|---|---|---|
| 1 | d01 | Walkthrough | A minute of talking, then the numbers | TikTok + IG | 23 s | ready |
| 2 | d02 | One number | 130 to 160 words a minute | TikTok + IG | 22 s | ready |
| 3 | d03 | POV | POV: your ums, timestamped | TikTok | 12 s | ready |
| 4 | d04 | Demos moment | "I'll count every filler. Nothing personal." | TikTok + IG | 20 s | ready |
| 5 | d05 | Answer this | Answer this in 60 seconds (the most overrated advice) | TikTok | 14 s | ready |
| 6 | d06 | Walkthrough | One thing to fix. Checked tomorrow. | TikTok + IG | 24 s | ready |
| 7 | d07 | One number | 8 fillers a minute scores 0 | TikTok + IG | 23 s | ready |
| 8 | d08 | Day N | Day 8. My recording, measured. | TikTok + IG | 29 s | you |
| 9 | d09 | POV | POV: the meeting just turned to you | TikTok | 12 s | ready |
| 10 | d10 | Carousel | 10 topics to answer out loud | IG carousel + TikTok photo | 7 slides | ready |
| 11 | d11 | Walkthrough | Three stars, three goals | TikTok + IG | 25 s | ready |
| 12 | d12 | Day N | Day 12. My recording, measured. | TikTok + IG | 29 s | you |
| 13 | d13 | Answer this | Answer this in 60 seconds (pitch a pencil) | TikTok | 14 s | ready |
| 14 | d14 | Demos moment | Give your take. Demos cuts in. | TikTok + IG | 22 s | capture: Q&A game |
| 15 | d15 | One number | 7 recordings make your line | TikTok + IG | 20 s | ready |
| 16 | d16 | Day N | Day 16. My recording, measured. | TikTok + IG | 29 s | you |
| 17 | d17 | POV | POV: one slip away | TikTok | 12 s | ready |
| 18 | d18 | Carousel | What Ethos counts as a filler | IG carousel + TikTok photo | 7 slides | ready |
| 19 | d19 | Walkthrough | Every filler, marked in your transcript | TikTok + IG | 25 s | capture: Every number |
| 20 | d20 | Day N | Day 20. My recording, measured. | TikTok + IG | 29 s | you |
| 21 | d21 | One number | Your score: 500 counted, 500 judged | TikTok + IG | 25 s | ready |
| 22 | d22 | Answer this | Answer this in 60 seconds (the internet in 1900) | TikTok | 14 s | ready |
| 23 | d23 | Demos moment | Hold a claim. Demos comes at it. | TikTok + IG | 24 s | capture: Hostile Q&A |
| 24 | d24 | Day N | Day 24. My recording, measured. | TikTok + IG | 29 s | you |
| 25 | d25 | Carousel | Words Ethos marks as vague | IG carousel + TikTok photo | 7 slides | ready |
| 26 | d26 | Walkthrough | 15 lessons, three practices each | TikTok + IG | 18 s | capture: Lessons |
| 27 | d27 | POV | POV: day 7 of talking on purpose | TikTok | 12 s | capture: streak moment |
| 28 | d28 | Day N | Day 28. My recording, measured. | TikTok + IG | 29 s | you |
| 29 | d29 | Carousel | 10 speaking tactics from Ethos's lessons | IG carousel + TikTok photo | 7 slides | ready |
| 30 | d30 | Walkthrough | 90 seconds to read. 90 to speak. | TikTok + IG | 24 s | capture: Weekly boss |

No format runs two days in a row. The first 7 days need nothing from you and no new captures: they use the ad's screens, type and the ad's voice.

## Week by week

**Week 1 (days 1 to 7): what Ethos is.** The daily loop first (d01, pin it), then the two numbers people already wonder about (pace, fillers), Demos once, a prompt to answer, and the carried cue. Everything is renderable now.

**Week 2 (days 8 to 14): your series starts.** Day 8 is the first "Day N, measured". The first carousel goes up on day 10. Stars and the Q&A game fill the rest.

**Week 3 (days 15 to 21): how the score works.** Your line, every number in the transcript, and the honest split of the score (500 counted by code, 500 judged by Claude). Day 16 shows your "Since day one" card.

**Weeks 4 and 5 (days 22 to 30): the rest of the app.** Hostile Q&A, lessons, the streak, the weekly boss, and Day 28 with your Log's line over four weeks.

## What you do

**Day 1 (the day d01 goes up): your baseline.** Do Today's practice on your iPhone as your first recording, with the screen recording running (steps in `playbook.md`, "Asking Claude for a Day N post"). Send it to Claude with "Day 1 baseline". Claude saves your day-1 numbers to `day-n/day-01.json`. Nothing is posted from it.

**Every day after:** one recording of Today's practice, a few minutes all in. The series counts days since your Day 1, so a missed day stays visible and the post never calls a broken run a streak.

**Days 8, 12, 16, 20, 24 and 28:** screen-record that day's first recording and send it to Claude in the morning. Each Day N post in `posts.json` has a `timothy` block with the exact steps.

**If a Day N is not ready by posting time:** post the next post that needs nothing from you, and move the Day N one day later. Tell Claude so the dates in `log.csv` stay right.

**Optional, any day:** voice a voiceover post yourself. A phone voice memo of the post's `vo_full` text is enough; Claude re-times the captions to it, and that post's AI label turns off.

## Screens Claude still has to capture

All from the test build with the made-up account (`scripts/look-fixtures.mjs`), never from production. The full spec for each is in the post's `beats` in `posts.json`.

| Post | Day | Screen | Camera |
|---|---|---|---|
| d14 | 14 | Q&A game with a cut-in ("Says who?") | new script on the fixtures, fake mic, like the ad's clips |
| d19 | 19 | Every number: transcript marks, Your scores, Hear it back | `scripts/look-glance.mjs daily`, ad's day-1 take |
| d23 | 23 | Hostile Q&A: claim, question with its "AI-generated question" label, verdict | `scripts/look-hostile.mjs` |
| d26 | 26 | Lessons tab and "Finish, then go quiet" | `scripts/look.mjs` pattern |
| d27 | 27 | Streak moment at 7 days | `scripts/look-streak.mjs` |
| d30 | 30 | Weekly boss: reading screen and "Notes are gone" | `scripts/look-boss-log.mjs` |

Best done in one sitting before day 10, so nothing in weeks 2 to 5 waits on a build.

## What the example numbers are

The made-up account's day-1 recording: 62 seconds, 124 words, 7 fillers (um 5, like 1, you know 1), the first at 0:02, pace 145 words a minute, Pausing 72, Filler control 15, Ethos 625. Its day-2 answer: "“um” 2, down from 5." These come from `scripts/look-fixtures.mjs` through the ad's captures (`marketing/video/public/app/manifest.json`). They are never presented as anyone's result.

## Open questions

1. **TikTok account type.** The playbook recommends switching to a Business account (cleared music for a business, and the only way to a bio link before 1,000 followers). That needs business verification papers (an ABN or similar) for the link. Your call.
2. **The bio links.** The site counts no visits today (only Speed Insights is installed, `package.json:29`), and a first visit to `/` is moved to `/welcome` with the `?utm_...` part dropped (`lib/walk-boot.ts:57-66`). The tagged links are ready, but nothing reads them until the site round fixes both.
3. **Music and voice terms.** Check Higgsfield's commercial terms for the Fraser voice before these go up as organic posts (and again before any paid boost).
4. **TikTok's "Your brand" disclosure.** TikTok has a content disclosure switch for promoting your own business. The research did not cover it; look at it in the app on day 1 and decide.
5. **Your voice or Fraser's.** 13 posts use the AI voice. Any you voice yourself loses the AI label and sounds like the founder of a speaking app, which suits it.
