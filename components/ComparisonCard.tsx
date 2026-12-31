import type { CSSProperties } from "react";
import { Reel } from "@/components/press/Reel";
import { SoFar } from "@/components/press/SoFar";
import type { RepRow } from "@/lib/client-data";
import { DASH, SINCE_HUE, sinceBars, sinceDayOneCard, sinceGain, sinceName, sinceOf, sinceSeries } from "@/lib/since-day-one";

/**
 * Since day one (#526): the number they said they would watch, in the booth its skill's own sheet
 * has on You (components/press/SoFar.tsx) and as big as it goes, because it is the one thing the
 * page says. Across from it how far it has come, in green, where that is better, and under it the
 * line of every recording from the first day to now, with both of its numbers at its two ends.
 * The rest are three numbers, held, each in its skill's own colour with what it was on day 1. Every
 * figure is read off two stored recordings (lib/since-day-one.ts); one a recording does not have
 * is a dash, never a zero. Worse, or the same, is only a number: it is not told off.
 */
export function ComparisonCard({ reps, lead, total }: { reps: RepRow[]; /** every recording, from the spine (#545); the list's own length without it */ total?: number; /** what the introduction's answers point at (#232) */ lead?: string }) {
  const card = sinceDayOneCard(reps, lead, total);
  if (!card) return null;
  const [claim, ...rest] = card.rows;
  /* only where the claim has both its ends: then the first and last of the line are its own two numbers */
  const line = claim.from !== null && claim.to !== null ? sinceBars(sinceSeries(reps, claim.key), claim.key) : null;
  /* the tallest of them is as tall as the booth has room for, but where all of them are only a few: a few are drawn as a few (lib/trait-sheet.ts) */
  const tall = Math.max(0.5, ...(line ?? []));
  const gain = sinceGain(claim);
  const long = claim.b.length + (gain?.length ?? 0) > 7;
  return (
    <div data-since-claim="" className="since">
      <p className="tip">{`Day 1 to day ${card.days}, ${card.recordings} recordings`}</p>
      <SoFar
        hue={SINCE_HUE[claim.key]}
        figure={/^\d+$/.test(claim.b) ? <Reel to={Number(claim.b)} /> : claim.b}
        of={claim.key === "ethos" ? `${sinceOf(claim)}, out of 1000` : sinceOf(claim)}
        gain={gain}
        said={sinceName(claim, card.days)}
        bars={line?.map((b) => b / tall) ?? null}
        slots={line?.length ?? 24}
        dot={`min(14px, ${(62 / (line?.length ?? 24)).toFixed(2)}cqw)`}
        ends={line ? [{ n: claim.a, at: "on day\u00a01" }, { n: claim.b, at: "now" }] : null}
        style={{ "--fig": long ? "min(72px, 18.5cqw, 10cqh)" : "min(96px, 25cqw, 11.2cqh)", "--far": long ? "min(36px, 9.5cqw)" : "min(44px, 11.5cqw, 6cqh)" } as CSSProperties}
      />
      <ul className="bento since-rest">
        {rest.map((r) => (
          <li key={r.key} className="pane" data-hue={SINCE_HUE[r.key] ?? undefined}>
            <span className="sr-only">{sinceName(r, card.days)}</span>
            <b aria-hidden="true" className="fig" data-size="m">{r.b}</b>
            <span aria-hidden="true" className="cap">{sinceOf(r)}</span>
            {r.a === DASH ? null : <span aria-hidden="true" className="cap">{r.a} on day{"\u00a0"}1</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
