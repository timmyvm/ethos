import { KeyLink } from "@/components/press/Key";
import { ScreenHeader } from "@/components/ui/ScreenHeader";

/**
 * Where an account's settings would be, for somebody who has no account: there
 * is no email to change and nothing to sign out of. It is the first run's own
 * ask (components/account/PutYourName.tsx), for whoever comes to one of these
 * addresses straight, or has nothing recorded yet to put a name on.
 */
export function SaveProgress({ next, back }: { /** where signing in comes back to */ next: string; back: { href: string; label: string } }) {
  return (
    <>
      <ScreenHeader title="Put your name on it" back={back} />
      <p className="mt-2 max-w-[34ch] text-read text-ink-2">Right now your recordings only open here. With an account they open wherever you sign in.</p>
      <div className="mt-7 flex flex-col gap-2">
        <KeyLink href={`/signup?next=${encodeURIComponent(next)}`}>Create an account</KeyLink>
        <KeyLink tone="quiet" href={`/signin?next=${encodeURIComponent(next)}`}>I already have an account</KeyLink>
      </div>
    </>
  );
}
