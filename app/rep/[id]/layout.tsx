import type { Metadata } from "next";

/* The recorder's own name (app/rep/layout.tsx) is "Talk for a minute", and this one has been talked. */
export const metadata: Metadata = { title: "Recording · Ethos" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
