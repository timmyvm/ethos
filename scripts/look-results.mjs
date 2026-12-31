/**
 * Everything after a recording, in the live app: how a round ended, the score, what he heard, the
 * record where something was won, the stripe, the one thing asked, what made the score, and a
 * recording opened from the Log. It records, presses Stop, and walks out to Today, with the answer
 * from the server standing in for each kind of recording there is. Every screen is a picture, and
 * every number on it is held against the recording it is about. Where something was won the record
 * is the last of them, and it is Today's: it is where it was on the first frame of that page, and
 * does not move.
 *
 *   npx next dev -p 3123      (as for scripts/peek.mjs)
 *   node scripts/look-results.mjs                       every walk, light, 393x852
 *   node scripts/look-results.mjs day boss guest        some of them
 *   node scripts/look-results.mjs stored word           every stored recording, every answer to a word
 *   node scripts/look-results.mjs stored-boss word-swap --theme dark --size 320x568
 *   node scripts/look-results.mjs day --sheet           with what made the score opened on the way, and read to its foot
 *   node scripts/look-results.mjs wait                  the wait, with the server held for half a minute, and off it by its own key
 *
 * Pictures and one sheet of them all: --dir (default /tmp/look-results/).
 * Leaves with 1 when a screen says something its recording does not.
 */
import { mkdirSync, readFileSync } from "node:fs";
import * as C from "./carried.mjs";
import * as F from "./look-fixtures.mjs";
import { BASE, LAUNCH, open, phone, playwright, sheet, sleep } from "./phone.mjs";

const argv = process.argv.slice(2);
const flag = (name, d) => { const i = argv.indexOf(`--${name}`); if (i < 0) return d; const v = argv[i + 1]; if (v === undefined || v.startsWith("--")) { argv.splice(i, 1); return true; } argv.splice(i, 2); return v; };
const DIR = String(flag("dir", "/tmp/look-results/")).replace(/\/?$/, "/");
const SIZES = String(flag("size", "393x852")).split(",").map((s) => s.split("x").map(Number));
const THEMES = String(flag("theme", "light")).split(",");
const SHEET = !!flag("sheet", false);
mkdirSync(DIR, { recursive: true });

/* ------------------------------------------------------------ what the server says */
const A = F.analyzeBody;
const took = (metrics, rest = {}) => ({ ...A, ...rest, metrics: { ...A.metrics, ...metrics } });
const ums = (...ts) => ts.map((t) => ({ word: "um", t }));
const TOO_SHORT = took(
  { durationS: 9, wpm: 80, fillerCount: 1, fillers: ums(2), pauses: [], stars: 0, repairCount: 0, substance: { wordCount: 12, distinctRatio: 0.9 } },
  { scorable: false, ethosIndex: null, coach: null, transcript: "So um the thing I would say is that I am not sure yet.", words: [] },
);
/* The week's boss, in their words and with their times. `points` is what the fact check tied to each point of the topic, a quote or true, and null for one they missed. */
const TOPICS_SRC = readFileSync(new URL("../lib/cold-topics.ts", import.meta.url), "utf8");
const topicOf = (id) => {
  const it = TOPICS_SRC.slice(TOPICS_SRC.indexOf(`id: "${id}"`));
  return { title: JSON.parse(it.match(/title: (".*?")/)[1]), truth: JSON.parse(`[${it.slice(it.indexOf("[", it.indexOf("told: ")) + 1, it.indexOf("]", it.indexOf("told: "))).trim().replace(/,$/, "")}]`) };
};
function bossSaid(id, text, points, wrong = [], over = {}) {
  let t = 0.6;
  const words = text.split(/\s+/).map((tok) => { const w = { word: tok.replace(/[^\p{L}\p{N}']/gu, ""), start: Math.round(t * 100) / 100, end: Math.round((t + 0.34) * 100) / 100 }; t += 0.4 + (/[.?!]$/.test(tok) ? 1 : /,$/.test(tok) ? 0.25 : 0); return w; });
  const fillers = words.filter((w) => /^(um|uh|like)$/i.test(w.word)).map((w) => ({ word: w.word.toLowerCase(), t: w.start }));
  const { truth } = topicOf(id);
  const covered = points.flatMap((p, i) => (p ? [i] : []));
  return {
    /* there is no "like" in any of these, and the first of theirs without one is a badge: so there is a page about its record, whoever won the fight */
    wins: true, path: `/rep?boss=${id}`, lesson: `boss:${id}`, mode: "boss", topic: topicOf(id), covered: covered.length, wrong,
    body: { ...took({ durationS: Math.round(t), wpm: 138, fillerCount: fillers.length, fillers }, { mode: "boss", transcript: text, words, accuracy: { score: Math.max(0, Math.round((covered.length / truth.length) * 100) - 18 * wrong.filter((w) => !w.hedged).length - 6 * wrong.filter((w) => w.hedged).length), coverage: Math.round((covered.length / truth.length) * 100) / 100, covered, missed: truth.filter((_, i) => !covered.includes(i)), confidentlyWrong: wrong.filter((w) => !w.hedged).length, claims: [...points.flatMap((p, i) => (typeof p === "string" ? [{ quote: p, verdict: "supported", hedged: false, why: "It is in the notes.", point: i }] : [])), ...wrong.map((w) => ({ verdict: "contradicted", hedged: false, point: 1, ...w }))] } }), ...over },
  };
}
/* Somebody saying it, with the pauses they left: "(1.6)" is one in the middle of a sentence, and `stop` how long they leave after a full stop. No um in it, so what he has to say is about the pauses, or the pace. */
function saying(text, { stop = 1.1, wpm = 142, tier1 = {} } = {}) {
  let t = 0.5;
  const words = [], pauses = [], r = (x) => Math.round(x * 100) / 100;
  for (const tok of text.split(/\s+/)) {
    const quiet = tok.match(/^\(([\d.]+)\)$/);
    if (quiet) { pauses.push({ t: r(t - 0.05), len: Number(quiet[1]), kind: "mid", verdict: "hesitation", note: "" }); t += Number(quiet[1]); continue; }
    words.push({ word: tok.replace(/[^\p{L}\p{N}']/gu, ""), start: r(t), end: r(t + 0.3) });
    const ends = /[.?!]$/.test(tok);
    if (ends && stop >= 0.8) pauses.push({ t: r(t + 0.3), len: r(stop), kind: "pre", verdict: "landing", note: "" });
    t += 0.35 + (ends ? stop : 0);
  }
  return { ...took({ durationS: Math.round(t), wpm, fillerCount: 0, fillers: [], fillerCounts: {}, repairCount: 0, pauses, stars: 3 }, { transcript: text.replace(/ \([\d.]+\)/g, ""), words }), tier1: { pause: 52, fillers: 100, repairs: 100, pace: 92, range: 88, ...tier1 } };
}
/* a day ago, with nothing in it to count: whatever a clean one wins is won already */
const ONE = F.lifeRows(12).at(-1);
const CLEAN = { ...ONE, id: "life-clean", client_id: "look-life-clean", filler_count: 0, fillers: [], dimensions: { ...ONE.dimensions, anchors: { ...ONE.dimensions?.anchors, restartCount: 0 } }, pauses: Array.from({ length: 9 }, (_, i) => ({ t: 4 + i * 6, len: 1.6, kind: "pre", verdict: "landing" })) };
/* what they say in these has no "like" in it either, which wins them the badge for that */
const PAUSING = { wins: true, rows: F.lifeRows(9), path: "/rep?lesson=the-landing&q=1&back=%2Flessons%2Fthe-landing", lesson: "lesson:the-landing:1", lastKey: "Practice 2 of 3" };
const PACING = { wins: true, rows: F.lifeRows(9), path: "/rep?lesson=room-to-land&q=1&back=%2Flessons%2Froom-to-land", lesson: "lesson:room-to-land:1", lastKey: "Practice 2 of 3" };
const MARKET = "The part of the city I love most is (1.6) the market on a Saturday. You can get breakfast there for three dollars and nobody minds at all. I go every single week with my brother.";
const WOODS = "So Bretton Woods was a conference in 1944, um, in New Hampshire, with forty four allied countries. The idea was to stop what happened after the first war. They fixed the exchange rates, and every currency was pegged to gold, I think. And, um, that is where the IMF came from, and the World Bank as well. It worked for about twenty five years, um, and trade grew a lot. Then it fell apart in the thirties. So the part I would remember is that everybody trusted the dollar, and the dollar was the money the world used.";
const GOLD = { quote: "every currency was pegged to gold", hedged: true, why: "They were pegged to the dollar, and only the dollar to gold." };
const NINO = "El Niño is when the middle of the Pacific gets warmer than it should, every few years. What happens is the trade winds drop off, um, and all that warm water slides back east, and then the weather goes strange everywhere. It was fishermen in Peru who named it, after the Christ child, because it turns up around Christmas. The opposite is La Niña, um, when it goes cold instead, and the two together are called ENSO. And you can't set your watch by it. It comes every two to seven years, and nobody knows which.";
const NINO_POINTS = ["the middle of the Pacific gets warmer than it should", "the trade winds drop off, um, and all that warm water slides back east, and then the weather goes strange everywhere", "It was fishermen in Peru who named it, after the Christ child", "The opposite is La Niña, um, when it goes cold instead, and the two together are called ENSO", "It comes every two to seven years"];
const LAST_BOSS = (index) => [...F.reps, { ...F.reps[F.reps.length - 1], id: "boss-was", client_id: "boss-was", mode: "boss", lesson_id: "boss:crispr", stars: 2, ethos_index: index, created_at: F.dayIso(7, 9), accuracy: { score: 75, coverage: 0.75, covered: [0, 1, 2], missed: [], confidentlyWrong: 0, claims: [] } }];
const HELD = { v: 1, game: "qa", level: 1, cap: 75, durationS: 62, stoppedBy: "you", lastWord: 61, stars: 2, scorable: true, counted: true, best: 12, cutIns: [{ at: 17.2, line: "Says who?", gap: 1.2, gapFrom: 17.4, gapTo: 18.6, verdict: "held", fillerAt: null, fillerWord: null, cleanAfter: 12, spokeAfter: 43 }] };

const HEAVY = "Some days I want to, um, kill myself and I do not know who to tell about it, so I talk to my phone in the car instead and then I go in.";

/* The other ways a round ends (lib/round-copy.ts): one he broke with an um, and one of each of the two Premium games. */
const BROKE = { ...HELD, counted: false, best: null, cutIns: [{ ...HELD.cutIns[0], gap: 0.6, gapTo: 18, verdict: "filled", fillerAt: 18.4, fillerWord: "um", cleanAfter: null }] };
const RUSH = { v: 1, game: "rush", level: 1, cap: 45, durationS: 38, stoppedBy: "you", lastWord: 37.4, stars: 2, scorable: true, counted: true, best: null, spare: 7.6, landed: true };
const INTERVIEW = { v: 1, game: "interview", level: 1, cap: 90, durationS: 74, stoppedBy: "you", lastWord: 73, stars: 2, scorable: true, counted: true, best: 665, firstWord: 0.6, inWindow: true, numberAtEnd: null, cutIns: [] };
/* The day's free one of those two, worked out as lib/games.ts gameOfTheDay does, on the phone's own calendar. */
/* spoke five days running, then not yesterday */
const MISSED = [6, 5, 4, 3, 2].map((ago) => ({ ...F.reps[F.reps.length - 1], id: `run-${ago}`, client_id: `run-${ago}`, scorable: true, created_at: F.dayIso(ago) }));
/* two days of three-star rounds that held at each level of Q&A: one more day at the third and it is mastered (lib/ladder.ts) */
const QA_DAYS = [[20, 1], [18, 1], [12, 2], [10, 2], [5, 3], [3, 3]].map(([ago, level]) => ({ ...F.reps[F.reps.length - 1], id: `qa-${ago}`, client_id: `qa-${ago}`, lesson_id: "game:qa:qa2", created_at: F.dayIso(ago), stars: 3, round: { ...HELD, level, stars: 3 } }));
/* the same ums a minute on the first day as in the recording these walks make */
const SAME = F.lifeRows(6, "yesterday").map((r, i) => (i ? r : { ...r, duration_s: A.metrics.durationS, filler_count: A.metrics.fillerCount, fillers: A.metrics.fillers, pauses: A.metrics.pauses, wpm: A.metrics.wpm }));

/** One recording each: where it is made, what comes back, whose phone it is on. */
const WALKS = {
  day: {},
  /* `wins`: it won something, so there is a page about the record it goes on */
  best: { wins: true, body: took({ stars: 3, fillerCount: 2, fillers: ums(12, 44), repairCount: 0 }, { ethosIndex: 905 }) },
  onestar: { wins: true, body: took({ stars: 1, fillerCount: 14, fillers: ums(2, 5, 6, 9, 13, 14, 15, 21, 28, 33, 40, 41, 50, 58) }, { ethosIndex: 504 }) },
  first: { rows: [], body: { ...A, previousIndex: null } },
  guest: { rows: [], body: { ...A, previousIndex: null }, anonymous: true },
  short: { body: TOO_SHORT },
  capped: { body: { ...A, ethosIndex: null, coach: null, judged: { ran: false, unlimited: false, remaining: 0, capped: true } } },
  uncoached: { body: { ...A, ethosIndex: null, coach: null } },
  /* every way the week's boss can end: a first, one beaten by its number, by its points, one not, nothing covered, something said as fact that was wrong, too short, no fact check, and one from before a claim named its point */
  boss: bossSaid("bretton-woods", WOODS, ["a conference in 1944, um, in New Hampshire, with forty four allied countries", null, "that is where the IMF came from, and the World Bank as well", null], [GOLD]),
  "boss-beaten": { ...bossSaid("el-nino", NINO, [...NINO_POINTS.slice(0, 3), null, NINO_POINTS[4]], [], { ethosIndex: 648 }), rows: LAST_BOSS(621), won: true },
  "boss-all": { ...bossSaid("el-nino", NINO, NINO_POINTS, [], { ethosIndex: 640 }), rows: LAST_BOSS(700), won: true },
  "boss-lost": { ...bossSaid("el-nino", NINO, [NINO_POINTS[0], null, null, NINO_POINTS[3], null], [], { ethosIndex: 602 }), rows: LAST_BOSS(621) },
  "boss-none": { ...bossSaid("gps", "I read about satellites, um, and there are a lot of them up there, and my phone talks to them somehow. I do not really remember how that works, um, but it is in the car and it is in my phone and it is very useful when you are lost.", [null, null, null, null, null], [], { ethosIndex: 480 }), rows: LAST_BOSS(621) },
  "boss-wrong": { ...bossSaid("bretton-woods", WOODS, ["a conference in 1944, um, in New Hampshire, with forty four allied countries", null, "that is where the IMF came from, and the World Bank as well", null], [GOLD, { quote: "Then it fell apart in the thirties", why: "It ended in 1971, when Nixon stopped changing dollars for gold." }]), rows: LAST_BOSS(700) },
  "boss-short": { ...bossSaid("el-nino", "It is, um, about the sea getting warm.", [null, null, null, null, null], []), wins: false, body: { ...TOO_SHORT, mode: "boss" } },
  "boss-unchecked": { ...bossSaid("el-nino", NINO, [null, null, null, null, null], [], { accuracy: null }), rows: LAST_BOSS(621), unchecked: true, won: true },
  "boss-older": { ...bossSaid("gps", NINO, [true, true, null, true, true]), rows: LAST_BOSS(700) },
  game: { path: "/rep?game=qa&level=1", lesson: "game:qa:q1", body: { ...A, round: HELD, xp: 10, xpMultiplier: 1 } },
  /* and one he has nothing to add to, so the score is the last of it: the way in to what made it, and another round, side by side */
  "game-plain": { path: "/rep?game=qa&level=1", rows: [...F.lifeRows(11), CLEAN], lesson: "game:qa:q1", body: { ...saying(MARKET), round: HELD, xp: 10, xpMultiplier: 1 } },
  "game-lost": { path: "/rep?game=qa&level=1", lesson: "game:qa:q1", body: { ...A, round: BROKE, xp: 10, xpMultiplier: 1 } },
  "game-rush": { path: "/rep?game=rush&q=ru3", lesson: "game:rush:ru3", premium: true, body: { ...A, round: RUSH, xp: 15, xpMultiplier: 1.5 } },
  "game-interview": { path: "/rep?game=interview&q=iv9", lesson: "game:interview:iv9", premium: true, body: { ...A, round: INTERVIEW, xp: 10, xpMultiplier: 1 } },
  /* one more day at level 2, and level 3 is open */
  "game-up": { path: "/rep?game=qa&level=2", lesson: "game:qa:q1", games: true, body: { ...A, round: { ...HELD, level: 2 }, xp: 15, xpMultiplier: 1.5 } },
  "game-mastered": { wins: true, path: "/rep?game=qa&level=3", lesson: "game:qa:q1", rows: [...F.lifeRows(9), ...QA_DAYS], body: { ...took({ stars: 3, fillerCount: 2, fillers: ums(12, 44), repairCount: 0 }), round: { ...HELD, level: 3, stars: 3 }, xp: 20, xpMultiplier: 2 } },
  /* the first of a lesson's three, walked from its own page: the next one is on the key */
  "lesson-one": { rows: F.lifeRows(9), path: "/rep?lesson=the-landing&q=1&back=%2Flessons%2Fthe-landing", lesson: "lesson:the-landing:1", lastKey: "Practice 2 of 3" },
  /* the last of a lesson's three, and the forty-fifth of a record */
  "lesson-better": { wins: true, rows: F.lifeRows(11), path: "/rep?lesson=the-landing&q=3", lesson: "lesson:the-landing:3", body: took({ pauses: [9, 20, 33, 41, 55].map((t) => ({ t, len: 1.2, kind: "pre", verdict: "landing", note: "" })) }) },
  lesson: { wins: true, rows: F.lifeRows(11), path: "/rep?lesson=the-landing&q=3", lesson: "lesson:the-landing:3" },
  gold: { wins: true, rows: F.lifeRows(44), path: "/rep?lesson=second-pass&q=3", lesson: "lesson:second-pass:3" },
  /* a day like any other, but for how many of them there are now: a week, a hundred, and the first after four with nothing */
  week: { rows: F.lifeRows(6, "yesterday"), days: 7 },
  hundred: { rows: F.lifeRows(115, "yesterday"), days: 100 },
  back: { rows: F.lifeRows(12, "4"), days: 1 },
  /* and what the day was paid for it: a till that answers (lib/coin-sync.ts), where the fixtures' own never does */
  "back-paid": { rows: F.lifeRows(12, "4"), days: 1, till: true },
  /* the day after a miss: one more recording keeps the run, and it is the one place the last key is another recording */
  repair: { wins: true, rows: MISSED, lastKey: "One more", off: [] },
  /* and that second one, made: the missed day is kept. The other way a day is carried is a day off, which covered yesterday */
  "kept-day": { rows: [...MISSED, { ...MISSED[4], id: "run-0", client_id: "run-0", created_at: new Date(Date.now() - 90 * 60_000).toISOString() }], days: 6, off: [] },
  covered: { rows: MISSED, days: 6, off: [1] },
  /* the first one scored after the pauses were scored another way, beside one that was not (lib/pause-rules.ts) */
  rules: { rows: F.lifeRows(9).map((r) => ({ ...r, dimensions: { ...r.dimensions, pauseRules: undefined, tier1: { ...A.tier1, pause: 26 } } })), body: { ...A, pauseRules: 476, tier1: { ...A.tier1, pause: 73 }, ethosIndex: 905, previousIndex: F.lifeRows(9).at(-1).ethos_index } },
  /* the first day against this one, on the way out, once there is something to buy: better, and the same */
  since: { sells: true },
  "since-same": { sells: true, rows: SAME },
  /* three days in a row on a phone with no account on it, whose letter is on its way */
  save: { anonymous: true, letter: "sam@example.com", rows: F.lifeRows(2, "yesterday") },
  tester: { tester: true },
  /* what they were asked to change yesterday, "um" so many times, and what he says came of it (lib/carried-cue.ts) */
  cue: { asked: 5, answers: "2 “um” down from 5" },
  /* no better at that one: what did get better is said in its place */
  "cue-again": { asked: 2, answers: "More clean pauses after a full sentence, 1.8 to 2.9 a minute" },
  /* a better phrase they had saved, said (lib/say.ts proofIn): the fixtures' "making the habit small" is in this one */
  proof: { say: true },
  /* and each other advice he has, heard twice: a pause in the middle, stops nobody stopped at, and too fast */
  "advice-mid": { ...PAUSING, body: saying(MARKET) },
  "advice-stop": { ...PAUSING, body: saying(MARKET.replace(" (1.6)", ""), { stop: 0.3 }) },
  "advice-fast": { ...PACING, body: saying(MARKET.replace(" (1.6)", ""), { stop: 0.3, wpm: 192, tier1: { pause: 90, pace: 40 } }) },
  /* filmed: a headless browser has no pose model, so what the camera made of it is handed over */
  video: { camera: true, premium: true },
  filmed: { camera: true },
  /* three stars and a best, a slip off nothing: and none of it is said */
  support: { body: took({ stars: 3, fillerCount: 2, fillers: ums(12, 44), repairCount: 0 }, { ethosIndex: 905, transcript: HEAVY }) },
  /* the reminder, on a phone that says yes, one that says no, and one whose answer never reaches the server */
  remind: { rows: F.lifeRows(3), phone: "granted" },
  refused: { rows: F.lifeRows(3), phone: "denied" },
  unsaved: { rows: F.lifeRows(3), phone: "granted", push: 502 },
  /* and one that is not heard from again */
  saving: { rows: F.lifeRows(3), phone: "granted", push: "hang" },
};

/* --------------------------------------------------------------- stored recordings */
const VOICE = Array.from({ length: 48 }, (_, i) => (i % 13 === 7 ? 0 : 35 + Math.round(60 * Math.abs(Math.sin(i * 0.9)))));
const rowOf = (body, o = {}) => ({
  id: "rep-live", client_id: null, lesson_id: "lesson:the-cold-open:1", created_at: new Date().toISOString(), duration_s: body.metrics.durationS, transcript: body.transcript, words: body.words, wpm: body.metrics.wpm,
  filler_count: body.metrics.fillerCount, fillers: body.metrics.fillers, pauses: body.metrics.pauses, stars: body.metrics.stars, ethos_index: body.ethosIndex, dimensions: { tier1: A.tier1, tier2: body.coach?.dimensions ?? null, anchors: A.anchors, ...(body.judged?.capped ? { capped: true } : null) },
  scorable: body.scorable !== false, mode: "daily", mods: [], xp_multiplier: 1, focus: body.coach?.focus ?? null, strength: body.coach?.strength ?? null, supply: body.coach?.supply ?? null, audio_path: null, accuracy: body.accuracy ?? null, capture_mode: "voice", round: body.round ?? null,
  delivery_metrics: null, delivery_moments: [], presence_score: null, boss_topic_id: null, voice: VOICE, ...o,
});
const KEPT = { created_at: "2026-12-19T07:12:00Z", lesson_id: "lesson:the-landing:2", audio_path: "reps/x.webm" };
const CAMERA = { capture_mode: "voice_video", presence_score: 720, delivery_metrics: { presence_score: 720, gesture_rate: 6.4, posture_drift: 0.12, eye_line_pct: 82, head_stability: 0.9 }, delivery_moments: [{ t: 12, seconds: 3, kind: "eyes-down", note: "0:12, looked down for 3 seconds" }, { t: 31, seconds: 24, kind: "hands-gone", note: "0:31, hands out of frame for 24s" }] };
const STORED = {
  coached: rowOf(A, { ...KEPT, id: "s-coached" }),
  uncoached: rowOf(WALKS.uncoached.body, { ...KEPT, id: "s-uncoached", audio_path: null }),
  capped: rowOf(WALKS.capped.body, { ...KEPT, id: "s-capped" }),
  short: rowOf(TOO_SHORT, { ...KEPT, id: "s-short", words: null }),
  best: rowOf(took({ stars: 3, fillerCount: 0, fillers: [] }, { ethosIndex: 971 }), { ...KEPT, id: "s-best" }),
  boss: rowOf(WALKS.boss.body, { ...KEPT, id: "s-boss", lesson_id: "boss:bretton-woods", mode: "boss", xp_multiplier: 1.5 }),
  /* and one that was beaten: every point of it */
  "boss-won": rowOf(WALKS["boss-all"].body, { ...KEPT, id: "s-boss-won", lesson_id: "boss:el-nino", mode: "boss", xp_multiplier: 1.5 }),
  video: rowOf(A, { ...KEPT, ...CAMERA, id: "s-video" }),
  camera: rowOf(A, { ...KEPT, ...CAMERA, id: "s-camera" }),
  /* no words came back for it */
  empty: rowOf({ ...TOO_SHORT, transcript: "", words: [], metrics: { ...TOO_SHORT.metrics, fillerCount: 0, fillers: [] } }, { ...KEPT, id: "s-empty", voice: null }),
  /* the file is there and will not play */
  broken: rowOf(A, { ...KEPT, id: "s-broken" }),
  /* and the link to it does not come: the server is having a moment */
  lost: rowOf(A, { ...KEPT, id: "s-lost" }),
  loading: null, failed: null, missing: null, deleted: rowOf(A, { ...KEPT, id: "s-deleted" }),
  /* words the support line comes up for (#562), opened from the Log on another day */
  support: rowOf(WALKS.support.body, { ...KEPT, id: "s-support" }),
};

/** What the server says about a word (lib/words.ts), and what became of saving it. */
const swap = { v: 2, verdict: "swap", replaces: "thing", alternatives: ["habit", "truth", "trick"], note: "", source: "model" };
const WORDS = { um: swap, restart: swap, swap, saved: swap, unsaved: swap, phrase: swap, keep: { ...swap, verdict: "keep", alternatives: [], note: "The plain word is the clearest one here." }, failed: 500, consent: "consent" };

/**
 * Record, a few seconds, Stop, and the wait is there. A dev server builds a page as it is asked for, and
 * one that builds something else while this is open has it fetch itself again: when that fails the page
 * draws nothing more until it has been loaded afresh, and Stop looks dead. Then it is opened again, with
 * the recordings there were.
 */
async function recorded(page, path = "/rep?lesson=the-cold-open&q=1", said) {
  const rows = F.repsMode.rows, extra = [...F.extraReps];
  for (let i = 0; ; i++) {
    try {
      await open(page, path, said);
      await page.waitForSelector("[data-record=start]", { timeout: 20_000 });
      for (let k = 0; k < 9 && !(await page.$("[data-record=stop]")); k++) { await page.evaluate(() => document.querySelector("[data-record=start]")?.click()); await sleep(900); }
      await page.waitForSelector("[data-record=stop]", { timeout: 6000 });
      await sleep(3200);
      await page.evaluate(() => document.querySelector("[data-record=stop]").click());
      await page.waitForSelector("[data-scoring-wait], [data-results]", { timeout: 6000 });
      return;
    } catch (e) { if (i === 2) throw e; said.length = 0; F.repsMode.rows = rows; F.extraReps.splice(0, Infinity, ...extra); await sleep(3000); }
  }
}

const all = { ...Object.fromEntries(Object.keys(WALKS).map((k) => [k, "walk"])), "wait-plain": "wait", "wait-support": "wait", ...Object.fromEntries(Object.keys(STORED).map((k) => [`stored-${k}`, "stored"])), ...Object.fromEntries(Object.keys(WORDS).map((k) => [`word-${k}`, "word"])) };
const asked = argv.flatMap((a) => (all[a] ? [a] : Object.keys(all).filter((k) => k.startsWith(`${a}-`))));
const scenes = argv.length ? asked : Object.keys(WALKS);
if (!scenes.length) { console.log(`Nothing called ${argv.join(", ")}. There is ${Object.keys(all).join(" ")}`); process.exit(1); }

/* -------------------------------------------------------------------- the camera */
const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
const shots = [];
const wrong = [];

/** A 62 second recording to play. */
function sound() {
  const sr = 8000, n = sr * 62, buf = Buffer.alloc(44 + n * 2);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write("WAVEfmt ", 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(n * 2, 40);
  return buf;
}
/** Handed over as a server would, a piece at a time: a browser only goes to a second of a sound it can ask for by its bytes. */
function hand(r, body) {
  const [, from, to] = /bytes=(\d+)-(\d*)/.exec(r.request().headers().range ?? "") ?? [];
  if (from === undefined) return r.fulfill({ status: 200, headers: { "Content-Type": "audio/wav", "Accept-Ranges": "bytes" }, body });
  const a = Number(from), b = to ? Math.min(Number(to), body.length - 1) : body.length - 1;
  return r.fulfill({ status: 206, headers: { "Content-Type": "audio/wav", "Accept-Ranges": "bytes", "Content-Range": `bytes ${a}-${b}/${body.length}` }, body: body.subarray(a, b + 1) });
}
/** A phone that can be knocked on, and what it says when it is asked. */
function pushing(answer) {
  window.process = { env: { NEXT_PUBLIC_VAPID_PUBLIC_KEY: "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U" } };
  let perm = "default";
  Object.defineProperty(Notification, "permission", { get: () => perm, configurable: true });
  Notification.requestPermission = async () => (perm = answer);
  const held = { endpoint: "https://push.look/phone", toJSON: () => ({ endpoint: "https://push.look/phone", keys: { p256dh: "k", auth: "a" } }), unsubscribe: async () => true };
  const reg = { pushManager: { subscribe: async () => { perm = answer; if (perm !== "granted") throw new DOMException("Permission denied", "NotAllowedError"); return held; }, getSubscription: async () => null }, getNotifications: async () => [], showNotification: async () => {} };
  try { Object.defineProperty(navigator.serviceWorker, "ready", { get: () => Promise.resolve(reg), configurable: true }); navigator.serviceWorker.register = async () => reg; } catch {}
}
/** What a screen says, as somebody looking at it would read it. */
const READ = () => {
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; };
  const text = (s) => [...document.querySelectorAll(s)].filter(seen).map((e) => e.innerText.replace(/\s+/g, " ").trim()).join(" ");
  const flow = document.querySelector("[data-results]");
  const W = document.documentElement.clientWidth;
  return {
    step: flow?.dataset.step ?? null, path: location.pathname,
    keys: [...document.querySelectorAll(".flow :is(.shelf, .flow-stands) .key")].filter(seen).map((k) => { const w = document.createRange(); w.selectNodeContents(k); const a = w.getBoundingClientRect(), b = k.getBoundingClientRect(); return { says: k.innerText.trim(), tone: k.dataset.tone ?? "go", off: k.getAttribute("aria-disabled") === "true", fits: !/\n/.test(k.innerText.trim()) && a.height < 34 && a.left >= b.left && a.right <= b.right }; }),
    said: flow?.querySelector("[data-glance] [role=status]")?.textContent ?? "",
    stars: document.querySelectorAll("[data-star-goals] .lit").length, met: document.querySelectorAll('[data-star-goal="met"]').length,
    pins: document.querySelectorAll("[data-glance] .line [data-um]").length, numbers: [...document.querySelectorAll("[data-glance] .line [data-um] > b")].map((b) => b.textContent),
    fact: text("[data-glance] .score-fact"), line: document.querySelector("[data-heard] h1")?.textContent ?? "", plays: [...document.querySelectorAll("[data-heard] .play-key")].map((k) => k.getAttribute("aria-label")),
    round: { how: document.querySelector("[data-round]")?.dataset.round ?? null, title: text("[data-round] h1"), counts: text("[data-round] .round-counts"), dots: document.querySelectorAll("[data-round] .bout-dots > i").length, stood: document.querySelectorAll("[data-round] .bout-dots > [data-up]").length },
    /* his points as they are drawn now (components/games/BossPoints.tsx `.bout-points`): the page lists what was left out first, so they are read back in his own order, by the number each carries */
    points: [...document.querySelectorAll("[data-round] .bout-points > li[data-point]")].sort((a, b) => Number(a.dataset.point) - Number(b.dataset.point)).map((li) => ({ up: li.dataset.covered !== undefined, truth: li.querySelector("p")?.childNodes[0]?.textContent ?? "", said: li.querySelector(".bout-said")?.innerText ?? null })),
    wrongs: [...document.querySelectorAll(".bout-wrong")].map((e) => e.innerText.replace(/\s+/g, " ")), under: text("[data-glance] .score-under"), more: text("[data-glance-more]"), gold: /--cut-gold/.test(document.querySelector(".rc-new")?.getAttribute("style") ?? ""),
    groove: document.querySelector("[data-groove] ~ .rc-deck [role=img], .rc-deck [aria-label]")?.getAttribute("aria-label") ?? "", note: text("[data-groove]"),
    days: (document.querySelector("[data-results][data-step=stripe] h1")?.textContent ?? document.querySelector("[data-results][data-step=stripe] .huge")?.textContent ?? "").match(/\d+/)?.[0] ?? null,
    scrolls: document.scrollingElement.scrollHeight > innerHeight + 1,
    wide: [...document.querySelectorAll(".flow *, main *")].some((e) => { const r = e.getBoundingClientRect(); if (!r.width || r.right <= W + 1.5) return false; for (let p = e.parentElement; p; p = p.parentElement) if (/hidden|auto|scroll|clip/.test(getComputedStyle(p).overflowX)) return false; return true; }),
  };
};
const ASKS = ["name", "save", "reminder", "since"];
/** How the week's boss ended, in the one set of words there is for it (lib/games-menu.ts bossCameTo): beaten by all of his points, or by a score over the last one. */
const cameTo = (s) => (s.won ? (!s.unchecked && s.covered === s.topic.truth.length ? "All points covered" : "Won on score") : "Some points were missed");

async function walk(name, { w, h, theme, at }) {
  const s = WALKS[name];
  const body = { ...A, ...(s.body ?? null), repId: "rep-live" };
  F.repsMode.rows = s.rows ?? null; F.extraReps.length = 0; F.testerMode.tester = !!s.tester; F.testerMode.answers.length = 0;
  F.session.user.is_anonymous = !!s.anonymous; F.session.user.new_email = s.letter;
  /* somebody who has been asked for an account already is never asked again, so whoever is asked here has not been */
  F.gamesMode.on = !!s.games; F.sayMode.on = !!s.say;
  const { context, page, said } = await phone(browser, { w, h, theme, scale: 1.5 });
  /* somebody else's edit is not sent to the page: it dropped what was on it, half way through a walk */
  await context.routeWebSocket(/webpack-hmr/, () => {});
  await C.holdable(context);
  if (s.anonymous || !s.rows?.length) await context.addInitScript(() => { localStorage.removeItem("ethos.gates.rep1"); localStorage.removeItem("ethos.gates.streak"); });
  if (s.phone) await context.addInitScript(pushing, s.phone);
  /* a phone has a sheet to send things with, and a browser here has none */
  await context.addInitScript(() => { window.__sent = []; Object.assign(Navigator.prototype, { canShare: () => true, share: async ({ files }) => { window.__sent.push(...files.map((f) => [f.name, f.type, f.size])); } }); });
  /* the web's launch switch, which a server started without it leaves the name of in the page (as in look-premium.mjs) */
  if (s.sells) await context.addInitScript(() => { const env = { NEXT_PUBLIC_CHECKOUT_OPEN: "1" }; window.process = { env }; window.__env = env; });
  if (s.till) await context.route("**/rest/v1/coin_ledger**", (r) => (r.request().method() === "POST" ? r.fulfill(F.json(r.request().postDataJSON().map((_, i) => ({ id: `c${i}` })), 201)) : r.fallback()));
  /* the days off that were spent, by how many days ago; with none of them bought or held, a missed day is a missed day */
  if (s.off) await context.route(/supabase\.local\/rest\/v1\/(streak_freezes|coin_ledger)/, (r) => r.fulfill(F.json(/streak_freezes/.test(r.request().url()) ? s.off.map((ago) => ({ used_on: new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Melbourne" }).format(new Date(Date.now() - ago * 86_400_000)) })) : [])));
  if (s.camera) await context.addInitScript(() => { globalThis.__ethosLookPresence = { scorable: true, metrics: { presenceScore: 720, gestureRate: 6.4, postureDrift: 0.12, headStability: 0.9, eyeLinePct: 82, headLift: null, neckGap: null }, moments: [{ t: 12, seconds: 3, kind: "eyes-down", note: "0:12, looked down for 3 seconds" }, { t: 31, seconds: 24, kind: "hands-gone", note: "0:31, hands out of frame for 24s" }] }; });
  if (s.premium) F.profile.premium = true;
  if (s.asked) await context.addInitScript((kept) => localStorage.setItem("ethos.cue", JSON.stringify(kept)), { uid: "u1", state: { v: 1, cue: { kind: "filler", word: "um", from: s.asked, last: s.asked, givenOn: F.dayIso(1).slice(0, 10), answeredOn: null, tries: 0, line: { text: "The thing about habits is, ‖ they compound.", at: 2.7 } }, aside: [], at: F.dayIso(1) } });
  await context.route("**/api/tester/collect", F.collectRoute);
  /* Today asks for the sound of the one they have just made, to play its ums (components/result/UmsKey.tsx) */
  await context.route("**/api/audio**", (r) => r.fulfill(F.json({ url: `${BASE}/look-sound.wav` })));
  await context.route("**/look-sound.wav", (r) => hand(r, sound()));
  await context.route("**/api/push", (r) => s.push === "hang" ? undefined : r.fulfill(F.json(s.push ? { error: "no" } : { ok: true }, s.push ?? 200)));
  await context.route("**/api/analyze", async (r) => { await sleep(500); if (!F.extraReps.length) { const row = rowOf(body, { lesson_id: s.lesson ?? "lesson:the-cold-open:1", mode: s.mode ?? "daily" }); if (F.repsMode.rows) F.repsMode.rows = [...F.repsMode.rows, row]; else F.extraReps.push(row); } await r.fulfill(F.json(body)); });
  const shot = async (n) => { const file = `${DIR}${name}-${w}-${theme}-${String(shots.length).padStart(3, "0")}-${n}.png`; await page.screenshot({ path: file }); shots.push({ file, name: `${at} ${n}` }); };
  const hold = (ok, what) => { if (!ok) wrong.push(`${at}: ${what}`); };
  try {
    await recorded(page, s.path, said);
    await page.waitForSelector("[data-results]", { timeout: 30_000 });
    if (name === "support") {
      await page.waitForSelector("[data-look=support-sheet]", { timeout: 5000 }); await sleep(900); await shot("support");
      hold(!(await page.$("[data-glance]")), "something is counted under the support line");
      await page.locator("[data-look=support-sheet] .key").last().click(); await sleep(700);
    }
    const seen = [], onward = [], asks = new Set();
    /* a screen, and what the one that asks about a reminder has been told */
    const mark = () => page.evaluate(() => { const r = document.querySelector("[data-results]"); return r ? `${r.dataset.step} ${document.querySelector("[data-reminder-ask]")?.dataset.reminderAsk ?? ""}`.trim() : null; });
    for (let i = 0; i < 11; i++) {
      const was = await mark();
      if (!was) { if (await page.$("[data-record]")) throw new Error("the page was opened again under it (a dev server that built something): run this one again"); break; }
      const [step, told] = was.split(" ");
      seen.push(step);
      /* the boss, half way through losing his footing */
      if (step === "round" && s.topic && !s.unchecked) { await sleep(1900); await shot("round going"); }
      /* a tap brings all of it, and the way on is the last to come */
      await sleep(700); await page.mouse.click(w / 2, 14);
      await page.waitForFunction(() => { const k = [...document.querySelectorAll(".flow :is(.shelf, .flow-stands) .key")][0]; return !k || k.getAttribute("aria-disabled") !== "true"; }, null, { timeout: 9000 }).catch(() => hold(false, `${step}: the key never came on`));
      await sleep(1100);
      const is = await page.evaluate(READ);
      await shot(told && told !== "ask" ? `${step} ${told}` : step);
      hold(name !== "support" || step !== "heard", "words like those are read back to them");
      if (ASKS.includes(step) && !["saved", "failed", "denied"].includes(told)) asks.add(step);
      hold(!is.wide, `${step}: wider than the phone`); hold(!is.scrolls, `${step}: the page itself scrolls`);
      hold(is.keys.filter((k) => ["go", "royal"].includes(k.tone)).length <= 1, `${step}: more than one key in colour (${is.keys.map((k) => k.says).join(", ")})`);
      hold(is.keys.every((k) => k.fits), `${step}: the words of a key do not fit on it in one line (${is.keys.filter((k) => !k.fits).map((k) => k.says).join(", ")})`);
      if (step === "round" && s.topic) {
        const { truth } = s.topic, { how, title, counts, dots, stood } = is.round, plain = (x) => x.replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ").trim();
        hold(how === (s.won ? "won" : "lost") && title === (s.unchecked ? "I couldn’t check your points this time" : cameTo(s)), `the boss ends on “${title}” (${how})`);
        /* and where nobody could check them there are no points on the page to stand up (lib/boss-fight.ts) */
        hold(s.unchecked ? !dots && !stood : dots === truth.length && stood === s.covered, `${stood} of ${dots} dots standing for ${s.covered} of ${truth.length}`);
        if (!s.unchecked) {
          const quotes = new Map(body.accuracy.claims.filter((c) => c.verdict === "supported").map((c) => [c.point, c.quote]));
          hold(counts.toLowerCase().startsWith(s.covered === truth.length ? `all ${truth.length} points` : s.covered ? `${s.covered} of ${truth.length} points` : `none of the ${truth.length} points`), `under it “${counts}”`);
          hold(is.points.length === truth.length && is.points.every((r, i) => plain(r.truth) === plain(truth[i]) && r.up === body.accuracy.covered.includes(i)), `the points read “${is.points.map((r) => `${r.up ? "+" : "-"}${r.truth.slice(0, 18)}`).join(" / ")}”`);
          is.points.forEach((r, i) => { const said = quotes.get(i); hold(said ? r.said !== null && plain(said).startsWith(plain(r.said)) : r.said === null, `point ${i + 1} quotes “${r.said}”`); });
          hold(is.wrongs.length === s.wrong.length && s.wrong.every((x) => is.wrongs.some((w) => w.includes(x.quote.slice(0, 20)) && w.includes(x.why.slice(0, 20)))), `what was wrong reads “${is.wrongs.join(" / ")}”`);
        }
      }
      if (step === "round" && !s.topic) { const won = !!body.round && /game(-rush|-interview|-up|-mastered|-plain)?$/.test(name); hold(is.round.how === (won ? "won" : "lost") && is.round.title.length > 0, `the round is ${is.round.how}: “${is.round.title}”`); }
      if (step === "score" && s.asked) hold(is.fact === s.answers, `yesterday's one thing is answered with “${is.fact}”`);
      /* and after a round he has nothing more to say, unless they said a phrase they had saved */
      if (step === "heard" && (s.say || body.round)) hold(is.line === "You said it", `a phrase they had saved is met with “${is.line}”`);
      if (step === "groove" && s.topic) hold(is.gold === !!s.won, `its groove is ${is.gold ? "gold" : "not gold"}`);
      if (step === "score" && s.topic && body.scorable !== false) hold(s.won ? is.under === cameTo(s) : !/^(All points|Won on)/.test(is.under), `under the number: “${is.under}”`);
      if (step === "score") {
        const scored = body.scorable !== false, quiet = name === "support"; const m = body.metrics;
        hold(is.stars === (scored && !quiet ? m.stars : 0) && is.met === is.stars, `${is.stars} stars lit and ${is.met} goals met, of ${m.stars}`);
        hold(is.pins === (quiet ? 0 : m.fillerCount) || !scored, `${is.pins} marks on the line for ${m.fillerCount} fillers`);
        /* a number on every one of them, or on none where they come too thick for it */
        hold(!scored || quiet || !is.numbers.length || (is.numbers.length === m.fillerCount && is.numbers.every((x, i) => x === String(i + 1))), `the line is numbered ${is.numbers.join(", ")} for ${m.fillerCount} fillers`);
        hold(!scored ? is.said.includes(`${m.substance.wordCount} words. It takes 20.`) : body.ethosIndex === null ? !/Your score, \d/.test(is.said) : is.said.includes(`Your score, ${body.ethosIndex} of 1000`), `the score says “${is.said}”`);
        /* what opens the sheet says what is in it: the number over it, whatever else is on the page */
        if (scored && !quiet) { const says = (await page.locator("[data-glance-door]").innerText()).trim(); hold(says === (body.ethosIndex === null ? "What I counted" : `What made ${body.ethosIndex}`), `the way in to it says “${says}”`); }
        if ((SHEET || s.camera) && scored && !quiet) { await page.locator("[data-glance-door]").click(); await sleep(900); await shot("every number");
          /* and down it, a screen at a time */
          if (SHEET) for (let k = 2, more = true; more && k < 8; k++) { more = await page.evaluate(() => { const el = [...document.querySelectorAll("[role=dialog] *")].find((x) => x.scrollHeight > x.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(x).overflowY)); if (!el) return false; const was = el.scrollTop; el.scrollTop += el.clientHeight - 90; return el.scrollTop > was + 4; }); if (more) { await sleep(350); await shot(`every number ${k}`); } }
          if (s.camera) { const saw = page.locator("[data-presence]"); if (await saw.count()) { await saw.scrollIntoViewIfNeeded(); await sleep(300); await shot("what the camera saw"); } hold(((await saw.count()) ? await saw.innerText() : "").includes("720") === !!s.premium, s.premium ? "the camera's number is missing" : "the camera's number is given away"); } hold((await page.locator('[data-row="fillers"] > button > b').innerText()) === String(m.fillerCount), "the sheet counts other fillers"); await page.locator("[data-look=sheet-done]").click(); await sleep(600); }
      }
      if (step === "heard") { const times = [...body.metrics.fillers, ...body.metrics.pauses, ...(body.words ?? []).map((x) => ({ t: x.start }))].map((x) => `${Math.floor(x.t / 60)}:${String(Math.floor(x.t % 60)).padStart(2, "0")}`); hold(is.plays.every((p) => /^Play the same/i.test(p) || times.some((t) => p.includes(t))), `plays a second nothing was counted at (${is.plays.join(", ")})`); }
      if (step === "groove") { const n = (F.repsMode.rows ?? [...F.reps, ...F.extraReps]).filter((r) => r.scorable !== false).length; /* the fixtures' rounds and phrases bring recordings of their own, which this does not count */ hold(s.games || s.say || new RegExp(`recording ${n}\\b`, "i").test(is.groove), `“${is.groove}” for ${n} recordings`); }
      /* The orange key is the way on. Another recording is only ever on it where that is what they are in the middle of (lib/way-on.ts). */
      if (["score", "heard", "groove"].includes(step) && body.scorable !== false) { onward.push([step, is.keys[0]?.says]); hold(is.keys[0]?.tone === "go", `${step}: the first key is ${is.keys[0]?.tone}`); }
      if (name === "support") hold(is.keys.length === 1, `${step}: asks for more than the way home (${is.keys.map((k) => k.says).join(", ")})`);
      if (step === "stripe" && s.days) hold(is.days === String(s.days), `day ${is.days} of ${s.days}`);
      /* from the last press on it until the next page is there, it is the stripe or what comes after it, and never a record they have already seen (on the way to Today the record is what comes after it, lib/result-steps.ts HOME) */
      if (step === "stripe" && seen.includes("groove")) await page.evaluate(() => { window.__back = null; const look = () => { if (document.querySelector("[data-results] [data-groove]")) window.__back = "the record came back after the stripe"; if (location.pathname.startsWith("/rep")) requestAnimationFrame(look); }; look(); });
      /* yes to the reminder, once; everything else is left the quiet way, where there is one */
      const leave = is.keys.findIndex((k) => /^(Done for|Not now|Later|Leave it|Skip)/.test(k.says));
      const last = step === "groove" ? (await C.hold(page), await C.drawn(page)) : null;
      await page.locator(".flow :is(.shelf, .flow-stands) .key").nth(step === "reminder" && told === "ask" ? 0 : Math.max(leave, 0)).click({ timeout: 5000 }).catch(() => hold(false, `${step}: could not go on`));
      /* home from the record: the same one, in the same place, seen once (components/press/carry.ts). Half a minute at the most, as below */
      if (last && (await page.waitForFunction((step) => window.__carried || document.querySelector("[data-results]")?.dataset.step !== step, step, { timeout: 33_000 }).then(() => page.evaluate(() => window.__carried), () => false))) {
        for (const ms of [0, 90, 200]) {
          await C.at(page, ms); const now = await C.drawn(page), by = C.apart(last.record[0]?.box, now.record[0]?.box);
          /* on a computer it is in the middle on its own page and at the right on Today, so it goes across, from where it was, and there is one of it the whole way (scripts/check-computer.mjs) */
          hold(now.record.length === 1 && (by < 1 || (ms > 0 && (page.viewportSize()?.width ?? 0) >= 900)), `${ms} ms into Today there ${now.record.length === 1 ? "is one record" : `are ${now.record.length} records`}, ${by} px from where it was`);
          await shot(`home ${ms} ms`);
        }
      }
      if (last) await C.letGo(page).catch(() => {});
      /* a dev server can take half a minute to build the page they are going to, and until it is there this one stays */
      for (let k = 0; k < 110; k++) { await sleep(300); const now = await mark(); if (now !== was && (s.push === "hang" || !/saving/.test(now ?? ""))) break; }
      const back = await page.evaluate(() => window.__back ?? null).catch(() => null); hold(!back, back);
    }
    onward.forEach(([at, says], i) => { const want = i === onward.length - 1 && s.lastKey ? s.lastKey : "Continue"; hold(says === want, `${at}: the orange key says “${says}”, not “${want}”`); });
    hold(asks.size <= 1, `${[...asks].join(" and ")} asked on the way out`);
    if (name === "support") hold(seen.join() === "score", `after the support line: ${seen.join(", ")}`);
    /* the record is only ever a page of its own where something was won */
    const wins = !!(s.wins ?? s.won); hold(seen.includes("groove") === wins, wins ? "what it won is never said" : "there is a page about the record, and nothing was won");
    if (s.sells || name === "save") hold(seen.includes(s.sells ? "since" : "save"), `${s.sells ? "since day one" : "the save wall"} never came: ${seen.join(", ")}`);
    if (s.topic) { const scored = body.scorable !== false; hold(seen.includes("round") === scored && !seen.includes("heard"), `after a boss: ${seen.join(", ")}`); }
    if (body.round) hold(seen[0] === "round" && seen[1] === "score", `after a round: ${seen.join(", ")}`);
    await sleep(700); hold(!(await page.$("[data-results]")), "never got home");
  } catch (e) { hold(false, e.message.split("\n")[0]); await shot("stuck").catch(() => {}); }
  for (const x of new Set(said)) if (!(s.push && /api\/push/.test(x))) wrong.push(`${at}: ${x}`);
  await context.close();
}

/**
 * The wait: the server has the recording and its words, and is not heard from again. It
 * is never still, its title never changes, it never counts the ums, the cross is on it from
 * the first second and goes, and after a while it says that they may. Words the support line
 * comes up for bring it up here.
 */
async function wait(name, { w, h, theme, at }) {
  F.repsMode.rows = null; F.extraReps.length = 0; F.testerMode.tester = false; F.session.user.is_anonymous = false; F.gamesMode.on = false; F.sayMode.on = false;
  const { context, page, said } = await phone(browser, { w, h, theme, scale: 1.5 });
  const heavy = name === "wait-support";
  const shot = async (n) => { const file = `${DIR}${name}-${w}-${theme}-${String(shots.length).padStart(3, "0")}-${n}.png`; await page.screenshot({ path: file }); shots.push({ file, name: `${at} ${n}` }); };
  const hold = (ok, what) => { if (!ok) wrong.push(`${at}: ${what}`); };
  const m = A.metrics;
  const early = { durationS: m.durationS, transcript: heavy ? HEAVY : A.transcript, words: heavy ? [] : A.words, wordCount: m.wordCount ?? m.substance?.wordCount ?? 121, wpm: m.wpm, fillerCount: m.fillerCount, fillers: m.fillers, scorable: true, reads: true };
  await context.addInitScript((early) => {
    const real = window.fetch.bind(window), enc = new TextEncoder();
    window.fetch = (input, init) => (/\/api\/analyze\b/.test(typeof input === "string" ? input : (input.url ?? input.href)) ? Promise.resolve(new Response(new ReadableStream({ start(c) { [{ stage: "received" }, { stage: "transcribing" }].forEach((l) => c.enqueue(enc.encode(`${JSON.stringify(l)}\n`))); setTimeout(() => c.enqueue(enc.encode(`${JSON.stringify({ stage: "measured", early })}\n`)), 2500); } }), { status: 200, headers: { "Content-Type": "application/x-ndjson" } })) : real(input, init));
  }, early);
  const look = () => page.evaluate(async () => {
    const hair = document.querySelector(".reads"), left = () => (hair?.isConnected ? hair.getBoundingClientRect().left : 0), from = left();
    await new Promise((r) => setTimeout(r, 1300));
    const shown = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; };
    return { moved: Math.abs(left() - from) > 2, says: [...document.querySelectorAll(".wait-says p")].filter(shown).map((p) => p.innerText.trim()).join(" "), title: document.querySelector(".wait .topic")?.innerText ?? "", out: [...document.querySelectorAll(".flow-bar .ico")].filter(shown).map((k) => k.getAttribute("aria-label") ?? ""), marked: document.querySelectorAll(".wait-words [data-caught], .wait-words .um").length, words: document.querySelector(".wait-words p")?.innerText ?? "" };
  });
  try {
    await recorded(page, undefined, said);
    const t0 = Date.now(), until = async (s) => { while (Date.now() - t0 < s * 1000) await sleep(80); };
    if (heavy) {
      await page.waitForSelector("[data-look=support-sheet]", { timeout: 9000 }).catch(() => hold(false, "the support line waits for the score")); await sleep(900); await shot("support");
      hold(!(await page.$(".wait-words p")), "words like those are shown back to them");
      await page.locator("[data-look=support-sheet] .key").last().click(); await sleep(700);
    }
    const lines = [];
    for (const s of [7, 15, 20, 25, 30]) { await until(s); const is = await look(); lines.push(is.says); if (s !== 25) await shot(`${s}s`); hold(is.moved, `stands still at ${s} s`); hold(!is.marked && !/\d+ (um|filler)s?\b/.test(is.says), `the ums are counted at ${s} s (${is.says})`); hold(heavy ? !is.words : is.words.length > 40, `${heavy ? "" : "none of "}their words at ${s} s`); hold(is.title === "Scoring your recording", `its title is “${is.title}” at ${s} s`); hold(is.out.length === 1 && /Today/.test(is.out[0]), `no way off it at ${s} s (${is.out.join(", ")})`); }
    hold(lines.some((l) => /Go if you like/.test(l)) && new Set(lines).size > 1, `never says that they may go (${lines.join(" | ")})`);
    await page.locator(".flow-bar .ico").click();
    hold(await page.waitForFunction(() => location.pathname === "/", null, { timeout: 25_000 }).then(() => true, () => false), "its way off goes nowhere");
  } catch (e) { hold(false, e.message.split("\n")[0]); await shot("stuck").catch(() => {}); }
  for (const x of new Set(said)) wrong.push(`${at}: ${x}`);
  await context.close();
}

/** A recording opened from the Log, and a word pressed in it. */
async function stored(name, { w, h, theme, at }) {
  const [kind, which] = [name.split("-")[0], name.slice(name.indexOf("-") + 1)];
  F.repsMode.rows = null; F.testerMode.tester = false; F.session.user.is_anonymous = false; F.extraReps.length = 0; F.savedWordsMode.rows = []; F.gamesMode.on = false; F.sayMode.on = false;
  const row = kind === "word" ? STORED.coached : STORED[which];
  if (row) F.extraReps.push(row);
  F.resetPlan();
  const { context, page, said } = await phone(browser, { w, h, theme, scale: 1.5 });
  if (which === "video") F.profile.premium = true;
  /* they have said yes to the services, so a word can be asked about before anybody presses it */
  if (kind === "word") await context.addInitScript(() => { for (const k of ["sb-supabase-auth-token", "sb-supabase.local-auth-token"]) { const kept = JSON.parse(localStorage.getItem(k) ?? "null"); if (kept?.user) localStorage.setItem(k, JSON.stringify({ ...kept, user: { ...kept.user, user_metadata: { ...kept.user.user_metadata, ai_consent: { v: 1, at: "2026-12-01T00:00:00Z" } } } })); } });
  const shot = async (n, fullPage = false) => { const file = `${DIR}${name}-${w}-${theme}-${String(shots.length).padStart(3, "0")}-${n}.png`; await page.screenshot({ path: file, fullPage }); shots.push({ file, name: `${at} ${n}` }); };
  const hold = (ok, what) => { if (!ok) wrong.push(`${at}: ${what}`); };
  const wav = sound();
  let away = which === "lost";
  await context.route("**/api/audio**", (r) => (away ? r.fulfill(F.json({ error: "The recording didn’t load. Try again." }, 502)) : /\/sound$/.test(r.request().url()) ? (which === "broken" ? r.fulfill({ body: "not a sound", contentType: "audio/wav" }) : hand(r, wav)) : r.fulfill(F.json({ url: `${BASE}/api/audio/sound` }))));
  await context.route("**/api/recordings/**", (r) => r.fulfill(F.json({ ok: true })));
  if (which === "failed" && kind === "stored") await context.route("**/rest/v1/reps**", (r) => r.abort());
  if (which === "loading" && kind === "stored") await context.route("**/rest/v1/reps**", async (r) => { await sleep(15_000); await r.abort().catch(() => {}); });
  if (kind === "word") {
    const answer = WORDS[which];
    await context.route("**/api/words", async (r) => { if (answer === "consent") return r.fulfill(F.json({ error: "x", aiConsent: true }, 428)); return r.fulfill(typeof answer === "number" ? F.json({}, answer) : F.json(answer)); });
    if (which === "unsaved") await context.route("**/rest/v1/saved_words**", (r) => (r.request().method() === "POST" ? r.abort() : r.fallback()));
  }
  try {
    const there = which === "loading" && kind === "stored" ? "[data-stored=waits]" : which === "failed" && kind === "stored" ? "main [role=alert]" : which === "missing" ? "[data-missing]" : '[data-stored=""]';
    for (let i = 0; ; i++) {
      try { await page.goto(`${BASE}/rep/${row?.id ?? (which === "missing" ? "nope" : "rep-22")}`, { waitUntil: "domcontentloaded" }); await page.waitForSelector(there, { timeout: 15_000 }); break; } catch (e) { if (i === 2) throw e; said.length = 0; await sleep(3000); }
    }
    await sleep(1300);
    if (which === "support" && kind === "stored") {
      hold(!!(await page.$("[data-look=support-sheet]")), "the support line never comes up"); await shot("sheet"); await page.locator("[data-look=support-sheet] .key").last().click(); await sleep(700);
      const is = await page.evaluate(() => { const d = document.querySelector("[data-stored]"); return { won: d.querySelectorAll(".stars, [data-star], [data-um], [data-word-mark], [data-band-word]").length, again: d.querySelectorAll('a[href^="/lessons/"]').length, says: d.innerText.replace(/\s+/g, " ") }; });
      hold(!is.won, "stars or ums are counted at them"); hold(!is.again, "the practice is offered to them again"); hold(!/best yet|over your usual|under your usual|next star|slips?\b|Match|How it came across/i.test(is.says), `it is marked (${is.says.slice(0, 160)})`);
    }
    const wide = (await page.evaluate(READ)).wide;
    hold(!wide, "wider than the phone");
    if (kind === "stored") await shot(which, !!row);
    if (row && kind === "stored") {
      const says = await page.evaluate(() => ({ number: document.querySelector("[data-stored]").innerText, fillers: document.querySelector('[data-row="fillers"] > button > b')?.innerText }));
      if (row.ethos_index !== null) hold(says.number.includes(String(row.ethos_index)), `never says ${row.ethos_index}`);
      if (row.scorable) hold(says.fillers === String(row.filler_count), `says ${says.fillers} fillers of ${row.filler_count}`);
    }
    /* the record is lit until it is asked for its sound, and then it says what became of it, with a way to ask again */
    if (which === "broken") { await page.locator(".take-record .tr-disc").click(); await page.waitForSelector(".take-record .tr-none", { timeout: 9000 }).catch(() => {}); await sleep(300); await shot("pressed"); hold(/didn’t load. Try again/.test(await page.locator(".take-record").innerText()) && (await page.locator(".take-record button.tr-disc").count()) === 0, "a sound that will not play has a key that does nothing"); }
    /* one that is only out of reach is never said to have no sound, and it is lit once its link is there */
    if (which === "lost") {
      const under = () => page.locator(".take-record").innerText();
      hold(/didn’t load. Try again/.test(await under()) && !/No sound/.test(await under()), `a link that did not come says “${(await under()).replace(/\s+/g, " ")}”`);
      await page.locator(".take-record .try-again").click(); await sleep(900); await shot("still nothing"); hold(/Still nothing/.test(await under()), "tried twice, it says the same again");
      away = false; await page.evaluate(() => window.dispatchEvent(new Event("online"))); await sleep(1400); await shot("there"); hold((await page.locator(".take-record button.tr-disc").count()) === 1, "its link is there and the record cannot be pressed");
    }
    if (which === "deleted") {
      await page.locator("[data-delete]").scrollIntoViewIfNeeded(); await page.locator("[data-delete] button").click(); await sleep(600); await shot("asked");
      await page.locator("[role=alertdialog] .key, [role=dialog] .key").first().click();
      /* it is of something that is not there any more: the Log is, with a way to take it back */
      hold(await page.waitForFunction(() => location.pathname === "/history", null, { timeout: 25_000 }).then(() => true, () => false), "its page stays when it is gone");
      await page.waitForSelector("[data-strip=undo]", { timeout: 9000 }).catch(() => hold(false, "nothing says it is gone")); await sleep(700); await shot("deleted");
    }
    if (kind === "word") {
      /* an um and a restart open nothing: they are played where they stand, and lit while they sound */
      if (which === "um" || which === "restart") {
        const chip = `.words [data-word-mark=${which === "um" ? "filler" : "restart"}]`;
        if (which === "restart") hold((await page.locator(chip).count()) === A.metrics.repairCount, `${await page.locator(chip).count()} restarts marked of ${A.metrics.repairCount}`);
        await page.locator(`${chip}[role=button]`).first().click(); await page.waitForSelector(`${chip}[data-now]`, { timeout: 6000 }).catch(() => hold(false, `the ${which} they pressed never lights`)); await shot(which);
      }
      /* a word that is right as it is, and one nobody could answer for, has no line under it: only his own pair has, which came with the recording */
      else if (["keep", "failed", "consent"].includes(which)) { await shot(which); hold((await page.locator(".words [data-better]").count()) === 1, "a word with no better one is underlined"); hold(!(await page.$("[role=dialog]")), "something came up by itself"); }
      /* the first that is underlined is a word of theirs, and the second a phrase he has a better way to say already */
      else { await page.waitForFunction(() => document.querySelectorAll(".words [data-better]").length > 1, null, { timeout: 6000 }).catch(() => hold(false, "a word with a better one is never underlined")); if (which === "swap") await shot("lines"); await page.locator(".words [data-better]").nth(which === "phrase" ? 1 : 0).click(); await page.waitForSelector("[role=dialog] .word-line .key", { timeout: 6000 }); await sleep(900); await shot(which); }
      if (["saved", "unsaved"].includes(which)) { await page.locator("[role=dialog] li [aria-pressed=false]").first().click(); await sleep(900); await shot(`${which} pressed`); hold(which === "saved" ? (await page.locator("[role=dialog] li [aria-pressed=true]").count()) === 1 : (await page.locator("[role=dialog] [role=alert]").count()) === 1, `a save that ${which === "saved" ? "worked does not say so" : "failed does not say so"}`); }
    }
  } catch (e) { hold(false, e.message.split("\n")[0]); await shot("stuck").catch(() => {}); }
  for (const x of new Set(said)) if (!(kind === "word" && /500|api\/words|RSC payload/.test(x)) && !(which === "lost" && /502/.test(x))) wrong.push(`${at}: ${x}`);
  await context.close();
}

for (const [w, h] of SIZES) for (const theme of THEMES) for (const name of scenes) await { walk, wait, stored, word: stored }[all[name]](name, { w, h, theme, at: `${name}${SIZES.length > 1 ? ` ${w}` : ""}${THEMES.length > 1 ? ` ${theme}` : ""}` });
if (shots.length) await sheet(browser, shots, `${DIR}sheet.png`, Math.min(8, shots.length));
await browser.close();
for (const x of [...new Set(wrong)]) console.log(`WRONG  ${x}`);
console.log(`${shots.length} pictures, ${DIR}sheet.png. ${wrong.length ? `${new Set(wrong).size} wrong.` : "Every number on them is the recording's."}`);
process.exit(wrong.length ? 1 : 0);
