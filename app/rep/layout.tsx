import type { Metadata } from "next";

/* Metadata for a client page: the segment layout is the App Router's
 * place to declare it. Renders nothing of its own. */
const description = "Speak to one prompt for about a minute. Ethos measures your pauses, fillers and pace.";

export const metadata: Metadata = {
  title: "Take the floor · Ethos",
  description,
  openGraph: { title: "Take the floor · Ethos", description },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
