"use client";

import Link from "next/link";
import type { CSSProperties, MouseEvent, ReactNode } from "react";
import { TapTick } from "@/components/ui/TapTick";
import { leaveAt } from "./carry";
import { Coming } from "./Coming";
import { Line } from "./Line";
import { useSecondTap } from "./second-tap";

/** How the fact at the right end is said: a word, something for today, something earned, something won, something that costs money. */
type FactTone = "plain" | "now" | "good" | "gold" | "royal";
const FACT: Record<FactTone, string> = {
  plain: "text-ink-2",
  now: "text-ink",
  good: "text-good-ink",
  gold: "text-gold-ink",
  royal: "text-royal-ink",
};

interface Said {
  title: ReactNode;
  /** what happens, or what it is: one line. Shut, it is what says when or why */
  line?: ReactNode;
}

/** How far somebody has got with it: the best score a round of it had, and where it has levels, the one it is played at. */
interface Stats {
  best: number;
  /** what the figure is, in the words after it */
  is: string;
  level: { open: number; mastered: boolean } | null;
}
/** A game has three levels (lib/ladder.ts), and each is a step up: three bars of one height, two of them open, read as a pause mark, beside a game whose skill may be Pausing. */
const LEVELS = [0.45, 0.72, 1] as const;

/** Its level as the line, beside its name: a bar for each one that is open, each a step taller, and all three in gold once it is mastered. The word for it is the fact, so it is said once. */
const Level = ({ open, mastered }: NonNullable<Stats["level"]>) => <Line className="pk-level" bars={LEVELS} slots={3} to={open} height={16} dot={5} stands tone={mastered ? "var(--gold)" : undefined} />;

/** One line of two short sentences turns between them and nowhere else ("I cut in." / "Hold your nerve"), where it is a tile's and has to turn. */
function sentences(line: ReactNode): ReactNode {
  if (typeof line !== "string") return line;
  const each = (line.match(/[^.?!]+(?:[.?!]+|$)/g) ?? []).map((s) => s.trim()).filter(Boolean);
  return each.length < 2 ? line : each.flatMap((s, i) => [i ? " " : null, <span key={s} className="inline-block">{s}</span>]);
}

const Words = ({ title, line, fact, tone = "plain", waiting = false, shut = false, goes, stats, heard = false, tile = false }: Said & { fact?: ReactNode; tone?: FactTone; waiting?: boolean; shut?: boolean; /** a link's own three dots, which take the fact's place */ goes?: ReactNode; stats?: Stats | null; /** the fact is drawn another way (a tile's level is the line), so the word is only for whoever cannot see that */ heard?: boolean; /** it is a tile in Games: what costs money is the last line of its front, and never a tag on its picture */ tile?: boolean }) => {
  /* what costs money, on a tile: under everything else it says, where it covers nothing */
  const sold = tile && tone === "royal" && !!fact && !shut && !waiting;
  return (
    <span className="pk-words min-w-0 flex-1">
      <span className="pk-name">
        <span className="min-w-0">{title}</span>
        {waiting ? <span className="coming pk-dots"><span className="sr-only">One moment</span><i aria-hidden="true" /><i aria-hidden="true" /><i aria-hidden="true" /></span> : fact && !sold ? <span className={`pk-fact ${heard ? "sr-only " : ""}${shut ? "" : FACT[tone]}`}>{fact}</span> : null}
        {stats?.level && !shut ? <Level {...stats.level} /> : null}
        {goes}
      </span>
      {/* what it is, until somebody has a score on it: then the figure, and what it is a figure of. Shut, it keeps that figure, in grey, and under it is when it opens: a day's rounds had is no reason to take their best score off them */}
      {stats ? <span className="pk-best"><b className="fig" data-size="s">{stats.best}</b> <span className="cap">{stats.is}</span></span> : null}
      {line && (!stats || shut) ? <small data-why={shut ? "" : undefined}>{tile ? sentences(line) : line}</small> : null}
      {sold ? <span className={`pk-fact pk-sold ${FACT[tone]}`}>{fact}</span> : null}
    </span>
  );
};

/**
 * A thing you can go and do, as one big key: its picture, its name, one line
 * saying what happens, and at the right the one fact about it that matters
 * today ("Level 2", "2 rounds left", "Premium"). Games is a column of these.
 *
 *   <PictureKey cover="#1F4A44" picture={covers.qa} title="Interrupted" line="I cut in. Hold your nerve" fact="Level 2" onClick={play} />
 *
 * With `cover` it is a sleeve: a square in that colour at the left, as tall as the card, with
 * `picture` on it full to its edges, on a lip of its own in a darker shade. A press hands the
 * cover on by itself, so the page it opens can grow out of it (`comeFrom("cover", wall)`,
 * carry.ts). Without one, `art` is a small picture beside the words.
 *
 * In Games it is a tile: the room in small over the front of it, where its name is, with its
 * `set` saying which room that is (app/look/games.css), and `across` on the one that would
 * be alone on its row, which lies across both. Once somebody has a score on it,
 * `stats` stand where its line was: the best of them, and its level as the line. On a tile
 * the word for its level is for whoever cannot see the line; what costs money still says so,
 * as the last line of its front. Shut, a tile keeps its best score, in grey, over when it opens.
 *
 * With `href` it is a link, and stays down until the next page is there. With
 * `onClick` it is a button; `busy` holds it down while it gets there. When it
 * cannot be opened it is `shut`: down already, card and cover gone grey, and pressed it
 * says no and its line stands out, which says when ("Opens tomorrow"). Give it the same
 * picture as ever: the grey is put on here. Nothing is `shut` for looks: something that
 * costs money is in full colour and says so.
 */
export function PictureKey({ art, cover, lit, picture, set, across = false, title, line, fact, tone, stats, href, onClick, shut = false, busy = false, opens }: Said & {
  /** from components/press/art.tsx: one base, one shade, one small light */
  art?: ReactNode;
  /** the colour of its cover: the room's own */
  cover?: string;
  /** the same wall with the lights up: what a tile is until it is pressed, where a page draws it as one */
  lit?: string;
  /** what is on the cover: square, and drawn to its edges */
  picture?: ReactNode;
  /** which room the cover is of ("qa", "hostile"): what a page's stylesheet may draw round what stands in it */
  set?: string;
  /** where they stand two to a row, this one would be alone on its row, so it lies across both */
  across?: boolean;
  fact?: ReactNode;
  tone?: FactTone;
  /** its best score and its level, once it has been played and scored: null or nothing until then, and its line stands */
  stats?: Stats | null;
  href?: string;
  onClick?: () => void;
  /** it cannot be opened, and `line` says when or why */
  shut?: boolean;
  busy?: boolean;
  /** a sheet comes up, rather than a page */
  opens?: "dialog";
}) {
  const early = useSecondTap();
  const inside = (goes?: ReactNode) => (
    <>
      {cover ? <span className="pk-cover" aria-hidden="true"><span>{picture}</span></span> : <span className="art" aria-hidden="true">{art}</span>}
      <Words title={title} line={line} fact={fact} tone={tone} waiting={busy} shut={shut} goes={goes} stats={stats} heard={!!set && tone !== "royal"} tile={!!set} />
    </>
  );
  const hand = (e: MouseEvent<HTMLElement>) => { if (cover) leaveAt("cover", e.currentTarget.querySelector(".pk-cover")); };
  /* the room's colour is the whole key's to have: its cover, its lip, and in Games the front of it */
  const look = { className: "choice pk", "data-cover": cover ? "" : undefined, "data-set": set, "data-across": across ? "" : undefined, "data-played": stats ? "" : undefined, style: cover ? ({ "--cover": cover, "--lit": lit } as CSSProperties) : undefined };
  if (href && !shut) return <Link href={href} {...look} data-haptic="tap" onClick={(e) => { if (early(e)) return e.preventDefault(); hand(e); }}>{inside(<Coming />)}</Link>;
  return (
    <button type="button" {...look} aria-disabled={shut || undefined} data-no={shut ? "" : undefined} aria-busy={busy || undefined} aria-haspopup={opens} onClick={(e) => { if (shut || busy || early(e)) return; hand(e); onClick?.(); }}>
      {inside()}
      {busy ? null : <TapTick />}
    </button>
  );
}
