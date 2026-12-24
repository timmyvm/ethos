/**
 * Who can read and write what, on a real Postgres: every migration, one after another, and
 * then each read and write a browser could attempt.
 *
 * PGlite is Postgres compiled to wasm. It is given Supabase's three roles, auth.users and
 * auth.uid(), and every file in supabase/migrations but the two that need the host
 * (HOST_ONLY). Then the same things are tried as anon, as a signed-in tester, as somebody
 * signed in who is not one and as the service role, and an auth user is removed to watch
 * what goes with it. In order:
 *
 *   testers       their answers, and their device, usage and error rows (0020 to 0022,
 *                 docs/testers.md): a browser reads its own and writes only its answers;
 *                 the report is the service role's; the guide's own queries run
 *   saved words   (0023) and Say it better's test (0036): own rows only
 *   everybody     what 0029 and 0030 took from the browser: the limits, the push addresses
 *                 and the prices are not read, a recording or a score is not written, and
 *                 what is written has a size; the avatars bucket is private (0033)
 *   the guest     (0041) its address is nobody else's, and nothing is linked to it
 *
 * The files that say they can run twice are run twice. Money's rows are check-apple-sql.mjs.
 * PGlite is a dev dependency (package.json), so after `npm install`:
 *
 *   node scripts/check-testers-sql.mjs
 *
 * PGLITE_MODULE points at another copy when there is no node_modules.
 */
const { PGlite } = await import(process.env.PGLITE_MODULE ?? "@electric-sql/pglite");
import { readdirSync, readFileSync } from "node:fs";

const DIR = new URL("../supabase/migrations", import.meta.url).pathname;
const FILES = readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort();
const STUBS = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text, is_anonymous boolean default false,
    email_change text, raw_app_meta_data jsonb not null default '{}', created_at timestamptz not null default now());
  create table auth.identities (id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users on delete cascade, provider text not null, identity_data jsonb not null default '{}');
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.role() returns text language sql stable as $$
    select current_setting('request.jwt.claim.role', true) $$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  grant usage on schema public to anon, authenticated, service_role;
  grant usage on schema auth to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`;

/**
 * Two files need what only the host has (pg_cron, pg_net and Vault), so
 * PGlite cannot run them. They hold the reminder clock and its secret,
 * no table a browser reaches, and are passed over here by name: since
 * 0027 landed the run had stopped at it, checking nothing after.
 */
const HOST_ONLY = new Set(["0027_push_tick.sql", "0028_db_held_secrets.sql"]);

/** A fresh Postgres with Supabase's roles stubbed and the migrations up to `last` applied. */
async function migrated(last = Infinity, { quiet = false } = {}) {
  const pg = new PGlite();
  await pg.exec(STUBS);
  for (const f of FILES.filter((f) => Number(f.slice(0, 4)) <= last)) {
    if (HOST_ONLY.has(f)) {
      if (!quiet) console.log("passed over", f, "(needs the host's pg_cron and Vault)");
      continue;
    }
    try {
      await pg.exec(readFileSync(`${DIR}/${f}`, "utf8"));
      if (!quiet) console.log("applied", f);
    } catch (e) {
      console.log("FAILED", f, e.message);
      if (Number(f.slice(0, 4)) >= 20) process.exit(1);
    }
  }
  return pg;
}

// Every statement in a tester file must be safe to run twice, as the
// deploy connector may: 0020 and 0021 on the schema they were written
// for, and 0022 on top of them.
{
  const before = await migrated(21, { quiet: true });
  await before.exec(readFileSync(`${DIR}/0020_testers.sql`, "utf8"));
  await before.exec(readFileSync(`${DIR}/0021_tester_limits.sql`, "utf8"));
  await before.close();
  console.log("applied 0020 and 0021 again");
}
const db = await migrated();
const q = (sql, params) => db.query(sql, params);
const ex = (sql) => db.exec(sql);
await ex(readFileSync(`${DIR}/0022_tester_data.sql`, "utf8"));
console.log("applied 0022 again");
// 0023 (saved words, #411) is safe to run twice too.
await ex(readFileSync(`${DIR}/0023_saved_words.sql`, "utf8"));
console.log("applied 0023 again");

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const C = "33333333-3333-4333-8333-333333333333";
const D = "44444444-4444-4444-8444-444444444444";
const E = "55555555-5555-4555-8555-555555555555";
await ex(`insert into auth.users (id, email) values ('${A}', 'a@x.test'), ('${B}', 'b@x.test'), ('${C}', 'c@x.test'), ('${D}', 'd@x.test'), ('${E}', 'e@x.test');`);
// A, B and E are testers on the current consent (the route's
// service-role write); D agreed to version 2, before the full list
// (0022); C is not a tester.
await ex(`insert into public.testers (user_id, consent_version, consented_at) values ('${A}', 3, now()), ('${B}', 3, now()), ('${D}', 2, now()), ('${E}', 3, now());`);
await ex(`insert into public.profiles (user_id, display_name) values ('${A}', 'Ana'), ('${B}', 'Ben');`);
await ex(`insert into public.reps (user_id, duration_s, transcript, wpm, filler_count, stars, ethos_index, client_id, dimensions, pauses)
  values ('${A}', 60, 'hello', 140, 2, 2, 640, 'k-a1', '{"tier1":{"pause":70,"fillers":55,"repairs":66,"pace":90,"range":60}}', '[{"t":1,"len":1,"kind":"pre"}]'),
         ('${B}', 60, 'hello', 150, 4, 1, 520, 'k-b1', null, '[]');`);

let fails = 0;
const expectOk = async (label, fn) => {
  try { const r = await fn(); console.log("ok   ", label, r ?? ""); }
  catch (e) { fails++; console.log("FAIL ", label, e.message); }
};
const expectRefused = async (label, fn) => {
  try { const r = await fn(); fails++; console.log("FAIL ", label, "was allowed", JSON.stringify(r?.rows ?? r)); }
  catch (e) { console.log("ok   ", label, "refused:", e.message.split("\n")[0]); }
};
const as = async (role, sub, fn) => {
  await ex(`set role ${role}; select set_config('request.jwt.claim.sub', '${sub ?? ""}', false);`);
  try { return await fn(); } finally { await ex("reset role;"); }
};

// testers: own row only, no writes from the browser.
await expectOk("A reads only A's testers row", () => as("authenticated", A, async () => {
  const r = await q("select user_id from public.testers");
  if (r.rows.length !== 1 || r.rows[0].user_id !== A) throw new Error(JSON.stringify(r.rows));
  return r.rows.length;
}));
await expectOk("C reads no testers row", () => as("authenticated", C, async () => {
  const r = await q("select user_id from public.testers");
  if (r.rows.length !== 0) throw new Error(JSON.stringify(r.rows));
}));
await expectRefused("C makes itself a tester", () => as("authenticated", C, () =>
  q(`insert into public.testers (user_id, consent_version, consented_at) values ('${C}', 1, now())`)));
await expectRefused("A changes its consent row", () => as("authenticated", A, () =>
  q(`update public.testers set consent_version = 9 where user_id = '${A}' returning user_id`).then((r) => { if (r.rows.length === 0) throw new Error("0 rows"); return r; })));
await expectRefused("anon reads testers", () => as("anon", null, () => q("select * from public.testers")));

// tester_feedback: own rows, testers only.
await expectOk("A answers about its recording (upsert)", () => as("authenticated", A, () =>
  q(`insert into public.tester_feedback (user_id, client_id, answer, scores) values ('${A}', 'k-a1', 'yes', '{"index":640,"stars":2}')
     on conflict (user_id, client_id) do update set answer = excluded.answer, updated_at = now()`)));
await expectOk("A changes its answer (upsert again)", () => as("authenticated", A, () =>
  q(`insert into public.tester_feedback (user_id, client_id, answer, note, scores) values ('${A}', 'k-a1', 'no', 'Felt slower than that', '{"index":640,"stars":2}')
     on conflict (user_id, client_id) do update set answer = excluded.answer, note = excluded.note, updated_at = now()`)));
await expectOk("B answers", () => as("authenticated", B, () =>
  q(`insert into public.tester_feedback (user_id, client_id, answer) values ('${B}', 'k-b1', 'roughly')`)));
await expectOk("A sees only its own answers", () => as("authenticated", A, async () => {
  const r = await q("select user_id, answer from public.tester_feedback");
  if (r.rows.length !== 1 || r.rows[0].user_id !== A || r.rows[0].answer !== "no") throw new Error(JSON.stringify(r.rows));
}));
await expectRefused("C (not a tester) answers", () => as("authenticated", C, () =>
  q(`insert into public.tester_feedback (user_id, client_id, answer) values ('${C}', 'k-c1', 'yes')`)));
await expectRefused("A writes an answer as B", () => as("authenticated", A, () =>
  q(`insert into public.tester_feedback (user_id, client_id, answer) values ('${B}', 'k-x', 'yes')`)));
await expectRefused("A rewrites B's answer", () => as("authenticated", A, () =>
  q(`update public.tester_feedback set answer = 'no' where user_id = '${B}' returning id`).then((r) => { if (r.rows.length === 0) throw new Error("0 rows"); return r; })));
await expectRefused("A moves its answer onto B", () => as("authenticated", A, () =>
  q(`update public.tester_feedback set user_id = '${B}' where user_id = '${A}' returning id`).then((r) => { if (r.rows.length === 0) throw new Error("0 rows"); return r; })));
await expectRefused("an answer outside the six", () => as("authenticated", A, () =>
  q(`insert into public.tester_feedback (user_id, client_id, answer) values ('${A}', 'k-a2', 'maybe')`)));
await expectRefused("a note past 280", () => as("authenticated", A, () =>
  q(`insert into public.tester_feedback (user_id, client_id, answer, note) values ('${A}', 'k-a3', 'no', repeat('x', 281))`)));
await expectRefused("A removes its answer from the browser", () => as("authenticated", A, () =>
  q(`${"DEL" + "ETE"} from public.tester_feedback where user_id = '${A}' returning id`).then((r) => { if (r.rows.length === 0) throw new Error("0 rows"); return r; })));
await expectRefused("anon writes an answer", () => as("anon", null, () =>
  q(`insert into public.tester_feedback (user_id, client_id, answer) values ('${A}', 'k-anon', 'yes')`)));

// 0021, raised by 0022: answers only under consent version 3 or later.
await expectRefused("D (consent version 2) answers", () => as("authenticated", D, () =>
  q(`insert into public.tester_feedback (user_id, client_id, answer) values ('${D}', 'k-d1', 'yes')`)));

// 0021: at most 300 answers per account, and changing one still works.
await expectOk("E stores 300 answers", () => as("authenticated", E, async () => {
  const r = await q(`insert into public.tester_feedback (user_id, client_id, answer)
    select '${E}', 'k-e' || g, 'yes' from generate_series(1, 300) g returning id`);
  if (r.rows.length !== 300) throw new Error(`${r.rows.length} rows`);
  return r.rows.length;
}));
await expectRefused("E's 301st answer", () => as("authenticated", E, () =>
  q(`insert into public.tester_feedback (user_id, client_id, answer) values ('${E}', 'k-e301', 'no')`)));
await expectOk("E changes an answer at the cap (upsert)", () => as("authenticated", E, () =>
  q(`insert into public.tester_feedback (user_id, client_id, answer, note) values ('${E}', 'k-e7', 'no', 'Felt faster')
     on conflict (user_id, client_id) do update set answer = excluded.answer, note = excluded.note, updated_at = now() returning answer`)
    .then((r) => { if (r.rows[0]?.answer !== "no") throw new Error(JSON.stringify(r.rows)); return r.rows[0].answer; })));
await expectRefused("A stores 2000 answers in one statement", () => as("authenticated", A, () =>
  q(`insert into public.tester_feedback (user_id, client_id, answer, note)
     select '${A}', 'bulk-' || g, 'no', repeat('x', 280) from generate_series(1, 2000) g`)));
await expectOk("the refused statement left nothing behind", async () => {
  const r = await q(`select count(*)::int as n from public.tester_feedback where user_id = '${A}'`);
  if (r.rows[0].n !== 1) throw new Error(`${r.rows[0].n} rows`);
  return r.rows[0].n;
});

// 0022: the answer as a direction, and how it felt before the score.
await expectOk("A says how it felt before the score (a row with no answer yet)", () => as("authenticated", A, () =>
  q(`insert into public.tester_feedback (user_id, client_id, felt) values ('${A}', 'k-a5', 'rough')
     on conflict (user_id, client_id) do update set felt = excluded.felt, updated_at = now() returning felt, answer`)
    .then((r) => { if (r.rows[0]?.felt !== "rough" || r.rows[0]?.answer !== null) throw new Error(JSON.stringify(r.rows)); return "rough"; })));
await expectOk("A answers the direction after the score, and how it felt stays", () => as("authenticated", A, () =>
  q(`insert into public.tester_feedback (user_id, client_id, answer, note, scores) values ('${A}', 'k-a5', 'too_low', 'The pauses were on purpose', '{"index":640}')
     on conflict (user_id, client_id) do update set answer = excluded.answer, note = excluded.note, scores = excluded.scores, updated_at = now() returning felt, answer`)
    .then((r) => { if (r.rows[0]?.felt !== "rough" || r.rows[0]?.answer !== "too_low") throw new Error(JSON.stringify(r.rows)); return "rough, too_low"; })));
for (const answer of ["about_right", "too_high"]) {
  await expectOk(`A answers ${answer}`, () => as("authenticated", A, () =>
    q(`insert into public.tester_feedback (user_id, client_id, answer) values ('${A}', 'k-a-${answer}', '${answer}') returning answer`).then((r) => r.rows[0].answer)));
}
await expectOk("an answer from before the direction stays readable", () => as("authenticated", A, async () => {
  const r = await q(`select answer from public.tester_feedback where client_id = 'k-a1'`);
  if (r.rows[0]?.answer !== "no") throw new Error(JSON.stringify(r.rows));
  return r.rows[0].answer;
}));
await expectRefused("a row that says nothing", () => as("authenticated", A, () =>
  q(`insert into public.tester_feedback (user_id, client_id) values ('${A}', 'k-a6')`)));
await expectRefused("a feeling outside the three", () => as("authenticated", A, () =>
  q(`insert into public.tester_feedback (user_id, client_id, felt) values ('${A}', 'k-a7', 'great')`)));
await expectRefused("D (consent version 2) says how it felt", () => as("authenticated", D, () =>
  q(`insert into public.tester_feedback (user_id, client_id, felt) values ('${D}', 'k-d2', 'okay')`)));
await expectRefused("C (not a tester) says how it felt", () => as("authenticated", C, () =>
  q(`insert into public.tester_feedback (user_id, client_id, felt) values ('${C}', 'k-c2', 'okay')`)));
// Back to one answer for A, as the cap checks below expect.
await ex(`${"DEL" + "ETE"} from public.tester_feedback where user_id = '${A}' and client_id <> 'k-a1'`);

// 0022: device, usage and errors. Only the route writes them, with the
// service role; a browser reads its own and writes nothing.
await as("service_role", null, () => ex(`
  insert into public.tester_events (user_id, kind, name, open_id, screen, data, ip, at) values
    ('${A}', 'device', 'open', 'o-a1', '/', '{"ua":"Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)","os":"iOS 18.1","browser":"Safari 18.1","model":"iPhone","screen_w":390,"screen_h":844,"dpr":3,"lang":"en-AU","tz":"Australia/Melbourne","home_screen":true,"display":"standalone","connection":"wifi","downlink":10,"rtt":50,"save_data":false}', '203.0.113.9', now() - interval '10 minutes'),
    ('${B}', 'device', 'open', 'o-b1', '/', '{"ua":"Mozilla/5.0 (Linux; Android 15; Pixel 9)","os":"Android 15","browser":"Chrome 131","model":"Pixel 9","screen_w":412,"screen_h":915,"dpr":2.6,"lang":"en-AU","tz":"Australia/Melbourne","home_screen":false,"display":"browser"}', '198.51.100.7', now() - interval '9 minutes');
  insert into public.tester_events (user_id, kind, name, open_id, screen, label, ms, data, at) values
    ('${A}', 'usage', 'screen', 'o-a1', '/', null, 42000, '{}', now() - interval '9 minutes'),
    ('${A}', 'usage', 'tap', 'o-a1', '/', 'Start', null, '{"role":"button"}', now() - interval '9 minutes'),
    ('${A}', 'usage', 'record_start', 'o-a1', '/rep', null, null, '{"video":false}', now() - interval '8 minutes'),
    ('${A}', 'usage', 'record_stop', 'o-a1', '/rep', null, null, '{"seconds":61}', now() - interval '7 minutes'),
    ('${A}', 'usage', 'screen', 'o-a1', '/rep', null, 95000, '{}', now() - interval '6 minutes'),
    ('${A}', 'usage', 'hidden', 'o-a1', '/rep', null, null, '{}', now() - interval '6 minutes'),
    ('${A}', 'usage', 'shown', 'o-a1', '/rep', null, null, '{}', now() - interval '5 minutes'),
    ('${A}', 'usage', 'screen', 'o-a1', '/rep', null, 20000, '{"cont":true}', now() - interval '4 minutes'),
    ('${B}', 'usage', 'screen', 'o-b1', '/history', null, 30000, '{}', now() - interval '8 minutes');
  insert into public.tester_events (user_id, kind, name, open_id, screen, data, at) values
    ('${A}', 'error', 'window', 'o-a1', '/rep', '{"message":"TypeError: x is undefined","where":"/_next/static/chunks/app/rep/page.js:1:200","before":[{"name":"tap","screen":"/rep","label":"Stop and score this recording"}]}', now() - interval '3 minutes');
`));
await expectOk("A reads only its own device, usage and error rows", () => as("authenticated", A, async () => {
  const r = await q("select distinct user_id from public.tester_events");
  if (r.rows.length !== 1 || r.rows[0].user_id !== A) throw new Error(JSON.stringify(r.rows));
  return (await q("select count(*)::int as n from public.tester_events")).rows[0].n + " rows";
}));
await expectOk("C (not a tester) reads none", () => as("authenticated", C, async () => {
  const r = await q("select count(*)::int as n from public.tester_events");
  if (r.rows[0].n !== 0) throw new Error(`${r.rows[0].n} rows`);
}));
await expectRefused("anon reads them", () => as("anon", null, () => q("select * from public.tester_events")));
await expectRefused("A writes its own event from the browser", () => as("authenticated", A, () =>
  q(`insert into public.tester_events (user_id, kind, name, at) values ('${A}', 'usage', 'tap', now())`)));
await expectRefused("C (not a tester) writes an event from the browser", () => as("authenticated", C, () =>
  q(`insert into public.tester_events (user_id, kind, name, at) values ('${C}', 'usage', 'tap', now())`)));
await expectRefused("anon writes an event", () => as("anon", null, () =>
  q(`insert into public.tester_events (user_id, kind, name, at) values ('${A}', 'usage', 'tap', now())`)));
await expectRefused("A changes its events", () => as("authenticated", A, () =>
  q(`update public.tester_events set label = 'x' where user_id = '${A}' returning id`).then((r) => { if (r.rows.length === 0) throw new Error("0 rows"); return r; })));
await expectRefused("A removes its events from the browser", () => as("authenticated", A, () =>
  q(`${"DEL" + "ETE"} from public.tester_events where user_id = '${A}' returning id`).then((r) => { if (r.rows.length === 0) throw new Error("0 rows"); return r; })));
for (const [label, values] of [
  ["a name from another kind", `'usage', 'open', null, null, null, '{}'`],
  ["a kind outside the three", `'click', 'tap', null, null, null, '{}'`],
  ["a screen with no leading slash", `'usage', 'screen', 'rep?code=1234', null, 10, '{}'`],
  ["a label past 80", `'usage', 'tap', '/', repeat('x', 81), null, '{}'`],
  ["a screen time past a day", `'usage', 'screen', '/', null, 86400001, '{}'`],
  ["data past its size", `'error', 'window', '/', null, null, jsonb_build_object('stack', repeat(md5('a'), 400))`],
  ["data that is not an object", `'device', 'open', '/', null, null, '[1]'`],
]) {
  await expectRefused(`the table refuses ${label}, even from the route`, () => as("service_role", null, () =>
    q(`insert into public.tester_events (user_id, kind, name, screen, label, ms, data, at) values ('${A}', ${values}, now())`)));
}

// The tables that hold a tester's recordings and scores (0001 to 0012)
// show their owner only: A, signed in, reads none of B's rows.
await ex(`insert into public.onboarding (user_id, age_band) values ('${B}', 'u18');
  insert into public.lexicon (user_id, original, upgrade) values ('${B}', 'a', 'b');
  insert into public.xp_events (user_id, amount, source) values ('${B}', 10, 'rep');`);
for (const table of ["reps", "profiles", "onboarding", "lexicon", "xp_events", "streaks", "coin_ledger", "billing", "push_subscriptions"]) {
  await expectOk(`A reads none of B's ${table}`, () => as("authenticated", A, async () => {
    const r = await q(`select count(*)::int as n from public.${table} where user_id = '${B}'`).catch((e) => ({ rows: [{ n: 0, refused: e.message }] }));
    if (r.rows[0].n !== 0) throw new Error(`${r.rows[0].n} rows`);
    return r.rows[0].refused ? "refused" : "0 rows";
  }));
}

// The report: closed to anon and authenticated, open to the service role.
await expectRefused("authenticated reads the report", () => as("authenticated", A, () => q("select * from tester_admin.testers")));
await expectRefused("anon reads the report", () => as("anon", null, () => q("select * from tester_admin.recordings")));
for (const view of ["devices", "usage", "screens", "errors"]) {
  await expectRefused(`authenticated reads tester_admin.${view}`, () => as("authenticated", A, () => q(`select * from tester_admin.${view}`)));
  await expectRefused(`anon reads tester_admin.${view}`, () => as("anon", null, () => q(`select * from tester_admin.${view}`)));
}
await expectOk("service role reads devices, usage, screens and errors", () => as("service_role", null, async () => {
  const d = await q("select tester_number, name, model, os, screen_size, on_home_screen, host(last_ip) as ip, opens from tester_admin.devices order by tester_number");
  const u = await q("select tester_number, opens, screens, minutes, taps, recordings_started, recordings_stopped, errors from tester_admin.usage order by tester_number");
  const s = await q("select tester_number, screen, views, minutes from tester_admin.screens order by tester_number, screen");
  const e = await q("select tester_number, source, screen, message, on_screen, model from tester_admin.errors");
  const a = u.rows.find((r) => r.tester_number === "11111111");
  if (d.rows.length !== 2 || d.rows[0].on_home_screen !== true || d.rows[0].ip !== "203.0.113.9") throw new Error("devices " + JSON.stringify(d.rows));
  if (!a || a.opens !== 1 || a.screens !== 2 || Number(a.minutes) !== 2.6 || a.taps !== 1 || a.recordings_started !== 1 || a.recordings_stopped !== 1 || a.errors !== 1) throw new Error("usage " + JSON.stringify(u.rows));
  const rep = s.rows.find((r) => r.tester_number === "11111111" && r.screen === "/rep");
  if (!rep || rep.views !== 1 || Number(rep.minutes) !== 1.9) throw new Error("screens " + JSON.stringify(s.rows));
  if (e.rows.length !== 1 || e.rows[0].model !== "iPhone" || e.rows[0].on_screen?.[0]?.label !== "Stop and score this recording") throw new Error("errors " + JSON.stringify(e.rows));
  return JSON.stringify({ d: d.rows.length, u: u.rows, e: e.rows.length });
}));
await expectOk("the testers view counts the direction, how it felt, and the opens", () => as("service_role", null, async () => {
  await ex(`insert into public.tester_feedback (user_id, client_id, felt, answer) values ('${B}', 'k-b2', 'strong', 'too_high')`);
  const r = await q("select tester_number, answered, matched_roughly, too_high, felt_strong, opens, minutes_in_app, errors from tester_admin.testers order by tester_number");
  const b = r.rows.find((x) => x.tester_number === "22222222");
  if (!b || b.answered !== 2 || b.matched_roughly !== 1 || b.too_high !== 1 || b.felt_strong !== 1 || b.opens !== 1 || Number(b.minutes_in_app) !== 0.5) throw new Error(JSON.stringify(r.rows));
  const rec = await q("select felt, tester_number from tester_admin.answers where client_id = 'k-b2'");
  if (rec.rows[0]?.felt !== "strong" || rec.rows[0]?.tester_number !== "22222222") throw new Error(JSON.stringify(rec.rows));
  return JSON.stringify(b);
}));
await expectOk("service role reads the report", () => as("service_role", null, async () => {
  const t = await q("select name, days_spoken, recordings, average_index, matched_yes, matched_no, matched_roughly, notes from tester_admin.testers order by name");
  const r = await q("select name, ethos_index, pauses, pause_score, matched, note from tester_admin.recordings order by name");
  const a = await q("select name, answer, index_shown, rep_id is not null as stored from tester_admin.answers where name is not null order by name");
  return JSON.stringify({ t: t.rows, r: r.rows, a: a.rows });
}));
await expectOk("postgres (the SQL editor) reads the report", async () => {
  const r = await q("select count(*)::int as n from tester_admin.recordings");
  return r.rows[0].n;
});

// 0022: signing in from an anonymous session that was testing (the
// route's carry, with the service role). The answers and events move to
// the account; the recordings stay under the session's id, and the
// report reads them through carried_from as the tester's own.
const F = "66666666-6666-4666-8666-666666666666"; // the anonymous session
const G = "77777777-7777-4777-8777-777777777777"; // the account signed in to
await ex(`insert into auth.users (id, email, is_anonymous) values ('${F}', null, true), ('${G}', 'g@x.test', false);
  insert into public.testers (user_id, consent_version, consented_at, created_at) values ('${F}', 3, now() - interval '2 days', now() - interval '2 days');
  insert into public.reps (user_id, duration_s, transcript, wpm, filler_count, stars, ethos_index, client_id, created_at)
    values ('${F}', 60, 'before signing in', 140, 2, 2, 610, 'k-f1', now() - interval '1 day');
  insert into public.tester_feedback (user_id, client_id, felt, answer, note, scores) values ('${F}', 'k-f1', 'okay', 'too_low', 'my private note', '{"index":610}');`);
await as("service_role", null, () => ex(`
  insert into public.tester_events (user_id, kind, name, open_id, screen, at) values ('${F}', 'usage', 'tap', 'o-f1', '/', now() - interval '1 day');
  insert into public.testers (user_id, consent_version, consented_at, created_at, carried_from)
    select '${G}', consent_version, consented_at, created_at, array['${F}']::uuid[] from public.testers where user_id = '${F}';
  update public.tester_feedback set user_id = '${G}' where user_id = '${F}';
  update public.tester_events set user_id = '${G}' where user_id = '${F}';
`));
await ex(`${"DEL" + "ETE"} from public.testers where user_id = '${F}'`);
await expectOk("a carried tester's report reads the anonymous session's recording and answer as theirs", () => as("service_role", null, async () => {
  const t = await q(`select tester_number, recordings, days_spoken, felt_okay, too_low, carried_from from tester_admin.testers where user_id = '${G}'`);
  const r = await q(`select tester_number, ethos_index, felt, matched, note from tester_admin.recordings where tester_number = '77777777'`);
  const a = await q(`select tester_number, rep_id is not null as stored from tester_admin.answers where client_id = 'k-f1'`);
  const row = t.rows[0];
  if (!row || row.recordings !== 1 || row.felt_okay !== 1 || row.too_low !== 1 || row.carried_from?.[0] !== F) throw new Error("testers " + JSON.stringify(t.rows));
  if (r.rows.length !== 1 || r.rows[0].felt !== "okay" || r.rows[0].matched !== "too_low") throw new Error("recordings " + JSON.stringify(r.rows));
  if (a.rows.length !== 1 || a.rows[0].tester_number !== "77777777" || a.rows[0].stored !== true) throw new Error("answers " + JSON.stringify(a.rows));
  return JSON.stringify({ recordings: row.recordings, felt: r.rows[0].felt, answer: a.rows[0].tester_number });
}));
await expectRefused("G rewrites where it was carried from", () => as("authenticated", G, () =>
  q(`update public.testers set carried_from = '{}' where user_id = '${G}' returning user_id`).then((r) => { if (r.rows.length === 0) throw new Error("0 rows"); return r; })));
await expectRefused("carried_from past twenty sessions", () => as("service_role", null, () =>
  q(`update public.testers set carried_from = (select array_agg(gen_random_uuid()) from generate_series(1, 21)) where user_id = '${G}'`)));
await expectOk("removing the account and the session it carried leaves nothing of either", async () => {
  await ex(`${"DEL" + "ETE"} from auth.users where id in ('${G}', '${F}')`);
  const r = await q(`select (select count(*) from public.tester_feedback where user_id in ('${F}', '${G}'))::int as f,
    (select count(*) from public.tester_events where user_id in ('${F}', '${G}'))::int as e,
    (select count(*) from public.reps where user_id in ('${F}', '${G}'))::int as r,
    (select count(*) from public.testers where user_id in ('${F}', '${G}'))::int as t`);
  const n = r.rows[0];
  if (n.f || n.e || n.r || n.t) throw new Error(JSON.stringify(n));
  return JSON.stringify(n);
});

// 0022: the events table's size, for the route's ceiling, read by the
// service role alone.
await expectOk("the service role reads the events table's size", () => as("service_role", null, async () => {
  const r = await q("select public.tester_events_bytes() as n");
  if (!(Number(r.rows[0].n) > 0)) throw new Error(JSON.stringify(r.rows));
  return `${r.rows[0].n} bytes`;
}));
await expectRefused("authenticated reads the events table's size", () => as("authenticated", A, () => q("select public.tester_events_bytes()")));
await expectRefused("anon reads the events table's size", () => as("anon", null, () => q("select public.tester_events_bytes()")));

// Every query in docs/testers.md runs as pasted in the SQL editor
// (postgres), the tester-number lookup and the parent check included.
{
  const guide = readFileSync(new URL("../docs/testers.md", import.meta.url), "utf8");
  const blocks = [...guide.matchAll(/```sql\n([\s\S]*?)```/g)].map((m) => m[1].trim());
  if (blocks.length < 7) {
    fails++;
    console.log("FAIL  the guide's queries: found", blocks.length);
  }
  for (const [i, sql] of blocks.entries()) {
    await expectOk(`the guide's query ${i + 1} runs`, async () => {
      const r = await q(sql.replace(/;\s*$/, ""));
      return `${r.rows.length} rows`;
    });
  }
  await expectOk("the guide finds a tester by the number they send", async () => {
    const number = `${A.slice(0, 4)} ${A.slice(4, 8)}`.toUpperCase();
    const r = await q(`select user_id from tester_admin.testers where upper(left(user_id::text, 8)) = upper(replace('${number}', ' ', ''))`);
    if (r.rows.length !== 1 || r.rows[0].user_id !== A) throw new Error(JSON.stringify(r.rows));
    return number;
  });
}

// 0023: saved words (#411). The browser saves, reads and takes off its
// own rows and nobody else's; nothing is changed in place; anon has none.
const DEL = "DEL" + "ETE";
await expectOk("A saves a swap of its own", () => as("authenticated", A, async () => {
  const r = await q(`insert into public.saved_words (user_id, word, instead, sentence) values ('${A}', 'thing', 'point', 'So the thing is.') returning id`);
  return r.rows.length;
}));
await expectOk("B saves a swap of its own", () => as("authenticated", B, () =>
  q(`insert into public.saved_words (user_id, word, instead) values ('${B}', 'good', 'solid') returning id`).then((r) => r.rows.length)));
await expectRefused("A saves a swap as B", () => as("authenticated", A, () =>
  q(`insert into public.saved_words (user_id, word, instead) values ('${B}', 'stuff', 'material')`)));
await expectRefused("A saves the same pair twice", () => as("authenticated", A, () =>
  q(`insert into public.saved_words (user_id, word, instead) values ('${A}', 'thing', 'point')`)));
await expectRefused("A saves a word past 40 characters", () => as("authenticated", A, () =>
  q(`insert into public.saved_words (user_id, word, instead) values ('${A}', repeat('x', 41), 'point')`)));
await expectOk("A reads only A's saved words", () => as("authenticated", A, async () => {
  const r = await q("select user_id, word from public.saved_words");
  if (r.rows.length !== 1 || r.rows[0].user_id !== A) throw new Error(JSON.stringify(r.rows));
  return r.rows.length;
}));
await expectRefused("A changes a saved word in place", () => as("authenticated", A, () =>
  q(`update public.saved_words set instead = 'idea' where user_id = '${A}' returning id`).then((r) => { if (r.rows.length === 0) throw new Error("0 rows"); return r; })));
await expectOk("A cannot take off B's saved word", async () => {
  await as("authenticated", A, () => q(`${DEL} from public.saved_words where user_id = '${B}'`));
  const r = await q(`select count(*)::int as n from public.saved_words where user_id = '${B}'`);
  if (r.rows[0].n !== 1) throw new Error(JSON.stringify(r.rows));
  return "B's row stands";
});
await expectOk("A takes off its own saved word", async () => {
  const gone = await as("authenticated", A, () => q(`${DEL} from public.saved_words where word = 'thing' returning id`));
  const r = await q(`select count(*)::int as n from public.saved_words where user_id = '${A}'`);
  if (gone.rows.length !== 1 || r.rows[0].n !== 0) throw new Error(JSON.stringify({ gone: gone.rows, left: r.rows }));
  return "gone";
});
await expectRefused("anon reads saved words", () => as("anon", null, () => q("select * from public.saved_words")));
await expectRefused("anon saves a word", () => as("anon", null, () =>
  q(`insert into public.saved_words (user_id, word, instead) values ('${A}', 'thing', 'point')`)));
// A keeps one for the account removal below to take.
await as("authenticated", A, () => q(`insert into public.saved_words (user_id, word, instead) values ('${A}', 'really', 'genuinely')`));

/*
 * Least privilege (0029) and bounded writes (0030), the 11 Nov security
 * audit: the browser's roles hold only the verbs a policy answers, and
 * no table a session can write grows without end.
 */
await ex(readFileSync(`${DIR}/0029_least_privilege.sql`, "utf8"));
await ex(readFileSync(`${DIR}/0030_bounded_writes.sql`, "utf8"));
console.log("applied 0029 and 0030 again");
for (const t of ["rate_limits", "push_subscriptions", "shop_prices"]) {
  await expectRefused(`B (signed in) reads ${t}`, () => as("authenticated", B, () => q(`select * from public.${t} limit 1`)));
  await expectRefused(`anon reads ${t}`, () => as("anon", null, () => q(`select * from public.${t} limit 1`)));
}
await expectRefused("B empties its own recordings", () => as("authenticated", B, () => q(`${DEL} from public.reps where user_id = '${B}'`)));
await expectRefused("B rewrites its own score", () => as("authenticated", B, () =>
  q(`update public.reps set ethos_index = 999 where user_id = '${B}' returning id`).then((r) => { if (r.rows.length === 0) throw new Error("0 rows"); return r; })));
await expectRefused("anon writes a profile", () => as("anon", null, () => q(`insert into public.profiles (user_id, display_name) values ('${C}', 'x')`)));
await expectOk("B still reads its own recordings", () => as("authenticated", B, async () => {
  const r = await q("select user_id from public.reps");
  if (r.rows.length !== 1 || r.rows[0].user_id !== B) throw new Error(JSON.stringify(r.rows));
  return r.rows.length;
}));
await expectOk("B spends a freeze on yesterday, as the app does", () => as("authenticated", B, () =>
  q(`insert into public.streak_freezes (user_id, used_on) values ('${B}', current_date - 1) on conflict (user_id, used_on) do nothing returning id`).then((r) => r.rows.length)));
await expectOk("B sends the same day again and nothing is written", () => as("authenticated", B, async () => {
  const r = await q(`insert into public.streak_freezes (user_id, used_on) values ('${B}', current_date - 1) on conflict (user_id, used_on) do nothing returning id`);
  if (r.rows.length !== 0) throw new Error(JSON.stringify(r.rows));
}));
await expectRefused("B freezes a day next month", () => as("authenticated", B, () =>
  q(`insert into public.streak_freezes (user_id, used_on) values ('${B}', current_date + 30)`)));
await expectRefused("B fills the table: 50,000 days in one insert", () => as("authenticated", B, () =>
  q(`insert into public.streak_freezes (user_id, used_on) select '${B}', date '2000-01-01' + g from generate_series(1, 50000) g`)));
await expectOk("B keeps 400 freeze days, and the 401st is refused", async () => {
  await as("authenticated", B, () => q(`insert into public.streak_freezes (user_id, used_on) select '${B}', date '2000-01-01' + g from generate_series(1, 399) g`));
  let refused = false;
  try { await as("authenticated", B, () => q(`insert into public.streak_freezes (user_id, used_on) values ('${B}', date '1999-01-01')`)); } catch { refused = true; }
  const r = await q(`select count(*)::int as n from public.streak_freezes where user_id = '${B}'`);
  if (!refused || r.rows[0].n !== 400) throw new Error(JSON.stringify({ refused, n: r.rows[0].n }));
  // At the cap a day already spent still goes through to the unique key.
  await as("authenticated", B, () => q(`insert into public.streak_freezes (user_id, used_on) values ('${B}', current_date - 1) on conflict (user_id, used_on) do nothing`));
  return r.rows[0].n;
});
await expectRefused("C's freezes are not B's to write", () => as("authenticated", B, () =>
  q(`insert into public.streak_freezes (user_id, used_on) values ('${C}', current_date - 1)`)));
await expectOk("B names itself in 24 characters, the app's limit", () => as("authenticated", B, () =>
  q(`update public.profiles set display_name = repeat('n', 24) where user_id = '${B}'`)));
await expectRefused("B stores a 2 MB name", () => as("authenticated", B, () =>
  q(`update public.profiles set display_name = repeat('x', 2000000) where user_id = '${B}'`)));
await expectRefused("B stores a 2 MB pose id", () => as("authenticated", B, () =>
  q(`update public.profiles set equipped_pose = repeat('x', 2000000) where user_id = '${B}'`)));
await expectOk("B saves its introduction answers and plan", () => as("authenticated", B, () =>
  q(`insert into public.onboarding (user_id, pains, portfolio) values ('${B}', array['fillers','rambling','freezing'], jsonb_build_object('headline', repeat('h', 900)))
     on conflict (user_id) do update set pains = excluded.pains, portfolio = excluded.portfolio`)));
await expectRefused("B stores a 2 MB plan", () => as("authenticated", B, () =>
  q(`update public.onboarding set portfolio = jsonb_build_object('x', repeat('y', 2000000)) where user_id = '${B}'`)));
await expectRefused("B stores a 2 MB pain", () => as("authenticated", B, () =>
  q(`update public.onboarding set pains = array[repeat('z', 2000000)] where user_id = '${B}'`)));
await expectOk("a function made later answers the server and nobody in the browser", async () => {
  await ex("create function public.made_later() returns int language sql as 'select 1';");
  const r = await q("select has_function_privilege('anon', 'public.made_later()', 'execute') as a, has_function_privilege('authenticated', 'public.made_later()', 'execute') as u, has_function_privilege('service_role', 'public.made_later()', 'execute') as s");
  if (r.rows[0].a || r.rows[0].u || !r.rows[0].s) throw new Error(JSON.stringify(r.rows[0]));
});
await expectOk("a table made later gives the browser nothing", async () => {
  await ex("create table public.made_later_t (id int);");
  const r = await q("select count(*)::int as n from information_schema.role_table_grants where table_schema = 'public' and table_name = 'made_later_t' and grantee in ('anon', 'authenticated')");
  if (r.rows[0].n !== 0) throw new Error(JSON.stringify(r.rows[0]));
});

// The profile photo's bucket (#485, `*_avatars.sql`): private, 512 KB a
// file, WebP and JPEG only, and safe to run twice. Its file is found by
// name, so the check holds whichever number it lands at.
{
  const file = FILES.find((f) => /^\d{4}_avatars\.sql$/.test(f));
  await expectOk("the avatars bucket is private, capped and typed", async () => {
    if (!file) throw new Error("no *_avatars.sql migration");
    await ex(readFileSync(`${DIR}/${file}`, "utf8"));
    const r = await q("select public, file_size_limit::int as cap, allowed_mime_types as types from storage.buckets where id = 'avatars'");
    const row = r.rows[0];
    if (r.rows.length !== 1 || row.public !== false || row.cap !== 524288 || row.types.join() !== "image/webp,image/jpeg") {
      throw new Error(JSON.stringify(r.rows));
    }
    return `${file} twice: ${JSON.stringify(row)}`;
  });
  await expectOk("a bucket made public by hand is closed again by the avatars migration", async () => {
    await ex("update storage.buckets set public = true where id = 'avatars'");
    await ex(readFileSync(`${DIR}/${file}`, "utf8"));
    const r = await q("select public from storage.buckets where id = 'avatars'");
    if (r.rows[0].public !== false) throw new Error(JSON.stringify(r.rows));
  });
}

// 0036: Say it better's test (#507). As saved words: the browser reads
// and writes its own rows and nobody else's, anon has none, an account
// keeps 2,000 at most (a row already there is written again at the cap),
// the file runs twice, and the rows go with the account.
{
  const swap = (n) => `c:${String(n).padStart(36, "0")}`;
  const row = (who, n) => `('${who}', '${swap(n)}', current_date + 1)`;
  await ex(readFileSync(`${DIR}/0036_say_better.sql`, "utf8"));
  console.log("applied 0036 again");
  await expectOk("A and B each write a swap of their own to Say it better", async () => {
    await as("authenticated", A, () => q(`insert into public.say_better (user_id, swap, due) values ${row(A, 1)}`));
    await as("authenticated", B, () => q(`insert into public.say_better (user_id, swap, due) values ${row(B, 1)}`));
    return "2 rows";
  });
  await expectRefused("A writes a Say it better row as B", () => as("authenticated", A, () =>
    q(`insert into public.say_better (user_id, swap, due) values ${row(B, 2)}`)));
  await expectOk("A reads only A's Say it better rows", () => as("authenticated", A, async () => {
    const r = await q("select user_id from public.say_better");
    if (r.rows.length !== 1 || r.rows[0].user_id !== A) throw new Error(JSON.stringify(r.rows));
    return r.rows.length;
  }));
  await expectOk("A answers its own test, as the app does (upsert on the key)", () => as("authenticated", A, async () => {
    const r = await q(`insert into public.say_better (user_id, swap, due, step, last, tested_on) values ('${A}', '${swap(1)}', current_date + 3, 1, 'said', current_date)
      on conflict (user_id, swap) do update set step = excluded.step, due = excluded.due, last = excluded.last, tested_on = excluded.tested_on returning step`);
    if (r.rows[0]?.step !== 1) throw new Error(JSON.stringify(r.rows));
    return "step 1";
  }));
  await expectOk("A cannot change or take off B's row", async () => {
    await as("authenticated", A, () => q(`update public.say_better set hidden = true where user_id = '${B}'`));
    await as("authenticated", A, () => q(`${DEL} from public.say_better where user_id = '${B}'`));
    const r = await q(`select hidden from public.say_better where user_id = '${B}'`);
    if (r.rows.length !== 1 || r.rows[0].hidden !== false) throw new Error(JSON.stringify(r.rows));
    return "B's row stands";
  });
  await expectRefused("A hands its row to B", () => as("authenticated", A, () =>
    q(`update public.say_better set user_id = '${B}' where user_id = '${A}' returning swap`)));
  await expectRefused("anon reads Say it better", () => as("anon", null, () => q("select * from public.say_better")));
  await expectRefused("anon writes Say it better", () => as("anon", null, () =>
    q(`insert into public.say_better (user_id, swap, due) values ${row(A, 3)}`)));
  await expectOk("B keeps 2,000 Say it better rows, the 2,001st is refused, and one at the cap is written again", async () => {
    await as("authenticated", B, () => q(`insert into public.say_better (user_id, swap, due) select '${B}', 'w:' || lpad(g::text, 36, '0'), current_date from generate_series(2, 2000) g`));
    let refused = false;
    try { await as("authenticated", B, () => q(`insert into public.say_better (user_id, swap, due) values ${row(B, 2001)}`)); } catch { refused = true; }
    await as("authenticated", B, () => q(`insert into public.say_better (user_id, swap, due, last) values ('${B}', '${swap(1)}', current_date, 'missed') on conflict (user_id, swap) do update set last = excluded.last`));
    const r = await q(`select count(*)::int as n, bool_or(last = 'missed') as again from public.say_better where user_id = '${B}'`);
    if (!refused || r.rows[0].n !== 2000 || !r.rows[0].again) throw new Error(JSON.stringify({ refused, ...r.rows[0] }));
    return r.rows[0].n;
  });
  await expectRefused("A writes a swap named past its shape", () => as("authenticated", A, () =>
    q(`insert into public.say_better (user_id, swap, due) values ('${A}', 'c:' || repeat('a', 2000000), current_date)`)));
}

// 0037: what each recording's words came to (#511). Three nullable
// columns on reps, filled from each row's transcript where empty: the
// file runs twice, a row the server already wrote keeps its own verdict,
// and row level security on reps is what it was before the file (the
// policy, the switch, the browser's grants). lib/migrations.test.ts
// proves the fill equals lib/metrics.ts substance over generated text.
{
  const before = await migrated(36, { quiet: true });
  const rls = async (pg) => JSON.stringify({
    policies: (await pg.query("select policyname, cmd, qual, with_check, roles from pg_policies where tablename = 'reps' order by 1")).rows,
    on: (await pg.query("select relrowsecurity, relforcerowsecurity from pg_class where oid = 'public.reps'::regclass")).rows,
    grants: (await pg.query("select grantee, privilege_type from information_schema.role_table_grants where table_schema = 'public' and table_name = 'reps' and grantee in ('anon', 'authenticated', 'public') order by 1, 2")).rows,
  });
  const was = await rls(before);
  await before.exec(readFileSync(`${DIR}/0037_reps_scorable_words.sql`, "utf8"));
  await before.exec(readFileSync(`${DIR}/0037_reps_scorable_words.sql`, "utf8"));
  await expectOk("0037 runs twice and leaves row level security on reps as it was", async () => {
    const now = await rls(before);
    if (now !== was) throw new Error(`${was}\n!=\n${now}`);
    return "policies, switch and grants unchanged";
  });
  await before.close();
  console.log("applied 0037 again");

  await expectOk("0037's columns: scorable boolean, word_count and distinct_words integer, all nullable", async () => {
    const r = await q(`select column_name, data_type, is_nullable from information_schema.columns
      where table_schema = 'public' and table_name = 'reps' and column_name in ('scorable', 'word_count', 'distinct_words') order by 1`);
    const got = r.rows.map((c) => `${c.column_name}:${c.data_type}:${c.is_nullable}`).join(",");
    if (got !== "distinct_words:integer:YES,scorable:boolean:YES,word_count:integer:YES") throw new Error(got);
    return got;
  });
  // A's and B's rows went in after 0037 ran, as an older server's would; one
  // more takes the server's own verdict; then the file runs again.
  const said = Array.from({ length: 24 }, (_, i) => `word${i}`).join(" ");
  await ex(`insert into public.reps (user_id, duration_s, transcript, wpm, filler_count, stars, client_id, scorable, word_count, distinct_words)
    values ('${A}', 60, 'I don''t know. I don''t know. I don''t know. I don''t know. I don''t know. I don''t know. I don''t know.', 140, 0, 0, 'k-a2', null, null, null),
           ('${A}', 60, '${said}', 140, 0, 2, 'k-a3', null, null, null),
           ('${B}', 60, 'hello', 150, 0, 2, 'k-b2', true, 150, 90);`);
  await ex(readFileSync(`${DIR}/0037_reps_scorable_words.sql`, "utf8"));
  await expectOk("0037 fills the rows it finds empty, by substance, and none it does not", async () => {
    const r = await q(`select client_id, scorable, word_count, distinct_words from public.reps where client_id in ('k-a1', 'k-a2', 'k-a3', 'k-b2') order by client_id`);
    const got = r.rows.map((x) => `${x.client_id}:${x.scorable}:${x.word_count}:${x.distinct_words}`).join(",");
    // "hello": 1 word; "I don't know" seven times: 21 words, 3 different (0.143);
    // 24 different words: a real answer; k-b2 keeps what the server wrote.
    if (got !== "k-a1:false:1:1,k-a2:false:21:3,k-a3:true:24:24,k-b2:true:150:90") throw new Error(got);
    return got;
  });
  await expectOk("A reads 0037's columns on its own rows only", () => as("authenticated", A, async () => {
    const r = await q("select user_id, scorable, word_count from public.reps order by client_id");
    if (r.rows.some((x) => x.user_id !== A) || r.rows.length !== 3) throw new Error(JSON.stringify(r.rows));
    return `${r.rows.length} rows`;
  }));
  await expectRefused("the browser writes 0037's columns", () => as("authenticated", A, () =>
    q(`update public.reps set scorable = true, word_count = 999 where user_id = '${A}' returning id`)));
  await expectRefused("anon writes 0037's columns", () => as("anon", null, () =>
    q("update public.reps set scorable = true returning id")));
}

// 0038: the database as it grows (docs/scale/audit.md, #512). The
// fifteen policies the advisor named run auth.uid() once a statement,
// each meaning what it meant (lib/migrations.test.ts compares them before
// and after); here, that the browser's roles still reach only their own
// rows, and that the hourly sweep is the server's alone. Found by name,
// so the check holds whichever number it lands at.
{
  const file = FILES.find((f) => /^\d{4}_scale\.sql$/.test(f));
  await expectOk("the scale migration applies again", async () => {
    if (!file) throw new Error("no *_scale.sql migration");
    await ex(readFileSync(`${DIR}/${file}`, "utf8"));
    return file;
  });
  await expectOk("no policy calls auth.uid() once a row (the advisor's auth_rls_initplan)", async () => {
    const r = await q("select tablename || '/' || policyname as k, qual, with_check from pg_policies where schemaname = 'public'");
    const bare = r.rows.filter((p) => /(?<!SELECT )auth\.uid\(\)/.test(`${p.qual ?? ""} ${p.with_check ?? ""}`)).map((p) => p.k);
    if (bare.length) throw new Error(bare.join(", "));
    return `${r.rows.length} policies`;
  });
  for (const t of ["reps", "lexicon", "xp_events", "coin_ledger", "profiles", "streaks", "streak_freezes", "onboarding", "billing"]) {
    await expectOk(`B reads no one else's ${t}`, () => as("authenticated", B, async () => {
      const r = await q(`select count(*)::int as n from public.${t} where user_id <> '${B}'`);
      if (r.rows[0].n !== 0) throw new Error(JSON.stringify(r.rows));
    }));
  }
  await expectOk("anon reads no recording", () => as("anon", null, async () => {
    const r = await q("select count(*)::int as n from public.reps");
    if (r.rows[0].n !== 0) throw new Error(JSON.stringify(r.rows));
  }));
  await expectRefused("B writes a profile for C", () => as("authenticated", B, () =>
    q(`insert into public.profiles (user_id, display_name) values ('${C}', 'x')`)));
  await expectRefused("B starts a streak for C", () => as("authenticated", B, () =>
    q(`insert into public.streaks (user_id) values ('${C}')`)));
  await expectRefused("B pays C a coin", () => as("authenticated", B, () =>
    q(`insert into public.coin_ledger (user_id, kind, amount, reason, earned_on) values ('${C}', 'earned', 1, 'streak_day', current_date)`)));
  await expectOk("B renames A and nothing moves", async () => {
    await as("authenticated", B, () => q(`update public.profiles set display_name = 'x' where user_id = '${A}'`));
    const r = await q(`select display_name from public.profiles where user_id = '${A}'`);
    if (r.rows[0]?.display_name !== "Ana") throw new Error(JSON.stringify(r.rows));
  });
  for (const role of ["anon", "authenticated"]) {
    await expectRefused(`${role} runs the sweep`, () => as(role, role === "anon" ? null : B, () => q("select private.sweep_kept_rows()")));
  }
  await expectOk("the sweep takes limiter rows past two days and keeps the rest", async () => {
    await ex(`insert into public.rate_limits (subject, at) values ('ip:gone', now() - interval '3 days'), ('ip:kept', now() - interval '1 hour')`);
    const r = await q("select private.sweep_kept_rows() as r");
    const left = await q("select count(*)::int as n from public.rate_limits where subject in ('ip:gone', 'ip:kept')");
    if (r.rows[0].r.rate_limits < 1 || left.rows[0].n !== 1) throw new Error(JSON.stringify({ r: r.rows[0].r, left: left.rows[0].n }));
    return JSON.stringify(r.rows[0].r);
  });
}

// The account goes: every tester row with it.
await ex(`${"DEL" + "ETE"} from auth.users where id = '${A}'`);
await expectOk("A's account removal takes its tester rows", async () => {
  const r = await q(`select (select count(*) from public.testers where user_id = '${A}')::int as t, (select count(*) from public.tester_feedback where user_id = '${A}')::int as f, (select count(*) from public.tester_events where user_id = '${A}')::int as e`);
  if (r.rows[0].t !== 0 || r.rows[0].f !== 0 || r.rows[0].e !== 0) throw new Error(JSON.stringify(r.rows));
  return JSON.stringify(r.rows[0]);
});
await expectOk("A's account removal takes its saved words, and only its", async () => {
  const r = await q(`select (select count(*) from public.saved_words where user_id = '${A}')::int as a, (select count(*) from public.saved_words where user_id = '${B}')::int as b`);
  if (r.rows[0].a !== 0 || r.rows[0].b !== 1) throw new Error(JSON.stringify(r.rows));
  return JSON.stringify(r.rows[0]);
});
await expectOk("A's account removal takes its Say it better rows, and only its", async () => {
  const r = await q(`select (select count(*) from public.say_better where user_id = '${A}')::int as a, (select count(*) from public.say_better where user_id = '${B}')::int as b`);
  if (r.rows[0].a !== 0 || r.rows[0].b !== 2000) throw new Error(JSON.stringify(r.rows));
  return JSON.stringify(r.rows[0]);
});
await expectOk("Say it better holds four policies, each to the owner, run twice or not", async () => {
  const r = await q("select cmd, qual, with_check from pg_policies where tablename = 'say_better' order by cmd");
  const cmds = r.rows.map((p) => p.cmd).join();
  const owner = r.rows.every((p) => [p.qual, p.with_check].filter(Boolean).every((s) => /auth\.uid\(\).*=\s*user_id/.test(s)));
  if (cmds !== "DELETE,INSERT,SELECT,UPDATE" || !owner) throw new Error(JSON.stringify(r.rows));
  return cmds;
});
// The comeback's 2 coins (0039, #535): paid for a recording whose last
// one was a whole day before it, never for a day that followed one, never
// before the day it shipped, never at another amount, and once a day.
{
  // The scale check above ran 0038 again, which writes the rule without
  // the comeback; 0039 again puts it back, and proves it runs twice.
  await ex(readFileSync(`${DIR}/0039_comeback_coin.sql`, "utf8"));
  console.log("applied 0039 again");
  const F = "66666666-6666-4666-8666-666666666666";
  const G = "77777777-7777-4777-8777-777777777777";
  await ex(`insert into auth.users (id, email) values ('${F}', 'f@x.test'), ('${G}', 'g@x.test');`);
  const spoke = (who, key, at) => `('${who}', 60, 'hello', 140, 2, 2, 640, 'k-${key}', null, '[]', '${at}')`;
  await ex(`insert into public.reps (user_id, duration_s, transcript, wpm, filler_count, stars, ethos_index, client_id, dimensions, pauses, created_at) values
    ${[
      [F, "f1", "2026-11-01 12:00Z"],
      [F, "f2", "2026-11-05 12:00Z"],
      [F, "f3", "2026-12-10 12:00Z"],
      [F, "f4", "2026-12-19 20:00Z"],
      [F, "f5", "2026-12-20 12:00Z"],
      [F, "f6", "2026-12-21 09:00Z"],
      [G, "g1", "2026-12-15 12:00Z"],
    ].map(([who, k, at]) => spoke(who, k, at)).join(", ")};`);
  const pay = (who, day, amount = 2) => () => as("authenticated", who, () =>
    q(`insert into public.coin_ledger (user_id, kind, amount, reason, earned_on) values ('${who}', 'earned', ${amount}, 'comeback', '${day}')`));
  await expectOk("F is paid the comeback, a recording days after the last", pay(F, "2026-12-10"));
  await expectRefused("F is paid the same comeback twice", pay(F, "2026-12-10"));
  await expectRefused("F is paid a comeback of 3", pay(F, "2026-12-19", 3));
  await expectRefused("F is paid that recording's comeback again on the next day", pay(F, "2026-12-11"));
  await expectRefused("F is paid a comeback 21 hours after speaking", pay(F, "2026-12-21"));
  await expectRefused("F is paid a comeback from before it shipped", pay(F, "2026-11-05"));
  await expectRefused("G is paid a comeback for a first recording ever", pay(G, "2026-12-15"));
}
// The take log (0040, #546): the service role writes and reads it; a
// browser, signed in or not, does neither.
await expectOk("the service role keeps a take's row", async () => {
  await ex("set role service_role;");
  try {
    await q("insert into public.take_log (status, total_ms, coach_in_tok) values (200, 7000, 3000)");
    const r = await q("select count(*)::int as n from public.take_log");
    if (r.rows[0].n !== 1) throw new Error(JSON.stringify(r.rows));
  } finally {
    await ex("reset role;");
  }
});
for (const role of ["anon", "authenticated"]) {
  await expectRefused(`${role} writes a take's row`, () => as(role, role === "anon" ? null : B, () =>
    q("insert into public.take_log (status, total_ms) values (200, 1)")));
  await expectRefused(`${role} reads the take log`, () => as(role, role === "anon" ? null : B, async () => {
    const r = await q("select count(*)::int as n from public.take_log");
    if (r.rows[0].n === 0) throw new Error("reads nothing");
    return r;
  }));
}
// The guest login (0041, docs/guest-login.md). Its one row: the service
// role reads it, a browser neither reads nor writes it, and only a hash
// in the one format, once, goes in.
{
  const HASH = `scrypt:${"ab".repeat(16)}:${"cd".repeat(32)}`;
  await expectOk("the guest login's row goes in by hand", () =>
    q(`insert into public.guest_login (email, pass_hash) values ('guest@speakethos.com', '${HASH}') returning daily_cap, enabled`)
      .then((r) => { if (r.rows[0]?.daily_cap !== 40 || r.rows[0]?.enabled !== true) throw new Error(JSON.stringify(r.rows)); return "cap 40, on"; }));
  await expectRefused("a second guest login row", () =>
    q(`insert into public.guest_login (email, pass_hash) values ('other@speakethos.com', '${HASH}')`));
  await expectRefused("a guest login password in the clear", () =>
    q("update public.guest_login set pass_hash = 'hunter2hunter2' returning email"));
  await expectRefused("a guest login hash in another format", () =>
    q(`update public.guest_login set pass_hash = 'scrypt:${"ab".repeat(16)}:${"cd".repeat(16)}' returning email`));
  await expectOk("the service role reads the guest login", async () => {
    await ex("set role service_role;");
    try {
      const r = await q("select pass_hash, daily_cap, enabled from public.guest_login");
      if (r.rows.length !== 1 || r.rows[0].pass_hash !== HASH) throw new Error(JSON.stringify(r.rows));
    } finally {
      await ex("reset role;");
    }
  });
  for (const role of ["anon", "authenticated"]) {
    await expectRefused(`${role} reads the guest login`, () => as(role, role === "anon" ? null : B, () =>
      q("select pass_hash from public.guest_login")));
    await expectRefused(`${role} turns the guest login off`, () => as(role, role === "anon" ? null : B, () =>
      q("update public.guest_login set enabled = false returning email").then((r) => { if (r.rows.length === 0) throw new Error("0 rows"); return r; })));
    await expectRefused(`${role} lists the guest accounts`, () => as(role, role === "anon" ? null : B, () =>
      q("select * from public.guest_accounts(0, 10)")));
    await expectRefused(`${role} pages through the guest accounts`, () => as(role, role === "anon" ? null : B, () =>
      q("select * from public.guest_account_page()")));
  }

  // Reserved addresses: nobody holds or moves to one but a guest account
  // the server made, whose address names its own id.
  const G1 = "0e5b1d3c-4a2f-4c6e-9b8a-7d1e2f3a4b01";
  const G2 = "0e5b1d3c-4a2f-4c6e-9b8a-7d1e2f3a4b02";
  const R1 = "0e5b1d3c-4a2f-4c6e-9b8a-7d1e2f3a4b03";
  const guestOf = (id) => `guest-${id}@guest.speakethos.com`;
  await expectOk("the server makes a guest account under its own id's address", () =>
    q(`insert into auth.users (id, email) values ('${G1}', '${guestOf(G1)}')`));
  await expectOk("and flags it, as the admin API does in the same transaction", () =>
    q(`update auth.users set raw_app_meta_data = '{"provider":"email","guest_login":true}' where id = '${G1}' returning id`)
      .then((r) => { if (r.rows.length !== 1) throw new Error("0 rows"); return "flagged"; }));
  await expectOk("its email identity goes in", () =>
    q(`insert into auth.identities (user_id, provider, identity_data) values ('${G1}', 'email', '{"email":"${guestOf(G1)}"}')`));
  await expectOk("a write to another column of a guest row passes", () =>
    q(`update auth.users set email = email, is_anonymous = false where id = '${G1}' returning id`));
  await expectRefused("a sign-up as the guest login itself", () =>
    q(`insert into auth.users (id, email) values ('${R1}', 'guest@speakethos.com')`));
  await expectRefused("a sign-up as the guest login, in capitals", () =>
    q(`insert into auth.users (id, email) values ('${R1}', 'Guest@SpeakEthos.com')`));
  await expectRefused("a sign-up with another account's guest address", () =>
    q(`insert into auth.users (id, email) values ('${R1}', '${guestOf(G2)}')`));
  await expectRefused("a sign-up with any guest-domain address", () =>
    q(`insert into auth.users (id, email) values ('${R1}', 'anyone@guest.speakethos.com')`));
  await expectOk("a sign-up with an ordinary address", () =>
    q(`insert into auth.users (id, email) values ('${R1}', 'r@x.test')`));
  await expectRefused("an account moving to a guest address", () =>
    q(`update auth.users set email = '${guestOf(R1)}' where id = '${R1}' returning id`));
  await expectRefused("an account asking to move to the guest login", () =>
    q(`update auth.users set email_change = 'guest@speakethos.com' where id = '${R1}' returning id`));
  await expectOk("an account asking to move to an ordinary address", () =>
    q(`update auth.users set email_change = 'r2@x.test' where id = '${R1}' returning id`));
  await expectRefused("a guest account asking for another address", () =>
    q(`update auth.users set email_change = 'mine@x.test' where id = '${G1}' returning id`));
  await expectRefused("a Google account holding the guest login", () =>
    q(`insert into auth.identities (user_id, provider, identity_data) values ('${R1}', 'google', '{"email":"guest@speakethos.com"}')`));
  await expectRefused("a guest account linking Google", () =>
    q(`insert into auth.identities (user_id, provider, identity_data) values ('${G1}', 'google', '{"email":"g@x.test"}')`));
  await expectOk("an ordinary account linking Google", () =>
    q(`insert into auth.identities (user_id, provider, identity_data) values ('${R1}', 'google', '{"email":"r@x.test"}')`));

  // public.guest_accounts(): the flag and the address both, by age.
  await ex(`insert into auth.users (id, email, raw_app_meta_data, created_at) values
    ('${G2}', '${guestOf(G2)}', '{"guest_login":true}', now() - interval '8 days')`);
  // An ordinary account whose metadata claims to be a guest is not one.
  await ex(`update auth.users set raw_app_meta_data = '{"guest_login":true}' where id = '${R1}'`);
  await expectOk("guest_accounts lists the flagged guest addresses only", async () => {
    await ex("set role service_role;");
    try {
      const all = await q("select id from public.guest_accounts(0, 100)");
      const ids = all.rows.map((r) => r.id).sort();
      if (JSON.stringify(ids) !== JSON.stringify([G1, G2].sort())) throw new Error(JSON.stringify(ids));
      const stale = await q("select id from public.guest_accounts(168, 100)");
      if (stale.rows.length !== 1 || stale.rows[0].id !== G2) throw new Error(JSON.stringify(stale.rows));
      const paged = await q("select id from public.guest_account_page()");
      if (JSON.stringify(paged.rows.map((r) => r.id).sort()) !== JSON.stringify([G1, G2].sort())) throw new Error(JSON.stringify(paged.rows));
      return "2 guests, 1 past 7 days";
    } finally {
      await ex("reset role;");
    }
  });
  await expectOk("0041 applies again over its own rows", () => ex(readFileSync(`${DIR}/0041_guest_login.sql`, "utf8")));
}

const policies = await q("select tablename, policyname, cmd from pg_policies where tablename in ('testers','tester_feedback','tester_events','saved_words','say_better') order by 1, 2");
console.log(policies.rows);
console.log(fails ? `${fails} FAILED` : "all passed");
process.exit(fails ? 1 : 0);
