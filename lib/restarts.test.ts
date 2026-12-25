import { describe, expect, it } from "vitest";
import { heardRestarts } from "./restarts";

const said = (text: string) => { let s = 0; return text.split(" ").flatMap((w) => { const key = w.toLowerCase().replace(/[^a-z']/g, ""); const at = { key, sentence: s }; if (/[.?!]$/.test(w)) s++; return key ? [at] : []; }); };
const heard = (text: string) => { const w = said(text); return heardRestarts(w).map(({ from, again }) => w.slice(from, again + 1).map((x) => x.key).join(" ")); };

describe("a restart somebody would hear as one", () => {
  it.each([
    ["I went to the the shop", "the the"],
    ["We should we should go", "we should we"],
    ["I was um I was going to ring", "i was um i"],
    ["Ease the days rest ease the days problems", "ease the days rest ease"],
    ["It's it's the market I love", "it's it's"],
    ["The honest answer the honest truth is no", "the honest answer the"],
  ])("%s", (text, at) => expect(heard(text)).toEqual([at]));

  it.each([
    "At the end of the day we went home.",
    "I can't believe I nearly forgot it.",
    "I think I know what to do.",
    "I went to the shop to buy some milk.",
    "A friend of a friend told me.",
    "It's as good as it gets.",
    "It was the first of the two.",
    "I told him I was late.",
    "You build stuff and you trade stuff.",
    "Some days it's nothing. Some days I read it back.",
    "She was kind. She was funny.",
    "It was very very cold.",
  ])("and never: %s", (text) => expect(heard(text)).toEqual([]));
});
