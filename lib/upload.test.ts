import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ENVELOPE_RATE } from "./envelope";
import { loudness } from "./file-voice";
import { ACCOUNT_WAY, GUEST_TOO_BIG_COPY } from "./account-way";
import { BACK, HELD, OFFLINE, UPLOAD_MAX_MB, UPLOAD_MAX_MINUTES, megabytes, sendProblem, tooBig, tooLong, uploadTooBig, uploadTooLong } from "./upload";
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

  it("says both real limits before a file is chosen, on one line over the key and from the numbers it is held to", () => {
    expect(page).toMatch(/Up to <span className=\{half\("length"\)\}>\{UPLOAD_MAX_MINUTES\}\{"\\u00a0"\}minutes<\/span> and <span className=\{half\("size"\)\}>\{UPLOAD_MAX_MB\}\{"\\u00a0"\}MB<\/span>/);
    expect(page).not.toMatch(/\b(25|4) ?MB|\b6 min/);
    /* and to somebody whose file was over one of them; beside "Nobody's talking in that one" they say nothing */
    expect(page).toContain("{!said || said.over ? <p");
  });

  /* "A meeting" was its first word, and nearly every meeting is over both limits. */
  it("offers only what fits in them", () => {
    for (const f of ["app/upload/page.tsx", "app/upload/layout.tsx", "lib/games-menu.ts"]) for (const m of readFileSync(f, "utf8").match(/(\w+ \w+ \w+ )?meetings?\b/gi) ?? []) expect(m, f).toMatch(/bit of a meeting/);
  });

  it("holds a file to both before any of it is sent", () => {
    const at = page.indexOf("async function analyze(");
    const send = page.indexOf("sendWithRetry(", at);
    expect(page.indexOf("uploadTooBig(chosen.size)", at)).toBeLessThan(send);
    expect(page.indexOf("uploadTooLong(length)", at)).toBeLessThan(send);
  });

  it("sends the file under its own key, once more at most, and never sends how loud it was", () => {
    expect(page).toContain('form.append("clientId", uploadKey(chosen));');
    expect(page).toMatch(/sendWithRetry\(\s*form,[\s\S]*?undefined,\s*2\s*\)/);
    expect(page).not.toMatch(/form\.append\("envelope"/);
    /* one already stored opens; it is not filed twice */
    expect(page).toContain("router.replace(`/rep/${data.repId}`);");
  });
});

describe("what it says when a file does not come back scored", () => {
  it("says the file's own number, never one that reads as inside the limit", () => {
    expect(tooBig(12 * 1024 * 1024)).toMatchObject({ title: "That one\u2019s 12 MB", over: "size", again: false });
    expect(tooBig(4 * 1024 * 1024 + 1).title).toBe("That one\u2019s 4.1 MB");
    expect(megabytes(10.2 * 1024 * 1024)).toBe("11 MB");
    expect(tooLong(552)).toMatchObject({ title: "That one\u2019s 9:12 long", over: "length", again: false });
    /* it used to round: a file of 6:20 read "That's 6 minutes, and scoring tops out around 6" */
    expect(tooLong(380).title).toBe("That one\u2019s 6:20 long");
  });

  it("says too big for the platform's 413, whose body is not JSON, and a guest's own ceiling in the route's words", () => {
    expect(sendProblem({ status: 413, online: true })).toEqual(tooBig(null));
    expect(sendProblem({ status: 413, data: { error: "Audio exceeds 25MB limit." }, online: true })).toEqual(tooBig(null));
    expect(sendProblem({ status: 413, data: { error: GUEST_TOO_BIG_COPY, tooBig: true }, online: true }).body).toBe(GUEST_TOO_BIG_COPY);
  });

  /* A live "Send it again" under a limit could only be refused again. */
  it("at a limit says which, and when the file goes by itself: another one is not offered", () => {
    const now = new Date(2026, 11, 22, 3, 45, 20);
    const day = sendProblem({ status: 429, data: { error: "That’s the practice limit for today. It resets in about 3 hours.", retryAfterS: 10_800 }, online: true, now });
    expect(day).toEqual({ title: "That’s today’s limit", body: "Your file is still here. Keep this screen open and it goes by itself.", again: true, any: true, at: new Date(2026, 11, 22, 6, 46) });
    const hour = sendProblem({ status: 429, data: { error: "That’s a lot of practice in one hour. It opens again in about 40 minutes.", retryAfterS: 2400 }, online: true, now });
    expect(hour).toMatchObject({ title: "That’s a lot in one hour", at: new Date(2026, 11, 22, 4, 26) });
    /* the page has the key down with the time on it, and sends it then */
    expect(page).toMatch(/again && said\?\.at \? \(\s*<Key disabled>Sends \{backAt\(said\.at, new Date\(\), clock\)\}<\/Key>/);
    expect(page).toMatch(/const sendsAt = phase === "pick" && online \? problem\?\.at\?\.getTime\(\) : undefined;/);
    expect(page).toMatch(/setTimeout\(\(\) => goes\.current\(\), /);
  });

  it("with no account the limit is everybody's, and an account is the way on", () => {
    for (const data of [{ error: `Ethos is full of guests right now. ${ACCOUNT_WAY}`, guestFull: true, retryAfterS: 3600 }, { error: `That’s a lot of practice in one hour. It opens again in about 40 minutes. ${ACCOUNT_WAY}`, retryAfterS: 2400 }]) {
      const p = sendProblem({ status: 429, data, online: true });
      expect(p).toMatchObject({ title: "Full for now", body: data.error, account: true });
      expect(p.at).toBeInstanceOf(Date);
    }
  });

  it("keeps the route's own reason, and the timeout and no-answer lines", () => {
    /* a limit nobody gave a time for */
    const limit = "That’s the practice limit for today.";
    expect(sendProblem({ status: 429, data: { error: limit }, online: true })).toEqual({ title: "Not just yet", body: limit, again: true, any: true });
    expect(sendProblem({ status: 500, online: true }).any).toBeUndefined();
    expect(sendProblem({ status: 422, data: { error: "The audio couldn’t be read." }, online: true })).toMatchObject({ body: "The audio couldn’t be read.", again: false });
    expect(sendProblem({ status: 422, data: { error: "x", unheard: true }, online: true }).title).toBe("Nobody\u2019s talking in that one");
    expect(sendProblem({ status: 504, online: true }).body).toMatch(/under about 6 minutes/);
    expect(sendProblem({ status: 502, data: { error: "Transcription failed. Nothing was lost; try again." }, online: true }).body).toMatch(/^Transcription failed/);
    expect(sendProblem({ status: 500, online: true }).body).toMatch(/^The scoring server didn\u2019t answer\./);
  });

  it("tells a dead network from a dead server, and says the file is safe whenever it can go again", () => {
    expect(sendProblem({ status: 0, online: false })).toBe(HELD);
    expect(HELD).toMatchObject({ title: "You\u2019re offline", again: true });
    /* and it stops saying so once they are not: the page turns this one into that one */
    expect(BACK).toMatchObject({ title: "You\u2019re back online", again: true });
    expect(page).toContain("problem === HELD ? BACK : problem");
    expect(sendProblem({ status: 0, online: true }).title).toBe("It didn\u2019t come back");
    for (const p of [sendProblem({ status: 0, online: false }), sendProblem({ status: 0, online: true }), sendProblem({ status: 500, online: true })]) expect(p.body).toContain("Your file is still on this device.");
  });

  it("speaks plainly: a title with no full stop, no dash, no banned word, never Oops", () => {
    const all = [OFFLINE, HELD, BACK, tooBig(null), tooBig(9e6), tooLong(400), ...[0, 413, 422, 429, 500, 502, 504].flatMap((status) => [true, false].map((online) => sendProblem({ status, online })))];
    for (const p of all) {
      expect(p.title).not.toMatch(/\.$/);
      expect(p.body).toMatch(/\.$/);
      expect(`${p.title} ${p.body}`).not.toMatch(/\u2014|\b(gym|workout|drill|rep|training)\b|oops|something went wrong/i);
    }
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
