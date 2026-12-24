import { InfoRow, LinkRow, PAGE_CLASS, Section } from "@/components/settings/Rows";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { STORED } from "@/content/settings-help";

/**
 * What Ethos keeps (#479): the privacy page's list (#452) as Settings'
 * rows, in three parts, with the whole policy at the foot. Static.
 */
export default function StoredPage() {
  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="What Ethos keeps" back={{ href: "/settings/data", label: "Privacy and data" }} />

      <Section title="On your account" className="mt-1" footer="Kept until you delete them or the account.">
        {STORED.account.map((s) => <InfoRow key={s.label} label={s.label} note={s.note} />)}
      </Section>

      <Section title="On this device">
        {STORED.phone.map((s) => <InfoRow key={s.label} label={s.label} note={s.note} />)}
      </Section>

      <Section title="Who handles it" footer="Nothing is sold.">
        {STORED.services.map((s) => <InfoRow key={s.label} label={s.label} note={s.note} />)}
      </Section>

      <Section>
        <LinkRow href="/privacy?from=settings-stored" label="Privacy policy" />
      </Section>
    </main>
  );
}
