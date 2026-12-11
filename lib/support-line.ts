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
 */

const PATTERNS: readonly RegExp[] = [
  /\bkill(?:ing)?\s+my\s*self\b/,
  /\b(?:end|ending|take|taking)\s+my\s+(?:own\s+)?life\b/,
  /\bsuicid(?:e|al)\b/,
  /\bself[-\s]?harm(?:ing|ed)?\b/,
  /\b(?:want|wanna|wanted|wanting)\s+(?:to\s+)?die\b(?!\s+(?:of|from|laughing)\b)/,
  /\b(?:want|wanna|wanted|going|thinking\s+about|thought\s+about|urge\s+to)\s+(?:to\s+)?(?:hurt|cut)(?:ing)?\s+my\s*self\b/,
  /\bcutting\s+my\s*self\b(?!\s+off\b)/,
  /\bbetter\s+off\s+(?:dead|without\s+me)\b/,
  /\bno\s+(?:reason|point)\s+(?:to|in)\s+(?:liv(?:e|ing)|being\s+alive|going\s+on)\b/,
  /\bdon'?t\s+want\s+to\s+(?:be\s+alive|live\s+any\s*more|exist|be\s+here\s+any\s*more)\b/,
  /\bend\s+it\s+all\b/,
];

/** True when the words sound like someone thinking of harming themselves. */
export function needsSupport(text: string | null | undefined): boolean {
  if (!text) return false;
  const t = text.toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, " ");
  return PATTERNS.some((p) => p.test(t));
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
  /** The way back: to a recording's results, or to Hostile Q&A's fresh claim. */
  back: { results: "Back to my results", hostile: "Back to Hostile Q&A" },
} as const;
