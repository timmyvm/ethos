import type { Metadata } from "next";
import { OG_BASE } from "@/lib/og";

/* Metadata for a client page: the segment layout is the App Router's
 * place to declare it. Renders nothing of its own. */
export const metadata: Metadata = {
  title: "Log · Ethos",
  description: "Your Ethos number since you started, and every recording.",
  openGraph: { ...OG_BASE, title: "Log · Ethos", description: "Your Ethos number since you started, and every recording." },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
