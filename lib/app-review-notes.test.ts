import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The notes that are pasted into App Store Connect with the next version (docs/native/app-review.md,
 * section 1). Whoever reads them goes looking for the words in them, so a word that has changed in
 * the app sends a reviewer to something that is not there. On 2 Jan 2027 ten of them had.
 */
const ROOT = join(__dirname, "..");
const page = readFileSync(join(ROOT, "docs/native/app-review.md"), "utf8");
const notes = page.slice(page.indexOf("```text\n") + 8, page.indexOf("\n```", page.indexOf("```text\n") + 8));
const proof = page.slice(page.indexOf("### Every sentence, traced"), page.indexOf("## 2. The two demo accounts"));

/** Every source file of the app but its tests and its workbench, as one string, with its curly quotes and entities as they are typed in the notes. */
const source = (() => {
  const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
    const at = join(dir, name);
    if (statSync(at).isDirectory()) return name === "workbench" ? [] : files(at);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [at] : [];
  });
  return ["app", "components", "content", "lib"].flatMap((d) => files(join(ROOT, d))).map((f) => readFileSync(f, "utf8")).join("\n").replace(/[’‘]|&rsquo;/g, "'").replace(/&amp;/g, "&");
})();

/** What a reviewer is told to press, open or read, as it is in the app. */
const NAMED = ["Sell me this pen", "Buzz when I press", "More at midnight.", "Stop sending", "Report this", "Delete your account", "Delete everything here", "AI-generated feedback", "Sign in", "Get started", "Talk", "Agree", "Not now", "Later", "See Premium", "Restore purchases", "Terms of Use", "Privacy and data", "Reminder", "Continue with Apple", "Hostile Q&A", "Say it better", "Upload", "Lessons"];

describe("the notes App Review reads with the next version", () => {
  it("fits the field, however it counts a line break, and with the screen recording's sentence too", () => {
    const bytes = Buffer.byteLength(notes.replace(/\n/g, "\r\n"));
    expect(notes.startsWith("New in this version:")).toBe(true);
    expect(bytes + 43).toBeLessThanOrEqual(4000);
    expect(page).toContain(`As written: ${Buffer.byteLength(notes).toLocaleString("en-AU")} bytes`);
  });
  it.each(NAMED)("sends nobody to something that is not in the app: %s", (name) => {
    /* as the words of a key, a row, a title or a sentence: between quotes, tags, backticks or spaces, and never inside another word */
    expect(source).toMatch(new RegExp(`(^|[\\s>"'\`{(])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z])`, "m"));
  });
  it("quotes nothing this list does not know", () => {
    for (const [, said] of notes.matchAll(/"([^"]+)"/g)) expect(NAMED).toContain(said);
  });
  it("names no file that has gone", () => {
    const named = [...proof.matchAll(/`([^`\s]+\/[^`\s]+\.\w{2,5})`/g)].map((m) => m[1]);
    expect(named.length).toBeGreaterThan(40);
    expect(named.filter((f) => !existsSync(join(ROOT, f)))).toEqual([]);
  });
});
