import type { Metadata } from "next";
import { OG_BASE } from "@/lib/og";

export const metadata: Metadata = {
  title: "Sell me this pen · Ethos",
  description: "A practice interview. You talk, he pushes back, and nothing is recorded.",
  openGraph: { ...OG_BASE, title: "Sell me this pen · Ethos", description: "A practice interview. You talk, he pushes back, and nothing is recorded." },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
