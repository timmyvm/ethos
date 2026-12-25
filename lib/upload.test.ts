import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ENVELOPE_RATE } from "./envelope";
import { loudness } from "./file-voice";
import { ACCOUNT_WAY, GUEST_TOO_BIG_COPY } from "./account-way";
import { HELD, UPLOAD_ASK, UPLOAD_MAX_MB, UPLOAD_MAX_MINUTES, megabytes, sendProblem, tooBig, tooLong, uploadTooBig, uploadTooLong } from "./upload";
import { lineOf } from "./voice-line";

const page = readFileSync("app/upload/page.tsx", "utf8");

/*
 * Vercel refuses a request body over 4.5MB before the scoring function
 * runs, with a 413 whose body is not JSON. Upload promised 25MB, so a
 * phone video of 6 to 25MB went all the way up and came back as "The
 * scoring server didn't answer."
 */
describe("what Upload can send", () => {
  const VERCEL_BODY = 4.5 * 1000 * 1000;
  it("stays under the platform's ceiling, with room for the form", () => {
    expect(UPLOAD_MAX_MB * 1024 * 1024).toBeLessThan(VERCEL_BODY - 100_000);
    expect(uploadTooBig(4 * 1024 * 1024)).toBe(false);
    expect(uploadTooBig(4.5 * 1000 * 1000)).toBe(true);
    expect(uploadTooBig(20 * 1024 * 1024)).toBe(true);
    expect(uploadTooLong(UPLOAD_MAX_MINUTES * 60)).toBe(false);
    expect(uploadTooLong(UPLOAD_MAX_MINUTES * 60 + 1)).toBe(true);
  });

  it("says both real limits before a file is chosen, from the numbers it is held to", () => {
    expect(UPLOAD_ASK.body).toBe("A voice memo, a run-through, a bit of a meeting. Up to 6\u00a0minutes and 4\u00a0MB.");
    expect(page).toContain("const { title, body } = problem ?? UPLOAD_ASK;");
    expect(page).not.toMatch(/\b(25|4) ?MB|\b6 min/);
  });

  /* "A meeting" was its first word, and nearly every meeting is over both limits. */
  it("offers only what fits in them", () => {
    for (const f of ["app/upload/page.tsx", "app/upload/layout.tsx", "lib/upload.ts", "lib/games-menu.ts"]) for (const m of readFileSync(f, "utf8").match(/(\w+ \w+ \w+ )?meetings?\b/gi) ?? []) expect(m, f).toMatch(/bit of a meeting|a long meeting/);
  });

  it("holds a file to both before any of it is sent", () => {
    const at = page.indexOf("async function analyze(");
    const send = page.indexOf("sendWithRetry(", at);
    expect(page.indexOf("uploadTooBig(chosen.size)", at)).toBeLessThan(send);
    expect(page.indexOf("uploadTooLong(length)", at)).toBeLessThan(send);
  });

  it("sends the file under its own key, once more at most, and never sends how loud it was", () => {
    expect(page).toContain('form.append("clientId", uploadKey(chosen));');
    expect(page).toMatch(/sendWithRetry\(\s*form,[\s\S]*?undefined,\s*2,\s*\(event\) =>/);
    expect(page).not.toMatch(/form\.append\("envelope"/);
    /* one already stored opens; it is not filed twice */
    expect(page).toContain("router.replace(`/rep/${data.repId}`);");
  });
});

describe("what it says when a file does not come back scored", () => {
  it("says the file's own number, never one that reads as inside the limit", () => {
    expect(tooBig(12 * 1024 * 1024)).toEqual({ title: "That one\u2019s 12\u00a0MB", body: "4 is the most. Trim it, or send only the sound.", pose: "neutral", helps: "another" });
    expect(tooBig(4 * 1024 * 1024 + 1).title).toBe("That one\u2019s 4.1\u00a0MB");
    expect(megabytes(10.2 * 1024 * 1024)).toBe("11\u00a0MB");
    expect(tooLong(552)).toMatchObject({ title: "That one\u2019s 9:12\u00a0long", pose: "neutral", helps: "another" });
    /* it used to round: a file of 6:20 read "That's 6 minutes, and scoring tops out around 6" */
    expect(tooLong(380).title).toBe("That one\u2019s 6:20\u00a0long");
  });

  it("says too big for the platform's 413, whose body is not JSON, and a guest's own ceiling in the route's words", () => {
    expect(sendProblem({ status: 413, online: true })).toEqual(tooBig(null));
    expect(sendProblem({ status: 413, data: { error: "Audio exceeds 25MB limit." }, online: true })).toEqual(tooBig(null));
    /* a laptop has no other number to say it beside */
    expect(tooBig(null).body).toBe("4\u00a0MB is the most. Trim it, or send only the sound.");
    expect(sendProblem({ status: 413, data: { error: GUEST_TOO_BIG_COPY, tooBig: true }, online: true })).toMatchObject({ body: GUEST_TOO_BIG_COPY, helps: "account" });
  });

  /*
   * The page promised that a file under a limit went by itself if the screen stayed open. Nobody
   * leaves a screen open for three hours, and an iPhone puts it to sleep.
   */
  it("at a limit says which, when to choose it again, and that it is safe: nothing is promised, and nothing offered that could only be refused", () => {
    const now = new Date(2026, 11, 22, 3, 45, 20);
    const say = (d: Date) => `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
    const day = sendProblem({ status: 429, data: { error: "That’s the practice limit for today. It resets in about 3 hours.", retryAfterS: 10_800 }, online: true, now, say });
    expect(day).toEqual({ title: "That’s today’s limit", body: "Choose it again after 6:46. It’s still where you left it.", pose: "asleep", helps: "later" });
    const hour = sendProblem({ status: 429, data: { error: "That’s a lot of practice in one hour. It opens again in about 40 minutes.", retryAfterS: 2400 }, online: true, now, say });
    expect(hour).toMatchObject({ title: "That’s a lot in one hour", body: "Choose it again after 4:26. It’s still where you left it.", helps: "later" });
    /* over midnight */
    const late = sendProblem({ status: 429, data: { error: "That’s the practice limit for today.", retryAfterS: 36_000 }, online: true, now: new Date(2026, 11, 22, 21, 24), say });
    expect(late.body).toBe("Choose it again tomorrow after 7:24. It’s still where you left it.");
    /* a limit nobody gave a time for */
    expect(sendProblem({ status: 429, data: { error: "That’s the practice limit for today." }, online: true })).toEqual({ title: "Not just yet", body: "Choose it again in a while. It’s still where you left it.", pose: "asleep", helps: "later" });
    for (const src of [page, readFileSync("lib/upload.ts", "utf8")]) expect(src).not.toMatch(/goes by itself|keep this screen open/i);
    expect(page).toContain("late ? <Key onClick={leave}>Back to Games</Key>");
  });

  it("with no account the limit is everybody's, and an account is the way on", () => {
    for (const data of [{ error: `Ethos is full of guests right now. ${ACCOUNT_WAY}`, guestFull: true, retryAfterS: 3600 }, { error: `That’s a lot of practice in one hour. It opens again in about 40 minutes. ${ACCOUNT_WAY}`, retryAfterS: 2400 }])
      expect(sendProblem({ status: 429, data, online: true })).toEqual({ title: "Full for now", body: data.error, pose: "neutral", helps: "account" });
  });

  it("asks for another where this one would never do, and for this one again where nobody answered", () => {
    const at = (status: number, data?: unknown, online = true) => sendProblem({ status, data, online });
    expect(at(422, { error: "The audio couldn’t be read." })).toEqual({ title: "That one won’t open", body: "I couldn’t read the sound in it.", pose: "neutral", helps: "another" });
    expect(at(422, { error: "x", unheard: true })).toMatchObject({ title: "Nobody\u2019s talking in that one", pose: "neutral", helps: "another" });
    for (const p of [at(504), at(502)]) expect(p).toMatchObject({ title: "It took too long", pose: "unplugged", helps: "again" });
    /* what a route says to itself is not said to anybody */
    for (const p of [at(502, { error: "Transcription failed. Nothing was lost; try again." }), at(500), at(500, { error: "The scoring server didn’t answer." }), at(0)]) expect(p).toEqual({ title: "It didn\u2019t come back", body: "It’s still where you left it.", pose: "unplugged", helps: "again" });
  });

  it("tells a dead network from a dead server, and says the file is safe whenever it can go again", () => {
    expect(sendProblem({ status: 0, online: false })).toBe(HELD);
    expect(HELD).toEqual({ title: "It didn\u2019t get to me", body: "It’s still where you left it. Send it again once you\u2019re online.", pose: "unplugged", helps: "again" });
    /* and the key is down for as long as there is no network, says so, and keeps the strip from saying it too */
    expect(page).toContain('const net = { disabled: !online, wants: "You’re offline" };');
    expect(page).toContain('data-says={online ? undefined : "offline"}');
    expect(page.match(/<Key \{\.\.\.net\}/g)).toHaveLength(2);
  });

  it("speaks plainly: a title with no full stop, no dash, no banned word, never Oops, and no title twice", () => {
    const all = [UPLOAD_ASK, HELD, tooBig(null), tooBig(9e6), tooLong(400), ...[0, 413, 422, 429, 500, 502, 504].flatMap((status) => [true, false].map((online) => sendProblem({ status, online })))];
    for (const p of all) {
      expect(p.title).not.toMatch(/\.$/);
      expect(p.body).toMatch(/\.$/);
      expect(`${p.title} ${p.body}`).not.toMatch(/\u2014|\b(gym|workout|drill|rep|training)\b|oops|something went wrong|server/i);
    }
  });
});

/* While it is listened to it is the page a recording waits on, and what it came to is the page a recording has in the Log. */
describe("the rest of it", () => {
  it("is the wait and the result everybody else has, and draws neither of its own", () => {
    expect(page).toContain('<Reading title="Got it" wait={wait} levels={levels} seconds={seconds} onLeave={leave} leaveLabel="Back to Games" />');
    expect(page).toContain('<RepResult result={result} take={take} groove={groove} rulesNote={rulesText} where="An upload" />');
    expect(page).not.toMatch(/AudioScrubber|OneGroove|TakeStage/);
  });
});

describe("how loud a file is", () => {
  const RATE = 8000;
  /** a second of a tone at `level`, a second of nothing, and so on */
  const tone = (seconds: number, level: (t: number) => number) => Float32Array.from({ length: seconds * RATE }, (_, i) => level(i / RATE) * Math.sin((2 * Math.PI * 200 * i) / RATE));

  it("is measured as the recorder measures a mic: twenty a second, four times the RMS, never past one", () => {
    const quiet = loudness(tone(2, () => 0.1), RATE);
    expect(quiet).toHaveLength(2 * ENVELOPE_RATE);
    /* a sine's RMS is its height over root two */
    for (const v of quiet) expect(v).toBeCloseTo((0.1 / Math.SQRT2) * 4, 2);
    expect(Math.max(...loudness(tone(1, () => 1), RATE))).toBe(1);
  });

  it("stands up where somebody talks and lies down where they stop", () => {
    const bars = lineOf(loudness(tone(48, (t) => (t % 12 < 9 ? 0.3 : 0.001)), RATE));
    expect(bars).toHaveLength(48);
    expect(bars.filter((_, i) => i % 12 < 8).every((v) => v > 0.3)).toBe(true);
    expect(bars.filter((_, i) => i % 12 > 9).every((v) => v === 0)).toBe(true);
  });

  it("is nothing for nothing", () => {
    expect(loudness([], RATE)).toEqual([]);
  });
});
