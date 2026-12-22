/**
 * The results after a take, photographed and counted (DECISIONS #427):
 * Timothy's "so much to read" (7 Nov) as a number on every screen.
 *
 * Walks a take to its results and shoots every beat after it, full page
 * and one phone screen at a time, printing the visible words on each.
 * Say it better's proof token (#509) is the glance's one piece outside
 * the count: the attribute it is drawn with is read from lib/glance.ts
 * (OUTSIDE_CEILING), its words are left out of the ceiling and printed on
 * their own, and only one such piece may stand.
 * It reads whichever results the server has: the old three-step walk
 * (The score, The numbers, Your words) or the glance and its door (The
 * whole recording). On the glance it also asserts the rules the glance is
 * held to: at most 25 visible words (named exceptions at their own
 * ceiling), no scroll, exactly one filled tap (`.tap` since #459; it
 * counted the terracotta fill), at most one moment
 * chip, and the tap live from the first frame.
 *
 *   NEXT_DIST_DIR=.next-glance NEXT_PUBLIC_SUPABASE_URL=http://supabase.local \
 *     NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3661
 *   LOOK_BASE=http://localhost:3661 node scripts/look-glance.mjs after lesson
 *   LOOK_BEST=1 node scripts/look-glance.mjs after best
 *   LOOK_FRESH=1 node scripts/look-glance.mjs after first
 *
 * Variants: lesson (The cold open, practice 1 of 3), lesson3 (its last
 * practice, the first two taken earlier today: the lesson's ending, and
 * its exit; LOOK_PLAN=code for Premium), daily (Today's card, Pausing),
 * unscored (12 words), short (P3: the same 12 words on Today's practice,
 * an "um" at 0:02, stored: "12 of 20 words", no slip goals, the streak
 * line, and on Every number no score out of 100, "Length 9s" and the
 * ledger line), short-guest (the same take sent with no session, so never
 * stored: no streak line), game (a Q&A round), game0 (a Q&A round too short
 * to score: no star, no XP, #510), capped (a free account's
 * fourth take today, its three scored ones earlier: #514's 3 a day, and
 * its Premium door opened to the paywall), capped-early (the same on the
 * account's second day, before the door: its grey line), tester, best
 * (LOOK_BEST=1), first (LOOK_FRESH=1),
 * video (a Premium Voice + Video take, with Presence 72 since 68), boss,
 * upload, rules (#491: the first take under #476's pause rules against
 * a stored take scored before them, its note under the delta), repair
 * (closure.md row 14: spoke five days, missed yesterday, and this is
 * today's first take of 20+ words: the tap reads "One more", "Done for
 * today" stands under it and the stone line "One more keeps a 5-day
 * streak alive" under that, its words riding on the ceiling. Its page
 * runs on the first Wednesday after lib/streak.ts REPAIR_FROM, read from
 * the file, at 19:30 Melbourne),
 * comeback (#535: three days since the last take, so "3 coins for coming
 * back" holds the earned slot), firsts (#538: the first full minute in
 * that slot), plateau (#538: five takes under the line, and Demos says
 * what moved),
 * pauses-between, pauses-mid, pauses-dead (the reel's honest wins, build
 * 6: the pause record on Today's Pausing card counts the pauses between
 * sentences that landed, so mid-sentence, dead and filled ones break
 * none; asserted on the sheet),
 * baseline-rushing, baseline-freezing, baseline-flat (the reel's honest
 * wins, build 2: an account's first scored recording, The baseline
 * opened as the introduction opens it, with that concern answered in the
 * introduction and the reminder ask showing; Demos's line leads "You said
 * rushing:" and the take is held to GLANCE_WORDS_FIRST plus the ask's
 * own words; baseline-fillers keeps the take's own line).
 *
 * The #427 review added: every glance's bands (no gap over 64 between
 * the header's back and the shelf at 390x844, reported elsewhere), the
 * door wholly above the shelf, no back while "How did that feel?" is
 * asked, and playback started in the sheet stopping with it.
 * Sizes: LOOK_SIZES, default "390x844-light,390x844-dark,375x667-light".
 * Shots: LOOK_OUT, default docs/look/results-lighter/, as
 * <tag>-<variant>-<size>-<beat>-<s0|full>.png, and a JSON report of every
 * count beside them. LOOK_STRIP=1 adds the sheet's rise as a strip (0,
 * 80, 160, 240, 400ms); LOOK_LAND=1 (LOOK_LAND_H, default 300, for Demos's hop and nod, #547) shoots the glance's top as the stars
 * land over their goals (#504); LOOK_BLUR=7 blurs the glance for the
 * squint test. LOOK_PROOF=0 empties the coach's pairs, so no proof
 * token stands (#509). Every lit goal must be one the served take meets and
 * every open one one it misses (#504 review). LOOK_SOUND=1 logs the
 * notes the glance starts (#505); LOOK_SOUND=off does it with Settings'
 * Sound off and fails on any note; both fail a note before the Record tap,
 * and (the YAY wave, the mic rule) any note between Record's press and
 * Stop's. Buffers are counted too (the hiss's noise, `air`'s layer; the
 * one-sample primer is not a sound).
 * LOOK_HAPTIC=1 (the YAY wave) turns Haptics on, logs every vibration an
 * Android phone would feel against the glance's first frame, and fails a
 * pulse more than 20 ms from the onset of a note as the ear gets it (the
 * kit's output-latency lead put back), or any pulse between Record's own
 * press and Stop's; each pulse's nearest star landing frame is printed
 * beside it. LOOK_HAPTIC=off does it with Haptics off and fails on any.
 */
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CJS ?? "/opt/node-tools/node_modules/playwright");
/* The repair keeps no day before it shipped (lib/streak.ts REPAIR_FROM):
   its variant's "today" is the first Wednesday whose Tuesday is on or
   after it, set before the fixtures load. */
const REPAIR_FROM = /export const REPAIR_FROM = "(\d{4}-\d{2}-\d{2})";/.exec(readFileSync(new URL("../lib/streak.ts", import.meta.url), "utf8"))?.[1] ?? "2026-11-28";
if (["repair", "comeback"].includes(process.argv[3]) && !process.env.LOOK_TODAY) {
  const d = new Date(`${REPAIR_FROM}T12:00:00Z`);
  while (d.getUTCDay() !== 2) d.setUTCDate(d.getUTCDate() + 1);
  d.setUTCDate(d.getUTCDate() + 1);
  process.env.LOOK_TODAY = d.toISOString().slice(0, 10);
}
/* The baseline variants are an account's first recording: nothing stored yet. */
if ((process.argv[3] ?? "").startsWith("baseline-")) process.env.LOOK_FRESH = "1";
const F = await import("./look-fixtures.mjs");
/* The page's clock for a variant shot on another day than this one: 19:30 Melbourne that day. */
const CLOCK = process.env.LOOK_TODAY ? new Date(`${process.env.LOOK_TODAY}T19:30:00+11:00`) : null;
/* The glance's named piece outside its ceiling (#509), by the name lib/glance.ts gives it. */
const OUTSIDE = /export const OUTSIDE_CEILING = "([a-z-]+)";/.exec(readFileSync(new URL("../lib/glance.ts", import.meta.url), "utf8"))?.[1];
if (!OUTSIDE) throw new Error("lib/glance.ts names no OUTSIDE_CEILING");

const TAG = process.argv[2] ?? "after";
const VARIANT = process.argv[3] ?? "lesson";
const BASE = process.env.LOOK_BASE ?? "http://localhost:3661";
const OUT = (process.env.LOOK_OUT ?? new URL("../docs/look/results-lighter/", import.meta.url).pathname).replace(/\/?$/, "/");
const SIZES = (process.env.LOOK_SIZES ?? "390x844-light,390x844-dark,375x667-light").split(",").map((s) => {
  const [wh, theme] = s.split("-");
  const [w, h] = wh.split("x").map(Number);
  return { w, h, theme, name: s };
});
const BLUR = Number(process.env.LOOK_BLUR ?? 0);
/** The words of the goals under the stars (#504), as the camera counts words. */
const STAR_GOAL_WORDS = () => {
  const g = document.querySelector("main [data-star-goals]");
  if (!g) return 0;
  let t = "";
  const w = document.createTreeWalker(g, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) if (!w.currentNode.parentElement?.closest(".sr-only")) t += ` ${w.currentNode.nodeValue}`;
  return t.split(/\s+/).filter((x) => /[A-Za-z0-9]/.test(x)).length;
};
const STRIP = process.env.LOOK_STRIP === "1";
const LAND = process.env.LOOK_LAND === "1";
/* LOOK_SOUND=1 (#505): every oscillator the page starts is logged, and
   after the glance the sounds it played are printed as clusters (when,
   after the glance's first frame, and the notes' fundamentals), so the
   stars' dings, the payout and the moment can be checked on the clock. */
const SOUND = process.env.LOOK_SOUND === "1" || process.env.LOOK_SOUND === "off" || process.env.LOOK_HAPTIC === "1" || process.env.LOOK_HAPTIC === "off";
/* LOOK_SOUND=off (#505 review): the same log with Settings' Sound off,
   which must start no note at all; either way no note may start before
   the Record tap, the first gesture the page is given. */
const SOUND_OFF = process.env.LOOK_SOUND === "off";
/* LOOK_HAPTIC=1 / off: every vibration logged (Haptics on, or off and
   none allowed). Haptics are felt on the sounds' clock, so it logs the
   notes too. */
const HAPTIC = process.env.LOOK_HAPTIC === "1" || process.env.LOOK_HAPTIC === "off";
const HAPTIC_OFF = process.env.LOOK_HAPTIC === "off";
/** A haptic lands within this of its sound's onset (plan.md 5.5). */
const HAPTIC_SYNC_MS = 20;
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const failures = [];
const fail = (msg) => {
  failures.push(msg);
  console.log(`FAIL  ${msg}`);
};

/* ---- the take each variant scores ------------------------------------- */
const A = F.analyzeBody;
const UNSCORED_WORDS = F.LIVE_WORDS.slice(0, 12);
/*
 * rules (#491): the first take scored under #476's pause rules, against
 * a newest stored take scored before them. Its Pause is the fixture's
 * real-shaped reply's (26 stored, 73 now) and its Index sits 71 over the
 * stored one, as #476's replay found; the answer says it was scored
 * under #476 (`pauseRules`).
 */
const RULES_LAST = F.reps[F.reps.length - 1];
let RULES_PREV = RULES_LAST.ethos_index;
if (VARIANT === "rules") {
  const pts = (s) => Math.round((Math.max(0, Math.min(100, s)) / 100) * 150);
  const was = RULES_LAST.dimensions.tier1.pause;
  RULES_PREV = RULES_LAST.ethos_index - pts(was) + pts(26);
  RULES_LAST.ethos_index = RULES_PREV;
  RULES_LAST.dimensions = { ...RULES_LAST.dimensions, tier1: { ...RULES_LAST.dimensions.tier1, pause: 26 } };
}
const bodies = {
  lesson: () => A,
  lesson3: () => ({ ...A, previousIndex: 662, ethosIndex: 689 }),
  daily: () => A,
  tester: () => A,
  best: () => A,
  first: () => ({ ...A, previousIndex: null }),
  capped: () => ({ ...A, coach: null, ethosIndex: null, judged: { ran: false, unlimited: false, remaining: 0, capped: true } }),
  "capped-early": () => ({ ...A, coach: null, ethosIndex: null, judged: { ran: false, unlimited: false, remaining: 0, capped: true } }),
  unscored: () => ({
    ...A,
    transcript: "So the thing about habits is, um, they compound. You do",
    words: UNSCORED_WORDS,
    metrics: {
      ...A.metrics,
      durationS: 9, wordCount: 12, wpm: 80, fillerCount: 1, fillersPerMin: 6.7,
      fillers: [A.metrics.fillers[0]], fillerCounts: { um: 1 }, topFiller: "um",
      repairCount: 0, repairsPerMin: 0, pauses: [], heldPauses: 0, composedPauses: 0, midSentencePauses: 0, stars: 0,
      substance: { wordCount: 12, distinctRatio: 0.92, repeatShare: 0 },
    },
    coach: null, ethosIndex: null, scorable: false, pauseHeadline: null,
  }),
  /* P3 (one story for a take too short to score): the unscored take on
     Today's practice, stored as the server stores it, and the same take
     with no session behind it, which the server never stores. */
  short: () => bodies.unscored(),
  "short-guest": () => ({ ...bodies.unscored(), repId: null }),
  game: () => ({
    ...A,
    mode: "game",
    round: {
      game: "qa", v: 1, level: 1, cap: 90, durationS: 62, stoppedBy: "you", lastWord: 61.4, stars: 2, scorable: true, counted: true, best: 22,
      cutIns: [{ at: 17.2, line: "Says who?", gap: 1.2, gapFrom: 17.4, gapTo: 18.6, verdict: "held", fillerAt: null, fillerWord: null, cleanAfter: 22, spokeAfter: 30 }],
    },
  }),
  /* #510: a Q&A round too short to score: no star, so the round card in
     the sheet carries no XP line (the server answers xp 0). */
  game0: () => ({
    ...bodies.unscored(),
    mode: "game",
    mods: ["interrupt"],
    xpMultiplier: 2,
    xp: 0,
    round: {
      game: "qa", v: 1, level: 1, cap: 90, durationS: 9, stoppedBy: "you", lastWord: 8.6, stars: 0, scorable: false, counted: false, best: 22,
      cutIns: [{ at: 4.2, line: "Says who?", gap: 0.6, gapFrom: 4.4, gapTo: 5.0, verdict: "held", fillerAt: null, fillerWord: null, cleanAfter: 3, spokeAfter: 4 }],
    },
  }),
  video: () => ({ ...A, captureMode: "video", previousPresence: 680 }),
  boss: () => ({
    ...A,
    mode: "boss",
    accuracy: { score: 72, coverage: 0.75, covered: ["a", "b", "c"], missed: ["The fourth point"], confidentlyWrong: 0, claims: [] },
  }),
  upload: () => A,
  rules: () => ({ ...A, pauseRules: 476, tier1: { ...A.tier1, pause: 73 }, previousIndex: RULES_PREV, ethosIndex: RULES_PREV + 71 }),
  repair: () => A,
  comeback: () => A,
  firsts: () => A,
  plateau: () => A,
  /* The first scored recording: no score before it. Rushing's take runs at
     184 words a minute, over the zone the plan named. */
  "baseline-rushing": () => ({ ...A, previousIndex: null, metrics: { ...A.metrics, wpm: 184 } }),
  "baseline-freezing": () => ({ ...A, previousIndex: null }),
  "baseline-flat": () => ({ ...A, previousIndex: null }),
  "baseline-fillers": () => ({ ...A, previousIndex: null }),
  /* The pause record (the reel's honest wins, build 6) on Today's Pausing
     card, against the fixtures' most of 3 between sentences (5 with the
     mid-sentence ones): 4 between sentences breaks it; 2 between and 4
     mid-sentence, which the old count called 6 and a record, does not. */
  "pauses-between": () => ({
    ...A,
    pauseHeadline: "4 pauses between sentences.",
    metrics: {
      ...A.metrics,
      heldPauses: 4, composedPauses: 4, midSentencePauses: 0,
      pauses: [2.1, 18, 33, 47].map((t, i) => ({ t, len: 1.2 + i * 0.1, kind: "pre", verdict: i === 0 ? "opening" : "landing" })),
    },
  }),
  "pauses-mid": () => ({
    ...A,
    pauseHeadline: "You paused mid-sentence 4 times and between sentences twice. Pause where a full sentence ends.",
    metrics: {
      ...A.metrics,
      heldPauses: 6, composedPauses: 2, midSentencePauses: 4,
      pauses: [
        { t: 2.1, len: 1.2, kind: "pre", verdict: "opening" },
        ...[12, 20, 29, 37].map((t) => ({ t, len: 1, kind: "mid", verdict: "hesitation" })),
        { t: 47, len: 1.3, kind: "pre", verdict: "landing" },
      ],
    },
  }),
  /* The review of build 6: four pauses before a sentence, but two ran
     past 3.5 seconds and one had an um next to it, so one landed and no
     record breaks. */
  "pauses-dead": () => ({
    ...A,
    pauseHeadline: "1 pause between sentences. Two ran past 3.5 seconds.",
    metrics: {
      ...A.metrics,
      heldPauses: 4, composedPauses: 4, midSentencePauses: 0,
      pauses: [
        { t: 2.1, len: 1.2, kind: "pre", verdict: "opening" },
        { t: 18, len: 4.5, kind: "pre", verdict: "dead" },
        { t: 33, len: 5, kind: "pre", verdict: "dead" },
        { t: 47, len: 1, kind: "pre", verdict: "filled", note: "" },
      ],
    },
  }),
};
/* What the sheet must say of the pause record on each pause variant. */
const PAUSE_RECORD = { "pauses-between": true, "pauses-mid": false, "pauses-dead": false }[VARIANT];
/* The concern each baseline variant answered in the introduction (content/portfolio.ts PAINS). */
const BASELINE_PAIN = { "baseline-rushing": ["rushing", "rushing"], "baseline-freezing": ["freezing", "freezing"], "baseline-flat": ["flat", "sounding flat"], "baseline-fillers": ["fillers", "fillers"] }[VARIANT] ?? null;
/* repair (closure.md row 14): the three weeks' last five takes, re-dated
   to the five days before yesterday (a run of five, Thursday to Monday),
   yesterday missed, and the take stored today on the reps reads once the
   server has it, scorable as its transcript is (look-fixtures withSubstance). */
const REPAIR_RUN = 5;
/* comeback (#535): the fixture's whole history, moved so its last take
   was three days ago: the streak is gone and no repair is open, so
   today's first take is a comeback and nothing else. Against the whole
   history its take levels nothing up, so the comeback's line holds the
   earned slot. */
if (VARIANT === "repair") {
  const day = (n, h = 18) => new Date(CLOCK.getTime() - n * 86_400_000 + (h - 19) * 3_600_000 - 30 * 60_000).toISOString();
  F.repsMode.rows = F.reps.slice(-REPAIR_RUN).map((r, i) => ({ ...r, created_at: day(REPAIR_RUN + 1 - i) }));
}
/* firsts (#538): two short takes at 700 before this one, so its 62
   seconds are the first full minute and no best outranks it. plateau (#538): a line of 720, then four takes
   under it at 6 fillers a minute; this one under it too, at 3.9. */
if (VARIANT === "firsts") {
  /* Records it cannot pass: 700, four pauses between sentences, 1 filler in 45 seconds. */
  const pauses = [5, 15, 25, 35].map((t) => ({ t, len: 1.2, kind: "pre" }));
  F.repsMode.rows = F.reps.slice(-2).map((r) => ({ ...r, duration_s: 45, ethos_index: 700, pauses, filler_count: 1 }));
}
if (VARIANT === "plateau") {
  const scores = [720, 720, 720, 700, 698, 696, 694];
  F.repsMode.rows = F.reps.slice(-scores.length).map((r, i) => ({ ...r, ethos_index: scores[i], filler_count: 6, duration_s: 60, mode: "daily" }));
}
if (VARIANT === "comeback") {
  const last = Math.max(...F.reps.map((r) => Date.parse(r.created_at)));
  const shift = CLOCK.getTime() - 3 * 86_400_000 - last;
  F.repsMode.rows = F.reps.map((r) => ({ ...r, created_at: new Date(Date.parse(r.created_at) + shift).toISOString() }));
}
if (!bodies[VARIANT]) throw new Error(`unknown variant ${VARIANT}`);
/* capped (#514): a free account's fourth take today, so today already
   holds its three scored ones (09:12, 09:52, 10:47). capped-early: the
   same on the account's second day (one take yesterday), so fewer than
   PRO_MOMENT_DAYS days are spoken and the line under the hero is grey. */
if (VARIANT.startsWith("capped")) {
  const at = (min) => new Date(new Date(F.TODAY_REP.created_at).getTime() + min * 60000).toISOString();
  F.extraReps.push(
    { ...F.TODAY_REP, id: "capped-2", client_id: "capped-2", created_at: at(40), ethos_index: 671 },
    { ...F.TODAY_REP, id: "capped-3", client_id: "capped-3", created_at: at(95), ethos_index: 668 }
  );
  if (VARIANT === "capped-early") F.repsMode.rows = [{ ...F.TODAY_REP, id: "capped-y", client_id: "capped-y", created_at: at(-24 * 60), ethos_index: 640 }];
}
const premium = ["game", "game0", "video"].includes(VARIANT) || process.env.LOOK_PLAN === "code";
/* lesson3: the lesson's first two practices, taken earlier today, so the
   last practice is the lesson's ending ("Lesson done: 6, 4, 4 fillers"). */
if (VARIANT === "lesson3") {
  const at = (min) => new Date(new Date(F.TODAY_REP.created_at).getTime() + min * 60000).toISOString();
  const fillers = (n) => Array.from({ length: n }, (_, k) => ({ word: k % 2 ? "like" : "um", t: 2.7 + k * 9.1 }));
  F.extraReps.push(
    { ...F.TODAY_REP, id: "lesson3-p1", client_id: "lesson3-p1", lesson_id: "lesson:the-cold-open:1", created_at: at(0), filler_count: 6, fillers: fillers(6), ethos_index: 650 },
    { ...F.TODAY_REP, id: "lesson3-p2", client_id: "lesson3-p2", lesson_id: "lesson:the-cold-open:2", created_at: at(9), filler_count: 4, fillers: fillers(4), ethos_index: 662 }
  );
}
/* video: the Presence a pose model would have measured, which a headless
   browser has none of (app/rep/page.tsx cameraPresence). */
const PRESENCE = {
  metrics: { gestureRate: 6, postureDrift: 0.08, headStability: 0.82, eyeLinePct: 71, headLift: 0.4, neckGap: 0.2, presenceScore: 720 },
  dimensions: [],
  moments: [{ t: 21.4, kind: "eyes-down", seconds: 3, note: "0:21, eyes down for 3 seconds." }],
  usableFrames: 240,
  scorable: true,
};

/* ---- the measuring tape: walk.mjs's, so before and after count alike --- */
const MEASURE = (arg) => {
  const { scope, outside } = typeof arg === "string" ? { scope: arg, outside: null } : arg;
  const hidden = (el) => {
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      if (e.matches?.('nav[aria-label="Sections"], nextjs-portal, .sr-only, [hidden]')) return true;
      const s = getComputedStyle(e);
      if (s.display === "none" || s.visibility === "hidden" || parseFloat(s.opacity) === 0) return true;
    }
    return false;
  };
  const root = scope === "dialog" ? document.querySelector('[role="dialog"]') : document.body;
  const chunks = [];
  if (root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const n = walker.currentNode;
      const t = (n.nodeValue ?? "").replace(/\s+/g, " ").trim();
      if (!t) continue;
      const p = n.parentElement;
      if (!p || ["SCRIPT", "STYLE", "NOSCRIPT", "TITLE"].includes(p.tagName)) continue;
      if (scope === "page" && p.closest('[role="dialog"]')) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const r = range.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (hidden(p)) continue;
      chunks.push({ t, raw: n.nodeValue ?? "", left: r.left, right: r.right, top: Math.round(r.top + scrollY), transcript: !!p.closest(".transcript"), round: !!p.closest('section[aria-label="The round"]'), outside: !!(outside && p.closest(`[${outside}]`)) });
    }
  }
  const words = (s) => s.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
  const nums = (s) => (s.match(/\d+(?:[.:,]\d+)*/g) ?? []).length;
  const join = (cs) => {
    let out = "";
    let prev = null;
    for (const c of cs) {
      const touching = prev && Math.abs(c.top - prev.top) < 4 && c.left - prev.right < 1.5 && c.left >= prev.left && !/\s$/.test(prev.raw) && !/^\s/.test(c.raw);
      out += (prev && !touching ? " " : "") + c.t;
      prev = c;
    }
    return out;
  };
  const all = join(chunks);
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && !hidden(el);
  };
  const within = scope === "dialog" ? root : document.querySelector("main");
  const count = (sel) => (within ? [...within.querySelectorAll(sel)].filter(vis).length : 0);
  /* The bands (DESIGN rule 7, the #427 review): every vertical gap between
     painted things in main, from the header's back to the shelf's first
     control. Text by its line boxes, art and controls by their boxes. */
  const boxes = [];
  const mainEl = document.querySelector("main");
  if (scope === "page" && mainEl) {
    for (const c of chunks) if (c.top !== undefined) boxes.push([c.top - scrollY, c.top - scrollY + 1]);
    const walker2 = document.createTreeWalker(mainEl, NodeFilter.SHOW_TEXT);
    while (walker2.nextNode()) {
      const n = walker2.currentNode;
      if (!(n.nodeValue ?? "").trim() || hidden(n.parentElement)) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) if (r.height > 0) boxes.push([r.top, r.bottom]);
    }
    for (const el of mainEl.querySelectorAll("img, svg, video, canvas, button, [data-glance-door], .card")) {
      if (hidden(el) || el.closest("[data-footer-shelf]")) continue;
      const r = el.getBoundingClientRect();
      if (r.height > 0 && r.width > 0) boxes.push([r.top, r.bottom]);
    }
  }
  const shelf = document.querySelector("main [data-footer-shelf]");
  const shelfTop = shelf ? Math.min(...[...shelf.querySelectorAll("button, a, p")].map((e) => e.getBoundingClientRect().top).filter((t) => t > 0)) : innerHeight;
  const sorted = boxes.filter(([a, b]) => b > 0 && a < shelfTop).sort((x, y) => x[0] - y[0]);
  let maxBand = 0;
  let band = null;
  let reach = sorted.length ? sorted[0][1] : 0;
  for (const [a, b] of sorted.slice(1)) {
    if (a - reach > maxBand) {
      maxBand = a - reach;
      band = [Math.round(reach), Math.round(a)];
    }
    reach = Math.max(reach, b);
  }
  if (shelfTop - reach > maxBand && sorted.length) {
    maxBand = shelfTop - reach;
    band = [Math.round(reach), Math.round(shelfTop)];
  }
  const door = document.querySelector("main [data-glance-door]")?.getBoundingClientRect();
  const shelfBox = shelf?.getBoundingClientRect();
  return {
    maxBand: Math.round(maxBand),
    band,
    doorClear: door && shelfBox ? door.bottom <= shelfBox.top + 1 : null,
    backDuringFelt: !!document.querySelector("main [data-results-back]"),
    words: words(join(chunks.filter((c) => !c.outside))),
    /* The proof token's own words (#509), outside the ceiling. */
    outsideWords: words(join(chunks.filter((c) => c.outside))),
    outsidePieces: outside && within ? [...within.querySelectorAll(`[${outside}]`)].filter(vis).length : 0,
    wordsNoTranscript: words(join(chunks.filter((c) => !c.transcript && !c.outside))),
    wordsNoRound: words(join(chunks.filter((c) => !c.round && !c.outside))),
    numbers: nums(all),
    text: all,
    scrollH: document.scrollingElement.scrollHeight,
    innerH: innerHeight,
    taps: count(".tap, .tap-tonal"),
    /* The chips that play (#427: at most one on a glance). The proof
       token's is that one on its take, Demos's moment then standing as
       its time (#509); a time drawn as text plays nothing. */
    chips: count("button[data-glance-chip], button[data-say-chip], [data-pause-moment]"),
  };
};

/* ---- the browser -------------------------------------------------------- */
const browser = await chromium.launch({
  args: ["--font-render-hinting=none", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"],
});
const report = { tag: TAG, variant: VARIANT, sizes: [] };

for (const size of SIZES) {
  F.resetPlan(premium ? "code" : "free");
  F.testerMode.tester = VARIANT === "tester";
  /* The capped take is the day's fourth: today already holds three. */
  F.testerMode.today = VARIANT.startsWith("capped");
  const context = await browser.newContext({
    viewport: { width: size.w, height: size.h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    permissions: ["microphone", "camera", "notifications"], locale: "en-AU", timezoneId: "Australia/Melbourne",
    colorScheme: size.theme, serviceWorkers: "block",
  });
  /* A variant shot on another day: the page's clock moved there and still
     running (the recorder times a take by it). Laid on first, so every
     script after it reads that day. */
  if (VARIANT === "repair" || VARIANT === "comeback") {
    F.extraReps.splice(0, F.extraReps.length);
    await context.addInitScript((shift) => {
      const Real = Date;
      class Shifted extends Real {
        constructor(...a) {
          if (a.length === 0) super(Real.now() + shift);
          else super(...a);
        }
        static now() {
          return Real.now() + shift;
        }
      }
      globalThis.Date = Shifted;
    }, CLOCK.getTime() - Date.now());
  }
  await context.route("http://supabase.local/**", F.supabaseRoute);
  /* LOOK_PROOF=0 (#509): the coach's pairs empty, so no swap is proved
     and the glance stands as it does without Say it better's token (the
     fixture take says "making the habit small", a saved pair's better
     phrase). */
  if (process.env.LOOK_PROOF === "0") {
    await context.route("http://supabase.local/rest/v1/lexicon**", (route) =>
      route.request().method() === "GET" ? route.fulfill(F.json([])) : route.fallback()
    );
  }
  await context.route("**/api/analyze", async (route) => {
    await sleep(1500);
    /* The repair's take is stored, today, with its words: the reads after it hold it. */
    /* The comeback's is not (#535): every fixture take crosses some trait's
       level against the stored ones, and the scene is the take without one. */
    if (VARIANT === "repair") {
      const at = new Date(Date.now() + (CLOCK.getTime() - Date.now())).toISOString();
      F.extraReps.splice(0, F.extraReps.length, { ...F.reps[F.reps.length - 1], id: "rep-live", client_id: "rep-live", created_at: at });
    }
    await route.fulfill(F.json(bodies[VARIANT]()));
  });
  await context.route("**/api/push", (r) => r.fulfill(F.json({ ok: true })));
  await context.route("**/api/words", (r) => r.fulfill(F.json({ alternatives: ["point", "idea", "claim"], source: "model" })));
  await context.route("**/api/billing/*", F.billingApiRoute);
  await context.route("**/api/tester/collect", F.collectRoute);
  await context.addInitScript(F.seed, { theme: size.theme, session: F.session, pose: F.POSE_PREF, tester: VARIANT === "tester" });
  /* The reminder ask (#430) has had its showing today on this phone, so
     each variant's glance is its own; the daily walk below shoots the ask.
     A first recording asks (#430), so the baseline variants keep it. */
  if (!BASELINE_PAIN) await context.addInitScript(() => {
    const d = new Date();
    localStorage.setItem("ethos.reminder.asked", `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
  });
  await context.addInitScript(() => {
    const css = document.createElement("style");
    css.textContent = "nextjs-portal{display:none!important}";
    document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
  });
  if (SOUND_OFF) {
    await context.addInitScript(() => {
      try {
        const p = JSON.parse(localStorage.getItem("ethos.prefs") ?? "{}");
        localStorage.setItem("ethos.prefs", JSON.stringify({ ...p, sound: false }));
      } catch {}
    });
  }
  if (SOUND) {
    await context.addInitScript(() => {
      const log = (window.__sounds = []);
      const lands = (window.__lands = []);
      /* The kit sets each pitch at its note's time, so the pitch is read from that call. */
      const set = AudioParam.prototype.setValueAtTime;
      AudioParam.prototype.setValueAtTime = function (v) {
        if (this.__first === undefined) this.__first = v;
        return set.apply(this, arguments);
      };
      /* The kit leaves early by the output's lag (lib/sound.ts playSound): the ear gets it that much later. */
      const lagOf = (c) => Math.min(0.15, (c.baseLatency || 0) + (c.outputLatency || 0)) * 1000;
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (when) {
        const lead = Math.max(0, (when ?? 0) - this.context.currentTime);
        const f = this.frequency.__first ?? this.frequency.value;
        log.push({ t: performance.now() + lead * 1000, f: Math.round(f * 100) / 100, lag: lagOf(this.context) });
        return start.apply(this, arguments);
      };
      /* Buffers too (the YAY wave): the hiss's looped noise and a sampled layer. The one-sample primer an
         older iPhone needs is not a sound. */
      const play = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (when) {
        if (this.buffer && this.buffer.length > 1) {
          const lead = Math.max(0, (when ?? 0) - this.context.currentTime);
          log.push({ t: performance.now() + lead * 1000, f: 0, buf: this.loop ? "hiss" : `layer ${Math.round(this.buffer.duration * 100) / 100}s`, lag: lagOf(this.context) });
        }
        return play.apply(this, arguments);
      };
      /* When each star's landing starts, on the same clock (star-land; the stamp, star-stamp, since the YAY wave). */
      document.addEventListener("animationstart", (e) => {
        if (e.animationName === "star-land" || e.animationName === "star-stamp") lands.push(Math.round(performance.now()));
      });
    });
  }
  if (HAPTIC) {
    /* After the fixture's seed, which writes Haptics off on every load. */
    await context.addInitScript((on) => {
      try {
        const p = JSON.parse(localStorage.getItem("ethos.prefs") ?? "{}");
        localStorage.setItem("ethos.prefs", JSON.stringify({ ...p, haptics: on }));
      } catch {}
      window.__vib = [];
      Navigator.prototype.vibrate = function (p) {
        window.__vib.push({ t: performance.now(), p: Array.isArray(p) ? [...p] : [p] });
        return true;
      };
    }, !HAPTIC_OFF);
  }
  if (VARIANT === "video") {
    await context.addInitScript(() => {
      try {
        const p = JSON.parse(localStorage.getItem("ethos.prefs") ?? "{}");
        localStorage.setItem("ethos.prefs", JSON.stringify({ ...p, captureMode: "video" }));
      } catch {}
    });
    await context.addInitScript((presence) => {
      window.__ethosLookPresence = presence;
    }, PRESENCE);
  }
  if (BASELINE_PAIN) {
    /* The introduction's answer: the concern this first recording leads with. */
    await context.addInitScript((pain) => {
      localStorage.setItem(
        "ethos.onboarding",
        JSON.stringify({ answers: { ageBand: "19-22", goal: "work", pains: [pain], level: "some", context: "meetings" }, step: 6, done: true, synced: true })
      );
    }, BASELINE_PAIN[0]);
  }
  if (VARIANT === "lesson3" || BASELINE_PAIN) {
    /* A phone that has never been asked: the reminder ask can show. */
    await context.addInitScript(() => {
      try {
        Object.defineProperty(Notification, "permission", { get: () => "default" });
        Notification.requestPermission = () => Promise.resolve("default");
      } catch {}
    });
  }
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", e.message.slice(0, 160)));
  const at = `${VARIANT} ${size.name}`;
  const file = (beat, kind) => `${OUT}${TAG}-${VARIANT}-${size.name}-${beat}-${kind}.png`;
  const entry = { size: size.name, beats: [] };
  report.sizes.push(entry);

  /** One beat: its counts, a phone screen at a time, and the whole page. */
  async function beat(name, { scope = "page", scroller = null, ceiling: base = null, full = true } = {}) {
    let ceiling = base;
    if (!scroller) await page.evaluate(() => window.scrollTo(0, 0));
    await sleep(300);
    const m = await page.evaluate(MEASURE, { scope, outside: OUTSIDE });
    m.beat = name;
    m.files = [];
    if (BLUR && name === "glance") {
      await page.addStyleTag({ content: `main{filter:blur(${BLUR}px)}` });
      await page.screenshot({ path: file(name, `blur${BLUR}`) });
      await page.addStyleTag({ content: "main{filter:none}" });
    }
    /* One phone screen at a time, the page's scroll or the sheet's. */
    let i = 0;
    for (;;) {
      const f = file(name, `s${i}`);
      await page.screenshot({ path: f });
      m.files.push(f);
      const moved = await page.evaluate(
        ({ sel, step }) => {
          const el = sel ? document.querySelector(sel) : document.scrollingElement;
          if (!el) return false;
          const before = el.scrollTop;
          el.scrollTop = before + step;
          return el.scrollTop > before + 1;
        },
        { sel: scroller, step: Math.round(size.h * 0.75) }
      );
      i++;
      if (!moved || i > 10) break;
      await sleep(300);
    }
    await page.evaluate((sel) => {
      const el = sel ? document.querySelector(sel) : document.scrollingElement;
      if (el) el.scrollTop = 0;
    }, scroller);
    if (full && !scroller) {
      const f = file(name, "full");
      await page.screenshot({ path: f, fullPage: true });
      m.files.push(f);
    }
    m.screens = scroller ? i : +(m.scrollH / m.innerH).toFixed(2);
    entry.beats.push(m);
    const outside = VARIANT.startsWith("game") && m.wordsNoRound !== m.words ? `, ${m.wordsNoRound} outside the round card` : "";
    console.log(`${at} ${name}: ${m.words} words (${m.wordsNoTranscript} outside the transcript${outside}${m.outsidePieces ? `; the proof token's ${m.outsideWords} besides` : ""}), ${m.numbers} numbers, ${m.screens} screens, ${m.taps} filled tap(s), ${m.chips} chips`);
    if (ceiling !== null) {
      /* The reminder ask's own words ride on the ceiling, up to 16 (#430, GLANCE_WORDS_ASK). */
      const askWords = await page.evaluate(() => {
        const a = document.querySelector("main [data-reminder-ask]");
        return a ? a.innerText.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length : 0;
      });
      ceiling += Math.min(16, askWords);
      /* The first take's note under the delta rides on it too, up to 16 (#491, GLANCE_WORDS_RULES). */
      const noteWords = await page.evaluate(() => {
        const a = document.querySelector("main [data-rules-note]");
        return a ? a.innerText.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length : 0;
      });
      ceiling += Math.min(16, noteWords);
      /* The repair's stone line rides on it too, up to 8 (closure.md row 14, GLANCE_WORDS_REPAIR). */
      const repairWords = await page.evaluate(() => {
        const a = document.querySelector("main [data-repair-line]");
        return a ? a.innerText.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length : 0;
      });
      ceiling += Math.min(8, repairWords);
      /* The stored unscored take's streak line rides on it too, up to 8, as
         the repair's does (P3, GLANCE_WORDS_KEPT in lib/glance.ts). */
      const keptWords = await page.evaluate(() => {
        const a = document.querySelector("main [data-streak-line]");
        return a ? a.innerText.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length : 0;
      });
      ceiling += Math.min(8, keptWords);
      /* The capped take's allowance meter and its door ride on it too, up
         to 12 (the premium-states plan, S1, GLANCE_WORDS_ALLOWANCE). */
      const allowanceWords = await page.evaluate(() =>
        ["main [data-allowance]", "main [data-capped-door]"]
          .map((q) => document.querySelector(q))
          .filter(Boolean)
          .map((a) => a.innerText.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length)
          .reduce((a, b) => a + b, 0)
      );
      ceiling += Math.min(12, allowanceWords);
      /* The comeback's line (#535) stands in the earned slot, inside the ceiling. */
      if ((VARIANT === "repair" || VARIANT === "comeback") && TAG !== "before") {
        const held = await page.evaluate(() => ({
          comeback: document.querySelector("main [data-comeback]")?.textContent?.trim() ?? null,
          earned: document.querySelector("main [data-earned]")?.textContent?.trim() ?? null,
        }));
        console.log(`${at} ${name}: comeback "${held.comeback}", earned "${held.earned}"`);
        if (held.comeback && held.earned) fail(`${at} ${name}: the comeback and the earned line both stand`);
        if (!held.comeback && !held.earned) fail(`${at} ${name}: a comeback take with neither its line nor an earned one`);
        if (held.comeback && held.comeback !== "3 coins for coming back") fail(`${at} ${name}: the comeback reads "${held.comeback}"`);
      }
      if (VARIANT === "repair" && TAG !== "before") {
        const way = await page.evaluate(() => ({
          tap: document.querySelector("main [data-step-action]")?.textContent?.trim() ?? null,
          quiet: document.querySelector("main [data-quiet-action]")?.textContent?.trim() ?? null,
          line: document.querySelector("main [data-repair-line]")?.textContent?.trim() ?? null,
        }));
        console.log(`${at} ${name}: tap "${way.tap}", quiet "${way.quiet}", line "${way.line}"`);
        if (way.tap !== "One more") fail(`${at} ${name}: the tap reads "${way.tap}", wanted "One more"`);
        if (way.quiet !== "Done for today") fail(`${at} ${name}: the quiet link reads "${way.quiet}", wanted "Done for today"`);
        if (way.line !== `One more keeps a ${REPAIR_RUN}-day streak alive`) fail(`${at} ${name}: the stone line reads "${way.line}"`);
      }
      /* The stars' goals ride on it too, up to 8 (#504, GLANCE_WORDS_STARS). */
      const goalWords = await page.evaluate(STAR_GOAL_WORDS);
      ceiling += Math.min(8, goalWords);
      if (TAG !== "before" && goalWords === 0) fail(`${at} ${name}: no goal under the stars (#504)`);
      /* Each lit goal is one the served take meets, and each open one it
         does not (#504 review): a fixture's stars once lit "Under 4 slips"
         on a take with 5. Slips are its fillers and restarts. */
      if (TAG !== "before" && goalWords > 0) {
        const goals = await page.$$eval("main [data-star-goal]", (els) =>
          els.map((e) => ({ met: e.dataset.starGoal === "met", text: (e.firstChild?.nodeValue ?? "").trim() }))
        );
        const served = bodies[VARIANT]().metrics;
        const slips = served.fillerCount + served.repairCount;
        const real = goals[0]?.met === true;
        /* A take too short to score (P3): star 1 keeps "20+ words", open,
           and stars 2 and 3 ask nothing of it, so no slip goal stands. */
        if (bodies[VARIANT]().scorable === false) {
          if (goals[0]?.met) fail(`${at} ${name}: "${goals[0].text}" is lit on a take too short to score`);
          for (const g of goals.slice(1)) if (g.text) fail(`${at} ${name}: a slip goal ("${g.text}") on a take too short to score`);
          goals.length = 0;
        }
        for (const g of goals.slice(1)) {
          /* A close goal (#534) is open by its words: "2 slips away". */
          if (/^\d+ slips? away$/.test(g.text)) {
            if (g.met) fail(`${at} ${name}: "${g.text}" is lit`);
            continue;
          }
          const n = g.text === "No slips" ? 1 : Number(/^Under (\d+) slips$/.exec(g.text)?.[1] ?? NaN);
          const should = real && slips < n;
          if (!Number.isFinite(n) || g.met !== should)
            fail(`${at} ${name}: "${g.text}" is ${g.met ? "lit" : "open"} on a take with ${slips} slips`);
        }
      }
      if (VARIANT === "rules" && TAG !== "before" && noteWords === 0) fail(`${at} ${name}: no note under the delta on the first take under #476`);
      const counted = VARIANT.startsWith("game") ? m.wordsNoRound : m.words;
      if (counted > ceiling) fail(`${at} ${name}: ${counted} words over the ceiling of ${ceiling}`);
      if (m.scrollH > m.innerH + 1) fail(`${at} ${name}: scrolls (${m.scrollH} over ${m.innerH})`);
      if (m.taps !== 1) fail(`${at} ${name}: ${m.taps} filled taps`);
      if (m.chips > 1) fail(`${at} ${name}: ${m.chips} moment chips`);
      if (m.outsidePieces > 1) fail(`${at} ${name}: ${m.outsidePieces} pieces outside the ceiling`);
      if (m.doorClear === false) fail(`${at} ${name}: the door is under the shelf`);
      console.log(`${at} ${name}: largest band ${m.maxBand}pt ${JSON.stringify(m.band)}`);
      if (size.w === 390 && size.h === 844 && m.maxBand > 64) fail(`${at} ${name}: a ${m.maxBand}pt band (rule 7's 64)`);
    }
    return m;
  }

  /* ---- the way in ------------------------------------------------------- */
  if (VARIANT === "game" || VARIANT === "game0") {
    await page.goto(`${BASE}/rep?game=qa&q=qa2`);
  } else if (VARIANT === "boss") {
    /* Where /boss's Start reading lands once the 90s read is over. */
    await page.goto(`${BASE}/rep?boss=week`);
  } else if (BASELINE_PAIN) {
    /* The introduction's floor: The baseline (app/welcome firstRep). */
    await page.goto(`${BASE}/rep?lesson=f1`);
  } else if (VARIANT === "lesson3") {
    await page.goto(`${BASE}/rep?lesson=the-cold-open&q=3&mods=no-notes&back=${encodeURIComponent("/lessons/the-cold-open")}`);
  } else if (["daily", "short", "short-guest", "capped", "capped-early", "video", "rules", "repair", "comeback", "firsts", "plateau", "pauses-between", "pauses-mid", "pauses-dead"].includes(VARIANT)) {
    await page.goto(`${BASE}/`);
    await page.waitForSelector("main .arrive", { timeout: 30000 });
    await sleep(800);
    await page.locator('main a[href^="/rep"], main button:has-text("Start")').first().click();
  } else {
    await page.goto(`${BASE}/lessons/the-cold-open`);
    await page.waitForSelector('main a[href*="lesson="]', { timeout: 30000 });
    await sleep(600);
    await page.getByRole("link", { name: "Start", exact: true }).click();
  }
  await page.waitForSelector('button[data-record="start"]', { timeout: 30000 });
  await sleep(900);
  if (SOUND) {
    const before = await page.evaluate(() => window.__sounds.length);
    if (before > 0) fail(`${at}: ${before} note(s) started before the Record tap`);
  }
  const recordAt = SOUND ? await page.evaluate(() => performance.now()) : 0;
  await page.click('button[data-record="start"]', { force: true });
  await page.waitForSelector('button[aria-label="Stop and score this recording"]', { timeout: 20000 });
  /* Five seconds of the fake mic, so the glance's first moment (0:01.7
     to 0:04.2) is inside the take and can be heard playing on; the
     recording screen is shot halfway, Demos listening (#555). */
  await sleep(2500);
  await page.screenshot({ path: `${OUT}${TAG}-${VARIANT}-${size.name}-recording.png` });
  await sleep(2500);
  const stopAt = SOUND ? await page.evaluate(() => performance.now()) : 0;
  await page.click('button[aria-label="Stop and score this recording"]', { force: true });
  /* The mic rule (plan.md section 4): nothing sounds or buzzes between Record's press and the take's end.
     Record's own press and Stop's own are felt (recordStart, recordStop), before the mic opens and as it closes. */
  if (SOUND) {
    const during = await page.evaluate(([a, b]) => window.__sounds.filter((n) => n.t > a + 150 && n.t < b - 10).length, [recordAt, stopAt]);
    if (during > 0) fail(`${at}: ${during} note(s) started while the mic was open`);
  }
  if (HAPTIC) {
    const during = await page.evaluate(([a, b]) => (window.__vib ?? []).filter((v) => v.t > a + 150 && v.t < b - 10), [recordAt, stopAt]);
    if (during.length > 0) fail(`${at}: ${during.length} vibration(s) while the mic was open: ${JSON.stringify(during.map((v) => v.p))}`);
  }

  if (VARIANT === "tester") {
    await page.waitForSelector("text=How did that feel?", { timeout: 20000 });
    await sleep(900);
    const felt = await beat("felt");
    if (felt.backDuringFelt) fail(`${at}: the header's back is offered while "How did that feel?" is asked`);
    await page.getByRole("button", { name: "Okay" }).click();
  }

  /* The landing: the results' first frame, then when the tap is live. */
  await page.waitForSelector("main .arrive-x", { timeout: 30000 });
  const t0 = Date.now();
  const soundT0 = SOUND ? await page.evaluate(() => performance.now()) : 0;
  /* LOOK_LAND=1 (#504): the stars landing over their goals, the top of
     the glance at fixed times after its first frame, for a strip. */
  if (LAND) {
    for (const at of [0, 400, 650, 800, 950, 1300]) {
      const wait = at - (Date.now() - t0);
      if (wait > 0) await sleep(wait);
      await page.screenshot({ path: `${OUT}${TAG}-${VARIANT}-${size.name}-land-${String(at).padStart(4, "0")}.png`, clip: { x: 0, y: 0, width: size.w, height: Number(process.env.LOOK_LAND_H ?? 300) } });
    }
  }
  await page.waitForSelector("main [data-step-action]", { state: "visible", timeout: 10000 });
  const tapLiveMs = Date.now() - t0;
  const glance = await page.$("main [data-glance]");
  await sleep(glance ? 3200 : 3500);
  entry.tapLiveMs = tapLiveMs;
  if (SOUND) {
    await sleep(1500);
    const notes = await page.evaluate((t0) => window.__sounds.filter((n) => n.t >= t0 - 50).map((n) => ({ ...n, t: Math.round(n.t - t0) })), soundT0);
    if (SOUND_OFF && notes.some((n) => n.buf)) fail(`${at}: Sound is off and the glance started ${notes.filter((n) => n.buf).length} buffer(s)`);
    const bufs = notes.filter((n) => n.buf);
    if (bufs.length) console.log(`${at} sound: buffers ${bufs.map((n) => `${n.buf}@${n.t}`).join(", ")}`);
    /* A sound's notes start together or within a few ms; a cluster is a gap of 25ms or more. */
    const clusters = [];
    for (const n of notes.sort((a, b) => a.t - b.t)) {
      const last = clusters.at(-1);
      if (last && n.t - last.end < 25) {
        last.end = n.t;
        last.f.add(n.f);
      } else clusters.push({ t: n.t, end: n.t, f: new Set([n.f]) });
    }
    const met = await page.locator('main [data-star-goal="met"]').count();
    const lands = await page.evaluate((t0) => window.__lands.map((t) => t - Math.round(t0)), soundT0);
    console.log(`${at} sound: the stars start to land at ${lands.join(", ")}ms`);
    if (HAPTIC) {
      /* Each vibration's pulses: a leading off is a silent lead-in, so a pulse starts where its on does. */
      const vib = await page.evaluate((t0) => (window.__vib ?? []).filter((v) => v.t >= t0 - 50).map((v) => ({ t: Math.round(v.t - t0), p: v.p })), soundT0);
      const pulses = [];
      for (const v of vib) {
        let at = v.t;
        v.p.forEach((ms, i) => {
          if (i % 2 === 0 && ms > 0) pulses.push({ t: at, ms, from: v.t });
          at += ms;
        });
      }
      /* The ear's onsets: each note's start plus the lead the kit took off it. */
      const heard = notes.filter((n) => !n.buf).map((n) => n.t + (n.lag ?? 0));
      entry.haptics = pulses;
      console.log(`${at} haptic: ${vib.length} vibration(s), ${pulses.length} pulse(s) after the glance's first frame`);
      if (HAPTIC_OFF && vib.length) fail(`${at}: Haptics is off and the glance vibrated ${vib.length} time(s)`);
      for (const q of pulses) {
        const near = heard.length ? heard.reduce((a, b) => (Math.abs(b - q.t) < Math.abs(a - q.t) ? b : a)) : null;
        const frame = lands.length ? lands.reduce((a, b) => (Math.abs(b - q.t) < Math.abs(a - q.t) ? b : a)) : null;
        const off = near === null ? null : Math.round(q.t - near);
        console.log(`  ${String(q.t).padStart(5)}ms  ${q.ms}ms pulse  nearest note ${near === null ? "none" : `${Math.round(near)} (${off >= 0 ? "+" : ""}${off})`}  nearest landing frame ${frame ?? "none"}`);
        if (!HAPTIC_OFF && (off === null || Math.abs(off) > HAPTIC_SYNC_MS)) fail(`${at}: a ${q.ms} ms pulse at ${q.t} ms is ${off === null ? "with no note" : `${off} ms from its nearest note`}`);
      }
    }
    entry.sounds = clusters.map((c) => ({ atMs: c.t, hz: [...c.f].sort((a, b) => a - b) }));
    entry.starsMet = met;
    console.log(`${at} sound: ${met} star(s) met; ${clusters.length} note cluster(s) after the glance's first frame`);
    if (SOUND_OFF && clusters.length > 0) fail(`${at}: Sound is off and the glance started ${clusters.length} note cluster(s)`);
    for (const c of clusters.slice(0, 40)) console.log(`  ${String(c.t).padStart(5)}ms  ${[...c.f].sort((a, b) => a - b).slice(0, 6).join(" ")}${c.f.size > 6 ? " …" : ""}`);
  }

  /* The first recording's reminder ask is its own sheet once the score has
     landed (#554): shot, read, and let go with Not now, so the glance under
     it is measured as it is left. */
  let moment = null;
  if (glance && BASELINE_PAIN && TAG !== "before") {
    const sheet = await page.waitForSelector("[data-reminder-moment]", { timeout: 5000 }).catch(() => null);
    if (!sheet) fail(`${at}: the first recording's reminder sheet never rose`);
    else {
      await sleep(900);
      const f = file("reminder-moment", "s0");
      await page.screenshot({ path: f });
      const text = (await sheet.innerText()).replace(/\s+/g, " ").trim();
      const taps = await sheet.evaluate((e) => e.querySelectorAll(".tap").length);
      const hour = await sheet.evaluate((e) => !!e.querySelector("select[data-reminder-hour]"));
      console.log(`${at} reminder sheet: "${text}"`);
      if (taps !== 1) fail(`${at}: the reminder sheet has ${taps} filled taps`);
      if (!hour) fail(`${at}: the reminder sheet has no hour to pick`);
      entry.beats.push({ beat: "reminder-moment", text, files: [f] });
      moment = text;
      await page.locator("[data-reminder-moment] button", { hasText: "Not now" }).click();
      await page.waitForSelector("[data-reminder-moment]", { state: "detached", timeout: 4000 }).catch(() => fail(`${at}: Not now left the reminder sheet up`));
      await sleep(500);
    }
  }

  if (glance) {
    /* ---- the glance ----------------------------------------------------- */
    /* The first recording's glance is 29 (#554): bare, it is 37 words with
       the bar's "Today's practice" and the goals, one past 28 + 8. The ask
       in the cue's slot hid that word, because its allowance counted the
       hour picker's hidden options; with the ask in its own sheet the
       glance is measured as it stands. The app's own budget (lib/glance.ts)
       counts no bar title and holds at 28. */
    const ceiling = VARIANT === "tester" ? 36 : BASELINE_PAIN ? 29 : VARIANT === "first" ? 28 : VARIANT === "lesson3" ? 30 : 25;
    await beat("glance", { ceiling });
    /* P3: a take too short to score tells one story, its count against
       the bar, no slip goal, and the streak line only where it is stored. */
    const SHORT = ["short", "short-guest", "unscored"].includes(VARIANT);
    if (SHORT && TAG !== "before") {
      const said = await page.evaluate(() => ({
        title: document.querySelector("main [data-glance-score] h2")?.textContent?.trim() ?? null,
        slips: /\b(Under \d+ slips?|No slips)\b/.test(document.querySelector("main")?.innerText ?? ""),
        streak: document.querySelector("main [data-streak-line]")?.textContent?.trim() ?? null,
        line: document.querySelector("main [data-glance-line]")?.textContent?.replace(/\s+/g, " ").trim() ?? null,
      }));
      console.log(`${at} short: title "${said.title}", line "${said.line}", streak ${said.streak ? `"${said.streak}"` : "none"}`);
      if (said.title !== "12 of 20 words") fail(`${at}: the title reads "${said.title}", wanted "12 of 20 words"`);
      if (said.slips) fail(`${at}: a slip goal stands on a take too short to score`);
      const stored = VARIANT !== "short-guest";
      if (stored && said.streak !== "This one still counts toward your streak.") fail(`${at}: the stored take's streak line reads "${said.streak}"`);
      if (!stored && said.streak) fail(`${at}: a take never stored says "${said.streak}"`);
      if (!/8 more words and I can score it\.$/.test(said.line ?? "")) fail(`${at}: Demos says "${said.line}"`);
    }
    /* The first recording leads with the concern (build 2); fillers keeps its own line. */
    if (BASELINE_PAIN) {
      const said = (await page.locator("main [data-glance-line]").first().innerText()).replace(/\s+/g, " ").trim();
      const asked = await page.locator("main [data-reminder-ask]").count();
      console.log(`${at} line: "${said}"; reminder ${moment ? "sheet rose" : asked ? "ask in the slot" : "not asked"}`);
      if (TAG !== "before") {
        const lead = `You said ${BASELINE_PAIN[1]}:`;
        if (BASELINE_PAIN[0] === "fillers" ? said.startsWith("You said") : !said.startsWith(lead)) fail(`${at}: the line reads "${said}"`);
        /* Asked once, in its sheet: the slot keeps his cue (#554). */
        if (asked) fail(`${at}: the first recording asks in the slot as well as the sheet`);
      }
    }
    console.log(`${at} glance: the tap is live ${tapLiveMs}ms after the first frame`);
    /* The fourth take's Premium door (#514) opens the paywall, its
       reason the free allowance and its first benefit the same rule. */
    if (VARIANT === "capped") {
      const capDoor = page.locator("main button", { hasText: "Premium" }).first();
      if ((await capDoor.count()) === 0) fail(`${at}: no Premium door on the fourth take's glance`);
      else {
        await capDoor.click();
        await page.waitForSelector('[role="dialog"] [role="slider"]', { timeout: 8000 }).catch(() => fail(`${at}: the door opened no paywall`));
        await sleep(1600);
        await page.screenshot({ path: file("paywall", "s0") });
        const said = (await page.locator('[role="dialog"]').first().innerText()).replace(/\s+/g, " ");
        console.log(`${at} paywall: ${said.slice(0, 240)}`);
        entry.beats.push({ beat: "paywall", text: said, files: [file("paywall", "s0")] });
        await page.keyboard.press("Escape");
        await sleep(900);
      }
    }
    /* LOOK_LAND holds the clock for its frames, so the tap is timed only without it. */
    if (tapLiveMs > 400 && !LAND) fail(`${at}: the tap took ${tapLiveMs}ms to be live`);

    /* The chip plays, and keeps playing once the sheet is open. */
    const chip = (await page.$("main button[data-glance-chip], main button[data-say-chip]")) ?? (await page.$("main [data-glance-chip]"));
    if (chip && (await chip.evaluate((e) => e.tagName === "BUTTON"))) {
      await chip.click();
      await sleep(200);
    }
    /* ---- the door: The whole recording ---------------------------------- */
    const door = page.locator("main [data-glance-door]");
    if (STRIP) {
      const frames = [];
      const t = Date.now();
      await door.click();
      for (const ms of [0, 80, 160, 240, 400]) {
        await sleep(Math.max(0, ms - (Date.now() - t)));
        frames.push(await page.screenshot());
      }
      const sharp = (await import("sharp")).default;
      const w = size.w * 2;
      const h = size.h * 2;
      await sharp({ create: { width: w * 5 + 40, height: h, channels: 3, background: "#808080" } })
        .composite(frames.map((input, i) => ({ input, left: i * (w + 10), top: 0 })))
        .png()
        .toFile(file("sheet-rise", "strip"));
      console.log(`${at} sheet rise strip shot`);
    } else {
      await door.click();
    }
    await page.waitForSelector('[role="dialog"][aria-label="Every number"]', { timeout: 5000 });
    await sleep(500);
    /* The take's one <audio> stays on the page under the sheet: the
       moment started on the glance is still playing with the sheet up. */
    const playing = await page.evaluate(() => {
      const a = document.querySelector("main audio");
      return a ? { paused: a.paused, t: +a.currentTime.toFixed(2), duration: +a.duration.toFixed(2) } : null;
    });
    /* The fake mic's take is five seconds: a moment that starts past its
       end (0:20) has nothing to play here, so only an earlier one is held. */
    const chipAt = chip
      ? await chip.evaluate((e) => {
          const m = /(\d+):(\d+)/.exec(e.getAttribute("aria-label") ?? e.textContent ?? "");
          return m ? Number(m[1]) * 60 + Number(m[2]) : Infinity;
        })
      : Infinity;
    if (chip && (await chip.evaluate((e) => e.tagName === "BUTTON")) && playing && chipAt < (playing.duration || 0) - 1) {
      /* Paused past the moment's own end (a strip's frames take a while)
         is the moment played through, not stopped by the sheet. */
      if (!playing || (playing.paused && playing.t < chipAt + 1.4))
        fail(`${at}: the glance's moment stopped when the sheet opened (${JSON.stringify(playing)})`);
      else console.log(`${at} the glance's moment plays on under the sheet (${JSON.stringify(playing)})`);
    }
    await sleep(400);
    const focusIn = await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'));
    if (!focusIn) fail(`${at}: focus did not move into the sheet`);
    await beat("sheet", { scope: "dialog", scroller: "[data-sheet-scroll]" });
    /* P3: Every number on a take too short to score prints no score. */
    if (SHORT && TAG !== "before") {
      const text = (await page.locator('[role="dialog"]').first().evaluate((e) => e.textContent ?? "")).replace(/\s+/g, " ");
      /* The ledger line opens on the length, with no target: one line, not "Length 9s" over "9 seconds". */
      for (const want of ["12 of 20 words", "A score needs 20 words.", "Length 9s, 1 filler, 80 words a minute."]) {
        if (!text.includes(want)) fail(`${at}: Every number does not say "${want}"`);
      }
      if (/out of 100/.test(text)) fail(`${at}: Every number prints a score out of 100 on a take too short to score`);
      if (/target 60 to 90s|60 to 90/.test(text)) fail(`${at}: Every number gives 60 to 90 seconds as the bar`);
    }
    if (PAUSE_RECORD !== undefined) {
      /* The record counts the pauses that landed, the closing note's
         count, so it never stands over more of the fault (build 6). */
      const text = await page.locator('[role="dialog"]').first().innerText();
      const record = /(\d+) pauses? between sentences, past your (\d+)/.exec(text);
      const has = text.includes("Most pauses yet");
      if (has !== PAUSE_RECORD) fail(`${at}: the sheet ${has ? "says" : "does not say"} Most pauses yet`);
      else if (PAUSE_RECORD && !record) fail(`${at}: the pause record names no count`);
      else console.log(`${at} pause record: ${has ? record[0] : "none"}`);
    }
    /* A word in the transcript opens its sheet over this one. */
    const word = page.locator('[role="dialog"] .transcript [role="button"]').nth(3);
    if ((await word.count()) > 0) {
      await word.scrollIntoViewIfNeeded();
      await word.click();
      await sleep(900);
      const sheets = await page.$$eval('[role="dialog"]', (els) => els.length);
      if (sheets < 2) fail(`${at}: a transcript word did not open its sheet over the whole recording`);
      await page.screenshot({ path: file("sheet-word", "s0") });
      await page.keyboard.press("Escape");
      await sleep(700);
    }
    /* Hear it back's Play, started in the sheet, stops when the sheet
       closes: nothing on the glance could stop it (the review). */
    const hearPlay = page.locator('[role="dialog"] button[aria-label="Play"]').first();
    if ((await hearPlay.count()) > 0) {
      await hearPlay.scrollIntoViewIfNeeded();
      await hearPlay.click();
      await sleep(400);
    }
    await page.keyboard.press("Escape");
    await sleep(700);
    if ((await hearPlay.count().catch(() => 0)) >= 0) {
      const after = await page.evaluate(() => {
        const a = document.querySelector("main audio");
        return a ? { paused: a.paused, t: +a.currentTime.toFixed(2) } : null;
      });
      if (after && !after.paused) fail(`${at}: Hear it back played on after the sheet closed (${JSON.stringify(after)})`);
      else console.log(`${at} the sheet's playback stopped with it (${JSON.stringify(after)})`);
    }
    const back = await page.evaluate(() => ({
      open: !!document.querySelector('[role="dialog"][aria-label="Every number"]'),
      onDoor: !!document.activeElement?.matches("[data-glance-door]"),
    }));
    if (back.open) fail(`${at}: Escape left the sheet open`);
    if (!back.onDoor) fail(`${at}: closing the sheet did not hand focus back to the door`);

    /* ---- on the way out ------------------------------------------------- */
    if (VARIANT === "lesson3") {
      /* The ending's tap leaves for the next lesson: Since day one for a
         free account, the reminder ask for Premium, once a day. */
      console.log(`${at} tap: ${(await page.locator("main [data-step-action]").innerText()).trim()}`);
      await page.locator("main [data-step-action]").click();
      await sleep(2200);
      await beat("exit-tap");
    } else if (["daily", "lesson"].includes(VARIANT) && size.name === SIZES[0].name) {
      /* An exit that leaves: the header's back. Since day one is a free
         account's once per browser; with it shown, the reminder ask. */
      await page.locator("main [data-results-back]").click();
      await sleep(1600);
      await beat("exit-leaves");
      /* LOOK_PRO_TAP=1: Since day one's tap opens the paywall on its own
         headline (the reel's build 4), shot over the moment. */
      if (process.env.LOOK_PRO_TAP === "1") {
        const tap = page.getByRole("button", { name: "See Premium" });
        if (await tap.count()) {
          await tap.click();
          await page.waitForSelector('[role="dialog"] [role="slider"]', { timeout: 8000 }).catch(() => fail(`${at}: See Premium opened no paywall`));
          await sleep(1200);
          await page.screenshot({ path: file("pro-sheet", "s0") });
          console.log(`${at} pro-sheet: ${(await page.locator('[role="dialog"] h2').first().innerText().catch(() => "")).trim()}`);
          await page.keyboard.press("Escape");
          await sleep(600);
        } else fail(`${at}: no See Premium on Since day one`);
      }
      if (VARIANT === "daily") {
        await page.evaluate(() => localStorage.setItem("ethos.pro.day3", new Date().toISOString()));
      }
    } else {
      await page.locator("main [data-step-action]").click();
      await sleep(2200);
      await beat("exit-tap");
    }
  } else {
    /* ---- the old walk: The score, The numbers, Your words ---------------- */
    await beat("score");
    for (const name of ["numbers", "words"]) {
      const next = page.locator("main [data-step-action]");
      const label = (await next.innerText()).trim();
      if (!/The numbers|Your words/.test(label)) break;
      await next.click();
      await sleep(1800);
      await beat(name);
    }
    await page.locator("main [data-step-action]").click();
    await sleep(2200);
    await beat("exit-tap");
  }
  await context.close();
}

/* The reminder ask, once: on the daily take's glance, the day's first scored take (#430). */
if (VARIANT === "daily" && process.env.LOOK_ASK !== "0") {
  const size = SIZES[0];
  F.resetPlan("free");
  const context = await browser.newContext({
    viewport: { width: size.w, height: size.h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    permissions: ["microphone", "notifications"], locale: "en-AU", timezoneId: "Australia/Melbourne",
    colorScheme: size.theme, serviceWorkers: "block",
  });
  await context.route("http://supabase.local/**", F.supabaseRoute);
  await context.route("**/api/analyze", async (route) => {
    await sleep(1500);
    await route.fulfill(F.json(A));
  });
  await context.route("**/api/push", (r) => r.fulfill(F.json({ ok: true })));
  await context.addInitScript(F.seed, { theme: size.theme, session: F.session, pose: F.POSE_PREF });
  await context.addInitScript(() => localStorage.setItem("ethos.pro.day3", new Date().toISOString()));
  /* Asked once before, on an earlier day: today's ask is the quiet line in
     the cue's slot (#554: only the very first ask is its own sheet). */
  await context.addInitScript(() => {
    const d = new Date(Date.now() - 3 * 86_400_000);
    localStorage.setItem("ethos.reminder.asked", `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
  });
  await context.addInitScript(() => {
    const css = document.createElement("style");
    css.textContent = "nextjs-portal{display:none!important}";
    document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
  });
  /* Headless Chromium answers "denied" for notifications whatever the
     context grants; a phone that has never been asked says "default". */
  await context.addInitScript(() => {
    try {
      Object.defineProperty(Notification, "permission", { get: () => "default" });
      Notification.requestPermission = () => Promise.resolve("default");
    } catch {}
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/`);
  await page.waitForSelector("main .arrive", { timeout: 30000 });
  await sleep(800);
  await page.locator('main a[href^="/rep"], main button:has-text("Start")').first().click();
  await page.waitForSelector('button[data-record="start"]', { timeout: 30000 });
  await sleep(900);
  if (SOUND) {
    const before = await page.evaluate(() => window.__sounds.length);
    if (before > 0) fail(`${at}: ${before} note(s) started before the Record tap`);
  }
  await page.click('button[data-record="start"]', { force: true });
  await page.waitForSelector('button[aria-label="Stop and score this recording"]');
  await sleep(2600);
  await page.click('button[aria-label="Stop and score this recording"]', { force: true });
  await page.waitForSelector("main .arrive-x", { timeout: 30000 });
  await sleep(3500);
  {
    const asked = await page.waitForSelector("main [data-reminder-ask]", { timeout: 4000 }).catch(() => null);
    await sleep(600);
    const f = `${OUT}${TAG}-daily-${size.name}-reminder-ask-s0.png`;
    await page.screenshot({ path: f });
    const m = await page.evaluate(MEASURE, { scope: "page", outside: OUTSIDE });
    const askText = asked
      ? await asked.evaluate((e) => {
          let t = "";
          const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
          while (w.nextNode()) if (!w.currentNode.parentElement?.closest("select, .sr-only")) t += ` ${w.currentNode.nodeValue}`;
          return t.replace(/\s+/g, " ").trim();
        })
      : "";
    const askWords = askText.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
    console.log(`daily ${size.name} reminder-ask: ${asked ? `"${askText}", ${m.words} words on the glance` : "not shown"}`);
    if (!asked) fail("the reminder ask did not show on the day's first scored take");
    const goalWords = await page.evaluate(STAR_GOAL_WORDS);
    if (m.words > 25 + Math.min(16, askWords) + Math.min(8, goalWords)) fail(`the glance with the ask says ${m.words} words`);
    if (m.scrollH > m.innerH + 1) fail("the glance with the ask scrolls");
    if (m.taps !== 1) fail(`the glance with the ask has ${m.taps} filled taps`);
    console.log(`daily ${size.name} reminder-ask: largest band ${m.maxBand}pt ${JSON.stringify(m.band)}`);
    if (size.w === 390 && size.h === 844 && m.maxBand > 64) fail(`the glance with the ask has a ${m.maxBand}pt band`);
    report.reminderAsk = { words: m.words, askWords, text: askText };
  }
  await context.close();
}

writeFileSync(
  `${OUT}${TAG}-${VARIANT}${process.env.LOOK_SIZES ? `-${SIZES.map((s) => s.name).join("_")}` : ""}.json`,
  JSON.stringify(report, null, 2)
);
await browser.close();
console.log(`\n${TAG} ${VARIANT}: ${failures.length ? `${failures.length} failure(s)` : "every check passed"}`);
process.exit(failures.length ? 1 : 0);
