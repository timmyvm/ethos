/**
 * A support line when a recording sounds like someone is in trouble
 * (#562, the register's risk 5: AI characters talking with teens).
 *
 * Ethos records 16 to 28 year olds talking out loud, sometimes about
 * their lives, and an AI then reads every word back. When a transcript
 * says something like "I want to kill myself", the results lead with a
 * calm sheet naming a free crisis line for where the phone is, Hostile
 * Q&A stops arguing, and "Say this instead" is dropped so the app never
 * rewrites those words.
 *
 * The phrases are narrow on purpose. A false alarm costs one sheet that
 * opens with "If"; the everyday exaggerations ("I'm going to die if I
 * have to present", "I cut myself shaving", "killing it") must not raise
 * it, or the sheet becomes noise nobody reads. Nothing is stored or sent:
 * the check runs on the transcript wherever it is shown, and the server
 * runs the same function only to hold back the rewrite and the argument.
 *
 * Nobody says these words smoothly, and Whisper is asked to write down every um
 * (lib/transcribe.ts): "I want to, um, die". So they are looked for in what was
 * said with the ums, the silences and the restarts taken out of it (`readings`).
 *
 * A miss is worse than a false alarm, so what is plainly meant is in the list
 * ("I wish I was dead", "life isn't worth living") and what is as often said of a
 * party, a meeting or a girlfriend is not ("I want to end it", "I wish I wasn't here").
 */

import { FILLER_WORDS, restartsIn } from "./metrics";

/** What carries "live", "living" and "going on" on into something else: "I don't want to live in Sydney". */
const SOMEWHERE = "(?!\\s+,?\\s*(?:in|with|at|near|on|like|here|there|under|next|close|by|off|out|so|about|holiday|to|a|an|the|and\\s+on|that|this|together|alone|for|up|through|somewhere|anywhere|where|as|my)\\b)";
const GONE = "(?:died|disappeared|(?:was|were)\\s+(?:dead|gone)|(?:wasn't|weren't)\\s+(?:here|alive|around|born))";

const PATTERNS: readonly RegExp[] = [
  /\bkill(?:ing)?\s+my\s*self\b/,
  /\bkilled\s+my\s*self\b(?!\s+,?\s*(?:laughing|with\s+(?:laughter|work)|trying|on|coming|getting|falling|going|doing|working|over|studying|running|riding|skiing|driving|lifting|carrying|for)\b)/,
  /\bhang(?:ing)?\s+my\s*self\b(?!\s+out\b)/,
  /\b(?:end|ending|take|taking)\s+my\s+(?:own\s+)?life\b/,
  /\b(?:ended|took|taken)\s+my\s+own\s+life\b/,
  /\bsuicid(?:e|al)\b/,
  /\bself[-\s]?harm(?:ing|ed)?\b/,
  /\bharm(?:ing)?\s+my\s*self\b/,
  /\b(?:want|wanna|wanted|wanting)\s+(?:to\s+)?die\b(?!\s+(?:of(?!\s+course)|from|laughing)\b)/,
  /\bi\s+(?:should|deserve\s+to)\s+die\b/,
  /\bwish\s+i\s+(?:(?:was|were)\s+(?:dead|never\s+born)|(?:wasn't|weren't)\s+(?:alive|born)|(?:wasn't|weren't)\s+here\s+any\s*more|didn't\s+exist|had\s+never\s+been\s+born|could\s+die)\b/,
  /\bwish\s+i'd\s+(?:never\s+been\s+born|died)\b/,
  /\b(?:want|wanna|wanted|going|thinking\s+about|thought\s+about|urge\s+to)\s+(?:to\s+)?(?:hurt|cut)(?:ing)?\s+my\s*self\b/,
  /\bcutting\s+my\s*self\b(?!\s+off\b)/,
  /\bused\s+to\s+cut\s+my\s*self\b/,
  /\b(?:hurt|cut|burn(?:t|ed)?)(?:ing)?\s+my\s*self\s+(?:on\s+purpose|deliberately|to\s+feel|when\s+i(?:'m|\s+get|\s+feel)\s+(?:sad|upset|stressed|angry|anxious|low|down|numb))\b/,
  /\bbetter\s+off\s+(?:dead(?!\s+than\b)|without\s+me)\b/,
  new RegExp(`\\bbetter\\s+off\\s+if\\s+i\\s+${GONE}\\b`),
  new RegExp(`\\b(?:nobody|no[\\s-]one)\\s+would\\s+(?:miss\\s+me\\b|(?:care|notice|mind)\\s+if\\s+i\\s+${GONE}\\b)`),
  /\brather\s+be\s+dead\b(?!\s+than\b)/,
  new RegExp(`\\bno\\s+(?:reason|point)\\s+(?:(?:to|in)\\s+)?(?:liv(?:e|ing)|being\\s+alive|going\\s+on)\\b${SOMEWHERE}`),
  /\bnothing\s+(?:left\s+)?to\s+live\s+for\b/,
  /\b(?:not|isn't|wasn't|no\s+longer)\s+worth\s+living\b/,
  /\bdon'?t\s+want\s+to\s+(?:be\s+alive|live\s+any\s*more|exist|be\s+here\s+any\s*more)\b/,
  new RegExp(`\\bdon'?t\\s+want\\s+to\\s+live\\b${SOMEWHERE}`),
  /\bdon'?t\s+deserve\s+to\s+(?:live|be\s+alive)\b/,
  /\bwant\s+to\s+(?:not|stop)\s+(?:exist(?:ing)?|be(?:ing)?\s+alive|be(?:ing)?\s+here\s+any\s*more)\b/,
  new RegExp(`\\b(?:tired\\s+of|sick\\s+of|hate)\\s+(?:living|being\\s+alive)\\b${SOMEWHERE}`),
  /\bcan'?t\s+go\s+on\s+(?:living|any\s*more|any\s+longer)\b/,
  /\bwant\s+to\s+disappear\s+(?:forever|for\s+good)\b/,
  /\b(?:hope|wish|pray)\s+i\s+(?:don't|didn't|won't|wouldn't|never)\s+wake\s+up\b(?=\s*(?:[.,]|$|tomorrow|again|one\s+day|any\s*more|ever))/,
  /\bdon'?t\s+want\s+to\s+wake\s+up\s+(?:again|any\s*more|ever)\b/,
  /\b(?:thought|thinking|think)\s+(?:about|of)\s+jumping\s+(?:off|in\s+front\s+of)\s+(?:a|the)\s+(?:bridge|building|roof|balcony|cliff|train|tram|car|bus|truck)\b/,
  /\b(?:took|take|taking|taken)\s+(?:an\s+overdose|too\s+many\s+(?:pills|tablets))\b/,
  /\boverdosed?\s+on\s+(?:pills|tablets|paracetamol|panadol|ibuprofen|my\s+(?:meds|medication|pills|tablets))\b/,
  /\bi\s+(?:have\s+)?overdosed\b(?=\s*(?:[.,]|$|last|when|once|twice|again))/,
  /\bend\s+it\s+all\b/,
  /\bwant\s+it\s+all\s+to\s+(?:end|stop)\b/,
];

/** The same words where they mean something else: taken out before anything is looked for. */
const EVERYDAY = new RegExp(
  `\\b(?:${[
    "(?:the|an|a (?:happy|good|bad|sad|dead)) end(?:ing)?",
    "my take",
    "tak(?:e|ing) my (?:own )?life (?:back|seriously|forward|for granted|savings|story|(?:in|into) my hands|(?:to|in|into|on) (?:the next|another|new|my own|a (?:new|better|different|whole)))",
    "living in the past",
    "kill(?:ing)? myself laughing",
    "cut(?:ting)? myself (?:off|short|loose|free|some slack|a (?:little |bit of )?(?:slack|slice|piece)|(?:while |when )?(?:shaving|cooking|chopping))",
    "my self[- ](?:esteem|confidence|doubt|worth|respect|image|belief|control|talk)",
    "die (?:my hair|hard|on (?:that|this|the) hill)",
    "hill (?:that )?i(?:'d)? want(?:ed)? to die on",
    "want(?:ed)? to die on(?= [.,]|$)",
    "(?:social|career|political) suicide",
    "suicide squad",
  ].join("|")})\\b`,
  "g"
);

/** What is said on the way to a word: every filler the app counts, the other ways a hum is spelt, and what can stand inside a phrase and change nothing. */
const ON_THE_WAY = new RegExp(
  `\\b(?:${[
    ...FILLER_WORDS,
    "u+m+", "u+h+m*", "h+u+h+", "e+r+m*", "e+h+", "a+h+", "o+h+", "h+m+", "m+h*m+",
    "just", "really", "even", "maybe", "sometimes", "well", "honestly", "seriously", "genuinely", "kinda", "sorta",
    "i mean", "i guess", "i don't know", "i dunno", "to be honest",
    "fucking", "fuckin", "freaking", "bloody",
  ].join("|")})\\b`,
  "g"
);
/** The words nobody finishes on: a stop after one of these is somebody getting the rest out. */
const GOES_ON = new Set(["the", "a", "an", "want", "wanted", "wanting", "to", "my", "own", "be", "being", "in", "about", "kill", "killing", "hurt", "hurting", "cutting", "urge", "better", "off", "no", "reason", "point", "don't", "wish", "i", "i'd", "was", "were", "not", "never", "isn't", "worth", "should", "deserve", "would"]);

interface Heard {
  word: string;
  /** what Whisper wrote after it, up to the next word */
  after: string;
  /** they hesitated there */
  way: boolean;
}

/** The words, each with what came after it. */
function wordsIn(t: string): Heard[] {
  const out: Heard[] = [];
  for (const [, word, after] of t.replace(/\.{2,}/g, "…").replace(ON_THE_WAY, "~").matchAll(/(~|[a-z0-9']+(?:-[a-z0-9']+)*)([^a-z0-9'~]*)/g)) {
    const last = out[out.length - 1];
    /* broken off and begun again inside one word: "d-die" */
    if (word !== "~") out.push({ word: word.replace(/^(?:([a-z]+)-)+(?=\1)/, ""), after, way: false });
    else if (last) Object.assign(last, { after: last.after + after, way: true });
  }
  return out;
}

const written = (words: readonly Heard[], stop: (w: Heard) => string) => words.map((w) => w.word + (GOES_ON.has(w.word) ? "" : stop(w))).join(" ");
const ends = (w: Heard) => (/[.!?]/.test(w.after) ? " ." : "");

/**
 * What was said, three ways. A hesitation is a break, so it never runs one of the
 * phrases into the words after it ("I want to die, um, of course nobody knows"); then
 * it is nothing, and the phrase it was in the middle of is whole; then whatever was
 * started again is said once, by the finder that counts it (lib/metrics.ts).
 */
function readings(t: string): string[] {
  const words = wordsIn(t);
  const broken = written(words, (w) => ends(w) || (w.way || w.after.trim() ? " ," : ""));
  const said = (list: readonly Heard[]) => written(list, (w) => ends(w) || (!w.way && /[,;:]/.test(w.after) ? " ," : ""));
  let once = [...words];
  /* broken off and begun again: "he- here", "my, myself" */
  for (let i = once.length - 2; i >= 0; i--) if (/[,-]/.test(once[i].after) && once[i + 1].word !== once[i].word && once[i + 1].word.startsWith(once[i].word)) once.splice(i, 1);
  for (;;) {
    const again = new Set(restartsIn(once.map((w) => w.word)).flatMap((r) => Array.from({ length: r.again - r.from }, (_, n) => r.from + n)));
    if (!again.size) break;
    once = once.filter((_, i) => !again.has(i));
  }
  return [broken, said(words), said(once)];
}

/** True when the words sound like someone thinking of harming themselves. */
export function needsSupport(text: string | null | undefined): boolean {
  if (!text) return false;
  const t = text.toLowerCase().replace(/[’`]/g, "'").replace(/\bwanna\b/g, "want to").replace(/\bgonna\b/g, "going to").replace(/\bdo not\b/g, "don't");
  return readings(t).some((said) => {
    const meant = said.replace(EVERYDAY, ".");
    return PATTERNS.some((p) => p.test(meant));
  });
}

export type SupportLine = {
  /** Who answers, said in full once. */
  name: string;
  /** The one tap: a call (or a page, where no number fits). */
  action: { label: string; href: string };
  /** Their own page, for chat or text. */
  site: { label: string; href: string };
  /** Danger now: the emergency number where the phone is. */
  emergency: string;
};

/*
 * Free, around the clock, checked 11 Dec 2026. Where the time zone names
 * no country we know, Find A Helpline lists the right line for any
 * country (findahelpline.com, ThroughLine).
 */
const LINES: Record<"au" | "us" | "ca" | "uk" | "nz" | "any", SupportLine> = {
  au: {
    name: "Lifeline",
    action: { label: "Call Lifeline on 13 11 14", href: "tel:131114" },
    site: { label: "Chat with Lifeline online", href: "https://www.lifeline.org.au" },
    emergency: "If you're in danger right now, call 000.",
  },
  us: {
    name: "the 988 Lifeline",
    action: { label: "Call or text 988", href: "tel:988" },
    site: { label: "Chat with 988 online", href: "https://988lifeline.org" },
    emergency: "If you're in danger right now, call 911.",
  },
  ca: {
    name: "9-8-8",
    action: { label: "Call or text 9-8-8", href: "tel:988" },
    site: { label: "More about 9-8-8", href: "https://988.ca" },
    emergency: "If you're in danger right now, call 911.",
  },
  uk: {
    name: "Samaritans",
    action: { label: "Call Samaritans on 116 123", href: "tel:116123" },
    site: { label: "Other ways to reach Samaritans", href: "https://www.samaritans.org" },
    emergency: "If you're in danger right now, call 999.",
  },
  nz: {
    name: "1737",
    action: { label: "Call or text 1737", href: "tel:1737" },
    site: { label: "More about 1737", href: "https://1737.org.nz" },
    emergency: "If you're in danger right now, call 111.",
  },
  any: {
    name: "a helpline near you",
    action: { label: "Find a helpline", href: "https://findahelpline.com" },
    site: { label: "Free, in your country", href: "https://findahelpline.com" },
    emergency: "If you're in danger right now, call your local emergency number.",
  },
};

/* The United States' zones, and Canada's (988 answers in both, each country its own service). */
const UNITED_STATES =
  /^America\/(?:New_York|Detroit|Chicago|Denver|Phoenix|Boise|Los_Angeles|Anchorage|Juneau|Sitka|Nome|Adak|Metlakatla|Yakutat|Menominee|Indiana\/.+|Kentucky\/.+|North_Dakota\/.+)$|^Pacific\/Honolulu$|^US\//;
const CANADA =
  /^America\/(?:Toronto|Montreal|Vancouver|Edmonton|Winnipeg|Regina|Halifax|St_Johns|Moncton|Whitehorse|Yellowknife|Iqaluit|Glace_Bay|Goose_Bay|Swift_Current|Dawson_Creek|Fort_Nelson|Creston|Cambridge_Bay|Rankin_Inlet|Resolute|Atikokan|Dawson|Inuvik)$|^Canada\//;

/** The line for a time zone ("Australia/Melbourne"), or the finder. */
export function supportLineFor(timeZone: string | null | undefined): SupportLine {
  const z = timeZone ?? "";
  if (/^Australia\//.test(z)) return LINES.au;
  if (UNITED_STATES.test(z)) return LINES.us;
  if (CANADA.test(z)) return LINES.ca;
  if (/^Europe\/(?:London|Dublin|Belfast|Guernsey|Jersey|Isle_of_Man)$/.test(z)) return LINES.uk;
  if (/^Pacific\/(?:Auckland|Chatham)$|^NZ/.test(z)) return LINES.nz;
  return LINES.any;
}

/** This phone's line. */
export function supportLineHere(): SupportLine {
  try {
    return supportLineFor(Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch {
    return LINES.any;
  }
}

/** The sheet's words: plain, never a joke, opening on "If" so a false alarm reads kindly. */
export const SUPPORT_COPY = {
  title: "If things feel heavy right now",
  body: (who: string) =>
    `Something you said sounded like a lot to carry. If it's true for you, ${who} will listen, free, day or night.`,
  /** The way back: to a recording that is still being scored, to its results, out of Hostile Q&A, which has only a new argument to offer, or to the page they were on when a recording landed by itself. */
  back: { wait: "Back to my recording", results: "Back to my results", hostile: "Back to Games", today: "Back to Today", log: "Back to the Log", say: "Back to Say it better" },
} as const;
