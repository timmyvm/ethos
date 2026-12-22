import { readFileSync } from "node:fs";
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
  hostileFailure,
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
 * #494, the morning tour (docs/look/tour/10-hostile-claim-390-light.png):
 * the claim card said "3 free today" beside a PREMIUM chip, on a mode
 * that is free for every plan since #478, and a line under the title
 * explained the mode a second time.
 */
describe("Hostile's lobby says the mode once and names no tier", () => {
  const page = readFileSync("app/hostile/page.tsx", "utf8");
  const lobby = page.slice(page.indexOf('phase === "intro" && ('), page.indexOf('phase === "recording" && ('));

  it("draws no Premium mark on the lobby", () => {
    expect(lobby).not.toContain("PremiumMark");
    expect(page).not.toMatch(/import \{ PremiumMark \}/);
  });

  it("keeps the title and the card's one rule, and drops the line between them", () => {
    expect(lobby).toContain("{HOSTILE_LINE}");
    expect(lobby).toContain("Argue either side.");
    expect(page).not.toContain("Argue the claim, then answer Demos on what you said.");
  });

  it("counts the free plan's rounds on the allowance meter, as the recorder counts its scores", () => {
    expect(lobby).toContain("<AllowanceMeter");
    expect(lobby).toContain("roundsUsed(");
    expect(lobby).not.toMatch(/free today|hostileLeftLine|hostileCapLine/);
  });

  /* #494 review: with the subtitle gone, Demos at his old 264 cap left
     114pt of bare ground under the title at 390x844 (principle 7). The
     room is his, up to the question's own cap. */
  it("gives the room the subtitle left to Demos, up to the question's cap", () => {
    /* #565: his widest is the question screen's (#564), 110% of the
       column, his least 76 only under 600 tall (the room's 64). */
    expect(lobby).toContain("w-[clamp(76px,calc(100cqh+12px),110cqw)]");
    expect(lobby).toContain("[@media(max-height:600px)]:min-h-[64px]");
    expect(lobby).not.toContain("264px)]");
    expect(lobby).not.toContain("min(330px,100cqw)");
  });

  it("sends what Demos cannot take over the title, not between it and him", () => {
    expect(lobby.indexOf('className="flex-[1_1_0%]"')).toBeGreaterThan(-1);
    expect(lobby.indexOf('className="flex-[1_1_0%]"')).toBeLessThan(lobby.indexOf("{HOSTILE_LINE}"));
    expect(lobby).toContain("flex-[1000_1_0%] max-h-[calc((min(100vw,430px)-40px)*1.06)]");
  });
});

/*
 * The failures (the premium-states plan, P4; the B07 and L1-16
 * findings): a take or an answer that didn't send, and a verdict that
 * didn't come back. What happened, what is safe (the recording, still on
 * the screen), one action, and a person to email; never the network's
 * own words ("Failed to fetch").
 */
describe("Hostile Q&A's failures", () => {
  const page = readFileSync("app/hostile/page.tsx", "utf8");
  const sendOff = hostileFailure({ at: "send", answer: false, offline: true });
  const sendOn = hostileFailure({ at: "send", answer: false, offline: false });
  const answerOff = hostileFailure({ at: "send", answer: true, offline: true });
  const answerOn = hostileFailure({ at: "send", answer: true, offline: false });
  const verdictOn = hostileFailure({ at: "verdict", answer: true, offline: false });
  const verdictOff = hostileFailure({ at: "verdict", answer: true, offline: true });
  const all = [sendOff, sendOn, answerOff, answerOn, verdictOn, verdictOff];

  it("a take that didn't send: Not sent, the take still here, Send it again, a new take, and a person to email once online", () => {
    expect(sendOff).toEqual({
      title: "Not sent",
      body: "You're offline. Your take is still on this screen, so send it again once you're back.",
      held: "Your take",
      tap: "Send it again",
      waiting: "Waiting for a connection",
      again: "Record a new take",
      help: null,
    });
    expect(sendOn).toEqual({
      title: "Not sent",
      body: "The server didn't answer. Send it again, or record a new take.",
      held: "Your take",
      tap: "Send it again",
      waiting: null,
      again: "Record a new take",
      help: "Hostile Q&A, not sent",
    });
  });

  it("an answer that didn't send says answer where the take said take", () => {
    expect(answerOff.body).toBe("You're offline. Your answer is still on this screen, so send it again once you're back.");
    expect(answerOn.body).toBe("The server didn't answer. Send it again, or record a new answer.");
    expect(answerOn.held).toBe("Your answer");
    expect(answerOn.again).toBe("Record a new answer");
  });

  /* The review's nit: a 500 is an answer, so it is never "didn't answer". */
  it("a server that answered with a failure says it failed, never that it didn't answer", () => {
    const failed = hostileFailure({ at: "send", answer: false, offline: false, failed: true });
    expect(failed.body).toBe("Ethos's server failed. Send it again, or record a new take.");
    expect(hostileFailure({ at: "send", answer: true, offline: false, failed: true }).body).toBe("Ethos's server failed. Send it again, or record a new answer.");
  });

  it("a server that answered in words of its own (a limit, a take too long) is said in them", () => {
    const limited = hostileFailure({ at: "send", answer: false, offline: false, said: "That's a lot of practice in one hour. It resets in about 40 minutes." });
    expect(limited.body).toBe("That's a lot of practice in one hour. It resets in about 40 minutes.");
    expect(limited.title).toBe("Not sent");
  });

  it("a verdict that didn't come back: the answers are still here, Get the verdict, and a person to email; no new take", () => {
    expect(verdictOn).toEqual({
      title: "The verdict didn't come back",
      body: "Your answers are still on this screen.",
      held: "Your answers",
      tap: "Get the verdict",
      waiting: null,
      again: null,
      help: "Hostile Q&A, verdict",
    });
    expect(verdictOff.waiting).toBe("Waiting for a connection");
    expect(verdictOff.help).toBeNull();
  });

  it("never the network's words, the ledger's rules: no em dash, no banned word, titles without a full stop, one negation at most", () => {
    const negations = (s: string) => (s.match(/\b(not|never|no|didn't|don't|isn't|can't|won't|nothing|none)\b/gi) ?? []).length;
    for (const f of all) {
      const words = [f.title, f.body, f.held, f.tap, f.waiting ?? "", f.again ?? ""];
      for (const s of words) {
        expect(s).not.toMatch(/failed to fetch|load failed|network|error/i);
        expect(s).not.toMatch(/—/);
        expect(s).not.toMatch(/\b(gym|workout|drill|reps?|training)\b/i);
        expect(s).not.toMatch(/confiden/i);
      }
      for (const t of [f.title, f.held, f.tap, f.waiting ?? "", f.again ?? ""]) expect(t, t).not.toMatch(/\.$/);
      expect(f.body).toMatch(/\.$/);
      // One negation a line, at most (the title names the state; the body says what is safe).
      for (const line of [f.title, f.body]) expect(negations(line), line).toBeLessThanOrEqual(1);
    }
  });

  it("the page never prints an error's message, and Get the verdict asks for the verdict, never the round again", () => {
    expect(page).not.toMatch(/e\.message/);
    expect(page).toMatch(/failedAt = useRef<HostileFailedAt \| null>\(null\)/);
    // The verdict's tap calls judge(); only a send's tap resends the recording.
    const tap = page.slice(page.indexOf("function retryFailed("), page.indexOf("function retryFailed(") + 600);
    expect(tap).toMatch(/if \(failedAt\.current === "verdict"\) \{\s*void judge\(\);/);
    expect(tap).toMatch(/else if \(lastBlob\.current\) void submit\(lastBlob\.current\);/);
  });
});
