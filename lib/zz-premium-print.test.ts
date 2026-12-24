import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { WebPages, type WebFacts } from "@/components/premium/WebPages";
import { webGives } from "./paywall-gives";

const VOID = new Set(["input", "br", "img", "hr", "path", "circle", "rect"]);
export function words(html: string, all = true): string[] {
  const out: string[] = [];
  const stack: { tag: string; hidden: boolean }[] = [];
  for (const m of html.matchAll(/<(\/?)([a-zA-Z0-9]+)((?:"[^"]*"|[^">])*)>|([^<]+)/g)) {
    if (m[4] !== undefined) {
      const t = m[4].replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/&nbsp;|\u00a0/g, " ").trim();
      if (t && (all || !stack.some((s) => s.hidden))) out.push(t);
      continue;
    }
    if (m[1]) { stack.pop(); continue; }
    const attrs = m[3];
    const label = /role="(slider|img)"[^>]*aria-label="([^"]*)"/.exec(attrs);
    if (label) out.push(`[${label[1]}] ${label[2]}${/aria-valuetext="([^"]*)"/.exec(attrs)?.[1] ? `: ${/aria-valuetext="([^"]*)"/.exec(attrs)![1]}` : ""}`);
    if (!attrs.endsWith("/") && !VOID.has(m[2])) stack.push({ tag: m[2], hidden: /aria-hidden="true"/.test(attrs) });
  }
  return out;
}
const none = () => {};
const today = new Date(2026, 11, 23, 9, 30);
const web = (f: Partial<WebFacts> = {}): ReactElement => createElement(WebPages, { today, checkout: true, gives: webGives(true), month: 1, phase: "ready", opening: false, error: null, held: null, code: "", redeeming: false, codeError: null, unlocked: false, here: "/you?paywall=1", onClose: none, onLeave: none, onDone: none, onMonth: none, onCode: none, openCode: none, start: none, openCard: none, redeem: none, field: { current: null }, ...f });
/* Scratch, left over from the premium build: lib/premium-words.test.ts holds all of this and more. Safe to delete. */
it("the web sheet draws without a browser", () => {
  expect(words(renderToStaticMarkup(web()), false)).toContain("Premium opens everything");
});
