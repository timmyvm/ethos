import { FoldRow, LinkRow, PAGE_CLASS, Section } from "@/components/settings/Rows";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { KEPT } from "@/content/settings-help";

/**
 * What Ethos keeps (#479): the privacy page's list (#452), as the six things
 * somebody would ask about. What each comes to can be read as the page stands,
 * and everything that is kept is inside it. Static, and all of it is on the page
 * whether it is open or not.
 */
export default function StoredPage() {
  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="What Ethos keeps" back={{ href: "/settings/data", label: "Privacy and data" }} />
      <p className="mt-1 text-body text-pretty text-ink-2">Until you delete it or your account.<span className="block">Nothing is sold.</span></p>

      <Section held className="mt-4">
        {KEPT.map((k) => (
          <FoldRow key={k.label} label={k.label} says={k.says}>
            {/* one that holds a single thing has its name over it already */}
            {k.holds.length === 1 ? <p className="kept">{k.holds[0].note}</p> : <dl className="kept">{k.holds.map((h) => <div key={h.label}><dt>{h.label}</dt><dd>{h.note}</dd></div>)}</dl>}
          </FoldRow>
        ))}
      </Section>

      <Section held className="held-apart">
        <LinkRow href="/privacy?from=settings-stored" label="Privacy policy" />
      </Section>
    </main>
  );
}
