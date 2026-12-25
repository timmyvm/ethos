import type { Metadata } from "next";
import { OG_BASE } from "@/lib/og";

/* A client page's own metadata, which the App Router reads from the
 * segment's layout. Renders nothing of its own. */
const description = "The weekly boss, a red panda who cuts in and argues back, a practice interview, and a score for a recording you made earlier.";

export const metadata: Metadata = {
  title: "Games · Ethos",
  description,
  openGraph: { ...OG_BASE, title: "Games · Ethos", description },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
