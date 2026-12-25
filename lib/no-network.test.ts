import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NAME_OFFLINE } from "./answers";

/**
 * A sheet that has to ask the server for something says so before it is pressed, where the
 * phone knows it has no network: its key is down, the line says why, and both come right by
 * themselves. The strip that said it first (components/OfflineNote.tsx) has gone by then.
 * The Shop's one key does the same, and is held by lib/shop.test.ts.
 */
const net = vi.hoisted(() => ({ on: true }));
vi.mock("./use-online", () => ({ useOnline: () => net.on }));

const { NameSheet } = await import("@/components/you/Who");
const draw = (el: ReactElement) => renderToStaticMarkup(el);
const key = (html: string, says: string) => [...html.matchAll(/<button\b([^>]*)>(.*?)<\/button>/gs)].find((m) => m[2].replace(/<[^>]+>/g, "").startsWith(says))![1];

beforeEach(() => { net.on = true; });

describe("with no network", () => {
  it("their name says under the field that it can’t be saved yet, and is not told off for it", () => {
    const name = () => draw(createElement(NameSheet, { name: "Sam", onSave: async () => true, onClose: () => {} }));
    expect(name()).toContain("What Demos calls you.");
    net.on = false;
    expect(name()).toContain(NAME_OFFLINE);
    expect(name()).not.toContain("What Demos calls you.");
    expect(name()).not.toMatch(/aria-invalid|text-bad-ink/);
    /* the key is down and says so itself */
    expect(key(name(), "You’re offline")).toContain('aria-disabled="true"');
  });
});
