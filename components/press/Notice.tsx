import { AppIcon } from "./brand";

/** "6 pm" and "65 seconds" each stay on one line. */
const whole = (text: string) => text.replace(/(\d) (?=[a-z])/g, "$1\u00a0");

/**
 * The reminder as it will arrive, word for word (lib/reminder-copy.ts). It is a
 * picture of a message and never of the phone's own question, and it is one of
 * the few things in Ethos with a box round it: a message is one object.
 */
export function Notice({ title, body, when = "now", className = "" }: { title: string; body: string; /** beside who it is from */ when?: string; className?: string }) {
  return (
    <div role="img" aria-label={`${title}. ${body}${when === "now" ? "" : ` ${when}.`}`} data-look="reminder-notice" className={`flat flex items-center gap-[13px] px-[15px] py-[13px] ${className}`} style={{ borderRadius: 22 }}>
      <AppIcon size={46} />
      <span className="min-w-0 flex-1" aria-hidden="true">
        <span className="flex items-baseline justify-between gap-2.5"><span className="min-w-0 text-caption font-bold">{whole(title)}</span><span className="flex-none text-caption text-ink-2">{whole(when)}</span></span>
        <span className="block text-caption text-ink-2">{whole(body)}</span>
      </span>
    </div>
  );
}
