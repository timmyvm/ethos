"use client";

import { useOnSale } from "@/lib/use-on-sale";
import { Price } from "./Price";

/**
 * What everybody gets, row for row, and beside it what Premium adds, where there is a Premium
 * to have. Where nothing is for sale (lib/app-money.ts `onSaleHere`) there is one column and no
 * word about the other: a stranger was shown a plan they could not buy, and told it needs a code.
 * That is what the server sends, so nothing is ever seen going.
 */
export function Plans({ rows }: { rows: readonly (readonly [what: string, free: string, premium: string])[] }) {
  const sells = useOnSale();
  return (
    <section className="about-part">
      <div>
        <h2 className="about-title">{sells ? "What’s free, and what isn’t" : "What you get"}</h2>
        <p className="tip mt-2">{sells ? "Money never buys a score, a star or a stripe." : "All of it is free."}</p>
      </div>
      <div>
        <table className="about-plans" data-sells={sells ? "" : undefined}>
          {sells ? <thead><tr><td /><th scope="col">Free</th><th scope="col" className="text-royal-ink">Premium</th></tr></thead> : null}
          <tbody>
            {rows.map(([what, free, premium]) => <tr key={what}><th scope="row">{what}</th><td>{free}</td>{sells ? <td>{premium}</td> : null}</tr>)}
          </tbody>
        </table>
        {sells ? <Price /> : null}
      </div>
    </section>
  );
}
