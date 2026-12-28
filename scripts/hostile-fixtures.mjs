/**
 * One round of Hostile Q&A, as somebody might have it: what they say, what he asks, and
 * what he makes of it. `answers` is the page's server for one, for whoever plays it through
 * (scripts/look-hostile.mjs has every other way it can go).
 */
import * as F from "./look-fixtures.mjs";

export const SAID = ["So I think remote work makes teams worse because juniors learn by osmosis and you cannot osmose over a video call.", "Okay so the osmosis point is my strongest one, and I would say a junior who sits next to somebody hears forty conversations a week.", "Fair, but writing it down is a second job, and nobody does it on a Friday."];
export const ASKS = [
  { quoted: "juniors learn by osmosis", question: "What do they pick up by osmosis that nobody could write down?" },
  { quoted: "hears forty conversations a week", question: "Who counted forty, and how many of them were about lunch?" },
];
export const VERDICT = {
  held: { score: 74, citedMoment: "You never let go of “juniors learn by osmosis”, not even when I went for the number.", improve: "Say it once more at the very end. People keep the last thing they hear." },
  answered: { score: 61, citedMoment: "I asked who counted, and you went to “writing it down is a second job”.", improve: "Give me a number or say you do not have one, then move on." },
  composed: { score: 68, citedMoment: "“Fair, but” bought you a second and a half.", improve: "Take that pause without the word in it." },
  coachLine: "You held the claim. The second answer dodged the question.",
};
/* the opening as /api/analyze has it: the words of SAID[0], a third of a second each */
const words = SAID[0].split(" ").map((word, i) => ({ word, start: 0.4 + i * 0.36, end: 0.7 + i * 0.36 }));
export const TAKE = { ...F.analyzeBody, repId: "rep-live", mode: "daily", transcript: SAID[0], words };

/** He asks after each turn but the last, and then he has made up his mind. `later` is how long each answer takes. */
export async function answers(context, later = 500) {
  const wait = () => new Promise((z) => setTimeout(z, later));
  /* which turn of a round this is, from what is sent with it: somebody may leave one half way and start another */
  const turnOf = (sent) => { try { const c = JSON.parse(/name="context"\r\n\r\n(\{.*\})\r\n/.exec(sent)?.[1] ?? "{}"); return c.take ? 1 + (c.rounds?.length ?? 0) : 0; } catch { return 0; } };
  await context.route("**/api/hostile", async (route) => {
    const sent = route.request().postData() ?? "", phase = /name="phase"\r\n\r\n(\w+)/.exec(sent)?.[1];
    await wait();
    if (phase === "verdict") return route.fulfill(F.json({ verdict: VERDICT }));
    const n = turnOf(sent);
    return route.fulfill(F.json({ transcript: SAID[n] ?? SAID[2], fillersPerMin: 3, midSentencePauses: 1, wordCount: 30, finished: !ASKS[n], question: ASKS[n] ?? null }));
  });
  await context.route("**/api/analyze", async (r) => { await wait(); await r.fulfill(F.json(TAKE)); });
  await context.route("**/api/ai-consent", (r) => r.fulfill(F.json({ required: false, consent: true, version: 1 })));
}
