import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NAME_OFFLINE } from "./answers";
import { BUY_OFFLINE, itemById } from "./shop";

/**
 * A sheet that has to ask the server for something says so before it is pressed, where the
 * phone knows it has no network: its key is down, the line says why, and both come right by
 * themselves. The strip that said it first (components/OfflineNote.tsx) has gone by then.
 */
const net = vi.hoisted(() => ({ on: true }));
vi.mock("./use-online", () => ({ useOnline: () => net.on }));

const { BuySheet } = await import("@/components/shop/Thing");
const { NameSheet } = await import("@/components/you/Who");
const draw = (el: ReactElement) => renderToStaticMarkup(el);
const key = (html: string, says: string) => [...html.matchAll(/<button\b([^>]*)>(.*?)<\/button>/gs)].find((m) => m[2].replace(/<[^>]+>/g, "").startsWith(says))![1];

beforeEach(() => { net.on = true; });

describe("with no network", () => {
  const buy = () => draw(createElement(BuySheet, { item: itemById("streak_freeze")!, coins: 30, held: 1, onBuy: async () => null, onClose: () => {} }));
  it("the Shop's sheet holds its key down and says their coins are safe; the way out stays up", () => {
    expect(key(buy(), "Buy it for")).not.toContain("aria-disabled");
    expect(buy()).not.toContain(BUY_OFFLINE);
    net.on = false;
    expect(key(buy(), "Buy it for")).toContain('aria-disabled="true"');
    expect(key(buy(), "Not now")).not.toContain("aria-disabled");
    expect(buy()).toMatch(new RegExp(`role="alert"[^>]*>${BUY_OFFLINE}`));
  });

  it("their name says under the field that it can’t be saved yet, and is not told off for it", () => {
    const name = () => draw(createElement(NameSheet, { name: "Sam", onSave: async () => true, onClose: () => {} }));
    expect(name()).toContain("What Demos calls you.");
    net.on = false;
    expect(name()).toContain(NAME_OFFLINE);
    expect(name()).not.toContain("What Demos calls you.");
    expect(name()).not.toMatch(/aria-invalid|text-bad-ink/);
    expect(key(name(), "Save")).toContain('aria-disabled="true"');
  });
});
