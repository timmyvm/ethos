"use client";

import dynamic from "next/dynamic";

/*
 * What a sign-in just did (#497), loaded after the page rather than with
 * it (#508, the speed audit's fix 18). It draws nothing on almost every
 * open, yet its reads of the walk's answers carried the 365 topics into
 * the code every page parses before anything is live. The note it shows
 * waits for its own code, a beat after the page lands.
 *
 * It is in the layout, so code that never comes (the signal goes as a page
 * opens) would take the whole app down to "That screen didn’t load". Without its
 * code there is no note, and the note is still there for the next page to say.
 */
const Nothing = () => null;
export const AuthNote = dynamic(() => import("@/components/AuthNote").then((m) => m.AuthNote, () => Nothing), { ssr: false });
