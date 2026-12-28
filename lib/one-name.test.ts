import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { CONSENT } from "@/content/tester";

/**
 * One name for one thing (COPY-RULES.md, Vocabulary), and quotes as they are
 * printed. It reads what a person reads: the words between tags, the labels a
 * screen reader says, and the lines kept in lib/ and content/.
 */

/** What is not the app's own copy: a model's instructions, the server's notes, the two tools, and what the law or a person's own mouth wrote. */
const NOT_COPY = /^(?:app\/(?:api|workbench|calibrate)\/|lib\/(?:presence-fit|coach|accuracy|hostile-server|words-server|cold-topics|topics|drills|commands|graphics)\.ts|app\/\(marketing\)\/(?:privacy|terms)\/|components\/TermsBilling\.tsx)/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return files(full);
    return /\.tsx?$/.test(full) && !/\.test\.tsx?$|test-stubs/.test(full) && !NOT_COPY.test(full) ? [full] : [];
  });
}

/** Labels a screen reader or a browser says, and the props our own parts print. */
const READ = new Set(["aria-label", "aria-valuetext", "aria-roledescription", "alt", "title", "placeholder", "label", "line", "say", "message", "subtitle", "body", "headline", "over", "foot", "gone", "stays", "goes", "action", "keep"]);

interface Said { at: string; text: string; /** between tags or in a label: nothing can set its quotes on the way */ raw: boolean }

const flat = (n: ts.Node): string | null =>
  ts.isStringLiteralLike(n) ? n.text : ts.isTemplateExpression(n) ? n.head.text + n.templateSpans.map((s) => `N${s.literal.text}`).join("") : null;

function saidIn(file: string): Said[] {
  const sf = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
  const out: Said[] = [];
  const add = (n: ts.Node, text: string, raw: boolean) => {
    const t = text.replace(/\s+/g, " ").trim();
    if (/[A-Za-z]/.test(t)) out.push({ at: `${file}:${sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1}`, text: t, raw });
  };
  const visit = (n: ts.Node, drawn: boolean): void => {
    if (ts.isImportDeclaration(n) || ts.isTypeNode(n)) return;
    if (ts.isJsxText(n)) return add(n, n.text, true);
    if (ts.isJsxAttribute(n)) {
      if (!n.initializer) return;
      const read = READ.has(n.name.getText(sf));
      return ts.isStringLiteral(n.initializer) ? (read ? add(n, n.initializer.text, true) : undefined) : ts.forEachChild(n.initializer, (c) => visit(c, read));
    }
    if (ts.isJsxExpression(n) && !ts.isJsxAttribute(n.parent)) return ts.forEachChild(n, (c) => visit(c, true));
    const text = flat(n);
    /* a phrase, not a key or a class: it has a space and starts as one does */
    if (text !== null && (drawn || (/\S \S/.test(text) && /^[“"‘]?[A-ZN\d]/.test(text)))) add(n, text, drawn);
    /* what goes through curly() is set where it is drawn */
    ts.forEachChild(n, (c) => visit(c, drawn && !ts.isCallExpression(n)));
  };
  visit(sf, false);
  return out;
}

/** What a tester agreed to is pinned to its version (lib/tester.test.ts), so it keeps the words it was agreed in. */
const AGREED = JSON.stringify(CONSENT);
const SAID = ["app", "components", "lib", "content"].flatMap(files).flatMap(saidIn).filter((s) => !(s.at.startsWith("content/tester.ts") && AGREED.includes(s.text)));

/** The old name, and the one it has now. */
const OLD: readonly [RegExp, string][] = [
  [/\bstreaks?\b/i, "days in a row"],
  [/\b(?:a|your|day-off|streak) freezes?\b|\bfreezes? (?:left|used|owned)\b/i, "a day off"],
  /* the one out of 1000. A count of ums or days is a number, and so is what somebody says in an answer */
  [/\bEthos (?:number|score|index)\b|\bthe Index\b|\b(?:your|a|the|first|last|best|no|its) numbers?\b(?= (?:out of 1000|today|yet|comes?|goes|is back))|\b(?:\d|N|three) numbers (?:a day|left)|\btoday’s (?:\d|N) numbers|\bnumbers? past\b|\brecordings with a number\b|\bnot a number\b/i, "a score"],
  [/\bEvery number\b/, "What made 746"],
  [/\bXP\b(?! earned$)/, "nothing: it is on no screen"],
  [/\b(?:filler control|verbal tics?|sentence restarts score|restarted sentences)\b/i, "Fillers, Restarts"],
  [/\bsentence restarts?\b|\bsentences? restarted\b/i, "a sentence started twice"],
  [/\btraits?\b|\bdimensions?\b/i, "skill"],
  /* Hostile Q&A keeps its name, and what its opening is called with it */
  [/(?<!Hostile )\bQ&A\b/i, "Interrupted"],
  /* a count says what it counted: nobody has been told that a filler is an um. "7 filler words" is what they are called everywhere, and is said where one of them is neither an um nor a like */
  [/(?:\bN|\d|\bno|\bmore)(?: fewer)? fillers?\b(?! words?\b)/i, "ums and likes"],
  [/\brun it back\b/i, "Say it again"],
  /* free only ever means no money */
  [/\bfree (?:tomorrow|again|on (?:mon|tues|wednes|thurs|fri|satur|sun)day)\b(?<!play it free.*)|\bnot open yet\b/i, "Opens tomorrow"],
  [/\bslips?\b(?! (?:into|out|away|up))/i, "ums, likes and restarts"],
  /* he is the one speaking, so it is written to him. The law and a receipt say we (NOT_COPY) */
  [/\b(?:write to|email|reach) us\b/i, "Write to me"],
  /* what a fault was to them, and not whose machine it was. What the money routes answer in is theirs, and lib/billing-client.ts says it over again */
  [/\bserver\b(?! (?:page|side))/i, "Ethos didn’t answer"],
  [/\bscored recordings\b/i, "scores"],
  /* an opinion is somebody's take: "Give your take" */
  [/(?<!give |-)\b(?:a|the|this|that|your|my|each|every|another|first|second|last|next|new|no|two|three|N|\d+) takes?\b(?! (?:a|an|the|it|on|off|you|your|N|\d)\b)/i, "recording"],
];

describe("one name for one thing", () => {
  it("has words to read", () => expect(SAID.length).toBeGreaterThan(2000));
  for (const [old, name] of OLD) it(`says ${name}`, () => expect(SAID.filter((s) => old.test(s.text) && !(name === "Ethos didn’t answer" && s.at.startsWith("lib/billing.ts"))).map((s) => `${s.at} ${s.text.slice(0, 120)}`)).toEqual([]));
});

/** Kept with a keyboard's quotes, because they are compared, stored or sent as they are: each is drawn through `curly` (lib/typeset.ts). */
const SET_WHERE_DRAWN = /^(?:lib\/(?:ai-consent|games|path|pause-quality|rep-config|support-line|tip-labels|words)|content\/(?:lessons|path|portfolio|tester|traits))\.ts:/;
/** Read by nobody outside: a server's log, a check's own failure, a picture. */
const NEVER_READ = /^(?:lib\/(?:apple-billing|apple-siwa|billing-fakes|haptic-cues|haptics|transcribe)\.ts|lib\/__fixtures__\/|components\/demos\/rig\.ts)/;

describe("quotes as they are printed", () => {
  const typed = SAID.filter((s) => /[A-Za-z]'[a-z ]|"/.test(s.text) && !NEVER_READ.test(s.at));
  const list = (said: Said[]) => said.map((s) => `${s.at} ${s.text.slice(0, 120)}`);

  it("has none of a keyboard's between tags or in a label", () => expect(list(typed.filter((s) => s.raw))).toEqual([]));
  it("has none in a line that is only ever shown", () => expect(list(typed.filter((s) => !s.raw && !SET_WHERE_DRAWN.test(s.at)))).toEqual([]));
});
