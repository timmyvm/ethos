import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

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
const html = (f: string) => readFileSync(DIR + f, "utf8").replace(/<!--[\s\S]*?-->/g, "");
const words = (f: string) => html(f).replace(/<style>[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

describe("the emails", () => {
  it("are the three the app can send", () => {
    expect(files.sort()).toEqual(["change-email.html", "confirm-signup.html", "reset-password.html"]);
  });
  for (const f of files) {
    it(`${f} has one key, in the app's orange, and it is the link that does it`, () => {
      const s = html(f);
      expect(s.match(/\{\{ \.ConfirmationURL \}\}/g)).toHaveLength(1);
      expect(s).toContain(`background:${token("go")};border-radius:14px;border-bottom:4px solid ${token("go-lip")}`);
      expect(s).toMatch(/font-size:19px;line-height:24px;font-weight:800;color:#ffffff/);
    });
    it(`${f} says it the way the app does`, () => {
      const w = words(f);
      expect(w).not.toMatch(/—|–|\b(?:reps?|gym|workout|drill|training|AI)\b|!/);
      expect(w).toContain("reply and a person reads it");
      expect(w.length).toBeLessThan(520);
    });
    it(`${f} is all there with its pictures turned off, and in the dark`, () => {
      expect([...html(f).matchAll(/<img [^>]*>/g)].map((m) => m[0]).filter((i) => !/alt="Ethos"/.test(i))).toEqual([]);
      expect(html(f)).toContain("@media (prefers-color-scheme: dark)");
      expect(html(f)).not.toMatch(/url\(|@import|<link|<script/);
    });
  }
  it("the change of address names both", () => {
    expect(words("change-email.html")).toMatch(/from \{\{ \.Email \}\} to \{\{ \.NewEmail \}\}/);
  });
  it("a link lasts as long as the app says it does", () => {
    for (const f of ["confirm-signup.html", "reset-password.html"]) expect(words(f)).toContain("The link works once and lasts an hour");
    expect(readFileSync("app/auth/reset/page.tsx", "utf8")).toMatch(/last an hour and work once/);
  });
});
