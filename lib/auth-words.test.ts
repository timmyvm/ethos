import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { bySet, penAt } from "@/components/auth/Made";
import { Sentences } from "@/components/auth/Sentences";
import { AUTH_NO_ANSWER, AUTH_OFFLINE, AUTH_SERVER_FAILED, EXISTING_COPY, FROM_APP_COPY, JUST_SENT_NOTE, ONE_A_MINUTE, SIGN_IN_FAILED, SLOW_EMAIL_NOTE, WRONG_PAIR, emailProblem, humanise, passwordProblem } from "./auth";
import { APPLE_LINES, GOOGLE_DIDNT_OPEN } from "./auth";
import { ASK, GOOGLE_ELSEWHERE, LETTER, LINK_LASTS, NEXT_ONE, NOT_SAVED, ONE_LINE, PICKED_IT, WELCOME_BACK, WENT_AGAIN, called, cameWith, comesWith, deadLinkWords, endingWords, inOneLine, waysWords, type Ending, type Made } from "./auth-words";
import { theirMail } from "./their-mail";
import { RESERVED_LINE } from "./guest-address";
import { curly } from "./typeset";

/*
 * Everything signing in can say, said by whoever it is said to: somebody with
 * nothing here, with their first recording, with one that has no score, and with
 * weeks of them. One shape (what happened, one line), and wherever what they made
 * could be in doubt, it is named and the line says where it is.
 */
const NOBODY = null;
const FIRST: Made = { recordings: 1, score: 612 };
const UNSCORED: Made = { recordings: 1, score: null };
const WEEKS: Made = { recordings: 22, score: 640 };
const EVERYBODY = [NOBODY, FIRST, UNSCORED, WEEKS];
const ENDINGS: Ending[] = ["google", "taken", "half", "stale"];
const LANDINGS = [null, { kind: "google" as const }, { kind: "email" as const, step: "done" as const }];

const pages = EVERYBODY.flatMap((made) => [
  waysWords("signin", made),
  waysWords("signin", made, true),
  waysWords("signup", made),
  ...LANDINGS.flatMap((landing) => ENDINGS.flatMap((at) => [false, true].map((here) => endingWords(at, landing as Parameters<typeof endingWords>[1], made, here)))),
]);
const lines = [...pages.map((p) => p.line), ASK.line, NOT_SAVED.line, GOOGLE_ELSEWHERE, LINK_LASTS, PICKED_IT, ...Object.values(WENT_AGAIN), JUST_SENT_NOTE, ...EVERYBODY.flatMap((m) => [deadLinkWords(true, m), deadLinkWords(false, m)]), ...[FIRST, UNSCORED, WEEKS].flatMap((m) => [comesWith(m), cameWith(m)])];
const titles = [...pages.map((p) => p.title), ASK.title, NOT_SAVED.title, WELCOME_BACK, ...Object.values(LETTER)];

describe("what signing in says", () => {
  it("has a title that is one, and a line that is a sentence", () => {
    for (const t of titles) {
      expect(t, t).not.toMatch(/[.!,:]$/);
      expect(t.length, t).toBeLessThanOrEqual(40);
    }
    for (const l of lines) {
      expect(l, l).toMatch(/[.]$/);
      expect(l.split(/(?<=[.?])\s/).length, l).toBeLessThanOrEqual(3);
    }
  });

  it("keeps the rules every string keeps", () => {
    for (const s of [...titles, ...lines]) {
      expect(s, s).not.toMatch(/—|–|!|\b(?:reps?|gym|workout|drill|training|AI|journey|oops|sorry|unfortunately|please|successfully)\b/i);
      /* quotes are set as they are read (lib/typeset.ts) */
      expect(curly(s), s).toBe(s);
      expect(s, s).not.toMatch(/ {2}|undefined|null|NaN/);
    }
  });

  it("calls a recording a recording, and counts more than one", () => {
    /* never by its number: "Your 612 came with you" was said to somebody who had seen a 612 once, on one screen */
    for (const one of [FIRST, UNSCORED]) expect(called(one).it).toBe("recording");
    for (const l of lines) expect(l, l).not.toMatch(/\b612\b/);
    expect(called(WEEKS).it).toBe("22 recordings");
    /* and a count stays on the line with whose they are */
    expect(waysWords("signup", WEEKS)).toEqual({ title: "Keep them with an account", line: "Your\u00a022 recordings, wherever you sign\u00a0in." });
    expect(waysWords("signup", FIRST)).toEqual({ title: "Keep it with an account", line: "Your recording, wherever you sign\u00a0in." });
    expect(waysWords("signup", UNSCORED).line).toBe("Your recording, wherever you sign\u00a0in.");
    expect(waysWords("signup", NOBODY).line).toBe("Your recordings, wherever you sign\u00a0in.");
  });

  it("tells somebody with a recording where it is, whatever went wrong", () => {
    for (const made of [FIRST, UNSCORED, WEEKS]) {
      const { it: name, is } = called(made);
      const still = new RegExp(`Your\\s${name} ${is} still here\\.`);
      expect(endingWords("google", null, made).line).toMatch(still);
      expect(endingWords("stale", null, made).line).toMatch(still);
      expect(deadLinkWords(true, made)).toMatch(still);
    }
    /* opened in a browser that has none of it: it is safe, and where */
    expect(deadLinkWords(true, null)).toMatch(/where you made your recording: it’s safe there\.$/);
  });

  it("says that what they made comes with them, before a sign-in and after it (#414, #426, lib/bring.ts)", () => {
    expect([comesWith(FIRST), comesWith(UNSCORED), comesWith(WEEKS)]).toEqual(["Your recording comes with you.", "Your recording comes with you.", "Your\u00a022 recordings come with you."]);
    expect([cameWith(FIRST), cameWith(WEEKS)]).toEqual(["Your recording came with you.", "Your\u00a022 recordings came with you."]);
    for (const made of [FIRST, UNSCORED, WEEKS]) {
      const { your, comes } = called(made);
      expect(waysWords("signin", made).line).toBe(comesWith(made));
      expect(endingWords("taken", null, made).line).toContain(`${your} ${comes} with you.`);
    }
    /* A browser that keeps nothing has it for as long as the page stands, and Google is another page: the road it comes by, and the one it would not. */
    expect([comesWith(FIRST, true), comesWith(WEEKS, true)]).toEqual([
      "Sign in with your email and your recording comes with you. This browser forgets it on the way to Google.",
      "Sign in with your email and your\u00a022 recordings come with you. This browser forgets them on the way to Google.",
    ]);
    expect([waysWords("signin", FIRST, true).line, waysWords("signin", null, true)]).toEqual([comesWith(FIRST, true), waysWords("signin", null)]);
    /* somebody with nothing here is told nothing about it, and nobody is told that they lose something: nobody does */
    expect([waysWords("signin", null).line, endingWords("taken", null, null).line].join(" ")).not.toMatch(/with you/);
    for (const l of lines) expect(l, l).not.toMatch(/\b(?:leaves?|loses?|behind)\b/);
  });

  it("does not ask somebody who is in to sign in", () => {
    expect(endingWords("stale", null, null, false).line).toMatch(/sign in\.$/);
    expect(endingWords("stale", null, null, true).line).toMatch(/You’re signed in already\.$/);
    expect(endingWords("stale", { kind: "email" } as Parameters<typeof endingWords>[1], null, true).line).toMatch(/Your account shows the email you have now\.$/);
  });

  it("begun in Settings, says that the account it began on is as it was", () => {
    for (const at of ["google", "taken"] as const) expect(endingWords(at, { kind: "google" } as Parameters<typeof endingWords>[1], null).line).toMatch(/^Nothing changed\b.*\. Link /);
  });
});

describe("what went wrong in a form", () => {
  const said = [emailProblem("sam@")!, passwordProblem("bike")!, passwordProblem("password1")!, WRONG_PAIR, EXISTING_COPY.mismatch, AUTH_OFFLINE, AUTH_NO_ANSWER, AUTH_SERVER_FAILED, SIGN_IN_FAILED, ONE_A_MINUTE, humanise("email rate limit exceeded"), humanise("Auth session missing!")];
  it("says what to do, and not only what is wrong", () => {
    for (const s of said) expect(s, s).toMatch(/\b(?:Check|Use|Pick|Try|Connect|Enter|Confirm|Give|reset|Sign in)\b/i);
  });
  /* 25 Dec: "Ethos's sign-in server failed", under a password. lib/auth.ts says what that is to them. */
  it("tells nobody about a server", () => {
    for (const s of [...said, SLOW_EMAIL_NOTE, humanise("context deadline exceeded"), inOneLine(AUTH_NO_ANSWER), inOneLine(AUTH_SERVER_FAILED)]) expect(s, s).not.toMatch(/server/i);
    /* nor anywhere else in the two files that say it: Settings prints them as they are */
    for (const f of ["lib/auth.ts", "lib/account-settings.ts"]) expect([...readFileSync(f, "utf8").matchAll(/["`][^"`\n]*\bserver\b[^"`\n]*["`]/g)].map((m) => m[0]).filter((s) => /^["`][A-Z]/.test(s)), f).toEqual([]);
  });
  it("is short enough to stand under its field", () => {
    for (const s of [...said, RESERVED_LINE, EXISTING_COPY.ask]) expect(s.length, s).toBeLessThanOrEqual(90);
    expect(FROM_APP_COPY.title).not.toMatch(/\.$/);
  });
});

describe("a refusal, where one grey line stood", () => {
  const WHY = [...Object.values(APPLE_LINES), GOOGLE_DIDNT_OPEN, "Google didn’t answer. Try again.", "Sign in with Apple didn’t open. Try again.", "Sign in with Apple isn’t available in this version of the app.", "Apple didn’t sign you in. Check this iPhone is signed in to an Apple Account in Settings, then try again.", AUTH_OFFLINE, AUTH_NO_ANSWER, AUTH_SERVER_FAILED, SIGN_IN_FAILED, "Accounts aren’t configured yet.", humanise("rate limit"), humanise("manual linking is disabled"), humanise("Identity is already linked to another user"), humanise("Auth session missing!")];
  it("is one line, whatever went wrong, so nothing under it moves", () => {
    for (const why of WHY) {
      expect(inOneLine(why).length, inOneLine(why)).toBeLessThanOrEqual(ONE_LINE.length);
      expect(inOneLine(why), why).toMatch(/[.?]$/);
    }
    expect(inOneLine("Something nobody has written a short way of yet, and goes on.")).toBe("That didn’t go through. Try again.");
  });
});

describe("small words of more than one sentence", () => {
  const drawn = (words: string) => renderToStaticMarkup(createElement(Sentences, null, words));
  it("are a sentence at a time, and read as they are written", () => {
    expect(drawn("Links last an hour and work once. Your recording is still here.")).toBe('<span class="by-sentence">Links last an hour and work once.</span> <span class="by-sentence">Your recording is still here.</span>');
    /* a question belongs to its answer */
    expect(drawn(LINK_LASTS).match(/by-sentence/g)).toHaveLength(2);
    for (const s of [LINK_LASTS, PICKED_IT, NEXT_ONE, NOT_SAVED.line]) expect(drawn(s).replace(/<[^>]+>/g, "")).toBe(s);
  });
});

describe("the name on the label", () => {
  const NAMES = ["Sam", "Zoë", "Timothy", "Christopher", "Bartholomew", "Sam Smythe", "Alexandra Rose", "Olivia Thompson", "Timothy van Mourik", "Wilhelmina Montgomery-WW"];
  it("is whole, whoever it is, on one line or on two", () => {
    for (const name of NAMES) {
      const { px, lines } = bySet(name);
      expect(lines.join(" "), name).toBe(`by ${name}`);
      expect(lines.length, name).toBe(name.includes(" ") ? 2 : 1);
      expect(px, name).toBeGreaterThanOrEqual(name === NAMES.at(-1) ? 14 : 17);
    }
  });
  it("is as big as it can be, and broken where the longer line is shortest", () => {
    expect(bySet("Sam")).toEqual({ px: 27, lines: ["by Sam"] });
    expect(bySet("Timothy van Mourik").lines).toEqual(["by Timothy", "van Mourik"]);
    /* and the pen is where it is in the name, whichever line that is on */
    const drawn = (name: string, pen: number) => { const { lines } = bySet(name), [n, at] = penAt(name, pen, lines); return lines.map((l, i) => (i === n ? `${l.slice(0, at)}|${l.slice(at)}` : l)).join(" / "); };
    expect([0, 2, 3].map((at) => drawn("Sam", at))).toEqual(["by |Sam", "by Sa|m", "by Sam|"]);
    expect([drawn("", 0), drawn("Sam ", 4)]).toEqual(["by |", "by Sam |"]);
    expect([7, 8, 9, 18].map((at) => drawn("Timothy van Mourik", at))).toEqual(["by Timothy| / van Mourik", "by Timothy / |van Mourik", "by Timothy / v|an Mourik", "by Timothy / van Mourik|"]);
    expect(bySet("Al Bo").lines).toEqual(["by Al Bo"]);
  });
});

describe("whose mail it is", () => {
  it("is known from the address alone, or it is not known", () => {
    for (const a of ["sam@gmail.com", " Sam@Googlemail.com "]) expect(theirMail(a, false)?.label).toBe("Open Gmail");
    for (const a of ["sam@outlook.com", "sam@hotmail.co.uk", "sam@live.com.au", "sam@msn.com"]) expect(theirMail(a, false)?.label).toBe("Open Outlook");
    /* a company's own, or one that only looks like it */
    for (const a of ["sam@example.com", "sam@notgmail.com", "sam@gmail.com.example.org", "sam@livenation.com", "", "sam"]) expect(theirMail(a, false), a).toBe(null);
    expect(theirMail("sam@example.com", true)).toEqual({ href: "message://", label: "Open Mail" });
    /* and nothing about them goes with it */
    for (const a of ["sam@gmail.com", "sam@outlook.com"]) expect(theirMail(a, true)!.href).not.toMatch(/sam|\?|#/);
  });
});

describe("the pages say them", () => {
  const read = (f: string) => readFileSync(f, "utf8");
  it("and none of them keeps words of its own for the same thing", () => {
    expect(read("components/AuthForm.tsx")).toMatch(/from "@\/lib\/auth-words"/);
    expect(read("app/auth/callback/page.tsx")).toMatch(/endingWords\(state\.at, landing, theirs, here === true\)/);
    expect(read("app/auth/reset/page.tsx")).toMatch(/line=\{deadLinkWords\(first, theirs\)\}/);
    for (const f of ["app/auth/forgot/page.tsx", "components/AuthForm.tsx"]) expect(read(f), f).toMatch(/went=\{WENT_AGAIN\.(?:letter|reset)\}/);
  });
  it("he is on every one of them, and never pleased about something that went wrong", () => {
    /* components/auth/Landed.tsx has a picture for each thing that did not get through, and he claps only for what did */
    const landed = read("components/auth/Landed.tsx");
    expect(landed).toMatch(/unplugged: \(size\) => <Demos pose="unplugged"/);
    expect(landed).toMatch(/expired: \(size\) => <Demos pose="letter" open/);
    expect(read("app/auth/callback/page.tsx")).toMatch(/wrong=\{state\.at === "half" \? undefined : state\.at === "stale" \? "expired" : "unplugged"\}/);
    for (const f of ["app/auth/reset/page.tsx"]) for (const [tag] of read(f).matchAll(/<Landed[\s\S]*?\/>/g)) expect(/wrong=/.test(tag) !== /pose=/.test(tag), tag).toBe(true);
  });
});
