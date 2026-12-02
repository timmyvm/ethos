/**
 * Fixtures for the who-is-active page's shots (#431): a test shaped like
 * the one measured on 9 Nov (docs/look/comeback-active/README.md), run
 * through the page's own aggregation (lib/active.ts), printed as the
 * route's answer. Invented ids and times; no tester's data.
 *
 *   npx vite-node --config vitest.config.ts scripts/active-fixtures.ts > view.json
 */
import { takeDays, type TakeLogRow } from "@/lib/take-log";
import { northStar } from "@/lib/north-star";
import { clockView, tickSubject } from "@/lib/push-clock";
import { activeView, type ActiveInput } from "@/lib/active";

const NOW = new Date("2026-11-09T09:30:00Z"); // 20:30 in Melbourne, Monday 9 Nov
const VIEWER = "c0a013e2-5a1b-4c2d-8e3f-4a5b6c7d8e9f";
/** h:mm on day d of November 2026, Melbourne's clock (UTC+11). */
const at = (d: number, h = 19, m = 12) => new Date(Date.UTC(2026, 10, d, h - 11, m)).toISOString();
const hex = (n: number) => (n * 2654435761 >>> 0).toString(16).padStart(8, "0").toUpperCase();
const idOf = (n: number) => `${hex(n).toLowerCase()}-6c3d-4f8e-8a1b-${String(n).padStart(12, "0")}`;

/** Each tester: the November days recorded, the days only opened, a reminder hour. */
const PEOPLE: { rec: number[]; open?: number[]; hour?: number; joined?: number }[] = [
  /* Four nearly every day. */
  { rec: [2, 3, 4, 5, 6, 7, 8, 9], hour: 18 },
  { rec: [2, 3, 5, 6, 7, 8, 9], open: [4], hour: 18 },
  { rec: [3, 4, 5, 6, 7, 8], open: [9] },
  { rec: [2, 3, 4, 6, 7, 8], open: [5, 9], hour: 21 },
  /* Three more on the 8th. */
  { rec: [2, 5, 8], open: [3, 6, 9] },
  { rec: [3, 4, 8], open: [7] },
  { rec: [6, 8, 9] },
  /* Two the day before. */
  { rec: [2, 4, 7], open: [8] },
  { rec: [5, 7], open: [3, 9] },
  /* Six who recorded one to three days, then stopped. */
  { rec: [2, 3, 4], open: [6] },
  { rec: [3, 4], open: [5, 8] },
  { rec: [3], open: [4, 9] },
  { rec: [4, 5], open: [7] },
  { rec: [2, 3, 5] },
  { rec: [4], open: [6, 8] },
  /* Six who joined and never recorded. */
  { rec: [], open: [2, 3], joined: 1 },
  { rec: [], open: [3], joined: 2 },
  { rec: [], open: [2, 4, 8], joined: 1 },
  { rec: [], joined: 3 },
  { rec: [], open: [5], joined: 4 },
  { rec: [], open: [9], joined: 5 },
];

const testers: ActiveInput["testers"] = [
  { user_id: VIEWER, created_at: "2026-10-29T03:00:00Z", stopped_at: null },
  ...PEOPLE.map((p, i) => ({
    user_id: idOf(i + 1),
    created_at: new Date(Date.UTC(2026, 9, 30 + (p.joined ?? i % 3), 3 + i)).toISOString(),
    stopped_at: null,
  })),
  /* One who stopped testing keeps the numbers after them where they were. */
  { user_id: idOf(99), created_at: "2026-10-31T09:00:00Z", stopped_at: "2026-11-04T00:00:00Z" },
];
const reps: ActiveInput["reps"] = [];
const events: ActiveInput["events"] = [];
const pushes: ActiveInput["pushes"] = [];
PEOPLE.forEach((p, i) => {
  const id = idOf(i + 1);
  p.rec.forEach((d, k) => {
    /* Each take's numbers for the outcome classes (#540): a score that
       wanders round 640 on a fixed pattern, so every class turns up. */
    const swing = [0, 18, -12, 6, -4, 24, -20, 9, 2, -8][(k + i) % 10];
    reps.push({
      user_id: id,
      created_at: at(d, 8 + (i % 12)),
      ethos_index: 640 + swing + k,
      stars: swing > 15 ? 3 : 2,
      mode: "daily",
      duration_s: 45 + ((k * 7) % 30),
      filler_count: 4 + ((k + i) % 5),
      fillers: [{ word: "like", t: 4 }],
      pauses: [{ t: 9, len: 1.1, kind: "pre" }],
      anchors: { restartCount: 1 },
    });
    events.push({ user_id: id, at: at(d, 8 + (i % 12), 0) });
  });
  for (const d of p.open ?? []) events.push({ user_id: id, at: at(d, 12 + (i % 9)) });
  if (p.hour !== undefined) {
    pushes.push({ user_id: id, reminder_hour: p.hour, tz: "Australia/Melbourne", created_at: "2026-11-03T08:00:00Z" });
  }
});
/* Timothy's own days. */
for (const d of [1, 2, 3, 4, 5, 6, 7, 8, 9]) reps.push({ user_id: VIEWER, created_at: at(d, 7) });
pushes.push({ user_id: VIEWER, reminder_hour: 8, tz: "Australia/Melbourne", created_at: "2026-10-30T08:00:00Z" });

const view = activeView({ testers, reps, events, pushes, freezes: [], viewerId: VIEWER, now: NOW });

/* The reminder clock (#430 review): the database at minute 1 of every
   hour, and GitHub's backup at the gaps it actually kept (3 to 7 hours). */
const ticks: { subject: string; at: string }[] = [];
for (let h = 0; h < 30; h++) {
  ticks.push({ subject: tickSubject("PUSH_TICK_SECRET", "database"), at: new Date(NOW.getTime() - h * 3_600_000 - 29 * 60_000).toISOString() });
}
for (const hoursAgo of [2.4, 7.1, 13.9, 18.7, 22.6, 26.4]) {
  ticks.push({ subject: tickSubject("CRON_SECRET", "github"), at: new Date(NOW.getTime() - hoursAgo * 3_600_000).toISOString() });
}
const clock = clockView(ticks, NOW);

/* The take log (#546): a week of takes, a few a day, with the waits and
   tokens a live take reports; one day with a failed answer, one with none. */
const logRows: (TakeLogRow & { at: string })[] = [];
[6, 4, 9, 0, 5, 7, 3].forEach((n, d) => {
  for (let k = 0; k < n; k++) {
    const at = new Date(NOW.getTime() - d * 86_400_000 - (k + 1) * 47 * 60_000).toISOString();
    const w = 1600 + ((k * 397 + d * 211) % 1400);
    const c = 3200 + ((k * 613 + d * 97) % 2600);
    logRows.push({
      at, status: d === 2 && k === 0 ? 502 : 200, duplicate: false, mode: "daily", region: "syd1",
      audio_kb: 240, take_s: 55 + ((k * 7) % 30), upload_ms: 280, gate_ms: 90, whisper_ms: w, coach_ms: c,
      coach_attempts: 1, coach_in_tok: 1100, coach_cache_read_tok: 2400, coach_cache_write_tok: k === 0 ? 2400 : 0,
      coach_out_tok: 380 + ((k * 31) % 120), coach_error: null, save_ms: 210, total_ms: 280 + 90 + w + c + 210,
    });
  }
});
const takes = takeDays(logRows, NOW, "Australia/Melbourne");
/* The north star (#550): the fixtures' testers and guests, read as every account. */
/* Older accounts for the read: six weeks of starters, a few a week, some
   back on day 14, one or two speaking all fourteen days. */
const older: { user_id: string; created_at: string }[] = [];
for (let w = 2; w < 8; w++) {
  for (let k = 0; k < 3 + ((w * 5) % 4); k++) {
    const id = `old-${w}-${k}`;
    const first = new Date(NOW.getTime() - (w * 7 + (k % 5)) * 86_400_000);
    const spoke = (d: number) => older.push({ user_id: id, created_at: new Date(first.getTime() + d * 86_400_000).toISOString() });
    spoke(0);
    if (k % 2 === 0) for (let d = 1; d < 4; d++) spoke(d);
    if ((k + w) % 3 === 0) for (let d = 4; d <= 14; d++) spoke(d);
    else if (k % 2 === 0) spoke(14);
  }
}
const star = northStar([...reps, ...older], NOW, "Australia/Melbourne", { viewerId: VIEWER });
process.stdout.write(JSON.stringify({ view, clock, takes, star }));
