import { AiReport } from "@/components/AiReport";
import { FoldRows } from "@/components/result/Rows";
import type { HostileRecord } from "@/lib/hostile";
import { notesOf } from "@/lib/hostile-view";
import { curly } from "@/lib/typeset";

/**
 * The verdict on a round, read again from the Log. It is filed on the opening
 * (`reps.round`, lib/hostile.ts), so it is on that recording's page, before the
 * recording's own numbers and in rows like theirs. The same three as his notes on the
 * day (Notes.tsx) in the same words, and what he asked: the answers themselves were
 * never kept, so there is nothing here to play that is not on the page already.
 */
export function StoredVerdict({ record, id }: { record: HostileRecord; id: string }) {
  const { verdict, questions } = record;
  const asked = questions.filter((q) => q.question);
  return (
    <section data-stored-verdict="" className="hq-stored">
      <h2 className="section-head">The verdict</h2>
      <p className="hq-under">{curly(verdict.coachLine)}</p>
      <div style={{ marginTop: 6 }}>
        <FoldRows rows={[
          ...notesOf(verdict, []).map((n) => ({ key: n.key, name: n.name, count: String(n.score), inside: <><b>{n.score} out of 100</b><p>{n.heard}</p><p data-how="">{n.next}</p></> })),
          ...(asked.length ? [{ key: "asked", name: "What Demos asked", inside: <>{asked.map((q) => <p key={q.question}>{curly(q.question)}</p>)}</> }] : []),
        ]} />
      </div>
      <p className="hq-whose">AI-generated feedback. <AiReport where="Log, the verdict on a round of Hostile Q&A" id={id} /></p>
    </section>
  );
}
