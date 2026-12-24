import type { Metadata } from "next";
import { AiConsentGate } from "@/components/AiConsentGate";
import { OG_BASE } from "@/lib/og";

const description = "Take a side for a minute. Demos takes the other, twice.";

export const metadata: Metadata = {
  title: "Hostile Q&A · Ethos",
  description,
  openGraph: { ...OG_BASE, title: "Hostile Q&A · Ethos", description },
};

/* Hostile Q&A calls its route from its own page (app/hostile/page.tsx), so
 * the yes to the AI services is asked on entry, after iOS's mic prompt in
 * the app (components/AiConsentGate.tsx, plan C11). The page is left as
 * it is. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <AiConsentGate place="hostile" />
    </>
  );
}
