import { AppIcon } from "@/components/press/brand";

/** The reminder itself, word for word as it will arrive, and never a drawing of the phone's own question. */
export function Knock({ title, body }: { title: string; body: string }) {
  return (
    <div className="knock">
      <div className="flat ring-in flex items-center" style={{ gap: 13, padding: "13px 15px", borderRadius: 22 }} role="img" aria-label={`${title}. ${body}`}>
        <AppIcon size={46} />
        <span className="min-w-0 flex-1" aria-hidden="true">
          <span className="flex" style={{ font: "700 16px/21px var(--font-lexend)", justifyContent: "space-between", gap: 10 }}>{title}<span style={{ font: "400 14px/21px var(--font-lexend)", color: "var(--ink-2)" }}>now</span></span>
          <span className="block" style={{ font: "400 15px/21px var(--font-lexend)", color: "var(--ink-2)", textWrap: "balance" }}>{body}</span>
        </span>
      </div>
      <p>Only on a day you haven’t talked yet.</p>
    </div>
  );
}
