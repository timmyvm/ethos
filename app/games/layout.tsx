import type { Metadata } from "next";
import { OG_BASE } from "@/lib/og";

/* A client page's own metadata, which the App Router reads from the
 * segment's layout. Renders nothing of its own. */
const description = "The weekly boss, Demos cutting in and arguing back, a practice interview, and a number for a recording you made earlier.";

export const metadata: Metadata = {
  title: "Games · Ethos",
  description,
  openGraph: { ...OG_BASE, title: "Games · Ethos", description },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
