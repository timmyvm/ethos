import type { ReactNode } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { inEthosShell } from "@/lib/native";

/**
 * The workbench (#255) inside the iPhone app: not found. Its boards are
 * design benches and the sound audition, reachable by address in
 * production (STATE.md, Security) and linked from nowhere. The app
 * has no address bar, but App Review reads anything it can reach as
 * the app (2.1(a)), so the shell's own agent (lib/native.ts
 * `inEthosShell`) gets the 404 and every browser, the founder's and the
 * sound wave's audition included, gets the board as before.
 *
 * Read from the request, so every workbench route renders on demand
 * rather than at build: one agent can never be served the other's page.
 */
export default async function WorkbenchLayout({ children }: { children: ReactNode }) {
  if (inEthosShell((await headers()).get("user-agent"))) notFound();
  return children;
}
