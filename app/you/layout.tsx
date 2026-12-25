import type { Metadata } from "next";
import { OG_BASE } from "@/lib/og";

/* The page is a client component, so its title and description are its
 * segment's layout. Renders nothing of its own. */
const description = "Your days in a row, your five skills, the lessons, and what you’ve earned by speaking.";

export const metadata: Metadata = {
  title: "You · Ethos",
  description,
  openGraph: { ...OG_BASE, title: "You · Ethos", description },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
