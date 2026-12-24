"use client";

import { useEffect, useMemo, useState } from "react";
import { browserFamily, permissionSteps } from "@/lib/permission-help";
import { askPlatform } from "@/lib/reminder-ask";

/**
 * The mic said no. It stands in the place of what it stopped, on the ground:
 * what is wrong, why Ethos needs the mic at all, the steps for THIS browser
 * rather than a shrug. A blocked permission is a setting and not a failing, so
 * nobody is scolded, and without a mic Demos is what it says he is. The screen it
 * stands on has the key that checks again, and its own Demos.
 *
 * An iPhone running Ethos from its Home Screen gets its own steps (#440): it has
 * no address bar to find a button in.
 */
export function PermissionHelp({ video, missing }: { /** the attempt included the camera (Voice + Video) */ video: boolean; /** no device at all, rather than a denied one */ missing: boolean }) {
  /* Whether this is the installed app, read after mount (this only ever
     appears after a tap, long after the server's page). */
  const [standalone, setStandalone] = useState(false);
  useEffect(() => setStandalone(askPlatform().standalone), []);
  const steps = useMemo(() => permissionSteps(browserFamily(typeof navigator === "undefined" ? "" : navigator.userAgent, standalone), video), [video, standalone]);
  const thing = video ? "mic and camera" : "mic";
  return (
    <div className="w-full text-left" data-look="mic-help">
      <h2 role="alert" className="min-w-0 pb-1 text-title">{missing ? `No ${video ? "mic or camera" : "mic"} found` : `The ${thing} ${video ? "are" : "is"} blocked`}</h2>
      <p className="mt-2 text-body text-ink-2">Ethos scores what the mic hears. Without it, Demos is just a red panda.</p>
      {missing ? (
        <p className="mt-5 text-body">This device didn’t offer one. Plug in or switch on a {thing}, then check again.</p>
      ) : (
        <ol className="mt-5 grid gap-2.5">
          {steps.map((step, i) => <li key={step} className="flex gap-3 text-body"><span className="w-3.5 flex-none font-extrabold tabular-nums" aria-hidden="true">{i + 1}</span><span className="min-w-0">{step}</span></li>)}
        </ol>
      )}
      <p className="mt-4 text-caption text-ink-2">{video ? "Audio uploads for scoring. Camera frames stay on this device." : "Audio uploads for scoring only."}</p>
    </div>
  );
}
