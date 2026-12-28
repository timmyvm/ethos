import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Every migration on a real Postgres (PGlite), and as much of supabase-js as the server's own
 * code asks of it, with the service role's rights: a table that is not there, a column that is
 * not, a unique key and a foreign one each answer as they would in production.
 */
type PG = import("@electric-sql/pglite").PGlite;
const DIR = path.resolve(__dirname, "../../supabase/migrations");
/** What only the host can run: pg_cron and its secrets. */
const HOST_ONLY = new Set(["0027_push_tick.sql", "0028_db_held_secrets.sql"]);

export async function migrated(): Promise<PG> {
  const { PGlite } = await import("@electric-sql/pglite");
  const pg = new PGlite();
  await pg.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, email text, is_anonymous boolean default false, email_change text, raw_app_meta_data jsonb not null default '{}', created_at timestamptz not null default now(), email_confirmed_at timestamptz);
    create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, provider text not null, identity_data jsonb not null default '{}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create function auth.role() returns text language sql stable as $$ select current_setting('request.jwt.claim.role', true) $$;
    create schema storage;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    grant usage on schema public to anon, authenticated, service_role;
    grant usage on schema auth to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;`);
  for (const f of readdirSync(DIR).filter((f) => f.endsWith(".sql") && !HOST_ONLY.has(f)).sort()) await pg.exec(readFileSync(path.join(DIR, f), "utf8"));
  return pg;
}

type Row = Record<string, unknown>;
type Answer = { data: unknown; error: { code?: string; message: string } | null; count?: number | null };
type Verb = "select" | "update" | "delete" | "upsert" | "insert";

export interface Server {
  db: SupabaseClient;
  /** bucket, then path */
  files: Map<string, Set<string>>;
  /** every statement that writes, as "update reps" */
  writes: string[];
  /** Called before each write: throw to have the database refuse it. */
  before: ((write: string) => void) | null;
}

export function asServer(pg: PG): Server {
  const server: Server = { db: null as unknown as SupabaseClient, files: new Map(), writes: [], before: null };
  const value = (v: unknown) => (v !== null && typeof v === "object" && !Array.isArray(v) ? JSON.stringify(v) : v);

  const from = (table: string) => {
    let verb: Verb = "select", columns = "*", order = "", span = "", conflict = "";
    let count = false, back = false, quiet = false;
    let rows: Row[] = [];
    const where: [string, string, unknown][] = [];

    const sentence = (args: unknown[]) => {
      const $ = (v: unknown) => { args.push(value(v)); return `$${args.length}`; };
      const cols = Object.keys(rows[0] ?? {});
      const at = `public.${table}`;
      const into = () => `insert into ${at} (${cols.join(", ")}) values ${rows.map((r) => `(${cols.map((c) => $(r[c])).join(", ")})`).join(", ")}`;
      const set = verb === "update" ? cols.map((c) => `${c} = ${$(rows[0][c])}`).join(", ") : "";
      const made = verb === "insert" || verb === "upsert" ? into() : "";
      const filter = where.length ? ` where ${where.map(([c, how, v]) => (how === "is" ? `${c} is null` : how === "in" ? `${c} = any(${$(v)})` : `${c} ${how} ${$(v)}`)).join(" and ")}` : "";
      const returning = ` returning ${back ? columns : "1 as one"}`;
      if (verb === "select") return count ? `select count(*)::int as n from ${at}${filter}` : `select ${columns} from ${at}${filter}${order}${span}`;
      if (verb === "update") return `update ${at} set ${set}${filter}${returning}`;
      if (verb === "delete") return `delete from ${at}${filter}${returning}`;
      const clash = verb === "insert" ? "" : ` on conflict (${conflict}) do ${quiet ? "nothing" : `update set ${cols.filter((c) => c !== conflict).map((c) => `${c} = excluded.${c}`).join(", ")}`}`;
      return `${made}${clash}${returning}`;
    };

    const run = async (): Promise<Answer> => {
      const args: unknown[] = [];
      const sql = sentence(args);
      try {
        if (verb !== "select") {
          const write = `${verb} ${table}`;
          server.before?.(write);
          server.writes.push(write);
        }
        /* as PostgREST hands it back: a date is its text */
        const as = verb === "select" ? `select to_jsonb(q) as j from (${sql}) q` : `with q as (${sql}) select to_jsonb(q) as j from q`;
        const out = (await pg.query<{ j: Row }>(as, args)).rows.map((r) => r.j);
        if (count) return { data: null, error: null, count: (out[0] as { n: number }).n };
        return { data: verb === "select" || back ? out : null, error: null, count: null };
      } catch (e) {
        return { data: null, error: { code: (e as { code?: string }).code, message: (e as Error).message }, count: null };
      }
    };

    const q = {
      select: (c = "*", o?: { count?: string; head?: boolean }) => { columns = c; back = verb !== "select"; count = !!o?.count; return q; },
      update: (patch: Row) => { verb = "update"; rows = [patch]; return q; },
      delete: () => { verb = "delete"; return q; },
      insert: (r: Row | Row[]) => { verb = "insert"; rows = Array.isArray(r) ? r : [r]; return q; },
      upsert: (r: Row, o: { onConflict: string; ignoreDuplicates?: boolean }) => { verb = "upsert"; rows = [r]; conflict = o.onConflict; quiet = !!o.ignoreDuplicates; return q; },
      eq: (c: string, v: unknown) => { where.push([c, "=", v]); return q; },
      like: (c: string, v: unknown) => { where.push([c, "like", v]); return q; },
      is: (c: string, v: null) => { where.push([c, "is", v]); return q; },
      in: (c: string, v: unknown[]) => { where.push([c, "in", v]); return q; },
      order: (c: string, o?: { ascending?: boolean }) => { order = ` order by ${c} ${o?.ascending === false ? "desc" : "asc"}`; return q; },
      limit: (n: number) => { span = ` limit ${n}`; return q; },
      range: (a: number, b: number) => { span = ` offset ${a} limit ${b - a + 1}`; return q; },
      maybeSingle: async () => { const r = await run(); return { ...r, data: (r.data as unknown[] | null)?.[0] ?? null }; },
      then: (ok: (v: Answer) => unknown, no?: (e: unknown) => unknown) => run().then(ok, no),
    };
    return q;
  };

  const bucket = (id: string) => {
    const at = server.files.get(id) ?? new Set<string>();
    server.files.set(id, at);
    return {
      list: async (folder: string) => ({ data: [...at].filter((p) => p.startsWith(`${folder}/`)).map((p) => ({ name: p.slice(folder.length + 1) })), error: null }),
      remove: async (paths: string[]) => { for (const p of paths) at.delete(p); return { data: null, error: null }; },
      move: async (was: string, now: string) => {
        try { server.before?.(`move ${id}`); } catch (e) { return { data: null, error: { message: (e as Error).message } }; }
        server.writes.push(`move ${id}`);
        if (!at.delete(was)) return { data: null, error: { message: "Object not found" } };
        at.add(now);
        return { data: null, error: null };
      },
    };
  };

  const getUserById = async (id: string) => {
    const { rows } = await pg.query<{ j: Row }>("select to_jsonb(u) as j from auth.users u where id = $1", [id]);
    const u = rows[0]?.j;
    return u ? { data: { user: { ...u, app_metadata: u.raw_app_meta_data, identities: [] } }, error: null } : { data: { user: null }, error: { status: 404, message: "User not found" } };
  };
  const deleteUser = async (id: string) => {
    try {
      server.before?.("delete user");
      await pg.query("delete from auth.users where id = $1", [id]);
      return { data: null, error: null };
    } catch (e) {
      return { data: null, error: { message: (e as Error).message } };
    }
  };
  /* a function in the schema, by its named arguments */
  const rpc = async (name: string, args: Row) => {
    const keys = Object.keys(args);
    try {
      const { rows } = await pg.query<{ r: unknown }>(`select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")}) as r`, keys.map((k) => args[k]));
      return { data: rows[0]?.r ?? null, error: null };
    } catch (e) {
      return { data: null, error: { message: (e as Error).message } };
    }
  };
  server.db = { from, storage: { from: bucket }, auth: { admin: { getUserById, deleteUser } }, rpc } as unknown as SupabaseClient;
  return server;
}
