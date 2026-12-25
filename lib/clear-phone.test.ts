import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearPhone, clearTakes } from "./clear-phone";
import { emptyDevice } from "./device-empty";
import { beginGoing, going, resetGoing } from "./going";
import { heldFor, hold, held, resetHeld } from "./held";
import { holdJudged, lastJudged, type Judged } from "./hostile-held";
import { dropKept, keepTake, keptTakes, keptToday, pastMidnight, type KeptTake } from "./kept-take";
import { forgetLast, holdLast, lastInLog } from "./log-last";
import { outboxAll, outboxPut, type OutboxRep } from "./rep-outbox";
import { fakeIndexedDb, fakeStorage } from "./test-stubs/indexed-db";
import { ON_PHONE, isAt, type OnPhone, type WayOut } from "./what-is-kept";

/**
 * Each way out, on a phone two people use, with every single thing the table names on it
 * (lib/what-is-kept.ts), both databases included: a recording left part way outlived the
 * account it was made on, because it was in one that nobody's list had in it.
 */

vi.mock("./supabase-browser", () => ({ supabaseBrowser: () => null, currentSession: async () => null, sessionToken: async () => null, ensureSession: async () => null }));

const SESSION = "sb-project-auth-token";
const [ME, OTHER] = ["me", "somebody-else"];
const TODAY = "2026-12-23";
const LINE = { text: "I told my doctor ‖ I had stopped", at: 12 };
const cue = { uid: ME, state: { v: 1, cue: { kind: "filler", word: "um", from: 4, last: 4, givenOn: "2026-12-22", answeredOn: null, tries: 0, line: LINE }, aside: [], at: "2026-12-22T09:00:00.000Z" } };
/** What each of them looks like; a flag is only that it is there. */
const looks: Record<string, string> = {
  "ethos.cue": JSON.stringify(cue),
  "ethos.held": JSON.stringify({ v: 2, owner: ME, items: {} }),
  "ethos.tester": "1",
  "ethos.going": JSON.stringify([{ id: "r-mine", sent: "k-1", of: ME, at: 1, offered: false }, { id: "r-theirs", sent: null, of: OTHER, at: 1, offered: false }]),
};
const nameOf = (k: OnPhone) => k.at.replace(/\*$/, k.at.startsWith("sb-") ? "project-auth-token" : ".x");
const rep = (id: string, owner: string | null | undefined, createdAt = 1): OutboxRep => ({ id, createdAt, audio: new Blob(["voice"]), filename: "rep.webm", fields: {}, owner });
const left = (id: string, owner: string | null, keptOn = TODAY, createdAt = 1): KeptTake => ({ id, href: "/rep", name: "Today’s practice", seconds: 34, keptOn, rep: rep(id, owner, createdAt) });

let phone: Storage, tab: Storage, dbs: ReturnType<typeof fakeIndexedDb>;
beforeEach(async () => {
  resetHeld();
  resetGoing();
  const fill = (where: OnPhone["where"]) => Object.fromEntries(ON_PHONE.filter((k) => k.where === where).map((k) => [nameOf(k), looks[k.at] ?? "1"]));
  phone = fakeStorage({ ...fill("phone"), "ethos.from-an-older-version": "1", "somebody-elses-app": "1" });
  tab = fakeStorage(fill("tab"));
  dbs = fakeIndexedDb();
  vi.stubGlobal("localStorage", phone);
  vi.stubGlobal("sessionStorage", tab);
  vi.stubGlobal("indexedDB", dbs);
  await outboxPut(rep("k-1", ME));
  await outboxPut(rep("k-2", OTHER));
  await outboxPut(rep("k-3", null));
  await keepTake(left("part-mine", ME));
  await keepTake(left("part-theirs", OTHER));
  heldFor(ME);
  hold("spine", [{ id: "r1" }]);
});
afterEach(() => vi.unstubAllGlobals());

const waiting = async () => (await outboxAll()).map((r) => r.id).sort();
const parts = async () => (await keptTakes()).map((t) => t.id).sort();
const on = (k: OnPhone) => (k.where === "tab" ? tab : phone).getItem(nameOf(k)) !== null;
/** What this way out took off the phone and the tab, by name. */
const took = () => ON_PHONE.filter((k) => k.where !== "database" && !on(k)).map((k) => k.at).sort();
const says = (way: WayOut) => ON_PHONE.filter((k) => k.where !== "database" && k.goes?.[way as "signOut"] === "all").map((k) => k.at).sort();

describe("signing out", () => {
  it("takes what the table says, and leaves the phone's own things and what is for the next sign-in", async () => {
    clearPhone("signOut");
    expect(took()).toEqual(says("signOut"));
    expect(held("spine")).toBeUndefined();
    for (const k of ["ethos.prefs", "ethos.onboarding", "ethos.account", "ethos.under16", "ethos.spoke", SESSION]) expect(phone.getItem(k), k).not.toBeNull();
    /* the ones with somebody's words in them go, but for what waits for them and is shown to nobody else */
    for (const k of ON_PHONE) if (k.words) expect(k.parked || k.goes?.signOut === "all", k.at).toBe(true);
  });

  it("what waits for its own account waits, and nobody else is offered it", async () => {
    clearPhone("signOut");
    expect(await waiting()).toEqual(["k-1", "k-2", "k-3"]);
    expect(await parts()).toEqual(["part-mine", "part-theirs"]);
    const all = await keptTakes();
    expect(keptToday(all, TODAY, ME)?.id).toBe("part-mine");
    expect(keptToday(all, TODAY, OTHER)?.id).toBe("part-theirs");
    expect(keptToday(all, TODAY, "a-third")).toBeNull();
    expect(keptToday(all, TODAY, null)).toBeNull();
    expect(going().map((g) => g.id)).toEqual(["r-mine", "r-theirs"]);
  });
});

describe("the phone emptied", () => {
  it("after Delete my account there is nothing of Ethos's on it, voices first", () => {
    emptyDevice();
    expect(Object.keys(phone).sort()).toEqual([SESSION, "somebody-elses-app"]);
    expect(Object.keys(tab)).toEqual([]);
    expect(dbs.names()).toEqual([]);
  });

  it("for a guest login over an account that stays, only what is parked for that account is left", async () => {
    emptyDevice({ keepParked: true });
    /* what a guest left is for the account it names, and that account stays too */
    expect(Object.keys(phone).sort()).toEqual(["ethos.bring", "ethos.going", SESSION, "somebody-elses-app"].sort());
    expect(await waiting()).toEqual(["k-1", "k-2", "k-3"]);
    expect(await parts()).toEqual(["part-mine", "part-theirs"]);
  });
});

describe("deleting recordings", () => {
  it("all of them takes what was made from them, both databases included, and nobody else's", async () => {
    clearPhone("recordings");
    await clearTakes({ of: ME });
    expect(took()).toEqual(says("recordings"));
    expect(await waiting()).toEqual(["k-2"]);
    expect(await parts()).toEqual(["part-theirs"]);
    /* there is no last time to speak of */
    expect(JSON.parse(phone.getItem("ethos.cue")!).state.cue).toBeNull();
  });

  it("one of them takes its sentence, the words looked up and its copy, and keeps what was earned", async () => {
    clearPhone("recording");
    await clearTakes({ sent: "k-1" });
    expect(took()).toEqual(says("recording"));
    expect(phone.getItem("ethos.count")).not.toBeNull();
    expect(await waiting()).toEqual(["k-2", "k-3"]);
    expect(await parts()).toEqual(["part-mine", "part-theirs"]);
    const { cue: after, at } = JSON.parse(phone.getItem("ethos.cue")!).state;
    expect(after).toMatchObject({ kind: "filler", last: 4, line: null });
    /* a moment later than what it replaces: newer than any other copy of it, and no newer than a recording made since */
    expect(at).toBe("2026-12-22T09:00:00.001Z");
  });

  it("before the server has answered, only what was said goes: an open with no network still has its numbers", () => {
    clearPhone("recording", true);
    expect(phone.getItem("ethos.cue")).not.toContain("doctor");
    expect(phone.getItem("ethos.words.x")).toBeNull();
    expect(phone.getItem("ethos.held")).not.toBeNull();
    expect(held("spine")).toEqual([{ id: "r1" }]);
  });

  it("a cue about a word they repeated goes whole: the word is theirs", () => {
    phone.setItem("ethos.cue", JSON.stringify({ ...cue, state: { ...cue.state, cue: { ...cue.state.cue, kind: "repeat", word: "chemotherapy", line: null } } }));
    clearPhone("recording", true);
    expect(phone.getItem("ethos.cue")).not.toContain("chemotherapy");
    expect(JSON.parse(phone.getItem("ethos.cue")!)).toMatchObject({ uid: ME, state: { cue: null } });
  });
});

describe("a recording left part way", () => {
  it("is one a day for each of them, the newer in place of the older", async () => {
    await keepTake(left("part-mine-2", ME, TODAY, 2));
    expect(await parts()).toEqual(["part-mine-2", "part-theirs"]);
  });
  it("is over at its midnight, whoever's it is, and going lets nobody else's go", async () => {
    const all = await keptTakes();
    expect(pastMidnight(all, TODAY)).toEqual([]);
    expect(pastMidnight(all, "2026-12-24").map((t) => t.id).sort()).toEqual(["part-mine", "part-theirs"]);
    await dropKept("part-mine");
    expect(await parts()).toEqual(["part-theirs"]);
  });
});

it("every row is reached by its own name, and no two rows are the same thing", () => {
  for (const k of ON_PHONE) expect(ON_PHONE.filter((o) => o.where === k.where && isAt(o, nameOf(k))).length, k.at).toBeGreaterThanOrEqual(1);
  expect(new Set(ON_PHONE.map((k) => k.at)).size).toBe(ON_PHONE.length);
  beginGoing("r9");
  expect(going().at(-1)).toMatchObject({ id: "r9", offered: true });
});

describe("what a page was still holding", () => {
  const round = { who: ME, round: { said: [{ url: "blob:theirs" }], asked: [], numbers: [] } } as unknown as Judged;
  it("a judged round of Hostile Q&A goes with any recording that is deleted: his quotes, and the sound of them", () => {
    const let_go = vi.fn();
    vi.stubGlobal("URL", Object.assign(URL, { revokeObjectURL: let_go }));
    for (const way of ["recording", "recordings", "signOut", "account"] as const) {
      holdJudged(round);
      expect(lastJudged(ME)).not.toBeNull();
      clearPhone(way);
      expect(lastJudged(ME), way).toBeNull();
    }
    expect(let_go).toHaveBeenCalledTimes(4);
  });
  it("the number that stood in the Log last goes with all of them, and stays when one goes", () => {
    holdLast({ id: "r-9", number: "662", caption: { is: "your last score, out of 1000", news: null } });
    clearPhone("recording");
    expect(lastInLog()?.number).toBe("662");
    clearPhone("recordings");
    expect(lastInLog()).toBeNull();
    forgetLast();
  });
});
