"use client";

import { Lexend } from "next/font/google";
import { useEffect } from "react";
import { Broken } from "@/components/Broken";
import { applyTheme } from "@/components/Theme";
import { readPrefs } from "@/lib/prefs";
import "./globals.css";

/* the layout's own, because the layout is what broke (app/layout.tsx) */
const lexend = Lexend({ subsets: ["latin"], variable: "--font-lexend" });

/**
 * What is around every screen broke, so none of it is there: no tab bar, no
 * fonts, no theme. It is the same page as any screen that broke, standing on its
 * own, and never the framework's.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => applyTheme(readPrefs().theme), []);
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${lexend.variable} antialiased`}>
        <title>Ethos</title>
        <div className="mx-auto min-h-dvh max-w-[var(--app)]"><Broken error={error} reset={reset} whole /></div>
      </body>
    </html>
  );
}
