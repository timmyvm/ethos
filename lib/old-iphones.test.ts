import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A regular expression that looks behind itself cannot be read by Safari before 16.4,
 * and a file with one in it does not run at all: the page that loads it never wakes.
 * Three had got into what phones are sent (the review of 23 December).
 */
const ROOT = path.resolve(__dirname, "..");
/** Read by the server and nobody else. */
const SERVER = [/^app\/api\//, /^lib\/coach\.ts$/];

const files = (dir: string): string[] =>
  readdirSync(path.join(ROOT, dir)).flatMap((n) => {
    const rel = `${dir}/${n}`;
    if (statSync(path.join(ROOT, rel)).isDirectory()) return files(rel);
    return /\.tsx?$/.test(n) && !/\.test\./.test(n) && !SERVER.some((s) => s.test(rel)) ? [rel] : [];
  });

describe("older iPhones", () => {
  it("are never sent a pattern they cannot read", () => {
    const found = ["app", "components", "content", "lib"].flatMap(files).filter((f) => /\(\?<[=!]/.test(readFileSync(path.join(ROOT, f), "utf8")));
    expect([...found, ...(/\(\?<[=!]/.test(readFileSync(path.join(ROOT, "public/sw.js"), "utf8")) ? ["public/sw.js"] : [])]).toEqual([]);
  });
  it("and the one file let off is the server's", () => {
    /* its types may be read anywhere: `import type` leaves nothing behind */
    const readers = ["app", "components", "lib"].flatMap(files).filter((f) => /^import (?!type\b)[^;]*from "(?:@\/lib|\.)\/coach"/m.test(readFileSync(path.join(ROOT, f), "utf8")));
    expect(readers.filter((f) => /^\s*"use client"/.test(readFileSync(path.join(ROOT, f), "utf8")))).toEqual([]);
  });
});
