import { Landed, waysOn } from "@/components/auth/Landed";
import type { Theirs } from "@/components/auth/theirs";
import { Address } from "@/components/settings/Address";
import type { backToApp } from "@/lib/auth";
import { called } from "@/lib/auth-words";

/**
 * What somebody recorded has their name on it, and all of it is done: he holds it up,
 * and the line says where it can be opened now. `outside`: they came from the iPhone
 * app and their mail opened this somewhere else, so that is where it is waiting, and
 * picking a password has just signed the app out.
 */
export function ItsYours({ email, theirs, onward, outside = null }: { email: string | null; theirs: Theirs | null; onward: { href: string; label: string }; outside?: ReturnType<typeof backToApp> }) {
  const m = theirs && called(theirs);
  const what = m ? `${m.your} ${m.is}` : "everything you’ve said is";
  const address = email ? <Address strong>{email}</Address> : "your email";
  return (
    <Landed
      title="It’s yours"
      line={!outside ? <>Sign in with {address} on any device, and {what} there.</>
        : outside.app ? `${what[0].toUpperCase()}${what.slice(1)} waiting in the app. Sign in there with the password you just picked.`
        : <>Sign in to the app with {address} and that password, and {what} there.</>}
      pose="celebrate"
      theirs={theirs}
      {...waysOn(outside, onward)}
    />
  );
}
