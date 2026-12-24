import { AiReport } from "@/components/AiReport";
import { Tick } from "@/components/press/icons";
import { Head, Row } from "@/components/result/Numbers";
import type { AccuracyResult } from "@/lib/accuracy";
import { checkedLine, UNSURE } from "@/lib/boss-fight";
import type { ColdTopic } from "@/lib/cold-topics";
import { curly } from "@/lib/typeset";

type Verdict = AccuracyResult["claims"][number]["verdict"];
/** A claim that holds is earned, so it is green and ticked. One that does not has a cross as well as a colour, and one nobody can check has neither. */
const VERDICT: Record<Verdict, { word: string; ink: string }> = {
  supported: { word: "Checks out", ink: "var(--good-ink)" },
  contradicted: { word: "Wrong", ink: "var(--bad-ink)" },
  unverifiable: { word: "Can’t check it", ink: "var(--ink-2)" },
};
const Cross = () => <svg width="11" height="11" viewBox="0 0 11 11" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true"><path d="m1.5 1.5 8 8M9.5 1.5l-8 8" /></svg>;

/**
 * The weekly boss's other half: did what they said hold up. Every line quotes
 * them, so a verdict can be checked against their own words, and the score is
 * arithmetic over how much they covered and how much they got wrong as if it
 * were fact. A model reads the claims, so it says so (App Review 1.2).
 */
export function AccuracyCard({ accuracy, topic, id }: { accuracy: AccuracyResult; topic: ColdTopic | null; /** the stored recording, for the report's mail */ id?: string | null }) {
  const covered = accuracy.covered.length;
  const total = topic?.truth.length ?? covered + accuracy.missed.length;
  const wrong = accuracy.claims.filter((c) => c.verdict === "contradicted");
  return (
    <section data-accuracy="">
      <Head>Did it check out?</Head>
      <p className="num-note" style={{ marginTop: 2 }}>AI-generated feedback. <AiReport where="Results, Accuracy" id={id} /></p>
      <div style={{ marginTop: 6 }}>
        <Row name="Accuracy" value={String(accuracy.score)} why={checkedLine({ covered, of: total, wrong })} />
      </div>
      {accuracy.claims.length ? (
        <ul>
          {accuracy.claims.map((c, i) => (
            <li key={i} style={{ padding: "9px 0" }}>
              <p className="flex items-center" style={{ gap: 7, font: "700 15px/21px var(--font-lexend)", color: VERDICT[c.verdict].ink }}>{c.verdict === "supported" ? <Tick size={13} /> : c.verdict === "contradicted" ? <Cross /> : null}{VERDICT[c.verdict].word}</p>
              <p style={{ font: "400 17px/25px var(--font-lexend)" }}>“{curly(c.quote)}”</p>
              <p className="num-note">{curly(c.why)}{c.verdict === "contradicted" && c.hedged ? ` ${UNSURE}` : ""}</p>
            </li>
          ))}
        </ul>
      ) : null}
      {accuracy.missed.length ? (
        <div style={{ marginTop: 10 }}>
          <b className="num-name">You never mentioned</b>
          <ul className="list-disc" style={{ marginTop: 4, paddingLeft: 18 }}>{accuracy.missed.map((m, i) => <li key={i} className="num-note" style={{ padding: "3px 0" }}>{curly(m)}</li>)}</ul>
        </div>
      ) : null}
    </section>
  );
}
