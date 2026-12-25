import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ANSWER_SECONDS,
  FALLBACK_QUESTIONS,
  HOSTILE_FREE_ROUNDS,
  HOSTILE_PROMPTS,
  HOSTILE_ROUNDS,
  HOSTILE_TAKE_ID,
  TAKE_SECONDS,
  claimOfTheDay,
  hostileAllowance,
  hostileCapLine,
  withinWait,
  hostileRecord,
  hostileRecordOf,
  isRepId,
  promptById,
  validateHostileVerdict,
  type HostileVerdict,
} from "./hostile";

describe("hostile prompts", () => {
  it("has enough claims that a re-roll always lands somewhere new", () => {
    expect(HOSTILE_PROMPTS.length).toBeGreaterThanOrEqual(10);
  });

  it("ids are unique", () => {
    const ids = HOSTILE_PROMPTS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("claims stay speakable: short, no em dash, no question mark", () => {
    for (const p of HOSTILE_PROMPTS) {
      expect(p.claim.length).toBeLessThanOrEqual(60);
      expect(p.claim).not.toContain("—");
      // A claim is a position to defend, not a question to answer.
      expect(p.claim).not.toContain("?");
    }
  });

  it("resolves by id and refuses the unknown", () => {
    expect(promptById(HOSTILE_PROMPTS[0].id)?.claim).toBe(
      HOSTILE_PROMPTS[0].claim
    );
    expect(promptById("nope")).toBeUndefined();
  });
});

describe("the shape of the boss", () => {
  it("two questions, a one-minute take, 45-second answers", () => {
    expect(HOSTILE_ROUNDS).toBe(2);
    expect(TAKE_SECONDS).toBe(60);
    expect(ANSWER_SECONDS).toBe(45);
  });

  it("fallback questions are real questions and quote nothing", () => {
    for (const q of FALLBACK_QUESTIONS) {
      expect(q.trimEnd().endsWith("?")).toBe(true);
      expect(q).not.toContain("—");
    }
  });
});

describe("validateHostileVerdict — the no-horoscope contract", () => {
  const session = [
    "I think remote work makes teams worse because juniors learn by osmosis",
    "okay the osmosis point is my strongest one and I will defend it",
  ];

  function verdict(cited: string): HostileVerdict {
    const dim = {
      score: 70,
      citedMoment: cited,
      improve: "Name one number next time.",
    };
    return {
      held: dim,
      answered: dim,
      composed: dim,
      coachLine: "The claim held. The second answer drifted.",
    };
  }

  it("passes when every dimension quotes the session verbatim", () => {
    expect(
      validateHostileVerdict(
        verdict('"juniors learn by osmosis" held both rounds'),
        session
      )
    ).toEqual([]);
  });

  it("rejects a cited moment with no verbatim quote", () => {
    const problems = validateHostileVerdict(
      verdict('"a phrase nobody said" was the turning point'),
      session
    );
    expect(problems).toHaveLength(3);
    expect(problems[0]).toContain("held");
  });

  it("rejects a cited moment with no quote marks at all", () => {
    const problems = validateHostileVerdict(
      verdict("the osmosis point held both rounds"),
      session
    );
    expect(problems).toHaveLength(3);
  });

  it("rejects an em dash in the copy", () => {
    const v = verdict('"juniors learn by osmosis" held');
    v.coachLine = "The claim held — mostly.";
    expect(validateHostileVerdict(v, session)).toContain(
      "copy contains an em dash"
    );
  });
});

/*
 * The verdict is stored on the take it judged (the games plan, item 15),
 * in `reps.round` beside the measured game rounds, so it has to tell
 * itself apart from them and read back only as itself.
 */
describe("the stored verdict", () => {
  const verdict: HostileVerdict = {
    held: { score: 68, citedMoment: 'You said "teams lose the hallway".', improve: "Name one team." },
    answered: { score: 54, citedMoment: 'You said "it feels slower".', improve: "Answer first." },
    composed: { score: 72, citedMoment: 'You paused before "fair, but".', improve: "Keep that pause." },
    coachLine: "You held the claim.",
  };

  it("is marked as Hostile's, with the claim and the questions asked", () => {
    const rec = hostileRecord("remote-work", verdict, [
      { question: "Which team?", quoted: "teams lose the hallway" },
      { question: "Slower how?" },
      { question: "A third never asked" },
    ]);
    expect(rec).toEqual({
      v: 1,
      game: "hostile",
      claimId: "remote-work",
      verdict,
      questions: [
        { question: "Which team?", quoted: "teams lose the hallway" },
        { question: "Slower how?", quoted: "" },
      ],
    });
    expect(hostileRecordOf(JSON.parse(JSON.stringify(rec)))).toEqual(rec);
  });

  it("keeps only the verdict's own fields", () => {
    const rec = hostileRecord("zoos", { ...verdict, overall: 99 } as HostileVerdict, []);
    expect(Object.keys(rec.verdict).sort()).toEqual(["answered", "coachLine", "composed", "held"]);
  });

  it("reads a game round, nothing, or junk as not Hostile's", () => {
    expect(hostileRecordOf(null)).toBeNull();
    expect(hostileRecordOf({ v: 1, game: "qa", level: 2 })).toBeNull();
    expect(hostileRecordOf({ v: 1, game: "hostile", claimId: "x", verdict: { held: 1 }, questions: [] })).toBeNull();
  });

  it("takes a recording id only in a plain shape", () => {
    expect(isRepId("7d1e2f30-4a5b-4c6d-8e9f-0a1b2c3d4e5f")).toBe(true);
    expect(isRepId("")).toBe(false);
    expect(isRepId("x,eq.1")).toBe(false);
    expect(isRepId(42)).toBe(false);
    expect(isRepId("a".repeat(65))).toBe(false);
  });
});

/*
 * Free for everyone, three rounds in any 24 hours (#478). The phone says
 * the allowance before the take from the takes it already read, counted
 * as the limiter counts them; the server holds the real count.
 */
describe("the free plan's allowance, said before the take", () => {
  const NOW = new Date("2026-11-17T09:00:00.000Z");
  const take = (hoursAgo: number, lesson: string | null = HOSTILE_TAKE_ID) => ({
    lesson_id: lesson,
    created_at: new Date(NOW.getTime() - hoursAgo * 3_600_000).toISOString(),
  });

  it("is three a day, and a take in the last 24 hours spends one", () => {
    expect(HOSTILE_FREE_ROUNDS).toBe(3);
    expect(hostileAllowance([], NOW)).toEqual({ left: 3, nextAt: null });
    expect(hostileAllowance([take(1)], NOW)).toEqual({ left: 2, nextAt: null });
    expect(hostileAllowance([take(1), take(23.9)], NOW).left).toBe(1);
  });

  it("counts only Hostile's takes, and only the last 24 hours", () => {
    expect(hostileAllowance([take(1, "h4"), take(2, "boss:dunning-kruger"), take(3, null)], NOW).left).toBe(3);
    expect(hostileAllowance([take(24.1), take(30), take(100)], NOW).left).toBe(3);
  });

  it("at the cap, opens the next round when the take that filled it turns 24 hours old", () => {
    const at = hostileAllowance([take(2), take(9), take(5)], NOW);
    expect(at.left).toBe(0);
    expect(at.nextAt?.toISOString()).toBe(new Date(NOW.getTime() + 15 * 3_600_000).toISOString());
    // Past the cap (a take let through on a stale count), the next waits for two to age out.
    const over = hostileAllowance([take(1), take(2), take(3), take(4)], NOW);
    expect(over.left).toBe(0);
    expect(over.nextAt?.toISOString()).toBe(new Date(NOW.getTime() + 21 * 3_600_000).toISOString());
  });

  /* The review: "about N hours" and "today" over a rolling 24 hours went with the allowance meter (lib/allowance-copy.ts roundsUsed). */
  it("says the server's cap in plain words, naming no day and no about", () => {
    expect(hostileCapLine(15 * 3600)).toBe("All 3 free rounds are used. The next one opens within 15 hours.");
    expect(hostileCapLine(14.2 * 3600)).toBe("All 3 free rounds are used. The next one opens within 15 hours.");
    expect(withinWait(3600)).toBe("an hour");
    expect(withinWait(40 * 60)).toBe("40 minutes");
    expect(withinWait(20)).toBe("a minute");
    expect(hostileCapLine(5 * 3600)).not.toMatch(/today|about/);
  });

  it("retires the lines that counted rounds left and said about", () => {
    const src = readFileSync("lib/hostile.ts", "utf8");
    expect(src).not.toMatch(/export function (aboutWait|hostileLeftLine|hostileNextLine)\b/);
    expect(src).not.toMatch(/free today/);
  });
});

describe("the claim of the day (#478)", () => {
  it("is one claim per day, the same all day, and walks every claim before one comes round", () => {
    expect(claimOfTheDay("2026-11-17")).toBe(claimOfTheDay("2026-11-17"));
    const days = Array.from({ length: HOSTILE_PROMPTS.length }, (_, i) => {
      const d = new Date(Date.UTC(2026, 10, 17 + i));
      return claimOfTheDay(d.toISOString().slice(0, 10)).id;
    });
    expect(new Set(days).size).toBe(HOSTILE_PROMPTS.length);
    expect(claimOfTheDay("2026-11-18").id).not.toBe(claimOfTheDay("2026-11-17").id);
  });

  it("is always a real claim, whatever the key", () => {
    for (const key of ["", "nonsense", "1970-01-01", "2099-12-31"]) {
      expect(HOSTILE_PROMPTS).toContain(claimOfTheDay(key));
    }
  });
});

/*
 * Free on every plan since #478, so its first screen names no tier (#494), and nothing on it
 * counts the rounds: its key in Games is up while there is one and says when the next is. What the page
 * does with a failure is lib/hostile-view.test.ts and scripts/check-hostile-failures.mjs.
 */
describe("Hostile's own page", () => {
  const page = readFileSync("app/hostile/page.tsx", "utf8");
  const floor = readFileSync("components/hostile/Floor.tsx", "utf8");
  const shut = readFileSync("components/hostile/NoRound.tsx", "utf8");

  it("draws no Premium mark and no count of rounds", () => {
    for (const f of [page, floor]) expect(f).not.toMatch(/PremiumMark|rounds? left|free today|hostileCapLine/);
  });

  /* Unknown is never none: a plan or a Log that could not be read shuts nothing, and the server decides. */
  it("says that there are none left only when it has read that", () => {
    expect(page).toMatch(/const counted = premium === false;/);
    expect(page).toMatch(/const allowance = rows === null \? null :/);
    expect(page).toMatch(/const spent = premium !== true && \(turnedDown \|\| \(premium === false && allowance\?\.left === 0\)\);/);
  });

  /* It keeps its place for the whole of a round, so it is down for as long as he reads what they said, and up from his first word. There is no other time it is on the page and cannot be pressed. */
  it("has a microphone that is down while he reads and at no other time: with no rounds or no signal it is another page", () => {
    expect(floor.match(/"off"/g)).toHaveLength(1);
    expect(floor).toContain('state={at === "thinks" ? "off" : p.mic.state}');
    expect(page).toMatch(/const shut = !\(phase === "floor" \|\| refused\) \|\| turn > 0 \|\| hot \? null : spent \? "spent" : !online && prompt \? "offline" : null;/);
    expect(shut).not.toMatch(/RecordKey/);
  });

  it("sells nothing where nothing is for sale", () => {
    expect(shut).toMatch(/const onSale = useOnSale\(\);/);
    expect(shut).toMatch(/says=\{onSale \? <Under><Door costs aria-haspopup="dialog" onClick=\{onPremium\}>More rounds with Premium<\/Door><\/Under> : null\}/);
  });

  it("is recorded and kept as every recording is, and draws no second key, sheet or page for it", () => {
    expect(floor).toMatch(/import \{ RecordKey, UnderKey \} from "@\/components\/rep\/Minute";/);
    expect(page).toMatch(/import \{ Kept \} from "@\/components\/rep\/Kept";/);
    expect(page).toMatch(/import \{ LeaveSheet \} from "@\/components\/rep\/LeaveSheet";/);
    expect(page).toMatch(/import \{ MicBlocked, useMicBlock \} from "@\/components\/PermissionHelp";/);
  });

  /* A second way out under the key did what the cross does, and from the first answer on that costs the round. */
  it("has one way out, at the top left, on every page of it", () => {
    for (const f of [page, floor, shut]) expect(f).not.toMatch(/Not now/);
    expect(floor.match(/<UnderKey name=/g)).toHaveLength(1);
    expect(floor).toMatch(/<UnderKey name="over" onClick=\{p\.mic\.onOver\}>Start over<\/UnderKey>/);
    for (const f of [floor, shut]) expect(f).toMatch(/<FlowBar onClose=\{/);
    /* once it is judged there is nothing left to leave: it is a result like any other, with no cross on it, and the way out is the quiet words under the way on */
    expect(readFileSync("components/hostile/Verdict.tsx", "utf8")).not.toMatch(/FlowBar/);
    expect(page).toMatch(/<Key tone="quiet"[^>]*onClick=\{done\}>Done<\/Key>/);
  });

  /* 74, 61 and 68 on one page, and then the same three in a list with the only useful sentence, which somebody nearly never got to. */
  it("says how it went on one page: the number, what to do next time, and the three rows", () => {
    const verdict = readFileSync("components/hostile/Verdict.tsx", "utf8");
    const order = ['className="hq-number"', 'className="hq-best"', 'className="hq-advice"', "<Rows ", "<Opening ", "<AiReport "].map((x) => verdict.indexOf(x));
    expect(order.every((x) => x > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(existsSync("components/hostile/Notes.tsx")).toBe(false);
  });

  it("never prints an error's own words, and a verdict that did not come is asked for again, never the round", () => {
    expect(page).not.toMatch(/e\.message|\.error\}/);
    const tap = page.slice(page.indexOf("function again("), page.indexOf("const retry = useRef(again)"));
    expect(tap).toMatch(/if \(failed\?\.at === "verdict"\) void judge\(\);/);
    expect(tap).toMatch(/else if \(held\) void submit\(held\);/);
  });

  /* What a round costs is claimed by the opening alone (app/api/hostile), so an opening is never banked twice for one that was sent again. */
  it("banks the opening once, under one key however many times it is sent", () => {
    expect(page.match(/hostileKey\(\)/g)).toHaveLength(1);
    expect(page).toMatch(/if \(at === 0\) \{[\s\S]{0,200}key: hostileKey\(\)[\s\S]{0,200}b\.id = sendOpening\(b\);/);
    expect(page).toMatch(/bank\.current\.id = sendOpening\(bank\.current\);/);
    expect(page).toMatch(/form\.append\("clientId", b\.key\);/);
  });
});
