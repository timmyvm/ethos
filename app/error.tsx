"use client";

import { Broken } from "@/components/Broken";

/** A screen that broke while it was drawn, or whose code never came. What is around it stands: the tab bar is a way out too. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <Broken error={error} reset={reset} />;
}
