# Running the faceless Ethos account

How to set up TikTok and Instagram for the 30-day plan (`plan.md`), post each piece, spend 10 minutes a day on it, read the numbers after 14 days, and ask Claude for your Day N posts. Sources are the research notes (`research.md` in the launch scratch folder) unless a file is named. None of this promises a result: the numbers tell you which posts to make more of.

Menu names in both apps move between versions. If a setting is not where this says, use the app's settings search for the word in quotes.

---

## 1. Set up once

### Keep your picture and bio

Keep the profile picture and bio you already have on both accounts. The research gave no reason to change them. One thing it does say: once people reach the profile, the profile should say what the account posts (research section 8, the "Care" step). If your bio does not already, add one line, for example:

> Speaking practice. One topic a day, measured.

If either profile picture shows your face, use the Ethos icon instead: `marketing/video/public/brand/icon-512.png`, the app's own file (`public/icon-512.png`).

### TikTok: switch to a Business account (recommended)

Why:

- **Music, if you ever want a library track.** Every post in this plan carries Ethos's own sound (`plan.md`, "Our own sound"), so none needs a platform's music. Guides from music licensing companies (Soundstripe, Foxi Music, 2026; vendor sources) say TikTok's general sounds are not cleared for promoting a business, even from a personal account. A Business account sees the Commercial Music Library, which is cleared for that.
- **The bio link.** TikTok lets you add a website link once you have 1,000 followers, or with a verified Business account (TikTok Support). Verification asks for business registration papers and a tax or business number (your ABN, if you have one) and takes 1 to 5 business days (Linktree, vendor).
- **Numbers.** TikTok Studio works on Business and Creator accounts. Its Followers tab (when your audience is online) opens at 100 followers.

What it costs: the general sound library (the trending pop songs) disappears. No post in this plan uses it: the voiced posts carry the voice over Ethos's music bed, the silent ones the bed alone, and the Day N series your own recording.

How: Settings and privacy, Account, "Switch to Business Account", pick a category, then apply for verification if you want the link before 1,000 followers.

If you would rather stay personal: everything still works, because every post says and shows **speakethos.com** and carries its own sound. Add no other music.

### Instagram: a professional account

Switch to a professional account (Settings, "Account type and tools", "Switch to professional account"). You need it for the numbers this plan reads: skip rate, the retention graph and "External link taps". Creator or Business both work. No post uses Instagram's music library, so its limits on some business accounts do not matter.

Instagram allows up to 5 links in the bio for every account, with no follower minimum (Meta, 2023; one 2026 page says one link, so check in the app).

### The bio links

Use these, all lowercase:

- Instagram: `https://speakethos.com/?utm_source=instagram&utm_medium=social&utm_campaign=bio`
- TikTok, once it lets you: `https://speakethos.com/?utm_source=tiktok&utm_medium=social&utm_campaign=bio`

Use whichever form the site round ships. Its attribution fix, still in progress on 16 Dec, keeps exactly these four `utm_` keys (`utm_source`, `utm_medium`, `utm_campaign`, `utm_content`) and not the short `?s=ig` / `?s=tt` the site audit first sketched, so the links above match it. If its final commit names other keys, Claude updates these two lines.

The tags say where a visit came from. "social" as the medium and "bio" as the campaign is the usual way to tag a free social link, so tools that read tags file it under organic social (research 7.3).

Two things to know before trusting them:

1. **Nothing counts visits on the site yet.** Only Speed Insights is installed (`package.json:29`, `app/layout.tsx:182`), which times page loads and counts nothing else.
2. **A first visit drops the tag.** On a phone that has never opened Ethos, `/` moves to `/welcome` before anything else runs, and the `?utm_...` part is not carried over (`lib/walk-boot.ts:57-66`).

The site round is looking at both. Until they are fixed the links work fine for people; they just are not counted. Until then, Instagram's "External link taps" is your click number, and TikTok's is profile visits.

### Sign-in inside TikTok and Instagram

People who tap through land in TikTok's or Instagram's own browser. Google blocks its sign-in inside those browsers (Google's policy since 2021, research 6.2), so "Continue with Google" fails there. Email sign-up works, with one snag until the site round ships its fix (site audit F2): the confirmation link in the email opens in Safari or Chrome, and the introduction runs again there. Going back to the TikTok or Instagram tab and tapping Sign in skips the repeat.

If someone says sign-in failed, reply: "Open speakethos.com in Safari or Chrome and it works there."
If someone says the introduction started again after the email link: "Go back to the tab you started in and tap Sign in."

---

## 2. Where the files come from

Claude renders each post into `marketing/posts/out/` and tells you the file names: a video (1080x1920) for each video post, and 7 slides (1080x1350) for each carousel. Move them to your phone with AirDrop or iCloud Drive. Always upload the file Claude made, on both apps. Never download a post from TikTok to put on Instagram: Instagram shows reposts with another app's watermark to fewer people (research section 3).

Each post's text (caption, hashtags, cover text, the AI label and the sound) is in `posts.json` under its id. Ask Claude for "the posting card for d05" and it gives you those lines ready to paste.

---

## 3. Posting a video on TikTok (about 3 minutes)

1. **Upload.** The plus button, Upload, pick the video: `<id>.mp4`, or `<id>-bed.mp4` for a `"bed"` post (its `cover.txt` names the file).
2. **Sound.**
   - `sound: "vo"`, `"bed"` or `"take"`: the video carries its own sound (the voice over Ethos's music bed, the bed alone, or your recording). Leave it as it is and add no music.
   - On a Business account you may swap the bed on a `"bed"` post for a Commercial Music Library track: ask Claude for that post without the bed, then add the track in the app, low.
3. **Cover.** "Edit cover", then upload `<id>-cover.png` from your camera roll where TikTok offers it; otherwise pick the frame about 1 second in (frame 0 is mid-motion on purpose). The cover already carries its text, so add none; if TikTok insists, use the post's `cover_text`.
4. **Caption.** Paste `caption`, then the `hashtags`.
5. **More options.**
   - "AI-generated content": **on** when the post's `ai_label` is true: every post whose sound holds the Fraser voice or Ethos's AI-made bed (posts.json `ai_label_rule`). Off for the Day N series.
   - Comments, Duet and Stitch: on. They matter most on the "Answer this" posts.
   - "Disclose post content", "Your brand": an open question in `plan.md`. Decide once and keep it the same for every post.
6. **Post** at your fixed time (section 6).
7. On day 1, pin d01 to your profile.

## 4. The same video on Instagram Reels (about 2 minutes)

Only the posts marked "TikTok + IG" in `plan.md`.

1. **Upload** the same file from your phone: the plus button, Reel.
2. **Sound:** as on TikTok. Every video keeps its own sound and gets no music.
3. **Cover:** "Add from camera roll", `<id>-cover.png`. The grid crops to 3:4, and the cover's type sits in the middle third at 100 px, so it survives the crop.
4. **Caption:** paste `caption_ig` (it says "Link in bio" instead of the address), then `hashtags_ig` where the post has one, else the hashtags (`cover.txt` gives Instagram's list). Instagram takes 5 at most.
5. **AI label:** under "Advanced settings", turn on "Add AI label" when `ai_label` is true. Instagram asks for it on realistic AI audio, says the label itself does not reduce reach, and since 2 December 2026 stops recommending undisclosed realistic AI content to new audiences (research 5.1). Demos's art is a stylised cartoon, which Instagram's rule leaves out; the voice is what needs the label.
6. "Also share to Feed": on.
7. Optional: "Trial" for a post whose hook you want to test. Instagram shows a Trial Reel to non-followers first.

## 5. Carousels (days 10, 18, 25 and 29)

- **Instagram:** the plus button, Post, select the 7 slides in order, keep 4:5, then `caption_ig` and the hashtags. No music. AI label off.
- **TikTok:** the plus button, Upload, Photo, the same 7 slides in order, then the sound: Ethos's own bed. Once d03 is up (day 3), open its sound ("original sound"), add it to Favourites, and pick it from Favourites on each photo post, low. Then `caption` and the hashtags. AI label on: the bed is AI-made music.

## 6. When to post

One fixed time every day, the same on both apps, kept for the first 14 days. The research found no time that suits every account, so pick an evening hour you can keep and stay for 15 minutes after posting to answer comments (for example 7 pm Melbourne time). Once TikTok shows 100 followers, its Followers tab says when your audience is online; move to the busiest hour then, and keep that.

## 7. Your 10 minutes a day

| Minutes | What |
|---|---|
| 2 | Post today's piece: TikTok, then Instagram if it is on the list. |
| 5 | Reply to comments on today's and yesterday's posts. |
| 3 | Write the numbers of the post from 2 days ago into `log.csv` (TikTok keeps per-post numbers in the Content tab for only 7 days). |

Replying, in plain words:

- Answer as the account. Short and specific. A question back beats a thank-you.
- On "Answer this" posts, reply to an answer with one question about it ("What would the pencil cost?"). Never a score.
- Never promise a result, never post anyone's numbers, never argue.
- Someone asks if it's on the App Store: "Yes, Ethos: Public Speaking Coach, free on the App Store. It also runs in your browser at speakethos.com." (1.0.0 is on the App Store since 19 Dec 2026, STATE.md.)
- Sign-in trouble from inside the app: the Safari or Chrome line in section 1.

Your own Ethos recording comes on top of this: a few minutes every day from day 1, for the Day N series.

## 8. Reading the numbers after 14 days

### What goes in `log.csv`, per post and app, at 48 hours

| Column | TikTok | Instagram |
|---|---|---|
| `views` | views | views |
| `hold_3s_pct` | the retention graph at 0:03 | 100 minus the skip rate |
| `avg_watch_s` | average watch time | average watch time |
| `completion_pct` | "Watched full video" | the end of the retention graph |
| `profile_visits` | profile views from the post | profile visits |
| `link_taps` | (none until a bio link) | "External link taps" for the day |
| `follows` | follows from the post | follows from the post |

### On day 15, in this order

1. **Group, then compare.** Sort the 14 days by 3-second hold. Compare the top third against the bottom third, by format. At a few hundred views a post, small differences are noise: at 200 views a hold rate of 35% could really be anywhere from about 28% to 42%; at 500 views, about 31% to 39% (research section 8). Act only on gaps bigger than that.
2. **Fix the first weak step, and only that one.**

| Step | Read | If it is weak, change |
|---|---|---|
| 1. Stop | 3-second hold against your own median | the first frame only: a number, a prompt or the point in 7 words or fewer |
| 2. Stay | average watch time, and where the retention graph drops | cut what comes before the drop; move the payoff earlier |
| 3. Finish | completion | end on the number or the prompt; try a shorter cut |
| 4. Care | profile visits per 1,000 views | make the series obvious (Day N, the same look); the bio says what the account posts |
| 5. Click | link taps per profile visit | the bio line and link; on TikTok under 1,000 followers, the address said and shown |
| 6. Start | first recordings after a visit | the sign-in path inside TikTok and Instagram (a site fix, see section 1) |

3. **One change at a time,** kept for 3 to 5 posts before you judge it. On Instagram, Trial Reels let you test a new first frame on non-followers.
4. **Change the plan with the numbers.** If a format sits in the bottom third on both its posts so far, tell Claude to swap its remaining days for the format in the top third (for example "swap d17 and d27 for walkthroughs"). If a hook did well, ask for three more posts built on the same first frame.
5. **Small numbers are normal.** In Buffer's study of 11.4 million TikTok posts, the median post got about 500 views whatever the posting rate. Fourteen days tells you which posts to make more of, and little about the account's future.

## 9. Asking Claude for a Day N post

Days 8, 12, 16, 20, 24 and 28, in the morning.

**Day 1 is different.** It runs on the new free account you make that morning (`plan.md`, "What you do"). Make the account yourself; Claude never makes it.

- Turn on Do Not Disturb (step 1 below).
- Make the account and finish the introduction without screen recording, so no email address is in it.
- Start the screen recording (step 2 below) once the recorder is on screen. On a new account the first recording comes straight after the account step ("Save your plan, then you speak for 60 seconds.", `lib/onboarding.ts:150`), and Today's card calls it "Your first recording" (`lib/home.ts:423-425`), not "Today's practice".
- Record, answer out loud, Stop, and wait for Demos's line and the "Tomorrow" cue, as in step 3. That first recording is the baseline, whatever the screen calls it. Nothing from Day 1 is posted, so step 4 can wait.
- Send it as in step 5, with the message "Day 1 baseline".

**Days 8 to 28:**

1. Turn on Do Not Disturb, so no notification lands in the recording.
2. iPhone: open Control Centre, long-press Screen Recording, set Microphone **off**, and start it.
3. Open speakethos.com, signed in to the series account. Today, **Start**, **Record**, answer the topic out loud for about a minute, **Stop**. Wait until Demos's line and the "Tomorrow" cue are on screen. Stop the screen recording.
4. Start a second screen recording. Tap **Every number**, then **Hear it back**, and let your whole answer play. Stop. (iOS records the page's own sound, so this is how your voice gets into the post.)
5. Send Claude both recordings with one line:

   > Day 8 post. Two screen recordings attached.

   Or drop them in `marketing/posts/inbox/day-08/` and say "Day 8 post, files in the inbox".
6. Claude reads every number off your recordings (topic, the recording's length, fillers and the first one's time, pace, stars, the score and your line, Demos's line, the cue, and your day-1 numbers to compare with) and lists them. The hook compares fillers a minute, so the length matters as much as the count. Check the list and reply "go", or correct it.
7. Claude writes them to `marketing/launch/day-n/day-08.json`, renders d08 and gives you the file. Post it as usual: sound is the video's own, AI label off.

Rules for the series:

- Use the first recording of the day, on Today's practice, on the series account. That is the one the carried cue answers.
- From the series account's third day of recording, leaving a result can pass a "Since day one" screen with See Premium, at most once in that browser (`lib/pro-moment.ts:7-17`). Tap Not now. Nothing from that screen is posted, and Day 3 is never a post.
- Keep out of every recording: email addresses, notifications, other people's names, prices, the paywall, the Tester mark, the invite-code field and anything only Premium shows. Claude crops what slips in.
- Record on the iPhone: its recorder is voice only and never shows the camera (`lib/pose-client.ts:125-127`).
- Show the day as it went. A worse day is part of the series, and a broken run is never called a streak.
- Claude never pulls your recordings from the database. It only uses the files you send.

## 10. Asking Claude for anything else

- "Render d01 to d07": Claude re-reads the voice and music terms if their pages changed since 16 Dec, makes the voiceovers (Fraser), renders, checks every frame and sends the files.
- "Re-voice d02 with my voice", with a voice memo of its `vo_full`: Claude re-times the captions to you and turns the AI label off.
- "The posting card for d05": caption, hashtags, cover text, sound and the AI label, ready to paste.
- "Swap d17 for a walkthrough", or "three new hooks for d11".

## 11. Never in a post, a caption or a reply

- An App Store badge, or a rating, review or price from the App Store page. Since 19 Dec 2026 Ethos is on the App Store, so a post may say "Ethos, free on the App Store" (h01 on); the 30-day posts keep speakethos.com, as planned.
- A price, a trial, "subscribe", "free forever", "no sign-up".
- "No AI", "pure math", "live feedback", "real time", "instant", or how accurate it is.
- User counts, ratings, reviews, testimonials, or the made-up numbers presented as someone's result.
- Fear hooks ("this is why nobody listens to you"), anything that mocks a person, the interview room's rejection lines, streak threats or fake urgency.
- Another app's name, music, look or lines.
- AI-made people, faces, hands or pictures. Demos and the icon only from the app's own files.
- The banned words, hashtags included. The words to use are practice, lesson, recording, session and the floor.
