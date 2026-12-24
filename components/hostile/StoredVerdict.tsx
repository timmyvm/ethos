import { Fragment } from "react";
import { AiReport } from "@/components/AiReport";
import { Head, Row } from "@/components/result/Numbers";
import type { HostileRecord } from "@/lib/hostile";
import { notesOf } from "@/lib/hostile-view";
import { curly } from "@/lib/typeset";

/**
 * The verdict on a round, read again from the Log. It is filed on the opening
 * (`reps.round`, lib/hostile.ts), so it is on that recording's page, before the
 * recording itself, as what a boss got right is. The same three as his notes on the
 * day (Notes.tsx) in the same words, and what he asked: the answers themselves were
 * never kept, so there is nothing here to play that is not on the page already.
 */
export function StoredVerdict({ record, id }: { record: HostileRecord; id: string }) {
  const { verdict, questions } = record;
  const asked = questions.filter((q) => q.question);
  return (
    <section data-stored-verdict="">
      <Head>The verdict</Head>
      <p className="num-note" style={{ marginTop: 2 }}>AI-generated feedback. <AiReport where="Log, the verdict on a round of Hostile Q&A" id={id} /></p>
      <p style={{ marginTop: 10, font: "400 18px/26px var(--font-lexend)", textWrap: "pretty" }}>{curly(verdict.coachLine)}</p>
      <div style={{ marginTop: 10 }}>{notesOf(verdict, []).map((n, i) => <Fragment key={n.key}><Row name={n.name} value={String(n.score)} why={n.heard} how={n.next} went={{ ...n.went, score: n.score }} first={!i} /></Fragment>)}</div>
      {asked.length ? (
        <div style={{ marginTop: 8 }}>
          <b className="num-name">What Demos asked</b>
          {asked.map((q) => <p key={q.question} className="num-why" style={{ marginTop: 6 }}>{curly(q.question)}</p>)}
        </div>
      ) : null}
    </section>
  );
}
