# YAY choreography: sound, haptic and motion on one frame

> Archived into `docs/yay/` when the wave was integrated (14 Dec, DECISIONS #574 to #623). The scratchpad folders it names below were the wave's working files and are not kept; the shipped record is the code, `docs/sound-audition/` (the renders and `report.json`), `docs/sound-src/` and `public/haptics/`. Three of its calls changed in the build, after Timothy's TestFlight read: the ladder is louder (#575, #576), every haptic is stronger (#589) and every step of the introduction is felt (#617).

The choreographer's final plan for the build wave (design wave "yay"), 14 Dec 2026. It is built from the scout reports (moments, Duolingo patterns, library, listening tool, native haptics, kit survey) and the two critiques (feel, honesty and rules), against main at `ea7fd63c`, where the haptic vocabulary (#571) and the Capacitor shell (#570) are now merged. Nothing in the repo or its worktrees was edited, and no production data was read. Each number below is a measurement unless it is marked as a target. Every sound in the final palette was rendered through the kit's real master chain (`lib/sound.ts` `master()`: room, 140 Hz high-pass, the −4 dB shelf, the −3 dBFS limiter, `MASTER_OUT`, the ceiling) in Chromium's Web Audio, then measured with the listening tool.

Folder: `/tmp/claude-0/-home-user-ethos/ac48bec4-7cf9-5e1f-9ede-55af1e9b0655/scratchpad/yay/plan/`
- `tools/final-recipes.ts`: the final palette written as recipes, ready for WP1 to port into `lib/sound-recipes.ts`
- `tools/render-final.mjs`: renders it through the kit's own master. `--tune` sets each recipe gain on its target, and `--probe file.json` renders any cue list
- `tools/gates.py`: the audition gates (solo targets, the phone column, the climb, the gap, the sequence ceiling, air)
- `tools/air.py`: the one sampled layer. Standalone, seed 571, rebuilds `air.wav` byte for byte (sha256 `276e3c0d…`, identical on a second run)
- `audio/final/solo/` (28 renders), `audio/final/seq/` (15 whole glances), `audio/final/lib/` (`air.wav`, `air.mp3`, `ding-ref.wav`, `coin-ref.wav`), `audio/final/probe/` (the phase evidence), plus `gains.json`, `gates.json` and `gates.txt`
- `listen-final/{solo,seq,lib}/`: a PNG per file, the contact sheets and `report.json`. `listen-raw/` holds the 29 library candidates as delivered
- Superseded and kept as evidence of the first draft: `audio/{lib,kit,stack}`, `listen-picks/`, `listen-stacks/`, `tools/process.py`

Gate result on the final set: 0 failures (`audio/final/gates.txt`). Contact sheets: 27 of 28 solos pass the listening tool's window. The one flag is `coin`'s "slow attack": its loud ping is its second, 42 ms in, which is the coin's grammar. All 15 sequences pass.

---

## 0. The calls, in one screen

1. **One instrument, kept in code.** The kit stays a synthesized Web Audio instrument in D major. A recipe keeps the score's tests, costs zero bytes and never misses its first play. The final palette is 23 sounds (section 1), written out in `tools/final-recipes.ts`.
2. **Coins sound only where coins are credited.** The coin voice plays once per coin the ledger writes, when the header's "+N" pops (N pings for +N). The payout's 16 coins and its ka-ching are gone. So are the coins in star 3, round, lesson, boss and the streak tiers. `three` (the coin-free chord resolve, 0.46 s) replaces `payout`.
3. **The glance climbs to its top moment.** Stars sit 3 dB lower and ring shorter, `three` resolves under them, and every big or huge top moment lands at least 1.0 dB over the star cluster. Measured: +1.1 to +2.3 dB on 3-star glances and +3.6 on 2-star ones. `PAYOUT_LEAD_MS` 700 → 450, `STAR_HIT_MS` 60 → 110.
4. **Every hit has a frame.** The star stamps down (scale 1.5 → 1.0 in 110 ms, ease-in) on its ding and its tap. The top moment's line stays hidden until its own land, then stamps. The notch becomes a 10 px sage dot. The huge tier thumps the card and bursts 24 pieces.
5. **Haptics in a budget.** Transients at least 80 ms apart, at most 8 a second and 12 a glance. No swells before a landing, no bodies under the stars, full intensity only on big and huge landings. The huge tier gets a double strike and a low boom, the low end a phone speaker cannot play.
6. **One sampled layer, `air`** (6.9 KB MP3, from `tools/air.py`, original), on the huge tier only. Its pings were moved to E7, B7 and F#8 after a finding in this pass. On D7, F#7, A7 and D8 they shared pitches with the landing's partials, and mastered's loudness swung from −12.7 to −15.0 LUFS-M depending only on its start time. Re-pitched, the spread is 0.2 dB.
7. **The library is not licensed for an app.** Epidemic Sound licenses a download for one video. No file was downloaded or kept. 39 previews were streamed into memory and measured, and nothing in the final palette was modeled on them. Six Higgsfield/Mirelo generations sit in the library folder with no checked licence, and none ships.
8. **Rarity, never invention.** A loss is silent in every channel (the `nearMiss` and starless `scoreSettle` haptics are cut). The boss is "beaten" only against your most recent earlier boss. The streak changes shape at 7, 14, 30, 50, 100, 200 and 365 days. The pact is small, because nothing is earned yet. Paying, spending and the reel get confirmations, never payoffs.
9. **Each channel stands alone, and reduced motion only stills the picture.** Under reduced motion, sounds and haptics keep their own timing.
10. **Claims about the iPhone are hedged until a phone proves them.** The AHAP plugin is a sketch until an Xcode build and TestFlight. Until then the app has `@capacitor/haptics` primitives.

---

## 1. The palette

**The family.** Struck instruments in D major: a warm wooden mallet, a bell, glass, a single-sine `strike` partial for brightness on a phone, a soft pad under the landings, filtered brass only under the big fanfares (three, lesson, boss, the year), and the metal coin only for a credited coin. One shared room carries it all (the kit's generated 1.5 s room, wet 0.12 to 0.30). On the huge tier only, `air` adds three glass pings over a band of high hiss.

- **Key:** D major for every note. Contours rise or land on D. The line note stays B5, the sixth, outside the stars' triad, and it lands on the tonic when star 1 follows.
- **Timbre:** struck, never swelled. Every landing attacks in 5 to 18 ms, so a haptic transient has something to sit on. The one swell is best's reversed bell, which is the beat before its strike. Nothing sits under 150 Hz.
- **Loudness:** momentary max (LUFS-M, 400 ms window), solo, through the master, true peak −1 dBTP or lower. A phone column (two 2nd-order high-passes at 750 Hz) must lose 3.0 dB or less. A whole glance peaks at −12.0 LUFS-M or lower. The stars sit 3 dB under their tier because they always arrive as a cluster, and three hits inside one 400 ms window add about 4 dB.

### The ladder, measured (`audio/final/gates.txt`, `listen-final/solo/report.json`)

| tier | sound | target M | measured M | phone M (loss) | TP dBTP | audible s | recipe gain |
|---|---|---|---|---|---|---|---|
| 0 count | `tick` | −26.0 | −26.0 | −26.3 (0.3) | −5.2 | 0.02 | 2.656 |
| small | `line` | −23.5 | −23.5 | −25.1 (1.6) | −12.1 | 0.42 | 0.350 |
| small | `star-1` | −21.0 | −21.0 | −23.7 (2.7) | −8.1 | 0.42 | 0.483 |
| small | `coin` (one credited) | −21.0 | −21.0 | −21.1 (0.1) | −7.1 | 0.34 | 1.120 |
| small | `close` | −20.0 | −20.0 | −21.2 (1.1) | −8.1 | 0.54 | 0.574 |
| small | `pact` | −18.5 | −18.5 | −20.8 (2.3) | −7.4 | 0.62 | 0.608 |
| medium | `star-2` | −19.5 | −19.5 | −22.4 (3.0) | −5.5 | 0.40 | 0.524 |
| medium | `ding` | −18.5 | −18.5 | −19.2 (0.7) | −8.4 | 0.54 | 0.645 |
| medium | `comeback` (three credited) | −17.0 | −17.0 | −17.1 (0.1) | −7.2 | 0.58 | 1.010 |
| medium | `record` | −16.5 | −16.5 | −17.1 (0.6) | −6.7 | 0.59 | 0.775 |
| medium | `round` | −16.0 | −16.0 | −17.2 (1.1) | −6.1 | 0.66 | 0.784 |
| big | `star-3` | −18.5 | −18.5 | −20.4 (1.8) | −7.0 | 0.54 | 0.542 |
| big | `three` | −16.5 | −16.5 | −19.3 (2.8) | −2.7 | 0.46 | 0.964 |
| big | `streak` | −15.0 | −15.0 | −16.9 (1.9) | −4.5 | 0.84 | 1.082 |
| big | `streak-best` | −14.5 | −14.5 | −15.7 (1.1) | −3.3 | 0.86 | 0.732 |
| big | `best` | −13.5 | −13.5 | −14.2 (0.7) | −4.3 | 1.02 | 0.890 |
| big | `lesson` | −13.5 | −13.5 | −15.5 (2.0) | −1.8 | 0.97 | 1.080 |
| big | `level` | −13.5 | −13.5 | −14.0 (0.4) | −5.4 | 0.94 | 0.890 |
| huge | `streak-milestone` (7, 14, 30) | −13.5 | −13.5 | −14.1 (0.6) | −5.3 | 1.21 | 1.070 |
| huge | `streak-century` (50, 100, 200), with air | −13.0 | −13.0 | −13.4 (0.4) | −4.2 | 1.16 | 1.045 |
| huge | `boss` (beaten), with air | −12.5 | −12.5 | −14.0 (1.5) | −1.8 | 1.24 | 1.133 |
| huge | `mastered` (game mastered, unit done), with air | −12.5 | −12.5 | −12.8 (0.4) | −4.1 | 0.95 | 0.953 |
| huge | `streak-year` (365 and each year), with air | −12.5 | −12.5 | −13.4 (0.9) | −2.5 | 1.14 | 0.986 |

Today's kit for comparison: 14 of 22 renders missed the window, star-1 lost 8.0 dB on a phone (reaching −26.0), the line sat louder than star 1, and a three-star glance peaked at −10.3 with the top moment buried under the stars.

### The glances, measured (`audio/final/seq`, `gates.json`)

Clock: count lands at 900, stars every 120 ms, `STAR_HIT_MS` 110, `three` at stars done (1440), the top at 1440 + 450, the line crossing at 429.

| glance | M max | star cluster | three | top (M) | climb | longest dip > 6 dB under cluster | I | TP |
|---|---|---|---|---|---|---|---|---|
| 1 star, under the line | −21.0 | −21.0 | | | | | −22.0 | −8.1 |
| 1 star, over the line | −21.0 | −21.0 | | | | | −23.1 | −8.0 |
| 1 star + the day's coin (+300) | −18.8 (the ping and star 1's ring share a window) | −21.0 | | | | | −21.0 | −6.4 |
| 2 stars | −17.2 | −17.2 | | | | | −20.7 | −5.6 |
| 2 stars + comeback (3 coins) | −16.7 | −16.7 | | comeback −17.1 | (medium) | | −19.4 | −5.6 |
| 2 stars + best | −13.6 | −17.2 | | best −13.6 | +3.6 | | −18.2 | −4.4 |
| 2 stars + level, late row (1900) | −13.5 | −17.2 | | level −13.5 | +3.7 | | −18.3 | −5.1 |
| 3 stars | −14.3 | −14.6 | −14.3 | | +0.3 (three is last) | | −17.8 | −1.9 |
| 3 stars + round | −14.3 | −14.6 | −14.3 | round −15.8 | (medium: three outranks it) | 100 ms | −17.7 | −1.9 |
| 3 stars + best | −13.4 | −14.6 | −14.3 | best −13.4 | +1.2 | 200 ms | −17.0 | −1.9 |
| 3 stars + lesson | −13.2 | −14.6 | −14.3 | lesson −13.2 | +1.4 | 200 ms | −17.2 | −1.9 |
| 3 stars + level | −13.5 | −14.6 | −14.3 | level −13.5 | +1.1 | 100 ms | −17.3 | −1.9 |
| 3 stars + boss beaten | −12.5 | −14.6 | −14.3 | boss −12.5 | +2.1 | 0 | −16.7 | −1.8 |
| 3 stars + mastered | −12.3 | −14.6 | −14.3 | mastered −12.3 | +2.3 | 0 | −16.6 | −1.9 |

### Why this family fits Ethos

The user is 16 to 28, ambitious, and opened the app to speak. Mallet, bell and glass read as a precise instrument rather than an arcade, so a win sounds measured, not hyped. A rising major contour is positive without shouting. Brightness, length and loudness are spent only where the win is rare, so the sound tells the truth about the size of the number. Coins are heard only when coins arrive, so the sound never claims money that was not paid. Silence on a loss is honest: no buzzer, no sad trombone, no near-miss sound for someone who is already nervous. The score lives in code, so the rules that test the numbers also test the sound: every note in D major, the ladder climbs, nothing plays on a starless take, and the coin voice is used only where a coin row is written.

### The recipes (port from `tools/final-recipes.ts`; `SOUND_HITS[...].land` in brackets)

- `strike` voice (new): one sine. It is the marimba's bright strike partial, the energy a phone speaker can play.
- `star-1` [0]: mallet D5, bell A5, strike D7 (peak 0.33 against the mallet's 0.5, decay 0.35 s). Phone loss 8.0 → 2.7 dB.
- `star-2` [0]: bell F#5 (decay 0.6), mallet D5, strike F#7 (0.29, 0.3 s). Loss 4.4 → 3.0.
- `star-3` [0]: glass A5 (decay 0.8), bell D6 (0.6), then two glass pings at −10 dB, A6 at 50 ms and D7 at 90 ms. No coins.
- `line` [0]: glass B5 and bell E6, kept, 2.5 dB under star 1.
- `three` [0]: pad D4 F#4 A4, brass D5 F#5 A5 (decay 0.42), glass D6, glass pings A6 at 60 and D7 at 100, and a short shimmer. 0.46 s audible.
- `round` [0.10]: bell A5, glass D6 at 100 ms, pings at 180 and 220. No coins.
- `record` [0]: glass D6, glass A6 at 30, bell F#6 at 80.
- `best` [0.26]: a reversed glass D6 swelling +18 dB over 245 ms and cut 15 ms before the strike. Strike glass D6 at 260, glass A6 at 290, bell F#6 at 340 (the answer, 80 ms on).
- `lesson` [0.22]: brass A4 pickups at 0 and 110, the brass D major chord with pad and glass D6 at 220, and pings at 320 and 360.
- `level` [0.24]: the arpeggio, kept for level only. Bells D6, F#6, A6 at 80 ms steps, then glass D7 and the pad at 240.
- `boss` [0.24]: low mallet D4 with brass G major at 0, home to brass D major, pad and glass D6 at 240. Pings at 330 (the second strike's) and 370. `air` at 230, −5 dB.
- `mastered` [0.255]: a suspended glass chord D6 G6 A6 at 0. G resolves to F#6 at 160. Glass D7 and the pad land at 255, with a glass A6 at 345 for the second strike. `air` at 245, −6 dB.
- `coin` [0.042]: the kit's coin grammar, A6 then D7 a fourth up, 42 ms on. One per credited coin.
- `comeback` [0.282]: three identical coins at 0, 120 and 240 ms, the header's +3, counted.
- `ding` [0]: glass D6 with its octave at −12 dB. One ding, not a tune. Used for a trait ring rising, a badge landing and a better line said.
- `close` [0.06]: glass B5, then D6 at 60 ms. A ring closing live.
- `pact` [0]: one soft landing, glass D6, mallet D5 and a D major pad. No brass, no pickups.
- `streak` [0.38]: the chime as decided (#139, #226), unchanged.
- `streak-best` [0.38]: the daily figure, landing doubled by glass D6 and A6.
- `streak-milestone` [0.45]: the 7-note run to D7, pad chord, two glass pings and shimmer. No coins.
- `streak-century` [0.45]: the milestone plus `air` at the land.
- `streak-year` [0.45]: the century plus a brass D major chord on the roll.
- `tick`: as today, +9.4 dB.

### Picks per family from the library, with numbers (`listen-raw/contact-sheet.png`, viewed)

29 candidates were measured as delivered, and 8 passed the tool's window.

| family | candidate (raw M · TP · centroid) | verdict | why |
|---|---|---|---|
| sparkle | sparkle-01 (−14.3 · −5.7 · 4780 Hz, attack 298 ms) | **re-cut as `air`** by `tools/air.py`: hit-first, pings E7 B7 F#8, 0.50 s, peak −6 dBFS; 6.9 KB MP3 (96 kbps mono), the onset survives the encoder (attack 5.5 ms WAV, 5.7 ms MP3) | the right brightness (centroid 4314 Hz; 20% of its energy 5 to 10 kHz, 5% above 10 kHz), but sparkle-01's attack came after the hit. Its D-pentatonic pings would also sum at an arbitrary phase with the landings |
| success | success-02 (−12.3 · −3.0 · 1514 Hz, attack 3.9 ms) | **ported** as the `ding` recipe; level-matched reference `ding-ref` at −18.5 | one glass D6 and its octave: "a ding that does not read as a tune". It replaces success-01's two-note A5 → D6, which shared round's opening and the role of a correct-answer chime |
| coin | coin-01 (−16.5 · −4.0 · 2908 Hz) | **reference only** (`coin-ref` at −21.0); the kit's own coin voice plays the credited coins | the kit's coin is already tested and in key; coin-01 confirms the shape (two pings, the second louder) |
| success | success-01, success-03 | not used | A5 → D6 is round's figure; the F#5-A5-D6 roll is the streak's |
| level-up | levelup-01, levelup-02 (−12.3, 1.30 s) | not used | the arpeggio stays `level`'s alone; `mastered` gets its own suspended motif |
| fanfare | fanfare-01 (−16.0) | not used | its A5 pickups into a D major chord are the lesson's "ta-ta-daaa"; the pact is now small |
| star | star-01..06 | not used | an octave above the kit's triad; star-03 and star-06 are 2.6 dB hot; the kit's stars, brightened, pass the phone gate |
| streak | streak-01 | not used | a swell into a dyad with no climb; the kit's chime climbs to the roll, and the count's timing is pinned to it |
| tick | tick-02 | reference only | the kit's tick is already tonal and climbing; it was 17 dB too quiet |
| tap, toggle, whoosh, error | all | not used | taps stay silent by rule (#306, the mic rule); an error never gets a sound |
| **do not ship, licence unverified** | sparkle-02, streak-02, toggle-03, whoosh-02 (raw), fanfare-02, streak-03 (rejected) | never | Higgsfield/Mirelo AI generations; the catalog says "licence not stated, ToS not checked" |

**The library, plainly.** The Higgsfield sound library is Epidemic Sound, and its download licence covers one track in one video. An app plays a sound in every session indefinitely, so it is not covered. No file was downloaded. 39 previews were streamed into memory through ffmpeg and measured, and no file was kept. Nothing in the final palette was modeled on, measured against or tuned to one of them. The IDs stay only as a route if Timothy ever buys a licence that covers apps. When WP2 commits the catalog to `docs/sound-src/catalog.csv`, the Epidemic rows keep only ID, title and why, plus "needs an app licence before any use; never imitate or re-measure". Automated preview fetching is not to be repeated without checking Epidemic's and Higgsfield's terms. No Duolingo audio, art or animation was fetched, described or used anywhere.

**The phase finding.** A sample layer and an oscillator note on the same pitch sum at a phase that changes with the cue's absolute start time in Chromium. Measured on mastered with the first `air` (pings D7 F#7 A7 D8, all of them partials of the landing's glass): −13.0, −14.1, −13.4, −13.2, −12.7, −15.0, −13.0, −14.7 LUFS-M at starts of 0, 3, 7, 11, 500, 1000, 1500 and 1890 ms. Without air: −14.2 to −14.5. With pings re-pitched to E7, B7 and F#8: −13.8 to −14.0 (`audio/final/probe/`). So a layer's pitches must stay at least 25 cents from every partial of every note sounding within 50 ms of it (WP1 test), and the audition checks each layered sound at 8 start offsets (spread 0.3 dB or less).

**The air gate, as built.** On every huge landing, the 5 to 12 kHz band over its first 300 ms is at least −17 dB against the full band. Where the moment alone sits under −17 dB, the layer adds at least +3 dB. Measured: boss −25.1 → −16.2 (+9.2 dB), century −18.0 → −13.8 (+5.0), year −20.0 → −15.7 (+4.7), mastered −13.5 → −12.5 (+1.6; already bright, so exempt from the "adds" half). For contrast, the big tier sits at lesson −25.4 and best −21.0.

---

## 2. The moment table

Every row from the inventory, in its order. Times are ms from the moment's first frame. "Sound" gives the id and its measured M (phone M); full numbers are in section 1. "Haptic" names the moment in `lib/haptics.ts` and its Android pattern; the native transients are in 2D. **iPhone Safari gets no haptic on any win**: it has no haptic API, and the TapTick fires only under a person's own tap. File:line references are the inventory's (main at 7917a81); builders re-find them by name.

### A. Wins

| # | Moment | Size | Trigger | Sound | Haptic · Android | Motion beat (component · ms) | Escalation |
|---|---|---|---|---|---|---|---|
| 1 | Stars 1, 2, 3 | small, medium, big | any scored take with 1+ stars | `star-1` −21.0 (−23.7), `star-2` −19.5 (−22.4), `star-3` −18.5 (−20.4), each at its star + 110 | `starLand` steps 0/1/2 · [15] / [25] / [40] | `StarGoals`: star k stamps from 900 + 120k (scale 1.5 → 1.0 and opacity 0 → 1 in 110 ms, ease-in `cubic-bezier(0.55,0,0.85,0.35)`, then 1.0 → 0.94 → 1.0 over 150 ms). Ding, tap and the goal turning sage all on the impact frame: 1010, 1130, 1250 | the triad climbs D5, F#5, A5; mallet, bell, glass; +1.5 then +1.0 dB; native 0.40, 0.55, 0.70; star 3 adds an answer tap. A take plays only the stars it earned |
| 2 | Three stars | big | 3 stars | `three` −16.5 (−19.3), 0.46 s, at stars done (1440) | `threeStars` (was `coinsPaid`) · [20] | Demos's celebrate pose and the 12-piece burst on the chord's frame (1440) | the resolve of the cluster; when nothing follows, the glance's last word, +0.3 dB over the cluster |
| 3 | Score settling | small | every take with an Ethos number | none: the count is silent (#537) | none (`scoreSettle` cut) | EthosScore counts 0 → N over 900; the Delta fades in at 900 | n/a |
| 4 | The turn | medium | score over your line, from the 2nd scored take | `line` −23.5 (−25.1) at `crossAt` | `lineCross` · [10] | **new**: a 10 px sage dot at the notch pops 0 → 1.3 → 1 over 180 ms at `crossAt`; Demos hops at 900 | once a take, only above the line; 2.5 dB under star 1 in both columns |
| 5 | New best Ethos | big | score above every earlier score | `best` −13.5 (−14.2) in the top slot; its strike is the land (+260) | `newBest` · [0,266,45,35,15] | "Best yet, past your 690" is hidden until the land, then stamps (scale 1.25 → 1.0 reaching 1.0 on the strike, 100 ms ease-in, 3% settle). With fewer than 3 stars, celebrate and burst move to the strike | outranks record and round; never on recording one |
| 6 | Trait record | medium | a trait's record broken | `record` −16.5 (−17.1), hit at 0 | `recordSet` (new) · [0,6,30,50,10] | earned line stamps at the top slot +0; no celebrate pose | below `best`: no swell, no burst |
| 7 | Trait level up | big | the stored take lifts a trait's level | `level` −13.5 (−14.0); it takes the top slot, or plays at once when the stored row lands late | `levelUp` · [0,6,10,70,12,68,15,65,45] | LevelUpWords: dots pop (0 → 1.2 → 1, 160 ms) on the bells at +0, +80, +160; the line stamps on the D7 at +240 | outranks lesson and best; the only arpeggio in the kit |
| 8 | Account level up | medium | XP crosses a level; shown when You next opens; owed once (`ethos.level.heard`, **seeded silently when empty**) | `level`, started at 60 so its D7 (+240) lands on the count's landing at 300 | `levelUp` | You: "Level N" counts up over 300 ms, the numeral stamps at 300, the bar fills | only a level that rose after this phone was seeded |
| 9 | XP today climbing | small | You opened with more XP today than this phone last heard | `tick` −26.0, climbing A6 → F#7, at least 75 ms apart (4 over the 300 ms count), the last on the landing | none (a count's steps stay silent in the hand) | You: the 300 ms count-up | ticks only over a real rise |
| 10 | Lesson done | big | a lesson's last practice | `lesson` −13.5 (−15.5) in the top slot | `lessonDone` · [0,14,12,98,15,87,45] | **new**: SegmentBar's last segment fills over 220 ms from the slot and flashes sage at +220; "Lesson done: 4, 4, 3 fillers" stamps at +220; celebrate and burst at +220 when stars < 3 | outranks best |
| 11 | Lesson practice 1 or 2 of 3 | small | not the lesson's last | stars only | stars only | **new**: SegmentBar segment k fills (200 ms) at stars done, silently | progress, not a win |
| 12 | Unit complete | huge (to build) | the take finishes a unit's last lesson (`lib/path.ts` knows the unit) | `mastered` −12.5 (−12.8) with `air` | `mastered` (new) · [0,6,15,145,20,75,50,40,50] | "Unit done" stamps at +255; the card thumps 4 px over 160 ms; a 24-piece burst | outranks lesson; the huge tier's motif, `air`, double strike and boom |
| 13 | Weekly boss | huge when beaten; otherwise stars only | **beaten** = this boss's Ethos > your most recent earlier boss's (whenever it was); "first" only when no earlier boss exists and the take has 1+ star | `boss` −12.5 (−14.0) with `air` on the home chord | `bossBeaten` (new; today `levelUp`) · [0,6,15,225,50,40,50] | the Delta names its comparison ("▲ 34 on your last boss", under COPY-RULES), hidden until the land (+240), then stamps; card thump; 24-piece burst | top of `topMoment`. A boss that did not beat the last one plays its stars only, and its Delta says so |
| 14 | Hostile: claim held | medium-big | "Held the claim" at 70+ | `round` −16.0 at 250, laid on the audio clock (today a timer) | `roundWon` · [0,6,10,90,30] | row 1 lands at 250; **new**: its check stamps (0.6 → 1, 200 ms) reaching 1.0 at 350, on the DING | the same size as a round won |
| 15 | Game round won | medium | `reveal.win` | `round` in the top slot | `roundWon` from the glance's top slot **only**; delete `haptic("roundWon")` at the card's reveal (app/rep/page.tsx:3646) | the card's verdict chip pulses at the land (+100) | below best, record and the boss; under three on a 3-star take, by design |
| 16 | Game level opened / mastered | big / huge | ladder rung opened / 3 days at level 3 with 3 stars | `level` / `mastered` with `air` | `levelUp` / `mastered` | "Level 2 is open" stamps at +240 / "Speed rush mastered" at +255 with thump and burst | mastered is huge; today it plays the same `level` as a rung |
| 17 | Best round yet | medium | the round beats this level's best | `record` −16.5 | `recordSet` | earned line stamps at the slot | below a new best Ethos |
| 18 | Say it better proof | medium | a saved swap's better phrase said in the take | `round` when it leads (`proofLeads`); otherwise the token lands silently | `roundWon` when it leads; otherwise nothing (the bigger moment carries it) | the token scales in at `momentAt`; its check stamps at +100 | follows `topMoment` |
| 19 | A first in week one | medium | from recording 2: first full minute, under 3 slips, a landed pause, no "like" | `round`, once per first per phone | `roundWon` | "First full minute: 1:04" stamps at the land (+100) | below best; each first plays once ever |
| 20 | Comeback day | medium | first recording after a day without one; the header's +3 | `comeback` −17.0: three identical coin pings at 0, 120, 240, in the top slot when nothing bigger owns it; otherwise after the glance's last land + 300 | `comeback` = three `coinsCredited` taps · [0,48,10,110,10,110,10] | "3 coins for coming back" appears with the first ping; the header counts +1, +2, +3 on the pings | below the streak day: never `air`, never a burst (it already earns an extra spin) |
| 21 | Coins credited (+1 a day) | small | the sync credits the day's coin (`coined` > 0) | `coin` −21.0, one ping per coin, queued at the glance's last land + 300 (or when the sync resolves, if later); dropped if the person has left. **Silent on a 0-star glance** (the silence rule wins; the "+1" still shows) | `coinsCredited` (new) · [0,48,10] | the header's "+1" pops (0.8 → 1.1 → 1, 200 ms) on the ping | the count of pings equals the number shown |
| 22 | Streak day | big | the take that made today count; once a day per phone, on the first exit | `streak` −15.0 (−16.9) from `lightAt` (300); the count rolls on its D6 (+380) | `streakDay` (replaces `streakFlame` + `weekFill`) · [0,66,10,80,12,78,15,125,35,165,10] | StreakMoment S4: flame lights at 300; **flat** scale steps on the chime (1.02, 1.04, 1.06; 80 ms each), no glow (#480); roll at 680; settle click at 880 with the line | base of the streak ladder |
| 23 | Milestone 7 / 14 / 30 | huge | the count lands on 7, 14 or 30 | `streak-milestone` −13.5 (−14.1); roll on D7 (+450) | `streakMilestone` (new) · [0,66,10,120,12,118,15,115,50,30,50,70,10] | roll at 750; a 12-piece burst around the flame at 750 (checked on the look loop against #480's hierarchy note); its own line at 950 | a 7-note run to D7 with a chord: a new shape, not just louder |
| 23b | Streak 50 / 100 / 200 | huge | the count lands on 50, 100 or 200 | `streak-century` −13.0 (−13.4), `air` at the roll | `streakCentury` (new) · as 23 with the second pulse 80 ms | roll at 750; a 24-piece burst; the flame grows to 1.12 and holds; line at 950 | adds `air` and a longer boom. Milestones stop at 30 today |
| 23c | Streak 365, and each year | huge | the count lands on 365, 730, … | `streak-year` −12.5 (−13.4): the century plus brass on the roll | `streakYear` (new) · as 23 with the second pulse 100 ms | roll at 750; two bursts (750 and 990); the flame holds at 1.12; line at 950 | top of the ladder |
| 24 | Streak kept by repair | big | two recordings of 20+ words the day after a miss | as #22 (tier by count) | as #22 | the mic mark on the kept day lands with the day's fill at 680 | as #22 (#480 supersedes #140's "none on a rescued streak": today was spoken) |
| 25 | Streak carried by a freeze | medium | a freeze covered a gap | as #22 | as #22 | the snowflake day draws with the week, silent | as #22 |
| 26 | Streak freeze earned | medium (missing) | the take raised the balance: `freezeBalance(longestAfter, spent, purchased) > freezeBalance(longestBefore, spent, purchased)` (lib/streak.ts:333); a full cap earns nothing | none of its own (the screen has one sound) | `freezeEarned` (new) · [10,80,10] | **new**: a snowflake chip with its count lands under the week at `lineAt` + 200 (0.6 → 1, spring, 300 ms) | only when the balance really rose |
| 27 | Best streak passed | medium (missing) | `longestEarlierRun` = the longest run that ended before this run began. Fires only if `longestEarlierRun > 0`, `before == longestEarlierRun`, `today == longestEarlierRun + 1`, and it is not a milestone day | `streak-best` −14.5 (−15.7), replacing the daily sound that day | `streakBest` (new) · as #22 with the roll [40] | its line names the number at `lineAt` ("Longest run yet, past your 12", under COPY-RULES) | once per record, never on the following days, never on a first run |
| 28 | Earned spin | small | 3 stars or a comeback this week | none at earning; the reel stays silent (#306) | the reel: `spin` only as the tap's TapTick, no `reelTick`, `reelLand` one selection tick at rank 0 | the boss wheel's counter text | none |
| 29 | The pact | **small** | end of onboarding: each shake, then the promise | shakes: the rising blips (unchanged); the promise: `pact` −18.5 (−20.8), through `playSound` and the master, on the frame "You promised" appears | `pactShake` steps (unchanged); `pactKept`: one landing tap, no bloom · [25] | "You promised" springs in (0.82 → 1) with the sound | a promise, nothing earned: below every earned big sound (gate) |
| 30 | First recording ever | big | recording count was 0 | stars as earned; streak day 1 on exit | as #1 and #22 | the "Day 0" line; Demos takes the room | nothing extra: firsts start at recording 2 (#538) |
| 31 | Since day one | medium | 3 days spoken, free account, once | none | none | unchanged | a sale gets no fanfare (B) |
| 32 | Save wall | small | signed out, after recording one or a 3-day streak | none | none | unchanged | an ask, not a win (B) |
| 33 | Reminder armed | small | Remind me saved | none | `saved` → light impact, rank 0 · [10]; TapTick on the tap | the check lands; the sheet holds 1.5 s | a confirmation, never heavier than star 1 |
| 34 | Badges | medium (missing) | a badge earned since this phone was seeded (`ethos.badges.seen`, **seeded silently when empty**) | `ding` −18.5, for the first new badge of a visit | `ding` (new) · [25] | You's shelf: the badge scales in (0.6 → 1, spring) on the ding | one badge a visit gets the moment |
| 35 | Trait reading rises | medium | a trait page opened after its reading rose from a real earlier one (`ethos.trait.heard` per trait, **seeded silently**) | `ding` at 650, on the ring's lift | `ding` (replaces `scoreSettle`) | the ring travels 0 → 650 and lifts at 650 (`ring-close`, 520 ms) | once per rise; silent on a drop or a first reading |
| 36 | Ring closing (Today, You) | small | a ring goes from open to full on screen | `close` −20.0; its land (+60) on the lift | `ringClose` · [0,66,15] | Ring lifts where the caller asks | only a live open-to-full |
| 37 | Today's line closed | small | the day's line met | none | none | passive check | silent (B) |
| 38 | Premium: first step | paid | back from Checkout | none | **none**: a landing after a payment and a page load, nobody touched it | the Paw hops onto month 1 | paid, not earned |
| 39 | Premium: price drops | paid | loyalty month | none | **none** on the landing; `hop` / `detent` only under the person's own drag or tap on the stair | the Paw lands; the digits roll | as #38 |
| 40 | Shop buy (earned coins) | small | the server confirms the spend | none | `purchaseDone` → light impact, rank 0 · [10] (the guard drops equip's `toggle`) | the button remounts with `arrive`; the note | spending gets a confirmation, never a payoff |
| 41 | Say it better test: a line said | medium | Whisper hears the better phrase | `ding` per line said; this flow's Record tap calls `unlockSound()` | `ding` · [25]; TapTick on Record | the phrase lands in sage; its check stamps on the ding; the segment turns sage | Demos's end celebration stays silent |
| 42 | Account created / linked | small | auth confirmed | none | none: a page load after a redirect | "You're in" | silent (B) |

### B. Silent by design, in every channel

| Moment | Sound | Haptic | Why |
|---|---|---|---|
| 0-star / "Not scored" take, including its credited "+1" | none | none (`scoreSettle` cut) | nothing was won (#140, #505); a felt landing on a loss is the same signal as a sound |
| A take under your line | none | none | Demos dips calmly; the number says it |
| Close finish, 1 to 3 under | none | none (`nearMiss` cut) | #49 allowed a near miss to be *shown*; a pulse on a loss is the reinforcement the kit refused in sound |
| A streak broken, a freeze spent, freezes at 0 | none | none | no loss beat, no "you lost N days" line; `streakMoment` never returns a loss tier and no streak path calls `warning` or `error` |
| Run it back, ride the win | none | none | links, not wins |
| Hostile claim not held | none | none | rows land as a model's read (F8) |
| A boss that did not beat your last one | stars only | stars only | not beaten |
| Since day one, save wall, account created, today's line closed | none | none | a sale, an ask, a redirect, a passive check |
| Record start and stop, the countdown, Hostile's cut-in | none (mic rule) | unchanged (`recordStart` on the press, `recordStop`, `countdownTick`, `cutIn`) | the mic is about to open or is open |
| The reel | none (#306) | `spin` as TapTick only; no per-cell ticks; one selection tick at the stop | it picks a topic; it must not feel like a slot machine in the ear or the hand |
| Shop buy, premium | none | light confirmations only (rows 33, 38 to 40) | money and spending never earn a fanfare |

### C. Small confirmations (taps)

Keep main's table in `lib/haptics.ts`, with these changes:
- `saved` and `purchaseDone` become a light impact at rank 0 ([10]), never heavier than star 1.
- `hop` plays only under the person's own drag or tap on the stair (`fromTap`).
- Drop `reelTick` from the vocabulary. `reelLand` becomes one selection tick at rank 0. `spin` plays only as the spin tap's TapTick.
- Turning Haptics on in Settings demos itself: `toggle`, then star 2's tap at +300.
- WordSheet's Save gets `saved` and a `TapTick moment="primary"`.
- The Settings notes are rewritten in the same commit as the code ("True or gone"). The Safari Haptics note becomes something like "A tick when you tap.", the app note covers wins, and the Sound note ("For stars, lessons and your streak.") covers the wider set, all under COPY-RULES.

### D. The haptic score (WP3 and WP4 build to this)

Native: transients as `ms: intensity/sharpness`, from the sound's start, each on that sound's hit (+6 ms for a 6 ms attack). "Old app": `@capacitor/haptics` primitives for a binary without the plugin, at least 80 ms apart and at most 6 calls. Android: Vibration API, on/off ms; a leading `0, n` is a silent lead-in; pulse starts are at least 50 ms apart and every pulse is at least 10 ms. Safari: none on every row.

| moment | sound | native transients | continuous | Android | old app | rank |
|---|---|---|---|---|---|---|
| `lineCross` | line | 7: 0.25/0.50 | none | [10] | selection 7 | 1 |
| `starLand` 0 | star-1 | 6: 0.40/0.40 | none | [15] | light 6 | 1 |
| `starLand` 1 | star-2 | 5: 0.55/0.55 | none | [25] | medium 5 | 1 |
| `starLand` 2 | star-3 | 10: 0.70/0.70; 96: 0.35/0.70 | none | [40] | heavy 10 | 1 |
| `threeStars` | three | 14: 0.60/0.45 | none | [20] | medium 14 | 1 |
| `coinsCredited` (one) | coin | 48: 0.35/0.80 | none | [0,48,10] | light 48 | 1 |
| `comeback` (three) | comeback | 48, 168, 288: 0.35/0.80 each | none | [0,48,10,110,10,110,10] | light ×3 | 2 |
| `ding` | ding | 7: 0.55/0.55 | none | [25] | medium 7 | 1 |
| `ringClose` | close | 66: 0.40/0.60 | none | [0,66,15] | light 66 | 1 |
| `freezeEarned` | (none) | 0, 90: 0.35/0.60 | none | [10,80,10] | light 0, light 90 | 1 |
| `pactKept` | pact | 7: 0.55/0.40 | none | [25] | medium 7 | 2 |
| `roundWon` | round | 6: 0.35/0.50; 106: 0.75/0.70 | none | [0,6,10,90,30] | light 6, success 106 | 2 |
| `recordSet` | record | 6: 0.75/0.60; 86: 0.35/0.70 | none | [0,6,30,50,10] | medium 6, light 86 | 2 |
| `newBest` | best | 266: 1.0/0.80; 346: 0.45/0.60 (nothing during the swell) | 346 to 646 at 0.25/0.30 | [0,266,45,35,15] | success 266, light 346 | 2 |
| `lessonDone` | lesson | 14: 0.45/0.50; 124: 0.50/0.50; 226: 1.0/0.80 | 226 to 526 at 0.30/0.20 | [0,14,12,98,15,87,45] | light 14, light 124, success 226 | 2 |
| `levelUp` | level | 6: 0.35/0.60; 86: 0.45/0.60; 166: 0.55/0.70; 246: 1.0/0.85 | 246 to 546 at 0.25/0.40 | [0,6,10,70,12,68,15,65,45] | light, light, medium, success | 2 |
| `bossBeaten` | boss | 6: 0.40/0.20; 246: 1.0/0.60; 336: 1.0/0.60 | boom 336 to 516 at 0.40/0.10 | [0,6,15,225,50,40,50] | medium 6, heavy 246, success 336 | 2 |
| `mastered` | mastered | 6: 0.40/0.60; 166: 0.50/0.60; 261: 1.0/0.80; 351: 1.0/0.80 | boom 351 to 531 at 0.40/0.10 | [0,6,15,145,20,75,50,40,50] | light, medium, heavy, success | 2 |
| `streakDay` | streak | 66: 0.30/0.50; 156: 0.40/0.50; 246: 0.50/0.60; 386: 0.90/0.70; 586: 0.35/0.95 | none (the swell is deleted) | [0,66,10,80,12,78,15,125,35,165,10] | light, light, medium, heavy, light | 2 |
| `streakBest` | streak-best | as `streakDay`, the roll 0.95/0.80 | 386 to 586 at 0.25/0.30 | as `streakDay`, the roll 40 | as `streakDay`, success at 386 | 2 |
| `streakMilestone` | streak-milestone | 66: 0.30; 196: 0.40; 326: 0.50; 456: 1.0/0.80; 536: 1.0/0.80; 656: 0.35/0.95 | boom 536 to 716 at 0.40/0.10 | [0,66,10,120,12,118,15,115,50,30,50,70,10] | light, light, medium, heavy, success, light | 2 |
| `streakCentury` | streak-century | as milestone | boom 536 to 776 | as milestone, the second pulse 80 then 40 | as milestone | 2 |
| `streakYear` | streak-year | as milestone | boom 536 to 836 | as milestone, the second pulse 100 then 20 | as milestone | 2 |

The budget, which `scripts/check-haptics.mjs` enforces on every pattern and on every glance laid out from `glanceHaptics`:
- Transients at least 80 ms apart, within a moment and across a sequence.
- No continuous event under the stars. At most one continuous event per moment, only after its landing, at most 300 ms at 0.30 or less. The one exception is the huge boom: 180 to 300 ms at 0.40/0.10.
- No swell before a landing.
- At least 200 ms of haptic silence between the previous moment's last transient and a top moment's first one. A moment's own pickups belong to it.
- At most 8 transients in any second, and at most 12 per glance. The worst case, 3 stars plus mastered plus a coin, is 11.
- Full intensity 1.0 only on a big or huge landing. Every felt transient is at 0.25 or more.
- The plugin's own limits (mirrored here): a pattern at most 2.6 s, at most 64 events, and no continuous event over 1.2 s.

---

## 3. Sequences

Glance clock: count 900 (`TURN.ms`), `STAR_STEP_MS` 120, `STAR_MS` 300, `STAR_HIT_MS` **110**, `PAYOUT_LEAD_MS` **450**, no round card (a round card shifts every row by `leadMs`). A native time is its AHAP's transient: the sound's start, plus the hit, plus `NATIVE_HAPTIC_OFFSET_MS` (calibrated on the phone, default −5). Haptics are timed from the glance's own clock (`performance.now()` of its first frame), never from the sound's schedule, which `lib/sound.ts` pulls early by the output latency (up to 150 ms on Bluetooth). **Demos's line now waits for the top moment.** It comes 240 ms after the last land, or 200 ms after the last coin ping. Otherwise his talk blips (today at stars done + 400) would land on the top moment's swell.

### S1. Glance: 3 stars, a new best, over your line (line 600, score 700). Measured: M −13.4, cluster −14.6, climb +1.2, I −17.0, TP −1.9

| ms | Visual | Sound | Haptic (native · Android) |
|---|---|---|---|
| 0 | glance slides in (`arrive-x`); the count starts; the hairline fills 0 to 1000 | none | none |
| 429 | the count passes the notch: the **sage dot pops** (0 → 1.3 → 1, 180 ms) | `line` B5, −23.5 | 436: 0.25 · [10] |
| 900 | the count lands; the Delta "▲ 100 over your line" fades in (200); Demos squashes and hops 14 px (600); star 1 starts its stamp | none (the landing's sound is star 1) | none |
| 1010 | **star 1 hits** (scale 1.0), goal sage; settles to 1160 | `star-1` D5 + strike, −21.0 | 1016: 0.40 · [15] |
| 1130 | **star 2 hits** | `star-2` F#5, −19.5 | 1135: 0.55 · [25] |
| 1250 | **star 3 hits** | `star-3` A5, pings 1300 and 1340, −18.5 | 1260: 0.70; 1346: 0.35 · [40] |
| 1440 | stars done: Demos's celebrate pose; the 12-piece burst (600) | `three`, chord and pings, 0.46 s, −16.5 | 1454: 0.60/0.45 · [20] |
| 1890 | (the beat: nothing new on screen) | `best`: the reversed bell swells 1890 → 2135 | none during the swell |
| 2150 | **"Best yet, past your 690" stamps**, reaching 1.0 on the strike | strike glass D6 at 2150; A6 at 2180; answer bell F#6 at 2230 | 2156: 1.0/0.8; 2236: 0.45; glow 2236 to 2536 · [0,266,45,35,15] from 1890 |
| 2450 | if it is today's first take: the header's "+1" pops | `coin`, −21.0 | 2492: 0.35 · [0,48,10] from 2450 |
| 2690 | Demos's line arrives word by word (2390 without the coin) | talk blips | none |

### S2. Glance: 2 stars and a trait level up whose row lands late. Measured with the row at 1900: M −13.5, climb +3.7

- 1010 and 1130: stars 1 and 2 as in S1. Stars done at 1320: Demos nods (no celebrate: no best and not 3 stars, D52).
- The stored row lands. Let T = max(1320, the row's arrival); the `level` cue takes the waiting top slot or plays at once (`CueRunner`).
- T: the level line starts to enter; dot 1 pops on the D6 bell; native T+6 (0.35).
- T+80 and T+160: dots 2 and 3 pop on F#6 and A6; T+86 (0.45), T+166 (0.55). A line with fewer traits pops fewer dots; the bells still play.
- T+240: the line reaches 1.0 on the D7 glass; T+246 (1.0/0.85), glow to T+546. Android [0,6,10,70,12,68,15,65,45] from T.
- T+480: Demos's line.

### S3. Glance: 1 star, under your line (the common quiet case). Measured: M −21.0 (phone −23.7)

- 0 to 900: the count, in silence. 900: Demos dips calmly; "▼ 12 under your line" fades in.
- 900 to 1010: star 1 stamps; 1010 `star-1`, 1016 tap 0.40 · [15]. Nothing else: no near miss, no settle.
- On the day's first take, the header's "+1" pops at 1310 with one `coin` (1352 tap 0.35). Measured with the coin: M −18.8, I −21.0. The ping and star 1's ring share a 400 ms window, and a once-a-day credit may be the louder event of a one-star glance; it stays under two stars (−17.2).
- This is most takes, so it is the lightest thing in the kit (design for the hundredth time).

### S4. Streak moment, daily (`momentTimeline(false)`: lightAt 300, rollAt 680, rollMs about 517, lineAt 880)

| ms | Visual | Sound (`streak` from 300) | Haptic (`streakDay` from 300) |
|---|---|---|---|
| 0 | the screen fades in; grey flame; Continue works from here | none | none |
| 300 | the flame lights (spring, 0.72 → 1) | the ignition hiss swells 380 Hz → 2.6 kHz | none (the swell is deleted) |
| 360 / 450 / 540 | **flat** flame steps 1.02, 1.04, 1.06 (80 ms ease-out each); no glow, shadow or bloom (#480) | chime D5, F#5, A5 | 366: 0.30; 456: 0.40; 546: 0.50 |
| 680 | the count rolls like an odometer (517); today's day fills (354); the flame settles to 1.0 with the roll | D6 landing and the odometer click | 686: 0.90/0.70 · Android pulse 35 |
| 880 | "days running" and Demos's line fade in (200) | the settle click | 886: 0.35/0.95 |
| about 1150 | settled | rings out | done |

Android: [0,66,10,80,12,78,15,125,35,165,10], started at 300. Old app binary: light 366, light 456, medium 546, heavy 686, light 886. No coin here: the day's coin was heard where its number was shown, on the glance's header.

### S5. Streak milestone and the tiers above it (`momentTimeline(true)`: rollAt 750, lineAt 950)

| ms | 7 / 14 / 30 | 50 / 100 / 200 adds | 365 and each year adds |
|---|---|---|---|
| 300 | the flame lights; `streak-milestone` starts | | |
| 360 to 685 | the run's first six notes, D5 → A6, 65 ms apart; flat flame steps on notes 1, 3, 5; taps at 366, 496, 626 (0.30, 0.40, 0.50: every other note, to keep 80 ms between taps) | | |
| 750 | D7 lands; the count rolls; the pad chord; a 12-piece burst around the flame; 756: 1.0 | `air` from 740; a 24-piece burst; the flame grows to 1.12 and holds | brass D major on the roll |
| 830 | glass ping A6; 836: second strike 1.0; boom 836 to 1016 | boom to 1076 | boom to 1136 |
| 950 | its own line (`streakCheer` for 7, 14, 30; new lines for 50, 100, 200 and 365 under the copy guardrails, section 4); settle click 956: 0.35 | | a second burst at 990 |

The roll stays at +450 ms of the sound for every tier from 7 up, so `momentTimeline` and its test need one milestone length. Day 1, 7, 14, 30 and each new tier are fixed, public days, never random.

### S6. Level up (a trait's, a game rung, or You's account level), t0 = the line's arrival or its slot

| ms | Visual | Sound `level` | Haptic `levelUp` |
|---|---|---|---|
| 0 | the level line starts to enter; dot 1 pops | bell D6 | 6: 0.35 |
| 80 | dot 2 pops | bell F#6 | 86: 0.45 |
| 160 | dot 3 pops | bell A6 | 166: 0.55 |
| 240 | the line reaches 1.0; on You, "Level N" lands | glass D7, pad, shimmer | 246: 1.0/0.85; glow to 546 |

### S7. Lesson complete. T = stars done for 1 or 2 stars; with 3 stars, T = stars done + 450, and the burst already played on `three`

| ms from T | Visual | Sound `lesson` | Haptic `lessonDone` |
|---|---|---|---|
| 0 | SegmentBar's last segment starts filling (220) | brass pickup A4 "ta" | 14: 0.45 |
| 110 | | pickup "ta" | 124: 0.50 |
| 220 | the segment completes with a sage flash; "Lesson done: 4, 4, 3 fillers" reaches 1.0; celebrate and burst when stars < 3 | brass D major, glass D6, pad: "daaa" | 226: 1.0/0.80; glow to 526 |
| 320 / 360 | | two glass pings | none (inside 80 ms of each other) |
| 460 | Demos's line arrives | | |

Measured on 3 stars: the lesson lands at −13.2, +1.4 over the cluster. Its chord lands at 2110 ms from the glance's start (2360 before).

### S8. Boss beaten, on a 3-star glance (T = 1890). Measured: M −12.5, climb +2.1, I −16.7, TP −1.8

| ms | Visual | Sound | Haptic |
|---|---|---|---|
| 1010 to 1440 | stars and `three` as in S1 | | |
| 1890 | | `boss`: brass G major over a low D mallet | 1896: 0.40/0.20 |
| 2120 | | `air` starts (10 ms before the land) | |
| 2130 | "▲ 34 on your last boss" reaches 1.0; **the card thumps 4 px over 160 ms; a 24-piece burst** | home chord D major, glass D6 | 2136: 1.0/0.60 |
| 2220 | | glass ping A6 | 2226: 1.0/0.60; boom 2226 to 2406 |
| 2370 | Demos's line | `air` and the chord ring out to about 3100 | |

Android from 1890: [0,6,15,225,50,40,50].

### S9. Hostile Q&A, claim held (rows from 250, 300 ms apart)

- 250: row 1 "Held the claim" lands with its number rolling; `round` starts on the audio clock (bell A5); 256: 0.35.
- 350: **row 1's check stamps** on the DING (glass D6); 356: 0.75. Android from 250: [0,6,10,90,30].
- 430 and 470: two glass pings. 550, 850, 1150: rows 2 to 4 land, silent.

### S10. The pact's promise

- At each shake the oval swells and the blip rises (`pactShake` steps light, medium, heavy).
- When the oval is full, "You promised" springs in (0.82 → 1), and `pact`'s one landing and `pactKept`'s one tap (0.55) come on that frame. No pickups, no lead, no bloom.

### Reduced motion, for all of the above

Every end state draws at once. Sounds keep their order and timing (#505: the switch silences, motion does not). **Haptics follow their sounds exactly** (this supersedes main's collapse to one haptic), so a deaf person with Reduce Motion on, or an app user on silent, still counts the stars in the hand. Under reduced motion `glanceCues` sets the land to 0, so stars sound at 110, 230 and 350 with their taps. Stamps, bursts, thumps and flame steps are dropped or become one 200 ms fade. The Web Animations in StreakMoment and RepResult check `prefersReducedMotion()` in JS, because CSS media rules do not reach WAAPI.

---

## 4. Fatigue rules

**What plays every time.** The stars a take earned. The line crossing, once a take and only above the line. `three` on 3 stars. The take's one top moment. Coins, when credited. The streak day, once a day per phone. A Hostile claim held.

**What plays only on firsts, milestones or real rises.**
- Firsts: once ever per first per phone (#538). The pact: once.
- Milestones on fixed days only: 7, 14, 30, 50, 100, 200, 365 and each year. A milestone outranks a best run on the same day.
- Owed once: the account level (`ethos.level.heard`), badges (`ethos.badges.seen`), a trait's rise (`ethos.trait.heard`, per trait) and XP ticks (`ethos.xp.heard`, today). **An empty key is seeded silently with the current values; only a rise after seeding plays.** That covers the first visit after deploy, cleared storage, a private window, and the iPhone app's first launch, whose WKWebView storage is separate from Safari's. A key is marked heard only once a sound or a native haptic actually played (`claimXpTicks`' rule): a context not yet unlocked, or Chrome's vibrate blocked before a tap, does not consume it. Every read and write is in try/catch. Test: an empty store produces no cue.

**One moment, rarest first.** `topMoment` order: boss beaten > mastered / unit > level > lesson > best > record > round (round won, proof, first, Hostile) > comeback. One top sound and one top haptic per glance; the haptic follows the same pick.

**The haptic guard.**
- `GUARD_MS` stays 60 for taps: never two haptic onsets inside 60 ms. The choreography holds 80 ms between transients by construction, and `check-haptics` asserts it.
- An AHAP moment holds the guard only for its `guardSpanMs` (first to last transient), not its whole length.
- A higher-rank moment that arrives inside a lower-rank pattern plays **on time**, and the plugin stops the lower one (rank cut). Equal ranks layer.
- `streakDay` replaces the flame plus `weekFill` pair, so no stray buzz lands after the roll.

**Quiet for repeat taps.**
- A tap echo (rank 0) plays once per tap, and one control's echoes stay at least 100 ms apart.
- Count ticks at least 75 ms apart, at most `floor(duration / 75)`, the last on the landing, and never on a replay of old XP.
- Variation, so the hundredth star is not a recording: **one transposition per glance**, ±6 cents, shared by every cue in it (including `air`, through `detune` on its buffer source). **Per sound, gain ±0.2 dB** and the upper partials' balance ±8%. Timing never varies. A property test checks that after variation the quietest play of tier n+1 is louder than the loudest play of tier n (the star steps are 1.0 and 1.5 dB, so 0.6 dB of margin remains). The line stays at least 2.1 dB under star 1, and the audition renders the worst corners.

**The switches.**
- **Settings › Sound** (`prefs.sound`): read at every play. It gates every kit sound and the `air` fetch, so Sound off downloads nothing.
- **Settings › Haptics** (`prefs.haptics`): read at every haptic, whether native, Vibration or TapTick. It is the one haptic opt-out.
- Each channel stands alone. With sound off, haptics still play. With both off, the motion and the words carry the moment.

**Reduced motion** stills the picture only. Sound and haptics keep their timing (section 3).

**Silent mode on iPhone: what is known, and what a phone must prove.**
- *Safari:* the kit asks for the "ambient" audio session (`navigator.audioSession`), which mixes with other audio and is muted by the Ring/Silent switch. WebKit's Web Audio without that API has also been muted by the switch. So on silent, an iPhone in Safari gets motion only for a win: there is no haptic API, and the TapTick fires only under taps. While a take plays back through a media element, the session is "playback", which does play through the switch; the kit drops its cues then (next rule).
- *The app (Capacitor):* the shell sets no audio session category, which on iOS defaults to SoloAmbient: muted by the switch, and it **stops the person's music**. WP4 sets `AVAudioSession` to `.ambient` with `.mixWithOthers` at launch. Unproven: that WKWebView's Web Audio follows the app's category, that a take still records afterwards (WebKit should switch to play-and-record for the mic by itself), and whether sound can start without a tap (`mediaTypesRequiringUserActionForPlayback = []`).
- *Haptics on silent:* **untested.** iOS 17 and 18 have a Haptics play setting in Sounds & Haptics (Always Play, Play in Silent Mode, Don't Play in Silent Mode, Never Play) and Accessibility › Touch › Vibration. Whether a Core Haptics pattern follows each is a phone check, not a fact. The plan does not claim the haptic carries a win on silent until it does.

**Volume relative to the person's own recording.**
- The kit never plays over the person's voice. While a take plays back (`lib/audio-session.ts` reports "playback"), waiting cues are dropped, sound and haptic alike, and nothing new starts.
- Both play at the phone's media volume. The kit's loudest glance moment is −12.3 LUFS-M (3 stars plus mastered), so it must not sit above the person's own playback. Gate: render the playback path of a fixture take (never production data) through `sound-listen`. The glance's M max must be at or below the take's playback M max. If it is not, lower `MASTER_OUT`, not any one sound, so the ladder holds.

**The mic.** No kit sound and no haptic between the mic opening and the take ending (F1).
- Record's press, before `getUserMedia`, calls `silenceAll()`: `EthosHaptics.stop()`, `CueRunner` cancel, and the master faded to silence within 30 ms. A route change and `visibilitychange` to hidden do the same.
- `recordStart` fires on the press, before the mic opens, so its motor never lands in the take's first frames.
- Never set `setAllowHapticsAndSystemSoundsDuringRecording(true)` (#571 left it open; decided here: no motor noise in a take). In the app, stop the mic tracks before the glance, and check on the phone that star 1 is felt right after Stop.
- Every sequence is interruptible: Continue, Back and Record cut sound and haptic at once, which keeps the daily loop under five minutes.

**Battery.** A running AudioContext renders silence continuously. Suspend it after about 10 s with nothing scheduled, but **never between Stop's press and the glance's last cue, or while a streak moment is open**, because a resume outside a tap is not guaranteed on iOS. Resume it in the next tap and in `unlockSound()`. Test: a glance after a 20 s analysis still plays. (`saveData` does nothing on an iPhone, because WebKit has no Network Information API. At 6.9 KB, that does not matter.)

**Screen readers.** The earned line and the Delta are announced once, at their land, through a polite live region. Stamps, bursts and the notch dot are `aria-hidden`. Focus never moves.

**Copy guardrails** for every new string (`streakCheer` for 50, 100, 200 and 365, "Unit done", the boss line, "Longest run yet", the Settings notes): Demos's voice, cite the number, understate, at most one "!", no em dash. Never an outcome or identity promise (#561), never hype words (unstoppable, beast, grind, discipline), never the banned words. All of them go into `lib/copy.test.ts`.

---

## 5. The build list

### 5.1 Contracts every package builds to (decided here, so packages run in parallel)

```ts
// lib/sound-recipes.ts (WP1 owns)
export type Voice = /* today's */ | "strike";             // one sine, the strike partial
export type Note = { /* today's */ env?: "reverse" };      // reverse: exponential rise +18 dB over `attack`, then cut in `decay`
export type SampleId = "air";
export type Layer = { sample: SampleId; at: number /* s */; gainDb: number };
export type Recipe = { gain; wet; notes; hiss; layers?: readonly Layer[] };
export type SoundId = "star-1" | "star-2" | "star-3" | "line" | "three" | "round" | "record" | "best" | "lesson"
  | "level" | "boss" | "mastered" | "coin" | "comeback" | "ding" | "close" | "pact" | "streak" | "streak-best"
  | "streak-milestone" | "streak-century" | "streak-year" | "tick";      // "payout" is gone
export const SOUND_HITS: Record<SoundId, { hits: readonly number[]; land: number }>;
// land: star-1/2/3 0, line 0, three 0, round 0.10, record 0, best 0.26, lesson 0.22, level 0.24, boss 0.24,
// mastered 0.255, coin 0.042, comeback 0.282, ding 0, close 0.06, pact 0, streak 0.38, streak-best 0.38,
// streak-milestone 0.45, streak-century 0.45, streak-year 0.45, tick 0
export const STAR_HIT_MS = 110;
export const PAYOUT_LEAD_MS = 450;   // name kept; it is now three's lead
export type GlanceWin = { /* today's */ record?: boolean; mastered?: boolean; unit?: boolean; comeback?: boolean;
  boss?: boolean /* now means beaten */ };
export function coinCues(n: number, atMs: number): Cue[];          // n pings 120 ms apart ("coin", or "comeback" for 3)
export function streakTier(to: number, o: { best: boolean }): "daily" | "best" | "milestone" | "century" | "year";
export type Variation = { cents: number /* per glance, ±6 */; db: (id: SoundId) => number /* ±0.2 */; bright: number /* ±0.08 */ };

// lib/sound-samples.ts (WP2 owns)
export const SAMPLES: Record<SampleId, { url: string; gainDb: number; licence: string }>;
// air: { url: "/sound/air.<hash8>.mp3", gainDb: 0,
//        licence: "original to Ethos; docs/sound-src/air.py run whole (seed 571); no samples, no reference audio" }
// lib/sound.ts (WP2 owns): playNote honours env "reverse"; layers play through the recipe's bus, wet 0;
// export function silenceAll(): void; the per-glance Variation is applied at play time.

// lib/haptics.ts (WP3 owns)
type MomentDef = { /* today's */ ahap?: { file: string; guardSpanMs: number } };
// new: threeStars (renames coinsPaid), coinsCredited, recordSet, ding, freezeEarned, bossBeaten, mastered,
//   streakDay, streakBest, streakMilestone, streakCentury, streakYear.
// re-timed: lineCross, starLand, roundWon, newBest, lessonDone, levelUp, comeback, ringClose, pactKept.
// lighter: saved, purchaseDone (light, rank 0); reelLand (selection, rank 0). Removed: reelTick, nearMiss, scoreSettle,
//   streakFlame, weekFill (once no call site is left).
export function warmHaptics(): void;     // start CHHapticEngine; WP5 calls it on Stop's press
export function stopHaptics(): void;     // EthosHaptics.stop(); called by silenceAll
export function preloadHaptics(names: readonly Moment[]): void;
```

### 5.2 Work packages (no two packages touch the same file)

**WP1, the score.** Files: `lib/sound-recipes.ts`, `lib/sound-recipes.test.ts`, `scripts/sound-audition.mjs`, `scripts/sound-listen.mjs` (copied from `listen/sound-listen.mjs`), `app/workbench/sound/page.tsx`, `docs/sound-audition/*` (re-rendered).
- Port the 23 recipes and gains from `plan/tools/final-recipes.ts` and `plan/audio/final/gains.json`. Add the `strike` voice, `G6` and `F#7` to `PITCH`, the `env` field and `layers`.
- Delete `payout`, and remove `coins()` from every recipe but `coin` and `comeback`. Add `SOUND_HITS`, `coinCues`, `streakTier` and the new `topMoment` order. `glanceCues` uses `STAR_HIT_MS` 110, `PAYOUT_LEAD_MS` 450 and `three`.
- The audition renders through the real master (the `render-final.mjs` pattern, with layers decoded in the OfflineAudioContext). It adds `line`, every new sound, the 15 glances, the phone column, the 8-offset phase check for layered sounds, and the worst variation corners. It gates with section 5.5.
- The workbench lists every sound, with an "air on / off" switch.
- The audition's layered and `best` renders need WP2's player, so they gate after WP2 merges; the rest gates at once.

**WP2, the player and the sample route.** Files: `lib/sound.ts`, `lib/sound.test.ts`, `lib/sound-samples.ts` (new), `lib/use-sound-cues.ts`, `lib/audio-session.ts`, `public/sound/air.<hash8>.mp3` (from `plan/audio/final/lib/air.mp3`), `docs/sound-src/` (`air.py`, `air.wav`, `LICENCE.md`, `catalog.csv` with the do-not-ship and Epidemic notes), `public/sw.js`, `scripts/look-glance.mjs`, `components/SoundUnlock.tsx` (new), `app/layout.tsx`.
- `playNote` honours `env: "reverse"`. Layers play through the recipe's bus with no room send. A layer whose buffer is not ready is skipped, never waited for.
- Fetch `air` after the first unlock, with Sound on. Decode in `unlockSound()` and keep it in a module-level Map. Trim the onset at decode (the first sample over −60 dBFS, minus 2 ms).
- Apply the per-glance `Variation`. Drop cues during playback. Add `silenceAll()`, and suspend after 10 s idle except while a glance or streak moment is pending.
- `sw.js`: add `mp3` to `isAsset` (cache-first), not to `SHELL`.
- `SoundUnlock`: the app-wide first-tap unlock (the /welcome capture pattern), mounted only with Sound on. It fixes You opened cold and the Say it better test.
- `look-glance.mjs`: hook `AudioBufferSourceNode.prototype.start` as well as oscillators (skip the one-sample primer), and add `LOOK_HAPTIC=1`, which logs every haptic against the frames.

**WP3, the haptic vocabulary.** Files: `lib/haptics.ts`, `lib/haptics.test.ts`, `lib/haptic-cues.ts`, `lib/haptic-cues.test.ts`, `lib/use-haptic-cues.ts`, `lib/native-haptics.ts` (new, from `native/plugin/native-ahap.ts`), `docs/haptics.md`, `scripts/check-haptics.mjs`.
- Build the moments in 2D: renderings, ranks and `ahap` names. Route native as: the plugin when available and its contract matches, else the "old app" primitives, else nothing. Android plays the patterns in 2D.
- The guard counts `guardSpanMs`, the rank cut is on time, and equal ranks layer. `HapticRunner` sends native moments ahead with `delayMs` on the engine's clock, aimed at the glance's `performance.now()` clock plus `atMs` (150 ms lookahead).
- `glanceHaptics`: no `nearMiss` or `scoreSettle`; reduced motion follows the sounds; the comeback and coin taps come from `coinCues`.
- Add `warmHaptics`, `stopHaptics` and `preloadHaptics`. Drop haptics during playback (read `lib/audio-session.ts`; no edit). `check-haptics` enforces the budget in 2D.

**WP4, the native plugin** (the cap shell is merged, so this starts now). Files: `native/ios/App/App/CapacitorView.swift` (append `EthosHapticsPlugin`, register it in `capacitorDidLoad()`, set `AVAudioSession` `.ambient` + `.mixWithOthers` at launch, and never allow haptics during recording), `native/www/haptics/*.ahap` + `manifest.json`, `public/haptics/*.ahap` + `manifest.json` (the same files), `scripts/haptics/` (`onsets.mts`, `make_ahap.py` and `validate_ahap.py` from `native/tools`, now reading the recipes from `lib/sound-recipes.ts`), and the XCTest from `native/plugin/` (run on a Mac).
- Generate the 23 patterns in 2D from the recipes. The scout's 11 files are a starting point only: each one breaks the new budget (bodies under the stars, coins, swells, transients 35 to 50 ms apart).
- `register()` rejects a pattern over 2.6 s, over 64 events, or with a continuous event over 1.2 s. It fetches `/haptics/manifest.json` only with Haptics on, with ETag/If-None-Match, and skips it on Low Data Mode (`NWPathMonitor.isConstrained`).
- **WP4 is real only after an Xcode build, the XCTest parse gate and a TestFlight install.** Until then, the app plays the "old app" primitives.

**WP5, the glance choreography.** Files: `components/RepResult.tsx`, `app/rep/page.tsx`, `app/globals.css`, `components/ui/EthosScore.tsx`, `components/ui/SegmentBar.tsx`, `lib/glance.ts` (+ test).
- Keyframes and tokens in `globals.css`: `.star-stamp` (replaces `.star-land`), `.notch-dot`, `.earned-stamp`, `.segment-done`, `.chip-pop`, `.card-thump`, each with a reduced-motion rule.
- The top's earned line is hidden until its land. Demos's line waits for the last land (+240) or the last coin (+200). The burst moves to the top's land when stars < 3, and the huge tier gets 24 pieces and the thump.
- Coins: the header's "+N" pops and counts with `coinCues` at the last land + 300 (or at the comeback's top slot); silent on a 0-star glance.
- Pass the new `GlanceWin` flags. The boss is beaten against the most recent earlier boss, and its Delta names the comparison.
- Delete the round card reveal's haptic (app/rep/page.tsx:3646). Preload the glance's AHAPs at mount. `warmHaptics()` on Stop's press; `silenceAll()` on Record's press.
- Pass `longestEarlierRun`, `longestBefore` and the freeze inputs to StreakMoment.
- Add the polite live region. Earned-line copy for "Unit done" and the boss, under the guardrails.

**WP6, the streak moment.** Files: `components/StreakMoment.tsx`, `lib/streak-moment.ts`, `lib/streak-moment.test.ts`.
- `streakMoment()` returns `tier` (from `streakTier`) and `freezeEarned`. The best-run rule uses `longestEarlierRun`. The new props are optional: without them, there is no best and no chip.
- Milestones at 7, 14, 30, 50, 100, 200, 365 and each year, with `streakCheer` lines under the guardrails.
- Flat flame steps on the chime notes (WAAPI, gated by `prefersReducedMotion()`), the bursts, the century's flame hold, the year's second burst, and the freeze chip at `lineAt` + 200.
- Haptics: the tier's moment at `lightAt`, plus `freezeEarned` on the chip; preload on open. Continue cuts sound and haptic at once.

**WP7, the other screens.** Files: `app/hostile/page.tsx`, `app/practice/[trait]/page.tsx`, `components/Ring.tsx`, `components/ShakePact.tsx`, `app/say/test/page.tsx`, `app/you/page.tsx`, `components/WordSheet.tsx`, `app/settings/accessibility/page.tsx`, `components/Reel.tsx`, `components/premium/Moments.tsx`, `components/premium/Stair.tsx`.
- Hostile: `round` on the audio clock, `roundWon`, and row 1's check stamp at +100.
- Trait page: `ding` at 650 with `ding`, owed once (`ethos.trait.heard`, seeded silently). Ring: `close` with `ringClose`.
- Pact: `pact` through `playSound` on the words' frame, with one `pactKept` tap.
- Say it better test: `unlockSound()` on Record, `ding` per line said, and the check stamp.
- You: the account level owed once (`level` started at 60), and the badge landing (`ding`), both seeded silently.
- WordSheet Save: `saved` and a TapTick. Settings: the Haptics switch demos itself, and the three notes are rewritten in the same commit.
- Reel: drop the per-cell `reelTick`, make `reelLand` one selection tick, and play `spin` only as the TapTick. Premium: no `hop` on a landing after Checkout or a page load, only under the person's own drag or tap.

**Order.** WP1, WP2 and WP3 run in parallel, and WP4 starts now. WP5, WP6 and WP7 start at once on visuals and wire their sounds and haptics as WP1 and WP3 land. An integrator closes the wave: it numbers the DECISIONS lines from #572 (each package writes its lines in its pull request, and nobody else edits `DECISIONS.md`), updates `STATE.md`, re-renders the audition, runs the look loop and hands Timothy the phone checks.

### 5.3 Size budget

| what | this wave | ceiling |
|---|---|---|
| audio files | `air.mp3` 6.9 KB (96 kbps mono, 0.50 s) | 16 KB this wave. Phase 2 (a licensed or recorded brass D5 at about 15 KB, struck metal at two roots) ≤ 120 KB. Hard cap 200 KB in all; each file ≤ 40 KB and ≤ 2.6 s |
| decoded memory | `air` about 0.1 MB (0.5 s, 48 kHz, mono float32) | ≤ 1 MB |
| AHAP patterns (app only) | 23 patterns, about 50 KB raw, about 5 KB gzipped (the scout's 11 were 47 KB raw, 2.7 KB gzipped; the budget makes each smaller) | 200 KB raw. Browsers never fetch them |
| JS | `lib/sound-samples.ts` and `lib/native-haptics.ts` stay small; the native bridge loads only inside the app; `lib/client-bundle.test.ts` (#508) holds it | no new dependency |

### 5.4 Preload and caching

- **`air`:** the bytes are prefetched when the browser is idle on Today and on the recorder's idle screen, or at the latest in the unlock tap, and only with Sound on. Decoding happens in `unlockSound()`. A take plus its analysis takes seconds, so the layer is ready long before any huge moment.
  - It is cached cache-first by the service worker under a content-hashed path, so a re-cut is a new path with no `CACHE` bump. It is never in `SHELL`, so a phone with Sound off downloads nothing.
  - Any fetch or decode failure (including the service worker's HTML fallback offline) means the recipe plays without its layer. The recipe's own shimmer is the floor.
- **AHAP:** the app ships the patterns in its bundle (`native/www/haptics`, copied by `npx cap sync`). At launch, `register()` loads the bundled copy, then, with Haptics on and not on Low Data Mode, asks the site for `/haptics/manifest.json` (ETag). If the contract matches and the limits hold, the site's patterns replace the bundled ones, so a web deploy can retune the feel without an App Store build.
  - `preloadHaptics` runs on RepResult's mount and when StreakMoment opens. `warmHaptics` runs on Stop's press: the engine can be stopped by the record session or its idle auto-shutdown, and a cold start makes star 1 late or dropped.
- **Poses:** `preloadPose("celebrate")` stays where it is.

### 5.5 Tests and checks

Unit tests (`npm test`, vitest):
- `sound-recipes.test.ts`:
  - every note is in D major; fundamentals stay 290 to 3,000 Hz (layers exempt)
  - the ladder climbs by gain-weighted peak (star-1 < star-2 < star-3)
  - `SOUND_HITS` matches the notes; `topMoment` follows the new order; nothing plays at 0 stars
  - **the coin voice appears only in `coin` and `comeback`**
  - **motifs differ:** no two non-star sounds from different families (streak, coin and the rest) share their first three onsets' pitch-class sets in order with step times within 30%; a leading noise onset counts as part of the motif
  - **phase safety:** every layer pitch is at least 25 cents from every partial of every note sounding within 50 ms of it
  - `streakTier` is right on its days; every streak tier lands at 0.38 or 0.45
  - `coinCues(n)` gives n pings
  - **variation:** after it, the quietest play of tier n+1 is louder than the loudest play of tier n
- `haptics.test.ts`:
  - every native landing equals `SOUND_HITS[...].land` within 10 ms; every `ahap` file exists
  - Android pulse starts are at least 50 ms apart and pulses at least 10 ms long
  - the rank cut is on time; nothing plays with Haptics off or during playback
  - `saved` and `purchaseDone` are never heavier than `starLand` step 0
- `haptic-cues.test.ts`: no `nearMiss`, no `scoreSettle`; under reduced motion, haptics keep their sound times; the haptic follows `topMoment`; a game round won is felt once.
- `streak-moment.test.ts`:
  - `STREAK_LAND_S` stays pinned; the tiers
  - **the best-run rule fires once, never on the following days, never on a first run, never on a milestone day**
  - `freezeEarned` only when the balance rose, never at the cap
  - no loss tier exists
- `sound.test.ts`:
  - decoding through the fake's `decodeAudioData`; the onset trim; a layer skipped when not ready; `env: "reverse"`
  - variation bounds; cues dropped during playback; `silenceAll`
  - the idle suspend is held while a glance is pending; the app-wide unlock
- Owed-once keys: **an empty store produces no cue** (You, the trait page, badges).
- `copy.test.ts`: every new string passes the guardrails.

Scripts:
- `node scripts/sound-audition.mjs`, which gates:
  - each solo on target ±0.5 dB, TP ≤ −1 dBTP
  - phone loss ≤ 3.0 dB; line ≤ star-1 − 0.5 in both columns
  - each big or huge top ≥ the star cluster + 1.0 dB
  - between `three` and the top's land, no stretch over 200 ms more than 6 dB under the cluster
  - every glance M ≤ −12.0
  - the pact's M below every earned big sound
  - the air share and phase checks in section 1
- `node scripts/sound-listen.mjs --sequences '^glance-' --strict docs/sound-audition/`, and `--kind tap --lufs -28,-24` for the ticks. View the contact sheet each time.
- `LOOK_SOUND=1 node scripts/look-glance.mjs` and `LOOK_SOUND=off` (buffers counted now), plus `LOOK_HAPTIC=1`: each haptic within 20 ms of its sound's hit and of its visual frame, none at or after Record's press, none with Haptics off.
- `node scripts/check-haptics.mjs` (the budget in 2D) and `python3 -I scripts/haptics/validate_ahap.py public/haptics/*.ahap`.
- The look loop from DESIGN.md on the glance (S1, S2, S3), the streak (S4, S5), Hostile and the pact: before and after, light and dark, at 390 px. Frame strips at 0/40/80/110/160/260 ms around each beat (`crossAt`, 1010, 1130, 1250, 1440, the top's land; 300, 680, 880 and 750 on the streak), with `CHECK_OUT=/tmp/motion node scripts/check-motion.mjs`.

On a phone (nobody here can feel or hear one):
- **Timothy's iPhone, in the app (after TestFlight):**
  - star 1 is felt right after Stop
  - each pattern's sync: record the phone with a second phone's Voice Memos and set `NATIVE_HAPTIC_OFFSET_MS` so taps land within 20 ms of their sounds
  - each Haptics play setting, and Accessibility › Touch › Vibration off (it must silence Ethos)
  - Spotify keeps playing under a ding, and a take still records after one
  - the silent switch mutes the kit; whether sound can start without a tap
  - a blind listen: does `ding` on a better line said remind you of an app? If yes, it moves to bell or a lower glass
- **iPhone Safari:** the silent switch on means nothing plays; music keeps playing under a ding; `air` is decoded before the first huge moment.
- **Android Chrome:** each pattern lands with its sound; a top moment cuts a lower one; a cheap ERM phone feels the 10 ms line pulse.
- **Bluetooth:** stars against their frames (latency compensation is capped at 150 ms).

### 5.6 Decisions to log (one line each; the integrator numbers them from #572)

1. One loudness ladder, rendered through the real master, with a phone column; glances are judged by the climb and gap gates and M ≤ −12.0.
2. Coins sound only where the ledger credits them, one ping per coin, when the header's number pops. This amends #505's payout timbre (its coins and ka-ching), not its size. `three` replaces `payout`. Timothy is told in one sentence.
3. The glance climbs: stars 3 dB lower and shorter, `three` −16.5, big tops −13.5, huge −12.5, `PAYOUT_LEAD_MS` 450, `STAR_HIT_MS` 110.
4. A visual beat for every sound: the star stamp, the notch dot, the top line hidden until its land, Demos's line after the top, the huge thump and the 24-piece burst; the streak's beats are flat (#480 holds).
5. The haptic budget (2D) and the native intensity ladder; the huge double strike and boom.
6. The kit stays code. One original layer, `air`, ships for the huge tier from a standalone script. The Epidemic library is not licensed for app use; nothing was downloaded; six AI generations are marked do-not-ship.
7. A layer's pitches stay 25 cents from every partial sounding with it (the phase finding).
8. The weekly boss is beaten only by beating your most recent earlier boss, or by being the first.
9. No haptic on a loss: `nearMiss` and starless `scoreSettle` are cut (supersedes main's mapping, under #49 and #140). Nothing on a streak break.
10. The streak grows tiers at 50, 100, 200, 365 and each year; a best run (the `longestEarlierRun` rule) and a freeze earned get their moments.
11. Owed-once moments seed silently on an empty store and are marked heard only when delivered.
12. Paying and spending get light confirmations at rank 0; the Paw's hop only under a person's own touch; the reel loses its per-cell ticks (under #306).
13. Reduced motion stills the picture only: haptics follow their sounds (supersedes main's collapse to one).
14. App-wide first-tap sound unlock; an idle context suspends except while a glance is pending; cues and haptics are dropped while a take plays back; Record's press silences everything; `setAllowHapticsAndSystemSoundsDuringRecording` stays false (closes #571's open item).
15. #480 superseded #140's "none on a rescued streak": a repaired or frozen day plays the streak figure, because today was spoken.
16. The pact is small: one soft landing, no brass, one tap.
17. Native haptics play AHAP patterns through a local plugin with hard limits, scheduled on the engine clock from the screen's clock; real only after TestFlight.

**The one change that would most raise the feel, first:** WP1's coin-free, climbing glance, with WP5's star stamp. It is the screen every take ends on, it works on every phone (iPhone Safari included, where sound and motion are the only channels), and it ships with no App Store build. WP3 plus WP4 then put the same frames in the hand on the iPhone app.

---

## 6. Changes from critique

Each point is marked **applied**, **applied, changed** (with why) or **rejected** (with why).

### Feel

1. **Coins only where credited. Applied, changed.** Coin pings play only on a credit, N for +N, from the header's number. The payout became `three` (chord resolve, 0.46 s, no coins, no ka-ching). Coins are gone from star 3, round, lesson, boss and every streak tier, replaced by two glass pings at −10 dB. `threeStars` is one 0.60 chord tap. Two changes:
   - (a) The comeback's pings are identical (A6 → D7, 120 ms apart), not A6, A6, D7 at 90 ms. A, A, D at that step is the lesson's "ta-ta-daaa" contour, which your own motif test (#8) would flag.
   - (b) **Rejected: the streak day's coin ping on the streak screen.** The day's coin is shown, and so heard, on the glance's header. A second ping on the streak screen would count one coin twice, against a number that screen does not show.
2. **The climb. Applied, changed.** Through the real master, your numbers (stars −3, payout −1, tops −14.0, lead 450) measured a climb of only +0.5 dB. With `STAR_HIT_MS` 110, star 3 hits 190 ms before `three`, so they share a 400 ms window. Final: the star rings shortened (star-3 glass 1.2 → 0.8 s, bell 0.9 → 0.6; star-2 bell 0.8 → 0.6), `three` −16.5, big tops −13.5, huge −12.5. Measured climbs are +1.1 to +2.3 on 3 stars and +3.6 to +3.7 on 2. The longest dip is 200 ms. Integrated loudness is −17.0 for best, −17.2 for lesson and −16.7 for boss, close to your simulation. Your two gates are in WP1. One gate was added: the climb applies to big and huge tops, since a medium top (round) is smaller than three stars by design.
3. **Star 1 on a phone. Applied, changed.** A strike partial at −6 dB, "60 ms decay" read as the kit's decay to −80 dB, left star 1 losing 6.1 dB. It needed a 0.35 s decay at peak 0.33 (loss 2.7 dB), and star 2 F#7 at 0.29 with 0.3 s (loss 3.0). The phone column and both gates are in WP1. **Rejected: the wood A4 line.** Measured phone loss is 6.8 dB, which fails your own 3.0 gate. B5 stays, 2.5 dB under star 1, and it lands on the tonic when star 1 follows.
4. **A frame for every hit. Applied.** The stamp keyframes, `STAR_HIT_MS` 110, the top line hidden until its land, the 10 px notch dot, the huge thump and the 24-piece burst. **Added:** Demos's line waits for the top's land. His talk blips (stars done + 400) would otherwise land on the new top moment at +450.
5. **Haptic density. Applied.** The full budget is in 2D and `check-haptics`. "200 ms of silence before every top landing" is read as from the previous moment's last transient: a moment's own pickups (lesson, level, the streak's chime) belong to it. Boss 246/275 became 246/336 (your #6's +90). The streak swell is deleted, so its chime taps are no longer drowned.
6. **Haptic headroom. Applied, changed.** Your intensity table stands, with two changes. The comeback is three 0.35 coin taps, not 0.75: your #1 is more specific. The line on Android is [10], not [8]: the honesty critique's ERM floor. The huge double strike and boom are in.
7. **New best. Applied.** A reversed glass D6 rising +18 dB over 245 ms, cut 15 ms before the strike at 260. The answer bell moved from 320 to 340 so its 0.45 tap (346) sits on a sound. No haptic during the rise. The glow is 300 ms at 0.25.
8. **One motif per family. Applied, changed.** The arpeggio is kept for `level` only (now at 80 ms steps, so its taps clear 80 ms). `mastered` is a suspended D-G-A chord resolving to F# at 160, with D7 at 255. Two further sounds changed for the same reason: `rise` became `ding` (one D6; A5 → D6 at 75 ms was round's opening at 100 ms), and the pact lost fanfare-01's pickups (the lesson's figure). The streak chime keeps its decided figure (#139, #226). The test compares across families and counts its leading hiss, so streak against level passes on its noise onset.
9. **`air` lands with the hit. Applied, changed.** Re-cut hit-first in a standalone `air.py`: full level in 5.5 ms, pings in the first 95 ms, hiss 10 dB under, 0.50 s, 6.9 KB. Two changes:
   - (a) The pings are E7, B7 and F#8, not D7, F#7, A7 and D8. Those pitches are partials of the landings, and the sum varied by 2.3 dB with the start time alone (the phase finding, section 1). The layer is −6 dB (boss −5), 10 ms before the land.
   - (b) The gate is restated in absolute terms: the high-band share ≥ −17 dB on every huge landing, and +3 dB added where the moment alone is under −17. Mastered is already bright without air (−13.5 dB, the same as `level`), so +6 dB was the wrong test there. Boss gains +9.2 dB.
10. **Variation and the engine. Applied, changed.** One transposition per glance at ±6 cents. Per sound, gain is ±0.2 dB, not ±0.75: with star steps of 1.0 dB, ±0.75 can flip the ladder (the honesty critique, #7). "Filter cutoff ±8%" became the upper partials' balance ±8%, because the stars have no filter. `warmHaptics()` on Stop. Haptics are timed from the screen's clock.

### Honesty and rules

1. **Coin sounds where no coin is paid. Applied, changed.** As feel #1. The double bell is removed too: two late bells are the cash register's grammar, and the three-star size is carried by the chord, the burst, Demos's pose and the haptic. Test: the coin voice appears only in `coin` and `comeback`. Decision 2 amends #505's timbre.
2. **Streak glow against #480. Applied.** Flat flame scale steps (1.02, 1.04, 1.06); no glow, shadow or bloom. The milestone burst is checked against #480's hierarchy on the look loop.
3. **Owed-once replays. Applied.** Empty keys seed silently; `ethos.trait.heard` is added; keys are marked heard only on delivery; a test checks that an empty store gives no cue. The server-side heard level is not built this wave, because the seed rule removes the failure without a schema change.
4. **Best-streak trigger. Applied.** The `longestEarlierRun` rule and its tests.
5. **Boss "beaten" rewarding a skipped week. Applied.** Compare with the most recent earlier boss; "first" only when none exists; the Delta names the comparison; a test.
6. **The pact louder than earned wins. Applied.** Small tier at −18.5, one landing, no brass, one tap; audition gate.
7. **Variation can flip the ladder. Applied.** Per-glance transposition, ±0.2 dB per sound, a property test and the worst corners rendered.
8. **Haptics on paying and spending. Applied, and extended.** No `hop` after Checkout or a page load; `purchaseDone` is a light impact at rank 0. `saved` gets the same treatment, so no confirmation is heavier than star 1.
9. **The reel in the hand. Applied.** All per-cell `reelTick`s are dropped (not capped at 4); `reelLand` is one selection tick at rank 0; `spin` only as the TapTick; logged under #306.
10. **Leaks into the next take. Applied.** `silenceAll()` on Record's press, route change and hidden visibility; `LOOK_HAPTIC` asserts nothing at or after the press; `setAllowHapticsAndSystemSoundsDuringRecording` never true; every sequence is interruptible.
11. **Unbounded remote patterns. Applied.** Limits in `register()` and `check-haptics`; the manifest is fetched only with Haptics on, with ETag, and not on Low Data Mode.
12. **Reduced motion collapsing haptics. Applied.** Haptics follow their sounds; WAAPI checks `prefersReducedMotion()`.
13. **Untested iPhone claims. Applied.** Silent-mode haptics and the plugin are hedged in sections 0 and 4 and in decision 17; the phone checks list each Haptics setting and Vibration off; WP4 is real only after TestFlight.
14. **Licence and provenance. Applied.**
    - (a) The six AI generations are named and marked do-not-ship. The false "every library original is synthesized" sentence is gone. The catalog notes go into `docs/sound-src/catalog.csv` with WP2, since this agent writes only under `plan/`.
    - (b) Reworded: 39 previews streamed into memory and measured, no file kept, none shaped an Ethos sound. The Epidemic rows keep only ID, title and why. No repeat fetching without checking the terms.
    - (c) `air` now comes from a standalone `air.py` with its own random stream, and it rebuilds byte for byte. It is committed to `docs/sound-src/` with `LICENCE.md`.
15. **Battery. Applied, changed.** Suspend after 10 s idle, but never between Stop and the glance's last cue: a resume outside a tap is not guaranteed on iOS, and a suspend during a long analysis would silence the glance. The `saveData` note is in section 4.
16. **Settings notes. Applied.** Rewritten in WP7's commit.
17. **Repaired and frozen streaks. Applied.** Decision 15.
18. **Silence on a streak break. Applied.** A row in B and its tests.
19. **Copy guardrails. Applied.** Section 4 and `copy.test.ts`.
20. **Distance from Duolingo. Applied.** `rise` became `ding`, a single glass D6, and Timothy gets a blind listen. The streak screen adds no character change and no layout move. Nothing in the palette was taken from any other app.
21. **The comeback incentive. Applied.** Medium (−17.0), below the streak day (−15.0), never `air` or a burst.
22. **Screen readers. Applied.** A polite live region; stamps and bursts are `aria-hidden`; focus never moves.
23. **Android limits. Applied.** Cold-You vibrations do not mark heard while blocked; every pulse is at least 10 ms.

### Found in this pass, beyond the critiques

- **The phase finding** (section 1). It changed `air`'s pitches and added a test and an audition check.
- **Demos's talk blips against the top moment** (feel #4, added).
- **Through the real master, the critique's simulated climb did not hold** (feel #2). Sums of pre-mastered renders are not enough. Every gate in this plan is measured on renders through `master()`.
- **`payout-short` and `firstPayoutToday` are no longer needed.** `three` is already short and ends before the top moment begins, so the first draft's ka-ching clash cannot happen.
- **Main moved during the wave.** The hap (#571) and cap (#570) branches are merged at `ea7fd63c`, so WP4 can start now, and the "old app" primitives are what ships first.
