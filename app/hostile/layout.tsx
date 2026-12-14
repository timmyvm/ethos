import { AiConsentGate } from "@/components/AiConsentGate";

/* Hostile Q&A calls its route from its own page (app/hostile/page.tsx), so
 * the yes to the AI services is asked on entry, after iOS's mic prompt in
 * the app (components/AiConsentGate.tsx, plan C11). The page is left as
 * it is. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <AiConsentGate place="hostile" />
    </>
  );
}
