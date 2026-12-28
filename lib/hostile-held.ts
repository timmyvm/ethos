/**
 * The last round that was judged, for as long as the app is open: his verdict is
 * where it was however somebody left it, by the cross, by Back from their opening or by a
 * tab, until they start another claim. It is in this page's own memory and nowhere else, so
 * nothing more is kept about anybody, and it goes when the app is shut, when somebody else signs
 * in, and with any recording that is deleted (lib/clear-phone.ts).
 */

import type { AnalyzeResponse } from "@/app/api/analyze/route";
import type { HostilePrompt, HostileQuestion, HostileVerdict } from "./hostile";
import type { SaidTurn, Side } from "./hostile-view";
import type { Owed } from "./round-owed";

/** One of theirs that he has: what it says, how loud it was, and the sound of it. */
export interface Turn extends SaidTurn { url: string; levels: number[] }
export interface Round { said: Turn[]; asked: HostileQuestion[]; numbers: { fillersPerMin: number; midSentencePauses: number }[] }

/** The opening on its way to the Log, off to one side of the round: `tell` is whoever is looking at it. */
export interface Bank {
  blob: Blob;
  key: string;
  /** how loud it was */
  levels: number[];
  id: Promise<string | null>;
  state: "going" | "sending" | "stored" | "lost";
  stored: { take: AnalyzeResponse; at: string } | null;
  /** what it is owed on the way out: null until that is known, and each of the two is taken off as it is shown */
  owed: Owed | null;
  /** for as long as that is being read */
  owing: Promise<void> | null;
  tell: () => void;
}

export interface Judged {
  who: string | null;
  prompt: HostilePrompt;
  side: Side;
  round: Round;
  verdict: HostileVerdict;
  bank: Bank | null;
  /** the most they had held before this one: read before it was made, because a read of them now has this one in it */
  past: number | null;
}

let last: Judged | null = null;
export const holdJudged = (judged: Judged): void => { last = judged; };
/** The one they left, if it is theirs. */
export const lastJudged = (who: string | null): Judged | null => (last && last.who === who ? last : null);
/** Another claim: what this one was is let go, and its recordings with it. */
export function letGoJudged(): void {
  for (const s of last?.round.said ?? []) URL.revokeObjectURL(s.url);
  last = null;
}
