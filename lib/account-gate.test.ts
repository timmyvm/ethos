import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AGE_BANDS } from "@/content/portfolio";
import {
  ACCOUNT_KEY,
  ASK_MS,
  FIRST_RUN,
  GROWN_KEY,
  LATER_KEY,
  NAME_PAGE,
  SCORED_KEY,
  SIGNED_OUT_HOME,
  STRANGER,
  accountState,
  forgetScored,
  gateNow,
  gateTo,
  introFirst,
  letRest,
  markAccount,
  markLater,
  markScored,
  needsAccount,
  nothingToSign,
  onlyLooks,
  openWithoutAccount,
  readGuest,
  walkedAlready,
  wayBack,
  type Guest,
} from "./account-gate";
import { AGE_FLOOR, isOfAge, markUnderAge } from "./age-gate";
import { writeOnboarding } from "./answers";
import { EMAIL_ASKED_MS, emailAskedFor } from "./email-asked";

const guest = { signedIn: true, anonymous: true, pendingEmail: false };
const account = { signedIn: true, anonymous: false, pendingEmail: false };
const none = { signedIn: false, anonymous: false, pendingEmail: false };

/** Every page there is that can open a microphone and score what it hears. */
const RECORDS = ["/rep", "/rep?lesson=the-landing&q=1", "/lesson/fillers", "/practice/pause", "/hostile", "/boss", "/upload", "/say", "/say/test", "/calibrate", "/words", "/active"];
const LOOKING = ["/", "/history", "/games", "/you", "/shop", "/lessons", "/lessons/the-landing", "/settings", "/settings/data", "/settings/practice", "/interview", "/rep/0f0f-1", "/rep/0f0f-1?from=log"];
/** Finished the walk, said they are 16 or over, and nothing scored. */
const ready: Guest = { ...STRANGER, ready: true };

/*
 * The first recording comes before the account (docs/duo/plan.md, decision 6).
 * needsAccount lets through exactly this: the walk is finished, an age of 16 or
 * over was given, the phone has never heard "Under 16", and nothing of theirs
 * has been scored.
 */
describe("the first recording comes before the account", () => {
  it("lets somebody who has finished the walk through to it, session or none", () => {
    for (const state of [none, guest]) for (const path of [...RECORDS, ...LOOKING]) expect(needsAccount(state, path, false, ready), path).toBe(false);
  });
  it("and nobody else: not part way through, not under 16, not a phone an account has been on", () => {
    for (const g of [STRANGER, { ...ready, ready: false }, { ...ready, young: true }, { ...ready, known: true }]) {
      for (const state of [none, guest]) for (const path of [...RECORDS, ...LOOKING]) expect(needsAccount(state, path, false, g), `${path} ${JSON.stringify(g)}`).toBe(true);
    }
  });
  it("asks before the second", () => {
    for (const path of [...RECORDS, ...LOOKING]) expect(needsAccount(guest, path, false, { ...ready, scored: true }), path).toBe(true);
  });
  it("Later lets them look, and never talk", () => {
    const later = { ...ready, scored: true, later: true };
    for (const path of LOOKING) expect(needsAccount(guest, path, false, later), path).toBe(false);
    for (const path of RECORDS) expect(needsAccount(guest, path, false, later), path).toBe(true);
  });
  it("Later, on a phone under 16 or one that has held an account, lets nobody look", () => {
    for (const g of [{ young: true }, { known: true }]) for (const path of LOOKING) expect(needsAccount(guest, path, false, { ...ready, scored: true, later: true, ...g }), path).toBe(true);
  });
  it("a page nobody has said anything about asks: only the ones named are for looking", () => {
    for (const path of ["/new-thing", "/historyx", "/youth", "/rep", "/repair", "/games-extra"]) expect(onlyLooks(path), path).toBe(false);
  });
});

describe("where the gate sends them", () => {
  it("a fresh phone, to the first run", () => {
    expect(gateTo(none, "/rep", true)).toBe(FIRST_RUN);
    expect(gateTo(none, "/about", true)).toBeNull();
  });
  it("half way through the questions, back into them, and never to a sign-up form", () => {
    for (const state of [none, guest]) for (const here of ["/", "/rep?lesson=the-landing", "/you"]) expect(gateTo(state, here, false, STRANGER)).toBe(FIRST_RUN);
  });
  it("once they have recorded, to put their name on it, and on to where they were going", () => {
    expect(gateTo(guest, "/rep?lesson=the-landing&q=1", false, { ...ready, scored: true })).toBe(`${NAME_PAGE}?next=${encodeURIComponent("/rep?lesson=the-landing&q=1")}`);
    expect(gateTo(guest, "/", false, { ...ready, scored: true })).toBe(`${NAME_PAGE}?next=%2F`);
    expect(openWithoutAccount(NAME_PAGE)).toBe(true);
  });
  it("a first one that was sent without them is shown to them before they are asked, and only the show is", () => {
    const show = "/rep?ready=1&back=%2F&late=0f0f-1", scored = { ...ready, scored: true };
    expect(gateTo(guest, show, false, scored)).toBeNull();
    expect(gateTo(guest, "/rep?late=0f0f-1", false, scored)).toBeNull();
    for (const here of ["/rep/0f0f-1", "/rep?ready=1&back=%2F", "/rep?late=", "/history?late=0f0f-1", "/rep?topic=late&back=late"]) expect(gateTo(guest, here, false, scored), here).toMatch(NAME_PAGE);
    for (const g of [{ young: true }, { known: true }]) expect(gateTo(guest, show, false, { ...scored, ...g })).not.toBeNull();
  });
  it("under 16, to the one page that says so, whatever else is true of the phone", () => {
    for (const g of [STRANGER, ready, { ...ready, scored: true }, { ...ready, scored: true, later: true }]) for (const state of [none, guest]) expect(gateTo(state, "/rep", false, { ...g, young: true })).toBe("/signup?next=%2Frep");
  });
  it("a phone that has held an account, to sign in, which was a form for a new one", () => {
    expect(gateTo(none, "/", false, { ...ready, known: true })).toBe("/signin?next=%2F");
    expect(gateTo(none, "/", false, { ...ready, scored: true, known: true })).toBe("/signin?next=%2F");
    /* a guest's own session is still theirs to put a name on, and "Under 16" is still the page that says so */
    expect(gateTo(guest, "/rep", false, { ...ready, known: true })).toBe("/signup?next=%2Frep");
    expect(gateTo(none, "/", false, { ...ready, known: true, young: true })).toBe("/signup?next=%2F");
    /* the recording went with the session that made it */
    expect(gateTo(none, "/history", false, { ...ready, scored: true })).toBe("/signup?next=%2Fhistory");
  });
  it("an account on a phone that has heard Under 16, to the stop, unless it is somebody's of 16 or over", () => {
    for (const here of [...RECORDS, ...LOOKING]) {
      expect(gateTo(account, here, false, { ...STRANGER, young: true, grown: false }), here).toBe(FIRST_RUN);
      expect(gateTo(account, here, false, { ...STRANGER, young: true, grown: true }), here).toBeNull();
      /* not known yet, with no signal to ask: it may look, and never talk */
      expect(gateTo(account, here, false, { ...STRANGER, young: true, grown: null }), here).toBe(onlyLooks(here) ? null : FIRST_RUN);
    }
    /* a guest is nobody's account, whatever this phone remembers, and a link on its way opens nothing here */
    for (const state of [guest, { ...guest, pendingEmail: true }]) expect(gateTo(state, "/rep", false, { ...ready, young: true, grown: true })).toBe("/signup?next=%2Frep");
    /* a parent can still get to the way in */
    expect(gateTo(none, "/signin", false, { ...STRANGER, young: true })).toBeNull();
  });
  it("an account, and a guest whose email is on its way, nowhere", () => {
    for (const g of [STRANGER, ready, { ...ready, scored: true }]) {
      expect(gateTo(account, "/rep", false, g)).toBeNull();
      expect(gateTo({ ...guest, pendingEmail: true }, "/rep", false, g)).toBeNull();
    }
  });
  it("a guest with no network, nowhere: nobody could sign it, and Today has just said to talk anyway. The next open asks", () => {
    for (const later of [false, true]) for (const here of ["/", "/history", "/rep?lesson=the-landing&q=1"]) expect(gateTo(guest, here, false, { ...ready, scored: true, later }, false), here).toBeNull();
    /* nobody else is let by: a record behind a way in, "Under 16", and a walk that is not finished are the same without one */
    expect(gateTo(none, "/", false, { ...ready, scored: true, known: true }, false)).toBe("/signin?next=%2F");
    expect(gateTo(guest, "/rep", false, { ...ready, scored: true, young: true }, false)).toBe("/signup?next=%2Frep");
    expect(gateTo(guest, "/rep", false, STRANGER, false)).toBe(FIRST_RUN);
  });
  it("after the support line, nobody who is only looking. What records still needs the account, and Later is not spent", () => {
    const spoken = { ...ready, scored: true };
    for (const here of LOOKING) expect(gateTo(guest, here, false, spoken, true, true), here).toBeNull();
    for (const here of RECORDS) expect(gateTo(guest, here, false, spoken, true, true), here).toBe(gateTo(guest, here, false, spoken));
    /* and nobody else is let by for it */
    expect(gateTo(none, "/", false, { ...spoken, known: true }, true, true)).toBe("/signin?next=%2F");
    expect(gateTo(guest, "/", false, { ...spoken, young: true }, true, true)).toBe("/signup?next=%2F");
  });
  it("never sends anybody to a page it would send them on from", () => {
    const flags = [false, true];
    for (const state of [none, guest, account, { ...guest, pendingEmail: true }]) for (const fresh of flags) for (const young of flags) for (const r of flags) for (const scored of flags) for (const later of flags) for (const known of flags) for (const here of [...RECORDS, ...LOOKING]) {
      const g = { young, ready: r, scored, later, known };
      const to = gateTo(state, here, fresh, g);
      if (to) expect(gateTo(state, to, fresh, g), `${here} > ${to}`).toBeNull();
    }
  });
});

/** A phone that keeps what is written on it, and somebody's session on it. */
function onPhone() {
  const store = new Map<string, string>();
  const disk = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  vi.stubGlobal("localStorage", disk);
  vi.stubGlobal("window", { localStorage: disk });
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://supabase.local");
  return { store, signIn: (id: string) => store.set("sb-supabase-auth-token", JSON.stringify({ user: { id } })) };
}

/*
 * Somebody who said Later and then deleted their recording was sent to "Put your name on
 * it" by the gate, for the mark, and back by the page, for the empty record: forty five
 * times in twenty seconds, and nothing could be pressed. So every page that sends somebody
 * on by itself is walked here against every other, each by the rule the page itself uses,
 * on a phone that keeps its marks: what one page writes is what the next one reads.
 */
describe("no two pages send somebody to each other", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("whoever they are, and whatever is on their record", async () => {
    const flags = [false, true];
    const short = [{ scorable: false }], said = [{ scorable: false }, { scorable: true }];
    const phone = onPhone();
    let walks = 0, longest: string[] = [];
    for (const [who, state] of Object.entries({ none, guest, pending: { ...guest, pendingEmail: true }, account }))
      for (const young of flags) for (const walk of ["not begun", "part way", "no age", "done"] as const) for (const scored of flags) for (const later of flags) for (const known of flags)
        /* what the network says: nothing on the record, one too short to score, one that counts, or nobody answers. And an account's own age. */
        for (const rows of [[], short, said, null]) for (const age of flags)
          /* one still on the phone is sent while they go from page to page, or stays there */
          for (const lands of rows === null ? [-1] : [-1, 1])
            for (const start of ["/", "/rep?topic=t1", "/history", "/hostile", "/rep/0f0f-1", FIRST_RUN, `${NAME_PAGE}?next=%2F`, `${NAME_PAGE}?next=%2Frep%3Ftopic%3Dt1`]) {
              if (age && who !== "account") continue;
              phone.store.clear();
              if (state.signedIn) phone.signIn(who);
              if (young) markUnderAge();
              const done = walk === "done" || walk === "no age", fresh = walk === "not begun";
              if (!fresh) phone.store.set("ethos.onboarding", JSON.stringify({ done, answers: { ageBand: walk === "no age" ? null : "18_24" } }));
              if (scored) markScored();
              if (later) markLater();
              if (known) markAccount();
              let there = rows;
              const reads = async () => ({ fetchRepSpine: async () => { if (!there) throw new Error("no network"); return there; }, fetchOnboarding: async () => { if (!there) throw new Error("no network"); return age ? { age_band: "25_34" } : null; } });
              /** Where the page at `at` sends them, by its own rule. Every page not named here is the gate's. */
              const next = async (at: string): Promise<string | null> => {
                const [path, query] = at.split("?");
                if (path === "/signin" || path === "/signup") return null;
                if (path === FIRST_RUN) return walkedAlready({ young, done, account: who === "account", scored: readGuest({ signedIn: true }).scored }) ? "/" : null;
                if (path === NAME_PAGE) {
                  const on = there ? there.filter((r) => r.scorable !== false).length : null;
                  const why = nothingToSign(state, on);
                  if (why === "record") forgetScored();
                  return why ? new URLSearchParams(query).get("next") : null;
                }
                return introFirst(path, fresh) ? FIRST_RUN : gateNow(state, at, fresh, reads);
              };
              const seen = [start];
              for (let at: string | null = start; at !== null && seen.length < 12; ) {
                if (seen.length === lands) there = said;
                at = await next(at);
                if (at) seen.push(at);
              }
              walks++;
              if (seen.length > longest.length) longest = [`${JSON.stringify({ who, young, walk, scored, later, known, rows, age, lands })}:`, ...seen];
              if (seen.length >= 12) throw new Error(`round for ever: ${longest.join(" > ")}`);
            }
    expect(walks).toBeGreaterThan(10_000);
    /* and nobody is passed along: the longest walk there is has three pages after the first */
    expect(longest.length - 2, longest.join(" > ")).toBeLessThanOrEqual(3);
  }, 60_000);
});

describe("the gate, as a page opens", () => {
  let phone: ReturnType<typeof onPhone>;
  beforeEach(() => { phone = onPhone(); });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.useRealTimers(); });
  const walked = () => phone.store.set("ethos.onboarding", JSON.stringify({ done: true, answers: { ageBand: "18_24" } }));
  const never = async (): Promise<never> => { throw new Error("asked the network"); };
  const answers = (rows: { scorable?: boolean | null }[], age_band: string | null = null) => async () => ({ fetchRepSpine: async () => rows, fetchOnboarding: async () => (age_band === null ? null : { age_band }) });

  it("asks nothing for an account, nor once this phone has heard one scored", async () => {
    phone.signIn("u1");
    expect(await gateNow(account, "/rep", false, never)).toBeNull();
    expect(phone.store.has(ACCOUNT_KEY)).toBe(true);
    phone.store.delete(ACCOUNT_KEY);
    walked();
    markScored();
    expect(await gateNow(guest, "/rep", false, never)).toBe(`${NAME_PAGE}?next=%2Frep`);
  });
  it("lets the rows say a guest has spoken, and remembers", async () => {
    walked();
    expect(await gateNow(guest, "/rep", false, answers([{ scorable: false }]))).toBeNull();
    expect(phone.store.has(SCORED_KEY)).toBe(false);
    expect(await gateNow(guest, "/rep", false, answers([{ scorable: null }]))).toBe(`${NAME_PAGE}?next=%2Frep`);
    expect(phone.store.has(SCORED_KEY)).toBe(true);
  });
  it("stops waiting for an answer before they have got on with something, and keeps it for the next page", async () => {
    vi.useFakeTimers();
    walked();
    const slow = async () => ({ fetchRepSpine: () => new Promise<{ scorable: boolean }[]>((r) => setTimeout(() => r([{ scorable: true }]), 12_000)), fetchOnboarding: async () => null });
    const asked = gateNow(guest, "/rep", false, slow);
    await vi.advanceTimersByTimeAsync(ASK_MS);
    expect(await asked).toBeNull();
    await vi.advanceTimersByTimeAsync(12_000);
    expect(await gateNow(guest, "/rep", false, never)).toBe(`${NAME_PAGE}?next=%2Frep`);
  });
  it("on a phone that has heard Under 16, asks once whose account it is, and a parent with no signal is not shut out after", async () => {
    markUnderAge();
    phone.signIn("child");
    expect(await gateNow(account, "/", false, answers([]))).toBe(FIRST_RUN);
    expect(phone.store.has(GROWN_KEY)).toBe(false);
    phone.signIn("parent");
    expect(await gateNow(account, "/rep", false, never)).toBe(FIRST_RUN);
    expect(await gateNow(account, "/rep", false, answers([], "35_plus"))).toBeNull();
    expect(await gateNow(account, "/rep", false, never)).toBeNull();
    /* and it is that account's, and nobody else's */
    phone.signIn("child");
    expect(await gateNow(account, "/rep", false, never)).toBe(FIRST_RUN);
    /* one from before the questions, that has recordings, however its answers came back */
    expect(await gateNow(account, "/rep", false, async () => ({ fetchRepSpine: async () => [{ scorable: false }], fetchOnboarding: never }))).toBeNull();
  });
  it("and a read that failed lets them look, and never talk", async () => {
    markUnderAge();
    phone.signIn("parent");
    for (const half of [{ fetchRepSpine: never, fetchOnboarding: async () => null }, { fetchRepSpine: async () => [], fetchOnboarding: never }]) {
      expect(await gateNow(account, "/history", false, async () => half)).toBeNull();
      expect(await gateNow(account, "/rep", false, async () => half)).toBe(FIRST_RUN);
    }
    expect(phone.store.has(GROWN_KEY)).toBe(false);
  });
  it("after the support line lets them look, until Ethos is next opened", async () => {
    walked();
    markScored();
    expect(await gateNow(guest, "/", false, never)).toBe(`${NAME_PAGE}?next=%2F`);
    letRest();
    expect(await gateNow(guest, "/", false, never)).toBeNull();
    expect(await gateNow(guest, "/rep", false, never)).toBe(`${NAME_PAGE}?next=%2Frep`);
    /* nothing on the phone says so */
    expect([...phone.store.keys()].sort()).toEqual([SCORED_KEY, "ethos.onboarding"].sort());
  });
});

describe("what the phone remembers", () => {
  const store = new Map<string, string>();
  const disk = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  beforeEach(() => { store.clear(); vi.stubGlobal("localStorage", disk); vi.stubGlobal("window", { localStorage: disk }); });
  afterEach(() => vi.unstubAllGlobals());
  const answered = (over: object = {}) => writeOnboarding({ done: true, answers: { name: null, ageBand: "18_24", goal: "sharper", pains: [], level: "some", context: null, time: null }, ...over } as never);

  it("is ready once the walk is finished with an age on it, and not before", () => {
    expect(readGuest(none)).toEqual(STRANGER);
    answered();
    expect(readGuest(none)).toEqual(ready);
    answered({ done: false });
    expect(readGuest(none).ready).toBe(false);
    answered({ answers: { ageBand: null, pains: [] } });
    expect(readGuest(none).ready).toBe(false);
  });
  it("takes no age it does not know for one that is over 16", () => {
    for (const { id } of AGE_BANDS) expect(isOfAge(id)).toBe(true);
    for (const v of [AGE_FLOOR.id, null, undefined, "", "16", 18, "35"]) expect(isOfAge(v), String(v)).toBe(false);
    store.set("ethos.onboarding", JSON.stringify({ done: true, answers: { ageBand: AGE_FLOOR.id } }));
    expect(readGuest(none).ready).toBe(false);
  });
  it("Under 16 stops it for good, whatever is answered after", () => {
    answered();
    markUnderAge();
    expect(readGuest(guest).young).toBe(true);
    expect(needsAccount(guest, "/rep", false, readGuest(guest))).toBe(true);
  });
  it("keeps a score, a Later and an account, each once", () => {
    answered();
    markScored();
    markLater();
    expect(readGuest(guest)).toEqual({ ...ready, scored: true, later: true });
    markAccount();
    expect(readGuest(guest).known).toBe(true);
    const first = [SCORED_KEY, LATER_KEY, ACCOUNT_KEY].map((k) => store.get(k));
    markScored(); markLater(); markAccount();
    expect([SCORED_KEY, LATER_KEY, ACCOUNT_KEY].map((k) => store.get(k))).toEqual(first);
  });
  it("somebody who signed out is not taken for a stranger: their record is behind the way in", () => {
    /* a phone from before the mark was kept: its answers reached an account */
    answered({ synced: true, syncedTo: ["u1"] });
    expect(readGuest(none).known).toBe(true);
    expect(gateTo(none, "/", false, readGuest(none))).toBe("/signin?next=%2F");
    /* the same answers under a guest's session are only a guest's */
    expect(readGuest(guest).known).toBe(false);
  });
  it("lets nobody through where nothing can be read", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("no"); } });
    vi.stubGlobal("window", { localStorage: { getItem: () => { throw new Error("no"); } } });
    expect(readGuest(none)).toEqual(STRANGER);
    expect(needsAccount(none, "/rep", false, readGuest(none))).toBe(true);
  });
});

describe("an account before the app (#410): what has not changed", () => {
  it("sends somebody nothing is known of to sign up from anywhere in the app", () => {
    for (const path of ["/", "/rep?lesson=f1", "/lessons", "/you", "/settings", "/log"]) {
      expect(needsAccount(guest, path, false)).toBe(true);
    }
  });

  it("sends a device with no session too, once it has been through the introduction", () => {
    expect(needsAccount(none, "/", false)).toBe(true);
    expect(needsAccount(none, "/", true)).toBe(false);
  });

  it("lets an account through", () => {
    expect(needsAccount(account, "/rep?lesson=f1", false)).toBe(false);
  });

  it("lets a guest through whose email link is on its way", () => {
    expect(needsAccount({ ...guest, pendingEmail: true }, "/rep", false)).toBe(false);
  });

  it("keeps the introduction, sign-up, the tester door and the reading pages open", () => {
    for (const path of ["/welcome", "/signup?next=%2F", "/signin", "/auth/callback", "/auth/reset?first=1", "/tester", "/tester?from=welcome", "/about", "/privacy", "/terms"]) {
      expect(openWithoutAccount(path)).toBe(true);
      expect(needsAccount(guest, path, false)).toBe(false);
    }
  });

  it("does not open a path that only starts with the same letters", () => {
    expect(openWithoutAccount("/testers-secret")).toBe(false);
    expect(openWithoutAccount("/signupx")).toBe(false);
  });
});

describe("the gate never signs out an account it cannot reach", () => {
  const user = { id: "u1", is_anonymous: false };

  it("says nothing when getSession could not refresh a lapsed token", () => {
    // auth-js answers offline (or with the auth server down) with no
    // session AND an error, while the session is still stored.
    expect(accountState({ data: { session: null }, error: new Error("Failed to fetch") })).toBeNull();
  });

  it("reads a stored session, and no session, as before", () => {
    expect(accountState({ data: { session: { user } }, error: null })).toEqual(account);
    expect(accountState({ data: { session: { user: { ...user, is_anonymous: true } } }, error: null })).toEqual(guest);
    expect(
      accountState({ data: { session: { user: { ...user, is_anonymous: true, new_email: "a@b.co" } } }, error: null })
    ).toEqual({ ...guest, pendingEmail: true });
    expect(accountState({ data: { session: null }, error: null })).toEqual(none);
  });
});

describe("a fresh device opened on any screen", () => {
  it("goes through the introduction first, not only from Today", () => {
    for (const path of ["/", "/rep", "/lessons", "/history", "/words"]) {
      expect(introFirst(path, true)).toBe(true);
    }
  });

  it("stays on the screens open without an account, and once it is not fresh", () => {
    for (const path of ["/welcome", "/tester", "/signin", "/about", "/privacy"]) {
      expect(introFirst(path, true)).toBe(false);
    }
    expect(introFirst("/rep", false)).toBe(false);
  });
});

describe("a signing-in page's way back", () => {
  const scored: Guest = { ...ready, scored: true };
  const later: Guest = { ...scored, later: true };
  const back = (over: Partial<Parameters<typeof wayBack>[0]>) => wayBack({ state: guest, under: null, next: null, here: "/signup", fresh: false, guest: scored, ...over });

  it("is the page under it, where they may stay on it", () => {
    expect(back({ under: NAME_PAGE })).toBeNull();
    expect(back({ under: "/about" })).toBeNull();
    expect(back({ under: "/history", guest: later })).toBeNull();
    expect(back({ under: "/history", state: account })).toBeNull();
    expect(back({ under: "/", state: { ...guest, pendingEmail: true } })).toBeNull();
    expect(back({ under: "/welcome", state: none, here: "/signin", fresh: true, guest: STRANGER })).toBeNull();
  });

  it("is where the gate would have them, where they may not, or the phone cannot say what is under it", () => {
    /* the results, which are closed behind somebody with one recording, and an older iPhone, which knows no page under this one */
    for (const under of ["/rep", null]) {
      expect(back({ under, next: "/rep/real" })).toBe(`${NAME_PAGE}?next=%2Frep%2Freal`);
      expect(back({ under, next: "/" })).toBe(`${NAME_PAGE}?next=%2F`);
      expect(back({ under, next: "/", guest: later })).toBe("/");
      /* and a stranger who pressed Sign in by mistake is back at the first run */
      expect(back({ under: null, state: none, here: "/signin", fresh: true, guest: STRANGER })).toBe(FIRST_RUN);
      expect(back({ under: null, state: none, here: "/signin", guest: STRANGER })).toBe(FIRST_RUN);
    }
    /* a state nobody could read sends nobody anywhere */
    expect(back({ under: "/history", state: null, guest: STRANGER })).toBeNull();
    expect(back({ state: null, next: "/you", guest: STRANGER })).toBe("/you");
  });

  it("goes somewhere for everybody, and never to a page that sends them back to this one", () => {
    const people: Guest[] = [];
    for (let bits = 0; bits < 32; bits++) people.push({ young: !!(bits & 1), ready: !!(bits & 2), scored: !!(bits & 4), later: !!(bits & 8), known: !!(bits & 16) });
    for (const state of [none, guest, account, { ...guest, pendingEmail: true }])
      for (const here of ["/signin", "/signup"])
        for (const fresh of [false, true])
          for (const under of [null, "/", "/rep", "/settings/account", NAME_PAGE, "/signin", "/signup"])
            for (const next of [null, "/", "/rep", "/you", "/rep/real"])
              for (const g of people) {
                if (under === here) continue;
                const to = wayBack({ state, under, next, here, fresh, guest: g });
                const at = to ?? under!;
                const said = JSON.stringify({ state, here, fresh, under, next, g, to });
                expect(at.split("?")[0], said).not.toBe(here);
                const then = gateTo(state, at, fresh, g);
                expect(then?.split("?")[0] ?? null, said).not.toBe(here);
              }
  });
});

describe("a guest whose email account timed out at the server", () => {
  const now = 1_793_878_000_000;
  const flag = JSON.stringify({ user: "g1", at: now - 60_000 });
  const guestUser = { id: "g1", is_anonymous: true };

  it("is let through like a guest whose link is on its way", () => {
    expect(accountState({ data: { session: { user: guestUser } }, error: null }, flag, now)).toEqual({
      ...guest,
      pendingEmail: true,
    });
  });

  it("only for that guest, and only while the link lives", () => {
    expect(emailAskedFor(flag, "g1", now)).toBe(true);
    expect(emailAskedFor(flag, "someone-else", now)).toBe(false);
    expect(emailAskedFor(flag, "g1", now - 60_000 + EMAIL_ASKED_MS)).toBe(false);
    expect(emailAskedFor("not json", "g1", now)).toBe(false);
    expect(emailAskedFor(null, "g1", now)).toBe(false);
    expect(accountState({ data: { session: null }, error: null }, flag, now)).toEqual(none);
  });
});

describe("signing out", () => {
  it("lands where a signed-out device is not sent to sign up", () => {
    expect(SIGNED_OUT_HOME).toBe("/signin");
    expect(needsAccount(none, SIGNED_OUT_HOME, false)).toBe(false);
    expect(needsAccount(none, "/", false)).toBe(true);
  });
});
