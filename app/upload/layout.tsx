import { AiConsentGate } from "@/components/AiConsentGate";

/* An upload is sent the moment a file is picked, with no mic to ask for,
 * so the yes to the AI services is asked on entry
 * (components/AiConsentGate.tsx); a word looked up on its result asks
 * through the same gate. The page is left as it is. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <AiConsentGate place="upload" />
    </>
  );
}
