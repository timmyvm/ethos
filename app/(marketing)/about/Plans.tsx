"use client";

import type { ReactNode } from "react";
import { useOnSale } from "@/lib/use-on-sale";
import { Price } from "./Price";

/**
 * What everybody gets, and under it what Premium adds, where there is a Premium to have. Where
 * nothing is for sale (lib/app-money.ts `onSaleHere`) it is what you get, and there is no word
 * about anything else: a stranger was shown a plan they could not buy, and told it needs a code.
 * That is what the server sends, so nothing is ever seen going. What everybody gets are pictures
 * the server has drawn (./Shown.tsx), and they are the same ones either way.
 */
export function Plans({ adds, children }: { /** what of it is more with Premium, and how much */ adds: readonly (readonly [what: string, premium: string])[]; children: ReactNode }) {
  const sells = useOnSale();
  return (
    <section className="about-part about-plans" data-sells={sells ? "" : undefined}>
      <div>
        <h2 className="about-title">{sells ? "What’s free, and what isn’t" : "What you get"}</h2>
        <p className="tip">{sells ? "Money never buys a score, a star or a stripe." : "All of it is free."}</p>
      </div>
      {children}
      {sells ? <Premium adds={adds} /> : null}
    </section>
  );
}

/** What it adds, in the one colour that is only ever about money: a thing to a line, and what it costs under them. */
const Premium = ({ adds }: { adds: readonly (readonly [what: string, premium: string])[] }) => (
  <div className="about-premium">
    <h3>Premium</h3>
    <dl>{adds.map(([what, premium]) => <div key={what}><dt>{what}</dt><dd>{premium}</dd></div>)}</dl>
    <Price />
  </div>
);
