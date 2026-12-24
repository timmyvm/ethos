import type { Metadata } from "next";
import { AiConsentGate } from "@/components/AiConsentGate";
import { OG_BASE } from "@/lib/og";

/* Metadata for a client page: the segment layout is the App Router's
 * place to declare it. Its one thing of its own is the gate that asks
 * for the yes to the AI services after Stop (components/AiConsentGate.tsx).
 * A stored recording (/rep/[id]) asks through the same gate when a word is
 * looked up. */
const title = "Talk for a minute · Ethos";
const description = "One topic, for about a minute. Ethos counts your fillers, your pauses and your pace.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: { ...OG_BASE, title, description },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <AiConsentGate place="recorder" />
    </>
  );
}
