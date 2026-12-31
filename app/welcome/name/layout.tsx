import type { Metadata } from "next";
import { OG_BASE } from "@/lib/og";

export const metadata: Metadata = {
  title: "Save your first recording · Ethos",
  description: "Keep your first recording with an account.",
  openGraph: { ...OG_BASE, title: "Save your first recording · Ethos", description: "Keep your first recording with an account." },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
