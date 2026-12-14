import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  PREMIUM_PRODUCT_ID,
  STORE_PLUGIN,
  entitlements,
  finish,
  manageSubscriptions,
  onTransaction,
  products,
  purchase,
  restore,
  storeAvailable,
} from "./native-store";
import { APP_SCHEME } from "./native-oauth";

/*
 * The App Store contract (plan 3.1, Wave 0). Until C1 fills it in, every
 * call is an answer of "unavailable", so no purchase UI can show (C7).
 * C1 replaces the first block with the status mapping.
 */
describe("the store, before C1", () => {
  it("is not available, so nothing that buys is drawn", () => {
    expect(storeAvailable()).toBe(false);
  });

  it("answers every call with unavailable, and never throws", async () => {
    const id = "6f1d2c3a-0b4e-4f5a-9c8d-7e6f5a4b3c2d";
    expect(await products([PREMIUM_PRODUCT_ID])).toEqual({ status: "unavailable" });
    expect(await purchase(PREMIUM_PRODUCT_ID, id)).toEqual({ status: "unavailable" });
    expect(await finish("2000001043762129")).toEqual({ status: "unavailable" });
    expect(await restore()).toEqual({ status: "unavailable" });
    expect(await entitlements()).toEqual({ status: "unavailable" });
    expect(await manageSubscriptions()).toEqual({ status: "unavailable" });
  });

  it("hears no transaction, and its stop is safe twice", () => {
    let heard = 0;
    const stop = onTransaction(() => heard++);
    expect(typeof stop).toBe("function");
    stop();
    stop();
    expect(heard).toBe(0);
  });
});

describe("the names the store answers to", () => {
  it("sells one product, under the app's own bundle id", () => {
    expect(PREMIUM_PRODUCT_ID).toBe(`${APP_SCHEME}.premium.monthly`);
  });

  it("calls capgo's plugin by the name its Swift registers", () => {
    const swift = readFileSync(
      "node_modules/@capgo/native-purchases/ios/Sources/NativePurchasesPlugin/NativePurchasesPlugin.swift",
      "utf8"
    );
    expect(swift).toContain(`jsName = "${STORE_PLUGIN}"`);
  });
});
