import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { KEPT, STORED } from "@/content/settings-help";
import { clearAccount } from "./clear-account";
import { ABOUT_NOBODY, ON_ACCOUNT, ON_PHONE, isAt } from "./what-is-kept";

/**
 * One table names everything Ethos keeps about somebody (lib/what-is-kept.ts), and every
 * way out reads it. So the way to forget something is to keep it and not say so there:
 * this searches the app for a key, a database, a table, a bucket or a column that holds
 * somebody's words, and fails on one the table does not name.
 */

const ROOT = path.resolve(__dirname, "..");
const DIR = path.join(ROOT, "supabase/migrations");
const sources = (dir: string): string[] => readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
  const at = path.join(dir, e.name);
  if (e.isDirectory()) return e.name === "test-stubs" || e.name === "__fixtures__" ? [] : sources(at);
  return /\.tsx?$/.test(e.name) && !/\.test\.ts$|-fakes\.ts$/.test(e.name) ? [at] : [];
});
/** The code, without what is written about it. */
const code = (f: string) => readFileSync(path.join(ROOT, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/\s\/\/ .*$/gm, "");
const FILES = [...sources("app"), ...sources("components"), ...sources("lib"), ...sources("content")].filter((f) => f !== "lib/what-is-kept.ts").map((f) => [f, code(f)] as const);

/** Names that begin as a key does and are not one: what a notification, a lock, a file and Stripe call things. */
const NOT_KEPT = /^ethos-(daily|test|trial|outbox-flush|(?:export|customer|void|ladder)-.*)$|^ethos\.json$/;

describe("nothing is kept that the table does not name", () => {
  it("no key on the phone, and no database", () => {
    const named = new Map<string, string>();
    for (const [f, src] of FILES) {
      for (const [, key, more] of src.matchAll(/["'`](ethos[.-][A-Za-z0-9._-]*)(\$\{)?/g)) if (!NOT_KEPT.test(key) && !(more && NOT_KEPT.test(`${key}x`))) named.set(more ? `${key}*` : key, f);
    }
    expect(named.size).toBeGreaterThan(50);
    const unnamed = [...named].filter(([key]) => !ON_PHONE.some((k) => isAt(k, key.replace(/\*$/, "x")) || k.at === key));
    expect(unnamed).toEqual([]);
    /* and nothing is in the table that nobody keeps any more */
    const gone = ON_PHONE.filter((k) => !k.at.startsWith("sb-") && ![...named.keys()].some((key) => isAt(k, key.replace(/\*$/, "x")) || k.at === key));
    expect(gone.map((k) => k.at)).toEqual([]);
  });

  it("nothing is stored under a name that does not say it is Ethos's, where the search would not see it", () => {
    const all = FILES.map(([, src]) => src).join("\n");
    const strange: string[] = [];
    for (const [f, src] of FILES) {
      for (const [, arg] of src.matchAll(/(?:\.setItem|openStore)\(\s*([^,)]+)/g)) {
        /* its own name, or the constant it is under, here or in the file it comes from: a script built for the head writes one in a template */
        const name = arg.trim().replace(/^["']\$\{(\w+)\}["']$/, "$1").replace(/^\$\{JSON\.stringify\((\w+)\)\}?$/, "$1");
        const ours = (n: string, deep = 0): boolean => all.match(new RegExp(`\\b${n}\\b[^=\\n]*= *["'\`]ethos[.-]`)) !== null || (deep < 2 && [...src.matchAll(new RegExp(`\\b${n} = ([A-Z][A-Z_0-9]*);`, "g"))].some(([, of]) => ours(of, deep + 1)));
        if (/^["'`]/.test(name) ? !/^["'`]ethos[.-]/.test(name) : /^[A-Z][A-Z_0-9]*$/.test(name) && !ours(name)) strange.push(`${f}: ${name}`);
      }
    }
    expect(strange).toEqual([]);
  });

  it("no table and no bucket", () => {
    const tables = new Set<string>(), buckets = new Set<string>();
    for (const [, src] of FILES) {
      for (const [, name] of src.matchAll(/storage\s*\.from\("([a-z_-]+)"\)/g)) buckets.add(name);
      for (const [, name] of src.replace(/storage\s*\.from\("[a-z_-]+"\)/g, "").matchAll(/\.from\(\s*"([a-z_]+)"\s*\)/g)) tables.add(name);
    }
    expect(tables.size).toBeGreaterThan(10);
    const known = new Set([...ON_ACCOUNT.map((k) => k.at.split(".")[0]), ...ABOUT_NOBODY]);
    expect([...tables].filter((t) => !known.has(t))).toEqual([]);
    expect([...buckets].filter((b) => !ON_ACCOUNT.some((k) => k.at === `bucket:${b}`))).toEqual([]);
  });
});

/* ------------------------------------------------------------- what people are told */

describe("Settings and the privacy page say what the table says", () => {
  const privacy = readFileSync(path.join(ROOT, "app/(marketing)/privacy/page.tsx"), "utf8").replace(/\s+/g, " ");
  const labels = (list: readonly { label: string }[]) => list.map((s) => s.label);
  /** What a line of it is called on the privacy page, where that is not its own name. */
  const THERE: Record<string, RegExp> = {
    "Request times": /<Lead>Abuse protection\.<\/Lead>/,
    "Testing Ethos": /id="testers"/,
    "These settings": /stay on your device only:.{0,40}preferences like theme, sound and text size/,
    "Your sign-in": /stay on your device only:.{0,120}your sign-in session/,
    "A recording still sending": /stay on your device only:.{0,200}any recording waiting to upload/,
    "One you left part way": /stay on your device only:.{0,300}one you left part way, until midnight or until you record another/,
    "A copy of your numbers": /also keeps a copy of your numbers.{0,300}opens at once/,
  };
  it("each thing is under a line in Settings", () => {
    const [account, phone] = [labels(STORED.account), labels(STORED.phone)];
    for (const k of ON_ACCOUNT) if (k.says && k.says !== "Testing Ethos") expect(account, k.at).toContain(k.says);
    for (const k of ON_PHONE) if (k.says && k.says !== "Testing Ethos" && k.says !== "Where you came from") expect([...phone, ...(k.says === "Reminders" ? account : [])], k.at).toContain(k.says);
    /* and no line is about something nobody keeps */
    const said = new Set<string | null>([...ON_ACCOUNT, ...ON_PHONE].map((k) => k.says));
    for (const l of phone) if (l !== "Reminders in the iPhone app") expect(said, l).toContain(l);
    /* what was said and what was counted are in a recording's own row, which the table calls "Your recordings" */
    for (const l of account) if (l !== "Your camera" && l !== "Your words" && l !== "Your numbers") expect(said, l).toContain(l);
  });
  it("each line is inside one of the six things Settings opens, and in no other", () => {
    const inside = KEPT.flatMap((k) => k.holds.map((h) => `${h.label}: ${h.note}`));
    const every = [...STORED.account, ...STORED.phone, ...STORED.services].map((s) => `${s.label}: ${s.note}`);
    expect([...inside].sort()).toEqual([...every].sort());
    expect(KEPT.map((k) => k.label)).toEqual(["Your voice", "Your words and numbers", "Your account", "Your plan", "This phone", "Your camera"]);
  });
  /* "Seven numbers measured from it are kept", under Your voice, to somebody who had never been offered a camera: enough to take the app off the phone. */
  it("the camera is by itself, says that it is off until they turn it on, and names the seven the privacy page has", () => {
    const camera = KEPT.find((k) => k.label === "Your camera")!;
    expect(camera.says).toBe("Only when you turn it on.");
    const [{ note }] = camera.holds;
    expect(note).toMatch(/^The video never leaves the phone\./);
    const seven = privacy.match(/seven numbers worked out from them \(([^)]*)\)/)![1].split(/, | and /);
    expect(seven).toHaveLength(7);
    expect(note.match(/seven numbers: (.*?)\. /)![1].split(/, (?:and )?/)).toHaveLength(7);
  });
  it("and on the privacy page", () => {
    for (const says of new Set([...ON_ACCOUNT, ...ON_PHONE].map((k) => k.says))) {
      if (says) expect((THERE[says] ?? new RegExp(`<Lead>${says}\\.</Lead>`)).test(privacy), says).toBe(true);
    }
  });
  it("whatever has somebody's words in it is said", () => {
    for (const k of [...ON_ACCOUNT, ...ON_PHONE]) if (k.words) expect(k.says, k.at).not.toBeNull();
  });
});

/* ------------------------------------------------------------- the account, on Postgres */

const A = "11111111-1111-4111-8111-111111111111", B = "22222222-2222-4222-8222-222222222222";
const [ONE, TWO, THEIRS] = ["a0000000-0000-4000-8000-000000000001", "a0000000-0000-4000-8000-000000000002", "b0000000-0000-4000-8000-000000000001"];
const HOST_ONLY = new Set(["0027_push_tick.sql", "0028_db_held_secrets.sql"]);
type PG = import("@electric-sql/pglite").PGlite;

async function migrated(): Promise<PG> {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite();
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, email text, is_anonymous boolean default false, email_change text, raw_app_meta_data jsonb not null default '{}', created_at timestamptz not null default now());
    create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, provider text not null, identity_data jsonb not null default '{}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create function auth.role() returns text language sql stable as $$ select current_setting('request.jwt.claim.role', true) $$;
    create schema storage;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    grant usage on schema public to anon, authenticated, service_role;
    grant usage on schema auth to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;`);
  for (const f of readdirSync(DIR).filter((f) => f.endsWith(".sql") && !HOST_ONLY.has(f)).sort()) await db.exec(readFileSync(path.join(DIR, f), "utf8"));
  return db;
}
/** Two people, a recording made from each table that has one, and every other thing an account holds. */
const LINE = (at: string) => `'{"v":1,"cue":{"kind":"filler","word":"um","from":4,"last":4,"givenOn":"2026-12-22","answeredOn":null,"tries":0,"line":{"text":"I told my doctor ‖ I had stopped","at":12}},"aside":[],"at":"${at}"}'`;
const filled = (who: string, reps: string[]) => `
  insert into auth.users (id, email) values ('${who}', '${who.slice(0, 1)}@example.com');
  ${reps.map((id, i) => `
  insert into public.reps (id, user_id, duration_s, transcript, wpm, filler_count, stars, audio_path) values ('${id}', '${who}', 40, 'I told my doctor I had stopped taking them.', 140, 2, 2, 'reps/${id}.webm');
  insert into public.lexicon (user_id, original, upgrade, rep_id) values ('${who}', 'phrase ${i} of theirs', 'better ${i}', '${id}');
  insert into public.saved_words (user_id, word, instead, sentence, rep_id) values ('${who}', 'word${i}', 'swap${i}', 'I told my doctor, sentence ${i}.', '${id}');
  insert into public.xp_events (user_id, amount, source, rep_id) values ('${who}', 10, 'rep', '${id}');`).join("")}
  insert into public.profiles (user_id, display_name, carried_cue) values ('${who}', 'Sam', ${LINE("2026-12-22T09:00:00.000Z")});
  insert into public.coin_ledger (user_id, kind, amount, reason, earned_on) values ('${who}', 'earned', 1, 'streak_day', '2026-12-22');
  insert into public.streaks (user_id) values ('${who}');
  insert into public.streak_freezes (user_id, used_on) values ('${who}', '2026-12-20');
  insert into public.say_better (user_id, swap, due) values ('${who}', 'c:${who}', '2026-12-24');
  insert into public.onboarding (user_id) values ('${who}');
  insert into public.billing (user_id, stripe_customer_id) values ('${who}', 'cus_${who}');
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth) values ('https://push/${who}', '${who}', 'k', 'a');
  insert into public.testers (user_id, consent_version, consented_at) values ('${who}', 3, now());
  insert into public.tester_feedback (user_id, client_id, rep_id, answer) values ('${who}', 'c-1', '${reps[0]}', 'yes');
  insert into public.tester_events (user_id, kind, name, at) values ('${who}', 'device', 'open', now());
  insert into public.apple_subscriptions (original_transaction_id, user_id, product_id, environment, status) values ('${who.slice(0, 8)}', '${who}', 'p', 'Production', 1);
  insert into public.apple_tokens (user_id, refresh_token) values ('${who}', 't');`;

/** As much of supabase-js as lib/clear-account.ts asks, over the real schema. */
function client(db: PG): SupabaseClient {
  const from = (table: string) => {
    const eq: [string, unknown][] = [];
    let sql = "", set: [string, unknown][] = [];
    const run = async () => {
      const args = [...set.map(([, v]) => (v !== null && typeof v === "object" ? JSON.stringify(v) : v)), ...eq.map(([, v]) => v)];
      const where = eq.map(([c], i) => `${c} = $${set.length + i + 1}`).join(" and ");
      try {
        const { rows } = await db.query(`${sql} where ${where}`, args);
        return { data: rows, error: null };
      } catch (e) {
        return { data: null, error: { message: (e as Error).message } };
      }
    };
    const q = {
      select: (cols: string) => { sql = `select ${cols} from public.${table}`; return q; },
      delete: () => { sql = `delete from public.${table}`; return q; },
      update: (patch: Record<string, unknown>) => { set = Object.entries(patch); sql = `update public.${table} set ${set.map(([c], i) => `${c} = $${i + 1}`).join(", ")}`; return q; },
      eq: (c: string, v: unknown) => { eq.push([c, v]); return q; },
      maybeSingle: async () => { const r = await run(); return { ...r, data: (r.data as unknown[] | null)?.[0] ?? null }; },
      then: (ok: (v: unknown) => unknown, no: (e: unknown) => unknown) => run().then(ok, no),
    };
    return q;
  };
  return { from } as unknown as SupabaseClient;
}

describe("what is left on the account", () => {
  let db: PG;
  const all = async <T,>(sql: string) => (await db.query<T>(sql)).rows;
  const cue = async (who: string) => (await all<{ c: { cue: { line: unknown; last: number } | null; at: string } }>(`select carried_cue as c from public.profiles where user_id = '${who}'`))[0].c;
  beforeAll(async () => {
    db = await migrated();
    await db.exec(filled(A, [ONE, TWO]) + filled(B, [THEIRS]));
  }, 60_000);

  it("the schema has no table and no column of words that the table does not name", async () => {
    const cols = await all<{ t: string; c: string; d: string }>("select table_name as t, column_name as c, data_type as d from information_schema.columns join information_schema.tables using (table_schema, table_name) where table_schema = 'public' and table_type = 'BASE TABLE' order by 1, 2");
    const about = (t: string) => ON_ACCOUNT.filter((k) => k.at.split(".")[0] === t);
    expect([...new Set(cols.map((x) => x.t))].filter((t) => !about(t).length && !ABOUT_NOBODY.includes(t))).toEqual([]);
    /* what could hold a sentence, on a table that is not said to hold any */
    const quiet: Record<string, string> = {
      profiles: "carried_cue display_name equipped_pose premium_source",
      onboarding: "age_band context goal level pains portfolio",
      say_better: "last swap",
      coin_ledger: "kind reason",
      xp_events: "source",
      billing: "status stripe_customer_id stripe_subscription_id",
      apple_subscriptions: "environment last_transaction_id original_transaction_id product_id",
      apple_tokens: "refresh_token",
      push_subscriptions: "auth endpoint p256dh tz",
      rate_limits: "subject",
      testers: "carried_from",
      tester_events: "data kind label name open_id screen",
    };
    const wordy = cols.filter((x) => /^(text|jsonb|character varying|ARRAY)$/.test(x.d) && !ABOUT_NOBODY.includes(x.t) && !about(x.t).some((k) => k.words && !k.at.includes(".")));
    expect(wordy.filter((x) => !(quiet[x.t] ?? "").split(" ").includes(x.c)).map((x) => `${x.t}.${x.c}`)).toEqual([]);
    /* and every column it names is one */
    for (const k of ON_ACCOUNT) if (k.at.includes(".")) expect(cols.map((x) => `${x.t}.${x.c}`)).toContain(k.at);
  });

  it("one recording takes what was said in it, wherever that is, and leaves the rest", async () => {
    expect(await clearAccount(client(db), A, { repId: ONE })).toBeNull();
    await db.query(`delete from public.reps where id = '${ONE}' and user_id = '${A}'`);
    expect(await all(`select original from public.lexicon where user_id = '${A}'`)).toEqual([{ original: "phrase 1 of theirs" }]);
    /* what somebody saved is theirs; the sentence round it was the recording's */
    expect(await all(`select word, instead, sentence from public.saved_words where user_id = '${A}' order by word`)).toEqual([
      { word: "word0", instead: "swap0", sentence: null },
      { word: "word1", instead: "swap1", sentence: "I told my doctor, sentence 1." },
    ]);
    const c = await cue(A);
    expect(c.cue).toMatchObject({ last: 4, line: null });
    expect(Date.parse(c.at)).toBe(Date.parse("2026-12-22T09:00:00.000Z") + 1);
    expect(await all(`select count(*)::int as n from public.xp_events where user_id = '${A}'`)).toEqual([{ n: 2 }]);
  });

  it("is safe to ask for twice", async () => {
    expect(await clearAccount(client(db), A, { repId: ONE })).toBeNull();
    expect(await all(`select count(*)::int as n from public.lexicon where user_id = '${A}'`)).toEqual([{ n: 1 }]);
  });

  it("all of them takes every sentence, and keeps the phrases, as the sheet says", async () => {
    expect(await clearAccount(client(db), A)).toBeNull();
    await db.query(`delete from public.reps where user_id = '${A}'`);
    expect(await all(`select original, rep_id from public.lexicon where user_id = '${A}'`)).toEqual([{ original: "phrase 1 of theirs", rep_id: null }]);
    expect(await all(`select count(*)::int as n from public.saved_words where user_id = '${A}' and sentence is not null`)).toEqual([{ n: 0 }]);
    expect((await cue(A)).cue).toBeNull();
  });

  it("nobody else's is touched", async () => {
    expect(await all(`select sentence from public.saved_words where user_id = '${B}'`)).toEqual([{ sentence: "I told my doctor, sentence 0." }]);
    expect(await all(`select original from public.lexicon where user_id = '${B}'`)).toEqual([{ original: "phrase 0 of theirs" }]);
    expect((await cue(B)).cue?.line).not.toBeNull();
  });

  it("the account takes every row of all of it", async () => {
    await db.query(`delete from auth.users where id = '${B}'`);
    /* rate_limits is keyed by a string, and lib/account-delete.ts clears it by name */
    for (const t of new Set(ON_ACCOUNT.filter((k) => !k.at.startsWith("bucket:") && k.at !== "rate_limits").map((k) => k.at.split(".")[0]))) {
      expect(await all(`select count(*)::int as n from public.${t} where user_id = '${B}'`), t).toEqual([{ n: 0 }]);
      expect((await all<{ n: number }>(`select count(*)::int as n from public.${t} where user_id = '${A}'`))[0].n, `${t} was filled`).toBeGreaterThanOrEqual(t === "reps" ? 0 : 1);
    }
    const src = readFileSync(path.join(ROOT, "lib/account-delete.ts"), "utf8");
    expect(src).toMatch(/from\("rate_limits"\)\.delete\(\)\.like\("subject", `%u:\$\{userId\}`\)/);
    expect(src).toMatch(/storage\s*\.from\("audio"\)/);
    expect(src).toMatch(/removeAvatars\(db, userId\)/);
  });
});
