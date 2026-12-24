import type { CSSProperties, ReactNode } from "react";
import { Demos } from "@/components/demos/Demos";

/**
 * What Ethos does, done to a sentence everybody has said. The words land one at
 * a time, and every um among them is caught as it does, and counted.
 *
 * It is drawn by the server and moved by the stylesheet alone (`.pitch`), so it has
 * played before any of a page's own code is here.
 */
const ROWS: readonly (readonly (readonly [word: string, um?: number])[])[] = [[["Um,", 1], [" so"], [" I,"]], [["like,", 2], [" just"]], [["wanted"], [" to"]], [["um,", 3], [" say"]]];
/** Where in the sentence each um is, which is when it lands. */
const UMS = ROWS.flat().flatMap(([, um], i) => (um ? [i] : []));
/** How many it catches, so what comes after it on a page can go on counting. */
export const PITCHED = UMS.length;

const at = (i: number) => ({ "--i": i }) as CSSProperties;

/** One of them, caught and numbered. `i` is its place in the sentence, which is when it lands. */
export const Caught = ({ n, i = 0, children }: { n: number; i?: number; children: ReactNode }) => <mark style={at(i)}><em>{children}</em><b aria-hidden="true">{n}</b></mark>;

function Pitch() {
  let word = -1;
  return (
    <h1 className="pitch" aria-label="Um, so I, like, just wanted to um, say">
      {ROWS.map((row, r) => (
        <span key={r} aria-hidden="true" className="row">
          {row.map(([said, um]) => {
            word++;
            return <span key={said + r} style={at(word)}>{um ? <Caught n={um} i={word}>{said}</Caught> : said}</span>;
          })}
        </span>
      ))}
    </h1>
  );
}

/**
 * The opening of the landing and of About: the sentence, what Ethos is, and him behind the
 * page's first line, counting. His eyes are on the words; his thumb goes down and his
 * counter goes up as each um is caught; and when he has had all of them he looks at you.
 * They are one opening, so on a computer, where the landing is laid out as About is,
 * nothing moves between the two (app/globals.css `.opening`).
 */
export const Opening = ({ children }: { /** what Ethos is, in a line */ children: ReactNode }) => (
  <section className="opening" data-gap-stage="">
    <Pitch />
    <p className="opening-what">{children}</p>
    <div className="opening-him" aria-hidden="true"><Demos pose="count" size="100%" tally={UMS} arrive /></div>
  </section>
);
