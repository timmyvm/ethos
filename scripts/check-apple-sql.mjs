/**
 * Migration 0042 on a real Postgres (plan 3.2 S, 3.4): the App Store's
 * plans and Sign in with Apple's token are the server's to write.
 *
 * Applies every migration to PGlite (Postgres compiled to wasm) with
 * Supabase's three roles, auth.users, auth.identities and auth.uid()
 * stubbed as check-testers-sql.mjs stubs them (the guest login's 0041
 * reads the first two), applies 0042 a second time, then tries what
 * a browser could: as anon, as a signed-in account and as the service
 * role. A browser session reads its own App Store rows and nothing else,
 * writes neither table, and cannot make its Premium 'apple'; the rows go
 * with the account. PGlite is a dev dependency (package.json):
 *
 *   node scripts/check-apple-sql.mjs
 *
 * PGLITE_MODULE points at another copy when there is no node_modules.
 */
const { PGlite } = await import(process.env.PGLITE_MODULE ?? "@electric-sql/pglite");
import { readdirSync, readFileSync } from "node:fs";

const DIR = new URL("../supabase/migrations", import.meta.url).pathname;
const FILES = readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort();
const MIGRATION = "0042_apple.sql";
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
/** What only the host has (pg_cron, pg_net, Vault), as in check-testers-sql.mjs. */
const HOST_ONLY = new Set(["0027_push_tick.sql", "0028_db_held_secrets.sql"]);

if (!FILES.includes(MIGRATION)) {
  console.log(`FAIL  ${MIGRATION} is missing`);
  process.exit(1);
}

const db = new PGlite();
await db.exec(STUBS);
for (const f of FILES) {
  if (HOST_ONLY.has(f)) continue;
  try {
    await db.exec(readFileSync(`${DIR}/${f}`, "utf8"));
  } catch (e) {
    console.log("FAILED", f, e.message);
    process.exit(1);
  }
}
console.log(`applied ${FILES.length - HOST_ONLY.size} migrations, ${MIGRATION} last`);
await db.exec(readFileSync(`${DIR}/${MIGRATION}`, "utf8"));
console.log(`applied ${MIGRATION} again`);

const q = (sql) => db.query(sql);
const ex = (sql) => db.exec(sql);

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
await ex(`insert into auth.users (id, email) values ('${A}', 'a@x.test'), ('${B}', 'b@x.test');`);
await ex(`insert into public.profiles (user_id, display_name) values ('${A}', 'Ana'), ('${B}', 'Ben');`);

let fails = 0;
let oks = 0;
const expectOk = async (label, fn) => {
  try {
    const r = await fn();
    oks++;
    console.log("ok   ", label, typeof r === "number" || typeof r === "string" ? r : "");
  } catch (e) {
    fails++;
    console.log("FAIL ", label, e.message);
  }
};
const expectRefused = async (label, fn) => {
  try {
    const r = await fn();
    fails++;
    console.log("FAIL ", label, "was allowed", JSON.stringify(r?.rows ?? r));
  } catch (e) {
    oks++;
    console.log("ok   ", label, "refused:", e.message.split("\n")[0]);
  }
};
const as = async (role, sub, fn) => {
  await ex(`set role ${role}; select set_config('request.jwt.claim.sub', '${sub ?? ""}', false);`);
  try {
    return await fn();
  } finally {
    await ex("reset role;");
  }
};
/** An update that touched nothing is a refusal too (row security filters it to no rows). */
const touched = (r) => {
  if (r.rows.length === 0) throw new Error("0 rows");
  return r;
};

const row = (id, user, status = 1) => `('${id}', '${user}', 'com.speakethos.app.premium.monthly', 'Sandbox', ${status},
  now() + interval '30 days', null, true, false, null, '${id}', now(), now())`;
const COLS = `(original_transaction_id, user_id, product_id, environment, status, expires_at, grace_until,
  auto_renew, billing_retry, revoked_at, last_transaction_id, transaction_signed_at, renewal_signed_at)`;

// The shape, after two runs.
await expectOk("one check on premium_source, allowing code, stripe and apple", async () => {
  const r = await q(`select conname, pg_get_constraintdef(oid) as def from pg_constraint
    where conrelid = 'public.profiles'::regclass and contype = 'c' and pg_get_constraintdef(oid) ~ 'premium_source'`);
  const [c] = r.rows;
  if (r.rows.length !== 1 || c.conname !== "profiles_premium_source_known" || !/apple/.test(c.def) || !/stripe/.test(c.def) || !/code/.test(c.def)) {
    throw new Error(JSON.stringify(r.rows));
  }
});
await expectOk("both tables go with the account (the cascade), and the policy is made once", async () => {
  const fk = await q(`select conrelid::regclass::text as t, confdeltype from pg_constraint
    where contype = 'f' and conrelid in ('public.apple_subscriptions'::regclass, 'public.apple_tokens'::regclass)`);
  if (fk.rows.length !== 2 || fk.rows.some((r) => r.confdeltype !== "c")) throw new Error(JSON.stringify(fk.rows));
  const pol = await q(`select policyname from pg_policies where tablename in ('apple_subscriptions', 'apple_tokens')`);
  if (pol.rows.length !== 1) throw new Error(JSON.stringify(pol.rows));
});
await expectOk("a code's and Stripe's Premium still write", () =>
  as("service_role", null, async () => {
    await q(`update public.profiles set premium_source = 'code' where user_id = '${B}'`);
    await q(`update public.profiles set premium_source = 'stripe' where user_id = '${B}'`);
    await q(`update public.profiles set premium_source = null where user_id = '${B}'`);
  }));

// The server's writes.
await expectOk("the server writes A's App Store plan", () =>
  as("service_role", null, () => q(`insert into public.apple_subscriptions ${COLS} values ${row("2000000001", A)}`)));
await expectOk("the server writes B's, and A's second (an ended one)", () =>
  as("service_role", null, () =>
    q(`insert into public.apple_subscriptions ${COLS} values ${row("2000000002", B)}, ${row("2000000003", A, 2)}`)));
await expectOk("the server keeps A's Sign in with Apple token", () =>
  as("service_role", null, () => q(`insert into public.apple_tokens (user_id, refresh_token) values ('${A}', 'r.a')`)));
await expectOk("the server sets A's Premium source to 'apple'", () =>
  as("service_role", null, async () => {
    await q(`update public.profiles set premium = true, premium_source = 'apple', premium_until = now() + interval '33 days' where user_id = '${A}'`);
    const r = await q(`select premium_source from public.profiles where user_id = '${A}'`);
    if (r.rows[0]?.premium_source !== "apple") throw new Error(JSON.stringify(r.rows));
  }));
await expectRefused("a source that is none of the three", () =>
  as("service_role", null, () => q(`update public.profiles set premium_source = 'gift' where user_id = '${B}'`)));
await expectRefused("a status outside Apple's five", () =>
  as("service_role", null, () => q(`insert into public.apple_subscriptions ${COLS} values ${row("2000000009", B, 6)}`)));
await expectRefused("an environment that is neither production nor the sandbox", () =>
  as("service_role", null, () =>
    q(`insert into public.apple_subscriptions (original_transaction_id, user_id, product_id, environment, status)
       values ('2000000010', '${B}', 'p', 'Xcode', 1)`)));
await expectRefused("a plan for an account that doesn't exist", () =>
  as("service_role", null, () =>
    q(`insert into public.apple_subscriptions ${COLS} values ${row("2000000011", "33333333-3333-4333-8333-333333333333")}`)));

// A browser session: reads its own rows, writes nothing.
await expectOk("A reads its own two App Store rows and not B's", () =>
  as("authenticated", A, async () => {
    const r = await q("select original_transaction_id, user_id from public.apple_subscriptions order by 1");
    if (r.rows.length !== 2 || r.rows.some((x) => x.user_id !== A)) throw new Error(JSON.stringify(r.rows));
    return r.rows.length;
  }));
await expectRefused("A adds an App Store plan for itself", () =>
  as("authenticated", A, () => q(`insert into public.apple_subscriptions ${COLS} values ${row("2000000004", A)}`)));
await expectRefused("A moves its ended plan's end date on", () =>
  as("authenticated", A, () =>
    q(`update public.apple_subscriptions set status = 1, expires_at = now() + interval '1 year' where original_transaction_id = '2000000003' returning 1`).then(touched)));
await expectRefused("A takes B's plan", () =>
  as("authenticated", A, () =>
    q(`update public.apple_subscriptions set user_id = '${A}' where original_transaction_id = '2000000002' returning 1`).then(touched)));
await expectRefused("A deletes its plan's row", () =>
  as("authenticated", A, () => q(`delete from public.apple_subscriptions where user_id = '${A}' returning 1`).then(touched)));
await expectRefused("A reads Sign in with Apple tokens", () =>
  as("authenticated", A, () => q("select refresh_token from public.apple_tokens")));
await expectRefused("A writes a Sign in with Apple token", () =>
  as("authenticated", A, () => q(`insert into public.apple_tokens (user_id, refresh_token) values ('${A}', 'x')`)));
await expectRefused("anon reads App Store plans", () => as("anon", null, () => q("select * from public.apple_subscriptions")));
await expectRefused("anon reads Sign in with Apple tokens", () => as("anon", null, () => q("select * from public.apple_tokens")));

// Premium itself stays the server's: 0012's trigger keeps the columns.
await expectOk("B's own update can't make its Premium 'apple' (the trigger keeps it as it was)", () =>
  as("authenticated", B, async () => {
    await q(`update public.profiles set premium = true, premium_source = 'apple', premium_until = now() + interval '1 year', display_name = 'Benny' where user_id = '${B}'`);
    const r = await q(`select premium, premium_source, display_name from public.profiles where user_id = '${B}'`);
    const p = r.rows[0];
    if (p.premium !== false || p.premium_source !== null || p.display_name !== "Benny") throw new Error(JSON.stringify(p));
  }));
await expectOk("A's own update can't end or move its App Store Premium", () =>
  as("authenticated", A, async () => {
    await q(`update public.profiles set premium = false, premium_source = 'code', premium_until = null where user_id = '${A}'`);
    const r = await q(`select premium, premium_source from public.profiles where user_id = '${A}'`);
    if (r.rows[0].premium !== true || r.rows[0].premium_source !== "apple") throw new Error(JSON.stringify(r.rows[0]));
  }));

// The cascade: the rows go with the account.
await expectOk("deleting A removes its App Store rows and its token, and leaves B's", async () => {
  await ex(`delete from auth.users where id = '${A}'`);
  const subs = await q(`select user_id from public.apple_subscriptions`);
  const tokens = await q(`select user_id from public.apple_tokens`);
  if (subs.rows.length !== 1 || subs.rows[0].user_id !== B || tokens.rows.length !== 0) {
    throw new Error(JSON.stringify({ subs: subs.rows, tokens: tokens.rows }));
  }
});

await db.close();
console.log(fails === 0 ? `\n${oks} ok` : `\n${fails} FAILED, ${oks} ok`);
process.exit(fails === 0 ? 0 : 1);
