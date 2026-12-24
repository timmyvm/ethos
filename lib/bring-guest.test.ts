import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { asServer, migrated, type Server } from "./test-stubs/postgres";
import { ON_ACCOUNT } from "./what-is-kept";

/**
 * Somebody recorded as a guest, then signed in to an account they already had. All of it is
 * theirs from then on, once, and there is no guest left (app/api/bring, lib/bring-guest.ts).
 * It runs on the real tables, so what an account can have only one of is Postgres's to say.
 */
const h = vi.hoisted(() => ({ server: null as unknown as Server, sessions: new Map<string, { id: string; anonymous: boolean } | "down">() }));
vi.mock("@/lib/stripe", () => ({ stripeClient: () => null, stripeLivemode: () => false }));
vi.mock("@/lib/db", async (real) => ({
  ...(await real<typeof import("@/lib/db")>()),
  supabaseAdmin: () => h.server.db,
  resolveAuthHeader: async (header: string | null) => {
    const user = h.sessions.get(header?.slice(7) ?? "");
    return !header ? { kind: "none" } : user === "down" ? { kind: "unavailable" } : user ? { kind: "user", user } : { kind: "rejected" };
  },
}));
const { POST } = await import("@/app/api/bring/route");
const { bringGuest } = await import("./bring-guest");
const { deleteAccountEverything, madeInThisSitting } = await import("./account-delete");

const ACCOUNT = "aaaaaaaa-1111-4111-8111-111111111111", GUEST = "bbbbbbbb-2222-4222-8222-222222222222", OTHER = "cccccccc-3333-4333-8333-333333333333";
const id = (who: string, n: number) => `${who.slice(0, 8)}-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [FIRST, SHORT, TWICE] = [id(GUEST, 1), id(GUEST, 2), id(GUEST, 3)];
const HAD = id(ACCOUNT, 1);
const cue = (at: string, word: string) => `'{"v":1,"cue":{"kind":"filler","word":"${word}","from":4,"last":4,"givenOn":"2026-12-22","answeredOn":null,"tries":0,"line":null},"aside":[],"at":"${at}"}'`;
const rep = (who: string, n: number, o: { key: string; score?: number | null; scorable?: boolean; at: string }) => `
  insert into public.reps (id, user_id, client_id, duration_s, transcript, wpm, filler_count, stars, ethos_index, scorable, created_at, audio_path)
    values ('${id(who, n)}', '${who}', '${o.key}', 40, 'I am going to say a few words.', 140, 2, 2, ${o.score ?? "null"}, ${o.scorable ?? true}, '${o.at}', 'reps/${id(who, n)}.webm');`;

let pg: Awaited<ReturnType<typeof migrated>>;
beforeAll(async () => {
  pg = await migrated();
  h.server = asServer(pg);
}, 60_000);

/** Everything the two of them have, before. The third is nobody to do with it. */
const fill = async () => {
  h.server.before = null;
  h.sessions.clear();
  h.sessions.set("t-account", { id: ACCOUNT, anonymous: false }).set("t-guest", { id: GUEST, anonymous: true }).set("t-other", { id: OTHER, anonymous: false });
  await pg.exec(`
    delete from auth.users; delete from public.rate_limits;
    insert into auth.users (id, email, is_anonymous) values ('${ACCOUNT}', 'sam@example.com', false), ('${OTHER}', 'kim@example.com', false), ('${GUEST}', null, true);
    ${rep(ACCOUNT, 1, { key: "k-had", score: 580, at: "2026-12-20T09:00:00Z" })}
    ${rep(ACCOUNT, 2, { key: "k-twice", score: 640, at: "2026-12-22T08:00:00Z" })}
    ${rep(OTHER, 1, { key: "k-first", score: 700, at: "2026-12-23T09:00:00Z" })}
    ${rep(GUEST, 2, { key: "k-short", scorable: false, at: "2026-12-23T08:00:00Z" })}
    ${rep(GUEST, 1, { key: "k-first", score: 612, at: "2026-12-23T09:00:00Z" })}
    ${rep(GUEST, 3, { key: "k-twice", score: 655, at: "2026-12-22T08:00:00Z" })}
    insert into public.lexicon (id, user_id, original, upgrade, rep_id) values
      ('${id(GUEST, 11)}', '${GUEST}', 'a lot of', 'plenty of', '${FIRST}'), ('${id(GUEST, 13)}', '${GUEST}', 'sort of', 'partly', '${TWICE}'),
      ('${id(ACCOUNT, 13)}', '${ACCOUNT}', 'sort of', 'partly', '${id(ACCOUNT, 2)}');
    insert into public.saved_words (id, user_id, word, instead, sentence, rep_id) values
      ('${id(GUEST, 21)}', '${GUEST}', 'thing', 'point', 'The thing is this.', '${FIRST}'), ('${id(GUEST, 22)}', '${GUEST}', 'nice', 'kind', null, '${FIRST}'),
      ('${id(ACCOUNT, 21)}', '${ACCOUNT}', 'thing', 'point', 'One thing first.', '${HAD}');
    insert into public.say_better (user_id, swap, due) values
      ('${GUEST}', 'c:${id(GUEST, 11)}', '2026-12-24'), ('${GUEST}', 'w:${id(GUEST, 21)}', '2026-12-24'), ('${GUEST}', 'w:${id(GUEST, 22)}', '2026-12-24'), ('${ACCOUNT}', 'w:${id(ACCOUNT, 21)}', '2026-12-26');
    insert into public.xp_events (user_id, amount, source, rep_id) values
      ('${GUEST}', 10, 'rep', '${FIRST}'), ('${GUEST}', 10, 'rep', '${TWICE}'), ('${ACCOUNT}', 10, 'rep', '${HAD}'), ('${ACCOUNT}', 10, 'rep', '${id(ACCOUNT, 2)}');
    insert into public.coin_ledger (user_id, kind, amount, reason, earned_on) values
      ('${GUEST}', 'earned', 1, 'streak_day', '2026-12-22'), ('${GUEST}', 'earned', 1, 'streak_day', '2026-12-23'), ('${GUEST}', 'spent', 8, 'shop:pose_speaking', null),
      ('${ACCOUNT}', 'earned', 1, 'streak_day', '2026-12-20'), ('${ACCOUNT}', 'earned', 1, 'streak_day', '2026-12-22'), ('${ACCOUNT}', 'spent', 14, 'shop:streak_freeze', null);
    insert into public.streaks (user_id) values ('${GUEST}'), ('${ACCOUNT}');
    insert into public.streak_freezes (user_id, used_on) values ('${GUEST}', '2026-12-10'), ('${GUEST}', '2026-12-11'), ('${ACCOUNT}', '2026-12-10');
    insert into public.onboarding (user_id, age_band, goal) values ('${GUEST}', '18_24', 'feet'), ('${ACCOUNT}', '25_34', 'sharper');
    insert into public.profiles (user_id, display_name, equipped_pose, carried_cue, premium, premium_source, judged_rollover, judged_accrued_on) values
      ('${GUEST}', 'Sam', 'speaking', ${cue("2026-12-23T09:01:00.000Z", "like")}, true, 'code', 2, '2026-12-23'),
      ('${ACCOUNT}', 'Samuel', null, ${cue("2026-12-22T08:01:00.000Z", "um")}, false, null, 1, '2026-12-23');
    insert into public.push_subscriptions (endpoint, user_id, p256dh, auth) values ('https://push/this-phone', '${GUEST}', 'k', 'a'), ('https://push/another', '${ACCOUNT}', 'k', 'a');
    insert into public.testers (user_id, consent_version, consented_at) values ('${GUEST}', 3, '2026-11-02T08:00:00Z');
    insert into public.tester_feedback (user_id, client_id, rep_id, answer) values ('${GUEST}', 'k-first', '${FIRST}', 'yes');
    insert into public.tester_events (user_id, kind, name, at) values ('${GUEST}', 'device', 'open', now());
    insert into public.rate_limits (subject) values ('u:${GUEST}');`);
  h.server.files.set("audio", new Set([FIRST, SHORT, TWICE, HAD, id(ACCOUNT, 2), id(OTHER, 1)].map((r) => `reps/${r}.webm`)));
  h.server.files.set("avatars", new Set([`${GUEST}/1766480000000.webp`]));
  h.server.writes.length = 0;
};
beforeEach(fill);

const rows = async <T,>(sql: string) => (await pg.query<{ j: T }>(`select to_jsonb(q) as j from (${sql}) q`)).rows.map((r) => r.j);
const TABLES = [...new Set(ON_ACCOUNT.filter((k) => !k.at.startsWith("bucket:") && k.at !== "rate_limits").map((k) => k.at.split(".")[0]))];
/** All there is, whoever's: what a failure must leave as it found. `alike`: without the names and the times Postgres gave them, to hold one run against another. */
const everything = async (alike = false) => {
  const plain = (r: Record<string, unknown>) => JSON.stringify(Object.entries(r).filter(([k, v]) => !alike || !(/_at$|^at$/.test(k) || (k === "id" && !/-0000-4000-8000-/.test(String(v))))));
  const table = async (t: string) => [t, ...(await rows<Record<string, unknown>>(`select * from public.${t}`)).map(plain).sort()];
  return [await rows("select id, email from auth.users order by id"), ...(await Promise.all(TABLES.map(table))), ...[...h.server.files].map(([b, f]) => [b, ...[...f].sort()])].map((x) => JSON.stringify(x));
};
const ask = (token: string | null, guest: unknown) => POST({ headers: new Headers(token ? { authorization: `Bearer ${token}` } : {}), json: async () => ({ guest }) } as unknown as NextRequest);
const bring = async () => { const res = await ask("t-account", "t-guest"); return { status: res.status, body: (await res.json()) as Record<string, unknown> }; };
const quiet = () => vi.spyOn(console, "error").mockImplementation(() => {});

describe("what a guest recorded, brought to the account they signed in to", () => {
  it("is the account's, with everything that was made from it", async () => {
    expect(await bring()).toEqual({ status: 200, body: { recordings: 2, score: 612, emptied: true } });
    const mine = `where user_id = '${ACCOUNT}'`;
    expect(await rows(`select id, ethos_index, audio_path from public.reps ${mine} order by created_at, id`)).toEqual([
      { id: HAD, ethos_index: 580, audio_path: `reps/${HAD}.webm` },
      /* sent as the guest and again as the account: the account's own stays, and it is there once */
      { id: id(ACCOUNT, 2), ethos_index: 640, audio_path: `reps/${id(ACCOUNT, 2)}.webm` },
      { id: SHORT, ethos_index: null, audio_path: `reps/${SHORT}.webm` },
      { id: FIRST, ethos_index: 612, audio_path: `reps/${FIRST}.webm` },
    ]);
    expect(await rows(`select original, rep_id from public.lexicon ${mine} order by original`)).toEqual([{ original: "a lot of", rep_id: FIRST }, { original: "sort of", rep_id: id(ACCOUNT, 2) }]);
    expect(await rows(`select word, sentence from public.saved_words ${mine} order by word`)).toEqual([{ word: "nice", sentence: null }, { word: "thing", sentence: "One thing first." }]);
    expect((await rows<{ swap: string }>(`select swap from public.say_better ${mine}`)).map((r) => r.swap).sort()).toEqual([`c:${id(GUEST, 11)}`, `w:${id(ACCOUNT, 21)}`, `w:${id(GUEST, 22)}`].sort());
  });

  it("counts nothing twice: a recording's XP once, a day's coin once, a day off once, and the day's scored recordings together", async () => {
    await bring();
    const mine = `where user_id = '${ACCOUNT}'`;
    expect(await rows(`select sum(amount)::int as xp from public.xp_events ${mine}`)).toEqual([{ xp: 30 }]);
    expect(await rows(`select reason, earned_on, kind from public.coin_ledger ${mine} order by earned_on nulls last, reason`)).toEqual([
      { reason: "streak_day", earned_on: "2026-12-20", kind: "earned" },
      { reason: "streak_day", earned_on: "2026-12-22", kind: "earned" },
      { reason: "streak_day", earned_on: "2026-12-23", kind: "earned" },
      /* what they bought comes, and so does what they paid for it */
      { reason: "shop:pose_speaking", earned_on: null, kind: "spent" },
      { reason: "shop:streak_freeze", earned_on: null, kind: "spent" },
    ]);
    expect(await rows(`select used_on from public.streak_freezes ${mine} order by used_on`)).toEqual([{ used_on: "2026-12-10" }, { used_on: "2026-12-11" }]);
    /* two gone on the account and one as a guest, of the same day's three */
    expect(await rows(`select judged_rollover, judged_accrued_on from public.profiles ${mine}`)).toEqual([{ judged_rollover: 0, judged_accrued_on: "2026-12-23" }]);
  });

  it("keeps the account's own name and answers, and takes what it had none of", async () => {
    await bring();
    expect(await rows(`select p.display_name, p.equipped_pose, p.premium, p.premium_source, p.carried_cue #>> '{cue,word}' as cue, o.age_band, o.goal from public.profiles p join public.onboarding o using (user_id) where user_id = '${ACCOUNT}'`)).toEqual([
      { display_name: "Samuel", equipped_pose: "speaking", premium: true, premium_source: "code", cue: "like", age_band: "25_34", goal: "sharper" },
    ]);
    expect([...h.server.files.get("avatars")!]).toEqual([`${ACCOUNT}/1766480000000.webp`]);
    /* this phone rings for the account now, and the other one still does */
    expect(await rows(`select endpoint from public.push_subscriptions where user_id = '${ACCOUNT}' order by endpoint`)).toEqual([{ endpoint: "https://push/another" }, { endpoint: "https://push/this-phone" }]);
    expect(await rows(`select consent_version, carried_from, (select count(*)::int from public.tester_feedback f where f.user_id = t.user_id) as answers, (select count(*)::int from public.tester_events e where e.user_id = t.user_id) as events from public.testers t where user_id = '${ACCOUNT}'`)).toEqual([{ consent_version: 3, carried_from: [], answers: 1, events: 1 }]);
  });

  it("goes to an account that has nothing at all", async () => {
    await pg.exec(`delete from auth.users where id = '${ACCOUNT}'; insert into auth.users (id, email) values ('${ACCOUNT}', 'sam@example.com');`);
    expect((await bring()).body).toEqual({ recordings: 3, score: 655, emptied: true });
    expect(await rows(`select equipped_pose, premium, judged_rollover, judged_accrued_on, display_name from public.profiles where user_id = '${ACCOUNT}'`)).toEqual([{ equipped_pose: "speaking", premium: true, judged_rollover: 2, judged_accrued_on: "2026-12-23", display_name: null }]);
    expect(await rows(`select sum(amount)::int as xp from public.xp_events where user_id = '${ACCOUNT}'`)).toEqual([{ xp: 20 }]);
  });

  it("leaves no guest, nothing of theirs in any table, and only the audio of the copy that was not needed deleted", async () => {
    await bring();
    expect(await rows(`select id from auth.users where id = '${GUEST}'`)).toEqual([]);
    for (const t of TABLES) expect(await rows(`select 1 as one from public.${t} where user_id = '${GUEST}'`), t).toEqual([]);
    expect(await rows("select subject from public.rate_limits")).toEqual([]);
    expect([...h.server.files.get("audio")!].sort()).toEqual([FIRST, SHORT, HAD, id(ACCOUNT, 2), id(OTHER, 1)].map((r) => `reps/${r}.webm`).sort());
  });

  it("goes when the account is deleted after, audio and all", async () => {
    await bring();
    expect(await deleteAccountEverything(h.server.db, ACCOUNT)).toEqual({ ok: true });
    expect([...h.server.files.get("audio")!]).toEqual([`reps/${id(OTHER, 1)}.webm`]);
    expect([...h.server.files.get("avatars")!]).toEqual([]);
  });

  it("touches nobody else, whatever they have that is the same", async () => {
    await bring();
    expect(await rows(`select id, ethos_index from public.reps where user_id = '${OTHER}'`)).toEqual([{ id: id(OTHER, 1), ethos_index: 700 }]);
  });
});

describe("when it does not go through", () => {
  /** One of the writes it makes, in turn, refused. */
  const made = async () => { await bring(); return h.server.writes.length; };

  it("is all as it was, wherever it failed, and the next time brings all of it", async () => {
    const said = quiet();
    const writes = await made();
    expect(writes).toBeGreaterThan(12);
    const steps = [...h.server.writes];
    /* the last step is the login's going: by then all of it has come, and nothing is undone */
    const last = steps.lastIndexOf("update tester_events");
    for (let n = 0; n < last; n++) {
      /* a tester's answers and what their phone sent go or are left by themselves (lib/tester-carry.ts), which is the next test */
      if (/tester_feedback|update testers|delete testers/.test(steps[n])) continue;
      await fill();
      const before = await everything();
      let i = 0;
      h.server.before = () => { if (i++ === n) throw new Error("gone away"); };
      const { status } = await bring();
      h.server.before = null;
      /* the count of the day's scored recordings is no reason to leave a recording behind */
      if (steps[n] === "update profiles") { expect(status).toBe(200); continue; }
      expect(status, `${n}: ${steps[n]}`).toBe(502);
      expect(await everything(), `after ${n}: ${steps[n]}`).toEqual(before);
      expect((await bring()).body, `again after ${n}: ${steps[n]}`).toEqual({ recordings: 2, score: 612, emptied: true });
    }
    said.mockRestore();
  }, 120_000);

  it("is finished by the next try where the server itself went, half way through and with nobody to put it back", async () => {
    const said = quiet();
    await bring();
    const steps = h.server.writes.length;
    const done = await everything(true);
    for (let n = 1; n < steps; n += 2) {
      await fill();
      let i = 0;
      h.server.before = () => { if (i++ >= n) throw new Error("gone away"); };
      await bring();
      h.server.before = null;
      await pg.exec("delete from public.rate_limits where subject like 'bringing:%'");
      /* the login may have gone by then, and then there is nothing left to finish */
      if ((await rows(`select 1 as one from auth.users where id = '${GUEST}'`)).length) expect((await bring()).body, `went after ${n}`).toMatchObject({ emptied: true });
      expect(await everything(true), `went after ${n} of ${steps}`).toEqual(done);
    }
    said.mockRestore();
  }, 120_000);

  it("keeps the guest's login while anything of a tester's has not come", async () => {
    const said = quiet();
    h.server.before = (w) => { if (w === "update tester_events") throw new Error("gone away"); };
    expect((await bring()).body).toEqual({ recordings: 2, score: 612, emptied: false });
    expect(await rows(`select count(*)::int as n from public.tester_events where user_id = '${GUEST}'`)).toEqual([{ n: 1 }]);
    said.mockRestore();
  });

  it("has come all the same where only the login would not go, and asking again finishes it without saying it twice", async () => {
    const said = quiet();
    h.server.before = (w) => { if (w === "delete user") throw new Error("gone away"); };
    expect((await bring()).body).toEqual({ recordings: 2, score: 612, emptied: false });
    h.server.before = null;
    expect((await bring()).body).toEqual({ recordings: 0, score: null, emptied: true });
    expect(await rows(`select judged_rollover from public.profiles where user_id = '${ACCOUNT}'`)).toEqual([{ judged_rollover: 0 }]);
    said.mockRestore();
  });
});

describe("whose it is", () => {
  it("nothing is done unless one is an account, the other a guest, and the auth server knows them both", async () => {
    const before = await everything();
    h.sessions.set("t-guest-too", { id: OTHER, anonymous: true }).set("t-down", "down");
    for (const [account, guest, status] of [
      [null, "t-guest", 401], ["t-nobody", "t-guest", 401], ["t-down", "t-guest", 503],
      /* a guest cannot take another guest's, and nobody's account can be taken */
      ["t-guest-too", "t-guest", 409], ["t-account", "t-other", 409], ["t-account", "t-account", 409],
      ["t-account", "t-gone", 410], ["t-account", "", 410], ["t-account", null, 410], ["t-account", { id: GUEST }, 410], ["t-account", "t-down", 503],
    ] as const) expect((await ask(account, guest)).status, `${account} ${JSON.stringify(guest)}`).toBe(status);
    expect(await everything()).toEqual(before);
    expect(h.server.writes).toEqual([]);
  });

  it("one at a time for one guest, and a second tab waits its turn", async () => {
    await pg.exec(`insert into public.rate_limits (subject) values ('bringing:${GUEST}')`);
    expect((await bring()).status).toBe(423);
    expect(await rows(`select count(*)::int as n from public.reps where user_id = '${GUEST}'`)).toEqual([{ n: 3 }]);
  });

  it("is limited as the other routes are, and what went through is not counted", async () => {
    await bring();
    expect(await rows("select subject from public.rate_limits")).toEqual([]);
    for (let i = 0; i < 10; i++) expect((await ask("t-account", "t-gone")).status).toBe(410);
    expect((await ask("t-account", "t-gone")).status).toBe(429);
  });

  it("called twice is done once", async () => {
    await bringGuest(h.server.db, GUEST, ACCOUNT);
    const once = await everything();
    expect(await bringGuest(h.server.db, GUEST, ACCOUNT)).toEqual({ recordings: 0, score: null, emptied: true });
    expect(await everything()).toEqual(once);
  });
});

/**
 * "Under 16", said by somebody who is signed in: the account goes only if it was made in this
 * sitting with nothing on it (lib/age-stop.ts). On a phone two people share it is a parent's.
 */
describe("which account the stop may delete", () => {
  const NEW = "dddddddd-4444-4444-8444-444444444444";
  const now = Date.parse("2026-12-24T10:00:00Z");
  const asked = async (made: string, o: { confirmed?: string; anonymous?: boolean; more?: string } = {}) => {
    await pg.exec(`delete from auth.users where id = '${NEW}'; insert into auth.users (id, email, is_anonymous, created_at, email_confirmed_at) values ('${NEW}', 'new@example.com', ${o.anonymous === true}, '${made}', ${o.confirmed ? `'${o.confirmed}'` : "null"}); ${o.more ?? ""}`);
    return madeInThisSitting(h.server.db, NEW, now);
  };
  const said = (scorable: boolean) => rep(NEW, 1, { key: "k-new", scorable, at: "2026-12-24T09:50:00Z" });

  it("one made or confirmed within the hour, with nothing on it", async () => {
    expect(await asked("2026-12-24T09:55:00Z")).toBe(true);
    /* signed up by email, and the letter was opened late */
    expect(await asked("2026-12-24T08:10:00Z", { confirmed: "2026-12-24T09:58:00Z" })).toBe(true);
  });
  it("never one that was there before, has a recording or has a plan", async () => {
    expect(await asked("2026-12-24T08:55:00Z")).toBe(false);
    expect(await asked("2026-01-01T00:00:00Z", { confirmed: "2026-01-01T00:05:00Z" })).toBe(false);
    for (const scorable of [true, false]) expect(await asked("2026-12-24T09:55:00Z", { more: said(scorable) })).toBe(false);
    expect(await asked("2026-12-24T09:55:00Z", { more: `insert into public.billing (user_id, stripe_customer_id) values ('${NEW}', 'cus_new');` })).toBe(false);
    expect(await asked("2026-12-24T09:55:00Z", { more: `insert into public.apple_subscriptions (original_transaction_id, user_id, product_id, environment, status) values ('new-1', '${NEW}', 'p', 'Production', 1);` })).toBe(false);
  });
  it("a guest's, while nothing of theirs has been scored: it is this phone's and nobody's account", async () => {
    expect(await asked("2026-12-01T09:55:00Z", { anonymous: true })).toBe(true);
    expect(await asked("2026-12-24T09:55:00Z", { anonymous: true, more: said(false) })).toBe(true);
    expect(await asked("2026-12-24T09:55:00Z", { anonymous: true, more: said(true) })).toBe(false);
  });
  it("and none at all that it could not read", async () => {
    expect(await madeInThisSitting(h.server.db, "eeeeeeee-5555-4555-8555-555555555555", now)).toBe(false);
  });
});
