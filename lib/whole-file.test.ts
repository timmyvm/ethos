import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { ON_ACCOUNT } from "./what-is-kept";

/**
 * "Everything, as one file" is everything, and only theirs. It is read here as the browser
 * reads it: the real tables, as the role a signed-in person has, so a table with no way in,
 * a column that is not there and a row of somebody else's each fail.
 */
const A = "11111111-1111-4111-8111-111111111111", B = "22222222-2222-4222-8222-222222222222";
const DIR = path.resolve(__dirname, "../supabase/migrations");
const HOST_ONLY = new Set(["0027_push_tick.sql", "0028_db_held_secrets.sql"]);

type PG = import("@electric-sql/pglite").PGlite;
const at = vi.hoisted(() => ({ db: null as PG | null, me: "", asked: [] as string[], refuse: "" }));

/** One person's session, over the real schema. */
async function as<T>(who: string, sql: string, args: unknown[] = []): Promise<T[]> {
  return at.db!.transaction(async (tx) => {
    await tx.exec(`set local role authenticated; select set_config('request.jwt.claim.sub', '${who}', true)`);
    return (await tx.query<T>(sql, args)).rows;
  }) as Promise<T[]>;
}

vi.mock("./supabase-browser", () => {
  const from = (table: string) => {
    at.asked.push(table);
    const where: [string, unknown][] = [];
    let columns = "*", order = "", span = "";
    const run = async () => {
      if (at.refuse === table) return { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
      try {
        const rows = await as<Record<string, unknown>>(at.me, `select ${columns} from public.${table}${where.length ? ` where ${where.map(([c], i) => `${c} = $${i + 1}`).join(" and ")}` : ""}${order}${span}`, where.map(([, v]) => v));
        return { data: rows, error: null };
      } catch (e) {
        return { data: null, error: { code: (e as { code?: string }).code, message: (e as Error).message } };
      }
    };
    const q = {
      select: (c: string) => { columns = c; return q; },
      eq: (c: string, v: unknown) => { where.push([c, v]); return q; },
      order: (c: string, { ascending }: { ascending: boolean }) => { order = ` order by ${c} ${ascending ? "asc" : "desc"}`; return q; },
      limit: (n: number) => { span = ` limit ${n}`; return q; },
      range: (a: number, b: number) => { span = ` offset ${a} limit ${b - a + 1}`; return q; },
      maybeSingle: async () => { const r = await run(); return { ...r, data: r.data?.[0] ?? null }; },
      then: (ok: (v: unknown) => unknown, no: (e: unknown) => unknown) => run().then(ok, no),
    };
    return q;
  };
  const session = () => ({ access_token: "t", user: { id: at.me, email: `${at.me.slice(0, 1)}@example.com`, created_at: "2026-11-02T08:00:00Z", user_metadata: { first_touch: { source: "tiktok" } } } });
  return {
    supabaseBrowser: () => ({ auth: { getSession: async () => ({ data: { session: session() } }) }, from }),
    currentSession: async () => ({ userId: at.me }),
    sessionToken: async () => "t",
  };
});
vi.mock("./avatar-client", () => ({ avatarForExport: async () => ({ contentType: "image/webp", dataUrl: "data:image/webp;base64,AA==" }) }));

const { wholeFile } = await import("./whole-file");

const person = (who: string, name: string, n: string) => `
  insert into auth.users (id, email) values ('${who}', '${n}@example.com');
  insert into public.reps (id, user_id, duration_s, transcript, wpm, filler_count, stars, audio_path) values ('${n}0000000-0000-4000-8000-000000000001', '${who}', 40, 'I am ${name}.', 140, 2, 2, 'reps/x.webm');
  insert into public.lexicon (user_id, original, upgrade) values ('${who}', '${name} said', '${name} meant');
  insert into public.saved_words (user_id, word, instead) values ('${who}', 'thing', '${name} point');
  insert into public.say_better (user_id, swap, due) values ('${who}', 'c:${who}', '2026-12-24');
  insert into public.xp_events (user_id, amount, source) values ('${who}', ${n.charCodeAt(0)}, 'rep');
  insert into public.profiles (user_id, display_name) values ('${who}', '${name}');
  insert into public.coin_ledger (user_id, kind, amount, reason, earned_on) values ('${who}', 'earned', 1, 'streak_day', '2026-12-2${n === "a" ? 1 : 2}');
  insert into public.streaks (user_id, freezes_equipped) values ('${who}', ${n === "a" ? 2 : 1});
  insert into public.streak_freezes (user_id, used_on) values ('${who}', '2026-12-0${n === "a" ? 1 : 2}');
  insert into public.onboarding (user_id, age_band, goal, pains, reminder_hour) values ('${who}', '${n === "a" ? "18_24" : "25_34"}', 'feet', '{fillers}', 18);
  insert into public.billing (user_id, stripe_customer_id, status, ladder_month) values ('${who}', 'cus_${name}', 'active', 3);
  insert into public.apple_subscriptions (original_transaction_id, user_id, product_id, environment, status) values ('${name}-1', '${who}', 'p', 'Production', 2);
  insert into public.apple_tokens (user_id, refresh_token) values ('${who}', 'a-key-of-apples');
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth) values ('https://push/${who}', '${who}', 'k', 'a');
  ${n === "a" ? "" : `insert into public.testers (user_id, consent_version, consented_at) values ('${who}', 3, now());
  insert into public.tester_feedback (user_id, client_id, answer, note) values ('${who}', 'c-1', 'no', '${name} disagreed');
  insert into public.tester_events (user_id, kind, name, at) values ('${who}', 'device', 'open', now());`}`;

beforeAll(async () => {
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
  await db.exec(person(A, "Ada", "a") + person(B, "Bee", "b"));
  at.db = db;
  at.me = A;
}, 60_000);

/** What the account holds and the file does not, and why. */
const NOT_IN_IT: Record<string, string> = {
  "bucket:audio": "a sound each: it plays on the recording's own page",
  "bucket:avatars": "read as the picture itself, through its own route (lib/avatar-client.ts)",
  apple_tokens: "a key of Apple's, the server's alone",
  push_subscriptions: "where a browser's reminder is sent, the server's alone",
  rate_limits: "when they asked for something, for two days, the server's alone",
};

describe("everything, as one file", () => {
  it("has their name, answers, plan, XP, coins and days off beside their recordings, their phrases and their photo", async () => {
    const file = JSON.parse(JSON.stringify(await wholeFile()));
    expect(file.account).toMatchObject({ email: "1@example.com", since: "2026-11-02T08:00:00Z", signIn: { first_touch: { source: "tiktok" } }, display_name: "Ada" });
    expect(file.answers).toMatchObject({ age_band: "18_24", goal: "feet", pains: ["fillers"], reminder_hour: 18 });
    expect(file.plan).toMatchObject({ web: { status: "active", ladder_month: 3 }, appStore: [{ product_id: "p" }] });
    expect(file.xp).toMatchObject([{ amount: 97 }]);
    expect(file.coins).toMatchObject([{ kind: "earned", amount: 1, reason: "streak_day" }]);
    expect(file.daysOff).toMatchObject({ held: 2, spent: [{ used_on: expect.stringContaining("2026-12-01") }] });
    expect(file.recordings).toMatchObject([{ transcript: "I am Ada." }]);
    expect(file.sayItBetter).toMatchObject({ fromTheCoach: [{ upgrade: "Ada meant" }], savedFromTranscripts: [{ instead: "Ada point" }], test: { [`c:${A}`]: { step: 0 } } });
    expect(file.photo.dataUrl).toMatch(/^data:image/);
  });

  it("has nothing of anybody else's, and says whose it is once", async () => {
    const text = JSON.stringify(await wholeFile());
    expect(text).not.toMatch(/Bee|2222/);
    expect(text).not.toContain("user_id");
  });

  it("has a tester's answers too, and says nothing about testing to anybody else", async () => {
    expect(await wholeFile()).not.toHaveProperty("testing");
    at.me = B;
    expect(await wholeFile()).toMatchObject({ testing: { agreed: { consent_version: 3 }, answers: [{ note: "Bee disagreed" }], use: [{ name: "open" }] } });
    at.me = A;
  });

  it("reads every table that holds something of theirs, or is said why not, and those the browser has no way in to", async () => {
    at.asked = [];
    await wholeFile();
    const tables = [...new Set(ON_ACCOUNT.map((k) => k.at.split(".")[0]))];
    expect(tables.filter((t) => !at.asked.includes(t) && !(t in NOT_IN_IT))).toEqual([]);
    expect(Object.keys(NOT_IN_IT).filter((t) => at.asked.includes(t) || !tables.includes(t))).toEqual([]);
    for (const t of ["apple_tokens", "push_subscriptions", "rate_limits"]) await expect(as(A, `select * from public.${t}`), t).rejects.toMatchObject({ code: "42501" });
  });

  it("is no file at all when one read fails: half of it is never passed off as all of it", async () => {
    for (const t of ["reps", "profiles", "onboarding", "coin_ledger", "xp_events", "streaks", "billing", "saved_words"]) {
      at.refuse = t;
      await expect(wholeFile(), t).rejects.toMatchObject({ code: "57014" });
    }
    at.refuse = "";
  });
});
