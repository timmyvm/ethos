import { FREE_GIVES, type Given } from "@/lib/paywall-gives";

const and = (name: string) => `And ${name[0].toLowerCase()}${name.slice(1)}`;

/** Under the plans, a line each: what the crate had no room for (its fourth too, on a phone where it holds three), and what they have without any of it. `free` false: that has been said over them. */
export function Rest({ crate, rest, free = true }: Given & { free?: boolean }) {
  const fourth = crate[3];
  return (
    <>
      {fourth ? <p data-fourth="" className="sell-line">{and(fourth.name)}</p> : null}
      {rest.map((g) => <p key={g.id} data-look="paywall-more" className="sell-line">{and(g.name)}</p>)}
      {free ? <p data-look="paywall-allowance" className="sell-line">{FREE_GIVES}</p> : null}
    </>
  );
}
