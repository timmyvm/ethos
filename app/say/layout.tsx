import type { Metadata } from "next";
import { AiConsentGate } from "@/components/AiConsentGate";
import { OG_BASE } from "@/lib/og";

/* Metadata for a client page: the segment layout is the App Router's
 * place to declare it. Its one thing of its own is the gate that asks
 * for the yes to the AI services on the test's entry (/say/test sends a
 * line to Whisper; the list sends nothing): components/AiConsentGate.tsx. */
export const metadata: Metadata = {
  title: "Say it better · Ethos",
  description: "Better ways to say what you said in your recordings, and how many you now say on your own.",
  openGraph: { ...OG_BASE,
    title: "Say it better · Ethos",
    description: "Better ways to say what you said in your recordings, and how many you now say on your own.",
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <AiConsentGate place="say" />
    </>
  );
}
