import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * As much of the auth server (supabase/auth) as a guest meets on the way to an account,
 * read off its source on 23 Dec 2026, for a test to run the real client against:
 *
 *  - one letter a minute for one person, whoever it is to (mail.go, validateSentWithinFrequencyLimit);
 *  - only the newest link works, and once (one_time_token.go, CreateOneTimeToken; verify.go);
 *  - a link that is opened makes the guest an account, and ends nothing (verify.go, emailChangeVerify);
 *  - a password picked ends every session but the one that picked it (user.go, UpdatePassword);
 *  - a forgotten password is answered 200 for an address nobody has (recover.go).
 *
 * A browser is one client with one store of its own. `quiet` is a server nobody can reach.
 * scripts/check-letter.mjs puts the same server behind two real ones.
 */
interface User { id: string; email: string; is_anonymous: boolean; password: string | null; providers: string[]; new_email?: string }
interface Session { id: string; user: string; refresh: string }
interface Letter { to: string; user: string; land: string; kind: "email_change" | "recovery"; spent: boolean }

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");

export function authServer(key = "sb-supabase-auth-token") {
  const users = new Map<string, User>();
  const sessions = new Map<string, Session>();
  const letters: Letter[] = [];
  const sentAt = new Map<string, number>();
  const asked: string[] = [];
  let n = 0;
  const server = {
    users, letters,
    /** every question, as "GET /user" */
    asked,
    /** what does not get through: "drop", or a status that is no answer */
    quiet: null as null | "drop" | 503,
    /** only this one of the questions, once */
    drops: null as string | null,
    /** only this one of them, each time */
    down: null as string | null,
    /** the shared post office has had enough, whoever it is for */
    postFull: false,
    /** how far its clock is ahead (ms), for a test that cannot wait a minute */
    ahead: 0,
  };
  const clock = () => Date.now() + server.ahead;
  const view = (u: User) => ({ id: u.id, aud: "authenticated", role: "authenticated", email: u.email, is_anonymous: u.is_anonymous, ...(u.new_email ? { new_email: u.new_email } : {}), app_metadata: u.is_anonymous ? {} : { provider: u.providers[0], providers: u.providers }, user_metadata: {}, identities: u.providers.map((provider) => ({ id: u.id, provider })), created_at: "2026-12-23T09:00:00Z" });
  const open = (user: string, seconds = 3600) => {
    const s: Session = { id: `s${++n}`, user, refresh: `r${n}` };
    sessions.set(s.id, s);
    return body(s, seconds);
  };
  const body = (s: Session, seconds = 3600) => {
    const now = Math.floor(Date.now() / 1000);
    const u = users.get(s.user)!;
    return { access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: s.user, session_id: s.id, is_anonymous: u.is_anonymous, iat: now, exp: now + seconds })}.sig`, token_type: "bearer", expires_in: seconds, expires_at: now + seconds, refresh_token: s.refresh, user: view(u) };
  };
  const no = (status: number, code: string, message: string) => new Response(JSON.stringify({ code, message }), { status, headers: { "Content-Type": "application/json", "X-Supabase-Api-Version": "2024-01-01" } });
  const yes = (o: object) => new Response(JSON.stringify(o), { status: 200, headers: { "Content-Type": "application/json" } });
  /** A letter to them, or the refusal. */
  const post = (user: string, l: Omit<Letter, "user" | "spent">): Response | null => {
    const last = sentAt.get(`${user}${l.kind}`);
    if (last !== undefined && last + 60_000 > clock()) return no(429, "over_email_send_rate_limit", `For security purposes, you can only request this after ${Math.ceil((last + 60_000 - clock()) / 1000)} seconds.`);
    if (server.postFull) return no(429, "over_email_send_rate_limit", "email rate limit exceeded");
    sentAt.set(`${user}${l.kind}`, clock());
    for (const old of letters) if (old.user === user && old.kind === l.kind) old.spent = true;
    letters.push({ ...l, user, spent: false });
    return null;
  };
  const fetch = async (input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> => {
    const url = new URL(String(input));
    const what = `${init.method ?? "GET"} ${url.pathname.replace("/auth/v1", "")}`;
    asked.push(what);
    if (server.drops === what) { server.drops = null; throw new TypeError("Failed to fetch"); }
    if (server.quiet === "drop") throw new TypeError("Failed to fetch");
    if (server.quiet || server.down === what) return no(server.quiet || 503, "unexpected", "upstream");
    const sent = init.body ? (JSON.parse(String(init.body)) as Record<string, string>) : {};
    const land = url.searchParams.get("redirect_to") ?? "";
    const bearer = /^Bearer (.+)$/.exec(new Headers(init.headers).get("Authorization") ?? "")?.[1] ?? "";
    let claims: { session_id?: string } = {};
    try { claims = JSON.parse(Buffer.from(bearer.split(".")[1], "base64url").toString()); } catch {}
    const mine = claims.session_id ? sessions.get(claims.session_id) : undefined;
    const me = mine && users.get(mine.user);
    if (what === "POST /signup") {
      const u: User = { id: `u${++n}`, email: "", is_anonymous: true, password: null, providers: [] };
      users.set(u.id, u);
      return yes(open(u.id));
    }
    if (what === "POST /token") {
      if (url.searchParams.get("grant_type") === "password") {
        const u = [...users.values()].find((x) => x.email === sent.email.toLowerCase() && x.password !== null && x.password === sent.password);
        return u ? yes(open(u.id)) : no(400, "invalid_credentials", "Invalid login credentials");
      }
      const s = [...sessions.values()].find((x) => x.refresh === sent.refresh_token);
      if (!s) return no(400, "refresh_token_not_found", "Invalid Refresh Token: Refresh Token Not Found");
      s.refresh = `r${++n}`;
      return yes(body(s));
    }
    if (what === "POST /recover") {
      const u = [...users.values()].find((x) => x.email === sent.email.toLowerCase());
      return (u && post(u.id, { to: u.email, land, kind: "recovery" })) || yes({});
    }
    if (what === "POST /logout") { if (!mine) return no(403, "session_not_found", "Session from session_id claim in JWT does not exist"); sessions.delete(mine.id); return new Response(null, { status: 204 }); }
    if (!mine || !me) return no(403, "session_not_found", "Session from session_id claim in JWT does not exist");
    if (what === "GET /user") return yes(view(me));
    if (what === "PUT /user") {
      const email = sent.email?.toLowerCase();
      if (sent.password) {
        if (me.is_anonymous) return no(422, "validation_failed", "Updating password of an anonymous user without an email or phone is not allowed");
        me.password = sent.password;
        for (const s of [...sessions.values()]) if (s.user === me.id && s.id !== mine.id) sessions.delete(s.id);
      }
      if (email && email !== me.email) {
        if ([...users.values()].some((x) => x.email === email)) return no(422, "email_exists", "A user with this email address has already been registered");
        const refused = post(me.id, { to: email, land, kind: "email_change" });
        if (refused) return refused;
        me.new_email = email;
      }
      return yes(view(me));
    }
    if (what === "GET /user/identities/authorize") return yes({ url: `https://google.example/link?state=${me.id}` });
    return yes({});
  };
  return Object.assign(server, {
    fetch,
    /** A browser that nobody has used. */
    browser(): { db: SupabaseClient; disk: Map<string, string> } {
      const disk = new Map<string, string>();
      const storage = { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v), removeItem: (k: string) => void disk.delete(k) };
      return { disk, db: createClient("http://supabase.local", "anon", { auth: { storageKey: key, storage, autoRefreshToken: false, detectSessionInUrl: false }, global: { fetch: fetch as typeof globalThis.fetch } }) };
    },
    /** Somebody is on this browser: a guest, or an account. `seconds` left of its token. */
    async signIn(b: { db: SupabaseClient; disk: Map<string, string> }, who: Partial<User> & { id: string }, seconds = 3600): Promise<void> {
      b.disk.set(key, JSON.stringify(this.session(who, seconds)));
    },
    /** What a browser stores for somebody who is in on it. */
    session(who: Partial<User> & { id: string }, seconds = 3600) {
      if (!users.has(who.id)) users.set(who.id, { email: "", is_anonymous: true, password: null, providers: [], ...who });
      return open(who.id, seconds);
    },
    /** The newest link sent to an address, opened in a browser: where it lands, with its session there. Null for one that is spent. */
    openLetter(b: { disk: Map<string, string> }, to: string): string | null {
      const l = [...letters].reverse().find((x) => x.to === to && !x.spent);
      if (!l) return null;
      l.spent = true;
      const u = users.get(l.user)!;
      if (l.kind === "email_change") Object.assign(u, { email: l.to, is_anonymous: false, new_email: undefined, providers: [...new Set([...u.providers, "email"])] });
      b.disk.set(key, JSON.stringify(open(u.id)));
      return l.land;
    },
    key,
  });
}
