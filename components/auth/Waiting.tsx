"use client";

import { AuthPage } from "@/components/auth/AuthPage";
import { Key } from "@/components/press/Key";

/** The page an answer lands on (components/auth/Landed.tsx), a moment before there is one. Its key is there already, down and grey, and he is standing on it, listening for it. */
export function Waiting({ title, line }: { title: string; line?: string }) {
  return <AuthPage busy title={<span role="status">{title}</span>} line={line} foot={<Key disabled>One moment</Key>} />;
}
