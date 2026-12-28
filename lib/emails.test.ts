import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LETTER, LINK_LASTS, deadLinkWords, endingWords } from "./auth-words";

/**
 * The three emails (supabase/auth-email-templates, pasted into Supabase by
 * hand: docs/email.md). An inbox is the one place Ethos is read outside
 * itself, so they are held to the same colours, the same words and the same
 * one key as a screen.
 */
const DIR = "supabase/auth-email-templates/";
const files = readdirSync(DIR).filter((f) => f.endsWith(".html"));
const css = readFileSync("app/globals.css", "utf8");
const token = (name: string) => css.match(new RegExp(`--${name}: (#[0-9a-f]{6})`))![1];
/** As the auth server fills it in: `{{ if .Email }}` asks whether the account had an address before this one. */
const sent = (text: string, had: boolean) => text.replace(/\{\{ if \.Email \}\}([\s\S]*?)(?:\{\{ else \}\}([\s\S]*?))?\{\{ end \}\}/g, (_, yes, no = "") => (had ? yes : no));
const html = (f: string, had: boolean) => sent(readFileSync(DIR + f, "utf8").replace(/<!--[\s\S]*?-->/g, ""), had);
const words = (f: string, had = false) => html(f, had).replace(/<style>[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
/* An account that gives its first address is a change of address to the auth server (docs/email.md), so that template is two letters. */
const letters = files.flatMap((f): [string, string, boolean][] => (f === "change-email.html" ? [["change-email.html, for an account that had one", f, true], ["change-email.html, for a guest's first", f, false]] : [[f, f, false]]));
const subject = (f: string, had = false) => sent(readFileSync("docs/email.md", "utf8").match(new RegExp("\\| `" + f + "` \\| [^|]+ \\| `([^`]+)` \\|"))![1], had);

describe("the emails", () => {
  it("are the three the app can send", () => {
    expect(files.sort()).toEqual(["change-email.html", "confirm-signup.html", "reset-password.html"]);
  });
  for (const [name, f, had] of letters) {
    it(`${name} has one key, in the app's orange, and it is the link that does it`, () => {
      const s = html(f, had);
      expect(s.match(/\{\{ \.ConfirmationURL \}\}/g)).toHaveLength(1);
      expect(s).toContain(`background:${token("go")};border-radius:14px;border-bottom:4px solid ${token("go-lip")}`);
      expect(s).toMatch(/font-size:19px;line-height:24px;font-weight:800;color:#ffffff/);
    });
    it(`${name} says it the way the app does`, () => {
      const w = words(f, had);
      expect(w).not.toMatch(/—|–|\b(?:reps?|gym|workout|drill|training|AI)\b|!/);
      expect(w).toContain("reply and a person reads it");
      expect(w.length).toBeLessThan(520);
      expect(w).not.toMatch(/\{\{ (?:if|else|end)/);
    });
    it(`${name} is all there with its pictures turned off, and in the dark`, () => {
      expect([...html(f, had).matchAll(/<img [^>]*>/g)].map((m) => m[0]).filter((i) => !/alt="Ethos"/.test(i))).toEqual([]);
      expect(html(f, had)).toContain("@media (prefers-color-scheme: dark)");
      expect(html(f, had)).not.toMatch(/url\(|@import|<link|<script/);
    });
  }
  it("the change of address names both, and a guest's first names neither", () => {
    expect(words("change-email.html", true)).toMatch(/from \{\{ \.Email \}\} to \{\{ \.NewEmail \}\}/);
    expect(words("change-email.html", false)).not.toMatch(/\.(?:New)?Email\b|new address|move/);
    /* it asks for a password too, so it does not promise that one tap is all */
    expect(words("change-email.html", false)).toMatch(/Nearly yours Confirm this address, then pick a password\./);
  });
  it("a link lasts as long as the app says it does", () => {
    for (const f of ["confirm-signup.html", "reset-password.html", "change-email.html"]) expect(words(f)).toContain("The link works once and lasts an hour");
    expect(LINK_LASTS).toMatch(/works once and lasts an hour/);
    for (const line of [deadLinkWords(false, null), deadLinkWords(true, null), endingWords("stale", null, null).line]) expect(line).toMatch(/last an hour and work once|work once and last an hour/i);
  });
  it("arrives as the inbox page said it would, whoever it was sent to", () => {
    /* a new account's, a guest's, and a forgotten password's (components/auth/Inbox.tsx) */
    expect(subject("confirm-signup.html")).toBe(LETTER.confirm);
    expect(subject("change-email.html")).toBe(LETTER.confirm);
    expect(subject("reset-password.html")).toBe(LETTER.reset);
    expect(subject("change-email.html", true)).toBe(LETTER.change);
    /* what is pasted is what the template itself says to paste */
    for (const f of files) expect(readFileSync(DIR + f, "utf8").replace(/\s+/g, " "), f).toContain(readFileSync("docs/email.md", "utf8").match(new RegExp("\\| `" + f + "` \\| [^|]+ \\| `([^`]+)` \\|"))![1]);
  });
});
