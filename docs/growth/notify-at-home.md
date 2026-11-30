# Notify at home: send the reminder inside a window, near when they record

Proposal, 30 Nov 2026. Research and design only; no code has changed. Log one line in `DECISIONS.md` when it ships.

## The short answer

Timothy wants the daily push to reach people at home, in private, never in transit. Ethos cannot see where anyone is, and should not try. It can see something better: the local time of every recording. A recording is a minute of speaking out loud, so it was made somewhere private enough to speak. That is the at-home signal, already stored, with no location in it.

1. Ask for a window ("5 to 7 pm"), not an hour.
2. With no history, send when the most people are home and awake. On weekday evenings that is late in the window.
3. With a few recordings, send about 20 minutes before the time the person usually records: Duolingo's anchor on the last session, kept inside the window.
4. Keep every guard: inside the window, outside quiet hours, never on a practised day, one push a day per person.

For a 5 to 7 pm window, a new user gets the push at 18:31. A user whose recordings cluster at 18:40 gets it at 18:21.

## 1. How reminders work today

**The person picks one hour**, in three places:

- The introduction: `Hours` in `app/welcome/page.tsx`, saved by `answer` through `writePrefs({ reminderHour })`. The choices are names, each one fixed hour: `TIMES` in `content/portfolio.ts` is Morning 08:00, Midday 12:00, Evening 18:00, Night 21:00, Off.
- Settings: `TimeRow` in `app/settings/notifications/page.tsx`, every hour outside quiet hours (`askHours`), 20:00 when switched on (`DEFAULT_HOUR`).
- The glance after the day's first scored recording: `ReminderAsk`, offering the take's own hour (`askHour` in `lib/reminder-ask.ts`).

`armInTap` in `lib/reminders.ts` subscribes, and `postSubscription` posts the hour, `tz`, `tzOffset` and quiet hours to `POST /api/push`, which upserts one row per device in `push_subscriptions`. The hour also goes on the account (`onboarding.reminder_hour`, `saveAccountHour`).

**The server decides when.** pg_cron calls `GET /api/push/cron` at minute 1 of every hour (0027). `shouldSend` in `lib/push.ts` says yes from the chosen hour until quiet hours, so a late tick still serves. `serve` in `app/api/push/cron/route.ts` counts recordings since local midnight (`localDayStartIn`), claims the day on `last_sent_on`, and sends with a TTL ending at quiet hours or midnight (`sendTtl`).

So: one fixed hour, sent at HH:01, blind to when the person records. Two gaps to fix on the way: the clock only lands on the hour, and the claim is per device, so a phone and an iPad get two pushes.

## 2. Where people are by hour

No source I could reach publishes the share at home by hour for Australia or for 15 to 29 year olds. ABS gives location only as a daily total, and activity by hour. ATUS location codes need microdata, which BLS blocks to automated download. The best published curve is ONS's; I computed hourly figures from its ten-minute data.

| Hour | At home, weekday | At home, weekend | Still working, weekday (AU) | Free time, weekday (AU) |
|---|---|---|---|---|
| 16:00 to 17:00 | 58% | 68% | 65% | 41% |
| 17:00 to 18:00 | 65% | 74% | 36% | 47% |
| 18:00 to 19:00 | 73% | 78% | 17% | 53% |
| 19:00 to 20:00 | 76% | 78% | 11% | 68% |
| 20:00 to 21:00 | 83% | 82% | 9% | 75% |
| 21:00 to 22:00 | 88% | 88% | 7% | 63% |

At home: ONS ad hoc 1496, adults 18+, England and Wales, March 2023, 3,927 diaries; every category but "Outside of the home" (which includes travel) and "Other / unknown". Still working: ABS 2024 Table 14.1, of people who did paid work that day. Free time: ABS 2020-21 Table 17.1, people 15+, collected partly in lockdowns.

- **On a weekday, at home passes 70% at about 18:00 and 80% at about 20:00.**
- **The commute is mostly over by 19:00.** Of Australians who worked that day, 36% were still working between 17:00 and 18:00, and 17% between 18:00 and 19:00. In the US, work plus work travel falls from 16% of everyone at 5 pm to 10% at 6 pm and 7% at 7 pm (ATUS 2025, all days).
- **Weekends are flat:** above 70% from 16:30, and 77% to 81% from 18:00 to 20:00.
- **"At home and up" peaks.** Leaving out sleep and rest, the weekday share rises from 60% at 17:00 to 79% at 20:00, then falls as people go to bed. The rule uses this curve.
- **Young people come home later.** Under-25s are more likely home than older adults before 17:00 and less likely after (Mitra et al. 2020, ATUS). Their own recordings should take over from the population curve fast.

So in a 5 to 7 pm window on a weekday, 7 pm beats 5 pm by about 11 points (65% against 76%). The person still needs time to act inside their window, so the rule sends before the end.

## 3. How Duolingo times notifications

- **The KDD 2020 paper is about which message, not when.** Yancey and Settles pick a template with a bandit that discounts recently seen templates. Reward is a lesson within two hours of the reminder. In an A/B test it raised daily actives 0.5%, lessons 0.4% and new-user retention 2%. It says nothing about send time.
- **Timing comes from Duolingo's retention lead.** Jackson Shuttleworth (Sub Club podcast, 2025): a fixed time fails because "the likelihood that you were going to be free at that time for perpetuity" is near zero. Their best performer is "scheduling the next day's notification for 23.5 hours after you practiced for the first time that day."
- **Teardowns agree.** Deconstructor of Fun: routine pushes follow the "revealed habit window": practised at 6 pm yesterday, push at 5:30 pm today.
- **On knowing you're home:** Anika Beri's decompile of Duolingo for Android (Nov 2026) reports a hashed record of Wi-Fi networks with days on each, and code for Wi-Fi-triggered reminders. Untested, nothing labelled home, Android only.
- **The reel:** only the caption is public ("Like and follow if you enjoyed the content!", @ayoships, 10 Oct 2026), so what it says could not be found. A comment ("The making sure your at home thing is insane security issue") suggests it claims Duolingo checks whether you are home; Beri's Wi-Fi finding is the closest public source.

What Ethos takes: anchor on the first session of the day, arrive a little before it, and judge each send by what happens soon after.

## 4. What else is known about timing

- **Effects are small and vary by day.** In a micro-randomised trial with 1,255 users of a workplace well-being app, a push raised use in the next 24 hours by 3.9%: 8.7% on weekends, 2.5% on weekdays (Bidargaddi et al. 2018).
- **"Smart" timing is not a sure win.** Adaptive timing showed no meaningful difference over fixed windows in a 77-person trial (Morrison et al. 2017).
- **Own history predicts best.** Across 78,930 notifications, a model of good moments beat a naive baseline by 66.6%, and by 5 times once it knew the person's past behaviour (Pielot et al. 2017).
- **Habits form on stable cues.** Median 66 days to automaticity (Lally et al. 2010). About 43% of daily behaviours were done almost daily, usually in the same place (Wood, Quinn and Kashy 2002). Routine cues and clock-time cues built habits equally (Keller et al. 2021). Reminders helped people act but got in the way of the habit; event cues built more automaticity (Stawarz, Cox and Blandford 2015).

So the rule should settle on one stable time per person and day type, just before the moment they already speak. A push that drifts daily is noise, not a cue.

## 5. Can a web app know someone is home?

**The PWA:**

- **No background location.** Geolocation works only in an open page, with permission. Service workers have none (`WorkerNavigator` has no such member).
- **The server decides when a push goes.** The worker cannot wake on its own to check anything. Every push must show a notification (`userVisibleOnly`); WebKit revokes a subscription that shows nothing. On iPhone, Web Push works only from the Home Screen (iOS 16.4+).
- **No network type on iPhone.** `navigator.connection.type` is Chrome for Android only. No browser exposes the Wi-Fi name.
- **No scheduled background work on iPhone.** Periodic Background Sync is Chromium only. Notification Triggers never shipped.
- **IP address** could hint at home broadband against mobile data, but carriers share address ranges, and it is still location data. Not worth it.
- **What it has:** the time of every recording and each device's zone (`push_subscriptions.tz`).

**A future native iOS app:**

- **Geofences and visits exist.** `CLMonitor` watches up to 20 regions and relaunches the app on entry or exit; visit monitoring (`CLVisit`) relaunches it when a visit is ready. Background use needs "Always" authorisation, held through a `CLServiceSession` since iOS 18.
- **Always costs.** It is a second prompt, and iOS later shows people a map of where the app used location. In Foursquare's location-first apps, 22% of new users chose Always (2020). Background location data fell 68% after iOS 13 (Location Sciences, 2020). A speaking app should expect fewer.
- **App Review** allows location only when "directly relevant to the features and services provided by the app" (5.1.5). Timing a reminder is a weak case. Even the Wi-Fi name (`NEHotspotNetwork.fetchCurrent`) needs an entitlement plus precise location for most apps.
- **Privacy weight.** A home geofence is a home address in all but name, and some users are 16 or 17. The OAIC's Children's Online Privacy Code covers services likely used by under-18s and is due to be registered by 10 December 2026; submissions ask for location off by default. The UK Children's Code already requires that (ICO standard 10). Ethos stores no location today.

A geofence answers "is the phone at home?". A recording answers "was this person home, free and willing to speak?", which is Timothy's question.

## 6. The rule

**In plain words**, each day, for each person:

1. **Window:** their hours minus quiet hours. Nothing in the last 15 minutes.
2. **Prior:** the time in the window when the most people are at home and up (ONS weekday or weekend curve), looking only up to 30 minutes before the window closes.
3. **History:** the first recording of each local day in the last 28 days, by start time (`created_at` minus `duration_s`) in the device's zone. Same day type (weekday or weekend); with fewer than two of those, all days at half trust.
4. **Weights:** a week old counts half. The most recent day counts double (Duolingo's anchor). A recording within an hour after our push counts half, since we may have caused it.
5. **Target:** 20 minutes before the weighted median. Trust rises from 0 to 1 over four days: target = prior + trust × (personal − prior).
6. **Explore:** one day in ten, move it 20 minutes either way, so the rule can learn.
7. **Send** at the first ten-minute tick at or after the target, clamped to the window.
8. **Guards at send time:** never outside the window or in quiet hours, never on a day with a recording, one push a day per person. A tick that misses the window sends nothing.

**Pseudocode** (new pure module `lib/send-time.ts`):

```ts
const RUNWAY = 30, CLOSE = 15, LEAD = 20, HALF_LIFE = 7, FULL = 4;

// win in local minutes, quiet hours removed.
// firsts: { minute, ageDays, type, prompted }, one per local day, 28 days.
function planSend(win, dayType, firsts, explore) {
  const lo = win.from, hi = win.to - CLOSE;
  if (hi <= lo) return null;
  const prior = argmaxUpAtHome(dayType, lo, Math.max(lo, win.to - RUNWAY));

  const same = firsts.filter((f) => f.type === dayType);
  const pool = same.length >= 2 ? same : firsts;
  const trust = (Math.min(pool.length, FULL) / FULL) * (pool === same ? 1 : 0.5);

  let at = prior, source = "prior";
  if (trust > 0) {
    const newest = Math.min(...pool.map((f) => f.ageDays));
    const w = pool.map((f) => 0.5 ** (f.ageDays / HALF_LIFE)
      * (f.ageDays === newest ? 2 : 1) * (f.prompted ? 0.5 : 1));
    const usual = weightedMedian(pool.map((f) => f.minute), w);
    at = prior + trust * (usual - LEAD - prior);
    source = trust === 1 ? "history" : "blend";
  }
  if (explore) { at += explore; source = "explore"; } // ±20 minutes
  return { at: nextTick(clamp(at, lo, hi)), source };
}

// serve(), each tick: no plan for today's local date -> planSend, store it.
// due = now >= plan.at && before win.to && !quiet && nothing recorded today
// then claim (person, day) and send to each of their devices.
```

**Worked example: 5 to 7 pm, Melbourne.**

*New user, a Tuesday.* The prior looks from 17:00 to 18:30. At home and up: 60% at 17:00, 65% at 17:30, 70% at 18:00, 71% at 18:30. Prior 18:30, trust 0, push at the 18:31 tick. Today's system, had they picked 5 pm, sends at 17:01, about 10 points lower. Saturday: 69% at 17:00, 76% at 18:30, so again 18:31.

*Recordings clustering at 18:40.* Their last six weekday first recordings started at 18:32 (yesterday), 18:44, 18:41, 18:58, 18:36 and 18:40. Weights run from 1.81 (yesterday, doubled) to 0.45. The weighted median is 18:40, the target 18:20, trust 1. Push at 18:21, about 20 minutes before they usually speak, at an hour they have shown they are home and free. On Saturday they have one weekend day, so all days pool at half trust: median 18:36, personal 18:16, blend 18:23, push at 18:31.

*Habit outside the window.* Recordings at 20:30 clamp to 18:45, push at 18:51. When five of the last seven first recordings fall outside, offer once and never move it silently: "You usually record around 8:30 pm. Move your reminder to 8 to 10 pm?" (07-lifecycle's habitual-time offer, now computable because the subscription carries the zone).

*Rows from before this change* have an hour and no end: treat them as a one-hour window, so the rule only moves them inside the hour they chose.

## 7. What changes in the code and schema

**Migration `0039_reminder_window.sql`:**

- `push_subscriptions`: `reminder_until smallint` (null = one-hour window), `plan_day date`, `plan_at timestamptz`, `plan_source text`.
- `onboarding`: `reminder_until smallint`, so a new phone restores the window.
- New `push_sends` (`user_id`, `endpoint`, `local_day`, `sent_at`, `planned_at`, `source`, `window_from`, `window_to`, `usual_min`), RLS on with no policies like 0008. Unique on (`user_id`, `local_day`): the per-person claim.
- Clock: `cron.schedule('push-tick', '1-59/10 * * * *', ...)`. GitHub backups stay; the claim keeps them harmless.

**Server:**

- `lib/send-time.ts` (new): half-hour at-home-and-up constants from ONS ad hoc 1496, `planSend`, `firstsByDay`, `weightedMedian`, `nextTick`.
- `lib/push.ts`: `PushWindow` gains `reminderUntil`. `shouldSend` becomes "at or past today's plan, before the window closes". `sendTtl` ends at the window's close, so a phone that was off never gets a 5 to 7 pm reminder at 9 pm.
- `app/api/push/cron/route.ts`, `serve`: with no plan for today, read 28 days of the person's recordings (`created_at`, `duration_s`) once and store the plan: one read per person per day. Gate on it, keep the done-today count, claim through `push_sends`, send to each endpoint.
- `app/api/push/route.ts`, `POST`: accept and validate `reminderUntil` (after the start, at most 4 hours, not into quiet hours). `firstRingTomorrow` compares against the window's end and clears the plan.
- `lib/reminder-copy.ts`: `windowWords` ("5 to 7 pm"); `reminderCopy`'s title "Your 5 to 7 pm practice".
- `lib/active.ts`, `app/api/active/route.ts`: each tester's window and today's plan. `lib/push-ticks.test.ts`: replay ten-minute ticks.

**Client:** `Prefs.reminderUntil` (`lib/prefs.ts`). `armInTap` takes `{ from, until }`, and `postSubscription` and the acknowledgement carry `until` (`lib/reminders.ts`). `saveAccountHour` becomes `saveAccountWindow`; `lib/answers-sync.ts` restores both. `askHour` becomes `askWindow` (`lib/reminder-ask.ts`). `TIMES` and `answer` write both values. Cameras: `scripts/look-reminders.mjs`, `scripts/look-settings.mjs`.

## 8. From an hour to a window: the smallest UI change

The app takes only an hour today. Keep every surface and add an end:

- **Introduction.** Line: "It takes 60 seconds. Pick when you're usually home." Rows: "Morning, 7 to 9 am", "Midday, 12 to 2 pm", "Evening, 5 to 7 pm", "Night, 8 to 10 pm", "Off".
- **Settings.** The Time row becomes two `TimeRow`s, "From 5 pm" and "Until 7 pm". Until offers one to four hours later, never into quiet hours. Footer: "One a day between these hours, near when you usually record."
- **Glance.** "Remind me 6 to 8 pm". Saved: "Tomorrow, 6 to 8 pm."

No new screens, no new questions.

## 9. How to measure it

- **Log every send** in `push_sends` with its planned time and source (prior, blend, history, explore, control, legacy).
- **Primary: a recording within 60 minutes** of `sent_at`, from the recordings table, by source. Also report two hours, to compare with Duolingo.
- **Secondary: day-14 retention**, new people with a recording on their 14th local day, plus `01-growth-pm.md`'s days 8 to 14, by signup cohort before and after. At tester scale, a direction only.
- **Guardrails:** subscriptions removed (Off, 404 or 410) per 100 sends. Sends after the window and on practised days stay at zero.
- **Randomise days, not people.** For six weeks, each person-day draws the rule's time or the window start, 50/50 by a hash of person and date, logged as control. Tens of people give hundreds of comparisons a week, the design Bidargaddi et al. used. Keep the rule if its 60-minute rate beats control with a confidence interval clear of zero and removals are no worse.

## 10. Risks and limits

- **The prior is UK adults in March.** After eight weeks, replace it with Ethos's own first-recording times by day type.
- **The feedback loop:** halving prompted recordings and exploring keep the rule from only confirming itself.
- **No late catch-up.** If the clock dies, nothing goes rather than a late push. The ten-minute clock, GitHub backups and `/active` make that rare and visible.
- **iPhone's Scheduled Summary** can hold pushes that are not time-sensitive, and a web app cannot mark them so.
- **Cost:** six times more ticks, but the stored plan keeps each tick to arithmetic.

## Sources

- Australian Bureau of Statistics (2022). How Australians Use Their Time, 2020-21, Tables 13 to 18.
- Australian Bureau of Statistics (2025, tables 2026). How Australians use their time, 2024, Table 14.
- Office for National Statistics (2023). Time use in England and Wales: by weekday and weekend day, March 2023 (ad hoc 1496).
- U.S. Bureau of Labor Statistics (2026). American Time Use Survey, Table A-3B, 2025.
- Mitra, D., Steinmetz, N., Chu, Y. and Cetin, K. (2020). Typical occupancy profiles and behaviors in residential buildings in the United States. Energy and Buildings.
- Yancey, K. P. and Settles, B. (2020). A Sleeping, Recovering Bandit Algorithm for Optimizing Recurring Notifications. KDD 2020. Also the Duolingo blog post and replication data (2020).
- Shuttleworth, J. (Duolingo) (2025). How to Time Reactivation Campaigns for Maximum Impact. Sub Club podcast, RevenueCat.
- Deconstructor of Fun (undated). Duolingo notifications teardown.
- Beri, A. (2026). I decompiled Duolingo. It knew I'd come back. Substack.
- Omolewa, A. (@ayoships) (2026). Instagram reel DeUlQTQxv5O, caption and comments.
- Bidargaddi, N. et al. (2018). To prompt or not to prompt? JMIR mHealth and uHealth 6(11).
- Morrison, L. G. et al. (2017). The effect of timing and frequency of push notifications. PLoS ONE 12(1).
- Pielot, M. et al. (2017). Beyond Interruptibility: Predicting Opportune Moments to Engage Mobile Phone Users. Proc. ACM IMWUT 1(3).
- Lally, P. et al. (2010). How are habits formed. European Journal of Social Psychology 40(6).
- Wood, W., Quinn, J. M. and Kashy, D. A. (2002). Habits in everyday life. Journal of Personality and Social Psychology 83(6).
- Keller, J. et al. (2021). Habit formation following routine-based versus time-based cue planning. British Journal of Health Psychology 26(3).
- Stawarz, K., Cox, A. L. and Blandford, A. (2015). Beyond Self-Tracking and Reminders. CHI 2015.
- MDN browser-compat-data 6.0.0 (2025). WebKit (2023, 2025): Web Push for Web Apps on iOS and iPadOS; Meet Declarative Web Push.
- Apple (2024). What's new in location authorization, WWDC24. Apple Developer Documentation and App Review Guidelines (2026).
- Foursquare (2020). iOS 14 privacy permissions. Hardwick, T. (2020), MacRumors, on Location Sciences data.
- Office of the Australian Information Commissioner (2026). Children's Online Privacy Code, exposure draft and submissions.
- Information Commissioner's Office (2020). Age appropriate design code, standard 10.
