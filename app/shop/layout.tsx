import type { Metadata } from "next";
import { OG_BASE } from "@/lib/og";

/* The page is a client component, so its title and description are its
 * segment's layout. Renders nothing of its own. */
const description = "Days off and pictures of Demos, for the coins you earn by speaking.";

export const metadata: Metadata = {
  title: "Shop · Ethos",
  description,
  openGraph: { ...OG_BASE, title: "Shop · Ethos", description },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
