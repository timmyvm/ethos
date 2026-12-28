import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

/* An iPhone's Safari with Haptics on: the one place a tick is a label lying over the button. */
vi.mock("@/lib/tap-tick", () => ({ useTapMode: () => "tick" }));
const { Key } = await import("@/components/press/Key");

const html = (props: object) => renderToStaticMarkup(createElement(Key, props, "Sign in"));

/**
 * By the standard a tap on a label is the label's own: the button under it hears the
 * click, and its form is not sent. An iPhone's engine passes it on all the same, and
 * signing in does not lean on that (the reviews of 23 December).
 */
describe("a key that sends a form, in an iPhone's Safari", () => {
  it("has nothing lying over it", () => {
    expect(html({ type: "submit" })).not.toContain("tap-tick");
    expect(html({ type: "reset" })).not.toContain("tap-tick");
  });
  it("and every other key ticks", () => {
    expect(html({})).toContain("tap-tick");
    expect(html({ type: "button", tone: "quiet" })).toContain("tap-tick");
  });
});
