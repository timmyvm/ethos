/**
 * The week's boss, point by point: what there was to say, with their own words under each one
 * they covered, and what was wrong under the one it was about. It is on the result
 * (components/result/Round.tsx) and in the first row of a boss's own page, and there is no second
 * place for any of it.
 */

import { Tick } from "@/components/press/icons";
import { brief } from "@/lib/boss-fight";
import { NOT_SURE, type ListedPoint, type WrongPoint } from "@/lib/result-boss";
import { curly } from "@/lib/typeset";

const Cross = () => <svg width="11" height="11" viewBox="0 0 11 11" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true"><path d="m1.5 1.5 8 8M9.5 1.5l-8 8" /></svg>;

const Wrong = ({ it }: { it: WrongPoint }) => <p className="point-wrong"><Cross /><span><span className="sr-only">Wrong: </span>“{curly(it.quote)}” {curly(it.why)}{it.hedged ? ` ${NOT_SURE}` : ""}</span></p>;

export function PointList({ points, other = [], up, short }: { points: readonly ListedPoint[]; /** what was wrong and is about none of them */ other?: readonly WrongPoint[]; /** which of them are standing by now; without it, all that were covered */ up?: ReadonlySet<number>; /** so many letters of each of their quotes and no more, where there is not room for all of it */ short?: number }) {
  return (
    <ul className="point-list">
      {points.map((p, i) => {
        const has = p.covered && (up ? up.has(i) : true);
        return (
          <li key={i} data-covered={has ? "" : undefined}>
            <i aria-hidden="true">{has ? <Tick size={13} /> : null}</i>
            <div className="min-w-0">
              <p>{curly(p.truth)}<span className="sr-only">{p.covered ? ", covered" : ", not covered"}</span></p>
              {p.said ? <p className="point-said" style={has ? undefined : { visibility: "hidden" }}>“{curly(short ? brief(p.said, short) : p.said)}”</p> : null}
              {p.wrong.map((w, k) => <Wrong key={k} it={w} />)}
            </div>
          </li>
        );
      })}
      {other.map((w, i) => <li key={`w${i}`} data-other=""><i aria-hidden="true" /><div className="min-w-0"><Wrong it={w} /></div></li>)}
    </ul>
  );
}
