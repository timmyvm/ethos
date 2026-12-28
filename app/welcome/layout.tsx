import type { Metadata } from "next";
import { OG_BASE } from "@/lib/og";

/* Metadata for a client page: the segment layout is the App Router's
 * place to declare it. Renders nothing of its own. */
export const metadata: Metadata = {
  title: "Welcome · Ethos",
  description: "Speaking practice that counts your ums. A few questions, then you talk.",
  openGraph: { ...OG_BASE, title: "Welcome · Ethos", description: "Speaking practice that counts your ums. A few questions, then you talk." },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
