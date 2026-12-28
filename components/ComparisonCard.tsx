import type { CSSProperties } from "react";
import { Line } from "@/components/press/Line";
import { Reel } from "@/components/press/Reel";
import type { RepRow } from "@/lib/client-data";
import { sinceBars, sinceDayOneCard, sinceName, sinceSeries, type SinceRow } from "@/lib/since-day-one";

/** From one number to the other. Drawn, so it stands on the middle of the figures at any size. */
const Arrow = ({ size = 22 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flex: "none", color: "var(--ink-3)" }}><path d="M3 12h17M14 5.5 20.5 12 14 18.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>;
/** Better is green. Worse, or the same, is only a number: it is in the row's name, and it is not told off. How fast they go is neither better nor worse, so it has its skill's own colour whichever way it went. */
const inkOf = (r: SinceRow) => (r.key === "wpm" && r.went !== "held" ? "var(--teal-ink)" : r.better ? "var(--good-ink)" : "var(--ink)");

/**
 * Since day one (#526): the number they said they would watch, on the first day
 * and now, as big as it goes, over the line of every recording between the two, as
 * the Log draws its own. The rest of it is one row each. Every figure is read off two stored recordings
 * (lib/since-day-one.ts); one a recording does not have is a dash, never a zero.
 */
export function ComparisonCard({ reps, lead, total }: { reps: RepRow[]; /** every recording, from the spine (#545); the list's own length without it */ total?: number; /** what the introduction's answers point at (#232) */ lead?: string }) {
  const card = sinceDayOneCard(reps, lead, total);
  if (!card) return null;
  const [claim, ...rest] = card.rows;
  /* only where the claim has both its ends: then the first and last of the line are its own two numbers */
  const line = claim.from !== null && claim.to !== null ? sinceBars(sinceSeries(reps, claim.key), claim.key) : null;
  const long = claim.a.length + claim.b.length > 7;
  const whole = /^\d+$/.test(claim.b);
  return (
    <div data-since-claim="" style={{ marginTop: "min(22px, 2.6cqh)" }}>
      <p className="sr-only">{sinceName(claim, card.days)}</p>
      <div aria-hidden="true">
        <p className="tip">{claim.label}</p>
        <div className="flex items-end" style={{ gap: 12, marginTop: 6 }}>
          <span style={{ font: `800 ${long ? "min(40px, 11cqw)" : "min(52px, 13cqw)"}/0.9 var(--font-lexend)`, letterSpacing: "-0.005em", color: "var(--ink-3)" }}>{claim.a}</span>
          <span style={{ paddingBottom: 6 }}><Arrow size={26} /></span>
          <span className="huge" style={{ "--big": long ? "min(84px, 21cqw)" : "min(112px, 27cqw, 14cqh)", color: inkOf(claim), "--hue-ink": inkOf(claim) } as CSSProperties}>{whole ? <Reel to={Number(claim.b)} /> : claim.b}</span>
        </div>
        <p className="flex" style={{ gap: 8, marginTop: 8, font: "700 16px/22px var(--font-lexend)", color: "var(--ink-2)" }}>Day 1 to day {card.days}, {card.recordings} recordings</p>
      </div>
      {/* from day 1 at the one edge of the page to now at the other, as the Log has them */}
      {line ? <Line stands bars={line} slots={line.length} to={line.length} dot={`min(20px, ${(62 / line.length).toFixed(2)}cqw)`} height="min(132px, 15.5cqh, max(40px, 100cqh - 506px))" tone={inkOf(claim) === "var(--ink)" ? undefined : inkOf(claim)} className="mt-5" /> : null}
      <ul style={{ marginTop: 12 }}>
        {rest.map((r) => (
          <li key={r.key} className="since-row">
            <span className="sr-only">{sinceName(r, card.days)}</span>
            <b aria-hidden="true" className="min-w-0 flex-1">{r.label}</b>
            <span aria-hidden="true" className="flex items-center" style={{ gap: 8, font: "800 23px/28px var(--font-lexend)", letterSpacing: "-0.005em" }}><span style={{ color: "var(--ink-3)" }}>{r.a}</span><Arrow size={16} /><span style={{ color: inkOf(r) }}>{r.b}</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}
