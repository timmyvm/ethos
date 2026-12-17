import type { Metadata } from "next";
import { AiConsentGate } from "@/components/AiConsentGate";
import { OG_BASE } from "@/lib/og";

/* Metadata for a client page: the segment layout is the App Router's
 * place to declare it. Its one thing of its own is the gate that asks
 * for the yes to the AI services after Stop (components/AiConsentGate.tsx):
 * the recorder page is left as it is. A stored recording (/rep/[id])
 * asks through the same gate when a word is looked up. */
const description = "Speak to one prompt for about a minute. Ethos measures your pauses, fillers and pace.";

export const metadata: Metadata = {
  title: "Take the floor · Ethos",
  description,
  openGraph: { ...OG_BASE, title: "Take the floor · Ethos", description },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <AiConsentGate place="recorder" />
    </>
  );
}
