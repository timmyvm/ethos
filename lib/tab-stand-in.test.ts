import { beforeEach, describe, expect, it, vi } from "vitest";

let who: string | null = "ana", mark = 0;
vi.mock("@/lib/phone-session", () => ({ phoneAccount: () => who }));
vi.mock("@/lib/held", () => ({ heldMark: () => mark }));
import { keepDrawn, keepPage, pictured, standInFor } from "./tab-stand-in";

/** As much of a page as is asked of one. */
const page = (on = false) => {
  const gone: string[] = [];
  return { gone, isConnected: on, removeAttribute: (n: string) => void gone.push(n), classList: { remove: (...n: string[]) => void gone.push(...n) }, querySelectorAll: () => [{ remove: () => void gone.push("ran") }] } as unknown as HTMLElement & { gone: string[]; isConnected: boolean };
};

describe("what slides in beside a tab", () => {
  beforeEach(() => { who = "ana"; mark = 0; });

  it("is the tab as it was left, at rest, with nothing in it that runs", () => {
    const left = page();
    keepPage("/games", left);
    expect(standInFor("/games")).toEqual({ el: left, kind: "seen" });
    expect(left.gone).toEqual(["style", "push-right", "push-left", "ran"]);
  });

  it("is never a page React still has", () => {
    keepPage("/history", page(true));
    expect(standInFor("/history")).toBeNull();
    expect(pictured("/history")).toBe(false);
  });

  it("is nothing at all for a tab nobody has opened or drawn", () => {
    expect(standInFor("/you")).toBeNull();
  });

  it("is what its own code drew, once the one that was left no longer says what is true", () => {
    const left = page(), made = page();
    keepPage("/you", left);
    expect(pictured("/you")).toBe(true);
    /* a recording lands: what was left says yesterday's number, and is still better than bare ground */
    mark = 1;
    expect(pictured("/you")).toBe(false);
    expect(standInFor("/you")?.kind).toBe("seen");
    keepDrawn("/you", made);
    expect(pictured("/you")).toBe(true);
    expect(standInFor("/you")).toEqual({ el: made, kind: "drawn" });
    /* and as it is left again, that is the newest there is */
    const again = page();
    keepPage("/you", again);
    expect(standInFor("/you")).toEqual({ el: again, kind: "seen" });
  });

  it("is never somebody else's", () => {
    keepPage("/you", page());
    who = "ben";
    expect(standInFor("/you")).toBeNull();
    expect(pictured("/you")).toBe(false);
  });
});
