import { Notice } from "@/components/press/Notice";
import { PHONE_ASKS } from "@/lib/welcome-steps";

/** What the reminder is, the message itself, word for word as it will arrive and never a drawing of the phone's own question, and that the phone's own question comes next. */
export function Knock({ line, title, body }: { line: string; title: string; body: string }) {
  return (
    <div className="knock">
      <p>{line}</p>
      <Notice title={title} body={body} className="ring-in" />
      <small>{PHONE_ASKS}</small>
    </div>
  );
}
